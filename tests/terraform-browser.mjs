import assert from 'node:assert/strict'
import { createServer } from 'vite'
import { chromium } from 'playwright'
import { mkdirSync } from 'node:fs'
mkdirSync('tests/output', { recursive: true })
// Expose the same camera and world as the game, only to this isolated test server.
const vite = await createServer({
  cacheDir: 'tests/output/vite-terrain',
  server: { port: 4327, host: '127.0.0.1', hmr: false },
  plugins: [
    {
      name: 'earth-check',
      enforce: 'pre',
      transform(source, id) {
        if (id.endsWith('/src/main.ts'))
          return source.replace(
            'engine.runRenderLoop(frame)',
            'window.sim={store,player,aircraft,scene,land,region,engine};engine.runRenderLoop(frame)',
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
  const prefix = 'tests/output/tf-' + (gl ? 'gl' : 'gpu') + '-'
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
  const url = vite.resolvedUrls.local[0] + '?world=kestrel&day=0&hour=8.6&weather=Clear' + (gl ? '&renderer=webgl' : '')
  async function enter(suffix = '') {
    await page.goto(url + suffix)
    await page.waitForSelector('body.ready', { state: 'attached', timeout: 30000 })
    await page.click('#play')
    await lock()
    await wait(600)
  }
  const point = async (x, z, h = 22, d = 15, yaw = 0) => {
    await page.evaluate(
      ({ x, z, h, d, yaw }) => {
        const { player: p } = window.sim
        p.stop()
        Object.assign(p, {
          x: x - d * Math.sin(yaw),
          z: z - d * Math.cos(yaw),
          y: p.structures.sample(x, z) + h,
          yaw,
          pitch: Math.atan2(h, d),
        })
      },
      { x, z, h, d, yaw },
    )
    await wait(80)
  }
  const stats = () =>
    page.evaluate(() => {
      const {
        store: { earth, status },
        player: p,
        land,
      } = window.sim
      return {
        count: earth.offsets.size,
        undo: earth.undo.length,
        redo: earth.redo.length,
        height: p.structures.sample(-640, -816),
        status,
        tiles: land.tiles.filter((t) => t.detailed).length,
      }
    })
  const saved = () =>
    page.waitForFunction(() => window.sim.store.status === 'Saved locally', null, { timeout: 5000 })
  const frames = async (name) => {
    const data = await page.evaluate(async () => {
      const a = []
      let last = performance.now()
      for (let i = 0; i < 100; i++) {
        await new Promise(requestAnimationFrame)
        const now = performance.now()
        if (i > 0) a.push(now - last)
        last = now
      }
      const avg = a.reduce((x, y) => x + y, 0) / a.length
      a.sort((a, b) => a - b)
      return {
        fps: +(1000 / avg).toFixed(1),
        avg: +avg.toFixed(2),
        p95: +a[94].toFixed(2),
        worst: +a.at(-1).toFixed(2),
      }
    })
    console.log(name, data)
  }
  try {
    await enter()
    assert.equal(await page.evaluate(() => window.sim.engine.isWebGPU), !gl)
    console.log(
      await page.evaluate(async () => {
        const i = (await navigator.gpu?.requestAdapter())?.info
        return [i?.architecture, i?.vendor, i?.isFallbackAdapter]
      }),
    )
    await press('t')
    await page.evaluate(() => (window.sim.player.pitch = 0.74))
    await press('Enter')
    await wait(150)
    console.log('spawn', await txt('focus'))
    assert.match(await txt('focus'), /aircraft|launch site/)
    assert.equal((await stats()).count, 0)
    await press('Tab')
    await shot('palette')
    await page.click('#tf-meadow')
    await lock()
    await page.waitForFunction(
      () => document.querySelector('#tf-data').textContent.includes('bricks'),
      null,
      { timeout: 5000 },
    )
    console.log('study', await txt('data'))
    await shot('portal')
    await press('l')
    await press('i')
    await shot('bore')
    await press('i')
    await shot('room')
    await frames('chamber')
    await press('v')
    await press('l')
    await wait(200)
    assert.ok(
      await page.evaluate(() => !window.sim.player.airborne && !window.sim.scene.getMeshByName('Bore study')),
    )
    const before = await stats()
    assert.equal(before.count, 0)
    await press('f')
    // Raise an existing tree from below and reverse. Its identity and height above ground persist.
    await point(-214, -614, 32, 0)
    const trunk = () =>
      page.evaluate(() => {
        const { region, player } = window.sim
        for (let i = 0; i < region.trees.length; i += 5) {
          const [x, y, z] = region.trees.subarray(i, i + 3)
          if (x === -214 && z === -614) return { y, surface: player.structures.sample(x, z) }
        }
      })
    const tree = await trunk()
    await press('Enter')
    const moved = await trunk()
    assert.ok(moved.y > tree.y + 1 && Math.abs(moved.y - moved.surface) < 0.001)
    await press('Control+z')
    assert.deepEqual(await trunk(), tree)
    await point(-640, -816, 10, 0)
    await press('f')
    await wait(100)
    await press('Enter')
    await wait(120)
    assert.ok((await stats()).height > before.height + 1)
    await press('Control+z')
    await press('f')
    await point(-640, -816)
    await press('g')
    await page.mouse.wheel(0, -100)
    await wait(100)
    await page.mouse.down()
    await frames('continuous sculpt')
    await page.mouse.up()
    await saved()
    const raised = await stats()
    console.log('raised', raised)
    assert.equal(raised.undo, 1)
    assert.ok(raised.height > before.height + 6)
    assert.ok(raised.tiles > 0)
    await press('Control+z')
    assert.equal((await stats()).count, 0)
    await press('Control+y')
    assert.equal((await stats()).height, raised.height)
    await point(-640, -816, 12, 16)
    await press('c')
    await press('3')
    await press('r')
    await point(-628, -816)
    await press('Enter')
    await saved()
    await press('5')
    await point(-628, -816, 24, 9)
    await press('Enter')
    await point(-628, -780, 42, 55, 0.23)
    await shot('grade')
    await press('Enter')
    await point(-624, -802, 16, 49, -0.87)
    await press('3')
    await shot('earthworks')
    await press('6')
    await press('Equal')
    await point(-640, -808, 25, 5)
    await press('Enter')
    await press('4')
    await press('Enter')
    await press('2')
    await press('Enter')
    await press('7')
    await press('Enter')
    await saved()
    const sculpted = await stats()
    console.log('sculpted', sculpted)
    assert.equal(sculpted.undo, 7)
    await point(-640, -816, 28, 3)
    await press('3')
    await shot('flatten')
    await press('t')
    await point(-640, -816, 7, 0)
    await press('f')
    await wait(220)
    assert.ok(await page.evaluate(() => Math.abs(window.sim.player.y - window.sim.player.floor()) < 0.002))
    await press('b')
    await shot('construction')
    await press('b')
    await enter()
    const loaded = await stats()
    assert.equal(loaded.count, sculpted.count)
    assert.equal(loaded.height, sculpted.height)
    assert.equal(loaded.undo, 0)
    await press('f')
    await point(-624, -802, 19, 43, -0.87)
    await shot('reloaded')
    await frames('saved earthworks')
    await press('t')
    await point(-640, -816, 34, 3)
    await press('v')
    await page.waitForFunction(() => !!window.sim.scene.getMeshByName('Bore study'), null, { timeout: 6000 })
    await shot('custom')
    await press('v')
    // Build on a separate groomed pad. Verify both ordinary strokes and history
    // respect new structures. Then land from a known airborne pose under assisted flight.
    await point(-664, -840, 18, 7)
    await press('g')
    await press('r')
    await press('1')
    for (let i = 0; i < 5; i++) await press('Enter')
    await point(-664, -840, 18, 7)
    await press('c')
    await press('3')
    await press('Enter')
    await point(-664, -840, 14, 10)
    await press('t')
    await press('b')
    await wait(220)
    await press('Enter')
    await wait(220)
    assert.ok(await page.evaluate(() => window.sim.player.structures.entries.size > 0))
    await shot('foundation')
    await press('b')
    await press('t')
    await press('Control+z')
    await wait(140)
    assert.match(await txt('focus'), /outpost/)
    await press('1')
    await press('Enter')
    await wait(140)
    assert.match(await txt('focus'), /outpost/)
    await press('t')
    await press('b')
    await press('Control+z')
    await press('b')
    assert.equal(await page.evaluate(() => window.sim.player.structures.entries.size), 0)
    const deck = await page.evaluate(() => {
      const { player: p, aircraft: a } = window.sim
      const ground = p.structures.sample(-664, -840)
      Object.assign(a, {
        x: -664,
        y: ground + 5,
        z: -840,
        grounded: false,
        occupied: true,
        holdY: ground + 5,
      })
      p.airborne = false
      a.terrain()
      return ground
    })
    await wait(200)
    await press('g')
    await page.waitForFunction(() => window.sim.aircraft.grounded, null, { timeout: 7000 })
    const touchdown = await page.evaluate(() => {
      const a = window.sim.aircraft
      return { x: a.x, y: a.y - a.config.gear, z: a.z, hazard: a.hazard }
    })
    console.log('landing', deck, touchdown)
    assert.ok(Math.abs(touchdown.y - deck) < 0.2)
    await shot('landing')
    await press('e')
    await wait(220)
    assert.ok(await page.evaluate(() => !window.sim.aircraft.occupied))
    await press('t')
    await press('Control+z')
    await wait(100)
    assert.match(await txt('focus'), /aircraft/)
    await press('t')
    await press('f')
    await press('p')
    await point(-645, -820, 16, 59, 1.36)
    await shot('shelf')
    await point(-645, -819, 14, 52, -0.12)
    await shot('basin')
    await point(-645, -819, 13, 55, -1.63)
    await shot('ridge')
    await press('p')
    await press('t')
    await point(-630, -810, 15, 57, 1.28)
    await press('3')
    await shot('site')
    await press('t')
    await enter('&seed=123')
    assert.equal((await stats()).count, 0)
    await press('t')
    await press('Tab')
    await page
      .locator('#tf-menu input')
      .first()
      .evaluate((el) => {
        el.value = '32'
        el.dispatchEvent(new Event('input'))
      })
    await page.click('#tf-resume')
    await lock()
    await press('f')
    await point(-512, -768, 70, 0)
    await press('g')
    await page.mouse.down()
    await frames('32 m brush across four tiles')
    await page.mouse.up()
    await saved()
    console.log('boundary', await stats())
    assert.ok((await stats()).tiles >= 4)
    // Read Babylon's updated positions on all four sides of the common corner.
    const seam = await page.evaluate(() => {
      const { land, player } = window.sim
      const sides = []
      for (const tile of land.tiles.filter((t) => t.detailed)) {
        const vertices = tile.mesh.getVerticesData('position')
        for (let i = 0; i < vertices.length; i += 3) {
          if (vertices[i] === -512 && vertices[i + 2] === -768)
            sides.push(Math.abs(vertices[i + 1] - player.structures.sample(-512, -768)))
        }
      }
      return sides
    })
    console.log('seam errors', seam)
    assert.equal(seam.length, 4)
    assert.ok(seam.every((v) => v < 0.0001))
    await press('Control+z')
    assert.equal((await stats()).count, 0)
    await point(0, 0, 100, 0)
    await shot('lake')
    await page.addInitScript(() => Object.defineProperty(window, 'indexedDB', { value: undefined }))
    await enter()
    await press('f')
    await point(-640, -816)
    await press('t')
    await press('Enter')
    assert.equal((await stats()).status, 'Session only')
    assert.ok((await stats()).count)
    assert.deepEqual(errors, [])
    console.log(prefix, 'passed')
  } catch (e) {
    console.log(await stats().catch(() => null), await txt('focus').catch(() => null), errors.slice(0, 3))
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
