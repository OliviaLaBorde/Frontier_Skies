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

import { groveSpecies, species, crownProfiles } from '../src/world/botany.ts'
import { specimen } from '../src/render/specimens.ts'
import { pickFeature } from '../src/terraform/clearing.ts'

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

test('Aether groves repeat independently of visit order, with distinct shore and upland populations', () => {
  const choose = groveSpecies(71403),
    replay = groveSpecies(71403),
    other = groveSpecies(82399)
  const samples = Array.from({ length: 1024 }, (_, i) => [
    (i % 32) * 89 - 1496,
    Math.floor(i / 32) * 87 - 1438,
  ])
  const at = (y, f = choose) => samples.map(([x, z]) => f(x, y, z))
  const mid = at(70)
  assert.deepEqual([...new Set(mid)].sort(), [0, 1, 2, 3])
  assert.ok(at(7).filter((v) => species[v] === 'Lantern Tree').length > 640)
  assert.ok(at(240).filter((v) => species[v] === 'Helix Pine').length > 640)
  assert.ok(at(70, other).filter((v, i) => v !== mid[i]).length > 200)
  assert.deepEqual(
    samples
      .reverse()
      .map(([x, z]) => replay(x, 70, z))
      .reverse(),
    mid,
  )
})

test('tree and rosette meshes have reproducible geometry, valid attributes and bounded triangle counts', () => {
  for (const [i, shrub] of [...species.map((_, i) => [i, false]), [0, true]]) {
    const mesh = specimen(i, shrub)
    assert.deepEqual(specimen(i, shrub), mesh)
    const { positions, normals, indices, uvs } = mesh
    assert.ok(indices.length > 0 && indices.length % 3 === 0 && indices.length / 3 <= (shrub ? 350 : 3000))
    assert.equal(positions.length, normals.length)
    assert.equal(positions.length / 3, uvs.length / 2)
    assert.ok(indices.every((v) => Number.isInteger(v) && v >= 0 && v < positions.length / 3))
    assert.ok(positions.every(Number.isFinite) && uvs.every(Number.isFinite))
    for (let j = 0; j < normals.length; j += 3)
      assert.ok(Math.abs(Math.hypot(...normals.slice(j, j + 3)) - 1) < 1e-5)
    const heights = positions.filter((v, i) => i % 3 === 1)
    assert.ok(Math.min(...heights) <= 0 && Math.max(...heights) > 0.6)
    assert.equal(
      uvs.some((v, j) => j % 2 === 1 && v > 1),
      i === 3,
    )
  }
})

test('an off-axis clearing ray reaches the umbrella of a Crown Spire but misses a Helix Pine', () => {
  const tree = { kind: 'Trees', x: 0, y: 0, z: 10, radius: 0.32, height: 10 }
  const eye = { x: 2.4, y: 8, z: 0, yaw: 0, pitch: 0 }
  assert.equal(pickFeature([tree], eye, 'All', 20, () => crownProfiles[0])?.item, tree)
  assert.equal(
    pickFeature([tree], eye, 'All', 20, () => crownProfiles[2]),
    undefined,
  )
  assert.equal(
    pickFeature([tree], eye, 'All', 4, () => crownProfiles[0]),
    undefined,
  )
  assert.equal(pickFeature([tree], eye, 'All', 20), undefined)
})
