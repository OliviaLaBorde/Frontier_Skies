import assert from 'node:assert/strict'
import { createServer } from 'vite'
import { chromium } from 'playwright'
import { mkdirSync } from 'node:fs'
mkdirSync('tests/output', { recursive: true })
const vite = await createServer({
  cacheDir: 'tests/output/vite-strata',
  server: { host: '127.0.0.1', port: 4392, hmr: false, watch: null },
  plugins: [
    {
      name: 'reefs-check',
      enforce: 'pre',
      transform(source, id) {
        if (id.endsWith('/src/main.ts'))
          return source.replace(
            'engine.runRenderLoop(frame)',
            'window.sim={player,store,patches,aircraft,plants,camera,scene,engine,climate,build,book,region};engine.runRenderLoop(frame)',
          )
        if (id.endsWith('/src/build/builder.ts'))
          return source.replace('const canvas =', 'window.project=project;const canvas =')
      },
    },
  ],
})
await vite.listen()
const browser = await chromium.launch({ channel: 'chrome', headless: true })
console.log('Chrome', browser.version())
async function run(gl) {
  const page = await browser.newPage({ viewport: { width: 1600, height: 900 } })
  const prefix = 'tests/output/reef-' + (gl ? 'gl' : 'gpu') + '-'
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
  const parts = () => page.evaluate(() => window.project.parts)
  const save = () =>
    page.waitForFunction(() => document.querySelector('#save').textContent.includes('·  Saved'))
  const fit = () => page.locator('#fit').textContent()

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
    await photos('start')
    const count = await page.evaluate(() => window.sim.region.reefs.length)
    assert.ok(count > 50)
    console.log('fragments', count)
    await key('u')
    await page.click('#prism-reach')
    assert.deepEqual(await page.evaluate(() => window.sim.book.pin), {
      x: -1120,
      z: -1792,
      altitude: 156,
      label: 'Prism Reach',
    })
    await photos('atlas')
    await key('u')
    await lock()
    await key('f')
    await show('quartz', -629, 216, -1396, -1.97, 0)
    await key('0')
    await wait(300)
    console.log(await page.textContent('#tf-focus'))
    assert.match(await page.textContent('#tf-focus'), /crystal fan/i)
    const removed = async (expected) =>
      page.waitForFunction((n) => {
        const { store, plants, player } = window.sim
        const match = (f) => f.x === -635 && f.z === -1398
        let found = false
        player.contacts.nearby(-635, -1398, (f) => {
          if (match(f)) found = true
        })
        return store.landscape.removed.size === n && plants.features().some(match) === !n && found === !n
      }, expected)
    await key('Enter')
    await removed(1)
    await key('Control+z')
    await removed(0)
    await key('Control+y')
    await removed(1)
    await key('t')
    await show('belt', -736, 261, -1770, -1.6, 0.15)
    await pacing('belt', -1.6)
    await show('shelf', -1122, 221, -1931, 0.05, 0.4)
    await show('lode', -1093, 159, -1786, 0.21, -0.26)
    await pacing('lode')
    await show('rim', -1120, -85, -2010, 0.67, -0.12)
    await show('peak', -766, 355, 543, -1.45, -0.34)
    await pacing('cliffs', 0.55)
    await show('deep', -164, -564, -1140, 2.7, -0.53)
    await hour(7)
    await show('dawn', -1230, 185, -1880, 0.97, 0.22)
    await hour(12)
    await show('noon', -1148, 184, -1742, 2.67, 0.36)
    await hour(22)
    await show('night', -1093, 159, -1786, 0.21, -0.26)
    await show('dark', -872, 159, -1918, -0.46, 0.27)
    await hour(15.75)
    // Put a foundation on the detached terrain, then mine a separate
    // point across an eight-metre patch boundary. Keep both on reload.
    await pose(-1132, 165, -1793, 0, 1.48)
    await key('b')
    await key('1')
    await wait(400)
    console.log('support', await fit())
    assert.match(await fit(), /Ready/)
    await key('Enter')
    await page.waitForFunction(() => window.project.parts.length === 1)
    assert.equal((await parts())[0].kind, 'foundation')
    await save()
    await key('b')
    await pose(-1104, 161, -1793, 0, 1.42)
    await key('8')
    await wait(400)
    await key('Enter')
    await page.waitForFunction(
      () =>
        window.sim.store.mine.undo.length &&
        !window.sim.patches.busy &&
        window.sim.store.status === 'Saved locally',
      undefined,
      { timeout: 15000 },
    )
    await key('t')
    const surface = () => page.evaluate(() => window.sim.store.mine.span(-1104, 160, -1792).floor)
    const cut = await surface()
    console.log('excavated to', cut)
    assert.ok(cut < 155.8 && cut > 115)
    await show('cut', -1106, 158, -1795, 0.59, 0.61)
    await enter()
    assert.equal((await parts())[0].kind, 'foundation')
    assert.equal(await surface(), cut)
    await removed(1)
    await key('e')
    // Fly from the default apron to the saved waypoint. Accelerate the
    // fixed ticks between captures, using the regular controller and Havok.
    const crossing = await page.evaluate(() => {
      const { aircraft: a, book, plants } = window.sim
      const { x, z } = book.pin
      const range = () => Math.hypot(a.x - x, a.z - z)
      const fly = (keys, until, max, steer = false) => {
        const held = new Set(keys)
        for (let i = 0; i < max && !until(); i++) {
          if (steer) a.aimYaw = Math.atan2(x - a.x, z - a.z)
          if (i % 16 === 0) plants.update(window.sim.camera.position.clone().set(a.x, a.y, a.z), 1, 1)
          a.step(held)
        }
        if (!until()) throw Error('Flight leg ' + keys.join(' ') + ' stalled at ' + [a.x, a.y, a.z, a.hazard])
      }
      a.setRelaxed(true)
      fly(['Space'], () => a.y >= 420, 2600)
      fly(['KeyW'], () => range() < 43, 2000, true)
      fly(['KeyX'], () => a.speed < 0.1, 430)
      fly(['KeyQ', 'KeyW'], () => range() < 1.45, 700, true)
      a.aimYaw = 0
      fly(['ShiftLeft', 'KeyX'], () => a.y < 171, 2400)
      fly(['KeyX'], () => Math.abs(a.vy) < 0.15, 400)
      return [range(), a.y, a.hazard]
    })
    console.log('crossing', crossing)
    assert.ok(crossing[0] < 3 && crossing[1] > 159 && !crossing[2])
    await wait(750)
    console.log('approach', await page.evaluate(() => [window.sim.aircraft.hazard, window.sim.aircraft.agl]))
    await photos('approach')
    await key('g')
    await page.waitForFunction(() => window.sim.aircraft.grounded, undefined, { timeout: 14000 })
    await key('e')
    await wait(500)
    const parked = await page.evaluate(() => {
      const { aircraft: a, player: p } = window.sim
      return [a.grounded, a.occupied, p.y, p.swimming]
    })
    console.log('parked', parked)
    assert.ok(parked[0] && !parked[1] && Math.abs(parked[2] - 157.73) < 0.08 && !parked[3])
    await photos('parked')
    await key('e')
    assert.ok(await page.evaluate(() => window.sim.aircraft.occupied))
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
