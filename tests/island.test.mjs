import test from 'node:test'
import assert from 'node:assert/strict'
import { SIZE, ground } from '../src/world/field.ts'
import { suspend, rimApron, rimLevel, abyss, keels, seam } from '../src/world/island.ts'
import { tileData } from '../src/world/mesh.ts'
import { Explorer } from '../src/sim/explorer.ts'
import { Mine, column, mines } from '../src/terraform/mine.ts'
import { meshSection } from '../src/terraform/volume.ts'
import { ResolutionBudget } from '../src/render/response.ts'

const flat = (y) => new Float32Array(SIZE * SIZE).fill(y)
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
