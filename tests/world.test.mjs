import { test } from 'node:test'
import assert from 'node:assert/strict'
import { generate, shade } from '../src/world/generate.ts'
import {
  geography,
  START,
  ground,
  indexAt,
  DEFAULT_SEED,
  HALF,
  SIZE,
  STEP,
  TILE,
} from '../src/world/field.ts'
import { tileData } from '../src/world/mesh.ts'
import { Explorer } from '../src/sim/explorer.ts'
import { limits, siteGrade, supported, rootRadius } from '../src/world/ecology.ts'

const r = generate(DEFAULT_SEED),
  h = r.heights

test('generated trees pass both slope and root checks at their final positions', () => {
  const t = r.trees
  let high = 0,
    low = 0
  for (let i = 0; i < t.length; i += 5) {
    const [x, y, z, height] = t.subarray(i, i + 4)
    assert.ok(siteGrade(h, x, z) < limits.Trees)
    assert.ok(supported(h, x, z, ground(h, x, z), rootRadius(height), limits.Trees))
    if (y > 250) high++
    if (y < 100) low++
  }
  // Preserve a dense lowland forest while limiting crowding around the lake.
  assert.ok(high > 50 && low > 40000 && low < 46000)
  assert.ok(t.length / 5 > 54000 && t.length / 5 < 62000)
  // Legacy seed anchors on opposite sides of the basin.
  for (const [x, z] of [
    [-241, -613],
    [509.1147766113281, 398.21783447265625],
  ]) {
    assert.ok(t.some((v, i) => i % 5 === 0 && v === x && t[i + 2] === z))
  }
})

test('same seed reproduces the complete region, including canopy and masks', () => {
  const twin = generate(DEFAULT_SEED)
  assert.deepEqual(r, twin)
  const other = geography(DEFAULT_SEED + 1)
  assert.notEqual(Math.fround(other(340, 1200)), h[indexAt(340, 1200)])
})
test('relief, lake, forest and landing clearings meet minimum sizes', () => {
  const peak = h.reduce((a, b) => Math.max(a, b))
  const water = h.reduce((a, b) => a + Number(b < 0), 0) * STEP ** 2
  console.log({ peak, water, trees: r.trees.length / 5 })
  assert.equal(h.length, SIZE * SIZE)
  assert.ok(peak > 450 && water > 400000 && r.trees.length / 5 > 50000)
  for (const [x, z] of [
    [-646, -815],
    [771, -162],
  ]) {
    const y = ground(h, x, z)
    for (let i = -45; i <= 45; i += 5)
      for (let j = -45; j <= 45; j += 5) assert.ok(Math.abs(ground(h, x + i, z + j) - y) < 1.6)
    for (let k = 0; k < r.trees.length; k += 5)
      assert.ok(Math.abs(x - r.trees[k]) > 45 || Math.abs(z - r.trees[k + 2]) > 45)
  }
})
test('every LOD exposes an identical 4 m boundary and covers each tile once', () => {
  const edges = (x, z, level) => {
    const { positions: p, indices } = tileData(h, x, z, level)
    const side = [[], [], [], []]
    let area = 0
    const usage = new Uint8Array(p.length / 3)
    for (let i = 0; i < indices.length; i += 3) {
      const a = 3 * indices[i],
        b = 3 * indices[i + 1],
        c = 3 * indices[i + 2]
      const twice = (p[b] - p[a]) * (p[c + 2] - p[a + 2]) - (p[c] - p[a]) * (p[b + 2] - p[a + 2])
      assert.ok(twice > 0)
      area += twice / 2
      usage[a / 3]++
      usage[b / 3]++
      usage[c / 3]++
      if (!level) {
        const y = ground(h, (p[a] + p[b] + p[c]) / 3, (p[a + 2] + p[b + 2] + p[c + 2]) / 3)
        assert.ok(Math.abs(y - (p[a + 1] + p[b + 1] + p[c + 1]) / 3) < 1e-6)
      }
    }
    assert.equal(area, TILE * TILE)
    for (let i = 0; i < p.length; i += 3) {
      assert.ok(usage[i / 3] > 0)
      const point = p.slice(i, i + 3).join(',')
      if (p[i] === x) side[0].push(point)
      if (p[i] === x + TILE) side[1].push(point)
      if (p[i + 2] === z) side[2].push(point)
      if (p[i + 2] === z + TILE) side[3].push(point)
    }
    for (const s of side) {
      s.sort()
      assert.equal(s.length, 1 + TILE / STEP)
    }
    return side
  }
  const east = [],
    north = []
  for (let i = 0; i <= 3; i++) {
    east.push(edges(0, 1024, i)[0])
    north.push(edges(-TILE, 1024 + TILE, i)[2])
  }
  for (let i = 0; i <= 3; i++) {
    const side = edges(-TILE, 1024, i)
    for (let j = 0; j <= 3; j++) {
      assert.deepEqual(side[1], east[j])
      assert.deepEqual(side[3], north[j])
    }
  }
})
test('sun direction changes shadows without changing topography', () => {
  const before = h.slice()
  shade(r, 1, 0.5, 0.2)
  const early = r.cover.slice()
  shade(r, -1, 0.5, 0.2)
  assert.notDeepEqual(early, r.cover)
  assert.deepEqual(h, before)
})
test('jump, gravity, contact, boost, free camera and automatic recovery', () => {
  const p = new Explorer(h)
  const advance = (count, ...keys) => {
    for (let i = 0; i < count; i++) p.step(new Set(keys), false)
  }
  const start = p.y
  p.step(new Set(), true)
  advance(22)
  assert.ok(!p.grounded && p.y > start + 0.65)
  advance(60)
  assert.ok(p.grounded && p.y === start)
  advance(90, 'KeyW')
  const walk = p.z - START.z
  p.reset()
  advance(90, 'KeyW', 'ShiftLeft')
  assert.ok(walk > 3 && p.z - START.z > 1.8 * walk)
  assert.equal(p.floor(), p.y)
  p.reset()
  p.yaw = 0
  p.contacts.add({ x: p.x, z: p.z + 2, y: start - 1.73, radius: 0.4, height: 15, trunk: true })
  advance(90, 'KeyW')
  assert.ok(p.z <= START.z + 1.32)
  p.toggle()
  advance(90, 'KeyE')
  assert.ok(p.y > start + 29)
  p.toggle()
  assert.equal(p.y, p.floor())
  p.toggle()
  p.x = HALF + 5
  advance(1)
  assert.equal(p.x, START.x)
  assert.ok(!p.airborne && p.grounded)
  assert.equal(ground(h, HALF, HALF), h[h.length - 1])
})
