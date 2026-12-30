import assert from 'node:assert/strict'
import { createServer } from 'vite'
import { chromium } from 'playwright'
import { mkdirSync } from 'node:fs'

mkdirSync('tests/output', { recursive: true })
const vite = await createServer({
  cacheDir: 'tests/output/vite-ecology',
  server: { port: 4346, host: '127.0.0.1', hmr: false, watch: null },
  plugins: [
    {
      name: 'ecology-check',
      enforce: 'pre',
      transform(source, id) {
        if (id.endsWith('/src/main.ts'))
          return source.replace(
            'engine.runRenderLoop(frame)',
            'window.sim={store,player,scene,region,engine,plants,env};engine.runRenderLoop(frame)',
          )
      },
    },
  ],
})
await vite.listen()
const browser = await chromium.launch({ channel: 'chrome', headless: true })
console.log('Chrome', browser.version())
const alien = process.argv.includes('aether')
const views = alien
  ? {
      crown: [-233, 80, -633, -0.74, -0.32],
      wild: [-236, 78.05, -628, -0.88, -0.24],
      helix: [161, 89, -1152, 0, -0.38],
      lantern: [-490, 9, -366, 0, -0.38],
      lagoon: [-417, 19, -324, -1.76, -0.02],
      meadow: [-236, 78, -628, -1.19, 0.18],
      hollow: [-647, 64, -789, 1.98, 0.02],
      veil: [196, 99, -1127, 0.43, -0.27],
      forest: [-623, 172, -1041, -2.1, 0.55],
      canopy: [-476, 195, -947, -0.1, 1.52],
      overlook: [-236, 78.02, -628, 0.31, 0.136],
    }
  : {
      slope: [1440, 159, -353, 1.84, -0.26],
      ledge: [1320, 95, -839, 2.09, -0.05],
      basin: [-538, 254, 556, -1.52, -0.19],
      crag: [-766, 355, 543, -1.45, -0.34],
      peak: [206, 765, 1278, 0.46, 0.31],
      forest: [-623, 172, -1041, -2.1, 0.55],
      overlook: [-236, 79, -628, 0.31, 0.136],
    }
async function sampleFrames(page, moving) {
  return page.evaluate(async (moving) => {
    const frames = []
    const p = window.sim.player
    const start = p.x
    let last = performance.now()
    for (let i = 0; i <= 120; i++) {
      if (moving) p.x = start + i * 1.6
      await new Promise(requestAnimationFrame)
      const now = performance.now()
      if (i) frames.push(now - last)
      last = now
    }
    frames.sort((a, b) => a - b)
    const mean = frames.reduce((a, b) => a + b, 0) / frames.length
    return {
      fps: +(1000 / mean).toFixed(1),
      mean: +mean.toFixed(2),
      p95: +frames[113].toFixed(2),
      worst: +frames.at(-1).toFixed(2),
    }
  }, moving)
}
async function run(gl) {
  const page = await browser.newPage({ viewport: { width: 1600, height: 900 } })
  const prefix = (alien ? 'tests/output/aether-flora-' : 'tests/output/ecology-') + (gl ? 'gl' : 'gpu') + '-'
  const errors = []
  page.on('pageerror', (e) => errors.push(e.message))
  page.on('console', (m) => {
    const s = m.text()
    if (m.type() === 'error' || /GPUValidationError|compilation failed|GL_INVALID/.test(s)) {
      if (errors.length < 3) console.log(s.slice(0, 300))
      errors.push(s.slice(0, 200))
    }
    if (s.startsWith('Frontier Skies')) console.log(s)
  })
  try {
    await page.goto(
      vite.resolvedUrls.local[0] +
        (alien
          ? '?day=0&hour=15.75&weather=Clear'
          : '?world=kestrel&seed=71403&day=0&hour=15.75&weather=Clear') +
        (gl ? '&renderer=webgl' : ''),
    )
    await page.waitForSelector('body.ready', { state: 'attached', timeout: 45000 })
    await page.click('#play')
    await page.waitForSelector('body.locked', { state: 'attached', timeout: 4000 })
    assert.equal(await page.inputValue('#world'), alien ? 'aether' : 'kestrel')
    if (alien) {
      await page.waitForTimeout(550)
      await page.screenshot({ path: prefix + 'start.jpg', quality: 96 })
    }
    await page.keyboard.press('f')
    assert.equal(await page.evaluate(() => window.sim.engine.isWebGPU), !gl)
    console.log(
      await page.evaluate(async () => {
        const a = (await navigator.gpu?.requestAdapter())?.info
        return [a?.vendor, a?.architecture, a?.isFallbackAdapter]
      }),
    )
    for (const [name, pose] of Object.entries(views)) {
      await page.evaluate(([x, y, z, yaw, pitch]) => {
        const p = window.sim.player
        p.stop()
        Object.assign(p, { x, y, z, yaw, pitch })
      }, pose)
      await page.waitForTimeout(730)
      await page.screenshot({ path: prefix + name + '.jpg', quality: 96 })
      const counts = await page.evaluate(async () => {
        const { region, plants, player } = window.sim
        const { ground, slope } = await import('/src/world/field.ts')
        const { limits, siteGrade } = await import('/src/world/ecology.ts')
        const stats = {}
        for (const f of plants.features()) {
          const g = slope(region.heights, f.x, f.z)
          if (siteGrade(region.heights, f.x, f.z) >= limits[f.kind])
            throw Error('Unsupported ' + JSON.stringify(f))
          const a = (stats[f.kind] ??= { total: 0, steep: 0, max: 0 })
          a.total++
          if (g > 1) a.steep++
          a.max = Math.max(a.max, Math.round(((Math.atan(g) * 180) / Math.PI) * 100) / 100)
        }
        return { clearance: player.y - ground(region.heights, player.x, player.z), stats }
      })
      console.log(name, counts.clearance, counts.stats.Trees?.total)
      assert.ok(counts.clearance > 0)
      if (name === 'slope' || name === 'forest') {
        assert.ok(counts.stats.Trees.total > 50 && counts.stats.Rocks.total > 100)
      }
      if (['helix', 'lantern', 'slope', 'forest', 'overlook'].includes(name)) {
        console.log(name, await sampleFrames(page, name === 'forest'))
      }
    }
    // Unload the local cells, change the detail radius and grass density,
    // then compare the same pickable objects after returning to the apron.
    assert.equal(
      await page.evaluate(() => {
        const { plants, scene } = window.sim
        const origin = scene.activeCamera.position.clone()
        const snapshot = () =>
          plants
            .features()
            .map((f) => JSON.stringify(f))
            .sort()
            .join('|')
        const before = snapshot()
        const away = origin.clone()
        away.x += 520
        plants.update(away, 0.72, 0.5)
        plants.update(origin, 1.35, 1.4)
        const match = snapshot() === before
        plants.update(origin, 1, 1)
        return match && snapshot() === before
      }),
      true,
    )
    // Exercise the same reprojection hook used by the editor. Make the
    // grade locally unsafe and check picking, contacts and undo together.
    const checks = await page.evaluate(() => {
      const {
        store: { earth },
        plants,
        player,
        scene,
      } = window.sim
      const camera = scene.activeCamera
      const results = []
      for (const kind of ['Trees', 'Rocks']) {
        const f = plants
          .features()
          .find(
            (f) =>
              f.kind === kind &&
              Math.hypot(f.x - player.x, f.z - player.z) < 54 &&
              (kind === 'Trees' ? f.x === -241 : f.radius > 0.52),
          )
        if (!f) throw Error('Missing ' + kind)
        const match = (o) => o.x === f.x && o.z === f.z
        function inspect(bounds) {
          if (bounds) {
            plants.invalidate(bounds, true)
            plants.update(camera.position, 1, 1)
          }
          let hits = 0
          player.contacts.nearby(f.x, f.z, (o) => {
            if (match(o)) hits++
          })
          return [plants.features().some(match), hits]
        }
        results.push(inspect())
        earth.dab(
          { tool: 'Lower', radius: 1.8, strength: 1, hardness: 0, square: false },
          { x: Math.round(f.x), y: f.y, z: Math.round(f.z) },
          undefined,
          9,
        )
        results.push(inspect(earth.finish()))
        results.push(inspect(earth.reverse(false)))
      }
      return results
    })
    assert.deepEqual(
      checks,
      Array(2)
        .fill([
          [true, 1],
          [false, 0],
          [true, 1],
        ])
        .flat(),
    )
    if (alien) {
      const label = await page.evaluate(() => {
        const { plants, player: p } = window.sim
        const f = plants.features().find((f) => f.kind === 'Trees' && f.x === -241 && f.z === -613)
        if (!f) throw Error('Missing test tree')
        p.stop()
        Object.assign(p, { x: f.x, y: f.y + 2.1, z: f.z - 6, yaw: 0, pitch: Math.atan2(0.65, 6) })
        return plants.nameOf(f)
      })
      await page.keyboard.press('0')
      await page.waitForTimeout(350)
      console.log('Target', label, await page.textContent('#tf-focus'))
      assert.ok((await page.textContent('#tf-focus')).includes(label))
      await page.mouse.down()
      await page.waitForTimeout(90)
      await page.mouse.up()
      const check = async (removed) => {
        await page.waitForFunction(
          (removed) => {
            const { plants, player, store } = window.sim
            const match = (f) => f.x === -241 && f.z === -613
            let exists = false
            player.contacts.nearby(-241, -613, (o) => {
              if (match(o)) exists = true
            })
            return (
              store.landscape.removed.size === Number(removed) &&
              plants.features().some(match) !== removed &&
              exists !== removed
            )
          },
          removed,
          { timeout: 4000 },
        )
      }
      await check(true)
      await page.keyboard.press('Control+z')
      await check(false)
      await page.keyboard.press('Control+y')
      await check(true)
      await page.waitForFunction(() => window.sim.store.status === 'Saved locally')
      await page.reload()
      await page.waitForSelector('body.ready', { state: 'attached', timeout: 45000 })
      assert.deepEqual(
        await page.evaluate(() => {
          const {
            store,
            region: { trees },
          } = window.sim
          for (let i = 0; i < trees.length; i += 5)
            if (trees[i] === -241 && trees[i + 2] === -613)
              return [store.landscape.removed.size, trees[i + 1] < -100]
        }),
        [1, true],
      )
    }
    assert.deepEqual(errors, [])
  } finally {
    await page.close()
  }
}
try {
  if (!process.argv.includes('gl')) await run(false)
  if (!process.argv.includes('gpu')) await run(true)
} finally {
  await browser.close()
  await vite.close()
}
