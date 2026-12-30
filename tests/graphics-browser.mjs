import assert from 'node:assert/strict'
import { lamps, litCave, outpost } from './dense-fixture.mjs'

function menu({ page, key }) {
  return {
    async open() {
      await key('h')
      await page.click('#tune-graphics')
    },
    async resume() {
      await page.click('#graphics-resume')
      await page.waitForSelector('body.locked', { state: 'attached' })
    },
    select: (field, value) => page.selectOption('#gfx-' + field, String(value)),
    slide: (field, value) => page.fill('#gfx-' + field, String(value)),
    preset: (value) => page.selectOption('#graphics-preset', value),
  }
}

// Same pose, clock and per-frame yaw increments as 5A isolate. Every change goes
// through the shipping controls, including the two one-click comparisons.
export async function views(api) {
  const { page, pose, bench, shot } = api
  const { open, resume, preset, slide, select } = menu(api)
  const grove = () => pose(-244, 82, -632, 0.24, 0.19, 15.75)
  async function sample(name, quality, edit, motion = 'pan') {
    await open()
    await preset(quality)
    if (edit) await edit()
    await grove()
    await resume()
    const data = await bench(name, motion)
    await shot(name)
    return data
  }
  const b = await sample('balanced', 'balanced')
  // The pan faces open water. Check full trees toward land separately,
  // at the same pose, without changing the measured pan.
  async function inland() {
    await pose(-244, 82, -632, Math.PI, 0.19)
    await api.wait(400)
    return page.evaluate(() => {
      const { scene, env } = window.sim
      return scene.meshes
        .filter(
          (m) =>
            m.material === env.trees &&
            m.isEnabled() &&
            !m.name.startsWith('shadow ') &&
            !m.name.startsWith('canopy '),
        )
        .reduce((n, m) => n + m.thinInstanceCount, 0)
    })
  }
  const balancedInland = await inland()
  await sample('economy', 'economy')
  const u = await sample('ultra', 'ultra')
  const n = await sample('ultra-native', 'balanced', () => page.click('#native-ultra'))
  assert.deepEqual(n.detail, u.detail)
  assert.deepEqual(n.buffer, b.buffer)
  const long = await sample('long-views', 'balanced', () => page.click('#long-views'))
  assert.equal(long.detail.tiles, u.detail.tiles)
  assert.equal(long.detail.trees, b.detail.trees)
  assert.equal(long.detail.casters, b.detail.casters)
  assert.equal(long.detail.middle, b.detail.middle)
  assert.equal(long.detail.herbs, b.detail.herbs)
  assert.deepEqual(long.buffer, b.buffer)
  const trees = await sample('trees', 'balanced', () => slide('trees', 135))
  assert.equal(trees.detail.trees, u.detail.trees)
  assert.equal(trees.detail.middle, u.detail.middle)
  assert.equal(trees.detail.casters, u.detail.casters)
  assert.ok(trees.detail.casters > b.detail.casters)
  const extendedInland = await inland()
  console.log('Full trees facing inland', balancedInland, extendedInland)
  assert.ok(extendedInland > balancedInland)
  await sample('canopy', 'balanced', () => select('canopy', 400))
  const short = await sample('grass-reach', 'balanced', () => slide('grassRange', 25))
  assert.ok(short.detail.herbs < b.detail.herbs)
  const sparse = await sample('density', 'balanced', () => slide('density', 50))
  assert.ok(sparse.detail.herbs < b.detail.herbs)
  await sample('sky', 'balanced', () => select('water', 0))
  await sample('shadow-default', 'balanced', null, 'refresh')
  await sample('shadow-reach', 'balanced', () => slide('shadowRange', 120), 'refresh')
  await sample('shadow-map', 'balanced', () => select('shadow', 2048), 'refresh')
  await sample('balanced-repeat', 'balanced')
  for (const level of [1, 0]) {
    await open()
    await select('atmosphere', level)
    await pose(-479, 6.9, -351, -0.82, -0.26, 22)
    await resume()
    const name = level ? 'night-full' : 'night-light'
    await bench(name)
    await shot(name)
  }
}

export async function lightLevels(api) {
  const { page, pose, bench, shot } = api
  const { open, resume, select } = menu(api)
  await page.evaluate(outpost)
  await page.evaluate(lamps)
  await page.evaluate(litCave)
  await page.waitForFunction(() => !window.sim.patches.busy)
  for (const [index, level] of [28, 12, 20, 28].entries()) {
    await open()
    await select('lights', level)
    await pose(-646, 39.73, -821, 0, 0)
    await resume()
    const name = 'cave-' + level + (index === 3 ? '-repeat' : '')
    const data = await bench(name)
    await shot(name)
    assert.equal(data.build, 735)
    const active = parseInt(data.lights)
    assert.ok(active >= level && active <= level + 4, data.lights)
    // Four transient slots can still be fading at the end of the pan.
    await page.waitForFunction((level) => window.sim.build.lights === level + ' / 140 powered', level, {
      timeout: 4000,
    })
  }
}

export async function graphics(api) {
  const { page, pose, key, wait, shot } = api
  const { open, resume, preset, slide, select } = menu(api)
  await pose(-244, 82, -632, 0.24, 0.19, 15.75)
  await wait(1300)
  await open()
  await preset('ultra')
  await wait(900)
  await shot('panel')
  assert.match(await page.innerText('#graphics-cost'), /38% more/)
  await page.click('#long-views')
  assert.equal(await page.inputValue('#gfx-terrain'), '135')
  assert.equal(await page.inputValue('#gfx-trees'), '100')
  assert.equal(await page.inputValue('#gfx-scale'), '1')
  await wait(850)
  await shot('long-panel')
  const size = page.viewportSize()
  await page.setViewportSize({ width: 1280, height: 720 })
  await page.locator('#gfx-cap').scrollIntoViewIfNeeded()
  await wait(550)
  await shot('compact')
  assert.ok(await page.locator('aside').evaluate((e) => e.scrollWidth <= e.clientWidth))
  await page.setViewportSize(size)
  const contacts = () =>
    page.evaluate(() => {
      const { player } = window.sim
      const result = []
      player.contacts.nearby(player.x, player.z, (o) => result.push([o.x, o.y, o.z]), 12)
      return result
    })
  const initial = await contacts()
  assert.ok(initial.length)
  await slide('trees', 55)
  await slide('grassRange', 65)
  await slide('density', 0)
  await select('canopy', 800)
  await select('shadow', 1024)
  await slide('shadowRange', 120)
  await select('atmosphere', 0)
  await select('water', 0)
  await select('lights', 12)
  await select('adaptive', 2)
  await select('cap', 30)
  await wait(600)
  assert.deepEqual(await contacts(), initial)
  const targets = () =>
    page.evaluate(() => window.sim.scene.customRenderTargets.map((t) => [t.name, t.getSize().width]))
  const sky = [['canopy shadows', 1024]]
  assert.deepEqual(await targets(), sky)
  await preset('ultra')
  await wait(400)
  assert.deepEqual(await targets(), [
    ['canopy shadows', 2048],
    ['specular lake', 1280],
  ])
  await preset('custom')
  await wait(400)
  assert.deepEqual(await targets(), sky)
  await resume()
  const rate = await page.evaluate(async () => {
    const { engine } = window.sim
    const start = performance.now(),
      f = engine.frameId
    await new Promise((resolve) => setTimeout(resolve, 4200))
    return [((engine.frameId - f) * 1000) / (performance.now() - start), engine.getHardwareScalingLevel()]
  })
  console.log('30 FPS cap', rate)
  assert.ok(rate[0] <= 31 && rate[0] > 0)
  if (rate[0] > 28) assert.equal(rate[1], 1)
  await pose(-417, 6, -324, 1.38, 0.1, 16, 'Rain')
  await wait(1200)
  await shot('sky-rain')
  await pose(-417, 6, -324, 1.38, 0.1, 22, 'Clear')
  await wait(1400)
  await shot('sky-night')
  await page.evaluate(lamps)
  await page.waitForFunction(() => window.sim.build.count === 65 && window.sim.build.saveStatus === 'Saved')
  const saved = () => page.evaluate(() => window.project.parts.map((p) => p.id))
  const parts = await saved()
  await page.reload({ waitUntil: 'domcontentloaded' })
  await page.waitForSelector('body.ready', { state: 'attached', timeout: 90000 })
  assert.deepEqual(await saved(), parts)
  assert.deepEqual(await targets(), sky)
  assert.equal(await page.inputValue('#quality'), 'custom')
  assert.equal(await page.inputValue('#gfx-cap'), '30')
  assert.equal(await page.inputValue('#gfx-density'), '0')
  assert.equal(await page.inputValue('#gfx-trees'), '55')
  await open()
  await page.click('#graphics-reset')
  await wait(400)
  assert.deepEqual(await targets(), [
    ['canopy shadows', 1536],
    ['specular lake', 896],
  ])
  assert.equal(await page.inputValue('#quality'), 'balanced')
  assert.equal(await page.inputValue('#gfx-adaptive'), '1')
  assert.equal(await page.evaluate(() => window.sim.engine.maxFPS), undefined)
  assert.deepEqual(await saved(), parts)
  await page.click('#graphics-back')
  await page.selectOption('#resolution', 'native')
  await key('Escape')
  assert.ok(!(await page.isVisible('aside')))
  await key('f')
  await open()
  await page.click('#native-ultra')
  await select('scale', 0.8)
  await select('adaptive', 2)
  await select('shadow', 3072)
  await slide('terrain', 180)
  await slide('trees', 180)
  await slide('density', 150)
  await pose(-244, 82, -632, 0.24, 0.19, 15.75)
  await resume()
  await wait(900)
  assert.equal(await page.evaluate(() => window.sim.engine.getHardwareScalingLevel()), 0.8)
  await page.evaluate(async () => {
    const { player } = window.sim
    const until = performance.now() + 6800
    while (performance.now() < until) {
      player.yaw += 0.001
      await new Promise(requestAnimationFrame)
    }
  })
  console.log('Adaptive peak load', await page.evaluate(() => window.sim.engine.getHardwareScalingLevel()))
  await open()
  await select('adaptive', 0)
  await wait(500)
  assert.equal(await page.evaluate(() => window.sim.engine.getHardwareScalingLevel()), 0.8)
  await page.click('#graphics-reset')
  await resume()
}
