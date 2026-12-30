import { locate } from '../src/living/sites.ts'
import { generate } from '../src/world/generate.ts'
const sites = locate(generate(71403))
import { chromium } from 'playwright'
import { preview } from 'vite'
import { mkdirSync, writeFileSync } from 'node:fs'
import assert from 'node:assert/strict'
mkdirSync('tests/output', { recursive: true })
const server = process.env.BASE_URL ? null : await preview({ preview: { host: '127.0.0.1', port: 4297 } })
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
  const look = (x, y) =>
    page.evaluate(
      ([x, y]) =>
        document.dispatchEvent(new MouseEvent('mousemove', { movementX: x, movementY: y, bubbles: true })),
      [x, y],
    )
  const read = (sel) => page.locator(sel).textContent()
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
  async function position() {
    await wait(800)
    return (await read('#diagnostics')).split('XYZ')[1].split('Tiles')[0].trim().split(/\s+/).map(Number)
  }
  // Fly the survey camera with normal controls. Use the diagnostic coordinates
  // for corrections so a missed frame doesn't put the site on another grid cell.

  let yaw = 0.31,
    pitch = 0.136
  async function face(y, p) {
    const dx = Math.round((y - yaw) / 0.0021),
      dy = Math.round((p - pitch) / 0.0021)
    await look(dx, dy)
    yaw += dx * 0.0021
    pitch += dy * 0.0021
  }
  async function move(x, y, z) {
    for (let i = 0; i < 5; i++) {
      const [a, b, c] = await position()
      const d = Math.hypot(x - a, z - c),
        h = y - b
      if (Math.hypot(d, h) < 1.25) return
      const fast = Math.max(d, Math.abs(h)) > 110,
        speed = fast ? 176 : 42
      await face(Math.atan2(x - a, z - c), 0)
      if (fast) await key.down('Shift')
      await Promise.all([
        d > 0.5 ? hold('w', (d * 1000) / speed) : null,
        Math.abs(h) > 0.55 ? hold(h > 0 ? 'Space' : 'q', (Math.abs(h) * 1000) / speed) : null,
      ])
      if (fast) await key.up('Shift')
    }
  }
  try {
    await page.goto(base + '?world=kestrel&hour=15.35&day=0&weather=Clear' + (gl ? '&renderer=webgl' : ''))
    await page.waitForSelector('body.ready', { state: 'attached', timeout: 25000 })
    await page.click('#play')
    await lock()
    const map = page.locator('#chart')
    const open = async () => {
      await key.press('u')
      await map.waitFor({ state: 'visible', timeout: 2000 })
    }
    const close = async () => {
      await key.press('u')
      await lock()
    }
    await open()
    await snap('atlas')
    await page.click('#signals')
    assert.equal(await page.getAttribute('#signals', 'aria-pressed'), 'false')
    await page.click('#signals')
    const bounds = await map.boundingBox(),
      relay = sites.find((s) => s.id === 'array')
    await page.mouse.click(
      bounds.x + bounds.width * (0.5 + relay.x / 4096),
      bounds.y + bounds.height * (0.5 - relay.z / 4096),
    )
    assert.equal(await read('#pin-name'), 'Unknown signal')
    await page.click('#zoom-plus')
    await page.click('#zoom-fit')
    await close()
    await key.press('f')
    await key.press('p')
    const pos = {
      arches: [-23, 30, -47, 10],
      array: [-34, 16, -42, 14],
      kiln: [31, 25, 55, 16],
      light: [56, 20, -27, 18],
      spire: [-116, 94, 43, 32],
      gate: [9, 28, -82, 19],
    }
    for (const s of sites) {
      const [x, y, z, focus] = pos[s.id]
      await move(s.x + x, s.y + y, s.z + z)
      await face(Math.atan2(-x, -z), Math.atan2(y - focus, Math.hypot(x, z)))
      await wait(380)
      await snap(s.id)
      console.log(s.name, await position())
      if (s.id === 'array') {
        await measure('array')
        await key.press('p')
        await open()
        await snap('notes')
        assert.equal(await read('#pin-name'), s.name)
        await page.locator('.mineral').filter({ hasText: s.stone }).click()
        assert.equal(await read('#pin-name'), s.stone)
        assert.match(await read('#ruler'), /4.0/)
        await page.locator('.site-name').filter({ hasText: s.name }).click()
        await page.click('#zoom-fit')
        await close()
        await move(s.sample.x - 1, s.sample.y + 2.8, s.sample.z - 3.5)
        await face(0.23, 0.175)
        await key.press('f')
        await wait(580)
        await snap('seam')
        assert.match(await read('#specimen'), /Amber calcite/)
        await key.press('q')
        await snap('sample')
        assert.match(await read('#find'), /SAMPLE RECORDED/)
        await key.press('f')
        await key.press('p')
      }
      if (s.id === 'light') {
        await key.press('h')
        await page.locator('#sun').fill('18.25')
        await page.click('#resume')
        await lock()
        await wait(700)
        await snap('beacon')
        await key.press('h')
        await page.locator('#sun').fill('22.25')
        await page.click('#resume')
        await lock()
        await wait(1200)
        await snap('watch')
      }
      if (s.id === 'spire' || s.id === 'gate') await move(s.x, s.y + 54, s.z)
    }
    await page.reload()
    await page.waitForSelector('body.ready', { state: 'attached', timeout: 26000 })
    await page.click('#play')
    await lock()
    await open()
    await snap('complete-journal')
    assert.match(await read('#count'), /6 \/ 6.*1 sample/)
    assert.equal(await read('#pin-name'), relay.name)
    await page.click('#clear-pin')
    await close()
    await wait(320)
    assert.equal(await page.locator('#course').isVisible(), false)
    await page.goto(base + '?world=kestrel&seed=1618' + (gl ? '&renderer=webgl' : ''))
    await page.waitForSelector('body.ready', { state: 'attached', timeout: 26000 })
    await page.click('#play')
    await lock()
    await open()
    assert.match(await read('#count'), /0 \/ 6.*0 samples/)
    assert.equal(await read('#pin-name'), 'NAVIGATION')
    await page.setViewportSize({ width: 1280, height: 720 })
    await snap('small-atlas')
    await key.press('Escape')
    await map.waitFor({ state: 'hidden', timeout: 2000 })
    await page.addInitScript(() => Object.defineProperty(window, 'indexedDB', { value: undefined }))
    await page.reload()
    await page.waitForSelector('body.ready', { state: 'attached', timeout: 26000 })
    await page.click('#play')
    await lock()
    await open()
    assert.equal(await read('#journal-status'), 'Session only')
    await page.click('#chart')
    assert.notEqual(await read('#pin-name'), 'NAVIGATION')
    assert.equal(errors.length, 0)
  } catch (e) {
    console.log(
      await read('#diagnostics'),
      await read('#flight-note'),
      await read('#fit'),
      errors.slice(0, 4),
    )
    await snap('survey-fail')
    throw e
  } finally {
    await page.close()
  }
}
try {
  if (process.argv[2] !== 'gl') await run(false)
  if (process.argv[2] !== 'gpu') await run(true)
} finally {
  writeFileSync('tests/output/survey-performance.json', JSON.stringify(results, null, 2))
  await browser.close()
  server?.httpServer.close()
}
