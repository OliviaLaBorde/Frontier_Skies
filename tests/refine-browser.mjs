import assert from 'node:assert/strict'
import { createServer } from 'vite'
import { chromium } from 'playwright'
import { mkdirSync } from 'node:fs'
mkdirSync('tests/output', { recursive: true })
// Expose the same camera and world as the game, only to this isolated test server.
const vite = await createServer({
  cacheDir: 'tests/output/vite-refine',
  server: { port: 4342, host: '127.0.0.1', hmr: false },
  plugins: [
    {
      name: 'earth-check',
      enforce: 'pre',
      transform(source, id) {
        if (id.endsWith('/src/main.ts'))
          return source.replace(
            'engine.runRenderLoop(frame)',
            'window.sim={store,player,aircraft,scene,land,region,engine,patches,cavern,climate};engine.runRenderLoop(frame)',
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
  const prefix = 'tests/output/form-' + (gl ? 'gl' : 'gpu') + '-'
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
    vite.resolvedUrls.local[0] + '?world=kestrel&day=0&hour=12&weather=Clear' + (gl ? '&renderer=webgl' : '')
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
    await page.evaluate(
      () => new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(() => done()))),
    )
    await wait(85)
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
  try {
    await enter()
    assert.equal(await page.evaluate(() => window.sim.engine.isWebGPU), !gl)
    console.log(
      await page.evaluate(async () => {
        const i = (await navigator.gpu?.requestAdapter())?.info
        return [i?.vendor, i?.architecture, i?.isFallbackAdapter]
      }),
    )

    const pick = async (name, axis) => {
      await press('Tab')
      await page.locator('[data-brush="' + name + '"]').click()
      if (axis) await page.locator('[data-axis="' + axis + '"]').click()
      await page.click('#tf-resume')
      await lock()
      await wait(180)
    }
    async function wheel(amount, mod) {
      if (mod) await page.keyboard.down(mod)
      for (let i = 0; i < Math.abs(amount); i++) await page.mouse.wheel(0, -120 * Math.sign(amount))
      if (mod) await page.keyboard.up(mod)
      await wait(120)
    }
    async function apply() {
      await press('Enter')
      await settle()
    }
    const metric = (z) =>
      page.evaluate((z) => {
        const {
          store: { mine },
          player,
        } = window.sim
        const x = -640,
          y = player.y
        const wall = mine.ray({ x, y, z }, Math.PI / 2, 0, 0).hit.x
        const far = mine.ray({ x, y, z }, -Math.PI / 2, 0, 0).hit.x
        return { wall, far, floor: mine.span(x, y, z).floor }
      }, z)
    const ray = () =>
      page.evaluate(() => {
        const {
          store: { mine },
          player: p,
        } = window.sim
        return mine.ray(p, p.yaw, p.pitch, 0)?.hit
      })
    const tool = (name) =>
      page.waitForFunction((v) => document.getElementById('tf-tool').textContent === v, name, {
        timeout: 5000,
      })
    await press('t')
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

    await press('Tab')
    await page.click('[data-brush="Box"]')
    await page.click('[data-axis="Custom"]')
    await shot('angles')
    await page.click('[data-axis="Level"]')
    await shot('palette')
    await page.click('#tf-resume')
    await lock()
    await wheel(2)
    await tool('Box')
    await shot('box')
    await page.mouse.down()
    await page.waitForFunction(() => {
      const {
        player: p,
        store: { mine },
      } = window.sim
      return mine.value(-640, p.y, -789) > 0
    })
    await page.mouse.up()
    await settle()
    const cut = await state()
    console.log('box', cut, await ray())
    assert.ok(cut.history === 1 && cut.levels.length === 3)
    const end = (await ray()).z
    assert.ok(end > -792)
    await shot('cut')
    await press('t')
    await page.keyboard.down('w')
    await page.waitForFunction(() => window.sim.player.z > -802.5, undefined, { timeout: 12000 })
    await page.keyboard.up('w')
    await wait(250)
    const walk = await state()
    console.log('walk', walk)
    await shot('gallery')
    await frames()
    assert.ok(walk.grounded && walk.z > -805)
    assert.ok(Math.abs(walk.span.ceiling - walk.span.floor - 4) < 0.05)
    await press('f')
    const side = async (z) => pose(-640, walk.y + 0.18, z, Math.PI / 2, 0)
    await side(-799)
    await press('8')
    await pick('Drill')
    await wheel(-8)
    await wheel(-2, 'Shift')
    await apply()
    const rough = await metric(-799)
    console.log('rough', rough)
    assert.ok(rough.wall > -636.2)
    await press('t')
    const glance = () => pose(-639.85, walk.y + 0.18, -802, 0.855, 0)
    await glance()
    await shot('rough')
    await side(-799)
    await press('8')
    await press(']')
    await wheel(7)
    await tool('Smooth')
    await shot('smooth')
    await page.mouse.down()
    await page.waitForFunction(
      () => {
        const {
          player: p,
          store: { mine },
        } = window.sim
        return mine.ray(p, p.yaw, p.pitch, 0).hit.x < -636.56
      },
      undefined,
      { timeout: 6000 },
    )
    await page.mouse.up()
    await settle()
    const smoothed = await metric(-799)
    console.log('smoothed', smoothed, await txt('work'))
    assert.ok(smoothed.wall < rough.wall - 0.03)
    assert.equal(smoothed.far, rough.far)
    assert.equal((await state()).history, 3)
    await page.mouse.down({ button: 'right' })
    await page.mouse.up({ button: 'right' })
    await wait(160)
    await tool('Polish')
    await apply()
    const polished = await metric(-799)
    console.log('polished', polished, await txt('work'))
    assert.ok(polished.wall < smoothed.wall)
    await press('t')
    await glance()
    await shot('rounded')
    await press('3')
    await wait(130)
    await tool('Flatten')
    await pick('Flatten', 'Level')
    await side(-795.5)
    await press('c')
    await side(-799)
    await page.waitForFunction(
      () => /Pinned/.test(document.getElementById('tf-grid').textContent),
      undefined,
      { timeout: 5000 },
    )
    await shot('plane')
    await apply()
    const flat = await metric(-799)
    console.log('flat', flat)
    assert.ok(Math.abs(flat.wall + 637) < 0.03)
    const pinnedY = (await state()).y
    await page.keyboard.down('Control')
    await wait(180)
    await press('z')
    await page.keyboard.up('Control')
    await settle()
    assert.equal((await state()).y, pinnedY)
    assert.deepEqual(await metric(-799), polished)
    await press('Control+y')
    await settle()
    assert.deepEqual(await metric(-799), flat)
    await press('t')
    await glance()
    await shot('flat')
    await pose(-640, walk.y + 0.22, end - 5, 0, 0)
    await press('8')
    await pick('Cylinder', 'Level')
    await wheel(-4)
    await shot('cylinder')
    await apply()
    const deeper = await ray()
    console.log('cylinder', deeper, await txt('scale'))
    assert.ok(Math.abs(deeper.z - end - 5.5) < 0.05)
    await press('t')
    await shot('round-cut')
    await pose(-640, walk.y + 0.15, -794, 0, -1.57)
    await press('8')
    await pick('Cylinder', 'Vertical')
    await page.mouse.down()
    await page.waitForFunction(() => {
      const {
        player: p,
        store: { mine },
      } = window.sim
      return mine.span(p.x, p.y, p.z).ceiling === Infinity
    })
    await page.mouse.up()
    await settle()
    assert.equal((await state()).span.ceiling, Infinity)
    await press('t')
    await press('l')
    await shot('shaft')
    await pose(-640, walk.y, -802, 0, 0.04)
    await wait(500)
    await shot('sun')
    const keep = await state()
    await enter()
    await settle()
    assert.equal((await state()).triangles, keep.triangles)
    await press('f')
    await pose(-640, walk.y, -802, 0, 0.04)
    await press('l')
    await shot('return')
    await pose(-641.95, walk.y + 0.65, -799.9, 0.22, 0.045)
    await shot('side')
    await pose(-640, walk.y + 0.15, -794, Math.PI, -0.15)
    await shot('back')
    await side(-799)
    assert.deepEqual(await metric(-799), flat)
    await press('f')
    await press('4')
    await wait(170)
    await tool('Smooth')
    await press('8')
    await wait(130)
    await tool('Excavate')
    await pick('Box')
    await press('r')
    await wait(260)
    console.log('protected', await txt('focus'))
    assert.match(await txt('focus'), /Step back/)
    await apply()
    assert.equal((await state()).history, 0)
    // Use the rectangular floor and ceiling as real building surfaces.
    await press('t')
    await press('f')
    await pose(-640, walk.y + 1, -808, 0, Math.atan2(2.73, 4))
    await press('b')
    await wait(250)
    const place = async (kind) => {
      await press('Tab')
      await page.locator('[data-piece="' + kind + '"]').click()
      await lock()
      await wait(230)
      await press('Enter')
      await wait(260)
      const entry = await page.evaluate(
        (k) => [...window.sim.player.structures.entries.values()].find((e) => e.part.kind === k)?.part,
        kind,
      )
      assert.ok(entry, kind + ' missing')
      return entry
    }
    const deck = await place('foundation')
    assert.ok(Math.abs(deck.y - flat.floor - 0.38) < 0.02)
    await pose(deck.x, walk.y, deck.z, 0, -1.57)
    const light = await place('lamp')
    assert.ok(Math.abs(light.y - walk.span.ceiling) < 0.05)
    await pose(deck.x, deck.y + 2.8, deck.z - 3, 0, Math.atan2(2.8, 4.35))
    await place('bench')
    for (const side of [-1, 1]) {
      await pose(deck.x + side * 1.35, deck.y + 2.8, deck.z - 3, 0, Math.atan2(2.8, 4.35))
      await place('beacon')
    }
    await press('b')
    await press('l')
    await pose(deck.x - 1.62, walk.y + 0.1, deck.z - 4.9, 0.28, -0.015)
    await shot('workshop')
    const parts = () =>
      page.evaluate(() => [...window.sim.player.structures.entries.values()].map((e) => e.part.kind))
    console.log('outpost', await parts())
    assert.equal((await parts()).length, 5)
    await pose(deck.x, deck.y + 2, deck.z - 1.8, Math.PI / 2, 0)
    await press('4')
    await tool('Smooth')
    // Existing builds reserve their volume during backfill. They no longer
    // block nearby excavation. Roughen this flat wall before smoothing.
    const original = await parts()
    const beforeCut = await metric(deck.z - 1.8)
    // The previous cutter was a backfilling Box. 8 explicitly selects
    // Drill, then X recalls the finishing setup.
    await press('8')
    await tool('Excavate')
    await apply()
    const roughCut = await metric(deck.z - 1.8)
    assert.ok(roughCut.wall > beforeCut.wall + 0.2)
    assert.equal((await state()).history, 1)
    await press('x')
    await tool('Smooth')
    await apply()
    assert.equal((await state()).history, 2)
    assert.deepEqual(await parts(), original)
    await press('Control+z')
    await settle()
    assert.deepEqual(await metric(deck.z - 1.8), roughCut)
    await press('Control+z')
    await settle()
    assert.deepEqual(await metric(deck.z - 1.8), beforeCut)
    assert.deepEqual(await parts(), original)
    assert.equal((await state()).history, 0)
    await press('t')
    await pose(deck.x, deck.y + 1.85, deck.z - 1, 0, 0.07)
    await press('f')
    await wait(420)
    assert.ok(Math.abs((await state()).y - deck.y - 1.73) < 0.04)
    await shot('desk')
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
