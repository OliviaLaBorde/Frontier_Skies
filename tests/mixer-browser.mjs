import assert from 'node:assert/strict'
import { createServer } from 'vite'
import { chromium } from 'playwright'
import { mkdirSync, readFileSync } from 'node:fs'
mkdirSync('tests/output', { recursive: true })
const vite = await createServer({
  cacheDir: 'tests/output/vite-mixer',
  server: { host: '127.0.0.1', port: 4413, hmr: false, watch: null },
  plugins: [
    {
      name: 'mixer-check',
      enforce: 'pre',
      transform(source, id) {
        if (id.endsWith('/src/main.ts'))
          return source.replace(
            'engine.runRenderLoop(frame)',
            'window.sim={player,aircraft,engine,climate,ui,audio};engine.runRenderLoop(frame)',
          )
      },
    },
  ],
})
await vite.listen()
const browser = await chromium.launch({ channel: 'chrome', headless: true })
console.log('Chrome', browser.version())
async function run(gl) {
  const page = await browser.newPage({
    viewport: { width: 1600, height: 900 },
  })
  await page.addInitScript(() => {
    Object.defineProperty(navigator, 'clipboard', {
      value: { writeText: async (value) => (window.copied = value) },
    })
    localStorage.setItem('frontier.resolution', 'native')
  })
  const prefix = 'tests/output/mix-' + (gl ? 'gl' : 'gpu') + '-'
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
  const url =
    vite.resolvedUrls.local[0] +
    '?seed=71403&world=aether&day=0&weather=Clear' +
    (gl ? '&renderer=webgl' : '')
  async function enter(location = url) {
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
    const field = (id) => page.locator('[data-channel="' + id + '"]')
    const solo = async (id, add = false) =>
      field(id)
        .locator('.mix-solo')
        .click({ modifiers: add ? ['Shift'] : [] })
    const mute = (id) => field(id).locator('.mix-mute').click()
    const rms = async (label) => {
      await wait(290)
      const db = await page.evaluate(async () => {
        const master = window.sim.audio.desk.master
        const probe = master.context.createAnalyser()
        master.connect(probe)
        const f = new Float32Array(2048)
        let sum = 0
        for (let i = 0; i < 18; i++) {
          await new Promise(requestAnimationFrame)
          probe.getFloatTimeDomainData(f)
          for (const n of f) sum += n * n
        }
        master.disconnect(probe)
        return 10 * Math.log10(sum / (18 * 2048))
      })
      console.log(label, db)
      return db
    }
    await enter()
    await key('f')
    await hour(6.45)
    await pose(-417, 6, -324, -1.76, -0.02)
    await key('F3')
    await page.waitForSelector('#mixer:visible')
    await page.waitForFunction(() => !document.pointerLockElement)
    assert.equal(await page.locator('.mix-row').count(), 18)
    const checkDefaults = async () => {
      assert.deepEqual(
        await page.evaluate(() =>
          ['volume', 'ambience', 'footsteps'].map((id) => document.getElementById(id).value),
        ),
        ['65', '80', '64'],
      )
      assert.deepEqual(
        await page.evaluate(() =>
          [...window.sim.audio.desk.strips.values()]
            .filter((s) => s.db || s.cutoff)
            .map((s) => [s.id, s.db, s.cutoff]),
        ),
        [
          ['leaves', -17.5, 2340],
          ['ripples', 6, 0],
          ['pods', -6.5, 0],
          ['rock', 6, 0],
          ['drops', -4.5, 1700],
          ['motor', -12, 0],
          ['rotors', -11.5, 0],
          ['steps', -10, 2410],
        ],
      )
    }
    await checkDefaults()
    await page.click('#mix-copy')
    const preset = await page.evaluate(() => window.copied)
    assert.ok(
      preset.endsWith(`volume 65% · ambience 80% · footsteps 64%
Full mix
Leaves · −17.5 dB · LP 2.34 kHz
Water laps · +6.0 dB · LP Off
Seed pods · −6.5 dB · LP Off
Rock resonance · +6.0 dB · LP Off
Raindrops · −4.5 dB · LP 1.70 kHz
Engine tones · −12.0 dB · LP Off
Rotor wash · −11.5 dB · LP Off
Footfalls · −10.0 dB · LP 2.41 kHz`),
      preset,
    )
    assert.ok(
      await page.evaluate(() => [...window.sim.audio.desk.strips.values()].every((s) => s.input && s.fader)),
    )
    assert.ok((await rms('all')) > -90)
    await photos('all')
    await solo('waves')
    assert.ok((await rms('waves')) > -90)
    await field('waves').locator('input').fill('-5')
    await page.locator('#mix-cut').fill('432')
    await page.mouse.move(750, 400)
    await photos('solo')
    await mute('waves')
    assert.ok((await rms('solo cut')) < -105)
    assert.equal(await field('waves').locator('.mix-solo').getAttribute('aria-pressed'), 'true')
    await mute('waves')
    const size = await page
      .locator('#mix-list')
      .evaluate((el) => ({ height: el.clientHeight, scroll: el.scrollHeight }))
    console.log('channel list', size)
    assert.ok(size.scroll <= size.height + 1)
    await page.click('#mix-copy')
    const copied = await page.evaluate(() => window.copied)
    assert.match(copied, /Solo · Wave wash/)
    assert.match(copied, /XYZ/)
    await field('waves').locator('input').fill('-48')
    assert.ok((await rms('off')) < -105)
    await page.click('#mix-bypass')
    assert.ok((await rms('bypass')) > -90)
    await page.click('#mix-bypass')
    assert.ok((await rms('restore off')) < -105)
    await field('waves').locator('input').fill('-5')
    assert.equal(await page.locator('#mix-cut').inputValue(), '432')
    await key('F3')
    await lock()
    assert.match(await page.textContent('#mix-badge'), /Solo · Wave wash/)
    assert.ok((await rms('walking mix')) > -90)
    await key('F3')
    await page.waitForFunction(() => !document.pointerLockElement)
    await page.click('#mix-flat')
    assert.equal(await field('waves').locator('input').inputValue(), '0')
    assert.equal(await page.locator('#mix-cut').inputValue(), '1000')
    const take = page.waitForEvent('download', { timeout: 20000 })
    await page.click('#mix-record')
    const file = await take
    assert.match(file.suggestedFilename(), /Frontier-waves-.*\.wav/)
    const data = readFileSync(await file.path())
    assert.equal(data.readUInt16LE(22), 2)
    assert.equal(data.readUInt32LE(24) * 10 * 8, data.length - 44)
    const samples = new Float32Array(data.buffer, data.byteOffset + 44, (data.length - 44) / 4)
    assert.ok(samples.every(Number.isFinite) && samples.some((v) => Math.abs(v) > 0.00001))
    console.log('stereo WAV', data.length)
    await file.saveAs(prefix + 'waves.wav')
    await field('waves').locator('input').fill('-5')
    await page.locator('#mix-cut').fill('432')
    await solo('rain')
    assert.ok((await rms('solo silent channel')) < -105)
    await solo('wind', true)
    assert.ok((await rms('add wind')) > -90)
    await mute('wind')
    assert.ok((await rms('mute wind')) < -105)
    await page.click('#mix-clear')
    await page.setViewportSize({ width: 1280, height: 720 })
    await wait(500)
    await photos('compact')
    await key('F3')
    await lock()

    await key('F3')
    // A flat override of a non-flat default must survive reload, too.
    await field('leaves').locator('input').fill('0')
    await page.locator('#mix-cut').fill('1000')
    await mute('leaves')
    await solo('wind')
    await enter()
    await key('F3')
    assert.equal(await page.locator('.mix-row button[aria-pressed="true"]').count(), 0)
    await field('leaves').locator('.mix-name').click()
    assert.equal(await field('leaves').locator('input').inputValue(), '0')
    assert.equal(await page.locator('#mix-hz').textContent(), 'Off')
    await page.click('#mix-bypass')
    await wait(300)
    const leafLevel = await page.evaluate(() => window.sim.audio.desk.strips.get('leaves').fader.gain.value)
    assert.ok(Math.abs(20 * Math.log10(leafLevel) + 17.5) < 0.01)
    await page.click('#mix-bypass')
    await page.click('#mix-flat')
    assert.equal(await page.locator('#mix-hz').textContent(), '2.34 kHz')
    assert.equal(await field('leaves').locator('input').inputValue(), '-17.5')
    await field('waves').locator('.mix-name').click()
    assert.equal(await field('waves').locator('input').inputValue(), '-5')
    assert.equal(await page.locator('#mix-cut').inputValue(), '432')
    await page.click('#mix-reset')
    await page.click('#mix-reset')
    assert.equal(await page.locator('#mix-cut').inputValue(), '1000')
    assert.equal(await field('waves').locator('input').inputValue(), '0')
    await checkDefaults()
    assert.deepEqual(await page.evaluate(() => JSON.parse(localStorage.getItem('frontier.mixer.v1'))), {})
    await page.click('#mix-close')
    await lock()
    await key('e')
    await page.waitForFunction(() => window.sim.aircraft.occupied)
    await key('F3')
    const levels = await page.evaluate(() =>
      ['motor', 'rotors'].map((id) => 20 * Math.log10(window.sim.audio.desk.strips.get(id).fader.gain.value)),
    )
    assert.ok(Math.abs(levels[0] + 12) < 0.01 && Math.abs(levels[1] + 11.5) < 0.01)
    await solo('motor')
    assert.ok((await rms('motor')) > -90)
    await solo('rotors')
    assert.ok((await rms('rotors')) > -90)
    await solo('landing')
    assert.ok((await rms('motor isolation')) < -105)
    await photos('flight')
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
