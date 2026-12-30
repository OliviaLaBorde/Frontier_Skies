import assert from 'node:assert/strict'
import { createServer } from 'vite'
import { chromium } from 'playwright'
import { mkdirSync } from 'node:fs'
mkdirSync('tests/output', { recursive: true })
const vite = await createServer({
  cacheDir: 'tests/output/vite-island',
  server: { host: '127.0.0.1', port: 4365, hmr: false, watch: null },
  plugins: [
    {
      name: 'island-browser-check',
      enforce: 'pre',
      transform(source, id) {
        if (id.endsWith('/src/main.ts'))
          return source.replace(
            'engine.runRenderLoop(frame)',
            'window.sim={player,store,patches,aircraft,camera,scene,engine,climate,build,book,region};engine.runRenderLoop(frame)',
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
  const prefix = 'tests/output/island-browser-' + (gl ? 'gl' : 'gpu') + '-'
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
    // First-time Vite dependency optimization can outlast the interaction
    // timeout. Wait for the game's ready state separately from navigation.
    await page.goto(location, { waitUntil: 'domcontentloaded', timeout: 60000 })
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

    const me = () =>
      page.evaluate(() => {
        const { player: p, aircraft: a } = window.sim
        return {
          pilot: [p.x, p.y, p.z, p.airborne, p.swimming],
          ship: [a.x, a.y, a.z, a.occupied, a.grounded, a.agl, a.hazard],
        }
      })
    console.log('spawn', await me())
    await photos('start')
    await key('e')
    assert.ok((await me()).ship[3])
    await page.keyboard.down('Space')
    await page.waitForFunction(() => window.sim.aircraft.agl > 5)
    await page.keyboard.up('Space')
    await page.keyboard.down('w')
    await page.waitForFunction(() => window.sim.aircraft.z < -1510, undefined, { timeout: 13000 })
    await page.keyboard.up('w')
    await photos('depart')
    // Continue this actual take-off through the cloud gap, accelerating
    // fixed ticks only. No reposition or collision disabling on this route.
    const route = await page.evaluate(() => {
      const { aircraft: a, store } = window.sim
      a.setRelaxed(true)
      const fly = (keys, until, limit) => {
        const held = new Set(keys)
        while (limit-- > 0 && !until()) a.step(held)
      }
      fly(['KeyX'], () => a.speed < 0.05, 400)
      fly(['ShiftLeft', 'KeyX'], () => a.y < -533, 5000)
      const low = a.y
      a.aimYaw = 0
      fly(['KeyW'], () => a.z > -1200, 1300)
      fly(['KeyX'], () => a.speed < 0.05, 400)
      return {
        low,
        x: a.x,
        y: a.y,
        z: a.z,
        ceiling: store.mine.span(a.x, a.y, a.z).ceiling,
        hazard: a.hazard,
      }
    })
    console.log('underflight', route)
    assert.ok(
      route.low < -530 && route.z > -1201 && route.ceiling > route.y && Number.isFinite(route.ceiling),
    )
    assert.equal(route.hazard, 'Open sky')
    await wait(700)
    await photos('underflight')
    await page.evaluate(() => {
      window.sim.aircraft.lookY = -0.45
    })
    await wait(650)
    await photos('flight')
    const pacing = await page.evaluate(async () => {
      const frame = () => new Promise(requestAnimationFrame)
      let t = await frame()
      const intervals = []
      for (let i = 0; i < 120; i++) {
        const next = await frame()
        intervals.push(next - t)
        t = next
      }
      return {
        fps: 120000 / intervals.reduce((a, b) => a + b),
        p95: intervals.sort((a, b) => a - b)[113],
        width: window.sim.engine.getRenderWidth(),
      }
    })
    console.log('underflight pacing', pacing)
    await key('r')
    await key('f')
    const point = async (name, x, y, z, yaw, pitch) => {
      await pose(x, y, z, yaw, pitch)
      await wait(450)
      await photos(name)
    }
    await point('rim', -1120, -85, -2010, 0.67, -0.12)
    await point('satellite', -1260, 98, -1740, 1.44, 0.16)
    await point('keel', -164, -564, -1140, 2.7, -0.53)
    await point('cape', -643, 108, -1550, 2.71, 0.11)
    await point('sky', -530, -36, -1800, 1.55, 0.13)
    await hour(22)
    await point('night', -164, -564, -1140, 2.7, -0.53)
    await hour(16)
    await key('u')
    await photos('region')
    await page.click('#shelf')
    assert.equal(await page.evaluate(() => window.sim.book.pin.altitude), -223)
    await photos('atlas')
    await page.click('#clear-pin')
    await key('u')
    await lock()
    await pose(-208, -234, -1350, 0, -1.52)
    await key('8')
    await frame()
    await photos('dig')
    await key('Enter')
    await page.waitForFunction(
      () =>
        window.sim.store.mine.undo.length &&
        !window.sim.patches.busy &&
        window.sim.store.status === 'Saved locally',
      undefined,
      { timeout: 12000 },
    )
    await key('t')
    const hole = () => page.evaluate(() => window.sim.store.mine.span(-208, -255, -1349.5).ceiling)
    const ceiling = await hole()
    console.log('new ceiling', ceiling)
    assert.ok(ceiling > -222 && ceiling < -217)
    await photos('hole')
    await pose(-236, -244, -1350, 0, -Math.PI / 2)
    await key('b')
    await key('Tab')
    await page.locator('#piece-search').fill('Peregrine hangar')
    await page.locator('[data-piece="hangar"]').click()
    await lock()
    await frame()
    console.log('suspension preview', await fit())
    await photos('preview')
    assert.match(await fit(), /Ready/)
    await key('Enter')
    await frame()
    await save()
    const deck = (await parts()).find((p) => p.kind === 'bayDeck')
    console.log(deck)
    assert.ok(deck?.suspended)
    assert.equal((await parts()).filter((p) => p.kind === 'column').length, 4)
    await key('b')
    const { x, y, z } = deck
    await point('hangar', x + 23, y - 5, z - 32, -0.64, -0.26)
    await point('apron', x + 7, y + 3, z - 27, -0.29, 0)
    await enter()
    assert.equal((await parts()).find((p) => p.kind === 'bayDeck')?.y, y)
    assert.equal(await hole(), ceiling)
    await key('e')
    await page.evaluate(({ x, y, z }) => {
      const { aircraft: a } = window.sim
      Object.assign(a, { x, y: y + 3, holdY: y + 3, z: z - 26, yaw: 0, aimYaw: 0, grounded: false })
      a.terrain()
    }, deck)
    await wait(500)
    await photos('arrival')
    console.log('approach', await me())
    await page.keyboard.down('q')
    await page.keyboard.down('w')
    await page.waitForFunction((z) => window.sim.aircraft.z >= z - 1.34, z, { timeout: 18000 })
    await page.keyboard.up('w')
    await wait(1200)
    await page.keyboard.up('q')
    console.log('inside', await me())
    await key('g')
    await page.waitForFunction(() => window.sim.aircraft.grounded, undefined, { timeout: 8500 })
    await key('e')
    await wait(500)
    const parked = await me()
    console.log('parked', parked)
    assert.ok(!parked.ship[3] && !parked.pilot[4] && Math.abs(parked.pilot[1] - y - 1.73) < 0.08)
    await photos('parked')
    await key('e')
    assert.ok((await me()).ship[3])
    await key('r')
    await key('h')
    await photos('settings')
    assert.equal(await page.inputValue('#world'), 'aether')
    await page.selectOption('#world', 'kestrel')
    await page.waitForURL(/world=kestrel/)
    await page.waitForSelector('body.ready', { state: 'attached', timeout: 60000 })
    assert.equal((await parts()).length, 0)
    assert.equal(await page.evaluate(() => window.sim.store.mine.blocks.size), 0)
    assert.equal((await me()).pilot[0], -236)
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
