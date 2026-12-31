import { chromium } from 'playwright'
import { preview } from 'vite'
import { mkdirSync, writeFileSync } from 'node:fs'
import assert from 'node:assert/strict'

const out = 'tests/output'
mkdirSync(out, { recursive: true })
const server = process.env.BASE_URL ? null : await preview({ preview: { host: '127.0.0.1', port: 4278 } })
const base = process.env.BASE_URL || server.resolvedUrls.local[0]
const browser = await chromium.launch({ channel: process.env.CHANNEL || 'chrome', headless: true })
console.log('Chrome', browser.version())
const results = []
async function verify(fallback) {
  const page = await browser.newPage({ viewport: { width: 1600, height: 900 } })
  const errors = []
  const prefix = fallback ? 'gl' : 'auto'
  const press = (k) => page.keyboard.press(k)
  const sleep = (n) => page.waitForTimeout(n)
  const save = async (name) => {
    await sleep(200)
    await page.screenshot({ path: out + '/' + prefix + '-' + name + '.jpg', quality: 96 })
  }
  const diag = () => page.locator('#diagnostics').textContent()
  const altitude = async () => parseFloat(await page.locator('#altitude').innerText())
  const xyz = async () => (await diag()).split('XYZ')[1].split('\n')[0].trim().split(/\s+/).map(Number)
  page.on('pageerror', (err) => {
    errors.push(err.message)
    console.log(err.message.slice(0, 300))
  })
  page.on('console', (m) => {
    const s = m.text()
    if (m.type() === 'error' || /GPUValidationError|compilation failed|GL_INVALID/.test(s)) {
      if (errors.length < 5) console.log(s.slice(0, 330))
      errors.push(s)
    }
    if (s.startsWith('Frontier Skies')) console.log(s)
  })
  page.on('requestfailed', (r) => errors.push('failed ' + r.url()))
  await page.goto(base + '?world=kestrel' + (fallback ? '&renderer=webgl' : ''))
  await page.waitForSelector('body.ready', { state: 'attached', timeout: 30000 })
  const ready = await page.evaluate(() => Math.round(performance.now()))
  const gpu = await page.evaluate(async () => {
    const adapter = await navigator.gpu?.requestAdapter()
    if (!adapter) return null
    const { vendor, architecture, device, description, isFallbackAdapter } = adapter.info
    return { vendor, architecture, device, description, isFallbackAdapter }
  })
  await sleep(900)
  const initial = await diag()
  console.log({ ready, gpu }, initial)
  if (fallback) assert.match(initial, /WebGL 2/)
  assert.match(initial, /Tiles  256/)
  assert.match(initial, /Cache \d+ · \d+\.\d MiB/)
  assert.match(initial, /Seed   71403/)
  await save('start')
  const initialY = await altitude()
  await page.click('#play')
  await page.waitForSelector('body.locked', { state: 'attached' })
  async function checkPanel() {
    await press('F3')
    assert.ok(await page.locator('#diagnostics').isVisible())
    // Exercise Copy stats without writing to the desktop clipboard.
    await page.evaluate(() => {
      Object.defineProperty(navigator, 'clipboard', {
        configurable: true,
        value: {
          writeText: async (text) => {
            window.copiedStats = text
          },
        },
      })
    })
    await page.waitForFunction(
      () => document.querySelector('#timings span').textContent.match(/^\d{3} frames/),
      null,
      { timeout: 90000 },
    )
    await page.click('#timings button')
    const snapshot = await page.evaluate(() => {
      delete navigator.clipboard
      return window.copiedStats
    })
    assert.match(snapshot, /1% low [\d.]+ fps/)
    assert.match(snapshot, /90 Hz +[\d.]+ \/ [\d.]+ s +Owed [\d.]+ ms +Skipped [\d.]+ ms/)
    assert.match(snapshot, /GPU samples/)
    assert.match(snapshot, /Seed +71403/)
    assert.match(snapshot, /Buffers 1600×900/)
    await sleep(1850)
    await save('diagnostics')
    await press('F3')
    await page.waitForSelector('body.locked', { state: 'attached' })
  }
  if (process.argv.includes('panel')) {
    await checkPanel()
    assert.deepEqual(errors, [])
    await page.close()
    return
  }
  const before = await page.locator('#tape').getAttribute('style')
  await page.mouse.move(690, 785)
  await sleep(250)
  assert.notEqual(before, await page.locator('#tape').getAttribute('style'))
  // Use the same DOM events with precise relative offsets for repeatable views.
  const look = (x, y) =>
    page.evaluate(
      ([x, y]) =>
        document
          .querySelector('canvas')
          .dispatchEvent(new MouseEvent('mousemove', { bubbles: true, movementX: x, movementY: y })),
      [x, y],
    )
  const hold = async (keys, duration) => {
    for (const k of keys) await page.keyboard.down(k)
    await sleep(duration)
    for (const k of keys) await page.keyboard.up(k)
    await sleep(570)
  }
  async function measure(label, keys, ms) {
    for (const k of keys) await page.keyboard.down(k)
    const metric = await page.evaluate(
      (duration) =>
        new Promise((resolve) => {
          const samples = []
          let start, last
          function tick(t) {
            if (!start) start = t
            if (last) samples.push(t - last)
            last = t
            if (t - start < duration) return requestAnimationFrame(tick)
            samples.sort((a, b) => a - b)
            resolve({
              frames: samples.length,
              fps: +((1000 * samples.length) / (t - start)).toFixed(1),
              p95: +samples[Math.floor(samples.length * 0.95)].toFixed(2),
              worst: +samples.at(-1).toFixed(2),
            })
          }
          requestAnimationFrame(tick)
        }),
      ms,
    )
    for (const k of keys) await page.keyboard.up(k)
    console.log(label, metric)
    results.push({ renderer: initial.split('   ')[0], label, ...metric })
    await sleep(600)
  }
  await press('r')
  await press('Space')
  await sleep(305)
  assert.ok((await altitude()) > initialY)
  await sleep(580)
  assert.equal(await altitude(), initialY)
  await measure('overlook', [], 2100)
  await hold(['w'], 700)
  const walking = await xyz()
  assert.ok(walking[2] > -627 && walking[2] < -621)
  // Go around the parked aircraft before sprinting toward the lake.
  await hold(['a'], 1600)
  await measure('running', ['w', 'Shift'], 2400)
  assert.ok((await xyz())[2] > walking[2] + 10)
  await press('r')
  await press('f')
  await measure('aerial', ['Shift', 'e', 's', 'a'], 3400)
  assert.ok((await altitude()) > initialY + 120)
  await look(140, 187)
  await save('aerial')
  await checkPanel()
  await hold(['q'], 300)
  await press('f')
  await sleep(200)
  await measure('forest', ['w'], 1800)
  await save('forest')
  assert.equal(
    await page
      .locator('#mode')
      .innerText()
      .then((t) => t.toLowerCase()),
    'on foot',
  )
  await press('r')
  await press('h')
  await page.locator('#quality').selectOption('economy')
  await page.locator('#sun').fill('17.25')
  await sleep(800)
  assert.match(await diag(), /1185 × 666/)
  await save('settings')
  await page.locator('#quality').selectOption('ultra')
  await sleep(900)
  assert.match(await diag(), /1882 × 1058/)
  await page.click('#resume')
  await press('p')
  assert.equal(await page.locator('#hud').isVisible(), false)
  await save('dusk')
  await press('p')
  await press('r')
  await press('h')
  await page.locator('#quality').selectOption('balanced')
  await page.locator('#sun').fill('8.75')
  await page.click('#resume')
  await page.waitForSelector('body.locked', { state: 'attached' })
  // Spawn faces the parked craft. Use the optional inspection mode for
  // this straight-line lake route and the original low traverse benchmark.
  await press('f')
  await page.waitForFunction(() => document.querySelector('#mode').textContent === 'Free camera')
  await press('o')
  await page.waitForFunction(() => document.querySelector('#mode').textContent.includes('No clip'))
  await hold(['w', 'Shift'], 1860)
  await press('f')
  await look(270, -23)
  await save('water')
  assert.equal(await page.locator('#mode').textContent(), 'Swimming')
  await press('r')
  await sleep(180)
  assert.equal(await altitude(), initialY)
  if (!fallback) {
    await press('f')
    await page.waitForFunction(() => document.querySelector('#mode').textContent === 'Free camera')
    await press('o')
    await measure('low traverse', ['Shift', 'w'], 5900)
    assert.ok((await xyz())[2] > 220)
    await press('r')
  }
  assert.equal(errors.length, 0, errors[0]?.slice(0, 300))
  if (fallback) {
    // Exercise feature detection separately from forcing the WebGL renderer.
    await page.addInitScript(() => Object.defineProperty(navigator, 'gpu', { value: undefined }))
    await page.goto(base + '?world=kestrel&seed=1618&hour=7&day=0')
    await page.waitForSelector('body.ready', { state: 'attached' })
    await page.setViewportSize({ width: 1280, height: 720 })
    await sleep(950)
    const alternate = await diag()
    console.log('No navigator.gpu', alternate)
    assert.match(alternate, /WebGL 2   1280 × 720/)
    assert.match(alternate, /Seed   1618/)
    assert.equal(await page.locator('time').innerText(), '07:00')
    await save('alternate')
    assert.equal(errors.length, 0, errors[0]?.slice(0, 300))
  }
  await page.close()
}
try {
  if (process.argv[2] !== 'gl') await verify(false)
  if (process.argv[2] !== 'gpu') await verify(true)
  if (results.length) writeFileSync(out + '/performance.json', JSON.stringify(results, null, 2))
} finally {
  await browser.close()
  server?.httpServer.close()
}
