import assert from 'node:assert/strict'
import { createServer } from 'vite'
import { chromium } from 'playwright'
import { mkdirSync } from 'node:fs'
mkdirSync('tests/output', { recursive: true })
// Expose the same camera and world as the game, only to this isolated test server.
const vite = await createServer({
  cacheDir: 'tests/output/vite-underground',
  server: { port: 4340, host: '127.0.0.1', hmr: false },
  plugins: [
    {
      name: 'earth-check',
      enforce: 'pre',
      transform(source, id) {
        if (id.endsWith('/src/main.ts'))
          return source.replace(
            'engine.runRenderLoop(frame)',
            'window.sim={store,player,aircraft,scene,land,region,engine,patches,cavern,climate,ui,audio};engine.runRenderLoop(frame)',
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
  const prefix = 'tests/output/deep-' + (gl ? 'gl' : 'gpu') + '-'
  // Tap the game master without changing the system playback level.
  await page.addInitScript(() => {
    const original = AudioNode.prototype.connect
    AudioNode.prototype.connect = function (dest, ...args) {
      if (this instanceof ConvolverNode) {
        window.tails ??= this.context.createAnalyser()
        original.call(this, window.tails)
      }
      if (dest === this.context.destination && !window.meter) {
        window.meter = this.context.createAnalyser()
        window.meter.fftSize = 4096
        original.call(this, window.meter)
      }
      return original.call(this, dest, ...args)
    }
  })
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

    const room = () => page.evaluate(() => ({ ...window.sim.cavern.listener }))
    async function rms() {
      await wait(1100)
      return page.evaluate(async () => {
        const m = window.meter
        const data = new Float32Array(m.fftSize)
        let energy = 0
        for (let i = 0; i < 10; i++) {
          await new Promise((r) => setTimeout(r, 47))
          m.getFloatTimeDomainData(data)
          for (const x of data) energy += x * x
        }
        return Math.sqrt(energy / (10 * data.length))
      })
    }
    const built = () =>
      page.evaluate(() => [...window.sim.player.structures.entries.values()].map((v) => v.part))
    const weather = (mode, hour = 8.6) =>
      page.evaluate(
        ([s, h]) => {
          window.sim.climate.set(s, true)
          window.sim.climate.hour = h
        },
        [mode, hour],
      )
    await press('t')
    await press('8')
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
    await press('g')
    await page.mouse.down()
    await frames()
    await page.mouse.up()
    await settle()
    const carved = await state()
    console.log('carved', carved)
    assert.equal(carved.history, 1)
    assert.ok(carved.meshes >= 4)
    assert.equal(carved.levels.length, 3)
    assert.ok(carved.levels[0] - carved.levels[1] > 5)
    assert.ok(carved.levels[1] - carved.levels[2] > 4.0)

    await press('t')
    await press('l')
    await weather('Rain')
    await shot('rain')
    const outdoor = await rms()
    assert.ok((await room()).shelter < 0.1)
    await hold('w', 3300)
    const walk = await state()
    assert.ok(walk.grounded && walk.z > -806 && walk.span.ceiling < 60)
    await pose(-640, walk.y, -807, Math.PI, -0.21)
    await wait(450)
    await shot('rain-exit')
    console.log('entrance', await room())
    await weather('Clear')
    await shot('day')
    await pose(-640, walk.y, -790, 0, 0.04)
    await weather('Rain')
    const indoor = await rms()
    console.log('sound rms', { outdoor, indoor }, 'listener', await room())
    assert.ok(outdoor > 0 && indoor > 0 && indoor < outdoor * 0.48)
    assert.ok((await room()).shelter > 0.91)
    assert.ok((await room()).sky < 0.11)
    const energy = await page.evaluate(async () => {
      window.sim.audio.construction('drill')
      await new Promise((r) => setTimeout(r, 345))
      const tail = new Float32Array(window.tails.fftSize)
      window.tails.getFloatTimeDomainData(tail)
      return Math.sqrt(tail.reduce((sum, n) => sum + n * n, 0) / tail.length)
    })
    console.log('reverberation rms after 345 ms', energy)
    assert.ok(energy > 1e-6)
    await shot('dark')
    await press('l')
    await shot('torch')
    await press('F3')
    await wait(560)
    await shot('probes')
    await press('F3')
    console.log('torch and rain')
    await frames()
    await press('f')
    await pose(-640, base.y, -806, 0, 0)
    await press('t')
    await press('8')
    const end = await page.evaluate(() => {
      const { player, store } = window.sim
      return store.mine.ray(player, 0, 0, 0.5).point.z
    })
    await press('g')
    for (let j = 0; j < 14; j++) await page.mouse.wheel(0, -120)
    await wait(200)
    await press('Enter')
    await settle()

    await press('t')
    const z = Math.round(end)
    await pose(-640, base.y, z, 0, -1.55)
    await press('b')
    await press('Tab')
    await page.locator('[data-piece="lamp"]').click()
    await lock()
    await wait(300)
    await shot('mount')
    await press('Enter')
    await wait(330)
    const lamp = (await built())[0]
    console.log('lamp', lamp, 'end', end)
    assert.equal(lamp.kind, 'lamp')
    assert.ok(lamp.active && lamp.y > base.y + 5 && lamp.y < base.y + 7)
    await press('b')
    await press('f')
    await wait(350)
    await press('e')
    await wait(300)
    assert.equal((await built())[0].active, false)
    await press('e')
    await wait(300)
    assert.equal((await built())[0].active, true)
    await press('l')
    await pose(-641, walk.y, z - 5.4, 0.18, -0.35)
    await shot('warm')
    await press('f')
    await pose(-640, base.y + 1.3, end - 6, 0, Math.atan2(3.03, 6))
    await press('b')
    await press('Tab')
    await page.locator('[data-piece="foundation"]').click()
    await lock()
    await wait(220)
    await press('Enter')
    await wait(300)
    const foundation = (await built()).find((p) => p.kind === 'foundation')
    assert.ok(foundation)
    await press('Tab')
    await page.locator('[data-piece="beacon"]').click()
    await lock()
    for (const side of [-1, 1]) {
      const x = foundation.x + side * 1.35
      await pose(x, foundation.y + 3, foundation.z - 3, 0, Math.atan2(3, 4.3))
      await press('Enter')
      await wait(200)
    }

    await press('Tab')
    await page.locator('[data-piece="bench"]').click()
    await lock()
    await pose(foundation.x, foundation.y + 3, foundation.z - 3, 0, Math.atan2(3, 4.3))
    await press('Enter')
    await wait(280)
    await press('b')
    await pose(-641.8, base.y + 0.7, end - 5, 0.32, -0.06)
    assert.equal((await built()).length, 5)
    await shot('camp')
    await weather('Clear', 0)
    await wait(900)
    await shot('midnight')
    console.log('lit room', await room())
    await frames()
    await enter()
    assert.equal((await built()).length, 5)
    await press('f')
    await pose(-638.2, base.y + 0.13, end - 4.1, -0.34, 0.04)
    await wait(420)
    assert.ok((await room()).shelter > 0.92)
    await shot('return')
    await pose(-640, base.y + 0.05, end - 6.2, 0, -0.175)
    await shot('hall')
    // Open a skylight while standing beneath it. Backfilling via undo
    // must seal both weather and light without requiring a reload.
    await pose(-640, walk.y, -795, 0, -1.57)
    await weather('Clear', 12)
    await press('8')
    await wait(200)
    await page.mouse.down()
    await wait(1450)
    await page.mouse.up()
    await settle()
    console.log('skylight', await state(), await room())
    assert.equal((await room()).roofed, false)
    await press('t')
    await shot('skylight')
    await pose(-640, walk.y, -801, 0, 0.09)
    await wait(620)
    await shot('sun')
    await weather('Rain', 12)
    await wait(700)
    await shot('shower')
    await pose(-640, walk.y, -795, 0, -1.57)
    await press('8')
    await press('Control+z')
    await settle()
    assert.equal((await room()).roofed, true)
    await press('t')
    await pose(-640, base.y, -816, 0, 0)
    await wait(470)
    assert.ok((await room()).shelter < 0.1)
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
