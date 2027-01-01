import assert from 'node:assert/strict'
import { createServer } from 'vite'
import { chromium } from 'playwright'
import { mkdirSync } from 'node:fs'
mkdirSync('tests/output', { recursive: true })
const rim = process.argv.includes('rim')
const freeform = rim || process.argv.includes('freeform')
const angled = freeform || process.argv.includes('angled')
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
  const prefix =
    (rim
      ? 'tests/output/rim-'
      : freeform
        ? 'tests/output/freeform-'
        : angled
          ? 'tests/output/angled-'
          : 'tests/output/infra-') +
    (gl ? 'gl' : 'gpu') +
    '-'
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
    vite.resolvedUrls.local[0] +
    '?world=kestrel&seed=71403&hour=22&day=0&weather=Mist' +
    (gl ? '&renderer=webgl' : '')
  async function enter() {
    await page.goto(url, { waitUntil: 'domcontentloaded', timeout: 60000 })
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
    const heading = angled ? 37 : 0,
      r = (heading * Math.PI) / 180,
      s = Math.sin(r),
      c = Math.cos(r)
    const local = (u, h, v, yaw = 0, pitch = 0) =>
      pose(x + c * u + s * v, y + h, z - s * u + c * v, yaw + r, pitch)
    const along = (a, b) => (a - x) * s + (b - z) * c
    const past = async (d) =>
      page.waitForFunction(
        ({ x, z, s, c, d }) => {
          const p = window.sim.player
          return (p.x - x) * s + (p.z - z) * c > d
        },
        { x, z, s, c, d },
        { timeout: 12000 },
      )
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
    if (angled) await key('Shift+k')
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
    if (freeform) {
      if (rim) {
        await key('k')
        await key('k')
        await cut(-3)
        await cut(4)
        await key('t')
        await key('l')
        await local(0, 4, 0, 0, Math.PI / 2)
        await key('b')
        await pick('floor')
        await key('g')
        await key('g')
        await key('Shift+r')
        for (let i = 0; i < 6; i++) await key('PageUp')
        await frame()
        const centre = await confirm('floor')
        await key('g')
        await local(0, 4, 1.7, 0, Math.PI / 2)
        await confirm('floor')
        await local(0, 4, 5.7, 0, Math.PI / 2)
        await confirm('floor')
        await local(0, 3.6, -3.35, 0, 0.36)
        await photos('before')
        for (const sign of [1, -1]) {
          await local(
            0,
            3.6,
            -3.35,
            Math.atan2(sign * 1.72, 3.35),
            Math.atan2(y + 3.6 - centre.y, Math.hypot(1.72, 3.35)),
          )
          await wait(900)
          console.log('Edge preview', await fit())
          if (sign === 1) await photos('preview')
          const tile = await confirm('floor')
          assert.equal(tile.y, centre.y)
          const exposed = await page.evaluate(
            ({ tile, sign, c, s }) => {
              const { store, player } = window.sim
              const x = tile.x - sign * c * 1.7,
                z = tile.z + sign * s * 1.7
              return {
                centre: store.mine.value(tile.x, tile.y, tile.z),
                edge: store.mine.value(x, tile.y, z),
                surface: player.structures.surface(x, z, tile.y + 0.1),
              }
            },
            { tile, sign, c, s },
          )
          console.log('Exposure', exposed)
          assert.ok(exposed.centre < 0 && exposed.edge > 0)
          assert.equal(exposed.surface, tile.y)
          for (const v of [4, 8]) {
            await local(sign * 1.72, 4, v, 0, Math.PI / 2)
            await confirm('floor')
          }
        }
        await key('Control+z')
        await frame()
        assert.equal((await parts()).length, 8)
        await key('Control+y')
        await key('b')
        await save()
        await local(0, 3.6, -3.35, 0, 0.36)
        await photos('finished')
        await enter()
        assert.equal((await parts()).filter((p) => p.kind === 'floor').length, 9)
        // Resize the saved tunnel with the floors already in place.
        const saved = await parts()
        const rock = (u, h, v) =>
          page.evaluate(({ x, y, z }) => window.sim.store.mine.value(x, y, z), {
            x: x + c * u + s * v,
            y: y + h,
            z: z - s * u + c * v,
          })
        const stroke = async (button, count) => {
          await key(button)
          await page.waitForFunction(
            (n) =>
              window.sim.store.mine.undo.length === n &&
              !window.sim.patches.busy &&
              window.sim.store.status === 'Saved locally',
            count,
            { timeout: 15000 },
          )
        }
        await key('f')
        await key('l')
        await local(0, 2.12, 4, Math.PI / 2)
        await key('8')
        await wait(450)
        assert.ok((await rock(4.1, 2.12, 4)) < 0)
        await stroke('Enter', 1)
        assert.ok((await rock(4.1, 2.12, 4)) > 0)
        await stroke('Control+z', 0)
        assert.ok((await rock(4.1, 2.12, 4)) < 0)
        await stroke('Control+y', 1)
        assert.ok((await rock(4.1, 2.12, 4)) > 0)
        await key('k')
        await key('k')
        await key('k')
        await key('Shift+k')
        await local(0.96, 1.73, 1)
        await stroke('Enter', 2)
        await key('t')
        await local(0, 3.6, -3.35, 0.27, 0.36)
        await photos('wider')
        assert.deepEqual(await parts(), saved)
        await enter()
        assert.deepEqual(await parts(), saved)
        assert.ok((await rock(4.1, 2.12, 4)) > 0)
        console.log('Drill, undo, redo, angled bore and reload with existing floors passed')
        assert.deepEqual(errors, [])
        return
      }
      await cut(-7)
      await key('t')
      await key('l')
      await local(0, 4, 0, 0, Math.PI / 2)
      await key('b')
      // Keep Floor selected throughout. Re-selecting a tool clears state and
      // would hide a stale angle or height when switching from Free to Join.
      await pick('floor')
      await key('g')
      await key('g')
      await key('Shift+r')
      await key('PageUp')
      await frame()
      const first = await confirm('floor')
      await key('g')
      const extend = async (aimX, aimZ, u, v) => {
        await local(aimX, 4, aimZ, 0, Math.PI / 2)
        const tile = await confirm('floor')
        assert.ok(Math.abs(tile.y - first.y) < 0.0001)
        assert.ok(Math.abs(tile.x - first.x - c * u - s * v) < 0.0001)
        assert.ok(Math.abs(tile.z - first.z + s * u - c * v) < 0.0001)
      }
      await extend(0, 1.7, 0, 4)
      await extend(4, 4, 4, 4)
      await extend(4, 2.35, 4, 0)
      await key('b')
      await local(-2, 6.7, -4, 0.48, 0.78)
      await photos('floor')
      await key('b')
      for (let i = 0; i < 4; i++) {
        await key('Control+z')
        await frame()
      }
      assert.equal((await parts()).length, 0)
      await local(0, 4, 0, 0, Math.PI / 2)
      await pick('foundation')
      await key('g')
      await key('g')
      await key('z')
      for (let n = 0; n < 2; n++) await key(']')
      for (let n = 0; n < 7; n++) await key('Shift+BracketRight')
      await key('ArrowUp')
      await key('Shift+ArrowRight')
      await frame()
      await local(-2, 5.8, -4, 0.35, 0.84)
      await photos('pin')
      async function confirm(kind) {
        const n = (await parts()).length
        await key('Enter')
        await frame()
        const placed = (await parts())[n]
        assert.equal(placed?.kind, kind, await fit())
        assert.equal(placed.angle, 37)
        console.log(kind, placed.x, placed.y, placed.z, placed.rot, placed.angle)
        return placed
      }
      const slab = await confirm('foundation')
      assert.ok(Math.abs(slab.x - x - 0.05 * s - 0.01 * c) < 0.001)
      assert.ok(Math.abs(slab.z - z - 0.05 * c + 0.01 * s) < 0.001)
      await pick('door')
      await local(0, 5.7, -1.55, 0, Math.PI / 2)
      await key('Shift+r')
      await frame()
      await confirm('door')
      await key('Control+z')
      await frame()
      assert.equal((await parts()).length, 1)
      await key('g')
      await pick('floor')
      await local(0, 5.7, -1.55, 0, Math.PI / 2)
      await confirm('floor')
      await pick('door')
      await local(0, 5.7, -1.55, 0, Math.PI / 2)
      await confirm('door')
      await key('Control+z')
      await frame()
      assert.equal((await parts()).length, 2)
      await key('Control+y')
      await frame()
      assert.equal((await parts()).at(-1).angle, 37)
      await pick('window')
      for (const u of [-1.62, 1.62]) {
        await local(u, 5.7, 0, 0, Math.PI / 2)
        await confirm('window')
      }
      await pick('lamp')
      await local(0, 5.7, 0, 0, Math.PI / 2)
      await confirm('lamp')
      await pick('wall')
      await local(0, 5.7, 1.72, 0, Math.PI / 2)
      await confirm('wall')
      await local(-3.7, 4.25, -5, 0.63, 0.47)
      await photos('preview')
      await key('b')
      await save()
      await photos('cavern')
      await local(0, 2.2, -3.65)
      await key('f')
      await wait(350)
      const walk = async (ms) => {
        await page.keyboard.down('w')
        await wait(ms)
        await page.keyboard.up('w')
        const [px, , pz] = (await state()).p
        return along(px, pz)
      }
      const before = await walk(750)
      assert.ok(before < -2.2 && before > -2.7, 'blocked at ' + before)
      await key('e')
      await wait(650)
      const after = await walk(800)
      assert.ok(after > -0.6, 'crossed to ' + after)
      await save()
      await enter()
      assert.ok((await parts()).every((o) => o.angle === 37))
      assert.ok((await parts()).find((o) => o.kind === 'door').active)
      // Start a new tunnel without any placed sockets. The only source
      // of the heading and centre here is the actual Bore stamp.
      await key('f')
      await local(0, 1.73, -27)
      await key('8')
      await key('k')
      await key('k')
      await key('k')
      await key('Shift+k')
      await cut(-27)
      await key('t')
      await key('l')
      // Stay behind the new deck, with the crosshair on the raw floor.
      await local(0, 2.4, -27.1, 0, Math.atan2(3.53, 3.1))
      await key('b')
      await pick('tube')
      await frame()
      assert.match(await fit(), /Excavation centre/)
      await photos('bore-guide')
      const grate = await confirm('grateDeck')
      assert.ok(Math.abs(along(grate.x, grate.z) + 24) < 0.01)
      await key('b')
      await local(0, 2.25, -27.3)
      await photos('bore')
      await save()
      assert.deepEqual(errors, [])
      console.log('Pinned nudges, Free, Join, door, undo/redo, reload and standalone Bore passed')
      return
    }
    if (angled) {
      await cut(-31)
      await photos('heading')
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
    assert.equal(await page.locator('[data-piece]:visible').count(), 202)
    await page.locator('#groups button', { hasText: /^Airfield$/ }).click()
    await photos('catalogue')
    await page.locator('#groups button', { hasText: /^Assembly$/ }).click()
    await page.locator('[data-piece="hangar"]').click()
    await lock()
    async function place(id, d) {
      if (id) await pick(id)
      await local(0, 2.65, d, 0, Math.PI / 2)
      await frame()
      const n = (await parts()).length
      console.log('Build', id || 'repeat', d, await fit())
      await key('Enter')
      await frame()
      const next = await parts()
      assert.ok(next.length > n, await fit())
      if (angled) assert.equal(next[n].angle, heading)
      console.log('built', next[n].kind, next[n].x, next[n].y, next[n].z)
    }
    await place(null, 2)
    assert.ok(Math.abs((await parts()).find((o) => o.kind === 'bayDeck').z - z) < 0.001)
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
    const open = async (id) => (await parts()).find((o) => o.kind === id && along(o.x, o.z) < 7).active
    assert.equal(await open('bayGate'), false)
    await key('f')
    await local(0, 2.27, -13.4)
    await key('f')
    await wait(200)
    await photos('shutter')
    await page.keyboard.down('w')
    await past(-9)
    await page.keyboard.up('w')
    await key('e')
    await wait(1550)
    assert.equal(await open('bayGate'), true)
    await page.evaluate(
      ({ x, y, z, s, c, r }) => {
        const { aircraft: a } = window.sim
        const h = y + 3.05
        Object.assign(a, {
          x: x - 27 * s,
          y: h,
          holdY: h,
          z: z - 27 * c,
          yaw: r,
          aimYaw: r,
          occupied: true,
          grounded: false,
        })
        a.terrain()
      },
      { x, y, z, s, c, r },
    )
    await key('v')
    await photos('cockpit')
    await key('v')
    await photos('night')
    await page.keyboard.down('q')
    await page.keyboard.down('w')
    await page.waitForFunction(
      ({ x, z, s, c }) => {
        const a = window.sim.aircraft
        return (a.x - x) * s + (a.z - z) * c >= -1.34
      },
      { x, z, s, c },
      { timeout: 45000 },
    )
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
    assert.ok(
      !parked.a[5] &&
        Math.abs(along(parked.a[0], parked.a[2])) < 1.35 &&
        Math.abs(parked.p[1] - y - 2.05) < 0.12,
    )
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
    await past(9)
    await page.keyboard.up('w')
    await photos('passage')
    await page.keyboard.down('w')
    await past(16)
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
    if (angled) {
      assert.deepEqual(errors, [])
      return
    }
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
