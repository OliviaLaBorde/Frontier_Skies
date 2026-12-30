import assert from 'node:assert/strict'
import { createServer } from 'vite'
import { chromium } from 'playwright'
import { mkdirSync } from 'node:fs'
mkdirSync('tests/output', { recursive: true })
const vite = await createServer({
  cacheDir: 'tests/output/vite-life',
  server: { host: '127.0.0.1', port: 4396, hmr: false, watch: null },
  plugins: [
    {
      name: 'habitat-check',
      enforce: 'pre',
      transform(source, id) {
        if (id.endsWith('/src/main.ts'))
          return source.replace(
            'engine.runRenderLoop(frame)',
            'window.sim={player,store,aircraft,plants,engine,climate,book,region,settings:controls.settings,camera};engine.runRenderLoop(frame)',
          )
        if (id.endsWith('/src/living/wake.ts'))
          return source.replace(/const a\s*=\s*this.samples/, 'const a = this.samples;window.samples=a')
      },
    },
  ],
})
await vite.listen()
const browser = await chromium.launch({ channel: 'chrome', headless: true })
console.log('Chrome', browser.version())
// Compare total amber energy per canopy, allowing lights to move within
// each crop. An interpolated species ID used to drop whole groups of pixels.
async function checkLanterns(page) {
  const samples = await page.evaluate(async () => {
    const { camera, climate, engine, player } = window.sim
    const scene = camera.getScene()
    const forest = scene.getMeshByName('far forest')
    const distances = [105, 120, 150, 180, 210, 250, 300]
    const source = engine.getRenderingCanvas()
    const c = document.createElement('canvas')
    c.width = source.width
    c.height = 180
    const ctx = c.getContext('2d', { willReadFrequently: true })
    const focal = (source.height * 0.5) / Math.tan(camera.fov / 2)
    const matrices = []
    for (const [i, d] of distances.entries()) {
      const x = player.x + ((i - 3) * 152 * d) / focal
      matrices.push(20, 0, 0, 0, 0, 20, 0, 3, 0, 0, 20, 0, x, player.y - 12, player.z + d, 1)
    }
    for (const m of scene.meshes) m.isVisible = m === forest
    forest.thinInstanceSetBuffer('matrix', new Float32Array(matrices), 16, true)
    climate.tick = () => {}
    climate.windX = 2.5
    climate.windZ = 0
    const x0 = player.x
    const results = []
    for (const moving of [false, true]) {
      const totals = distances.map(() => [])
      for (let j = 0; j < 40; j++) {
        climate.seconds = j * 0.18
        player.x = x0 + (moving ? 0.047 * j : 0)
        await new Promise(requestAnimationFrame)
        if (j < 2) continue
        ctx.drawImage(source, 0, (c.height - source.height) / 2)
        const pixels = ctx.getImageData(0, 0, c.width, c.height).data
        for (const [i, values] of totals.entries()) {
          const center = c.width / 2 + (i - 3) * 152
          let amber = 0
          for (let y = 0; y < c.height; y++)
            for (let x = center - 65; x < center + 65; x++) {
              const k = (x + y * c.width) * 4
              amber += Math.max(0, pixels[k] - pixels[k + 2] - 15)
            }
          values.push(amber)
        }
      }
      results.push(
        totals.map((values, i) => {
          const avg = values.reduce((a, b) => a + b) / values.length
          const sigma = Math.sqrt(values.reduce((a, v) => a + (v - avg) ** 2, 0) / values.length)
          return {
            distance: distances[i],
            mean: Math.round(avg),
            variation: +((sigma * 100) / avg).toFixed(2),
          }
        }),
      )
    }
    return results
  })
  for (const [i, rows] of samples.entries()) {
    console.log(i ? 'moving' : 'still', JSON.stringify(rows))
    for (const row of rows) {
      assert.ok(row.mean > 100 && row.variation < 10, 'Unstable or missing lanterns ' + JSON.stringify(row))
    }
  }
}

async function run(gl) {
  const lanterns = process.argv.includes('lanterns')
  const page = await browser.newPage({
    viewport: lanterns ? { width: 1152, height: 648 } : { width: 1600, height: 900 },
  })
  await page.addInitScript(() => localStorage.setItem('frontier.resolution', 'native'))
  const prefix = 'tests/output/bio-' + (gl ? 'gl' : 'gpu') + '-'
  const errors = []
  page.on('pageerror', (e) => {
    console.log(e.message.slice(0, 240))
    errors.push(e.message)
  })
  page.on('console', (m) => {
    const msg = m.text()
    if (m.type() === 'error' || /GPUValidationError|GL_INVALID|compilation failed/.test(msg)) {
      if (errors.length < 4) console.log(msg.slice(0, 240))
      errors.push(msg.slice(0, 190))
    }
    if (msg.startsWith('Frontier Skies')) console.log(msg)
  })
  const key = (k) => page.keyboard.press(k),
    wait = (t) => page.waitForTimeout(t)
  const photos = async (name) => {
    await wait(350)
    await page.screenshot({ path: prefix + name + '.jpg', quality: 97 })
  }
  const lock = () => page.waitForSelector('body.locked', { state: 'attached', timeout: 5000 })
  const pose = async (x, y, z, yaw, pitch) => {
    await page.evaluate(
      (a) => {
        const { player } = window.sim
        player.stop()
        Object.assign(player, a)
      },
      { x, y, z, yaw, pitch },
    )
    await frame()
    await wait(300)
  }
  const save = () =>
    page.waitForFunction(() => document.querySelector('#save').textContent.includes('·  Saved'))

  const url =
    vite.resolvedUrls.local[0] +
    '?seed=71403&world=aether&day=0&weather=Clear' +
    (gl ? '&renderer=webgl' : '')
  async function enter(location = url) {
    await page.goto(location)
    await page.waitForSelector('body.ready', { state: 'attached', timeout: 60000 })
    await page.click('#play')
    await lock()
    assert.equal(await page.evaluate(() => window.sim.engine.isWebGPU), !gl)
  }

  const frame = () =>
    page.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))))

  page.setDefaultTimeout(7000)
  const hour = async (h) => {
    await page.evaluate((v) => (window.sim.climate.hour = v), h)
    await wait(850)
  }
  try {
    await enter()
    if (lanterns) {
      await key('f')
      await hour(23.67)
      await pose(-646, 64, -815, 1.3, 0)
      await photos('lantern-fields')
      await pose(-417, 6, -324, -1.76, -0.02)
      await photos('lantern-shore')
      await pose(-250, 30, -280, 0, 0)
      await checkLanterns(page)
      await photos('lantern-row')
      assert.deepEqual(errors, [])
      return
    }
    console.log('seed trees', await page.evaluate(() => window.sim.region.trees.length / 5))

    const show = async (name, ...args) => {
      await pose(...args)
      await photos(name)
    }
    const pacing = async (name, move = 0) => {
      const m = await page.evaluate(async (move) => {
        const { player: p, engine } = window.sim
        const frame = () => new Promise(requestAnimationFrame)
        await frame()
        let t = performance.now()
        const intervals = []
        for (let i = 0; i < 120; i++) {
          p.x += move
          await frame()
          const next = performance.now()
          intervals.push(next - t)
          t = next
        }
        return {
          fps: +(120000 / intervals.reduce((a, b) => a + b)).toFixed(1),
          p95: +intervals.sort((a, b) => a - b)[113].toFixed(2),
          worst: +intervals[119].toFixed(2),
          width: engine.getRenderWidth(),
          load: document
            .querySelector('#diagnostics')
            .textContent.split('\n')
            .find((s) => s.includes('Draws')),
        }
      }, move)
      console.log(name, m)
    }
    await key('u')
    const sites = await page.evaluate(() => window.sim.region.habitats.sites)
    assert.equal(sites.length, 7)
    for (const [i, site] of sites.entries()) {
      await page.locator('[data-habitat="' + i + '"]').click()
      assert.deepEqual(await page.evaluate(() => window.sim.book.pin), site)
    }
    await page.click('#clear-pin')
    await page.click('#zoom-fit')
    await photos('atlas')
    await key('u')
    await lock()
    await key('f')
    await hour(22)
    await show('roots', -481, -276, -1277, 0.62, -0.48)
    assert.equal(await page.locator('#world-name').textContent(), sites[6].label)
    const count = await page.evaluate(() => window.sim.plants.features().filter((f) => f.hanging).length)
    console.log('growth', count)
    assert.ok(count >= 15)
    await pacing('undergrowth')
    await pose(-473.82, -281, -1266.91, 0, -1.567)
    await key('0')
    await wait(450)
    console.log(await page.textContent('#tf-focus'))
    assert.match(await page.textContent('#tf-focus'), /hanging grove/i)
    const removed = async (expected) =>
      page.waitForFunction((n) => {
        const { plants, store } = window.sim
        return (
          store.landscape.removed.size === n &&
          plants.features().some((f) => f.hanging && Math.abs(f.x + 473.82) < 0.02) === !n
        )
      }, expected)
    await key('Enter')
    await removed(1)
    await key('Control+z')
    await removed(0)
    await key('Control+y')
    await removed(1)
    await key('t')
    await save()
    console.log('cleared')
    await enter()
    await key('f')
    await pose(-481, -276, -1277, 0.62, -0.48)
    await removed(1)
    console.log('saved removal survived reload')
    const view = async (i, name, ...args) => {
      await show(name, ...args)
      assert.equal(await page.locator('#world-name').textContent(), sites[i].label)
    }
    await hour(10)
    await view(3, 'highlands', -624, 211, 416, 0.58, 0.09)
    await view(3, 'ironwood', -589, 186, 484, -1.55, -0.2)
    await view(5, 'peaks', 288, 680, 1360, -1.9, 0.48)
    await view(1, 'ember', -656, 64, -816, -0.7, 0.056)
    await view(2, 'glass', 768, 49, -160, 1.3, 0.04)
    await show('sails', 814, 57, -135, 1.17, -0.19)
    const blade = await page.evaluate(() => {
      const { plants } = window.sim
      return plants
        .features()
        .filter((f) => plants.nameOf(f) === 'glass sedge')
        .sort((a, b) => b.height - a.height)[0]
    })
    assert.ok(blade)
    await show('sedge', blade.x, blade.y + 1.12, blade.z - 2.1, 0, 0.27)
    await key('0')
    await wait(300)
    assert.match(await page.textContent('#tf-focus'), /glass sedge/i)
    await key('t')
    await view(0, 'bud', -243.3, 78.48, -631.3, 0.33, 0.53)
    await hour(22)
    await photos('flowers')
    await view(0, 'meadow', -239, 79, -632, 0.065, 0.13)
    await view(4, 'pools', -417, 6, -324, -1.76, -0.02)
    await view(4, 'lantern', -490, 9, -366, 0, -0.38)
    await pacing('lanterns')
    const halo = () =>
      page.evaluate(() => window.sim.camera._postProcesses.filter((p) => p?.name === 'pollenHalo').length)
    assert.equal(await halo(), 1)
    await page.evaluate(() => window.sim.settings('economy'))
    await wait(600)
    assert.equal(await halo(), 0)
    await photos('economy')
    await page.evaluate(() => window.sim.settings('balanced'))
    await hour(12)
    assert.equal(await halo(), 0)
    await photos('marsh')
    await pacing('day')
    await hour(22)
    assert.equal(await halo(), 1)
    await view(4, 'wetlands', -479, 6.9, -351, -0.82, -0.26)
    await view(0, 'glade', -236, 78, -628, 0.31, 0.136)
    await pacing('moving glade', -0.23)
    const samples = () => page.evaluate(() => window.samples)
    assert.ok((await samples()).every((v) => v === 0))
    await pose(-237, 78.66, -628, 0.28, 1.38)
    await key('f')
    await page.keyboard.down('w')
    await wait(740)
    assert.ok((await samples())[7] > 0)
    await photos('footfall')
    await page.keyboard.up('w')
    await key('f')
    await wait(250)
    assert.ok((await samples()).every((v) => v === 0))
    await key('r')
    await wait(600)
    await key('e')
    await wait(500)
    assert.ok(await page.evaluate(() => window.sim.aircraft.occupied))
    await page.evaluate(() => {
      const { aircraft: a } = window.sim
      a.setRelaxed(true)
      Object.assign(a, {
        x: -265,
        y: 5.4,
        holdY: 5.4,
        z: -213,
        grounded: false,
        yaw: 0,
        aimYaw: 0,
        aimPitch: 0.37,
        vz: 25,
      })
    })
    await page.keyboard.down('w')
    await wait(930)
    assert.ok((await samples())[7] > 3)
    await photos('flight')
    await page.keyboard.down('b')
    await photos('wash')
    await page.keyboard.up('b')
    await page.keyboard.up('w')
    assert.deepEqual(errors, [])
    console.log('passed')
  } catch (e) {
    console.log(
      await page
        .locator('#operate')
        .textContent()
        .catch(() => ''),
      errors.slice(0, 2),
    )
    await photos('failure').catch(() => {})
    throw e
  } finally {
    await page.close()
  }
}
try {
  for (const gl of [false, true]) {
    if (process.argv.includes(gl ? 'gpu' : 'gl')) continue
    await run(gl)
  }
} finally {
  await browser.close()
  await vite.close()
}
