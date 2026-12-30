import assert from 'node:assert/strict'
import { createServer } from 'vite'
import { chromium } from 'playwright'
import { mkdirSync } from 'node:fs'
mkdirSync('tests/output', { recursive: true })
const vite = await createServer({
  cacheDir: 'tests/output/vite-architecture',
  server: { host: '127.0.0.1', port: 4347, hmr: false },
  plugins: [
    {
      name: 'architecture-check',
      enforce: 'pre',
      transform(source, id) {
        if (id.endsWith('/src/main.ts'))
          return source.replace(
            'engine.runRenderLoop(frame)',
            'window.sim={player,scene,engine,climate,build};engine.runRenderLoop(frame)',
          )
        if (id.endsWith('/src/build/builder.ts'))
          return source.replace('const canvas =', 'window.project=project;const canvas =')
      },
    },
  ],
})
await vite.listen()
const browser = await chromium.launch({ channel: 'chrome', headless: true })
console.log('Chrome', browser.version())
async function run(gl) {
  const page = await browser.newPage({ viewport: { width: 1600, height: 900 } })
  const prefix = 'tests/output/architecture-' + (gl ? 'gl' : 'gpu') + '-'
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
    await wait(300)
  }
  const parts = () => page.evaluate(() => window.project.parts)
  const save = () =>
    page.waitForFunction(() => document.querySelector('#save').textContent.includes('·  Saved'))
  const fit = () => page.locator('#fit').textContent()

  const url =
    vite.resolvedUrls.local[0] + '?world=kestrel&seed=71403&hour=9.3&day=0&weather=Clear' + (gl ? '&renderer=webgl' : '')
  async function enter() {
    await page.goto(url)
    await page.waitForSelector('body.ready', { state: 'attached', timeout: 60000 })
    await page.click('#play')
    await lock()
    assert.equal(await page.evaluate(() => window.sim.engine.isWebGPU), !gl)
  }
  try {
    // Legacy save with a furnished workspace before the new optional fields.
    const prepare = vite.resolvedUrls.local[0] + 'prepare.html'
    await page.route(prepare, (route) =>
      route.fulfill({ contentType: 'text/html', body: '<!doctype html><link rel="icon" href="data:,">' }),
    )
    await page.goto(prepare)
    await page.evaluate(
      () =>
        new Promise((resolve, reject) => {
          const req = indexedDB.open('FrontierSkies', 1)
          req.onupgradeneeded = () => req.result.createObjectStore('outposts')
          req.onsuccess = () => {
            const tx = req.result.transaction('outposts', 'readwrite')
            const legacy = { rot: 1, finish: 3, rise: 3.2, active: false, x: -640, y: 65, z: -818 }
            tx.objectStore('outposts').put(
              [
                { ...legacy, kind: 'foundation', id: 'old-floor' },
                { ...legacy, kind: 'bench', id: 'old-desk' },
              ],
              'kestrel:v1:71403',
            )
            tx.oncomplete = () => {
              req.result.close()
              resolve(true)
            }
            tx.onabort = reject
          }
        }),
    )
    await enter()
    const old = await parts()
    assert.equal(old.length, 2)
    await key('f')
    await pose(180, 17, 791, 0, Math.PI / 2)
    await key('b')
    await key('Tab')
    await photos('kit')
    const count = await page.locator('[data-piece]').count()
    console.log('tools', count)
    assert.ok(count >= 54)
    await page.locator('#piece-search').fill('curved facade')
    await key('Enter')
    await lock()
    assert.equal(await page.locator('#partname').getAttribute('data-tool'), 'curve')
    await key('Tab')
    await page.locator('#groups button', { hasText: 'Envelope' }).click()
    await page.locator('[data-material="cedar"]').click()
    await page.locator('[data-face="inner"]').click()
    await page.locator('[data-material="walnut"]').click()
    await photos('wood')
    await page.locator('#restore-spec').click()
    await page.locator('#finishes button[title=Ochre]').click()
    await page.locator('#piece-search').click()
    await page.keyboard.type('lake house')
    assert.equal(await page.locator('[data-piece]:visible').count(), 1)
    await page.locator('[data-piece="lodge"]').click()
    await lock()
    await key('Equal')
    await key('Equal')
    await key('Equal')
    await wait(360)
    console.log('lodge preview', await fit())
    await photos('preview')
    assert.match(await fit(), /Ready/)
    await key('Enter')
    await wait(340)
    await save()
    const estate = await parts(),
      door = estate.find((p) => p.kind === 'slider')
    assert.ok(door)
    console.log('lodge parts', estate.length - 2, door)
    assert.deepEqual(estate.slice(0, 2), old)
    await key('Control+z')
    assert.deepEqual(await parts(), old)
    await key('Control+y')
    assert.deepEqual(await parts(), estate)
    await key('b')
    const { x, y, z } = door
    await pose(x + 10, y + 5, z - 13, -0.57, 0.214)
    await photos('exterior')
    console.log(
      await page.evaluate(async () => {
        const samples = []
        const tick = () => new Promise(requestAnimationFrame)
        let t = await tick()
        for (let i = 0; i < 120; i++) {
          const next = await tick()
          samples.push(next - t)
          t = next
        }
        const avg = samples.reduce((sum, t) => sum + t, 0) / samples.length
        samples.sort((a, b) => a - b)
        const { engine } = window.sim
        return {
          backend: engine.isWebGPU ? 'WebGPU' : engine.getGlInfo().renderer,
          width: engine.getRenderWidth(),
          height: engine.getRenderHeight(),
          fps: 1000 / avg,
          mean: avg,
          p95: samples[113],
          worst: samples.at(-1),
        }
      }),
    )
    await pose(x - 8, y + 2.2, z - 11, 0.51, 0.047)
    await photos('approach')
    await pose(x, y + 1.74, z - 2.2, 0, 0.06)
    await key('f')
    await wait(330)
    await key('e')
    await wait(400)
    assert.ok((await parts()).find((p) => p.kind === 'slider').active)
    await page.keyboard.down('w')
    await page.waitForFunction((z) => window.sim.player.z > z + 1.6, z)
    await page.keyboard.up('w')
    await wait(300)
    assert.ok(Math.abs((await page.evaluate(() => window.sim.player.y)) - y - 1.73) < 0.02)
    await photos('inside')
    await pose(x - 3.3, y + 1.73, z + 5.7, 2.72, 0.044)
    await photos('view')
    await key('f')
    await pose(x + 9.5, y + 4, z - 14, -0.53, 0.15)
    await page.evaluate(() => {
      window.sim.climate.hour = 18.45
    })
    await photos('evening')
    await page.evaluate(() => {
      window.sim.climate.hour = 9.3
    })
    await pose(x + 4, y + 1.67, z + 11.2, Math.PI, 0.02)
    await page.setViewportSize({ width: 1280, height: 720 })
    await key('b')
    await key('Tab')
    await page.locator('#restore-spec').click()
    await page.locator('[data-material="stone"]').click()
    await page.locator('[data-face="inner"]').click()
    await page.locator('[data-material="tile"]').click()
    await page.locator('#glazing button', { hasText: 'Smoked' }).click()
    await page.locator('#finishes button[title=Juniper]').click()
    await page.locator('#tints button[title=Chalk]').click()
    await page.locator('#piece-search').fill('shutter')
    await photos('small')
    await page.locator('[data-piece="shutters"]').click()
    await lock()
    await key('x')
    await wait(300)
    const changed = (await parts()).find((p) => p.kind === 'shutters')
    assert.ok(changed)
    assert.deepEqual(
      [changed.outer, changed.inner, changed.finish, changed.tint, changed.smoked],
      ['stone', 'tile', 3, 1, true],
    )
    assert.equal(estate.find((p) => p.id === changed.id).kind, 'wall')
    await key('Control+z')
    assert.equal((await parts()).find((p) => p.id === changed.id).kind, 'wall')
    await key('Control+y')
    assert.deepEqual(
      (await parts()).find((p) => p.id === changed.id),
      changed,
    )
    await save()
    await key('b')
    await page.setViewportSize({ width: 1600, height: 900 })
    await enter()
    const loaded = await parts()
    assert.equal(loaded.length, estate.length)
    assert.ok(loaded.find((p) => p.kind === 'slider').active)
    assert.deepEqual(loaded.slice(0, 2), old)
    assert.deepEqual(
      loaded.find((p) => p.id === changed.id),
      changed,
    )
    console.log('legacy and edited save restored')
    await key('f')
    await pose(x + 4, y + 1.73, z + 5.6, 0, 0.16)
    await key('f')
    await wait(300)
    await key('e')
    await wait(750)
    assert.ok((await parts()).find((p) => p.id === changed.id).active)
    await photos('ceramic')
    await key('f')
    await pose(x + 4, y + 1.86, z + 11.6, Math.PI, 0.1)
    await photos('stone')
    // Convert the east skylight to a walkable roof hatch using Join.
    await pose(x + 4, y + 10, z + 6, 0, Math.PI / 2)
    await key('b')
    await key('Delete')
    await wait(200)
    assert.ok(!(await parts()).some((p) => p.kind === 'skylight' && p.x === x + 4))
    await pose(x + 4, y + 10, z + 8, 0, Math.PI / 2)
    for (const kind of ['hatch', 'ladder']) {
      await key('Tab')
      await page.locator('[data-piece="' + kind + '"]').click()
      await lock()
      await wait(400)
      await key('Enter')
      await wait(230)
      assert.ok(
        (await parts()).some((p) => p.kind === kind),
        kind + ' ' + (await fit()),
      )
      await pose(x + 4, y + 10, z + 6, 0, Math.PI / 2)
    }
    await key('b')
    await pose(x + 4, y + 1.73, z + 5.7, 0, -1.37)
    await key('f')
    await wait(400)
    await key('e')
    await wait(520)
    assert.ok((await parts()).find((p) => p.kind === 'hatch').active)
    await page.keyboard.down('w')
    await page.waitForFunction((top) => window.sim.player.y > top - 0.01, y + 3.2 + 1.73, { timeout: 12000 })
    await page.keyboard.up('w')
    await wait(320)
    const roof = await page.evaluate(() => window.sim.player.y)
    assert.ok(Math.abs(roof - y - 3.2 - 1.73) < 0.02)
    console.log('climbed to roof', roof)
    await pose(x + 4, roof, z + 7.16, Math.PI, 1.03)
    await photos('hatch')
    await key('e')
    await wait(480)
    assert.equal((await parts()).find((p) => p.kind === 'hatch').active, false)
    assert.deepEqual(errors, [])
  } catch (e) {
    console.log(await fit().catch(() => null), errors.slice(0, 3))
    await photos('failure').catch(() => {})
    throw e
  } finally {
    await page.close()
  }
}
try {
  if (!process.argv.includes('gl')) await run(false)
  if (!process.argv.includes('gpu')) await run(true)
} finally {
  await browser.close()
  await vite.close()
}
