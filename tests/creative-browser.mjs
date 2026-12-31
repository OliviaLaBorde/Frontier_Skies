import assert from 'node:assert/strict'
import { createServer } from 'vite'
import { chromium } from 'playwright'
import { mkdirSync } from 'node:fs'
mkdirSync('tests/output', { recursive: true })
const vite = await createServer({
  cacheDir: 'tests/output/vite-creative',
  server: { host: '127.0.0.1', port: 4351, hmr: false },
  plugins: [
    {
      name: 'creative-check',
      enforce: 'pre',
      transform(source, id) {
        if (id.endsWith('/src/main.ts'))
          return source.replace(
            'engine.runRenderLoop(frame)',
            'window.sim={player,store,patches,aircraft,camera,scene,engine,climate,build};engine.runRenderLoop(frame)',
          )
        if (id.endsWith('/src/build/builder.ts'))
          return source.replace('const canvas =', 'window.rig=view.rig;window.project=project;const canvas =')
      },
    },
  ],
})
await vite.listen()
const browser = await chromium.launch({ channel: 'chrome', headless: true })
console.log('Chrome', browser.version())
async function run(gl) {
  const page = await browser.newPage({ viewport: { width: 1600, height: 900 } })
  const prefix = 'tests/output/creative-' + (gl ? 'gl' : 'gpu') + '-'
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
  const parts = () => page.evaluate(() => window.project.parts)
  const save = () =>
    page.waitForFunction(() => document.querySelector('#save').textContent.includes('·  Saved'))
  const fit = () => page.locator('#fit').textContent()

  const url =
    vite.resolvedUrls.local[0] +
    '?world=kestrel&seed=71403&hour=17.8&day=0&weather=Clear' +
    (gl ? '&renderer=webgl' : '')
  async function enter(location = url) {
    await page.goto(location)
    await page.waitForSelector('body.ready', { state: 'attached', timeout: 60000 })
    await page.click('#play')
    await lock()
    assert.equal(await page.evaluate(() => window.sim.engine.isWebGPU), !gl)
  }

  const frame = () =>
    page.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))))
  async function pick(id) {
    await key('Tab')
    await page.locator('#groups button', { hasText: /^All$/ }).click()
    await page.locator('[data-piece="' + id + '"]').click()
    await lock()
    await frame()
  }
  const aimTop = (x, y, z) => pose(x, y, z, 0, Math.PI / 2)
  try {
    await enter()

    console.log(
      await page.evaluate(async () => {
        const info = (await navigator.gpu?.requestAdapter())?.info
        return [
          info?.vendor,
          info?.architecture,
          info?.isFallbackAdapter,
          window.sim.engine.getRenderWidth(),
          window.sim.engine.getRenderHeight(),
        ]
      }),
    )

    const place = async () => {
      await frame()
      const msg = await fit()
      console.log('preview', msg)
      assert.match(msg, /Ready/)
      await key('Enter')
      await frame()
      await save()
    }
    const record = async (title, n) => {
      await key('Shift+v')
      await frame()
      console.log('selection', await fit(), n)
      assert.equal(await fit(), n + ' selected')
      await key('Control+s')
      await page.fill('#plan-name', title)
      await key('Enter')
      await page.locator('.use-plan', { hasText: title }).waitFor()
      await key('Tab')
      await lock()
      await key('Escape')
    }
    const recall = async (title) => {
      await key('Tab')
      await page.click('#plans-tab')
      await page.locator('.use-plan', { hasText: title }).click()
      await lock()
      await frame()
    }
    const raise = async () => {
      for (let i = 0; i < 3; i++) await key('Equal')
    }
    page.setDefaultTimeout(8000)
    await key('f')
    await aimTop(180, 17, 791)
    await key('b')
    await key('Tab')
    await page.click('#fit-filter button:text-is("Tabletop")')
    const mug = page.locator('[data-piece="mug"]')
    await mug.click({ button: 'right' })
    await mug.hover()
    await key('9')
    await page.click('#stars-tab')
    assert.equal(await page.locator('[data-piece]:visible').count(), 1)
    await page.click('#parts-tab')
    await page.locator('#groups button', { hasText: /^Research$/ }).click()
    await photos('kit')
    await page.locator('#groups button', { hasText: /^Assembly$/ }).click()
    await page.click('[data-piece="observatory"]')
    await lock()
    await raise()
    await place()
    const room = await parts(),
      n = room.length
    console.log('first room', room[0], n)
    assert.ok(n >= 40)
    await record('Kestrel  /  Research station', n)
    await aimTop(208, 17, 791)
    await recall('Kestrel')
    await key('r')
    await raise()
    await photos('ghost')
    await place()
    const both = await parts()
    assert.equal(both.length, 2 * n)
    assert.equal(new Set(both.map((p) => p.id)).size, 2 * n)
    await key('Control+z')
    assert.deepEqual(await parts(), room)
    await key('Control+y')
    assert.deepEqual(await parts(), both)
    await aimTop(180, 17, 773)
    await pick('pad')
    await raise()
    await place()
    const pad = (await parts()).at(-1)
    console.log('pad', pad)
    await pick('inset')
    for (const i of [-4.9, 4.9])
      for (const j of [-4.9, 4.9]) {
        await aimTop(pad.x + i, pad.y + 6, pad.z + j)
        await key('0')
        await place()
      }
    await key('i')
    await page.selectOption('#lt-group', '3')
    await page.click('#lt-save')
    await lock()
    const source = await parts()
    assert.equal(source.at(-1).light.group, 3)
    await aimTop(pad.x, pad.y + 10, pad.z)
    await record('North apron  /  Lighted pad', 5)
    await aimTop(208, 17, 773)
    await key('Tab')
    await page.click('#plans-tab')
    await photos('library')
    await page.locator('.use-plan', { hasText: 'North apron' }).click()
    await lock()
    await key('r')
    await raise()
    await place()
    const twoSites = await parts()
    assert.equal(twoSites.length, 2 * n + 10)
    assert.equal(twoSites.filter((p) => p.kind === 'inset' && p.light?.group === 3).length, 1)
    const last = twoSites.slice(-5)
    assert.ok(
      last
        .filter((p) => p.kind === 'inset')
        .every((p) => p.support === last.find((q) => q.kind === 'pad').id),
    )
    await key('Control+z')
    assert.deepEqual(await parts(), source)
    await key('Control+y')
    assert.deepEqual(await parts(), twoSites)
    await frame()
    await save()
    await enter()
    assert.deepEqual(await parts(), twoSites)
    await key('f')
    await pose(174, 10, 757, 0.62, 0.31)
    await wait(800)
    await photos('sites')
    const times = await page.evaluate(async () => {
      const samples = []
      let last = performance.now()
      for (let i = 0; i < 121; i++) {
        const t = await new Promise((r) => requestAnimationFrame(r))
        if (i) samples.push(t - last)
        last = t
      }
      return samples.sort((a, b) => a - b)
    })
    console.log('120 frames', 120000 / times.reduce((a, b) => a + b), 'fps', times[113], 'p95 ms')
    await key('b')
    await key('Tab')
    await page.click('#stars-tab')
    assert.ok(await mug.isVisible())
    await page.click('#plans-tab')
    assert.equal(await page.locator('.use-plan').count(), 2)
    await key('Tab')
    await lock()
    await key('9')
    assert.equal(await page.locator('#partname').getAttribute('data-tool'), 'mug')
    await aimTop(pad.x, pad.y + 5, pad.z)
    await key('BracketRight')
    await key('Shift+BracketRight')
    await key('Shift+ArrowRight')
    await place()
    const cup = (await parts()).at(-1)
    assert.equal(cup.kind, 'mug')
    assert.equal(cup.angle, 16)
    assert.ok(Math.abs(cup.x - pad.x - 0.01) < 0.001)
    await key('0')
    await key('c')
    await key('p')
    const painted = (await parts()).at(-1)
    assert.notEqual(painted.finish, cup.finish)
    await key('1')
    await key('y')
    assert.equal(await page.locator('#partname').getAttribute('data-tool'), 'mug')
    await key('m')
    await aimTop(pad.x + 1, pad.y + 5, pad.z)
    await place()
    const moved = (await parts()).at(-1)
    assert.equal(moved.id, cup.id)
    assert.equal(moved.angle, 16)
    assert.ok(moved.x > cup.x + 0.8)
    await key('Control+d')
    await aimTop(pad.x + 2, pad.y + 5, pad.z)
    await place()
    const copy = (await parts()).at(-1)
    assert.notEqual(copy.id, cup.id)
    assert.equal(copy.finish, painted.finish)
    await key('m')
    await aimTop(moved.x, pad.y + 5, moved.z)
    await key('Enter')
    await frame()
    assert.deepEqual((await parts()).at(-1), copy)
    await key('Escape')
    await key('Control+z')
    await key('Control+z')
    assert.deepEqual((await parts()).at(-1), painted)
    // Move a pad and all its contents. The first target is occupied.
    await aimTop(pad.x, pad.y + 9, pad.z)
    await key('Shift+v')
    await frame()
    assert.equal(await fit(), '6 selected')
    await pose(171, 9, 765, 0.78, 0.51)
    await photos('selection')
    await key('m')
    await aimTop(208, 12, 773)
    await raise()
    await frame()
    assert.match(await fit(), /Overlaps/)
    const unchanged = await parts()
    await key('Enter')
    assert.deepEqual(await parts(), unchanged)
    await aimTop(182, 12, 774)
    await key('r')
    await place()
    const relocated = await parts()
    assert.equal(relocated.length, unchanged.length)
    assert.equal(relocated.find((p) => p.id === pad.id).x, 182)
    assert.equal(relocated.filter((p) => p.support === pad.id).length, 4)
    assert.equal(relocated.find((p) => p.id === cup.id).rot, 1)
    await key('Control+z')
    const restored = await parts()
    for (const p of unchanged)
      assert.deepEqual(
        restored.find((q) => q.id === p.id),
        p,
      )
    await key('Tab')
    await page.click('#plans-tab')
    await page.fill('#piece-search', 'North')
    assert.equal(await page.locator('.use-plan').count(), 1)
    await page.click('.star-plan')
    await page.click('.rename-plan')
    await page.fill('.plan-edit input', 'Beacon court')
    await key('Enter')
    await page.click('#plan-stars')
    assert.match(await page.locator('.use-plan').innerText(), /Beacon court/)
    await page.click('#plan-stars')
    await page.fill('#piece-search', 'landing pad')
    assert.equal(await page.locator('.use-plan').count(), 1)
    await page.fill('#piece-search', '')
    await photos('plans')
    const erase = page.locator('.erase-plan').first()
    await erase.click()
    assert.equal(await page.locator('.use-plan').count(), 2)
    await erase.click()
    assert.equal(await page.locator('.use-plan').count(), 1)
    assert.deepEqual(await parts(), restored)
    await save()
    await enter()
    assert.deepEqual(await parts(), restored)
    await key('f')
    await key('b')
    await aimTop(pad.x + 2, pad.y + 8, pad.z)
    await key('Alt+v')
    await frame()
    assert.equal(await fit(), '6 selected')
    await key('Tab')
    await page.click('#scope-none')
    await page.check('#scope-types input[value=pad]')
    await page.click('#surfaces button:nth-child(2)')
    await photos('finish')
    await page.click('#apply-style')
    await lock()
    const changed = await parts()
    const tinted = changed.find((p) => p.id === pad.id)
    assert.ok(tinted.outer)
    assert.deepEqual({ ...tinted, outer: pad.outer }, { ...pad, outer: pad.outer })
    for (const p of restored)
      if (p.id !== pad.id)
        assert.deepEqual(
          changed.find((q) => q.id === p.id),
          p,
        )
    await key('Control+z')
    assert.deepEqual(
      (await parts()).find((p) => p.id === pad.id),
      pad,
    )
    await key('Control+y')
    assert.deepEqual(
      (await parts()).find((p) => p.id === pad.id),
      tinted,
    )
    await key('Alt+v')
    await frame()
    await key('Tab')
    await page.click('#scope-none')
    await page.check('#scope-types input[value=mug]')
    await page.click('#keep-types')
    await lock()
    await frame()
    assert.equal(await fit(), '1 selected')
    await key('Control+d')
    await aimTop(pad.x + 2, pad.y + 8, pad.z)
    await key('x')
    await key('Shift+Enter')
    await aimTop(pad.x + 3, pad.y + 8, pad.z)
    await place()
    const repeats = await parts()
    assert.equal(repeats.length, restored.length + 2)
    assert.equal(new Set(repeats.map((p) => p.id)).size, repeats.length)
    for (const p of repeats.slice(-2)) {
      assert.equal(p.kind, 'mug')
      assert.ok(!p.angle)
    }
    await key('Control+z')
    await key('Control+z')
    assert.equal((await parts()).length, restored.length)
    await enter(url.replace('71403', '1618'))
    assert.equal((await parts()).length, 0)
    await key('b')
    await key('Tab')
    await page.click('#plans-tab')
    assert.equal(await page.locator('.use-plan').count(), 1)
    assert.match(await page.locator('.use-plan').innerText(), /Kestrel/)
    assert.deepEqual(errors, [])
    console.log('creative passed')
  } catch (e) {
    console.log(await fit(), await page.locator('#measure').textContent())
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
  await vite.close()
}
