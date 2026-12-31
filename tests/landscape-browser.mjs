import assert from 'node:assert/strict'
import { createServer } from 'vite'
import { chromium } from 'playwright'
import { mkdirSync, writeFileSync } from 'node:fs'
mkdirSync('tests/output', { recursive: true })
// Expose the same camera and world as the game, only to this isolated test server.
const luminous = process.argv.includes('--lumen')
const vite = await createServer({
  cacheDir: 'tests/output/vite-landscape',
  server: { port: 4331, host: '127.0.0.1', hmr: false },
  plugins: [
    {
      name: 'earth-check',
      enforce: 'pre',
      transform(source, id) {
        if (id.endsWith('/src/main.ts'))
          return source.replace(
            'engine.runRenderLoop(frame)',
            'window.sim={store,player,aircraft,scene,land,region,engine,patches,plants,env,currentWorld};engine.runRenderLoop(frame)',
          )
      },
    },
  ],
})
await vite.listen()
const browser = await chromium.launch({ channel: 'chrome', headless: true })
console.log('Chrome', browser.version())
async function run(gl) {
  const page = await browser.newPage({
    viewport:
      gl && process.argv.includes('--recipes') ? { width: 1280, height: 720 } : { width: 1600, height: 900 },
  })
  const prefix = (luminous ? 'tests/output/lumen-' : 'tests/output/grounds-') + (gl ? 'gl' : 'gpu') + '-'
  const errors = []
  page.on('pageerror', (e) => {
    errors.push(e.message)
    console.log(e.message.slice(0, 300))
  })
  page.on('console', (m) => {
    const s = m.text()
    if (m.type() === 'error' || /GPUValidationError|compilation failed|GL_INVALID/.test(s)) {
      if (errors.length < 4) console.log(s.slice(0, 300))
      errors.push(s.slice(0, 200))
    }
    if (s.startsWith('Frontier Skies')) console.log(s)
  })
  const wait = (n) => page.waitForTimeout(n),
    press = (k) => page.keyboard.press(k),
    txt = (id) => page.locator('#tf-' + id).textContent()
  const shot = async (name) => {
    await wait(240)
    await page.screenshot({ path: prefix + name + '.jpg', quality: 96 })
  }
  const lock = () => page.waitForSelector('body.locked', { state: 'attached', timeout: 3000 })
  const url =
    vite.resolvedUrls.local[0] +
    (luminous
      ? '?seed=71403&world=aether-v2&type=archipelago&day=0&hour=12&weather=Clear'
      : '?world=kestrel&day=0&hour=8.6&weather=Clear') +
    (gl ? '&renderer=webgl' : '')
  async function enter(suffix = '') {
    await page.goto(url + suffix, { waitUntil: 'domcontentloaded', timeout: 60000 })
    await page.waitForSelector('body.ready', { state: 'attached', timeout: 30000 })
    await page.click('#play')
    await lock()
    await wait(600)
  }

  const state = () =>
    page.evaluate(() => {
      const {
        store: { mine, landscape: w, earth, status },
        region,
      } = window.sim
      return {
        pages: w.pages.size,
        removed: w.removed.size,
        paint: [0, 1, 2, 3, 4, 5].map((c) => w.sample(2816, 2464, c)),
        cover: w.cover(-640, -816),
        history: w.undo.length,
        earth: earth.offsets.size,
        mine: mine.blocks.size,
        status,
      }
    })
  const pose = async (x, y, z, yaw, pitch) => {
    await page.evaluate(
      (o) => {
        const { player: p } = window.sim
        p.stop()
        Object.assign(p, o)
      },
      { x, y, z, yaw, pitch },
    )
    await wait(130)
  }
  const settle = async () => {
    await page.waitForFunction(() => !window.sim.patches.busy && window.sim.store.status === 'Saved locally')
    await wait(180)
  }
  const frames = async () => {
    const result = await page.evaluate(async () => {
      const a = []
      let last = performance.now()
      for (let i = 0; i < 100; i++) {
        await new Promise(requestAnimationFrame)
        const t = performance.now()
        if (i > 0) a.push(t - last)
        last = t
      }
      const mean = a.reduce((a, b) => a + b, 0) / a.length
      a.sort((a, b) => a - b)
      return {
        fps: +(1000 / mean).toFixed(1),
        mean: +mean.toFixed(2),
        p95: +a[94].toFixed(2),
        worst: +a.at(-1).toFixed(2),
      }
    })
    console.log(result)
  }
  try {
    await enter()
    assert.equal(await page.evaluate(() => window.sim.engine.isWebGPU), !gl)
    console.log(
      await page.evaluate(async () => {
        const i = (await navigator.gpu?.requestAdapter())?.info
        return [i?.vendor, i?.architecture, i?.isFallbackAdapter]
      }),
    )

    const left = async (button = 'left') => {
      await page.mouse.down({ button })
      await page.mouse.up({ button })
      await settle()
    }
    const top = (x, z) => pose(x, 100, z, 0, Math.PI / 2)
    const repeat = async (k, n) => {
      for (let i = 0; i < n; i++) await press(k)
    }
    if (luminous) {
      const cave = await page.evaluate(() => window.sim.region.formation.portals[1])
      const counts = () =>
        page.evaluate(() => {
          const w = window.sim.store.landscape
          const sum = Array(7).fill(0)
          for (const block of w.lumen.values()) {
            for (let i = 0; i < 2048; i++) sum[i % 4] += block[i]
            for (let i = 2048; i < Math.min(block.length, 3584); i++) sum[4 + ((i - 2048) % 3)] += block[i]
          }
          return { bricks: w.lumen.size, pages: w.pages.size, sum }
        })
      const face = (yaw, pitch = 0, z = 4, x = 0, y = 2) =>
        pose(cave.x + x, cave.y + y, cave.z + z, yaw, pitch)
      const stamp = async () => {
        await press('Enter')
        await settle()
      }
      await press('f')
      await face(0, 0)
      await wait(850)
      await shot('before')
      await press('9')
      console.log(cave, await txt('tool'), await txt('focus'))
      await press('Tab')
      await shot('menu')
      assert.equal(await page.locator('#tf-materials button').count(), 12)
      const palette = [
        'Tide moss',
        'Star bloom',
        'Ember veins',
        'Rose coral',
        'Spore lace',
        'Rift glass',
        'Veil nebula',
      ]
      const choose = async (name, strength, radius = 3) => {
        await page.getByRole('button', { name, exact: true }).click()
        await page
          .locator('#tf-menu label')
          .filter({ hasText: 'Radius' })
          .locator('input:visible')
          .fill(String(radius))
        await page
          .locator('#tf-menu label')
          .filter({ hasText: 'Strength' })
          .locator('input:visible')
          .fill(String(strength))
        await page.click('#tf-resume')
        await lock()
      }
      if (process.argv.includes('--recipes')) {
        const resume = async () => {
          await page.click('#tf-resume')
          await lock()
        }
        const name = async (label) => {
          await page.fill('#brush-name', label)
          await page.click('#keep-brush')
        }
        const slider = (id, n) => page.locator('#' + id).fill(String(n))
        await slider('pigment-1', 64)
        await slider('pigment-6', 47)
        await slider('ink-0', 200)
        await slider('ink-1', 45)
        await slider('ink-2', 160)
        await page
          .locator('#tf-menu label')
          .filter({ hasText: 'Strength' })
          .locator('input:visible')
          .fill('60')
        await page.locator('#tf-menu label').filter({ hasText: 'Radius' }).locator('input:visible').fill('6')
        const fits = async () =>
          assert.ok(
            await page.locator('#tf-menu section').evaluate((el) => el.scrollWidth <= el.clientWidth + 2),
          )
        await fits()
        await name('Moonlit reef')
        await shot('recipe')
        await resume()
        await face(Math.PI / 2, 0, 4)
        await stamp()
        const first = await counts()
        assert.ok(first.sum[0] > first.sum[1] && first.sum[1] > first.sum[6] && first.sum[6] > 0)
        await press('Control+z')
        await settle()
        assert.equal((await counts()).bricks, 0)
        await press('Control+y')
        await settle()
        assert.deepEqual(await counts(), first)
        await press('c')
        await press('y')
        await wait(160)
        assert.match(await txt('focus'), /Sampled/)
        await press('Tab')
        assert.equal(await page.inputValue('#ink-0'), '200')
        assert.ok(Math.abs(Number(await page.inputValue('#pigment-1')) - 64) < 4)
        await page.click('#ink-single')
        await page.locator('#brush-list b', { hasText: 'Moonlit reef' }).click()
        assert.equal(await page.inputValue('#ink-1'), '45')
        await resume()
        for (const [yaw, pitch] of [
          [-Math.PI / 2, 0],
          [0, -1.55],
          [0, 1.55],
          [0, -0.12],
        ]) {
          await face(yaw, pitch, 4)
          await stamp()
        }
        await press('t')
        await press('p')
        await face(0, -0.08, -5)
        await shot('reef')
        await frames()
        const saved = await counts()
        await enter()
        assert.deepEqual(await counts(), saved)
        await press('f')
        await face(Math.PI / 2, 0, 4)
        await press('9')
        await press('Tab')
        await page.locator('#brush-list b', { hasText: 'Moonlit reef' }).click()
        assert.equal(await page.inputValue('#ink-2'), '160')
        await resume()
        await press('t')
        await press('p')
        await shot('reef-restored')
        await press('p')
        await press('8')
        await press('x')
        await press('Tab')
        await name('Gentle buff')
        await fits()
        await shot('rock-tools')
        await resume()
        await press('x')
        await wait(150)
        assert.match(await txt('tool'), /Excavate/)
        await press('z')
        await face(-Math.PI / 2, 0, 5)
        assert.match(await txt('focus'), /Pinned/i)
        // The camera now faces the opposite wall. Edit the original one.
        const history = () => page.evaluate(() => window.sim.store.mine.undo.length)
        const initial = await history()
        await stamp()
        assert.equal(await history(), initial + 1)
        const bounds = await page.evaluate(() => window.sim.store.mine.undo.at(-1).bounds)
        assert.ok((bounds.x0 + bounds.x1) * 0.5 > cave.x)
        await press('Control+z')
        await settle()
        assert.equal(await history(), initial)
        await press('Control+y')
        await settle()
        assert.equal(await history(), initial + 1)
        await press('z')
        await press('Tab')
        await page.locator('#brush-list b', { hasText: 'Gentle buff' }).click()
        await resume()
        await wait(100)
        assert.match(await txt('tool'), /Smooth/i)
        assert.deepEqual(errors, [])
        console.log(prefix, 'recipe, sample, style, undo/redo, reload and pinned target passed')
        return
      }
      for (const i of [4, 5, 6, 0, 1]) {
        await choose(palette[i], 100)
        await face(0, 1.56)
        await stamp()
        const swatch = await counts()
        assert.ok(swatch.sum[i] > 0 && swatch.sum.filter(Boolean).length === 1)
        await press('t')
        await press('p')
        await shot('swatch-' + i)
        await press('p')
        await press('9')
        if (i === 5) {
          await left('right')
          assert.equal((await counts()).bricks, 0)
          await press('Control+z')
          await settle()
          assert.deepEqual(await counts(), swatch)
        }
        await press('Control+z')
        await settle()
        assert.equal((await counts()).bricks, 0)
        await press('Tab')
      }
      await page.click('#tf-materials button:has-text("Tide moss")')
      await page.click('#tf-resume')
      await lock()
      await face(0, -1.56)
      await shot('ceiling')
      await stamp()
      const first = await counts()
      console.log('ceiling', first)
      assert.ok(first.sum[0] > 0 && !first.pages)
      await press('Control+z')
      await settle()
      assert.equal((await counts()).bricks, 0)
      await press('Control+y')
      await settle()
      assert.deepEqual(await counts(), first)
      await press('c')
      await face(0, 1.56)
      await stamp()
      const floor = await counts()
      assert.equal(floor.sum[0], first.sum[0])
      assert.ok(floor.sum[1] > 0)
      await left('right')
      assert.deepEqual(await counts(), first)
      await press('Control+z')
      await settle()
      assert.deepEqual(await counts(), floor)
      await press('c')
      await face(Math.PI / 2, 0)
      await stamp()
      await press('c')
      await face(-Math.PI / 2, 0)
      await stamp()
      await press('Tab')
      await page.click('#tf-materials button:has-text("Tide moss")')
      await page.click('#tf-resume')
      await lock()
      await press('g')
      await face(0, 1.56, 6)
      await press('Enter')
      await face(0, 1.56, 14)
      await stamp()
      await press('g')
      await face(0, -0.08, 4)
      await stamp()
      for (const z of [9, 13]) {
        await face(Math.PI / 2, 0.15, z)
        await stamp()
        await face(-Math.PI / 2, -0.07, z)
        await stamp()
      }
      await press('c')
      await face(0, -0.26, 8)
      await stamp()
      await face(0, -1.46, 10)
      await stamp()
      await press('t')
      await face(0, 0, 1)
      await press('p')
      await shot('chamber')
      await frames()
      await face(Math.PI / 2, 0, 4)
      await shot('ember')
      await face(-Math.PI / 2, 0, 4)
      await shot('coral')
      await face(0.15, 0.1, -2)
      await shot('gallery')
      await face(0, -0.08, 6)
      await shot('wall')
      await face(Math.PI, 0.22, 11)
      await shot('exit')
      await press('p')
      await press('9')
      for (const i of [4, 5, 6]) {
        await press('Tab')
        await choose(palette[i], i === 5 ? 1.5 : 3)
        await face(0, 1.56, 4)
        await stamp()
      }
      await press('t')
      await press('p')
      await shot('overlap')
      await press('p')
      await press('9')
      // Extend the sample cave with a second gallery near the entrance.
      for (const [i, yaw, pitch, strength] of [
        [4, -Math.PI / 2, 0.18, 22],
        [5, Math.PI / 2, 0.13, 26],
        [6, 0, -1.56, 32],
        [6, 0, 1.56, 3],
        [5, 0, 1.56, 2],
        [4, 0, 1.56, 1],
      ]) {
        await press('Tab')
        await choose(palette[i], strength, 5)
        await face(yaw, pitch, -6)
        await stamp()
      }
      await press('Tab')
      await choose('Tide moss', 100)
      await press('t')
      await press('p')
      await shot('subtle')
      await face(0, -0.08, -16)
      await shot('seven')
      await press('p')
      const saved = await counts()
      console.log('mixed', saved)
      assert.ok(saved.sum.every((v) => v > 0) && !saved.pages)
      await enter()
      assert.deepEqual(await counts(), saved)
      await press('f')
      await face(0, 0, 1)
      await wait(800)
      await press('p')
      await shot('restored')
      await face(0, -0.08, -16)
      await shot('seven-restored')
      await face(0.92, 0.15, -10)
      await shot('crystal-wall')
      // Round-trip the actual reloaded strokes. The review save contains
      // only the generated world recipe, luminous paint and an entrance pin.
      const archive = await page.evaluate(async (cave) => {
        const { exportFile, importFile } = await import('/src/worlds/archive.ts')
        const { store, currentWorld } = window.sim
        const file = exportFile({
          name: 'The Luminous Vault',
          terrain: currentWorld.terrain,
          changes: {
            paint: store.landscape.snapshot(),
            book: {
              visited: [],
              samples: [],
              pin: { x: cave.x, z: cave.z - 44, altitude: cave.y + 2, label: 'Luminous Vault · Face north' },
            },
          },
        })
        const copy = await importFile(file)
        if (copy.changes.paint.lumen.size !== store.landscape.lumen.size)
          throw Error('Incomplete glow export')
        return file.text()
      }, cave)
      writeFileSync(prefix + 'vault.frontier.json', archive)
      await press('p')
      const bench = await page.evaluate(() => window.sim.region.formation.landing[0])
      const above = (dx, dz) => pose(bench.x + dx, bench.y + 12, bench.z + dz, 0, 1.567)
      await above(-8, 0)
      await press('9')
      await press('Tab')
      await page.click('#tf-materials button:has-text("Jade turf")')
      await page.click('#tf-resume')
      await lock()
      for (let i = 0; i < 5; i++) {
        await above(i * 4 - 8, 0)
        await stamp()
        await press('c')
      }
      assert.ok((await counts()).pages > 0)
      assert.deepEqual((await counts()).sum, saved.sum)
      await press('t')
      await pose(bench.x, bench.y + 13, bench.z - 8, 0, 1.04)
      await wait(550)
      await shot('surface')
      await press('9')
      await press('Shift+c')
      await above(0, -6)
      await stamp()
      assert.ok((await counts()).sum[0] > saved.sum[0])
      await press('t')
      await press('n')
      await pose(bench.x, bench.y + 4, bench.z - 12, 0, 0.37)
      await wait(900)
      await shot('night')
      // Layer two subtle strokes on an unpainted section of the tunnel.
      await face(0, 1.56, -18)
      await wait(600)
      await press('9')
      await press('Tab')
      const slider = page.locator('#tf-menu label').filter({ hasText: 'Strength' }).locator('input:visible')
      await slider.fill('0.5')
      await shot('faint-menu')
      await page.click('#tf-resume')
      await lock()
      await page.waitForFunction(() =>
        document.querySelector('#tf-scale').textContent.includes('0.5% strength'),
      )
      const base = await counts()
      await stamp()
      const faint = await counts()
      assert.ok(faint.sum[0] > base.sum[0])
      await left('right')
      assert.deepEqual(await counts(), base)
      await press('Control+z')
      await settle()
      await press('c')
      await page.keyboard.down('Shift')
      await page.mouse.wheel(0, -120)
      await wait(100)
      await page.mouse.wheel(0, -120)
      await page.keyboard.up('Shift')
      await page.waitForFunction(
        () => document.querySelector('#tf-scale').textContent.includes('1.5% strength'),
        null,
        { timeout: 4000 },
      )
      await shot('faint-hud')
      await stamp()
      const mixed = await counts()
      assert.ok(mixed.sum[1] > faint.sum[1] && mixed.sum[0] === faint.sum[0])
      console.log('Faint layers', faint.sum[0] - base.sum[0], mixed.sum[1] - faint.sum[1])
      await enter()
      assert.deepEqual(await counts(), mixed)
      await press('f')
      await face(0, 1.15, -19.5)
      await wait(800)
      await press('p')
      await shot('faint-reload')
      assert.deepEqual(errors, [])
      console.log(prefix, 'passed')
      return
    }
    await press('f')
    await top(-640, -816)
    await press('9')
    await press('Tab')
    await shot('materials')
    if (process.argv.includes('--recipes')) {
      await page.fill('#pigment-2', '50')
      assert.ok(await page.locator('#ink-style').isHidden())
      await page.fill('#brush-name', 'Warm shore')
      await page.click('#keep-brush')
      await page.click('#tf-resume')
      await lock()
      await press('Enter')
      await settle()
      const ground = await state()
      assert.deepEqual(ground.paint, [0, 170, 85, 0, 0, 0])
      await press('c')
      await press('y')
      await wait(120)
      assert.match(await txt('focus'), /Sampled/)
      await press('Tab')
      assert.equal(await page.inputValue('#pigment-2'), '50')
      await page.click('#ink-single')
      await page.locator('#brush-list b', { hasText: 'Warm shore' }).click()
      assert.equal(await page.inputValue('#pigment-2'), '50')
      await shot('blend')
      await page.click('#tf-resume')
      await lock()
      await press('Control+z')
      await settle()
      assert.equal((await state()).pages, 0)
      await press('Control+y')
      await settle()
      await enter()
      assert.deepEqual((await state()).paint, ground.paint)
      assert.deepEqual(errors, [])
      console.log(prefix, 'ground mix, recipe recall, sample, undo/redo and reload passed')
      return
    }
    await page.click('#tf-resume')
    await lock()
    await press('g')
    await top(-640, -836)
    await press('Enter')
    await top(-640, -795)
    await shot('preview')
    await press('Enter')
    await settle()
    let painted = await state()
    console.log('path', painted)
    assert.equal(painted.paint[1], 255)
    assert.equal(painted.history, 1)
    assert.equal(painted.earth + painted.mine, 0)
    await press('Control+z')
    await settle()
    assert.equal((await state()).pages, 0)
    await press('Control+y')
    await settle()
    assert.deepEqual(await state(), painted)
    await press('g')
    await top(-640, -816)
    await left('right')
    assert.equal((await state()).paint[1], 0)
    await press('Control+z')
    assert.equal((await state()).paint[1], 255)
    await press('t')
    await pose(-640, 64.4, -834, 0, 0.11)
    await shot('path')
    await press('9')
    await press('g')
    for (let i = 1; i <= 4; i++) {
      await press('c')
      await top(-640 + i * 7, -836)
      await press('Enter')
      await top(-640 + i * 7, -795)
      await press('Enter')
      await settle()
    }
    await press('t')
    await pose(-626, 88, -839, 0, 0.84)
    await shot('strips')
    const pigments = await page.evaluate(() =>
      [0, 1, 2, 3, 4].map((i) => window.sim.store.landscape.sample(2816 + 14 * i, 2464, (i + 1) % 5)),
    )
    assert.deepEqual(pigments, [255, 255, 255, 255, 255])
    await press('9')
    await press('g')
    await press('c')
    await top(-658, -816)
    await page.mouse.down()
    const run = page.evaluate(async () => {
      const p = window.sim.player
      for (let i = 0; i < 96; i++) {
        await new Promise(requestAnimationFrame)
        p.x = -658 + 8 * Math.sin(i * 0.045)
        p.z = -816 + i * 0.37
      }
    })
    await frames()
    await run
    await page.mouse.up()
    await settle()
    console.log('held', await state())
    await press('t')
    await pose(-659, 73, -822, 0, 0.39)
    await shot('curve')
    const trees = () => page.evaluate(() => window.sim.plants.features().filter((f) => f.kind === 'Trees'))
    const obstacle = (f) =>
      page.evaluate((f) => {
        let count = 0
        window.sim.player.contacts.nearby(f.x, f.z, (o) => {
          if (o.x === f.x && o.z === f.z) count++
        })
        return count
      }, f)
    const present = (f) =>
      page.evaluate(
        (f) => window.sim.plants.features().some((o) => o.x === f.x && o.z === f.z && f.kind === o.kind),
        f,
      )
    const aimAt = (f, d = 6) => pose(f.x, f.y + 2.1, f.z - d, 0, Math.atan2(0.65, d))
    await top(-241, -613)
    const tree = (await trees()).find((f) => f.x === -241 && f.z === -613)
    console.log('tree', tree)
    assert.ok(tree)
    await aimAt(tree)
    await press('0')
    await shot('aim')
    console.log('aim', await txt('focus'))
    assert.equal(await obstacle(tree), 1)
    await left()
    await shot('fall')
    await wait(1730)
    await shot('felled')
    assert.equal(await obstacle(tree), 0)
    assert.equal(await present(tree), false)
    await press('Control+z')
    await settle()
    assert.equal(await obstacle(tree), 1)
    await press('Control+y')
    await settle()
    assert.equal(await obstacle(tree), 0)
    await top(tree.x, tree.z)
    await left('right')
    assert.equal(await obstacle(tree), 1)
    await press('Control+z')
    await settle()
    assert.equal(await obstacle(tree), 0)
    const rock = await page.evaluate(
      () =>
        window.sim.plants
          .features()
          .filter((f) => f.kind === 'Rocks' && f.radius > 0.6 && Math.hypot(f.x + 241, f.z + 613) < 58)
          .sort((a, b) => b.radius - a.radius)[0],
    )
    console.log('rock', rock)
    assert.ok(rock)
    await repeat('c', 2)
    await pose(rock.x, rock.y + 4, rock.z - 4, 0, Math.atan2(4 - 0.34 * rock.height, 4))
    await shot('rock')
    assert.equal(await obstacle(rock), 1)
    await left()
    assert.equal(await obstacle(rock), 0)
    await shot('broken')
    await press('Tab')
    await shot('clear')
    await page.click('#tf-filters button:first-child')
    await page.click('#tf-modes button:last-child')
    await page.click('#tf-resume')
    await lock()
    const grove = (await trees()).filter((f) => f.x < -246 && f.y > 10).slice(0, 120)
    const count = (t) => grove.filter((f) => Math.hypot(f.x - t.x, f.z - t.z) < 13).length
    const site = grove.sort((a, b) => count(b) - count(a))[0]
    console.log('grove', site)
    await pose(site.x, site.y + 39, site.z - 18, 0, Math.atan2(39, 18))
    await repeat('Equal', 8)
    await shot('before')
    const before = await state()
    await left()
    await wait(2200)
    const after = await state()
    console.log('cleared', before, after)
    assert.ok(after.removed > before.removed + 2)
    await shot('after')
    await press('Control+z')
    await settle()
    assert.equal((await state()).removed, before.removed)
    await press('Control+y')
    await settle()
    assert.equal((await state()).removed, after.removed)
    // Sculpt and build on the cleared site before attempting to restore the forest.
    const sx = Math.round(site.x),
      sz = Math.round(site.z)
    await top(sx, sz)
    await press('3')
    for (let i = 0; i < 7; i++) await page.mouse.wheel(0, -100)
    await page.keyboard.down('Alt')
    for (let i = 0; i < 4; i++) await page.mouse.wheel(0, -100)
    await page.keyboard.up('Alt')
    await wait(150)
    await press('c')
    await repeat('Enter', 2)
    await settle()
    await press('t')
    await pose(sx, site.y + 14, sz - 5, 0, Math.atan2(14, 5))
    await press('b')
    await press('Tab')
    await page.locator('[data-piece="cabin"]').click()
    await lock()
    await wait(300)
    console.log('proposal', await page.locator('#fit').textContent())
    await press('Enter')
    await wait(500)
    await press('b')
    const parts = () => page.evaluate(() => window.sim.player.structures.entries.size)
    const built = await parts()
    console.log('cabin', built)
    assert.ok(built >= 21)
    await press('0')
    await press('Control+z')
    await settle()
    console.log('restore guard', await txt('focus'))
    assert.match(await txt('focus'), /blocked/)
    assert.equal((await state()).removed, after.removed)
    await press('9')
    await repeat('Minus', 2)
    await repeat('c', 2)
    await press('g')
    await top(sx - 2, sz - 5)
    await press('Enter')
    await top(sx - 2, sz - 14)
    await press('Enter')
    await settle()
    await press('t')
    await pose(sx - 4, site.y + 2.58, sz - 10.8, 0.425, 0.082)
    await shot('cabin')
    await pose(sx - 8.1, site.y + 8, sz - 15.4, 0.43, 0.38)
    await shot('aerial')
    await press('n')
    await wait(480)
    await shot('night')
    await press('n')
    const finished = await state()
    await top(-640, -816)
    await top(rock.x, rock.z)
    assert.equal(await present(rock), false)
    await enter()
    const restored = await state()
    console.log('restored', restored)
    assert.equal(restored.pages, finished.pages)
    assert.equal(restored.earth, finished.earth)
    assert.equal(await parts(), built)
    assert.equal(restored.removed, after.removed)
    assert.equal(restored.history, 0)
    assert.equal(await present(tree), false)
    await press('f')
    await top(rock.x, rock.z)
    assert.equal(await present(rock), false)
    await pose(-626, 88, -839, 0, 0.84)
    await shot('reloaded')
    // A new shaft through a painted trail leaves the landscape layer alone.
    await top(-640, -816)
    await press('8')
    await press('Enter')
    await settle()
    const dug = await state()
    assert.ok(dug.mine > 0)
    assert.deepEqual(dug.paint, restored.paint)
    await press('9')
    await wait(250)
    console.log('shaft', dug.mine, await txt('focus'))
    assert.match(await txt('focus'), /Exposed rock/)
    await press('Enter')
    await settle()
    assert.equal((await state()).history, 0)
    await press('t')
    await pose(-640, 68, -823, 0, 0.75)
    await shot('shaft')
    await enter()
    assert.equal((await state()).mine, dug.mine)
    assert.equal((await state()).removed, dug.removed)
    assert.deepEqual((await state()).paint, dug.paint)
    await press('f')
    await pose(sx - 4, site.y + 2.58, sz - 10.8, 0.425, 0.082)
    await shot('homestead')
    await press('f')
    await wait(250)
    await shot('porch')
    assert.ok(await page.evaluate(() => window.sim.player.grounded && !window.sim.player.airborne))
    await frames()
    await enter('&seed=91')
    assert.equal((await state()).pages + (await state()).removed, 0)
    await page.addInitScript(() => Object.defineProperty(window, 'indexedDB', { value: undefined }))
    await enter()
    await press('f')
    await top(-640, -816)
    await press('9')
    await press('Enter')
    await wait(250)
    assert.equal((await state()).status, 'Session only')
    assert.equal((await state()).paint[1], 255)
    // Grow the atlas past its first allocation and sample the original location.
    await repeat('Equal', 42)
    await press('g')
    await top(-594, -866)
    await press('Enter')
    await top(-510, -733)
    await press('Enter')
    await wait(550)
    console.log('wide', await state())
    assert.ok((await state()).pages > 35)
    await top(-640, -816)
    await press('t')
    await shot('wide')
    await press('9')
    await press('Control+z')
    await wait(300)
    assert.equal((await state()).pages, 4)
    assert.deepEqual(errors, [])
    console.log(prefix, 'passed')
  } catch (e) {
    console.log(await state().catch(() => null), await txt('focus').catch(() => null), errors.slice(0, 3))
    await shot('failure')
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
