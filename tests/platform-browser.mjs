import { mkdirSync } from 'node:fs'
import { createServer } from 'vite'
import { chromium } from 'playwright'
import { part } from '../src/build/parts.ts'
import assert from 'node:assert/strict'
mkdirSync('tests/output', { recursive: true })
// Recreate a broad tiled deck, a banked approach and a side exit in an isolated browser.
const site = { x: 771, y: 51, z: -162 },
  parts = []
for (let i = -5; i < 6; i++)
  for (let j = -2; j < 3; j++) {
    const p = part(i <= -3 ? 'roof' : i >= 3 ? 'platform' : 'floor', site.x + i * 4, site.y, site.z + j * 4)
    parts.push({ ...p, id: 'floor' + i + ',' + j })
  }
parts.push({ ...part('pad', site.x + 28, site.y, site.z), id: 'helipad' })
// Only the local test server instruments the scene for exact poses and view matrices.
const vite = await createServer({
  cacheDir: 'tests/output/vite-platform',
  server: { port: 4325, host: '127.0.0.1', hmr: false },
  plugins: [
    {
      name: 'instrument',
      enforce: 'pre',
      transform(src, id) {
        if (id.endsWith('/src/main.ts'))
          return src.replace(
            'engine.runRenderLoop(frame)',
            'window.sim={camera,player,aircraft};engine.runRenderLoop(frame)',
          )
      },
    },
  ],
})
await vite.listen()
const base = vite.resolvedUrls.local[0]
const browser = await chromium.launch({ channel: 'chrome', headless: true })
async function run(gl) {
  const name = gl ? 'gl-platform' : 'platform'
  const page = await browser.newPage({ viewport: { width: 1600, height: 900 } })
  let errors = []
  page.on('pageerror', (e) => errors.push(e.message))
  page.on('console', (m) => {
    if (m.type() === 'error' || /GPUValidationError|compilation failed|GL_INVALID/.test(m.text()))
      errors.push(m.text().slice(0, 350))
  })
  await page.route(base + 'setup.html', (route) =>
    route.fulfill({ contentType: 'text/html', body: '<link rel="icon" href="data:,">' }),
  )
  await page.goto(base + 'setup.html')
  await page.evaluate(
    (parts) =>
      new Promise((resolve) => {
        const req = indexedDB.open('FrontierSkies', 1)
        req.onupgradeneeded = () => req.result.createObjectStore('outposts')
        req.onsuccess = () => {
          const tx = req.result.transaction('outposts', 'readwrite')
          tx.objectStore('outposts').put(parts, 'kestrel:v1:71403')
          tx.oncomplete = () => {
            req.result.close()
            resolve()
          }
        }
      }),
    parts,
  )
  await page.unroute(base + 'setup.html')
  await page.goto(base + '?world=kestrel&hour=8.4&day=0&weather=Clear' + (gl ? '&renderer=webgl' : ''))
  const wait = (ms) => page.waitForTimeout(ms),
    key = page.keyboard
  const shot = async (s) => {
    await wait(180)
    await page.screenshot({ path: 'tests/output/' + name + '-' + s + '.jpg', quality: 96 })
  }
  await page.waitForSelector('body.ready', { state: 'attached', timeout: 30000 })
  await page.click('#play')
  await page.waitForSelector('body.locked', { state: 'attached' })
  await key.press('f')
  await key.press('p')
  // A 4 mm change in range displaces a tile by a fraction of a pixel.
  // Count large brightness changes in its interior, away from silhouettes.
  const pairs = new Map()
  for (const [i, d] of [40, 100, 200, 40.004, 14, 100.004, 200.004].entries()) {
    await page.evaluate(
      ({ d, site }) => {
        const { player: p } = window.sim
        Object.assign(p, {
          x: site.x,
          y: site.y + d * 0.8,
          z: site.z - d * 0.6,
          pitch: Math.atan2(0.8, 0.6),
          yaw: 0,
        })
      },
      { d, site },
    )
    await wait(300)
    if (i < 3 || i === 4) await shot('deck' + i)
    if (i === 4) continue
    const dist = Math.floor(d)
    const w = Math.floor(7000 / dist),
      h = Math.floor(4900 / dist)
    const data = await page.screenshot({
      type: 'png',
      clip: { x: 800 - w, y: 450 - h, width: w * 2, height: h * 2 },
    })
    const pixels = await page.evaluate(async (encoded) => {
      const bytes = Uint8Array.from(atob(encoded), (s) => s.charCodeAt(0))
      const img = await createImageBitmap(new Blob([bytes], { type: 'image/png' }))
      const ctx = new OffscreenCanvas(img.width, img.height).getContext('2d')
      ctx.drawImage(img, 0, 0)
      return Array.from(ctx.getImageData(0, 0, img.width, img.height).data.filter((_, i) => i % 4 === 1))
    }, data.toString('base64'))
    const prior = pairs.get(dist)
    if (prior) {
      const flashes = pixels.filter((a, i) => Math.abs(a - prior[i]) > 24).length
      console.log(name, dist + ' m', flashes, 'of', pixels.length, 'pixels changed >24 levels')
      assert.ok(flashes <= Math.max(4, pixels.length * 0.002), 'visible shimmer across deck')
    } else pairs.set(dist, pixels)
  }
  await key.press('p')
  await key.press('r')
  await key.press('m')
  await key.press('e')
  await page.evaluate((site) => {
    const { aircraft: a } = window.sim
    Object.assign(a, {
      ...site,
      y: site.y + 5,
      grounded: false,
      yaw: 0,
      aimYaw: 0,
      holdY: site.y + 5,
      roll: 0.12,
      lookY: 0.57,
    })
    a.terrain()
  }, site)
  await wait(290)
  await key.press('g')
  await page.waitForFunction(() => window.sim.aircraft.grounded, null, { timeout: 10000 })
  assert.equal(await page.evaluate(() => window.sim.aircraft.site), 'Deck clear')
  assert.match(await page.evaluate(() => window.sim.aircraft.notice), /On deck/)
  await wait(400)
  await shot('park')
  await key.press('e')
  await wait(420)
  await shot('exit')
  const inspection = () =>
    page.evaluate(() => {
      const { camera: c, player: p, aircraft: a } = window.sim
      return {
        pitch: p.pitch,
        yaw: p.yaw,
        y: p.y,
        x: p.x,
        z: p.z,
        seat: a.occupied,
        roll: (Math.asin(c.getViewMatrix().m[4]) * 180) / Math.PI,
        up: c.upVector.asArray(),
      }
    })
  const info = await inspection()
  console.log(name, info)
  await page.evaluate(() =>
    document.dispatchEvent(new MouseEvent('mousemove', { movementX: 730, movementY: -154, bubbles: true })),
  )
  await wait(300)
  const turned = await inspection()
  console.log('turned', turned.roll, errors)
  await shot('turn')
  assert.equal(info.seat, false)
  assert.ok(Math.abs(info.y - 52.73) < 0.01)
  assert.ok(Math.abs(info.roll) < 0.01 && Math.abs(turned.roll) < 0.01)
  await key.press('e')
  await key.press('v')
  await wait(200)
  assert.ok(await page.evaluate(() => window.sim.aircraft.cockpit && window.sim.aircraft.occupied))
  await key.press('h')
  await page.click('#tune-motion')
  await page.locator('#motion-slowSpeed').press('Home')
  await page.locator('#motion-look').press('Home')
  await page.locator('#motion-flightLook').press('End')
  await page.locator('#motion-fov').press('End')
  await page.check('#reduce-motion')
  assert.ok(await page.isDisabled('#motion-bob'))
  await shot('motion')
  await page.click('#motion-resume')
  await page.waitForSelector('body.locked', { state: 'attached' })
  const fov = async (expected) => {
    await page.waitForFunction((expected) => Math.abs(window.sim.camera.fov - expected) < 0.001, expected, {
      timeout: 3000,
    })
  }
  const offset = (14 * Math.PI) / 180
  await fov(1.065 + offset)
  await page.evaluate(() =>
    document.dispatchEvent(new MouseEvent('mousemove', { movementX: 100, bubbles: true })),
  )
  assert.ok(await page.evaluate(() => Math.abs(window.sim.aircraft.lookX - 0.42) < 0.001))
  await key.down('b')
  await fov(1.2)
  await key.up('b')
  await fov(1.065 + offset)
  await key.press('v')
  await fov(0.957 + offset)
  await key.press('e')
  await fov(0.989 + offset)
  await wait(200)
  assert.ok(Math.abs((await inspection()).roll) < 0.01)
  await key.press('f')
  await key.press('Backquote')
  await key.down('Space')
  await page.waitForFunction(() => window.sim.player.vy > 0.245, null, { timeout: 3000 })
  await key.up('Space')
  await page.waitForFunction(() => window.sim.player.vy === 0)
  assert.ok(await page.evaluate(() => window.sim.player.slow && !window.sim.player.noClip))
  const before = await inspection()
  await page.evaluate(() =>
    document.dispatchEvent(new MouseEvent('mousemove', { movementX: 200, bubbles: true })),
  )
  assert.ok(Math.abs((await inspection()).yaw - before.yaw - 0.105) < 0.001)
  await shot('slow')
  await key.press('Backquote')
  assert.ok(await page.evaluate(() => !window.sim.player.slow))
  await page.reload()
  await page.waitForSelector('body.ready', { state: 'attached', timeout: 45000 })
  assert.deepEqual(await page.evaluate(() => window.sim.player.motion), {
    look: 25,
    flightLook: 200,
    slowSpeed: 0.25,
    fov: 14,
    reduced: true,
    bob: 75,
  })
  await page.click('#play')
  await key.press('h')
  await page.click('#tune-motion')
  await page.click('#motion-defaults')
  assert.equal(await page.inputValue('#motion-slowSpeed'), '1.5')
  assert.ok(!(await page.isDisabled('#motion-bob')))
  console.log(name, 'survey, cockpit, slow camera, motion settings and reload passed')
  assert.deepEqual(errors, [])
  await page.close()
}
try {
  if (process.argv[2] !== 'gl') await run(false)
  if (process.argv[2] !== 'gpu') await run(true)
} finally {
  await browser.close()
  await vite.close()
}
