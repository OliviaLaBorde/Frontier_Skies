// Long check against the running development server. Keep input and time real.
// Playwright uses an empty temporary browser profile for the simulated old save.
import { chromium } from 'playwright'
import { mkdirSync, writeFileSync } from 'node:fs'
import { strict as assert } from 'node:assert'
import { part } from '../src/build/parts.ts'
import { generate } from '../src/world/generate.ts'
import { locate } from '../src/living/sites.ts'
import { DEFAULT_SEED } from '../src/world/field.ts'

const output = 'tests/output/'
mkdirSync(output, { recursive: true })
const site = locate(generate(DEFAULT_SEED)).find((s) => s.id === 'array')
const oldFloor = { ...part('floor', site.x, site.y + 1, site.z), id: 'legacy-deck' }
const browser = await chromium.launch({ channel: 'chrome', headless: true })
try {
  const page = await browser.newPage({ viewport: { width: 1280, height: 720 } })
  const errors = []
  page.on('pageerror', (e) => errors.push(e.message))
  page.on('console', (m) => {
    if (m.type() === 'error' || /GPUValidationError|compilation failed|GL_INVALID/.test(m.text()))
      errors.push(m.location().url + ' ' + m.text().slice(0, 300))
  })
  const base = 'http://127.0.0.1:5173/'
  // Seed this temporary origin before the game opens either database.
  const bootstrap = base + 'test-profile.html'
  await page.route(bootstrap, (route) =>
    route.fulfill({
      contentType: 'text/html',
      body: '<!doctype html><link rel="icon" href="data:,"><title>Test profile</title>',
    }),
  )
  await page.goto(bootstrap)
  await page.unroute(bootstrap)
  await page.evaluate(
    (p) =>
      new Promise((resolve, reject) => {
        const req = indexedDB.open('FrontierSkies', 1)
        req.onupgradeneeded = () => req.result.createObjectStore('outposts')
        req.onsuccess = () => {
          const db = req.result
          const tx = db.transaction('outposts', 'readwrite')
          tx.objectStore('outposts').put([p], 'kestrel:v1:71403')
          tx.oncomplete = () => {
            db.close()
            resolve()
          }
          tx.onabort = () => reject(tx.error)
        }
        req.onerror = () => reject(req.error)
      }),
    oldFloor,
  )
  // Observe spatial source coordinates without replacing the Web Audio graph.
  await page.addInitScript(() => {
    const make = AudioContext.prototype.createPanner
    window.sources = []
    AudioContext.prototype.createPanner = function () {
      const source = make.call(this)
      window.sources.push(source)
      return source
    }
  })
  await page.goto(base + '?world=kestrel&hour=16.7&day=6')
  await page.waitForSelector('body.ready', { state: 'attached', timeout: 45000 })
  await page.click('#play')
  await page.waitForSelector('body.locked', { state: 'attached' })
  await page.keyboard.press('f')
  await page.keyboard.down('Space')
  await page.waitForTimeout(1450)
  await page.keyboard.up('Space')
  await page.waitForTimeout(900)
  const diag = await page.locator('#diagnostics').textContent()
  console.log(diag)
  assert.match(diag, /Structures   1/)
  assert.match(diag, /Landmarks   0 \/ 5/)
  await page.keyboard.press('p')
  await page.evaluate(() => {
    const deltas = []
    let last
    function observe(t) {
      if (last) deltas.push(t - last)
      last = t
      requestAnimationFrame(observe)
    }
    requestAnimationFrame(observe)
    window.intervals = deltas
  })
  const log = []
  for (const [name, hour] of [
    ['evening', '17:35'],
    ['dusk', '18:00'],
    ['midnight', '00:00'],
    ['first-light', '05:56'],
    ['valley-mist', '06:23'],
  ]) {
    await page.waitForFunction((h) => document.querySelector('time').textContent === h, hour, {
      timeout: 113000,
    })
    const sky = await page.locator('#sky-name').textContent()
    console.log(name, hour, sky)
    log.push({ name, hour, sky })
    await page.screenshot({ path: output + 'cycle-' + name + '.jpg', quality: 95 })
  }
  assert.match(log[0].sky, /Clear/)
  assert.match(log.at(-1).sky, /Mist/)
  const performance = await page.evaluate(() => {
    const times = window.intervals.slice().sort((a, b) => a - b)
    const seconds = times.reduce((a, b) => a + b, 0) / 1000
    return {
      seconds,
      frames: times.length,
      fps: +(times.length / seconds).toFixed(2),
      p95: +times[Math.floor(times.length * 0.95)].toFixed(1),
      worst: +times.at(-1).toFixed(1),
      above33: times.filter((t) => t > 33).length,
    }
  })
  console.log(performance)
  writeFileSync(output + 'day-performance.json', JSON.stringify({ diag, log, performance }, null, 2))
  // Approach the south shore and turn either side of the ruin. The active
  // source should cross the listener as the camera pans across the arches.
  const look = (x, y = 0) =>
    page.evaluate(
      ([movementX, movementY]) => {
        document.dispatchEvent(new MouseEvent('mousemove', { movementX, movementY, bubbles: true }))
      },
      [x, y],
    )
  await look(213, -65)
  await page.keyboard.down('w')
  await page.keyboard.down('q')
  await page.waitForTimeout(2280)
  await page.keyboard.up('q')
  await page.waitForTimeout(475)
  await page.keyboard.up('w')
  await look(0, 189)
  await page.waitForTimeout(720)
  await page.screenshot({ path: output + 'cycle-ruin.jpg', quality: 95 })
  const side = async (dx) => {
    await look(dx)
    await page.waitForTimeout(570)
    return page.evaluate(() => window.sources[0].positionX.value)
  }
  const left = await side(-475),
    right = await side(950)
  console.log('Ruin panner X', left, right)
  assert.ok(left > 10 && right < -10)
  assert.deepEqual(errors, [])
} finally {
  await browser.close()
}
