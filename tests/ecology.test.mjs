import test from 'node:test'
import assert from 'node:assert/strict'
import { ground, SIZE, indexAt, slope } from '../src/world/field.ts'
import { Earth } from '../src/terraform/field.ts'
import {
  siteGrade,
  limits,
  canopyWeight,
  supported,
  landform,
  stoneWeight,
  fitsEdit,
  scrubWeight,
} from '../src/world/ecology.ts'

const flat = () => new Float32Array(SIZE * SIZE).fill(125)

test('grade uses the correct triangle on each side of the mesh diagonal and at ridges', () => {
  const h = flat()
  h[indexAt(4, 4)] = 129
  const g = { slope2: 0 }
  ground(h, 1, 1, g)
  assert.equal(g.slope2, 0)
  ground(h, 3, 3, g)
  assert.equal(g.slope2, 2)
  assert.equal(slope(h, 4, 4), 0)
  assert.ok(siteGrade(h, 4, 4) > limits.Rocks)
})

test('eight support probes reject a cliff edge and even an off-centre excavation', () => {
  const h = flat()
  assert.ok(supported(h, 3.9, 1, 125, 1, limits.Rocks))
  h[indexAt(8, 0)] = 110
  assert.ok(!supported(h, 3.9, 1, 125, 1, limits.Rocks))
  assert.ok(!supported(h, 0, 0, 125, 1, limits.Trees, (x, z) => x > 0.6 && z < -0.6))
})

test('exposed shoulders lose stones before the foot of a cliff on equal inclines', () => {
  const h = flat()
  h[indexAt(24, 0)] = 149
  const apron = landform(h, 0, 0, 125)
  assert.equal(apron, -1)
  h[indexAt(-24, 0)] = 101
  assert.equal(landform(h, 0, 0, 125), 0)
  h[indexAt(24, 0)] = 125
  const crest = landform(h, 0, 0, 125)
  assert.equal(crest, 1)
  assert.ok(stoneWeight(0.6, apron, 125) > stoneWeight(0.6, 0, 125))
  assert.ok(stoneWeight(0.6, 0, 125) > stoneWeight(0.6, crest, 125))
  assert.equal(stoneWeight(limits.Rocks, apron, 100), 0)
})

test('ground cover and trees thin before cutoff and leave summits clear', () => {
  assert.equal(canopyWeight(0.2), 1)
  assert.ok(canopyWeight(0.4) > canopyWeight(0.6))
  assert.equal(canopyWeight(limits.Trees), 0)
  for (const shrub of [false, true]) {
    assert.equal(scrubWeight(0, 50, shrub), 1)
    assert.equal(scrubWeight(0, 375, shrub), 0)
    assert.equal(scrubWeight(shrub ? limits.Shrubs : limits.Grass, 50, shrub), 0)
  }
})

test('support follows a 1 m refined bank through reload and undo, including nearby cells', () => {
  const earth = new Earth(flat())
  const fits = (h) => fitsEdit(h, 'Trees', 15.95, 1, ground(h, 15.95, 1), 0.78, () => false)
  assert.ok(fits(earth.heights))
  earth.dab({ tool: 'Lower', radius: 1, strength: 1, hardness: 0.5 }, { x: 16, z: 1, y: 125 })
  earth.finish()
  assert.ok(!fits(earth.heights))
  assert.ok(fits(earth.original))
  const restored = new Earth(flat())
  restored.load(earth.snapshot())
  assert.ok(!fits(restored.heights))
  earth.reverse(false)
  assert.ok(fits(earth.heights))
})
