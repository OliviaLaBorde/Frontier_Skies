import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { gunzipSync } from 'node:zlib'
import { outpost, lamps, litCave } from './dense-fixture.mjs'

export async function sites({ page, pose, bench, shot, wait, audit }) {
  await pose(180, 6, 590, 0, 0.03)
  await page.evaluate(outpost)
  await page.evaluate(lamps)
  const capture = async (name, motion = 'pan') => {
    const r = await bench(name, motion)
    await shot(name)
    return r
  }
  const approach = await capture('approach', 'approach')
  assert.equal(approach.build, 700)
  await pose(161, 8, 745, 0.32, 0.08, 20)
  await capture('coast')
  await pose(180, 4.73, 791, Math.PI, 0.1)
  await capture('interior')
  await page.evaluate(litCave)
  await page.waitForFunction(() => !window.sim.patches.busy)
  const cave = () => pose(-646, 39.73, -821, 0, 0)
  await cave()
  const pan = await capture('cave')
  assert.equal(pan.build, 735)
  assert.match(pan.lights, /140 powered/)
  assert.ok(pan.shelter > 0.99)
  // Compare full fixture cost with the exact same meshes and no powered lights.
  await page.evaluate(() => {
    const r = window.siteView.rig
    r.preview(r.lights.map((p) => ({ ...p, active: false })))
  })
  await cave()
  const dark = await capture('unlit')
  assert.match(dark.lights, /0 powered/)
  await page.evaluate(() => window.siteView.rig.preview())
  await cave()
  await capture('repeat')
  for (const d of [190, 260, 330]) {
    await pose(-646, 40, -815 - d, 0, 0)
    await wait(500)
    const count = await page.evaluate(() => window.siteView.rig.count)
    console.log('Cave fixtures at', d, count)
    assert.equal(count > 0, d < 320)
  }
  if (audit) await edits({ page, pose, shot, wait })
}
async function edits({ page, pose, shot, wait }) {
  const slider = await page.evaluate(() =>
    window.project.parts.find((p) => p.kind === 'slider' && Math.abs(p.x - 180) < 8),
  )
  await pose(slider.x, slider.y + 1.6, slider.z + 3, Math.PI, 0)
  await wait(1000)
  const door = await page.evaluate(async (id) => {
    const {
      project,
      sim: { scene, profile },
    } = window
    const staticMeshes = scene.meshes.filter((m) => m.name.startsWith('outpost '))
    const p = project.parts.find((v) => v.id === id)
    const pane = () =>
      scene.meshes
        .filter((m) => m.name.startsWith('moving glass '))
        .flatMap((m) => Array.from(m.getVerticesData('position')))
        .filter((x, i, a) => i % 3 === 0 && Math.abs(x - p.x) < 3 && Math.abs(a[i + 2] - p.z) < 0.5)
    const closed = pane()
    profile.clear()
    project.edit([p], [{ ...p, active: true }], false)
    await new Promise((resolve) => setTimeout(resolve, 850))
    const cost = Math.max(...profile.history().map((v) => v.build))
    const opened = pane()
    return {
      replaced: staticMeshes.filter((m) => m.isDisposed()).length,
      closed: closed.length,
      opened: opened.length,
      travel: Math.max(...opened) - Math.max(...closed),
      cost,
    }
  }, slider.id)
  console.log('Slider edit', door)
  assert.equal(door.closed, door.opened)
  assert.ok(Math.abs(door.travel - 0.96) < 0.001)
  assert.equal(door.replaced, 0)
  await shot('slider-open')
  await pose(-646, 39.73, -821, 0, 0)
  await wait(800)
  const changes = await page.evaluate(async () => {
    const { scene } = window.sim,
      { rig } = window.siteView
    const { part } = await import('/src/build/parts.ts')
    const batch = (k) =>
      scene.meshes.filter((m) => m.name.startsWith('repeated ') && m.name.includes('/' + k + '/'))
    const lamps = batch('floorLamp')
    const colors = lamps.flatMap((m) => {
      const data = m.getVertexBuffer('instanceColor').getData()
      return Array.from({ length: m.thinInstanceCount }, (_, i) => data[4 * i] + 256 * data[4 * i + 1])
    })
    const focus = rig.lights.find((p) => p.x === -646 && p.z === -815)
    const offset = rig.indices.get(focus.id) * 4
    const before = rig.palette.slice()
    rig.preview([{ ...focus, active: false }])
    const diff = rig.palette.reduce((n, c, i) => n + +(before[i] !== c && (i < offset || i >= offset + 4)), 0)
    const dark = rig.palette[offset]
    rig.preview()
    const counts = []
    const record = async () => {
      await new Promise(requestAnimationFrame)
      await new Promise(requestAnimationFrame)
      counts.push(
        batch('chair')
          .filter((m) => m.name.startsWith('repeated -11/1/-13/'))
          .reduce((n, m) => n + m.thinInstanceCount, 0),
      )
    }
    const project = window.project
    project.edit(
      [],
      Array.from({ length: 8 }, (_, i) => ({ ...part('chair', -652 + i, 38, -811), angle: i * 10 })),
    )
    await record()
    project.edit([project.parts.at(-1)], [])
    await record()
    project.reverse(false, () => true)
    await record()
    project.reverse(false, () => true)
    await record()
    return { counts, diff, dark, on: before[offset], lenses: colors.length, unique: new Set(colors).size }
  })
  console.log('Batch and palette edits', changes)
  assert.deepEqual(changes.counts, [8, 0, 8, 0])
  assert.ok(changes.on > 0 && changes.diff === 0 && changes.dark === 0)
  assert.ok(changes.lenses >= 80 && changes.unique === changes.lenses)
  const outside = async (yaw, pitch, name) => {
    await pose(-646, 39.73, -821, yaw, pitch)
    await wait(500)
    await shot(name)
    return page.evaluate(() => {
      const { scene, env } = window.sim
      const { data, length } = scene.getActiveMeshCandidates()
      return data.slice(0, length).some((m) => env.outdoors.has(m))
    })
  }
  assert.equal(await outside(0, -0.8, 'sealed'), false)
  await page.evaluate(async () => {
    const {
      patches,
      store: { mine },
    } = window.sim
    const { ground } = await import('/src/world/field.ts')
    const x = -646,
      z = -810
    for (let y = 43; y <= ground(mine.h, x, z) + 5; y += 4) mine.stamp({ x, y, z }, 4, false)
    mine.finish()
    patches.update(mine.undo.at(-1).bounds)
  })
  await page.waitForFunction(() => !window.sim.patches.busy)
  assert.equal(await outside(0, -0.8, 'opening'), true)
  assert.equal(await outside(Math.PI, 0, 'away'), false)
  await page.evaluate(() => {
    const {
      patches,
      store: { mine },
    } = window.sim
    const b = mine.undo.at(-1).bounds
    mine.reverse(false, () => true)
    patches.update(b)
  })
  await page.waitForFunction(() => !window.sim.patches.busy)
  assert.equal(await outside(0, -0.8, 'closed'), false)
  // Unlike the distance-only probes above, open an actual line of sight
  // for a visual check. Pick the axis with the most cover in this seed.
  const [dx, dz] = await page.evaluate(async () => {
    const {
      patches,
      store: { mine },
    } = window.sim
    const { ground } = await import('/src/world/field.ts')
    const cover = ([x, z]) =>
      Math.min(...Array.from({ length: 100 }, (_, i) => ground(mine.h, -646 + x * i * 2, -815 + z * i * 2)))
    const [dx, dz] = [
      [0, -1],
      [1, 0],
      [0, 1],
      [-1, 0],
    ].sort((a, b) => cover(b) - cover(a))[0]
    for (let d = 6; d <= 192; d += 4) mine.stamp({ x: -646 + d * dx, y: 41, z: -815 + d * dz }, 5, false, 38)
    mine.finish()
    patches.update(mine.undo.at(-1).bounds)
    return [dx, dz]
  })
  await page.waitForFunction(() => !window.sim.patches.busy)
  await pose(-646 + 190 * dx, 40, -815 + 190 * dz, Math.atan2(-dx, -dz), 0)
  await wait(1200)
  assert.ok(await page.evaluate(() => window.siteView.rig.count >= 28))
  await shot('tunnel')
  await page.evaluate(() => {
    const r = window.siteView.rig
    r.preview(r.lights.map((p) => ({ ...p, active: false })))
  })
  await wait(600)
  await shot('tunnel-dark')
}
export async function paintCost({ page, pose, bench, shot }) {
  const file = new URL('./fixtures/seven-lights.frontier.json.gz', import.meta.url)
  const cave = await page.evaluate(() => window.sim.region.formation.portals[1])
  const reset = () => pose(cave.x, cave.y + 2, cave.z - 16, 0, -0.08, 22)
  await reset()
  await bench('bare')
  await shot('bare')
  await page.evaluate(
    async (source) => {
      const { store, env } = window.sim
      const { importFile } = await import('/src/worlds/archive.ts')
      const review = await importFile(new Blob([source]))
      store.landscape.load(review.changes.paint)
      env.luminous(store.landscape.lumen)
      if (!store.landscape.lumen.size) throw Error('Missing paint')
    },
    gunzipSync(readFileSync(file)).toString('utf8'),
  )
  await reset()
  const seven = await bench('seven')
  assert.match(seven.lights, /0 powered/)
  await shot('seven')
}
