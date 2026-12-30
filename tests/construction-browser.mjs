import { chromium } from 'playwright'
import { preview } from 'vite'
import { mkdirSync, writeFileSync } from 'node:fs'
import assert from 'node:assert/strict'
mkdirSync('tests/output', { recursive: true })
const server = process.env.BASE_URL ? null : await preview({ preview: { host: '127.0.0.1', port: 4290 } })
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
  const until = (s, ms = 7000) =>
    page.waitForFunction((text) => document.querySelector('#state').textContent.includes(text), s, {
      timeout: ms,
    })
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
  async function records() {
    await wait(260)
    return page.evaluate(
      () =>
        new Promise((resolve, reject) => {
          const r = indexedDB.open('FrontierSkies')
          r.onerror = () => reject(r.error)
          r.onsuccess = () => {
            const query = r.result.transaction('outposts').objectStore('outposts').get('kestrel:v1:71403')
            query.onsuccess = () => {
              resolve(query.result ?? [])
              r.result.close()
            }
            query.onerror = () => reject(query.error)
          }
        }),
    )
  }
  async function position() {
    await wait(800)
    return (await read('#diagnostics')).split('XYZ')[1].split('Tiles')[0].trim().split(/\s+/).map(Number)
  }
  // Fly the survey camera with normal controls. Use the diagnostic coordinates
  // for corrections so a missed frame doesn't put the site on another grid cell.
  async function travel(x, y, z) {
    for (let i = 0; i < 6; i++) {
      const [a, b, c] = await position()
      if (Math.hypot(x - a, y - b, z - c) < 0.69) return
      for (const [diff, k, n] of [
        [x - a, 'd', 'a'],
        [y - b, 'Space', 'q'],
        [z - c, 'w', 's'],
      ])
        if (Math.abs(diff) > 0.34) await hold(diff > 0 ? k : n, (Math.abs(diff) * 1000) / 42)
    }
    console.log('Survey position', await position())
  }
  async function select(k, shot = false) {
    await key.press('Tab')
    if (shot) await snap('kit')
    await page.locator('[data-piece="' + k + '"]').click()
    await lock()
  }
  async function height(steps) {
    for (let i = 0; i < steps; i++) await key.press('=')
  }
  try {
    await page.goto(base + '?world=kestrel&hour=15.75' + (gl ? '&renderer=webgl' : ''))
    await page.waitForSelector('body.ready', { state: 'attached', timeout: 26000 })
    await page.click('#play')
    await lock()
    await key.press('b')
    await page.locator('#toolbelt').waitFor({ state: 'visible', timeout: 2500 })
    await page.locator('#save').waitFor({ state: 'visible', timeout: 2500 })
    await snap('blocked')
    assert.match(await read('#fit'), /Aircraft clearance/)
    console.log('Initial', await read('#fit'), await read('#diagnostics'), errors.slice(0, 3))
    await key.press('Enter')
    assert.equal((await records()).length, 0)
    // Build on foot before using the survey camera. A right-click removal later
    // exercises the mouse path independently of keyboard history.
    await look(-603, 0)
    await key.press('1')
    await wait(170)
    assert.match(await read('#fit'), /Ready/)
    await snap('foundation')
    await key.press('Enter')
    assert.equal((await records())[0]?.kind, 'foundation')
    await key.press('Control+z')
    assert.equal((await records()).length, 0)
    await look(603, 0)
    await select('pad', true)
    await key.press('f')
    await look(-148, -65)
    await travel(-225, 84, -592)
    await look(0, 760)
    await key.press('r')
    await key.press('c')
    // At this seed the uphill end of the cabin sits nearly four metres
    // above the pad site. Keep the full walkway above the slope.
    await height(20)
    await snap('pad-ghost')
    console.log('Pad', await read('#fit'), await read('#diagnostics'))
    await page.mouse.down()
    await page.mouse.up()
    let parts = await records()
    console.log('placed', parts)
    assert.equal(parts[0]?.kind, 'pad')
    assert.equal(parts[0].rot, 1)
    assert.equal(parts[0].finish, 1)
    const pad = parts[0]
    await key.press('Control+z')
    assert.equal((await records()).length, 0)
    await key.press('Control+y')
    assert.equal((await records()).length, 1)
    await look(0, -733)
    await travel(pad.x, pad.y + 8, pad.z - 21)
    // Aim at the south socket, even if the last camera step overshot.
    const [cx, cy, cz] = await position()
    const dzPad = pad.z - 4.8 - cz
    const padYaw = Math.round(Math.atan2(pad.x - cx, dzPad) / 0.0021)
    const padPitch = Math.round(Math.atan2(cy - pad.y, Math.hypot(pad.x - cx, dzPad)) / 0.0021)
    await select('cabin')
    for (let i = 0; i < 3; i++) await key.press('c')
    await look(padYaw, padPitch)
    await wait(270)
    assert.match(await read('#fit'), /Pad walkway/)
    await snap('site-ghost')
    await measure('walkway preview')
    console.log('Cabin', await read('#fit'), await read('#diagnostics'))
    await key.press('Enter')
    await key.press('b')
    parts = await records()
    const door = parts.find((p) => p.kind === 'door' && p.rot === 0)
    console.log('Door', door, parts.length)
    assert.ok(door)
    await look(-padYaw, -padPitch)
    await travel(door.x, door.y + 3.7, door.z - 10)
    await look(0, 77)
    await snap('site')
    await key.press('b')
    await key.press('1')
    await key.press('g')
    await key.press('g')
    await key.press('r')
    await wait(160)
    assert.match(await read('#measure'), /Free.*90/)
    await key.press('g')
    await key.press('b')
    await key.press('f')
    // A 100 ms free-camera step spans 4.2 m. Fine-align on foot at
    // walking speed so a long frame cannot put us beside the ramp.
    for (let i = 0; i < 3; i++) {
      const [x] = await position()
      const dx = door.x - x
      if (Math.abs(dx) < 0.45) break
      await pilotInput(dx > 0 ? 'KeyD' : 'KeyA', (1000 * Math.abs(dx)) / 4.45)
    }
    await hold('w', 1620)
    await snap('approach-door')
    // Simulated time is capped on long frames. Walk until the diagnostics
    // show contact instead of inferring distance from wall-clock time.
    const walkToDoorZ = async (target) => {
      await key.down('w')
      try {
        await page.waitForFunction(
          (z) => {
            const text = document.querySelector('#diagnostics').textContent
            return Number(text.split('XYZ')[1].split('Tiles')[0].trim().split(/\s+/)[2]) > z
          },
          target,
          { timeout: 15000 },
        )
      } finally {
        await key.up('w')
      }
    }
    await walkToDoorZ(door.z - 0.55)
    const [, , contact] = await position()
    console.log('Door contact', contact, await read('#operate'))
    assert.ok(contact < door.z && contact > door.z - 0.55)
    assert.match(await read('#operate'), /Open door/)
    await snap('access')
    await key.press('e')
    await wait(520)
    assert.ok((await records()).find((p) => p.id === door.id).active)
    await walkToDoorZ(door.z + 2)
    const [px, py, pz] = await position()
    assert.ok(pz > door.z + 2 && Math.abs(py - door.y - 1.73) < 0.1)
    await look(245, -125)
    await snap('inside')
    await key.press('n')
    await wait(2200)
    await snap('inside-night')
    console.log(await read('#diagnostics'))
    // Aim at the nearer light using the player's actual coordinates.
    const lamp = parts.find((p) => p.kind === 'lamp' && p.x === door.x)
    const dx = lamp.x - px,
      dz = lamp.z - pz
    const yaw = Math.round(Math.atan2(dx, dz) / 0.0021)
    const pitch = -Math.round(Math.atan2(lamp.y - 0.085 - py, Math.hypot(dx, dz)) / 0.0021)
    await look(yaw - 245, pitch + 48)
    await wait(275)
    assert.match(await read('#operate'), /Switch off/)
    await key.press('e')
    assert.equal((await records()).find((p) => p.id === lamp.id).active, false)
    await look(-yaw, -pitch)
    // Swap a lake-facing window, remove it and restore both changes.
    await key.press('b')
    await key.press('5')
    await key.press('x')
    assert.equal(
      (await records()).filter((p) => p.kind === 'wall').length,
      parts.filter((p) => p.kind === 'wall').length + 1,
    )
    await page.mouse.down({ button: 'right' })
    await page.mouse.up({ button: 'right' })
    assert.equal((await records()).length, parts.length - 1)
    await key.press('Control+z')
    await key.press('Control+z')
    assert.equal(
      (await records()).filter((p) => p.kind === 'window').length,
      parts.filter((p) => p.kind === 'window').length,
    )
    await key.press('b')
    await page.reload()
    await page.waitForSelector('body.ready', { state: 'attached', timeout: 25000 })
    await page.click('#play')
    await lock()
    await wait(680)
    assert.match(await read('#diagnostics'), new RegExp('Structures +' + parts.length))
    assert.equal((await records()).find((p) => p.id === lamp.id).active, false)
    assert.ok((await records()).find((p) => p.id === door.id).active)
    await key.press('m')
    await key.press('e')
    // Match the game's 100 ms catch-up limit when the GPU stalls.
    // A timed wall-clock key hold can leave the craft short of the pad.
    async function pilotInput(code, duration) {
      await page.evaluate(
        ({ code, duration }) =>
          new Promise((resolve) => {
            const send = (type) => document.dispatchEvent(new KeyboardEvent(type, { code, bubbles: true }))
            requestAnimationFrame(() => {
              if (code) send('keydown')
              let last = performance.now(),
                elapsed = 0
              function next() {
                const now = performance.now()
                elapsed += Math.min(100, now - last)
                last = now
                if (elapsed < duration - 6) return requestAnimationFrame(next)
                if (code) send('keyup')
                resolve()
              }
              requestAnimationFrame(next)
            })
          }),
        { code, duration },
      )
    }
    await pilotInput('Space', 1490)
    await until('Hover')
    await look(-398, 0)
    await pilotInput('', 860)
    await pilotInput('KeyW', 1100)
    await until('Hover')
    await wait(600)
    console.log('Approach', await position(), await read('#surface'))
    await key.down('b')
    await snap('pad-view')
    await key.up('b')
    await key.press('g')
    await until('Grounded', 30000)
    const landing = await position()
    console.log('Landing', landing, pad.y)
    assert.ok(Math.abs(landing[1] - pad.y - 1.46) < 0.12)
    await snap('pad-touchdown')
    await key.press('e')
    await page.waitForSelector('body.boarding', { state: 'attached', timeout: 2500 })
    const exit = await position()
    console.log('Exit', exit)
    assert.ok(Math.abs(exit[1] - pad.y - 1.73) < 0.1)
    await snap('pad-walk')
    await key.press('e')
    await until('Grounded')
    await key.press('e')
    await key.press('f')
    await key.press('p')
    const yaw0 = Math.atan2(landing[0] - exit[0], landing[2] - exit[2])
    await look(Math.round(-yaw0 / 0.0021), -29)
    await travel(-243, 77.5, -611)
    await look(242, 81)
    await wait(500)
    await snap('outpost')
    await measure('landed outpost')
    await key.press('n')
    await wait(2250)
    await snap('outpost-night')
    console.log('Outpost', await read('#diagnostics'))
    await key.press('n')
    await look(-242, -81)
    await travel(-244, 84, -610)
    await key.press('b')
    await key.press('1')
    await height(10)
    await look(0, 760)
    await wait(300)
    await key.press('Enter')
    await wait(180)
    const slab = (await records()).at(-1)
    console.log('New base', slab, await read('#fit'))
    assert.equal(slab.kind, 'foundation')
    const eye = await position()
    let heading = 0,
      tilt = 1.54
    async function point(x, y, z) {
      const dx = slab.x + x - eye[0],
        dz = slab.z + z - eye[2],
        dy = eye[1] - slab.y - y
      const angle = Math.atan2(dx, dz),
        pitch = Math.atan2(dy, Math.hypot(dx, dz))
      const mx = Math.round((angle - heading) / 0.0021),
        my = Math.round((pitch - tilt) / 0.0021)
      await look(mx, my)
      heading += mx * 0.0021
      tilt += my * 0.0021
      // Read the preview after the aim update reaches the render loop.
      await page.evaluate(
        () => new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve))),
      )
    }
    async function place(kind, x, y, z, turn = false) {
      await select(kind)
      if (turn) await key.press('r')
      await point(x, y, z)
      const fit = await read('#fit')
      assert.match(fit, /Ready/, kind + ' ' + fit + ' ' + (await read('#measure')))
      await key.press('Enter')
      const last = (await records()).at(-1)
      assert.equal(last.kind, kind)
      return last
    }
    await place('stairs', 0, 0, 1.52)
    await place('window', 1.52, 0, 0)
    await place('wall', -1.52, 0, 0)
    await place('frame', 0, 0, -1.52)
    await place('ramp', 0, 0, -1.52)
    const second = await place('floor', 0, 2, 4.4)
    assert.ok(Math.abs(second.y - slab.y - 3.2) < 0.01)
    await place('rail', 0, 3.2, 9.4)
    await place('column', 1.2, 3.2, 9.1)
    await place('column', -1.2, 3.2, 9.1)
    await place('column', 1.55, 3.2, 6.4)
    await place('column', -1.55, 3.2, 6.4)
    await place('column', 1.2, 3.2, 9.1, true)
    await place('column', -1.2, 3.2, 9.1, true)
    await place('slope', 0, 3.2, 7.6)
    await place('roof', 0, 0, 1.2)
    await key.press('b')
    await look(-Math.round(heading / 0.0021), -Math.round(tilt / 0.0021))
    await travel(slab.x + 13, slab.y + 5, slab.z - 3)
    await look(-522, 74)
    await key.press('p')
    await snap('custom')
    await key.press('p')
    await key.press('b')
    await key.press('Tab')
    await snap('custom-kit')
    await key.press('Tab')
    await key.press('b')
    console.log('Built two levels with individual pieces', await read('#diagnostics'))
    await page.goto(base + '?world=kestrel&seed=1618' + (gl ? '&renderer=webgl' : ''))
    await page.waitForSelector('body.ready', { state: 'attached', timeout: 25000 })
    await wait(780)
    assert.match(await read('#diagnostics'), /Structures +0/)
    assert.ok((await records()).length >= 38)
    if (!gl) {
      // A browser with storage disabled must still provide a playable session.
      await page.addInitScript(() => Object.defineProperty(window, 'indexedDB', { value: undefined }))
      await page.goto(base + '?world=kestrel')
      await page.waitForSelector('body.ready', { state: 'attached', timeout: 25000 })
      await page.click('#play')
      await lock()
      await key.press('b')
      await look(-603, 0)
      await key.press('Enter')
      await wait(420)
      assert.match(await read('#save'), /1 piece.*Session only/)
    }
    assert.equal(errors.length, 0)
  } catch (e) {
    console.log(
      await read('#diagnostics'),
      await read('#flight-note'),
      await read('#fit'),
      errors.slice(0, 4),
    )
    await snap('site-fail')
    throw e
  } finally {
    await page.close()
  }
}
try {
  if (process.argv[2] !== 'gl') await run(false)
  if (process.argv[2] !== 'gpu') await run(true)
} finally {
  writeFileSync('tests/output/construction-performance.json', JSON.stringify(results, null, 2))
  await browser.close()
  server?.httpServer.close()
}
