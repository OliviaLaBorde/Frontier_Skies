import assert from 'node:assert/strict'
import { createServer } from 'vite'
import { chromium } from 'playwright'
import { mkdirSync } from 'node:fs'
mkdirSync('tests/output', { recursive: true })
const vite = await createServer({
  cacheDir: 'tests/output/vite-facilities',
  server: { host: '127.0.0.1', port: 4358, hmr: false },
  plugins: [
    {
      name: 'facilities-check',
      enforce: 'pre',
      transform(source, id) {
        if (id.endsWith('/src/main.ts'))
          return source.replace(
            'engine.runRenderLoop(frame)',
            'window.sim={player,store,patches,aircraft,camera,scene,engine,climate,build,book,region};engine.runRenderLoop(frame)',
          )
        if (id.endsWith('/src/audio/sound.ts'))
          return source.replace(
            'contact.volume.cancelScheduledValues(t)',
            ';(window.steps??=[]).push({level,hit});contact.volume.cancelScheduledValues(t)',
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
  const prefix = 'tests/output/facilities-' + (gl ? 'gl' : 'gpu') + '-'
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

  const url = vite.resolvedUrls.local[0] + '?world=kestrel&seed=71403&day=0&weather=Clear' + (gl ? '&renderer=webgl' : '')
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
  async function use(label) {
    await frame()
    const msg = await page.locator('#operate').innerText()
    console.log(msg)
    assert.match(msg, label)
    await key('e')
    await frame()
  }
  const resume = async () => {
    await key('Escape')
    await lock()
  }
  const at = async (x, z, pitch = 0.38) => pose(180 + x, 4.73, 773 + z, 0, pitch)
  try {
    await enter()
    console.log('seed trees', await page.evaluate(() => window.sim.region.trees.length / 5))
    const walk = async () => {
      await page.evaluate(() => (window.steps = []))
      await page.keyboard.down('w')
      await wait(1240)
      await page.keyboard.up('w')
      await wait(300)
      const levels = await page.evaluate(() => window.steps.filter((v) => !v.hit).map((v) => v.level))
      await key('r')
      await wait(250)
      return levels
    }
    const foot = await walk()
    console.log('foot gains', foot)
    assert.ok(new Set(foot).size >= 2 && Math.max(...foot) < 0.19)
    const volume = async (value) => {
      await key('h')
      await page.locator('#footsteps').evaluate((s, value) => {
        s.value = value
        s.dispatchEvent(new Event('input'))
      }, value)
      await page.click('#resume')
      await lock()
    }
    await volume(0)
    const silent = await walk()
    assert.ok(silent.length > 1 && silent.every((v) => v === 0))
    await volume(29)
    await key('f')
    await pose(-222, 106, -585, 0.88, 0.26)
    await photos('forest')
    await pose(181, 2.5, 790, Math.PI - 0.92, 0.19)
    await photos('shore')
    await pose(187, 3.5, 790, Math.PI + 0.54, 0.23)
    await photos('day')
    await hour(22)
    await photos('night')
    // Probe the mirror texture at a known position with one synthetic
    // boulder on either side of the waterline and a stationary sky.
    await pose(180, 3, 773, Math.PI, 0.27)
    for (const sun of [22, 15]) {
      await hour(sun)
      await key('h')
      await wait(500)
      const result = await page.evaluate(async () => {
        const { scene } = window.sim
        const stones = scene.getMeshByName('glacial erratics')
        const target = scene.customRenderTargets.find((r) => r.name === 'specular lake')
        const sample = async (y) => {
          stones.setEnabled(true)
          stones.thinInstanceSetBuffer(
            'matrix',
            new Float32Array([0.88, 0, 0, 0, 0, 0.75, 0, 0, 0, 0, 0.88, 0, 180, y, 767, 1]),
            16,
            true,
          )
          for (let i = 0; i < 5; i++) await new Promise(requestAnimationFrame)
          return (await target.readPixels()).slice()
        }
        const empty = await sample(-20),
          low = await sample(-1.3),
          high = await sample(0.91)
        const changed = (frame) => frame.reduce((n, v, i) => n + (Math.abs(v - empty[i]) > 3), 0)
        return { low: changed(low), high: changed(high) }
      })
      console.log('mirror probe', sun, result)
      assert.ok(result.high > 100 && result.low < result.high * 0.02)
      await page.click('#resume')
      await lock()
    }
    await pose(110, 17, 773, Math.PI, 0.32)
    await hour(16)
    // Seed a repeatable test rig. Interactions, history, saving, camera
    // and gate physics below go through the game's normal input paths.
    await page.evaluate(async () => {
      const { part } = await import('/src/build/parts.ts')
      const make = (kind, x, z, y = 0, rot = 0) => part(kind, 180 + x, 3 + y, 773 + z, rot)
      const list = [
        make('pad', 0, 0),
        make('shutters', 0, 6),
        make('wall', -4, 6),
        make('map', -4, 5.75, 1.04),
        make('bed', -4, 2.5),
        make('locker', -1.8, 3.75),
        make('workstation', 0, 3.65),
        make('weather', 3.6, 3.75),
        make('sofa', 3.4, -1),
        make('bayGate', 0, -26),
        part('bayGate', -190, 110, -618),
      ]
      window.project.edit([], list)
      window.sim.aircraft.body.sync(window.project.site)
    })
    await frame()
    await save()
    await pose(183.4, 4.73, 770.3, 0, 0.45)
    await key('f')
    await wait(450)
    const me = () =>
      page.evaluate(() => {
        const { x, y, z } = window.sim.player
        return { x, y, z }
      })
    const standing = await me()
    await use(/Sit down/)
    await wait(260)
    assert.ok(
      await page.evaluate(
        () => window.sim.build.seat && Math.abs(window.sim.camera.position.y - 4.19) < 0.01,
      ),
    )
    await photos('seated')
    await key('b')
    assert.equal(await page.locator('body.building').count(), 0)
    await key('Space')
    await frame()
    assert.deepEqual(await me(), standing)
    await at(3.6, 2, 0.23)
    await use(/weather station/)
    assert.match(await page.locator('#station-main').innerText(), /Wind speed/)
    await photos('weather')
    await resume()
    await at(0, 2, 0.36)
    await use(/terminal/)
    await photos('terminal')
    await page.click('#station-gate')
    console.log('terminal gate', await page.locator('#station-line').innerText())
    assert.ok((await parts()).find((p) => p.kind === 'bayGate' && p.x === 180).active)
    await page.click('#station-locate')
    await page.waitForSelector('#atlas')
    assert.equal(await page.evaluate(() => window.sim.book.pin.label), 'Peregrine')
    await key('u')
    await lock()
    await at(-4, 4.45, 0.17)
    await use(/field atlas/)
    await page.waitForSelector('#atlas')
    await key('u')
    await lock()
    await at(-1.8, 2)
    await use(/storage/)
    for (const name of ['Optical spares', 'Winter survey kit', 'Spare flight helmet']) {
      await page.fill('#cargo-name', name)
      await key('Enter')
    }
    await page.locator('#pack-list button').first().click()
    assert.match(await page.locator('#box-list').innerText(), /Optical spares/)
    await photos('storage')
    await resume()
    await at(0, 4.85, 0.02)
    await key('BracketRight')
    await key('BracketRight')
    await wait(450)
    const blinds = async () => (await parts()).find((p) => p.kind === 'shutters')
    assert.equal((await blinds()).blind, 0.5)
    await photos('blinds')
    await at(-4, 0.53, 0.65)
    await use(/Rest/)
    await page.locator('#wake-options button', { hasText: 'Sunrise' }).click()
    await photos('sleep')
    await page.click('#sleep-now')
    await lock()
    await frame()
    assert.equal(await page.evaluate(() => window.sim.climate.hour), 6)
    await photos('wake')
    await key('r')
    await wait(500)
    await key('e')
    assert.ok(await page.evaluate(() => window.sim.aircraft.occupied))
    await key('k')
    await frame()
    const near = async () => (await parts()).find((p) => p.kind === 'bayGate' && p.x === -190)
    assert.ok((await near()).active)
    await photos('remote')
    await key('k')
    assert.equal((await near()).active, false)
    await key('e')
    assert.equal(await page.evaluate(() => window.sim.aircraft.occupied), false)
    await frame()
    await save()
    await page.waitForFunction(() => window.sim.book.storage === 'Saved locally')
    await enter()
    assert.equal(await page.evaluate(() => window.sim.climate.hour), 6)
    assert.equal(await page.inputValue('#footsteps'), '29')
    assert.equal((await blinds()).blind, 0.5)
    assert.ok((await parts()).find((p) => p.kind === 'bayGate' && p.x === 180).active)
    await key('f')
    await at(-1.8, 2)
    await key('f')
    await wait(350)
    await use(/storage/)
    assert.match(await page.locator('#box-list').innerText(), /Optical spares/)
    await page.locator('#box-list button').first().click()
    assert.equal(await page.locator('#pack-list .cargo-row').count(), 3)
    await resume()
    await key('f')
    await pose(168, 7.4, 765, 0.97, 0.27)
    await wait(700)
    await photos('facilities')
    const samples = await page.evaluate(async () => {
      const frames = []
      let prev = 0
      for (let i = 0; i <= 120; i++) {
        const t = await new Promise(requestAnimationFrame)
        if (i) frames.push(t - prev)
        prev = t
      }
      return frames.sort((a, b) => a - b)
    })
    console.log('120 frames', 120000 / samples.reduce((sum, t) => sum + t), 'fps', samples[113], 'p95 ms')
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
