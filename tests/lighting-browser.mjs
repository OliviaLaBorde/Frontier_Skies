import assert from 'node:assert/strict'
import { createServer } from 'vite'
import { chromium } from 'playwright'
import { mkdirSync } from 'node:fs'
mkdirSync('tests/output', { recursive: true })
const vite = await createServer({
  cacheDir: 'tests/output/vite-light',
  server: { host: '127.0.0.1', port: 4350, hmr: false },
  plugins: [
    {
      name: 'light-check',
      enforce: 'pre',
      transform(source, id) {
        if (id.endsWith('/src/main.ts'))
          return source.replace(
            'engine.runRenderLoop(frame)',
            'window.sim={player,store,patches,aircraft,camera,scene,engine,climate,build};engine.runRenderLoop(frame)',
          )
        if (id.endsWith('/src/build/builder.ts'))
          return source.replace('const canvas =', 'window.rig=view.rig;window.project=project;const canvas =')
      },
    },
  ],
})
await vite.listen()
const browser = await chromium.launch({ channel: 'chrome', headless: true })
console.log('Chrome', browser.version())
async function run(gl) {
  const page = await browser.newPage({ viewport: { width: 1600, height: 900 } })
  const prefix = 'tests/output/light-' + (gl ? 'gl' : 'gpu') + '-'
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
    '?world=kestrel&seed=71403&hour=22&day=0&weather=Clear' +
    (gl ? '&renderer=webgl' : '')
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

    console.log(
      await page.evaluate(async () => {
        const info = (await navigator.gpu?.requestAdapter())?.info
        return [
          info?.vendor,
          info?.architecture,
          info?.isFallbackAdapter,
          window.sim.engine.getRenderWidth(),
          window.sim.engine.getRenderHeight(),
        ]
      }),
    )
    await key('f')
    await aimTop(180, 17, 791)
    await key('b')
    await key('Tab')
    await page.locator('#groups button', { hasText: /^Lighting$/ }).click()
    await wait(400)
    await photos('catalogue')
    await key('Tab')
    await lock()
    await pick('retreat')
    for (let i = 0; i < 3; i++) await key('Equal')
    await frame()
    assert.match(await fit(), /Ready/)
    await key('Enter')
    await save()
    const lodge = await parts()
    const { x, y, z } = lodge.find(
      (p) => p.kind === 'foundation' && Math.abs(p.x - 180) < 1 && Math.abs(p.z - 791) < 1,
    )
    const local = (u, v, w, yaw = 0, pitch = 0) => pose(x + u, y + v, z + w, yaw, pitch)
    const here = async (k) => {
      await pick(k)
      await wait(220)
      console.log(k, await fit())
      assert.match(await fit(), /Ready/)
      const n = (await parts()).length
      await key('Enter')
      await wait(140)
      assert.equal((await parts()).length, n + 1)
      await save()
    }
    const inspect = async () => {
      await key('i')
      await page.waitForSelector('#lighting[open]', { timeout: 2400 })
      await frame()
    }
    const adjust = async (id, value) =>
      page.locator('#lt-' + id).evaluate((s, value) => {
        s.value = value
        s.dispatchEvent(new Event('input', { bubbles: true }))
      }, value)
    const apply = async () => {
      await page.click('#lt-save')
      await lock()
      await frame()
      await save()
    }
    await local(-4, 1.48, 0, 0, -Math.PI / 2)
    await key('Delete')
    await frame()
    assert.equal((await parts()).length, lodge.length - 1)
    await local(-3.2, 1.48, -0.25, 0, -Math.PI / 2)
    await here('pendant')
    await local(-0.7, 1.63, -0.92, -1.31, -0.175)
    await inspect()
    await adjust('kelvin', 2700)
    await adjust('intensity', 155)
    await adjust('range', 8)
    await page.check('#lt-dusk')
    await photos('panel')
    await apply()
    const find = async (k) => (await parts()).find((p) => p.kind === k)
    const lamp = await find('pendant')
    assert.deepEqual(lamp.light, { kelvin: 2700, intensity: 1.55, range: 8, dusk: true, color: '', group: 0 })
    await inspect()
    await page.click('[data-tint="#79dfff"]')
    await photos('cool')
    await key('Escape')
    await lock()
    assert.deepEqual(await find('pendant'), lamp)
    await local(-5.28, 2.44, 2.25, Math.PI, Math.atan2(2.44, 0.93))
    await here('floorLamp')
    await local(-2.42, 1.6, 4, 0)
    await here('sconce')
    await local(4.04, 2.76, -0.66, 0, Math.atan2(2, 0.8))
    await here('deskLamp')
    assert.equal((await find('deskLamp')).support, (await find('dining')).id)
    await local(-0.61, 1.4, 4, 0)
    await here('switchPanel')
    await inspect()
    await page.selectOption('#lt-group', '3')
    await page.check('#lt-link')
    await photos('switch')
    await apply()
    const built = await parts()
    assert.equal((await find('pendant')).light.group, 3)
    await key('b')
    await key('p')
    await local(-0.43, 1.65, -1.34, -0.674, 0.17)
    await photos('retreat')
    await local(-1.23, 1.6, 2.105, -2.51, 0.21)
    await photos('lounge')
    await local(-0.075, 1.63, -1.156, 0.725, 0.122)
    await photos('galley')
    await local(-0.048, 1.6, 1.57, -0.842, 0.149)
    await photos('bed')
    await local(-9.2, 2.24, -13.2, 0.625, 0.01)
    await photos('shore')
    await local(5, 2.6, -13, -0.36, 0.08)
    await photos('cabin')
    console.log('Saved', built.length)
    await enter()
    assert.deepEqual(await parts(), built)
    await key('f')
    const panel = await find('switchPanel')
    await pose(panel.x, y + 1.73, panel.z - 1.8, 0, 0.19)
    await key('f')
    await wait(450)
    await page.waitForFunction(
      () => document.querySelector('#operate').textContent.includes('Switch off circuit'),
      null,
      { timeout: 7000 },
    )
    await key('e')
    await frame()
    assert.equal((await find('switchPanel')).active, false)
    assert.equal((await find('pendant')).active, true)
    await key('e')
    await frame()
    assert.equal((await find('switchPanel')).active, true)
    await key('f')
    await local(-0.43, 1.65, -1.34, -0.674, 0.17)
    const count = () => page.evaluate(() => window.rig.count)
    await wait(500)
    const night = await count()
    await key('n')
    await wait(750)
    assert.equal(await count(), night - 1)
    await key('n')
    await wait(650)
    assert.equal(await count(), night)
    console.log('cabin OK', night)
    // A separate build at the same landmark keeps vegetation & elevation reproducible.
    await page.evaluate(() => window.project.edit(window.project.parts, []))
    await key('b')
    await aimTop(180, 24, 791)
    await pick('hangar')
    for (let i = 0; i < 5; i++) await key('=')
    await frame()
    assert.match(await fit(), /Ready/)
    await key('Enter')
    await wait(450)
    const deck = await find('bayDeck')
    const bay = (a, b, c, yaw = 0, pitch = 0) => pose(deck.x + a, deck.y + b, deck.z + c, yaw, pitch)
    await bay(0, 3.8, 3.48, 0, -Math.PI / 2)
    await here('fluorescent')
    await bay(3.2, 2.28, -2, Math.PI / 2, 0)
    await here('emergency')
    await bay(-3.2, 2.65, -1.5, -Math.PI / 2, 0)
    await here('cove')
    await inspect()
    await page.click('[data-tint="#79dfff"]')
    await adjust('range', 9)
    await apply()
    await bay(0, 4, -2.24, 0, -Math.PI / 2)
    await here('led')
    await bay(4.2, 3, -12, 0, Math.PI / 2)
    await here('inset')
    await bay(-4.2, 3, -12, 0, Math.PI / 2)
    await here('inset')
    await bay(0, 3, 0, 0, -Math.PI / 2)
    await here('downlight')
    await bay(10.6, 4.68, -4.6, -Math.PI / 2, 0)
    await here('yardSpot')
    await bay(3.3, 1.4, -4.3, Math.PI / 2, 0)
    await here('switchPanel')
    await inspect()
    await page.check('#lt-link')
    await apply()
    await key('b')
    await key('p')
    await bay(-2, 2.66, -10.2, 0.147, -0.04)
    await photos('hangar')
    await bay(3.5, 2.22, -5.65, -0.55, -0.11)
    await photos('workshop')
    await bay(4.55, 4.1, -22.5, -0.195, 0.055)
    await photos('approach')
    await bay(13.9, 2.2, -12.5, -0.72, -0.03)
    await photos('exterior')
    await bay(4.55, 4.1, -22.5, -0.195, 0.055)
    await wait(600)
    const installed = await parts()
    assert.equal((await find('cove')).light.color, '#79dfff')
    console.log('hangar', installed.length, await page.evaluate(() => [window.rig.total, window.rig.count]))
    const sample = async () =>
      page.evaluate(async () => {
        const times = [],
          ids = new Set()
        let start = performance.now()
        for (let i = 0; i < 120; i++) {
          await new Promise(requestAnimationFrame)
          const now = performance.now()
          times.push(now - start)
          start = now
          ids.add(window.rig.slots.map((s) => s?.lamp.part.id).join(','))
        }
        const mean = times.reduce((a, b) => a + b, 0) / times.length
        return { mean, fps: 1000 / mean, p95: times.sort((a, b) => a - b)[113], sets: ids.size }
      })
    assert.equal(await count(), 16)
    const lit = await sample()
    console.log('lit', lit)
    assert.equal(lit.sets, 1)
    const changes = await page.evaluate(async () => {
      const counts = [],
        sets = new Set()
      for (let i = 0; i < 100; i++) {
        const a = (Math.PI * 2 * i) / 100
        window.sim.player.yaw = a
        await new Promise(requestAnimationFrame)
        counts.push(window.rig.count)
        sets.add(window.rig.slots.map((s) => s?.lamp.part.id).join(','))
      }
      return [Math.min(...counts), Math.max(...counts), sets.size]
    })
    console.log('turn', changes)
    assert.deepEqual(changes, [16, 16, 1])
    await bay(4.55, 4.1, -22.5, -0.195, 0.055)
    await wait(950)
    await page.evaluate(() => {
      const all = window.project.parts
      window.project.edit(
        all,
        all.map((p) => (p.kind === 'bayGate' ? p : { ...p, active: false })),
        false,
      )
    })
    await wait(900)
    await photos('dark')
    assert.equal(await count(), 0)
    console.log('off', await sample())
    await page.evaluate((before) => window.project.edit(window.project.parts, before, false), installed)
    await save()
    await frame()
    assert.equal(await count(), 16)
    for (const distance of [180, 90, 45, 20]) {
      await bay(0, 5, -distance, 0, Math.atan2(2, distance))
      await wait(400)
      assert.equal(await count(), 16)
      await photos('distance-' + distance)
    }
    // Preview the apron in use with the Peregrine parked on the deck.
    const original = await page.evaluate(({ x, y, z }) => {
      const a = window.sim.aircraft
      const initial = { x: a.x, y: a.y, z: a.z, yaw: a.yaw, holdY: a.holdY }
      Object.assign(a, { x, y: y + a.config.gear, z, yaw: Math.PI, holdY: y + a.config.gear })
      a.terrain()
      return initial
    }, deck)
    await bay(-3.43, 2.65, -9.52, 0.359, 0.075)
    await photos('peregrine')
    await bay(4.32, 3.87, -7.48, -0.52, 0.24)
    await photos('parked')
    await page.evaluate((initial) => {
      const a = window.sim.aircraft
      Object.assign(a, initial)
      a.terrain()
    }, original)
    // Isolate a single downlight on one side of a door. Sample the exact
    // same patch of decking across the threshold in all three conditions.
    const probe = async (active, open, angle) => {
      await page.evaluate(
        async ({ deck, active, open, angle }) => {
          const { part, local } = await import('/src/build/parts.ts')
          const door = { ...part('door', deck.x, deck.y, deck.z), angle }
          const at = local(door, 0, 2.8, 1.65)
          const bulb = { ...part('lamp', at.x, at.y, at.z), angle }
          window.project.edit(
            window.project.parts,
            [deck, { ...door, active: open }, { ...bulb, active }],
            false,
          )
        },
        { deck, active, open, angle },
      )
      await wait(680)
      const png = await page.screenshot({ clip: { x: 755, y: 435, width: 90, height: 30 } })
      return await page.evaluate(async (src) => {
        const img = await createImageBitmap(new Blob([new Uint8Array(src)], { type: 'image/png' }))
        const ctx = document.createElement('canvas').getContext('2d')
        ctx.drawImage(img, 0, 0)
        const pixels = ctx.getImageData(0, 0, img.width, img.height).data
        return pixels.reduce((s, c, i) => s + (i % 4 === 3 ? 0 : c), 0) / (img.width * img.height * 3)
      }, Array.from(png))
    }
    for (const angle of [0, 37]) {
      const yaw = (angle * Math.PI) / 180
      await bay(-4 * Math.sin(yaw), 1.7, -4 * Math.cos(yaw), yaw, Math.atan2(1.7, 3.1))
      const dark = await probe(false, false, angle),
        closed = await probe(true, false, angle),
        open = await probe(true, true, angle)
      console.log('threshold', { angle, dark, closed, open })
      assert.ok(Math.abs(closed - dark) < 3 && open - closed > 10)
    }
    assert.deepEqual(errors, [])
  } catch (e) {
    console.log(await fit(), await page.locator('#measure').textContent())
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
