import assert from 'node:assert/strict'
import { createServer } from 'vite'
import { chromium } from 'playwright'
import { mkdirSync } from 'node:fs'
mkdirSync('tests/output', { recursive: true })
const server = async (port, base) =>
  createServer({
    base,
    cacheDir: 'tests/output/vite-worlds-' + port,
    server: { host: '127.0.0.1', port, hmr: false, watch: null },
    plugins: [
      {
        name: 'save-check',
        enforce: 'pre',
        transform(source, id) {
          if (id.endsWith('/src/main.ts'))
            return source.replace(
              'engine.runRenderLoop(frame)',
              'window.sim={currentWorld,worlds,player,store,patches,aircraft,plants,engine,climate,book,region,settings:controls.settings,camera,scene,build};engine.runRenderLoop(frame)',
            )
          if (id.endsWith('/src/build/builder.ts'))
            return source.replace('const canvas =', 'window.project=project;const canvas =')
        },
      },
    ],
  })
const vite = await server(4478, '/')
const target = await server(4479, '/Frontier_Skies/')
await vite.listen()
await target.listen()
const browser = await chromium.launch({ channel: 'chrome', headless: true })
console.log('Chrome', browser.version())
async function run(gl) {
  const page = await browser.newPage({
    viewport: { width: 1600, height: 900 },
  })
  await page.addInitScript(() => {
    localStorage.setItem('frontier.resolution', 'native')
    Object.defineProperty(navigator, 'clipboard', { value: { writeText: async (v) => (window.link = v) } })
  })
  const prefix = 'tests/output/save-' + (gl ? 'gl' : 'gpu') + '-'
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
  const save = () =>
    page.waitForFunction(() => document.querySelector('#save').textContent.includes('·  Saved'))

  const url = vite.resolvedUrls.local[0] + '?day=0&weather=Clear' + (gl ? '&renderer=webgl' : '')
  const frame = () =>
    page.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))))

  page.setDefaultTimeout(15000)
  const hour = async (h) => {
    await page.evaluate((v) => (window.sim.climate.hour = v), h)
    await wait(850)
  }
  try {
    const ready = async () => {
      await page.waitForSelector('body.ready', { state: 'attached', timeout: 75000 })
      assert.equal(await page.evaluate(() => window.sim.engine.isWebGPU), !gl)
    }
    const click = (id) => page.click('#wm-' + id)
    const open = async (id = '#open-worlds') => {
      await page.click(id)
      await page.waitForSelector('#wm-image:visible')
      await page.waitForSelector('#wm-side:not([inert])', { state: 'attached' })
    }
    const nav = async (selector) => {
      const prior = page.url()
      await Promise.all([page.waitForURL((u) => u.href !== prior), page.click(selector)])
      await ready()
    }
    const state = () =>
      page.evaluate(() => {
        const { region, store, book } = window.sim
        return {
          recipe: region.formation?.recipe,
          parts: window.project.parts,
          ground: [...store.earth.offsets],
          rocks: store.mine.blocks.size,
          paint: store.landscape.pages.get(4)?.[1],
          cargo: [...book.cargo],
          rest: book.restHour,
          pin: book.pin,
        }
      })
    const path = prefix + 'export.frontier.json'
    const inserted = async () => {
      await page.waitForSelector('#wm-open:has-text("Explore")')
      await page.waitForSelector('#wm-side:not([inert])', { state: 'attached' })
    }
    if (process.argv.includes('recovery')) {
      const { recovery } = await import('./recovery.mjs')
      await recovery({ page, url, ready, click, open, photos, pose, key, hour, lock, nav, inserted })
      assert.deepEqual(errors, [])
      console.log('Recovery passed')
      return
    }
    await page.goto(url)
    await ready()
    await photos('start')
    await open()
    await photos('list')
    await click('new')
    await page.fill('#wm-input', 'Pale Horizon')
    await page.fill('#wm-seed', 'Dawn')
    await page.selectOption('#wm-type', 'Fractured')
    await page.locator('#wm-slider-0').press('End')
    await page.locator('#wm-slider-2').press('PageDown')
    await page.locator('#wm-slider-4').press('PageUp')
    const start = Date.now()
    await page.waitForSelector('#wm-submit:enabled')
    console.log('preview ms', Date.now() - start)
    await photos('create')
    await nav('#wm-submit')
    const home = page.url()
    assert.ok(home.includes('slot='))
    const initial = await state()
    assert.deepEqual(initial.recipe.tuning, [100, 50, 40, 50, 60])
    await page.click('#play')
    await lock()
    const { x, y, z } = await page.evaluate(() => window.sim.region.formation.landing[0])
    await key('f')
    const show = async (name, ...args) => {
      await pose(...args)
      await photos(name)
    }
    const pacing = async (name, move = 0) => {
      const m = await page.evaluate(async (move) => {
        const { player: p, engine } = window.sim
        const frame = () => new Promise(requestAnimationFrame)
        await frame()
        let t = performance.now()
        const intervals = []
        for (let i = 0; i < 120; i++) {
          p.x += move
          await frame()
          const next = performance.now()
          intervals.push(next - t)
          t = next
        }
        return {
          fps: +(120000 / intervals.reduce((a, b) => a + b)).toFixed(1),
          p95: +intervals.sort((a, b) => a - b)[113].toFixed(2),
          worst: +intervals[119].toFixed(2),
          width: engine.getRenderWidth(),
          load: document
            .querySelector('#diagnostics')
            .textContent.split('\n')
            .find((s) => s.includes('Draws')),
        }
      }, move)
      console.log(name, m)
    }

    await show('flight', -630, 890, -1860, 0.26, 0.52)
    await pacing('Free camera', 0.3)
    await pose(x, y + 6, z, 0, 1.48)
    await key('b')
    await key('1')
    await wait(450)
    assert.match(await page.locator('#fit').textContent(), /Ready/)
    await key('Enter')
    await page.waitForFunction(() => window.project.parts.length === 1)
    await save()
    await key('b')
    // Exercise the production save paths for every layer.
    await page.evaluate(() => {
      const { region, store, book } = window.sim
      const a = region.formation.landing[1]
      const index = (a.z + 2048) * 4097 + a.x + 2048
      store.earth.load({ indices: new Uint32Array([index]), offsets: new Float32Array([2.75]) })
      store.save()
      const paint = new Uint8Array(6144)
      paint[1] = 189
      store.landscape.pages.set(4, paint)
      store.save('landscape')
      store.mine.stamp({ ...a, y: a.y - 5 }, 3, false)
      store.mine.finish()
      store.save(true)
      book.mark({ x: a.x, z: a.z, label: 'Camp' })
      book.pack('Rations')
      book.rest(7.5)
    })
    await page.waitForFunction(
      () => window.sim.store.status === 'Saved locally' && window.sim.book.storage === 'Saved locally',
    )
    const built = await state()
    assert.ok(
      built.rocks > initial.rocks &&
        built.parts.length === 1 &&
        built.ground.length === 1 &&
        built.cargo.length === 1,
    )
    await key('h')
    await open('#manage-worlds')
    await page.waitForSelector('#wm-meta:has-text("1 outpost")')
    await photos('session')
    await click('clone')
    await page.waitForSelector('#wm-submit:enabled')
    assert.equal(await page.inputValue('#wm-seed'), 'Dawn')
    assert.equal(await page.inputValue('#wm-slider-2'), '40')
    await page.setViewportSize({ width: 1280, height: 720 })
    await photos('compact')
    await page.setViewportSize({ width: 1600, height: 900 })
    await page.click('#wm-create [data-back]')
    await click('copy')
    const shared = await page.evaluate(() => window.link)
    assert.equal(new URL(shared).searchParams.get('tune'), '100,50,40,50,60')
    assert.ok(!shared.includes('slot='))
    const downloading = page.waitForEvent('download')
    await click('export')
    await (await downloading).saveAs(path)
    await click('backup')
    await page.waitForSelector('#wm-open:has-text("Restore")')
    await photos('backups')
    await click('open')
    await inserted()
    await photos('copy')
    await nav('#wm-open')
    assert.deepEqual(await state(), built)
    assert.notEqual(page.url(), home)
    await page.evaluate(() => window.project.edit(window.project.parts, []))
    await page.waitForFunction(() => window.sim.build.saveStatus === 'Saved')
    assert.equal((await state()).parts.length, 0)
    await page.goto(home)
    await ready()
    assert.deepEqual(await state(), built)
    console.log('Restored all layers and verified isolation.')
    await page.goto(url)
    await ready()
    await page.waitForSelector('#continue-world:visible')
    await photos('continue')
    await nav('#continue-world')
    assert.deepEqual(await state(), built)
    // An ordinary terrain link has no save data, even with the same seed.
    const direct = new URL(shared)
    if (gl) direct.searchParams.set('renderer', 'webgl')
    await page.goto(direct.href)
    await ready()
    assert.deepEqual(await state(), initial)
    console.log('Continue and tuned direct terrain passed.')
    const second = target.resolvedUrls.local[0] + (gl ? '?renderer=webgl' : '')
    await page.goto(second)
    await ready()
    await open()
    const upload = (value) => page.setInputFiles('#wm-file', value)
    await upload({ name: 'bad.json', mimeType: 'application/json', buffer: Buffer.from('{"invalid') })
    await page.waitForSelector('#wm-message:has-text("Unreadable")')
    assert.equal(await page.locator('.wm-card').count(), 2)
    await upload(path)
    await page.waitForSelector('#wm-accept:enabled:visible')
    await photos('import')
    // Simulate an IndexedDB quota exception after staging metadata and parts.
    await page.evaluate(() => {
      const add = IDBObjectStore.prototype.add
      IDBObjectStore.prototype.add = function (...a) {
        if (this.name === 'surfaces') {
          IDBObjectStore.prototype.add = add
          throw new DOMException('Quota', 'QuotaExceededError')
        }
        return add.apply(this, a)
      }
    })
    await click('accept')
    await page.waitForSelector('#wm-message:has-text("Storage full")')
    const counts = () =>
      page.evaluate(async () => {
        const db = await new Promise((ok, no) => {
          const req = indexedDB.open('FrontierWorlds')
          req.onsuccess = () => ok(req.result)
          req.onerror = no
        })
        const names = ['worlds', 'outposts', 'journal', 'surfaces']
        const tx = db.transaction(names)
        const counts = await Promise.all(
          names.map(
            (name) =>
              new Promise((ok) => {
                const req = tx.objectStore(name).count()
                req.onsuccess = () => ok(req.result)
              }),
          ),
        )
        db.close()
        return counts
      })
    const before = await counts()
    assert.deepEqual(before.slice(1), [0, 0, 0])
    await click('accept')
    await inserted()
    const after = await counts()
    assert.deepEqual(after, [before[0] + 1, 1, 1, 3])
    await photos('transfer')
    await nav('#wm-open')
    // JSON omits unset optional style fields. Compare every portable value.
    assert.deepEqual(await state(), JSON.parse(JSON.stringify(built)))
    assert.notEqual(new URL(page.url()).origin, new URL(home).origin)
    console.log('Transfer, malformed file, quota rollback and retry passed.', after)
    await open()
    await upload(path)
    await page.waitForSelector('#wm-accept:enabled:visible')
    assert.match(await page.inputValue('#wm-edit'), /Copy/)
    await click('accept')
    await inserted()
    await click('archive')
    await page.waitForSelector('#wm-message:has-text("Moved")')
    await page.click('[data-list=archive]')
    await click('remove')
    await page.fill('#wm-edit', 'wrong')
    await click('accept')
    await page.waitForSelector('#wm-message:has-text("does not match")')
    await page.fill('#wm-edit', 'Pale Horizon · Copy')
    await click('accept')
    await page.waitForSelector('#wm-message:has-text("deleted")')
    assert.deepEqual(await counts(), after)
    console.log('Conflicting import and guarded archive removal passed.')
    if (!gl) {
      // Index a pre-manager journal key and verify it stays in place.
      await page.evaluate(async () => {
        const db = await new Promise((ok) => {
          const req = indexedDB.open('FrontierSurvey')
          req.onsuccess = () => ok(req.result)
        })
        const tx = db.transaction('journal', 'readwrite')
        tx.objectStore('journal').add(
          { visited: [], samples: [], pin: { x: 12, z: 89, label: 'Base' } },
          'kestrel:v1:-62',
        )
        await new Promise((ok) => (tx.oncomplete = ok))
        db.close()
      })
      await click('close')
      await open()
      await page.click('[data-id="direct:-62"]')
      await nav('#wm-open')
      assert.equal((await state()).pin.label, 'Base')
      assert.equal(new URL(page.url()).searchParams.get('world'), 'kestrel')
      await open()
      await click('save-as')
      await page.fill('#wm-edit', 'Ridge Depot')
      await click('accept')
      await inserted()
      await click('rename')
      await page.fill('#wm-edit', 'Ridge Observatory')
      await click('accept')
      await page.waitForSelector('#wm-name:has-text("Ridge Observatory")')
      await nav('#wm-open')
      assert.equal((await state()).pin.label, 'Base')
      assert.equal(await page.evaluate(() => window.sim.region.seed), -62)
      assert.ok(page.url().includes('slot='))
      const missing = second + '?slot=missing'
      await page.goto(missing)
      await ready()
      await page.waitForSelector('#wm-message:has-text("unavailable")')
      assert.equal(new URL(page.url()).searchParams.has('slot'), false)
      console.log('Legacy journal and missing local slot recovery passed.')
    }
    assert.deepEqual(errors, [])
    console.log('passed')
  } catch (e) {
    console.log(
      await page
        .locator('#wm-message')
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
  await target.close()
  await vite.close()
}
