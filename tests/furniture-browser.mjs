import assert from 'node:assert/strict'
import { createServer } from 'vite'
import { chromium } from 'playwright'
import { mkdirSync } from 'node:fs'
mkdirSync('tests/output', { recursive: true })
const vite = await createServer({
  cacheDir: 'tests/output/vite-furniture',
  server: { host: '127.0.0.1', port: 4348, hmr: false },
  plugins: [
    {
      name: 'furniture-check',
      enforce: 'pre',
      transform(source, id) {
        if (id.endsWith('/src/main.ts'))
          return source.replace(
            'engine.runRenderLoop(frame)',
            'window.sim={player,scene,engine,climate,build};engine.runRenderLoop(frame)',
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
async function run(gl, room) {
  const page = await browser.newPage({ viewport: { width: 1600, height: 900 } })
  const prefix = 'tests/output/furniture-' + (gl ? 'gl' : 'gpu') + '-'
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
    '?world=kestrel&seed=71403&hour=9.3&day=0&weather=Clear' +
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
    if (room === 'retreat' || room === 'workshop') {
      const models = await page.evaluate(async () => {
        const { stock } = await import('/src/build/furniture/inventory.ts')
        const { part } = await import('/src/build/parts.ts')
        const { model } = await import('/src/build/models.ts')
        const { Geometry } = await import('/src/render/geometry.ts')
        let vertices = 0
        const over = []
        for (const [kind, { w, h, d }] of Object.entries(stock)) {
          const g = new Geometry()
          model(g, new Geometry(), part(kind, 0, 0, 0), () => 0)
          const n = g.positions.length / 3
          if (
            !n ||
            g.uvs.length !== n * 2 ||
            g.colors.length !== n * 4 ||
            !g.indices.length ||
            g.indices.some((i) => i >= n) ||
            ![...g.positions, ...g.colors, ...g.uvs].every(Number.isFinite)
          )
            throw Error('Malformed ' + kind)
          vertices += n
          const x = [],
            y = [],
            z = []
          for (let i = 0; i < n; i++) {
            x.push(Math.abs(g.positions[3 * i]))
            y.push(g.positions[3 * i + 1])
            z.push(Math.abs(g.positions[3 * i + 2]))
          }
          const extents = [
            Math.max(...x) - w / 2,
            -Math.min(...y),
            Math.max(...y) - h,
            Math.max(...z) - d / 2,
          ]
          const workshop = ['workbench', 'pegboard', 'vise'].includes(kind)
          if (workshop) {
            const rotated = new Geometry(),
              custom = new Geometry()
            const p = part(kind, 181, 4, 790)
            model(rotated, new Geometry(), { ...p, angle: 37 }, () => 0)
            model(custom, new Geometry(), { ...p, outer: 'aluminium', tint: 3 }, () => 0)
            if (g.uvs.length !== rotated.uvs.length || g.uvs.some((v, i) => rotated.uvs[i] !== v))
              throw Error('Workshop mapping moved on rotation for ' + kind)
            const factory = { workbench: -1, pegboard: -2, vise: -4 }[kind]
            const has = (mesh, id) => mesh.colors.some((v, i) => i % 4 === 3 && v === id)
            if (!has(g, factory) || has(custom, factory) || !has(custom, 3))
              throw Error('Workshop finish override failed for ' + kind)
            if (custom.indices.length !== g.indices.length || custom.positions.length !== g.positions.length)
              throw Error('Workshop finish changed geometry for ' + kind)
          }
          if (Math.max(...extents) > (workshop ? 1e-6 : 0.05))
            over.push([kind, ...extents.map((n) => n.toFixed(3))])
          if (kind === 'workbench' && Math.abs(Math.max(...y) - stock.workbench.levels[0]) > 1e-6)
            throw Error('Worktop does not meet its support plane')
        }
        return { vertices, count: Object.keys(stock).length, over }
      })
      console.log('models', models)
      assert.equal(models.count, 106)
      assert.deepEqual(models.over, [])
    }
    await key('f')
    await aimTop(180, 17, 791)
    await key('b')
    await key('Tab')
    if (room === 'retreat') {
      assert.equal(await page.locator('[data-piece]:visible').count(), 202)
      await page.locator('#groups button', { hasText: 'Home' }).click()
      await page.waitForFunction(() => document.querySelector('[data-piece="sofa"] img').naturalWidth > 0)
      await photos('home')
      await page.locator('#groups button', { hasText: 'Research' }).click()
      await photos('research')
      await page.locator('#piece-search').fill('furnished retreat')
    }
    await page.locator('[data-piece="' + room + '"]').click()
    await lock()
    for (let i = 0; i < 3; i++) await key('Equal')
    await frame()
    console.log(room, await fit())
    assert.match(await fit(), /Ready/)
    await key('Enter')
    await wait(500)
    await save()
    const built = await parts()
    console.log(room, built.length)
    assert.ok(built.length >= 40)
    await key('Control+z')
    assert.equal((await parts()).length, 0)
    await key('Control+y')
    assert.deepEqual(await parts(), built)
    await frame()
    await save()
    await enter()
    assert.deepEqual(await parts(), built)
    const door = built.find((p) => p.kind === 'slider' || p.kind === 'roller')
    const { x, y, z } = door
    const foot = (u, v, yaw, pitch = 0.065) => pose(180 + u, y + 1.73, 791 + v, yaw, pitch)
    await key('f')
    await pose(x, y + 1.73, z - 1.27, 0, 0.07)
    await key('f')
    await frame()
    assert.match(await page.locator('#operate').innerText(), /Open door/)
    await key('e')
    await page.waitForFunction((id) => window.project.parts.find((p) => p.id === id).active, door.id, {
      timeout: 7000,
    })
    await page.keyboard.down('w')
    await page.waitForFunction((z) => window.sim.player.z > z + 1.15, z, { timeout: 7000 })
    await page.keyboard.up('w')
    await wait(450)
    assert.ok(Math.abs((await page.evaluate(() => window.sim.player.y)) - y - 1.73) < 0.05)
    console.log(room, 'reloaded and walked in')
    if (room === 'retreat') {
      await foot(-0.43, -1.34, -0.674, 0.17)
      await photos('retreat')
      await foot(-1.23, 2.105, -2.51, 0.21)
      await photos('lounge')
      // Sit across the coffee table, then return to the same aisle.
      await foot(-3.2, -1.24, 0, 0.45)
      await frame()
      assert.match(await page.locator('#operate').innerText(), /Sit down/)
      await key('e')
      await frame()
      assert.match(await page.locator('#operate').innerText(), /Stand up/)
      await photos('seated')
      await key('Space')
      await frame()
      assert.ok(Math.abs((await page.evaluate(() => window.sim.player.y)) - y - 1.73) < 0.05)
      await foot(-4, 2.53, 0, 0.58)
      await frame()
      assert.match(await page.locator('#operate').innerText(), /Rest/)
      await key('e')
      await page.waitForSelector('#wake-options')
      await photos('rest')
      await key('Escape')
      await lock()
      await foot(-0.077, -1.156, 0.725, 0.122)
      await photos('galley')
      await foot(-0.048, 1.57, -0.842, 0.149)
      await photos('bed')
      await foot(1.167, 4.214, 2.52, 0.095)
      await photos('bay')
    } else if (room === 'observatory') {
      await foot(-2.692, -2.823, 0.625, 0.125)
      await photos('observatory')
      await foot(2.113, 2.401, 3.271, 0.135)
      await photos('scope')
      await foot(-1.426, 1.021, 0.712, 0.131)
      await photos('desk')
    } else {
      await foot(-2.112, -2.964, 0.401, 0.093)
      await photos('workshop')
      await foot(-1.178, 0.288, 0.403, 0.154)
      await photos('tools')
      await foot(-2.612, -0.268, 1.397, 0.163)
      await photos('storage')
    }
    if (room === 'retreat') {
      const perf = await page.evaluate(async () => {
        const tick = () => new Promise(requestAnimationFrame)
        let t = await tick()
        const times = []
        for (let i = 0; i < 120; i++) {
          const now = await tick()
          times.push(now - t)
          t = now
        }
        times.sort((a, b) => a - b)
        const mean = times.reduce((a, b) => a + b, 0) / times.length
        const { engine } = window.sim
        return {
          backend: engine.isWebGPU ? 'WebGPU' : engine.getGlInfo().renderer,
          w: engine.getRenderWidth(),
          h: engine.getRenderHeight(),
          fps: 1000 / mean,
          mean,
          p95: times[113],
          worst: times.at(-1),
        }
      })
      console.log('dining', perf)
      await key('f')
      await aimTop(180, y + 2.71, 791.95)
      await key('b')
      await pick('writingDesk')
      assert.match(await fit(), /Ready/)
      await key('Enter')
      const desk = (await parts()).at(-1)
      assert.equal(desk.kind, 'writingDesk')
      await aimTop(desk.x + 0.2, y + 2.71, desk.z)
      await pick('mug')
      assert.match(await fit(), /Ready/)
      await key('Enter')
      const withMug = await parts()
      const mug = withMug.at(-1)
      assert.equal(mug.kind, 'mug')
      assert.ok(Math.abs(mug.y - desk.y - 0.76) < 0.001)
      await aimTop(desk.x - 0.35, y + 2.71, desk.z)
      await key('Delete')
      await frame()
      assert.match(await fit(), /supported objects/)
      assert.deepEqual(await parts(), withMug)
      await key('Control+z')
      assert.deepEqual((await parts()).at(-1), desk)
      await key('Control+y')
      await frame()
      await save()
      await enter()
      assert.deepEqual(await parts(), withMug)
      console.log('desk, surface placement, support protection, undo/redo and reload passed')
    } else if (room === 'observatory') {
      await key('f')
      await pose(178.3, y + 2.51, 793.1, 0, 0)
      await key('b')
      await pick('clock')
      assert.match(await fit(), /Ready/)
      await key('Enter')
      const mounted = (await parts()).at(-1)
      assert.equal(mounted.kind, 'clock')
      assert.ok(mounted.z > 794.7 && mounted.z < 795 && mounted.rot === 0)
      console.log('inside wall mount passed')
    } else {
      const rack = built.find((p) => p.kind === 'rack')
      await key('f')
      await pose(rack.x - 1.2, rack.y + 0.57, rack.z, Math.PI / 2, Math.atan2(0.43, 1.2))
      await key('b')
      await pick('helmet')
      await key('r')
      await frame()
      assert.match(await fit(), /Ready/)
      await key('Enter')
      const lower = (await parts()).at(-1)
      assert.equal(lower.kind, 'helmet')
      assert.ok(Math.abs(lower.y - rack.y - 0.14) < 0.001 && lower.rot === 1)
      console.log('individual shelf placement passed')
      const bench = built.find((p) => p.kind === 'workbench')
      await aimTop(bench.x - 0.25, bench.y + 2.45, bench.z - 0.32)
      await key('Alt+v')
      await frame()
      assert.equal(await fit(), '5 selected')
      await key('Control+d')
      await aimTop(178.35, bench.y + 2.48, 790.35)
      await key('r')
      await frame()
      assert.match(await fit(), /Move clear/)
      await key('z')
      await foot(0.06, -2.64, -0.39, 0.22)
      await frame()
      assert.match(await fit(), /Ready/)
      await photos('pinned')
      await key('Enter')
      await save()
      const copied = await parts()
      assert.deepEqual(
        copied
          .slice(-5)
          .map((p) => p.kind)
          .sort(),
        ['powerDrill', 'toolbox', 'vise', 'workbench', 'wrench'],
      )
      assert.equal(new Set(copied.map((p) => p.id)).size, copied.length)
      await key('b')
      await foot(0.06, -2.64, -0.39, 0.22)
      await photos('double')
      await key('b')
      await key('Control+z')
      assert.equal((await parts()).length, built.length + 1)
      await key('Control+y')
      assert.deepEqual(await parts(), copied)
      await save()
      await enter()
      assert.deepEqual(await parts(), copied)
      console.log('workbench and four tools copied, rotated, undone, redone and reloaded')
    }
    assert.deepEqual(errors, [])
  } catch (e) {
    console.log(await fit().catch(() => null), errors.slice(0, 3))
    await photos('failure').catch(() => {})
    throw e
  } finally {
    await page.close()
  }
}
try {
  for (const gl of [false, true]) {
    if (process.argv.includes(gl ? 'gpu' : 'gl')) continue
    for (const room of ['retreat', 'observatory', 'workshop']) {
      if (!process.argv[3] || process.argv[3] === room) await run(gl, room)
    }
  }
} finally {
  await browser.close()
  await vite.close()
}
