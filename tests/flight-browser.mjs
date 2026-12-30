import { chromium } from 'playwright'
import { preview } from 'vite'
import { mkdirSync, writeFileSync } from 'node:fs'
import assert from 'node:assert/strict'

const out = 'tests/output'
mkdirSync(out, { recursive: true })
const server = process.env.BASE_URL ? null : await preview({ preview: { host: '127.0.0.1', port: 4281 } })
const base = process.env.BASE_URL || server.resolvedUrls.local[0]
const browser = await chromium.launch({ channel: process.env.CHANNEL || 'chrome', headless: true })
console.log('Chrome', browser.version())
const results = []

async function verify(gl) {
  const page = await browser.newPage({ viewport: { width: 1600, height: 900 } })
  const errors = []
  const key = page.keyboard
  const sleep = (ms) => page.waitForTimeout(ms)
  const when = (fn, timeout = 6000) => page.waitForFunction(fn, undefined, { timeout })
  const diag = () => page.locator('#diagnostics').textContent()
  const prefix = out + (gl ? '/gl-' : '/auto-')
  const snap = (name) => page.screenshot({ path: prefix + name + '.jpg', quality: 96 })
  page.on('console', (m) => {
    const s = m.text()
    if (s.startsWith('Frontier Skies')) console.log(s)
    if (m.type() === 'error' || /GPUValidationError|compilation failed|GL_INVALID/.test(s)) errors.push(s)
  })
  page.on('pageerror', (e) => errors.push(e.message))
  page.on('requestfailed', (r) => errors.push('failed ' + r.url()))
  // Tap the final signal before the device, without changing output levels.
  await page.addInitScript(() => {
    const connect = AudioNode.prototype.connect
    AudioNode.prototype.connect = function (dest, ...args) {
      if (dest instanceof AudioDestinationNode) {
        const meter = this.context.createAnalyser()
        connect.call(this, meter)
        const data = new Float32Array(meter.fftSize)
        window.rms = () => {
          meter.getFloatTimeDomainData(data)
          return Math.sqrt(data.reduce((n, v) => n + v * v, 0) / data.length)
        }
      }
      return connect.call(this, dest, ...args)
    }
  })
  const rms = () => page.evaluate(() => window.rms())
  async function measure(label) {
    const sample = await page.evaluate(
      () =>
        new Promise((resolve) => {
          let start, prev
          const frames = []
          function tick(t) {
            start ??= t
            if (prev) frames.push(t - prev)
            prev = t
            if (t - start < 3600) return requestAnimationFrame(tick)
            frames.sort((a, b) => a - b)
            resolve({
              fps: +((1000 * frames.length) / (t - start)).toFixed(1),
              p95: +frames[Math.floor(0.95 * frames.length)].toFixed(1),
              worst: +frames.at(-1).toFixed(1),
            })
          }
          requestAnimationFrame(tick)
        }),
    )
    const value = { renderer: (await diag()).split('   ')[0], label, ...sample }
    console.log(value)
    results.push(value)
  }
  try {
    await page.goto(base + '?world=kestrel' + (gl ? '&renderer=webgl' : ''))
    await page.waitForSelector('body.ready', { state: 'attached', timeout: 40000 })
    await sleep(900)
    console.log(await diag())
    if (gl) assert.match(await diag(), /WebGL 2/)
    await page.click('#play')
    await page.waitForSelector('body.locked.boarding', { state: 'attached' })
    await sleep(450)
    const ambient = await rms()
    assert.ok(ambient > 0.00001)
    await snap('peregrine')
    await key.press('e')
    await when(() => document.body.classList.contains('flying'))
    await key.press('t')
    await when(() => document.querySelector('#aid').textContent.includes('Sport'))
    await key.press('h')
    await page.locator('#assist').selectOption('Stabilized')
    await page.locator('#volume').fill('0')
    await sleep(520)
    assert.ok((await rms()) < 0.00001, 'mute')
    await page.locator('#volume').fill('65')
    await page.click('#resume')
    await page.waitForSelector('body.locked', { state: 'attached' })
    await key.down('Space')
    await when(() => Number(document.querySelector('#clearance').textContent) >= 52)
    await key.up('Space')
    await when(() => document.querySelector('#state').textContent.includes('Hover'))
    await key.press('e')
    await when(() => document.querySelector('#flight-note').textContent.includes('Touch down'))
    const engine = await rms()
    console.log({ ambient, engine })
    assert.ok(engine > ambient)
    await key.down('w')
    await measure('chase')
    await snap('chase')
    await key.press('v')
    await when(() => document.body.classList.contains('inside'))
    await sleep(500)
    await snap('cockpit')
    await measure('cockpit')
    await key.press('v')
    await when(
      () => parseFloat(document.querySelector('#diagnostics').textContent.split('XYZ')[1]) > 645,
      18000,
    )
    console.log('braking', await diag())
    await key.up('w')
    await key.down('x')
    await when(() => Number(document.querySelector('#speed').textContent) < 1)
    await key.up('x')
    await sleep(380)
    console.log('approach', await diag())
    await key.down('b')
    await when(() => document.body.classList.contains('survey'))
    await key.press('g')
    await when(() => document.querySelector('#state').textContent.includes('Landing'))
    await when(() => Number(document.querySelector('#clearance').textContent) < 13, 18000)
    await snap('landing-camera')
    await key.up('b')
    await sleep(320)
    await snap('approach')
    await when(() => document.querySelector('#state').textContent.includes('Grounded'), 8500)
    await sleep(600)
    console.log('touchdown', await diag())
    assert.match(await diag(), /XYZ\s+7\d\d\.\d\s+4[78]/)
    await key.press('e')
    await when(() => document.body.classList.contains('boarding'))
    await key.down('s')
    await sleep(1350)
    await snap('meadow')
    await when(() => !document.body.classList.contains('boarding'))
    await key.up('s')
    await key.press('e')
    await when(() => document.querySelector('#flight-note').textContent.includes('closer'))
    await key.down('w')
    await sleep(1400)
    await key.up('w')
    await key.press('e')
    await when(() => document.body.classList.contains('flying'))
    await key.down('Space')
    await sleep(1200)
    await key.up('Space')
    await key.down('d')
    await sleep(740)
    await key.up('d')
    await sleep(460)
    assert.doesNotMatch(await page.locator('#state').textContent(), /066|Grounded/)
    await key.press('r')
    await when(() => document.body.classList.contains('boarding'))
    if (!gl) {
      // Fly north through the opening in the forest. Descend over the lake,
      // verify the surface interlock, and check that R recovers in midair.
      await key.press('e')
      await key.down('Space')
      await key.down('a')
      await sleep(670)
      await key.up('a')
      await sleep(1700)
      await key.up('Space')
      await key.down('w')
      await when(
        () =>
          Number(document.querySelector('#diagnostics').textContent.split('XYZ')[1].trim().split(/\s+/)[2]) >
          -290,
        14000,
      )
      await key.up('w')
      await key.down('x')
      await when(() => Number(document.querySelector('#speed').textContent) < 2)
      await key.up('x')
      await key.press('g')
      await when(() => document.querySelector('#flight-note').textContent.includes('Water'))
      await key.down('Shift')
      await when(() => Number(document.querySelector('#clearance').textContent) < 4, 14000)
      await key.up('Shift')
      await when(() => document.querySelector('#state').textContent.includes('Hover'))
      await sleep(500)
      await snap('wash')
      console.log('low hover', await diag())
      assert.ok(Number(await page.locator('#clearance').textContent()) > 0)
      await key.press('r')
      await when(() => document.body.classList.contains('boarding'))
    }
    assert.equal(errors.length, 0, errors[0]?.slice(0, 300))
  } catch (err) {
    console.log(await diag(), await page.locator('#flight-note').textContent(), errors.slice(0, 4))
    await snap('failure')
    throw err
  } finally {
    await page.close()
  }
}
try {
  if (process.argv[2] !== 'gl') await verify(false)
  if (process.argv[2] !== 'gpu') await verify(true)
  writeFileSync(out + '/flight-performance.json', JSON.stringify(results, null, 2))
} finally {
  await browser.close()
  server?.httpServer.close()
}
