import assert from 'node:assert/strict'
import { createServer } from 'vite'
import { chromium } from 'playwright'
import { mkdirSync } from 'node:fs'
mkdirSync('tests/output', { recursive: true })
const vite = await createServer({
  cacheDir: 'tests/output/vite-infra',
  server: { host: '127.0.0.1', port: 4348, hmr: false },
  plugins: [
    {
      name: 'infra-check',
      enforce: 'pre',
      transform(source, id) {
        if (id.endsWith('/src/main.ts'))
          return source.replace(
            'engine.runRenderLoop(frame)',
            'window.sim={player,store,patches,aircraft,camera,scene,engine,climate,build};engine.runRenderLoop(frame)',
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
  const prefix = 'tests/output/infra-' + (gl ? 'gl' : 'gpu') + '-'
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
    await wait(300)
  }
  const parts = () => page.evaluate(() => window.project.parts)
  const save = () =>
    page.waitForFunction(() => document.querySelector('#save').textContent.includes('·  Saved'))
  const fit = () => page.locator('#fit').textContent()

  const url =
    vite.resolvedUrls.local[0] + '?world=kestrel&seed=71403&hour=22&day=0&weather=Mist' + (gl ? '&renderer=webgl' : '')
  async function enter() {
    await page.goto(url)
    await page.waitForSelector('body.ready', { state: 'attached', timeout: 60000 })
    await page.click('#play')
    await lock()
    assert.equal(await page.evaluate(() => window.sim.engine.isWebGPU), !gl)
  }

  const frame = () =>
    page.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))))
  async function pick(id) {
    await key('Tab')
    await page.locator('#groups button', { hasText: /^All$/ }).click()
    await page.locator('[data-piece="' + id + '"]').click()
    await lock()
    await frame()
  }
  const aimTop = (x, y, z) => pose(x, y, z, 0, Math.PI / 2)
  try {
    await enter()

    const x = -1636,
      y = 205,
      z = -796
    const local = (a, b, c, yaw = 0, pitch = 0) => pose(x + a, y + b, z + c, yaw, pitch)
    const state = () =>
      page.evaluate(() => {
        const { aircraft: a, player: p, camera, store, patches, climate } = window.sim
        return {
          weather: climate.weather,
          p: [p.x, p.y, p.z, p.airborne, p.grounded],
          a: [a.x, a.y, a.z, a.agl, a.hazard, a.occupied, a.grounded, a.speed],
          cam: camera.position.asArray(),
          mining: [patches.busy, store.mine.undo.length, store.status],
          work: document.querySelector('#tf-guide').textContent,
        }
      })
    console.log(
      await page.evaluate(async () => {
        const i = (await navigator.gpu?.requestAdapter())?.info
        return [
          i?.vendor,
          i?.architecture,
          i?.isFallbackAdapter,
          window.sim.engine.getRenderWidth(),
          window.sim.engine.getRenderHeight(),
        ]
      }),
    )
    await key('f')
    await local(0, 1.73, -19)
    await key('8')
    await key('k')
    async function cut(d, change = false) {
      await local(0, 1.73, d)
      if (change) await key('k')
      await frame()
      console.log('cut', d, (await state()).work)
      const undo = (await state()).mining[1]
      await key('Enter')
      await page.waitForFunction(
        (n) =>
          window.sim.store.mine.undo.length > n &&
          !window.sim.patches.busy &&
          window.sim.store.status === 'Saved locally',
        undo,
        { timeout: 14000 },
      )
    }
    await cut(-19)
    await cut(-7)
    await cut(7, true)
    await cut(14)
    await cut(21, true)
    await key('t')
    await aimTop(x, y + 4, z)
    await key('b')
    await key('Tab')
    assert.equal(await page.locator('[data-piece]').count(), 202)
    await page.locator('#groups button', { hasText: /^Airfield$/ }).click()
    await photos('catalogue')
    await page.locator('#groups button', { hasText: /^Assembly$/ }).click()
    await page.locator('[data-piece="hangar"]').click()
    await lock()
    async function place(id, d) {
      if (id) await pick(id)
      await aimTop(x, y + 2.65, z + d)
      await frame()
      const n = (await parts()).length
      console.log('Build', id || 'repeat', d, await fit())
      await key('Enter')
      await frame()
      const next = await parts()
      assert.ok(next.length > n, await fit())
      console.log('built', next[n].kind, next[n].x, next[n].y, next[n].z)
    }
    await place(null, 2)
    assert.equal((await parts()).find((o) => o.kind === 'bayDeck').z, z)
    await place('passage', 5)
    await place(null, 10)
    await place('tube', 14)
    await place(null, 18)
    await place(null, 22)
    await place('arch', 17.99)
    await place('blast', 26.3)
    await key('b')
    await save()
    await local(-3, 3.32, -22, 0.19, 0.049)
    await photos('approach')
    await local(0, 2.42, -8.85)
    await key('f')
    await wait(450)
    await key('e')
    await wait(1500)
    const open = async (id) => (await parts()).find((o) => o.kind === id && o.z < z + 7).active
    assert.equal(await open('bayGate'), false)
    await key('f')
    await local(0, 2.27, -13.4)
    await key('f')
    await wait(200)
    await photos('shutter')
    await page.keyboard.down('w')
    await page.waitForFunction((z) => window.sim.player.z > z - 9, z, { timeout: 7000 })
    await page.keyboard.up('w')
    await key('e')
    await wait(1550)
    assert.equal(await open('bayGate'), true)
    await page.evaluate(
      ({ x, y, z }) => {
        const { aircraft: a } = window.sim
        const h = y + 3.05
        Object.assign(a, { x, y: h, holdY: h, z: z - 27, yaw: 0, aimYaw: 0, occupied: true, grounded: false })
        a.terrain()
      },
      { x, y, z },
    )
    await key('v')
    await photos('cockpit')
    await key('v')
    await photos('night')
    await page.keyboard.down('q')
    await page.keyboard.down('w')
    await page.waitForFunction((z) => window.sim.aircraft.z >= z - 1.34, z, { timeout: 45000 })
    await page.keyboard.up('w')
    await wait(1200)
    await page.keyboard.up('q')
    console.log('inside', await state())
    await key('g')
    await page.waitForFunction(() => window.sim.aircraft.grounded, null, { timeout: 8000 })
    await photos('landed')
    await key('e')
    await wait(500)
    const parked = await state()
    console.log('parked', parked)
    assert.ok(!parked.a[5] && Math.abs(parked.a[2] - z) < 1.35 && Math.abs(parked.p[1] - y - 2.05) < 0.12)
    await photos('exit')
    await key('f')
    await local(-4.56, 3.6, -5.67, 0.776, 0.288)
    await photos('hangar')
    await local(1.57, 3.85, -11.45, -0.149, 0.152)
    await photos('parked')
    await local(4.86, 3.77, 5.19, -2.36, 0.27)
    await photos('reverse')
    await local(0, 2.21, 4.82)
    await key('f')
    await wait(350)
    await key('e')
    await save()
    assert.equal(await open('blast'), true)
    assert.equal((await parts()).filter((o) => o.kind === 'blast' && o.active).length, 1)
    const count = (await parts()).length
    await enter()
    assert.equal((await parts()).length, count)
    assert.ok(await open('blast'))
    await key('f')
    await local(0, 2.38, 4.91)
    await key('f')
    await wait(450)
    await page.keyboard.down('w')
    await page.waitForFunction((z) => window.sim.player.z > z + 9, z, { timeout: 8000 })
    await page.keyboard.up('w')
    await photos('passage')
    await page.keyboard.down('w')
    await page.waitForFunction((z) => window.sim.player.z > z + 16, z, { timeout: 12000 })
    await page.keyboard.up('w')
    await photos('tube')
    console.log('reload walk', await state())
    assert.ok(Math.abs((await state()).p[1] - y - 2.05) < 0.12)
    await key('f')
    await local(1.7, 3.35, -23, -0.08, 0.08)
    console.log(
      '120 RAF approach',
      await page.evaluate(async () => {
        const times = []
        let start = performance.now()
        for (let i = 0; i < 120; i++) {
          await new Promise(requestAnimationFrame)
          const now = performance.now()
          times.push(now - start)
          start = now
        }
        const mean = times.reduce((a, b) => a + b, 0) / times.length
        return { mean, fps: 1000 / mean, p95: times.sort((a, b) => a - b)[113] }
      }),
    )
    await photos('restored')
    await key('b')
    await aimTop(180, 24, 791)
    await pick('hangar')
    await frame()
    assert.match(await fit(), /Boulder/)
    for (let n = 0; n < 5; n++) await key('=')
    await frame()
    const n = (await parts()).length
    await key('Enter')
    await frame()
    const deck = (await parts())[n]
    console.log('Surface', deck, await fit())
    assert.equal(deck?.kind, 'bayDeck', await fit())
    await pick('number')
    await aimTop(deck.x, deck.y + 4, deck.z - 16.94)
    await key(']')
    await key('x')
    await frame()
    assert.equal((await parts()).find((p) => p.kind === 'number' && p.z > 0).digit, 2)
    await pick('tower')
    await aimTop(deck.x - 5.1, deck.y + 14, deck.z + 10)
    await key('Enter')
    await frame()
    assert.equal((await parts()).at(-1).kind, 'tower', await fit())
    await key('b')
    await save()
    await page.goto(url.replace('22&day=0&weather=Mist', '15.75&day=0&weather=Clear'))
    await page.waitForSelector('body.ready', { state: 'attached', timeout: 60000 })
    await page.click('#play')
    await lock()
    await key('f')
    await pose(deck.x - 16, deck.y + 9.15, deck.z - 28, 0.6, 0.24)
    await wait(1750)
    await photos('daylight')
    const sleeve = () =>
      page.evaluate(() => {
        const m = window.sim.scene.getMeshByName('sock leaf')
        return [m.rotation.x, m.rotation.y]
      })
    const before = await sleeve()
    await wait(350)
    assert.notDeepEqual(before, await sleeve())
    await pose(deck.x - 5.38, deck.y + 2.24, deck.z - 10.5, 0, 0)
    await key('f')
    await wait(450)
    await key('e')
    await frame()
    assert.ok((await parts()).some((p) => p.kind === 'flood' && !p.active))
    console.log('Tower, numeral update, sleeve motion and floodlight switch passed')
    assert.deepEqual(errors, [])
  } catch (e) {
    console.log(
      await page
        .evaluate(() => {
          const { aircraft: a, player: p, store } = window.sim
          return [
            document.querySelector('#fit')?.textContent,
            document.querySelector('#tf-work')?.textContent,
            document.querySelector('#tf-guide')?.textContent,
            store.status,
            a.x,
            a.y,
            a.z,
            a.hazard,
            p.x,
            p.y,
            p.z,
          ]
        })
        .catch(() => null),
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
