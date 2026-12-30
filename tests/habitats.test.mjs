import test from 'node:test'
import assert from 'node:assert/strict'
import { ground, DEFAULT_SEED } from '../src/world/field.ts'
import { generate } from '../src/world/generate.ts'
import { createHabitats, habitatName, habitats, span } from '../src/world/habitats.ts'
import { groveSpecies, species } from '../src/world/botany.ts'
import { hangingSites } from '../src/world/undergrowth.ts'
import { shelf } from '../src/world/island.ts'
import { Landscape, featureId } from '../src/terraform/landscape.ts'
import { colony } from '../src/render/colonies.ts'
import { Wake } from '../src/living/wake.ts'

const seed = DEFAULT_SEED
const { heights: h, keel: b, habitats: map, trees } = generate(seed, true)
test('Aether habitat weights partition the surface and repeat without consuming world RNG', () => {
  assert.equal(map.data.length, span * span * 4)
  assert.deepEqual(createHabitats(h, b, seed), map)
  assert.notDeepEqual(createHabitats(h, b, seed + 1).data, map.data)
  const d = map.data
  let blended = 0
  for (let i = 0; i < d.length; i += 4) {
    assert.ok(d[i] + d[i + 1] + d[i + 2] + d[i + 3] <= 256)
    if (d[i] > 24 && d[i] < 231) blended++
  }
  assert.ok(blended > 500)
})
test('each habitat pin corresponds to its environment, including the lower surface', () => {
  assert.deepEqual(
    map.sites.map((s) => s.label),
    habitats,
  )
  for (const { x, z, altitude, label } of map.sites) {
    assert.equal(habitatName(map, x, altitude, z, ground(h, x, z), ground(b, x, z)), label)
  }
  const choose = groveSpecies(seed, map)
  const count = species.map(() => 0)
  for (let i = 0; i < trees.length; i += 5) {
    const kind = choose(trees[i], trees[i + 1], trees[i + 2])
    count[kind]++
    if (kind === 4) assert.ok(trees[i + 3] <= 39)
  }
  assert.ok(count.every((n) => n > 100))
})
test('inverted groves stream consistently and keep the hangar approach clear', () => {
  const roots = hangingSites(seed, h, b)
  const { x, z } = map.sites[6]
  const i = Math.floor(x / 12),
    j = Math.floor(z / 12)
  const nearby = roots(i, j)
  assert.ok(nearby.length > 15)
  const next = roots(i + 1, j)
  assert.deepEqual(nearby, roots(i, j))
  for (const f of nearby) {
    assert.ok(f.hanging)
    assert.ok(Math.abs(f.y + f.height - ground(b, f.x, f.z)) < 1e-5)
    if (Math.abs(f.x - x) < 80) assert.ok(next.some((g) => g.x === f.x && g.z === f.z))
  }
  for (const f of roots(Math.floor(shelf.x / 12), Math.floor(shelf.z / 12)))
    assert.ok(Math.hypot(f.x - shelf.x, f.z - shelf.z) >= 127)
  const f = nearby[0],
    above = { ...f, y: ground(h, f.x, f.z) }
  delete above.hanging
  const id = featureId(f.kind, f.x, f.z, true)
  const data = new Landscape()
  data.change(above, false)
  data.change(f, false)
  const loaded = new Landscape()
  loaded.load(structuredClone(data.snapshot()))
  assert.equal(loaded.removed.size, 2)
  loaded.change(above, true)
  assert.deepEqual(loaded.removed.get(id), f)
})
test('flower, fungal shelf and spore meshes have finite positions and complete triangles', () => {
  for (const kind of ['flower', 'roots', 'spore', 'glass']) {
    const { indices, positions, normals, uvs } = colony(kind)
    assert.ok(indices.length > 0 && indices.length % 3 === 0 && indices.length < 7400)
    assert.ok(indices.every((v) => Number.isInteger(v) && v >= 0 && v < positions.length / 3))
    assert.equal(normals.length, positions.length)
    assert.equal(uvs.length * 3, positions.length * 2)
    assert.ok([...positions, ...normals, ...uvs].every(Number.isFinite))
  }
})
test('motion trails expire and reset on camera switches, teleports and gaps', () => {
  const wake = new Wake()
  const at = (t, x, flight = false, active = true) => wake.step(t, { x, y: 3, z: -9 }, flight, active)
  at(0, 10)
  assert.equal(at(0.15, 11)[4], 10)
  assert.equal(at(0.3, 12, true)[7], 0)
  assert.ok(at(0.45, 13, true)[7] > 3)
  assert.equal(at(0.6, 102, true)[7], 0)
  assert.ok(at(0.75, 102, false, false).every((v) => v === 0))
  at(1, 43)
  assert.equal(at(2, 45)[7], 0)
  for (let j = 1; j <= 8; j++) at(2 + j * 0.15, 45 + j)
  assert.equal(wake.samples[28], 46)
})
