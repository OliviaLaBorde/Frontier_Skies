import assert from 'node:assert/strict'
import { createServer } from 'vite'
import { chromium } from 'playwright'
import { mkdirSync } from 'node:fs'
mkdirSync('tests/output', { recursive: true })
// Expose the same camera and world as the game, only to this isolated test server.
const vite = await createServer({
  cacheDir: 'tests/output/vite-excavate',
  server: { port: 4329, host: '127.0.0.1', hmr: false },
  plugins: [
    {
      name: 'earth-check',
      enforce: 'pre',
      transform(source, id) {
        if (id.endsWith('/src/main.ts'))
          return source.replace(
            'engine.runRenderLoop(frame)',
            'window.sim={store,player,aircraft,scene,land,region,engine,patches};engine.runRenderLoop(frame)',
          )
      },
    },
  ],
})
await vite.listen()
const browser = await chromium.launch({ channel: 'chrome', headless: true })
console.log('Chrome', browser.version())
async function run(gl) {
  const page = await browser.newPage({ viewport: { width: 1600, height: 900 } })
  const prefix = 'tests/output/mine-' + (gl ? 'gl' : 'gpu') + '-'
  const errors = []
  page.on('pageerror', (e) => {
    errors.push(e.message)
    console.log(e.message.slice(0, 300))
  })
  page.on('console', (m) => {
    const s = m.text()
    if (m.type() === 'error' || /GPUValidationError|compilation failed|GL_INVALID/.test(s)) {
      if (errors.length < 4) console.log(s.slice(0, 300))
      errors.push(s.slice(0, 200))
    }
    if (s.startsWith('Frontier Skies')) console.log(s)
  })
  const wait = (n) => page.waitForTimeout(n),
    press = (k) => page.keyboard.press(k),
    txt = (id) => page.locator('#tf-' + id).textContent()
  const shot = async (name) => {
    await wait(240)
    await page.screenshot({ path: prefix + name + '.jpg', quality: 96 })
  }
  const lock = () => page.waitForSelector('body.locked', { state: 'attached', timeout: 3000 })
  const url =
    vite.resolvedUrls.local[0] + '?world=kestrel&day=0&hour=8.6&weather=Clear' + (gl ? '&renderer=webgl' : '')
  async function enter(suffix = '') {
    await page.goto(url + suffix)
    await page.waitForSelector('body.ready', { state: 'attached', timeout: 30000 })
    await page.click('#play')
    await lock()
    await wait(600)
  }

  const state = () =>
    page.evaluate(() => {
      const {
        player: p,
        store: { mine, status },
        patches,
      } = window.sim
      return {
        x: p.x,
        y: p.y,
        z: p.z,
        grounded: p.grounded,
        airborne: p.airborne,
        status,
        blocks: mine.blocks.size,
        history: mine.undo.length,
        meshes: mine.installed.size,
        triangles: [...mine.installed.values()].reduce((sum, s) => sum + s.indices.length / 3, 0),
        busy: patches.busy,
        levels: mine.levels(-640, -804),
        span: mine.span(p.x, p.y, p.z),
      }
    })
  const pose = async (x, y, z, yaw, pitch) => {
    await page.evaluate(
      (o) => {
        const { player: p } = window.sim
        p.stop()
        Object.assign(p, o)
      },
      { x, y, z, yaw, pitch },
    )
    await wait(130)
  }
  const settle = async () => {
    await page.waitForFunction(() => !window.sim.patches.busy && window.sim.store.status === 'Saved locally')
    await wait(180)
  }
  const frames = async () => {
    const result = await page.evaluate(async () => {
      const a = []
      let last = performance.now()
      for (let i = 0; i < 100; i++) {
        await new Promise(requestAnimationFrame)
        const t = performance.now()
        if (i > 0) a.push(t - last)
        last = t
      }
      const mean = a.reduce((a, b) => a + b, 0) / a.length
      a.sort((a, b) => a - b)
      return {
        fps: +(1000 / mean).toFixed(1),
        mean: +mean.toFixed(2),
        p95: +a[94].toFixed(2),
        worst: +a.at(-1).toFixed(2),
      }
    })
    console.log(result)
  }
  const hold = async (key, ms) => {
    await page.keyboard.down(key)
    await wait(ms)
    await page.keyboard.up(key)
    await wait(280)
  }
  try {
    await enter()
    assert.equal(await page.evaluate(() => window.sim.engine.isWebGPU), !gl)
    console.log(
      await page.evaluate(async () => {
        const i = (await navigator.gpu?.requestAdapter())?.info
        return [i?.vendor, i?.architecture, i?.isFallbackAdapter]
      }),
    )
    await press('t')
    await press('8')
    await press('Tab')
    await shot('palette')
    await page.click('#tf-resume')
    await lock()
    // Reproduce the player's pit using the regular surface tool.
    await press('f')
    await pose(-640, 96, -816, 0, 1.57)
    await press('2')
    await press('g')
    for (let i = 0; i < 10; i++) await press('Enter')
    await settle()
    await press('f')
    const base = await state()
    console.log('pit', base)
    await pose(-640, base.y, -816, 0, 0)
    await press('8')
    await press('l')
    await shot('aim')
    await press('g')
    await page.mouse.down()
    await frames()
    await page.mouse.up()
    await settle()
    const carved = await state()
    console.log('carved', carved)
    await shot('portal')
    assert.equal(carved.history, 1)
    assert.ok(carved.meshes >= 4)
    assert.equal(carved.levels.length, 3)
    assert.ok(carved.levels[0] - carved.levels[1] > 5)
    assert.ok(carved.levels[1] - carved.levels[2] > 4.0)
    await press('Control+z')
    await settle()
    assert.equal((await state()).meshes, 0)
    await press('Control+y')
    await settle()
    assert.deepEqual((await state()).levels, carved.levels)
    await press('t')
    await hold('w', 3250)
    let walk = await state()
    console.log('on foot', walk)
    assert.ok(walk.z > -806 && walk.grounded && walk.span.ceiling < 60 && walk.y < base.y)
    await shot('inside')
    await press('t')
    await press('Control+z')
    await wait(240)
    assert.equal((await state()).blocks, carved.blocks)
    await press('t')
    await hold('d', 980)
    const wall = await state()
    console.log('wall', wall.x, wall.z)
    assert.ok(wall.x < -637.5 && wall.x > -639)
    await hold('a', 465)
    await press('f')
    await press('f')
    assert.ok((await state()).y < base.y)
    await pose(-640, walk.y, walk.z, Math.PI, -0.12)
    await shot('out')
    await frames()
    await hold('w', 3170)
    const returned = await state()
    console.log('walk back', returned.z, returned.y)
    assert.ok(returned.z < -813)
    await enter()
    await settle()
    const restored = await state()
    console.log('restored', restored)
    assert.deepEqual(restored.levels, carved.levels)
    assert.equal(restored.blocks, carved.blocks)
    assert.equal(restored.triangles, carved.triangles)
    await press('f')
    await pose(-640, base.y, -816, 0, 0)
    await press('l')
    await press('t')
    await press('8')
    await page.mouse.down({ button: 'right' })
    await page.mouse.up({ button: 'right' })
    await settle()
    const packed = await state()
    assert.notEqual(packed.triangles, restored.triangles)
    await press('Control+z')
    await settle()
    assert.equal((await state()).triangles, carved.triangles)
    await pose(-640, base.y, -806, 0, 0)
    const end = await page.evaluate(() => {
      const { player, store } = window.sim
      return store.mine.ray(player, 0, 0, 0.5).point.z
    })
    await press('g')
    for (let j = 0; j < 14; j++) await page.mouse.wheel(0, -120)
    await wait(200)
    await press('Enter')
    await settle()
    await shot('chamber')
    const large = await state()
    console.log('large', large)
    await press('t')
    await pose(-640, base.y - 1, -803, 0, -0.12)
    await shot('hall')
    await pose(-640, base.y + 1.3, end - 6, 0, Math.atan2(3.03, 6))
    await press('b')
    await wait(180)
    await press('Enter')
    await wait(220)
    await shot('foundation')
    const built = () =>
      page.evaluate(() => [...window.sim.player.structures.entries.values()].map((v) => v.part))
    console.log('underground', end, await built())
    const foundation = (await built())[0]
    assert.equal(foundation.kind, 'foundation')
    assert.ok(Math.abs(foundation.y - base.y + 1.73 - 0.38) < 0.02)
    await press('Tab')
    await page.locator('#piece-search').fill('Path light')
    await page.locator('[data-piece="beacon"]').click()
    await lock()
    await wait(240)
    for (const side of [-1, 1]) {
      const x = foundation.x + side * 1.35
      await pose(x, foundation.y + 3, foundation.z - 3, 0, Math.atan2(3, 4.3))
      await press('Enter')
      await wait(200)
    }
    console.log(
      'parts',
      (await built()).map((o) => o.kind),
    )
    await press('b')
    await pose(-640, base.y + 1.25, end - 8, 0, 0.17)
    await shot('outpost')
    await press('l')
    await shot('lights')
    assert.equal((await built()).filter((p) => p.kind === 'beacon').length, 2)
    await enter()
    assert.equal((await built()).length, 3)
    await press('f')
    await pose(-640, base.y + 1.6, end - 7, 0, 0.17)
    await press('l')
    await shot('reloaded')
    await pose(foundation.x, foundation.y + 2.4, foundation.z, Math.PI, 0)
    await press('f')
    await wait(360)
    const stood = await state()
    assert.ok(!stood.airborne && stood.grounded)
    assert.ok(Math.abs(stood.y - foundation.y - 1.73) < 0.015)
    console.log('on restored deck', stood.y)
    await shot('return')
    await hold('w', 2100)
    const offDeck = await state()
    assert.ok(offDeck.grounded && offDeck.z < foundation.z - 6 && offDeck.y < stood.y - 0.25)
    await press('8')
    await pose(foundation.x, offDeck.y, offDeck.z, 0, Math.atan2(1.73, foundation.z - offDeck.z))
    const beforeDig = await built()
    await press('Enter')
    await settle()
    assert.equal((await state()).history, 1)
    assert.deepEqual(await built(), beforeDig)
    await press('Control+z')
    await settle()
    assert.equal((await state()).history, 0)
    assert.deepEqual(await built(), beforeDig)
    await enter('&seed=91')
    assert.equal((await state()).blocks, 0)
    assert.deepEqual(errors, [])
    console.log(prefix, 'passed')
  } catch (e) {
    console.log(await state().catch(() => null), await txt('focus').catch(() => null), errors.slice(0, 3))
    await shot('failure')
    throw e
  } finally {
    await page.close()
  }
}
try {
  if (process.argv[2] !== 'gl') await run(false)
  if (process.argv[2] !== 'gpu') await run(true)
} finally {
  await browser.close()
  await vite.close()
}
