import { chromium } from 'playwright'
import { preview } from 'vite'
import { mkdirSync, writeFileSync } from 'node:fs'
import assert from 'node:assert/strict'
mkdirSync('tests/output', { recursive: true })
const server = process.env.BASE_URL ? null : await preview({ preview: { host: '127.0.0.1', port: 4292 } })
const base = process.env.BASE_URL || server.resolvedUrls.local[0]
const browser = await chromium.launch({ channel: 'chrome', headless: true })
const results = []
console.log(browser.version())
async function run(gl) {
  const page = await browser.newPage({ viewport: { width: 1600, height: 900 } })
  const errors = []
  page.on('console', (m) => {
    if (/^Frontier Skies|Error:|GPUValidationError/.test(m.text()) && errors.length < 12)
      console.log(m.text().slice(0, 480))
    if (m.type() === 'error' || /GPUValidationError|compilation failed|GL_INVALID/.test(m.text()))
      errors.push(m.text().slice(0, 300))
  })
  page.on('pageerror', (e) => errors.push(e.message))
  page.on('requestfailed', (r) => errors.push(r.url()))
  const wait = (ms) => page.waitForTimeout(ms),
    key = page.keyboard
  const snap = async (name) => {
    await wait(260)
    await page.screenshot({ path: 'tests/output/' + (gl ? 'gl-' : '') + name + '.jpg', quality: 94 })
  }
  const read = (sel) => page.locator(sel).textContent()
  const until = (s, ms = 7000) =>
    page.waitForFunction((text) => document.querySelector('#state').textContent.includes(text), s, {
      timeout: ms,
    })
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
    const value = { renderer: (await read('#diagnostics')).split('   ')[0], label, ...sample }
    console.log(value)
    results.push(value)
  }
  async function hold(k, ms) {
    await key.down(k)
    await wait(ms)
    await key.up(k)
  }

  const lock = () => page.waitForSelector('body.locked', { state: 'attached', timeout: 4000 })

  try {
    await page.goto(base + '?world=kestrel&hour=16&weather=Rain&day=6' + (gl ? '&renderer=webgl' : ''))
    await page.waitForSelector('body.ready', { state: 'attached', timeout: 23000 })
    await page.click('#play')
    await lock()
    await wait(1400)
    console.log(await read('#diagnostics'))
    const shower = await rms()
    assert.ok(shower > 0.00001)
    await snap('rain')
    assert.match(await read('#sky-name'), /Rain/)
    const clock = await read('time')
    await measure('rain')
    assert.notEqual(await read('time'), clock)
    await key.press('e')
    await hold('Space', 1430)
    await until('Hover')
    await key.press('u')
    await page.locator('#atlas').waitFor()
    const chart = await page.locator('#chart').boundingBox()
    await page.mouse.click(chart.x + chart.width * 0.48, chart.y + chart.width * 0.44)
    assert.equal(await read('#pin-name'), 'Waypoint')
    const paused = await read('time')
    await wait(615)
    assert.equal(await read('time'), paused)
    await key.press('u')
    await lock()
    await key.press('v')
    await wait(610)
    await snap('rain-cockpit')
    assert.match(await read('#course'), /Waypoint/)
    await key.down('w')
    await measure('storm cockpit')
    await key.up('w')
    await key.press('v')
    await snap('rain-chase')
    await key.press('r')
    await key.press('u')
    await page.click('#clear-pin')
    await key.press('u')
    await lock()
    await key.press('h')
    await page.locator('#volume').fill('0')
    await wait(530)
    assert.ok((await rms()) < 0.00001)
    await page.locator('#volume').fill('65')
    await page.selectOption('#weather', 'Mist')
    await page.selectOption('#cycle', '0')
    await page.locator('#sun').fill('7')
    await snap('weather-settings')
    await page.click('#resume')
    await lock()
    await wait(6600)
    await snap('mist')
    console.log({ shower, mist: await rms() })
    assert.equal(await read('time'), '07:00')
    await key.press('f')
    await hold('Space', 570)
    await snap('fog')
    await key.press('j')
    await wait(6700)
    await snap('sunrise')
    console.log(await read('#diagnostics'))
    assert.equal(errors.length, 0)
  } catch (e) {
    console.log(
      await read('#diagnostics'),
      await read('#flight-note'),
      await read('#fit'),
      errors.slice(0, 4),
    )
    await snap('living-fail')
    throw e
  } finally {
    await page.close()
  }
}
try {
  if (process.argv[2] !== 'gl') await run(false)
  if (process.argv[2] !== 'gpu') await run(true)
} finally {
  writeFileSync('tests/output/living-performance.json', JSON.stringify(results, null, 2))
  await browser.close()
  server?.httpServer.close()
}
