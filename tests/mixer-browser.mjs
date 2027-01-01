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
            'window.sim={player,aircraft,engine,climate,ui,audio,book};engine.runRenderLoop(frame)',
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
    if (process.argv.includes('--flute')) {
      await enter(url.replace('world=aether&', 'world=aether-v3&type=veyra&'))
      await key('f')
      await hour(18.75)
      await pose(-368, 25, 80, 0.97, 0.02)
      await key('k')
      assert.equal(await page.isVisible('#flute'), false)
      await key('f')
      await wait(900)
      await page.evaluate(() => window.sim.book.recoverAtRidge('flute'))
      await key('k')
      await page.waitForSelector('#flute:visible')
      await page.waitForFunction(() => !document.pointerLockElement)
      const lit = () => page.locator('.flute-keys [aria-pressed=true] span').allTextContents()
      await page.keyboard.down('a')
      await page.keyboard.down('f')
      await page.keyboard.down('f')
      await photos('flute')
      assert.deepEqual(await lit(), ['F5'])
      await page.keyboard.up('f')
      assert.deepEqual(await lit(), ['C5'])
      await page.keyboard.up('a')
      for (const k of 'sghjkuetb8w') await key(k)
      assert.deepEqual(await lit(), [])
      assert.equal(
        await page.evaluate(
          () =>
            window.sim.player.airborne ||
            window.sim.ui.paused ||
            document.body.matches('.building,.terraform'),
        ),
        false,
      )
      await page.click('#flute-sound')
      await page.fill('#flute-air', '0')
      await key('F3')
      await solo('flute')
      await page.keyboard.down('h')
      await photos('instrument')
      const tone = await page.evaluate(() => {
        const node = window.sim.audio.desk.master
        const tap = node.context.createAnalyser()
        tap.fftSize = 8192
        node.connect(tap)
        return new Promise((resolve) =>
          setTimeout(() => {
            const bins = new Float32Array(tap.frequencyBinCount)
            tap.getFloatFrequencyData(bins)
            node.disconnect(tap)
            const peak = Math.max(...bins)
            resolve({ hz: (bins.indexOf(peak) * node.context.sampleRate) / tap.fftSize, peak })
          }, 350),
        )
      })
      console.log('A5', tone)
      assert.ok(Math.abs(tone.hz - 880) < 5 && tone.peak > -60)
      await page.evaluate(() => window.dispatchEvent(new Event('blur')))
      await page.keyboard.up('h')
      await page.evaluate(() => window.dispatchEvent(new Event('focus')))
      assert.deepEqual(await lit(), [])
      const tail = await rms('flute reverb')
      assert.ok(tail > -90 && tail < -32)
      await wait(3100)
      assert.ok((await rms('released')) < -90)
      // A single impulse makes the dry path and each stereo tap measurable.
      const taps = await page.evaluate(async () => {
        const { podDelay } = await import('/src/audio/pods.ts')
        const ctx = new OfflineAudioContext(2, 48000 * 3, 48000)
        const src = ctx.createBufferSource()
        src.buffer = ctx.createBuffer(1, 1, 48000)
        src.buffer.getChannelData(0)[0] = 1
        src.connect(podDelay(ctx, ctx.destination))
        src.start()
        const rendered = await ctx.startRendering()
        return [0, 1, 2, 3, 4].map((beat) =>
          [0, 1].map((ch) => {
            const frame = Math.round((beat * 60 * 48000) / 85)
            return rendered
              .getChannelData(ch)
              .slice(frame, frame + 960)
              .reduce((a, n) => a + n * n, 0)
          }),
        )
      })
      const energy = taps.map(([l, r]) => l + r)
      assert.ok(
        energy[0] > energy[1] &&
          energy[1] > energy[2] &&
          energy[2] > energy[3] &&
          energy[3] > 0 &&
          energy[4] === 0,
      )
      assert.ok(taps[1][0] > taps[1][1] && taps[2][0] < taps[2][1])
      await page.click('#mix-clear')
      if (process.argv.includes('--capture')) {
        await page.fill('#flute-air', '45')
        await solo('pods')
        await solo('flute', true)
        await key('Escape')
        await wait(1200)
        const take = page.waitForEvent('download', { timeout: 20000 })
        await page.click('#mix-record')
        await wait(2200)
        await key('k')
        await wait(1500)
        await page.keyboard.down('f')
        await wait(2100)
        await page.keyboard.up('f')
        await wait(2100)
        await key('Escape')
        await (await take).saveAs(prefix + 'marsh-duet.wav')
        await page.click('#mix-clear')
        await key('F3')
        await page.click('#play')
        await lock()
        await key('k')
      } else await key('F3')
      await page.waitForFunction(() => !document.pointerLockElement)
      // Local PCM noise fixture. The player should keep running after closing the strip.
      const wav = Buffer.alloc(44 + 8000 * 12, 128)
      wav.write('RIFF')
      wav.writeUInt32LE(wav.length - 8, 4)
      wav.write('WAVEfmt ', 8)
      wav.writeUInt32LE(16, 16)
      wav.writeUInt16LE(1, 20)
      wav.writeUInt16LE(1, 22)
      wav.writeUInt32LE(8000, 24)
      wav.writeUInt32LE(8000, 28)
      wav.writeUInt16LE(1, 32)
      wav.writeUInt16LE(8, 34)
      wav.write('data', 36)
      wav.writeUInt32LE(wav.length - 44, 40)
      for (let i = 44; i < wav.length; i++) wav[i] += Math.floor(Math.random() * 24) - 12
      await page.setInputFiles('#flute-file', { name: 'test.wav', mimeType: 'audio/wav', buffer: wav })
      await page.waitForFunction(() => window.sim.audio.recording.currentTime > 0)
      await page.selectOption('#flute-repeat', 'loop')
      await key('F3')
      await solo('music')
      assert.ok((await rms('recording')) > -80)
      await mute('music')
      assert.ok((await rms('recording muted')) < -95)
      await page.click('#mix-clear')
      await key('F3')
      await page.keyboard.down('k')
      assert.deepEqual(await lit(), ['C6'])
      await key('Escape')
      await page.keyboard.up('k')
      assert.equal(await page.isVisible('#flute'), false)
      await lock()
      assert.ok(
        await page.evaluate(() => window.sim.audio.recording.loop && !window.sim.audio.recording.paused),
      )
      await key('k')
      await page.click('#flute-toggle')
      assert.ok(await page.evaluate(() => window.sim.audio.recording.paused))
      const finger = page.locator('.flute-keys button').nth(2)
      await finger.hover()
      await page.mouse.down()
      assert.deepEqual(await lit(), ['E5'])
      await page.mouse.up()
      await frame()
      assert.deepEqual(await lit(), [])
      await page.click('#flute-close')
      await lock()
      await key('f')
      assert.ok(await page.evaluate(() => window.sim.player.airborne))
      assert.deepEqual(errors, [])
      console.log('flute passed')
      return
    }
    await enter()
    await key('f')
    await hour(6.45)
    await pose(-417, 6, -324, -1.76, -0.02)
    await key('F3')
    await page.waitForSelector('#mixer:visible')
    await page.waitForFunction(() => !document.pointerLockElement)
    assert.equal(await page.locator('.mix-row').count(), 20)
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
