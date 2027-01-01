import assert from 'node:assert/strict'
import { createServer } from 'vite'
import { chromium } from 'playwright'
import { mkdirSync } from 'node:fs'
mkdirSync('tests/output', { recursive: true })
const vite = await createServer({
  cacheDir: 'tests/output/vite-layout',
  server: { host: '127.0.0.1', port: 4398, hmr: false, watch: null },
  plugins: [
    {
      name: 'formation-check',
      enforce: 'pre',
      transform(source, id) {
        if (id.endsWith('/src/main.ts'))
          return source.replace(
            'engine.runRenderLoop(frame)',
            'window.sim={player,store,patches,aircraft,plants,engine,climate,book,region,settings:controls.settings,camera,scene,build};engine.runRenderLoop(frame)',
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
  const page = await browser.newPage({
    viewport: { width: 1600, height: 900 },
  })
  await page.addInitScript(() => {
    localStorage.setItem('frontier.resolution', 'native')
    Object.defineProperty(navigator, 'clipboard', { value: { writeText: async (v) => (window.link = v) } })
  })
  const traces = process.argv.includes('--traces')
  const home = process.argv.includes('--home')
  const rail = process.argv.includes('--rail')
  const studio = process.argv.includes('--studio')
  const garden = process.argv.includes('--garden')
  const ridge = process.argv.includes('--ridge')
  const dig = ridge || garden || studio || rail || home || process.argv.includes('--dig')
  const journal = process.argv.includes('--journal')
  const veyra = journal || traces || dig || process.argv.includes('--veyra')
  const world = veyra ? 'aether-v3' : 'aether-v2'
  const terrain = veyra ? 'Veyra' : 'Archipelago'
  const prefix = 'tests/output/' + (veyra ? 'v3-' : 'v2-') + (gl ? 'gl' : 'gpu') + '-'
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

  const url =
    vite.resolvedUrls.local[0] +
    `?seed=71403&world=${world}&type=${terrain.toLowerCase()}&day=0&weather=Clear` +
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

  page.setDefaultTimeout(7000)
  page.setDefaultNavigationTimeout(60000)
  const hour = async (h) => {
    await page.evaluate((v) => (window.sim.climate.hour = v), h)
    await wait(850)
  }
  try {
    if (journal) {
      await enter(url)
      await key('u')
      await page.click('.fj-toggle')
      const reader = page.locator('#field-journal')
      const tab = (label) => reader.locator('nav').getByText(label, { exact: true }).click()
      assert.equal(await reader.locator('.fj-list button').count(), 0)
      await key('u')
      await lock()
      // Simulate an existing save with records picked up across different sites.
      await page.evaluate(() => {
        const { book } = window.sim
        for (const id of ['02-C', '01-A', 'PV-A', 'PV-B', '03-B', '03-C', '02-B', '01-B', '02-A', '03-A'])
          book.readTablet(id)
        for (const k of ['routeMap', 'fieldCamera', 'moonveil', 'toyEngine']) book.recordDesign(k, false)
      })
      await key('u')
      await page.click('.fj-toggle')
      await photos('journal-sites')
      await tab('People')
      await reader.getByText('Nera Vale', { exact: true }).first().click()
      await photos('journal-nera')
      await tab('Archive')
      await reader.locator('.fj-list button').filter({ hasText: 'Three exposures' }).click()
      await photos('journal-print')
      await reader.locator('.fj-link').filter({ hasText: '03-B' }).click()
      await reader.locator('[data-tablet="03-B"]').waitFor()
      await photos('journal-link')
      await tab('Timeline')
      await photos('journal-timeline')
      await tab('Collection')
      await photos('journal-collection')
      await tab('Locations')
      await reader.locator('.fj-heading button').click()
      assert.equal(await page.evaluate(() => window.sim.book.pin.label), 'Veyra Transit Station')
      assert.deepEqual(errors, [])
      return
    }
    if (dig) {
      await enter(url + '&hour=10.6')
      await key('f')
      const site = await page.evaluate(
        (kind) => {
          const { player, region } = window.sim
          const { x, y, z, dx, dz } = region.formation.traces.find((t) => t.kind === kind)
          return {
            x,
            y,
            z,
            dx,
            dz,
            floor: player.structures.digSites.find((s) => s.kind === kind).floor,
            kind,
          }
        },
        ridge ? 'observatory' : studio ? 'studio' : rail ? 'rail' : home ? 'home' : 'glasshouse',
      )
      const { x, y, z, dx, dz, floor } = site
      const sitePrefix = ridge ? 'ridge-' : studio ? 'studio-' : rail ? 'rail-' : home ? 'home-' : 'dig-'
      const view = (a, b, c, turn, tilt) =>
        pose(x + a * dz + c * dx, floor + b, z - a * dx + c * dz, Math.atan2(dx, dz) + turn, tilt)
      const ready = () => page.waitForFunction(() => !window.sim.patches.busy)
      const top = () =>
        page.evaluate(({ x, z, dx, dz }) => window.sim.store.mine.top(x - 4 * dx, z - 4 * dz), site)
      const reveal = async (name, shots) => {
        await ready()
        await key('p')
        for (const [suffix, ...camera] of shots) {
          await view(...camera)
          await photos(sitePrefix + name + suffix)
        }
        await key('p')
      }
      const angle = ridge
        ? ['', -7.3, 11.6, -15.3, 0.44, 0.52]
        : studio
          ? ['', -6.1, 12.5, -16, 0.31, 0.55]
          : rail
            ? ['', -11, 16, -24, 0.47, 0.54]
            : home
              ? ['', -7.3, 12, -15.6, 0.42, 0.54]
              : ['', -5.5, 9.3, -13.8, 0.43, 0.45]
      await reveal('found', [
        angle,
        studio
          ? ['-near', -4.16, 5.62, -7.74, 0.46, 0.21]
          : rail
            ? ['-near', -3.65, 6.1, -21.2, 0.5, 0.27]
            : home
              ? ['-near', -6.7, 6.55, -11.6, 0.58, 0.29]
              : ['-near', -3.8, 6.45, -9.7, 0.54, 0.24],
      ])
      await view(0, 11, -4, 0, Math.PI / 2)
      await key('8')
      await frame()
      assert.equal(await page.locator('#tf-tool').textContent(), 'Hand dig')
      await photos(sitePrefix + 'tool')
      const before = await top()
      await key('Enter')
      await ready()
      const after = await top()
      assert.ok(before - after > 0.5 && before - after < 1.1)
      await key('Control+z')
      await ready()
      assert.equal(await top(), before)
      await key('Control+y')
      await ready()
      assert.equal(await top(), after)
      // Repeat real tool clicks from free camera. No changes to the mine or mesh outside gameplay.
      const clear = async (passes, points) => {
        await page.evaluate(
          async ({ site, passes, points }) => {
            const { player, patches } = window.sim,
              { x, y, z, dx, dz } = site
            const canvas = document.querySelector('#game')
            const tick = () => new Promise((r) => requestAnimationFrame(r))
            for (let j = 0; j < passes; j++)
              for (const [a, c] of points) {
                Object.assign(player, {
                  x: x + a * dz + c * dx,
                  y: y + 6,
                  z: z - a * dx + c * dz,
                  pitch: Math.PI / 2,
                })
                canvas.dispatchEvent(new MouseEvent('mousedown', { button: 0 }))
                document.dispatchEvent(new MouseEvent('mouseup', { button: 0 }))
                while (patches.busy) await tick()
              }
          },
          { site, passes, points },
        )
      }
      const rows = (aa, cc) => cc.flatMap((c) => aa.map((a) => [a, c]))
      if (ridge) {
        console.log('ridge', site)
        await clear(2, rows([-5, -3, -1, 1], [-4, -2, 0]))
        await reveal('lip', [angle])
        await clear(6, rows([-5, -3, -1, 1, 3, 5], [-6, -4, -2, 0, 2]))
        await clear(4, rows([-2, 3.5], [-12, -10, -8, -6]))
        await reveal('open', [
          angle,
          ['-pier', -3.4, 2.1, -5.5, 0.27, -0.07],
          ['-desk', -2.89, 1.74, 1.91, 0.2, 0.12],
          ['-case', 3.41, 1.63, -2.5, 0.82, 0.47],
          ['-bunk', 2.5, 1.74, 0.09, 0.56, 0.24],
        ])
        await key('t')
        const point = async (a, c, turn, tilt, expect) => {
          await view(a, 1.74, c, turn, tilt)
          await key('f')
          await frame()
          const prompt = page.locator('#specimen')
          console.log(expect, await prompt.textContent())
          assert.ok((await prompt.isVisible()) && (await prompt.textContent()).includes(expect))
          await key('q')
          await page.waitForSelector('body.mapping', { state: 'attached' })
        }
        const leave = async () => {
          await key('Escape')
          await lock()
          await key('f')
        }
        const panel = page.locator('#north-ridge')
        // Walk the cut into the sleeping wing and back before inspecting artifacts.
        await view(3.45, 8, -12.5, 0, 0.01)
        await key('f')
        const walkTo = async (keyName, to) => {
          await page.keyboard.down(keyName)
          try {
            await page.waitForFunction(
              ({ site, to }) => {
                const p = window.sim.player
                const c = (p.x - site.x) * site.dx + (p.z - site.z) * site.dz
                return to > 0 ? c > to : c < to
              },
              { site, to },
            )
          } finally {
            await page.keyboard.up(keyName)
          }
        }
        await walkTo('w', 0.4)
        await walkTo('s', -11)
        await key('k')
        assert.equal(await page.isVisible('#flute'), false)
        await key('f')
        await point(-1.55, 3.01, 0, 0.24, 'tracking desk')
        await photos('ridge-early')
        assert.ok(!(await panel.textContent()).includes('Eastport'))
        await leave()
        for (const [a, id] of [
          [-4.49, '04-A'],
          [4.67, '04-B'],
        ]) {
          await point(a, 3.17, 0, 0.48, id)
          await page.locator('#records [data-tablet="' + id + '"]').waitFor()
          await leave()
        }
        await point(-2, -3.06, 0, 0, 'telescope')
        await panel.getByText('Reseat the pin').click()
        await photos('ridge-helios')
        assert.match(await panel.textContent(), /Last clear exposure/)
        await leave()
        await hour(5.2)
        await point(-2, -3.06, 0, 0, 'telescope')
        assert.match(await panel.textContent(), /Live/)
        await leave()
        await hour(10.6)
        await page.evaluate(() => {
          const { book } = window.sim
          book.readTablet('PV-B')
          book.readTablet('02-C')
        })
        await point(-1.55, 3.01, 0, 0.24, 'tracking desk')
        await panel.getByText('Match the coast line', { exact: false }).click()
        await photos('ridge-destination')
        assert.ok(await page.evaluate(() => window.sim.book.ridge.eastport && !window.sim.book.ridge.flute))
        await leave()
        await point(3.45, -2.48, 0.92, 0.47, 'wooden flute')
        await photos('ridge-keepsake')
        await panel.getByText('Play flute').click()
        await page.waitForSelector('#flute:visible')
        await key('Escape')
        await lock()
        await key('k')
        await page.waitForSelector('#flute:visible')
        await key('Escape')
        await lock()
        await wait(500)
        await enter(url)
        assert.deepEqual(await page.evaluate(() => window.sim.book.ridge), {
          telescope: true,
          flute: true,
          eastport: true,
        })
        await key('u')
        await page.click('#notes-tab')
        await page.waitForSelector('#records [data-ridge=eastport]')
        await page.click('.fj-toggle')
        await page.getByRole('button', { name: 'Collection', exact: true }).click()
        await page.locator('.fj-list button').filter({ hasText: 'Child’s flute' }).click()
        await photos('ridge-journal')
        await page.locator('.fj-reader [data-ridge=flute] button').click()
        await page.waitForSelector('#flute:visible')
        assert.deepEqual(errors, [])
        console.log('North Ridge passed')
        return
      }
      if (studio) {
        await clear(2, rows([-5, -3, -1], [-6, -4, -2]))
        await reveal('shallow', [angle, ['-near', -5.7, 6.3, -10, 0.45, 0.49]])
        await clear(3, rows([-5, -3, -1], [-6, -4, -2, 0]))
        await clear(4, rows([-3.4], [-12, -10, -8, -6, -4, -2]))
        await reveal('door', [
          angle,
          ['-near', -3.44, 2.19, -7, 0.015, 0.09],
          ['-room', -3.37, 1.79, -1.19, 0.04, 0.04],
        ])
      } else if (rail) {
        await clear(2, rows([1, 3, 5, 7], [-10, -8, -6, -4]))
        await reveal('shallow', [angle, ['-sign', 2, 6, -14, 0.46, 0.43]])
        await clear(3, rows([2, 4, 6, 8], [-12, -10, -8, -6, -4, -2]))
        await clear(3, rows([4], [-18, -16, -14, -12, -10, -8, -6, -4, -2, 0]))
        await reveal('door', [
          angle,
          ['-near', 3.88, 3.94, -13, 0.11, 0.22],
          ['-aisle', 4.15, 2.22, -3.42, 0.15, 0.04],
        ])
      } else {
        await clear(1, rows([-3, -1, 1, 3], [-5, -3]))
        await reveal('shallow', [angle, ['-near', -4.8, 7.7, -10, 0.63, 0.44]])
        await clear(1, rows([-3, -1, 1, 3], [-1]))
        await clear(1, rows([-2, 0, 2], [-6, -4, -2]))
        await reveal('ribs', [angle, ['-near', -5.4, 7.55, -10.1, 0.65, 0.46]])
        await clear(2, rows([-2, 0, 2], [-8, -6, -4, -2]))
        await clear(3, rows([0], [-11, -9, -7, -5, -3, -1]))
        await reveal('door', [
          angle,
          ['-near', -1.3, 4.8, -9.4, 0.19, 0.39],
          ['-aisle', 0, 1.78, -4.58, 0, 0.03],
        ])
      }
      await key('t')
      await view(studio ? -3.4 : rail ? 4 : 0, 8, rail ? -20 : -13, 0, 0.05)
      await key('f')
      assert.ok(await page.evaluate(() => !window.sim.player.airborne))
      const walk = async (direction, end) => {
        await page.keyboard.down(direction)
        try {
          await page.waitForFunction(
            ({ site, end }) => {
              const { x, z, dx, dz } = site
              const p = window.sim.player
              const c = (p.x - x) * dx + (p.z - z) * dz
              return end > 0 ? c > end : c < end
            },
            { site, end },
            { timeout: 7500 },
          )
        } finally {
          await page.keyboard.up(direction)
          console.log(
            'Foot position',
            await page.evaluate(() => {
              const { x, y, z } = window.sim.player
              return [x, y, z]
            }),
          )
        }
      }
      await walk('w', rail ? 5 : 1)
      await walk('s', rail ? -19 : -12)
      await key('f')
      const read = async (a, c, turn, id, course) => {
        await view(a, rail ? 2.21 : 1.76, c, turn, 0.43)
        await key('f')
        await page.waitForFunction((id) => {
          const el = document.querySelector('#specimen')
          return !el.hidden && el.textContent.includes(id)
        }, id)
        await photos(sitePrefix + id + '-prompt')
        await key('q')
        await page.waitForSelector('[data-tablet="' + id + '"]')
        await photos(sitePrefix + id)
        if (id === 'PV-B') {
          const sheet = await page.locator('.contact-sheet').boundingBox()
          const log = await page.locator('#log').boundingBox()
          assert.ok(sheet.height > 80 && sheet.y + sheet.height <= log.y + log.height)
        }
        const link = page.locator('[data-tablet="' + id + '"] button')
        if (course) {
          await link.click()
          const pin = await page.evaluate(() => window.sim.book.pin)
          assert.equal(pin.label, course)
          if (id === '03-B' || id === '02-B' || id === 'PV-B') {
            const trace = await page.evaluate(
              (kind) => window.sim.region.formation.traces.find((t) => t.kind === kind),
              id === '02-B' ? 'survey' : 'observatory',
            )
            assert.deepEqual([pin.x, pin.z], [trace.x, trace.z])
          }
        } else assert.equal(await link.count(), 0)
        await key('u')
        await lock()
        await key('f')
      }
      if (studio) await read(-4.61, -0.21, 0, 'PV-A', 'Paired drains')
      if (home) {
        await read(-0.8, -1.09, -1.1, '01-A', 'Two rails')
        await read(2.26, 2.23, 0.33, '01-B', 'Broken frames')
      }
      await key('8')
      if (studio) {
        await clear(5, rows([0, 2, 4, 6], [-6, -4, -2, 0, 2]))
        await clear(4, rows([3.4], [-12, -10, -8, -6, -4, -2]))
        await clear(2, rows([-5, -3, -1, 1, 3, 5], [2, 4]))
        await clear(4, rows([-1, 1], [-12, -10, -8, -6]))
        await reveal('open', [
          angle,
          ['-front', 0, 3.85, -10.8, 0, 0.29],
          ['-room', 3.37, 1.78, -0.39, 0.02, 0.11],
          ['-desk', 3.27, 1.73, 2.12, 0.03, 0.13],
          ['-bed', -3.66, 1.74, 1.18, 0.49, 0.14],
        ])
      } else if (rail) {
        await clear(4, rows([-7, -5, -3, -1, 1], [-10, -8, -6, -4, -2, 0, 2, 4, 6, 8, 10, 12]))
        await clear(2, rows([3, 5, 7], [-2, 0, 2, 4, 6, 8, 10]))
        await reveal('open', [
          angle,
          ['-above', 14, 21, -18, -0.61, 0.77],
          ['-carriage', 2.58, 2.43, -8.5, -0.24, 0.09],
          ['-office', 4.01, 2.27, 4.46, 0.3, 0.21],
        ])
      } else {
        await clear(4, rows([-4, -2, 0, 2, 4], [-6, -4, -2, 0, 2, 4]))
        await clear(2, rows([-2, 0, 2], [-9, -7, -5, -3, -1, 1, 3]))
        await reveal('open', [
          angle,
          ['-above', -7, 13, -9, 0.67, 0.78],
          ['-inside', -0.6, 1.83, -4.15, 0.12, 0.09],
          ['-pots', 0.35, 1.73, -2.35, -0.55, 0.13],
        ])
        if (home)
          await reveal('rooms', [
            ['-kitchen', 0.25, 1.83, -3.44, -0.79, 0.19],
            ['-bed', -1.12, 1.52, 0.82, -0.68, 0.23],
            ['-garden', 1.32, 1.84, 0.92, 0.68, 0.18],
            ['-front', 1.75, 4.51, -10.45, -0.16, 0.32],
            ['-hall', 0.53, 1.71, -2.98, 0.15, 0.11],
          ])
      }
      await key('t')
      const inspect = async (kind, pose, take) => {
        await view(...pose)
        await key('f')
        await page.waitForFunction(
          () =>
            !document.querySelector('#specimen').hidden &&
            document.querySelector('#specimen').textContent.includes('Inspect'),
        )
        await photos(kind + '-object')
        await key('q')
        const card = page.locator('[data-design="' + kind + '"]')
        await card.waitFor()
        if (kind === 'routeMap') {
          const diagram = card.getByRole('img', { name: /Veyra railway/ })
          assert.ok((await diagram.boundingBox()).height > 120)
          assert.ok((await diagram.locator('circle').count()) >= 2)
        }
        await photos(kind + '-inspect')
        await card.getByText(take ? 'Collect original' : 'Record design').click()
        await lock()
        await frame()
        assert.equal(
          await page.evaluate((k) => window.sim.scene.getMeshByName('Find · ' + k).isEnabled(), kind),
          !take,
        )
        await key('f')
      }
      if (studio) {
        await view(3.4, 8, -13, 0, 0.05)
        await key('f')
        await walk('w', 1)
        await walk('s', -12)
        await key('f')
        await read(2.51, 2.36, 0, 'PV-B', 'North Ridge Observatory')
        await inspect('fieldCamera', [4.48, 1.76, 2.46, 0.08, 0.43], true)
      } else if (rail) {
        await read(6.14, -7.57, 0, '02-A')
        await read(4.24, 5.94, 0, '02-B', 'Geological Survey Station 7')
        await read(5.42, 5.96, 0, '02-C')
        await inspect('stationClock', [4.12, 2.22, -6.05, 0, -0.43], false)
        await inspect('signalLantern', [6.68, 2.22, 5.9, 0, 0.39], true)
        await inspect('routeMap', [6.54, 2.22, 1.84, 0, 0.14], false)
      } else if (home) await inspect('toyEngine', [-1.49, 1.75, 1.85, -0.55, 0.78], true)
      else {
        await read(-0.4, -2.48, -Math.PI / 2, '03-C')
        await read(0, 0.8, -Math.PI / 2, '03-A')
        await read(0, 0.8, Math.PI / 2, '03-B', 'North Ridge Observatory')
        assert.equal(await page.evaluate(() => window.sim.book.discoveries.size), 0)
        await inspect('moonveil', [0.47, 1.75, -3.11, 1.18, 0.37], false)
        await inspect('gardenRack', [0, 1.75, 3, 0, 0.48], true)
        if (garden) {
          await view(-0.42, 1.74, 2.44, -Math.PI / 2, 0.39)
          await key('f')
          await page.waitForSelector('#specimen:text("Recover Moonveil seeds")')
          await photos('seeds')
          await key('q')
          await frame()
          assert.equal(await page.evaluate(() => window.sim.book.moonveil.growth), 0)
          await key('f')
        }
      }
      await key('b')
      await key('Tab')
      await page.locator('#object-groups').getByText('Discoveries').click()
      assert.deepEqual(
        await page
          .locator('#options [data-piece]:visible')
          .evaluateAll((els) => els.map((el) => el.dataset.piece)),
        studio
          ? ['fieldCamera']
          : rail
            ? ['stationClock', 'signalLantern', 'routeMap']
            : home
              ? ['toyEngine']
              : ['moonveil', 'gardenRack'],
      )
      await photos(sitePrefix + 'discoveries')
      if (home) {
        // Provide a clear test deck away from the ruin and place through the live builder.
        await page.evaluate(async ({ x, y, z }) => {
          const { part } = await import('/src/build/parts.ts')
          window.project.edit([], [part('floor', x + 22, y + 10, z)])
        }, site)
        await page.click('[data-piece="toyEngine"]')
        await lock()
        for (const offset of [0, 1]) {
          await pose(x + 22 + offset, y + 13, z, 0, Math.PI / 2)
          await frame()
          await key('Enter')
          await frame()
        }
        const ids = await page.evaluate(() =>
          window.project.parts.filter((p) => p.kind === 'toyEngine').map((p) => p.id),
        )
        assert.equal(ids.length, 2)
        assert.equal(ids[0], 'original:toyEngine')
        assert.notEqual(ids[0], ids[1])
        await page.waitForFunction(() => window.sim.build.saveStatus === 'Saved')
      }
      if (garden) {
        // Exercise placement and sowing with the saved design on a clear test deck.
        await page.evaluate(async ({ x, y, z }) => {
          const { part } = await import('/src/build/parts.ts')
          window.project.edit([], [part('floor', x + 22, y + 10, z)])
        }, site)
        await page.click('[data-piece="moonveil"]')
        await lock()
        await pose(x + 22, y + 13, z, 0, Math.PI / 2)
        await key('Enter')
        await frame()
        await key('b')
        const pot = await page.evaluate(() => window.project.parts.find((p) => p.kind === 'moonveil'))
        assert.ok(pot)
        await pose(pot.x, pot.y + 1.76, pot.z - 1.32, 0, 0.68)
        await key('f')
        await page.waitForSelector('#specimen:text("Sow Moonveil seeds")')
        await key('q')
        await frame()
        assert.equal(await page.evaluate(() => window.sim.book.moonveil.pot), pot.id)
        await page.evaluate(async ({ x, y, z }) => {
          const { part } = await import('/src/build/parts.ts')
          window.project.edit([], [part('floor', x + 22, y + 13.3, z)])
        }, site)
        await page.waitForFunction(() => window.sim.book.moonveil.growth > 0)
        await key('u')
        await page.click('.fj-toggle')
        const tab = (label) => page.locator('#field-journal nav').getByText(label, { exact: true }).click()
        await tab('People')
        await photos('journal-people')
        await tab('Archive')
        await page.locator('.fj-list button').filter({ hasText: 'Growth anomaly' }).click()
        await tab('Timeline')
        assert.match(await page.locator('.fj-list button').first().textContent(), /Moonveil/)
        await tab('Collection')
        await photos('journal-garden')
        await key('u')
        await lock()
        await key('f')
        await pose(pot.x + 0.43, pot.y + 1.35, pot.z - 1.29, -0.32, 0.45)
        await key('p')
        await page.waitForFunction(() => window.sim.book.moonveil.growth >= 20, null, { timeout: 40000 })
        await photos('shoot')
        await page.waitForFunction(() => window.sim.book.moonveil.growth === 45, null, { timeout: 55000 })
        await photos('bud')
        await hour(21)
        await wait(1000)
        await page.waitForFunction(
          () =>
            window.sim.book.moonveil.flowered &&
            window.sim.scene.getMeshByName('Moonveil · blossom').isEnabled(),
        )
        await photos('bloom')
        await key('p')
        await key('u')
        await page.click('.fj-toggle')
        await tab('Collection')
        await page.locator('.fj-flower svg').waitFor()
        await photos('first-bloom')
        await key('u')
        await lock()
        await page.waitForFunction(
          () => window.sim.build.saveStatus === 'Saved' && window.sim.book.storage === 'Saved locally',
        )
      }
      assert.ok((await top()) < floor + 0.2)
      await page.waitForFunction(() => window.sim.store.status === 'Saved locally')
      const low = await top()
      await enter(url + '&hour=10.6')
      await ready()
      assert.equal(await page.evaluate(() => window.sim.player.structures.digSites.length), 5)
      if (garden) assert.ok(await page.evaluate(() => window.sim.book.moonveil.flowered))
      const records = studio
        ? ['PV-A', 'PV-B']
        : rail
          ? ['02-A', '02-B', '02-C']
          : home
            ? ['01-A', '01-B']
            : ['03-C', '03-A', '03-B']
      assert.deepEqual(await page.evaluate(() => [...window.sim.book.tablets]), records)
      assert.equal(await top(), low)
      assert.deepEqual(
        await page.evaluate(() => [...window.sim.book.discoveries]),
        studio
          ? [['fieldCamera', true]]
          : rail
            ? [
                ['stationClock', false],
                ['signalLantern', true],
                ['routeMap', false],
              ]
            : home
              ? [['toyEngine', true]]
              : [
                  ['moonveil', false],
                  ['gardenRack', true],
                ],
      )
      page.setDefaultTimeout(30000)
      await key('h')
      await page.click('#manage-worlds')
      await page.click('#wm-restart')
      await page.fill('#wm-edit', 'RESET')
      await photos('reset-confirm')
      await Promise.all([page.waitForEvent('domcontentloaded', { timeout: 60000 }), page.click('#wm-accept')])
      await page.waitForSelector('body.ready', { state: 'attached', timeout: 60000 })
      await ready()
      assert.equal(await top(), before)
      if (garden) assert.equal(await page.evaluate(() => window.sim.book.moonveil), undefined)
      assert.equal(await page.evaluate(() => window.sim.book.discoveries.size), 0)
      assert.equal(await page.evaluate(() => window.sim.book.tablets.size), 0)
      assert.equal(await page.evaluate(() => window.project.parts.length), 0)
      await page.click('#open-worlds')
      await page.click('[data-list="backups"]')
      await page.waitForSelector('#wm-open:text("Restore as new world")')
      await page.click('#wm-open')
      await page.waitForSelector('#wm-open:text("Explore world")')
      await page.click('#wm-open')
      await page.waitForURL(/slot=/)
      await page.waitForSelector('body.ready', { state: 'attached', timeout: 60000 })
      await ready()
      assert.equal(await top(), low)
      assert.equal(
        await page.evaluate(() => window.sim.book.discoveries.size),
        rail ? 3 : home || studio ? 1 : 2,
      )
      assert.deepEqual(await page.evaluate(() => [...window.sim.book.tablets]), records)
      if (garden) assert.ok(await page.evaluate(() => window.sim.book.moonveil.flowered))
      if (home) assert.equal(await page.evaluate(() => window.project.parts.length), 3)
      assert.deepEqual(errors, [])
      console.log('Excavation saved and reloaded', site)
      return
    }
    const parts = () => page.evaluate(() => window.project.parts)
    await enter(url.replace(world, 'aether'))
    await key('h')
    await page.selectOption('#world', world)
    await page.selectOption('#terrain-type', terrain)
    await page.fill('#world-seed', '   Ghost  Δ  ')
    await page.click('#share-world')
    const link = new URL(await page.evaluate(() => window.link))
    assert.deepEqual(Object.fromEntries(link.searchParams), {
      world,
      type: terrain.toLowerCase(),
      seed: 'Ghost Δ',
    })
    await page.fill('#world-seed', '+071403')
    await photos('settings')
    await Promise.all([
      page.waitForURL((u) => u.searchParams.get('world') === world),
      page.click('#generator button[type=submit]'),
    ])
    await page.waitForSelector('body.ready', { state: 'attached', timeout: 60000 })
    await page.click('#play')
    await lock()
    const plan = await page.evaluate(() => window.sim.region.formation)
    assert.equal(plan.recipe.seed, '71403')
    assert.equal(plan.recipe.type, terrain)
    assert.equal(await page.evaluate(() => window.sim.engine.isWebGPU), !gl)
    await key('u')
    await photos('atlas')
    if (veyra) {
      assert.equal(plan.traces.length, 15)
      for (const kind of ['home', 'rail', 'glasshouse', 'road', 'studio', 'observatory']) {
        await page.click('[data-trace="' + kind + '"]')
        const spot = plan.traces.find((t) => t.kind === kind)
        const pin = await page.evaluate(() => window.sim.book.pin)
        assert.equal(pin.x, spot.x)
        assert.equal(pin.z, spot.z)
      }
    }
    await page.click('[data-survey="4"]')
    await page.click('#clear-pin')
    await key('u')
    await lock()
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

    await hour(9.7)
    if (traces) {
      console.table(plan.traces)
      const visit = async (kind, a, b, c, aim, tilt, suffix = '') => {
        const { x, y, z, dx, dz } = plan.traces.find((t) => t.kind === kind)
        await show(
          kind + suffix,
          x + a * dz + c * dx,
          y + b,
          z - a * dx + c * dz,
          Math.atan2(dx, dz) + aim,
          tilt,
        )
      }
      await visit('road', -4, 4, -21, 0.42, 0.12)
      await visit('road', -35, 46, -48, 0.4, 0.36, '-above')
      await visit('road', -2, 2.1, -11, 0.52, 0.03, '-edge')
      await visit('road', -125, 126, 137, 1.57, 0.66, '-crossing')
      await visit('across', 10, 8, -22, -0.54, 0.26)
      await visit('home', -4, 3.5, -8, 0.36, 0.3)
      await visit('rail', -2, 3, -14, 0.2, 0.14)
      await visit('glasshouse', -4, 3.6, -11, 0.35, 0.19)
      await visit('monitor', 0, -19, -8, 0, -1.02)
      await visit('observatory', -6, 5, -15, 0.37, 0.13)
      await visit('atlas', -2, 9, -6, 0.19, 0.82, '-vents')
      assert.deepEqual(errors, [])
      return
    }
    await show('overview', -688, 889, -1960, 0.29, 0.5)
    await pacing('overflight', 0.3)
    await pacing('return', -0.3)
    if (veyra) {
      await show('valley', -460, 290, -1030, 0.42, 0.25)
      await show('meadow', 65, 156, 601, 0.87, 0.22)
      await show('fracture', 1360, 456, 432, -0.66, 0.49)
    }
    const arch = plan.portals[0],
      cave = plan.portals[1]
    await show('arch', arch.x - 7, arch.y + 6, arch.z - 47, 0.18, -0.04)
    await show('cave', cave.x, cave.y + 2, cave.z - 44, 0, 0.015)
    const t = plan.ancients[1]
    await show('elder', t.x + 47, t.y + 46, t.z - 121, -0.36, -0.145)
    await pacing('ancient')
    await show('limbs', t.x + 16, t.y + 4, t.z - 18, -0.7, -1.04)
    await pose(t.x, t.y + 31, t.z - 18, 0, 0.04)
    await key('b')
    await key('3')
    await wait(500)
    await photos('joint')
    console.log('bough', await page.locator('#fit').textContent())
    assert.match(await page.locator('#fit').textContent(), /Elder bough.*Ready/)
    await key('Enter')
    await page.waitForFunction(() => window.project.parts.some((p) => p.kind === 'platform'))
    await save()
    await key('b')
    await show('platform', t.x + 9, t.y + 38, t.z - 15, -0.66, 0.56)
    const { x, y, z } = plan.landing[0]
    await pose(x, y + 6, z, 0, 1.48)
    await key('b')
    await key('1')
    await wait(450)
    assert.match(await page.locator('#fit').textContent(), /Ready/)
    await key('Enter')
    await page.waitForFunction(() => window.project.parts.length === 2)
    assert.deepEqual(
      (await parts()).map((p) => p.kind),
      ['platform', 'foundation'],
    )
    await save()
    await key('b')
    // Fill a piece of the natural tunnel and preserve the rest of the void.
    const inside = () => page.evaluate(({ x, y, z }) => window.sim.store.mine.value(x, y + 3, z), cave)
    assert.ok((await inside()) > 0)
    await page.evaluate((p) => {
      const { store } = window.sim
      store.mine.stamp({ ...p, y: p.y + 3 }, 3, true)
      store.mine.finish()
      store.save(true)
    }, cave)
    await page.waitForFunction(() => window.sim.store.status === 'Saved locally')
    assert.ok((await inside()) < 0)
    await enter()
    assert.deepEqual(
      (await parts()).map((p) => p.kind),
      ['platform', 'foundation'],
    )
    assert.ok((await inside()) < 0)
    assert.deepEqual(await page.evaluate(() => window.sim.region.formation), plan)
    assert.ok(await page.evaluate(({ x, y, z }) => window.sim.store.mine.value(x, y + 3, z) > 0, arch))
    await enter(url.replace('71403', 'Ghost%20%CE%94'))
    assert.equal((await parts()).length, 0)
    const other = await page.evaluate(() => window.sim.region.formation)
    assert.equal(other.recipe.seed, 'Ghost Δ')
    assert.notDeepEqual(other.lakes, plan.lakes)
    await key('u')
    await photos('other')
    await key('u')
    await lock()
    await key('e')
    await page.waitForFunction(() => window.sim.aircraft.occupied)
    await page.keyboard.down('Space')
    await page.waitForFunction(() => window.sim.aircraft.agl > 5)
    await page.keyboard.up('Space')
    await page.keyboard.down('w')
    await page.waitForFunction(() => window.sim.aircraft.z < -1510, undefined, { timeout: 16000 })
    await page.keyboard.up('w')
    await photos('departure')
    // Reposition only for the final approach, with normal contact and landing logic.
    await page.evaluate(({ x, y, z }) => {
      const a = window.sim.aircraft
      Object.assign(a, { x, y: y + 4, z, holdY: y + 4, vx: 0, vy: 0, vz: 0, grounded: false })
      a.terrain()
    }, other.landing[1])
    await wait(500)
    await key('g')
    await page.waitForFunction(() => window.sim.aircraft.grounded, undefined, { timeout: 10000 })
    await key('e')
    await wait(400)
    assert.ok(
      await page.evaluate(
        (y) => !window.sim.aircraft.occupied && Math.abs(window.sim.player.y - y - 1.73) < 0.15,
        other.landing[1].y,
      ),
    )
    await photos('landed')
    if (!gl && !veyra)
      for (const type of ['continental', 'fractured', 'caldera', 'highlands', 'verdant', 'mineral']) {
        await enter(url.replace('archipelago', type))
        const survey = await page.evaluate(() => window.sim.region.formation)
        assert.equal(survey.recipe.type.toLowerCase(), type)
        assert.equal((await parts()).length, 0)
        await key('u')
        await photos(type + '-atlas')
        await key('u')
        await lock()
        await key('f')
        await hour(10)
        if (type === 'caldera') await show(type, 170, 1120, -1170, -0.25, 0.72)
        else await show(type, -688, 889, -1960, 0.29, 0.5)
        if (type === 'mineral') {
          const q = survey.gardens[0]
          await show('garden', q.x + 9, q.y + 19, q.z - 47, -0.16, 0.31)
        }
      }
    await key('h')
    await Promise.all([page.waitForURL(/world=kestrel/), page.selectOption('#world', 'kestrel')])
    await page.waitForSelector('body.ready', { state: 'attached', timeout: 60000 })
    assert.equal(await page.evaluate(() => window.sim.region.keel), undefined)
    assert.equal(await page.evaluate(() => window.sim.region.seed), 71403)
    assert.equal((await parts()).length, 0)
    assert.deepEqual(errors, [])
    console.log('passed')
  } catch (e) {
    console.log(
      await page
        .locator('#operate')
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
  await vite.close()
}
