import { chromium } from 'playwright'
import { preview } from 'vite'
import { mkdirSync } from 'node:fs'
import assert from 'node:assert/strict'
mkdirSync('tests/output', { recursive: true })
const server = process.env.BASE_URL ? null : await preview({ preview: { host: '127.0.0.1', port: 4294 } })
const base = process.env.BASE_URL || server.resolvedUrls.local[0]
const browser = await chromium.launch({ channel: 'chrome', headless: true })
async function run(gl) {
  const page = await browser.newPage({ viewport: { width: 1600, height: 900 } })
  const errors = []
  page.on('console', (m) => {
    if (m.text().startsWith('Frontier Skies')) console.log(m.text())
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
  const look = (x, y) =>
    page.evaluate(
      ([x, y]) =>
        document.dispatchEvent(new MouseEvent('mousemove', { movementX: x, movementY: y, bubbles: true })),
      [x, y],
    )
  const read = (sel) => page.locator(sel).textContent()
  const until = (s, ms = 7000) =>
    page.waitForFunction((text) => document.querySelector('#state').textContent.includes(text), s, {
      timeout: ms,
    })
  async function hold(k, ms) {
    await key.down(k)
    await wait(ms)
    await key.up(k)
  }
  try {
    await page.goto(base + '?world=kestrel&hour=0&day=0' + (gl ? '&renderer=webgl' : ''))
    await page.waitForSelector('body.ready', { state: 'attached', timeout: 15000 })
    await page.click('#play')
    await page.waitForSelector('body.locked', { state: 'attached' })
    assert.equal(await read('time'), '00:00')
    await snap('midnight')
    await key.press('l')
    await snap('torch')
    await key.press('n')
    await wait(420)
    assert.equal(await read('time'), '15:45')
    await key.press('h')
    await page.locator('#sun').fill('22.5')
    await page.locator('#scheme').selectOption('Relaxed')
    await snap('relaxed')
    await page.click('#resume')
    await page.waitForSelector('body.locked', { state: 'attached' })
    await key.press('e')
    await hold('Space', 1490)
    await until('Hover')
    await look(-398, -166)
    await wait(870)
    assert.match(await read('#aid'), /Relaxed/)
    assert.match(await read('#state'), /018/)
    await snap('night-flight')
    await key.press('v')
    await look(64, -49)
    await wait(500)
    await snap('night-cockpit')
    await look(-64, 78)
    await wait(450)
    await snap('searchlight')
    await look(321, 187)
    await wait(590)
    await snap('beam')
    await look(-321, -187)
    await wait(580)
    await key.press('v')
    await hold('w', 1110)
    await until('Hover')
    await wait(640)
    await key.down('b')
    await snap('slope')
    console.log('Slope', await read('#surface'), await read('#diagnostics'))
    await key.up('b')
    await key.down('Shift')
    await key.press('g')
    await wait(300)
    await key.up('Shift')
    await until('Grounded', 11500)
    await wait(520)
    await snap('rough-touchdown')
    await key.press('e')
    await page.waitForSelector('body.boarding', { state: 'attached', timeout: 2500 })
    await hold('s', 1000)
    await snap('hillside')
    await key.press('n')
    await key.press('l')
    await wait(2300)
    await snap('slope-day')
    await key.press('e')
    await until('Grounded')
    await hold('Space', 1100)
    await until('Hover')
    await hold('d', 420)
    await until('Hover')
    assert.match(await read('#state'), /018/)
    await key.press('m')
    await wait(200)
    assert.match(await read('#aid'), /Stabilized/)
    await key.press('m')
    await page.reload()
    await page.waitForSelector('body.ready', { state: 'attached' })
    assert.equal(await page.locator('#scheme').inputValue(), 'Relaxed')
    assert.deepEqual(errors, [])
    console.log('Night, controls, hillside landing, return and settings passed')
  } catch (e) {
    console.log(await read('#diagnostics'), await read('#flight-note'), errors.slice(0, 4))
    await snap('night-fail')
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
  server?.httpServer.close()
}
