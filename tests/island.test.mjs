import test from 'node:test'
import assert from 'node:assert/strict'
import { SIZE, ground } from '../src/world/field.ts'
import { suspend, rimApron, rimLevel, abyss, keels, seam } from '../src/world/island.ts'
import { tileData } from '../src/world/mesh.ts'
import { gridTile, priority } from '../src/world/streaming.ts'
import { treeViews, canopyReach } from '../src/render/forest.ts'
import { lakeCoverage } from '../src/render/lakeCoverage.ts'
import { Explorer } from '../src/sim/explorer.ts'
import { Mine, column, mines } from '../src/terraform/mine.ts'
import { meshSection } from '../src/terraform/volume.ts'
import { enclosures, hiddenExterior } from '../src/terraform/enclosure.ts'
import { ResolutionBudget } from '../src/render/response.ts'

const flat = (y) => new Float32Array(SIZE * SIZE).fill(y)
test('only hide outside a finished excavation when every possible exit is out of view', () => {
  const mine = new Mine(flat(60)),
    rooms = enclosures(mine)
  const install = () => {
    mine.installed.clear()
    for (const id of mine.columns.keys()) {
      const s = mine.section(id)
      if (s) mine.installed.set(id, meshSection(s))
    }
    rooms.invalidate()
  }
  mine.stamp({ x: 4, y: 42, z: 4 }, 10, false, 38)
  mine.finish()
  install()
  assert.equal(rooms.at(4, 65, 4), null)
  assert.equal(rooms.at(4, 35, 4), null)
  assert.equal(hiddenExterior(rooms.at(4, 40, 4), []), true)
  for (let y = 42; y <= 62; y += 4) mine.stamp({ x: 12, y, z: 4 }, 3, false)
  mine.finish()
  install()
  const room = rooms.at(4, 40, 4)
  assert.equal(hiddenExterior(room, []), false)
  assert.equal(hiddenExterior(room, [{ normal: { x: -1, y: 0, z: 0 }, d: 4 }]), true)
  assert.equal(hiddenExterior(room, [{ normal: { x: 1, y: 0, z: 0 }, d: -4 }]), false)
  mine.reverse(false, () => true)
  install()
  assert.equal(hiddenExterior(rooms.at(4, 40, 4), []), true)
})
test('3D forest follows the eye and mirror across thresholds without duplicate roots or idle uploads', () => {
  let near,
    mid,
    uploads = 0
  const roots = (m) => Array.from(m).filter((_, i) => i % 16 === 12)
  const view = treeViews(
    (m) => {
      near = roots(m)
      uploads++
    },
    (m) => {
      mid = roots(m)
      uploads++
    },
  )
  view.stage(
    [-50, 50, 99, 146, 147].flatMap((x) => [20, 0, 0, canopyReach(20), 0, 20, 0, 3, 0, 0, 20, 0, x, 0, 0, 1]),
  )
  const plane = (x) => [{ normal: { x, y: 0, z: 0 }, d: 0 }]
  const origin = { x: 0, y: 0, z: 0 }
  view.draw(origin, 99, plane(1))
  assert.deepEqual(near, [50])
  assert.deepEqual(mid, [99, 146])
  view.draw(origin, 99, plane(1))
  assert.equal(uploads, 2)
  view.draw(origin, 99, plane(1), plane(-1))
  assert.deepEqual(near, [-50, 50])
  view.draw({ ...origin, x: 1 }, 99, plane(1))
  assert.deepEqual(near, [50, 99])
  assert.deepEqual(mid, [146, 147])
  view.stage([])
  view.draw(origin, 99, [])
  assert.deepEqual([near, mid], [[], []])
})
test('water retains all four tiles at a wet seam and respects edited heights and basin bounds', () => {
  const cover = new Uint8Array(SIZE * SIZE * 4).fill(255)
  const center = 4 * Math.floor((SIZE * SIZE) / 2)
  assert.equal(lakeCoverage(cover).visible([]), false)
  cover[center] = 128
  const lake = lakeCoverage(cover)
  assert.equal(lake.indices.length, 24)
  assert.ok(lake.visible([{ normal: { x: 0, y: 1, z: 0 }, d: 0 }]))
  assert.ok(!lake.visible([{ normal: { x: 1, y: 0, z: 0 }, d: -70 }]))
  assert.equal(lakeCoverage(cover, [{ x: 1400, z: 0, radius: 100 }]).indices.length, 0)
  cover[center] = 255
  assert.equal(lakeCoverage(cover).indices.length, 0)
})
test('streaming layouts match generated positions, winding and normals on both skins at every LOD', () => {
  const h = flat(42)
  for (let i = 0; i < h.length; i++) h[i] += Math.sin(i * 0.013) * 18
  for (const floating of [false, true]) {
    if (floating)
      keels.set(
        h,
        h.map((v) => -3 * v),
      )
    for (const level of [0, 1, 2, 3]) {
      for (const x of [-2048, 0, 1792]) {
        const actual = gridTile(h, x, x, level),
          reference = tileData(h, x, x, level)
        assert.deepEqual(actual.positions, new Float32Array(reference.positions))
        assert.deepEqual(actual.indices, new Uint16Array(reference.indices))
        assert.ok(actual.normals.every((v, i) => Math.abs(v - reference.normals[i]) < 1e-6))
      }
    }
  }
  keels.set(h, h.slice())
  assert.equal(gridTile(h, 0, 0, 0), undefined)
})
test('turning around promotes detail in the new direction', () => {
  for (const direction of [-1, 1]) {
    const rank = (x, upgrade) => priority(x, 0, 400, direction, 0, upgrade)
    assert.ok(rank(direction * 528, true) < rank(-direction * 528, true))
    assert.ok(rank(528, true) < rank(528, false))
  }
})
test('Aether reproduces both skins, with a stable apron, open channel and detached island', () => {
  const a = flat(94),
    b = flat(94)
  const low = suspend(a, 71403)
  const copy = suspend(b, 71403)
  assert.ok(a.every((v, i) => v === b[i] && low[i] === copy[i] && low[i] <= v))
  assert.equal(ground(a, rimApron.x, rimApron.z), rimLevel)
  assert.ok(ground(a, -616, -1540) <= seam)
  assert.equal(ground(a, -616, -1540), ground(low, -616, -1540))
  assert.ok(ground(a, -382, -1807) > 20)
  assert.ok(Math.abs(ground(low, -236, -1350) + 223) < 2)
  const mine = new Mine(a)
  mines.set(a, mine)
  const p = new Explorer(a)
  const launch = p.y
  Object.assign(p, { x: -616, z: -1540, y: -829.95, vy: -35, grounded: false })
  p.step(new Set(), false)
  assert.equal(p.y, launch)
  assert.ok(p.grounded && !p.swimming)
  p.y = -502
  p.reset()
  assert.equal(p.y, launch)
  // A shared edge that crosses the coastline must agree regardless of the
  // neighbouring tile's LOD. Pairs at the closed lip cancel in the same tile.
  function openEdges(x, lod) {
    const { positions: p, indices: t } = tileData(a, x, -1536, lod)
    const edges = new Set()
    for (let j = 0; j < t.length; j++) {
      const i = t[j] * 3,
        k = t[j % 3 === 2 ? j - 2 : j + 1] * 3
      if (p[i] !== -512 || p[k] !== -512) continue
      const edge = [p.slice(i, i + 3).join(','), p.slice(k, k + 3).join(',')].sort().join('|')
      if (!edges.delete(edge)) edges.add(edge)
    }
    return edges
  }
  const edge = openEdges(-768, 0)
  assert.ok(edge.size > 0)
  for (const lod of [0, 1, 2, 3]) {
    assert.deepEqual(openEdges(-512, lod), edge)
    assert.equal(tileData(a, -2048, -2048, lod).indices.length, 0)
    const { positions, indices, normals } = tileData(a, 0, 0, lod)
    let above = 0,
      below = 0
    for (let j = 0; j < indices.length; j += 3) {
      const i = indices[j] * 3,
        k = indices[j + 1] * 3,
        l = indices[j + 2] * 3
      const winding =
        (positions[k] - positions[i]) * (positions[l + 2] - positions[i + 2]) -
        (positions[l] - positions[i]) * (positions[k + 2] - positions[i + 2])
      if (normals[i + 1] > 0) {
        above++
        assert.ok(winding > 0)
      } else {
        below++
        assert.ok(winding < 0)
      }
    }
    assert.ok(above > 0 && below === above)
  }
})
test('A shaft through a thin ledge opens both skins, saves negative layers and restores on undo', () => {
  const h = flat(3)
  keels.set(h, flat(-3))
  const m = new Mine(h)
  const p = { x: 4, y: -9, z: 4 }
  const up = -Math.PI / 2
  assert.ok(Math.abs(m.ray(p, 0, up, 0).hit.y + 3) < 0.01)
  m.stamp({ ...p, y: 0 }, 4, false)
  m.finish()
  const section = m.section(column(4, 4))
  assert.ok(section.surface && section.underside)
  const patch = meshSection(section)
  assert.ok(patch.indices.length && patch.positions.every(Number.isFinite))
  for (let j = 0; j < patch.positions.length; j += 3) {
    const [x, , z] = patch.positions.slice(j, j + 3)
    assert.ok(Math.hypot(x - 4, z - 4) > 2.5, 'unexpected triangle in the shaft')
  }
  const check = (m) => {
    assert.deepEqual(m.span(4, -9, 4), { floor: abyss, ceiling: Infinity, solid: false })
    assert.equal(m.skyHeight(8, 8), abyss)
    assert.equal(m.ray(p, 0, up, 0), undefined)
    assert.ok(m.ray({ ...p, x: 7, z: 7 }, 0, up, 0))
  }
  check(m)
  const clone = new Mine(h)
  clone.load(structuredClone(m.snapshot()))
  check(clone)
  assert.throws(() => new Mine(flat(3)).load(m.snapshot()))
  m.reverse(false, () => true)
  assert.deepEqual(m.levels(4, 4), [3, -3])
  m.reverse(true, () => true)
  check(m)
})
test('A cut into the underside leaves the overlying mountain and sky shading intact', () => {
  const h = flat(300)
  keels.set(h, flat(-220))
  const m = new Mine(h)
  m.stamp({ x: 4, y: -219, z: 4 }, 3, false)
  m.finish()
  const section = m.section(column(4, 4))
  assert.ok(section.underside && !section.surface && section.layers < 26)
  assert.equal(m.skyHeight(8, 8), 300)
  assert.ok(Math.abs(m.span(4, -233, 4).ceiling + 216) < 0.05)
  assert.ok(m.span(4, -210, 4).solid)
})
test('Resolution adapts only after sustained pressure and recovers with hysteresis', () => {
  const budget = new ResolutionBudget()
  for (let i = 0; i < 12; i++) budget.sample(0.5, i % 2 ? 30 : 15)
  assert.equal(budget.scale, 1)
  for (let i = 0; i < 20; i++) budget.sample(0.5, 15)
  assert.equal(budget.scale, 0.68)
  for (let i = 0; i < 24; i++) budget.sample(0.5, 30)
  assert.equal(budget.scale, 0.76)
  budget.reset()
  assert.equal(budget.scale, 1)
})
