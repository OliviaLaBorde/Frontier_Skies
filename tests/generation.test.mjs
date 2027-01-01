import test from 'node:test'
import assert from 'node:assert/strict'
import { types, recipe, resolveWorld, link, normalizeSeed, streams } from '../src/world/recipe.ts'
import { groveSpecies, species } from '../src/world/botany.ts'
import { generate } from '../src/world/generate.ts'
import { ground, SIZE, STEP } from '../src/world/field.ts'
import { rimApron, rimStart, rimLevel, shelf, lakeBasin } from '../src/world/island.ts'
import { tileData } from '../src/world/mesh.ts'
import { habitatName, habitats } from '../src/world/habitats.ts'
import { ancientSites } from '../src/world/ancients.ts'
import { vaults, compose, differential } from '../src/world/vaults.ts'
import { Mine } from '../src/terraform/mine.ts'
import { digSite, pocket, uncover } from '../src/terraform/digSite.ts'
import { locate } from '../src/living/sites.ts'

const generateRecipe = (r) => generate(streams(r).ecology, true, r)
const url = (s) => resolveWorld(new URLSearchParams(s))
test('versioned world links round trip without remapping old seed keys', () => {
  assert.equal(url('').saveKey, 'aether:71403')
  assert.equal(url('world=kestrel&seed=-300').saveKey, -300)
  assert.equal(url('seed=111').saveKey, 'aether:111')
  assert.equal(normalizeSeed(' +00023 '), '23')
  assert.equal(normalizeSeed('  Élan   🌎 '), normalizeSeed('E\u0301lan 🌎'))
  assert.throws(() => url('world=aether-v4&seed=w'))
  assert.throws(() => url('world=aether-v3&type=continental'))
  assert.throws(() => url('world=aether-v2&type=veyra'))
  assert.equal(url('world=aether-v3&seed=w').saveKey, 'aether:v3:Veyra:w')
  assert.throws(() => url('world=aether-v2&type=fake'))
  const ids = new Set()
  for (const seed of ['71403', 'Ghost  Δ', 'a:/?=#', '-3827878123900323'])
    for (const t of types) {
      const r = recipe(t, seed)
      const w = resolveWorld(link(new URL('https://example.org/Frontier_Skies/'), r).searchParams)
      assert.deepEqual(w.recipe, r)
      assert.ok(!ids.has(w.saveKey))
      ids.add(w.saveKey)
      assert.equal(new Set(Object.values(streams(r))).size, 5)
    }
})

function signature(h) {
  const sample = []
  for (let i = 0; i < h.length; i += 863) sample.push(Math.round(h[i]))
  return sample.join(',')
}
function check(r) {
  const region = generateRecipe(r)
  const { heights: h, keel: b, formation: p, trees, reefs, habitats: m } = region
  if (r.version === 3) {
    assert.equal(p.traces.length, 15)
    assert.equal(new Set(p.traces.map((t) => t.kind)).size, 15)
    for (const t of p.traces) {
      const { x, y, z, dx, dz, depth } = t
      assert.equal(Math.hypot(dx, dz), 1)
      assert.equal(y, ground(t.kind === 'monitor' ? b : h, x, z))
      if (t.kind === 'road' || t.kind === 'across') continue
      for (let i = -16; i <= 16; i += STEP)
        for (let j = -16; j <= 16; j += STEP) {
          const top = ground(h, x + i, z + j)
          assert.ok(top >= 3 && top - ground(b, x + i, z + j) >= depth + 32, t.kind)
        }
    }
    for (const kind of ['home', 'glasshouse']) {
      const trace = p.traces.find((t) => t.kind === kind)
      const site = digSite(trace, h)
      const bay = new Mine(h)
      const air = pocket(h, site)
      bay.load(air)
      const { x, z, dx, dz } = trace
      const front = { x: x - 4 * dx, z: z - 4 * dz }
      const top = () => bay.top(front.x, front.z)
      const surface = top()
      const room = bay.span(x, site.floor + 1.7, z)
      assert.ok(!room.solid && room.ceiling < trace.y && room.ceiling - room.floor > 2)
      assert.ok(bay.span(front.x, site.floor + 1.7, front.z).solid)
      for (let i = 0; i < 10; i++) {
        uncover(bay, site, { ...front, y: top() })
        bay.finish()
        if (!i) assert.ok(surface - top() > 0.65 && surface - top() < 1.05)
      }
      assert.ok(Math.abs(top() - site.floor) < 0.18)
      const restored = new Mine(h)
      restored.load(compose(air, differential(bay, air)))
      assert.equal(restored.top(front.x, front.z), top())
      assert.deepEqual(restored.span(x, site.floor + 1.7, z), room)
    }
    const studio = digSite(
      p.traces.find((t) => t.kind === 'studio'),
      h,
    )
    const rooms = pocket(h, studio)
    const yard = new Mine(h)
    yard.load(rooms)
    const inside = (a, c) => {
      const { x, z } = studio.world(a, c)
      return yard.span(x, studio.floor + 1.73, z)
    }
    for (const a of [-3.4, 3.4]) {
      const room = inside(a, 2)
      assert.ok(!room.solid && room.ceiling - room.floor > 2.8)
      const { x, z } = studio.world(a, 2)
      assert.ok(room.ceiling < ground(h, x, z))
    }
    assert.ok(inside(0, 2).solid)
    assert.ok(inside(-3.4, -4).solid && inside(3.4, -2).solid)
    // Enter the darkroom first, leave Lina's letter sealed, save, then reopen.
    for (const c of [-4, -2, 0]) {
      const { x, z } = studio.world(3.4, c)
      for (let i = 0; i < 9; i++) {
        uncover(yard, studio, { x, y: yard.top(x, z), z })
        yard.finish()
      }
    }
    assert.ok(!inside(3.4, -2).solid && inside(-3.4, -4).solid)
    const saved = new Mine(h)
    saved.load(compose(rooms, differential(yard, rooms)))
    for (const [a, c] of [
      [3.4, -2],
      [-3.4, -4],
      [0, 2],
    ]) {
      const { x, z } = studio.world(a, c)
      assert.deepEqual(saved.span(x, studio.floor + 1.73, z), inside(a, c))
    }
    const rail = digSite(
      p.traces.find((t) => t.kind === 'rail'),
      h,
    )
    const tracks = new Mine(h)
    const air = pocket(h, rail)
    tracks.load(air)
    const office = rail.world(4, 6)
    const hall = tracks.span(office.x, rail.floor + 2, office.z)
    assert.ok(!hall.solid && hall.ceiling - hall.floor > 2.6)
    assert.ok(hall.ceiling < ground(h, office.x, office.z))
    const counter = rail.world(6, -6)
    assert.ok(tracks.span(counter.x, rail.floor + 1.7, counter.z).solid)
    // The carriage and the far end of the siding are independent of the office.
    for (const [a, c, height] of [
      [0, -5, 0],
      [-5.65, 10.98, -1.2],
    ]) {
      const point = rail.world(a, c)
      const top = () => tracks.top(point.x, point.z)
      for (let pass = 0; pass < 10; pass++) {
        uncover(tracks, rail, { ...point, y: top() })
        tracks.finish()
      }
      assert.ok(Math.abs(top() - rail.floor - height) < 0.44, 'station track depth ' + (top() - rail.floor))
      const restored = new Mine(h)
      restored.load(compose(air, differential(tracks, air)))
      assert.equal(restored.top(point.x, point.z), top())
      assert.deepEqual(restored.span(office.x, rail.floor + 2, office.z), hall)
    }
    const road = p.traces.find((t) => t.kind === 'road')
    const far = p.traces.find((t) => t.kind === 'across')
    const span = Math.hypot(far.x - road.x, far.z - road.z)
    assert.equal(road.x + road.dx * span, far.x)
    assert.equal(road.z + road.dz * span, far.z)
    assert.ok(far.dx === -road.dx && far.dz === -road.dz)
    let gap = 0
    for (let i = STEP; i < span; i += STEP) {
      const x = road.x + road.dx * i,
        z = road.z + road.dz * i
      if (ground(h, x, z) === ground(b, x, z)) gap += STEP
    }
    assert.ok(gap >= 16, 'the two halves of the road face across open sky')
    for (const side of [32, 64]) {
      const { fraction, largest } = lowlands(h, side)
      assert.ok(fraction > 0.12, 'gentle terrain at ' + side + ' m')
      assert.ok(largest * side * side > 100000, 'connected lowlands at ' + side + ' m')
    }
  } else assert.equal(p.traces, undefined)
  const at = (s) => ground(h, s.x, s.z)
  assert.equal(at(rimStart), rimLevel)
  assert.equal(at(rimApron), rimLevel)
  for (let z = -1512; z >= -2048; z -= 4)
    for (let x = -630; x < -600; x += 4) assert.equal(ground(h, x, z), ground(b, x, z), 'flight corridor')
  assert.ok(Math.abs(ground(b, shelf.x, shelf.z) - shelf.altitude) < 3)
  assert.ok(reefs[0]?.pad >= 25)
  const sites = locate(region)
  assert.equal(sites.length, 6)
  for (const s of sites) {
    assert.ok(s.y >= 4 && at(s) === s.y && s.boxes)
    for (let i = 0; i < trees.length; i += 5) assert.ok(Math.hypot(trees[i] - s.x, trees[i + 2] - s.z) >= 38)
  }
  for (const q of p.lakes) {
    assert.ok(at(q) < -1 && lakeBasin(q.x, q.z, h))
    for (let a = 0; a < 6.28; a += 0.09)
      assert.ok(
        ground(h, q.x + (q.radius + 61) * Math.cos(a), q.z + (q.radius + 61) * Math.sin(a)) > 1,
        'sealed shore',
      )
  }
  const choose = groveSpecies(region.seed, m)
  const counts = species.map(() => 0)
  for (let i = 0; i < trees.length; i += 5) counts[choose(trees[i], trees[i + 1], trees[i + 2])]++
  assert.ok(
    counts.every((n) => n > 0),
    'all six tree species',
  )
  assert.ok(counts[p.dominant] > (trees.length / 5) * 0.24, 'regional tree preference')
  assert.equal(m.sites.length, habitats.length)
  for (const s of m.sites)
    assert.equal(habitatName(m, s.x, s.altitude, s.z, at(s), ground(b, s.x, s.z)), s.label)
  for (const q of p.landing) {
    for (let dx = -30; dx <= 30; dx += 4)
      for (let dz = -30; dz <= 30; dz += 4) assert.equal(ground(h, q.x + dx, q.z + dz), q.y)
    for (let i = 0; i < trees.length; i += 5) assert.ok(Math.hypot(trees[i] - q.x, trees[i + 2] - q.z) > 46)
  }
  for (const t of ancientSites(p)) {
    assert.ok(t.height >= 80 && t.height <= 150 && t.boxes.length > 50)
    assert.ok(t.boxes.some((a) => Math.hypot(a.x - t.x, a.z - t.z) > 10))
  }
  for (let j = 0; j < h.length; j++)
    if (!(h[j] >= b[j] && Number.isFinite(h[j]) && b[j] > -850)) throw Error('invalid shell')
  const edge = (x, l) => {
    const { positions: a } = tileData(h, x, -256, l)
    const vs = []
    for (let i = 0; i < a.length; i += 3) if (a[i] === 0) vs.push([a[i + 1], a[i + 2]])
    return vs.sort((a, b) => a[1] - b[1] || a[0] - b[0])
  }
  const boundary = edge(-256, 0)
  assert.ok(boundary.length >= 65)
  assert.deepEqual(boundary, edge(0, 3))
  const mine = new Mine(h),
    base = vaults(h, p.portals, p.seeds.geology)
  mine.load(structuredClone(base))
  const [arch, cave] = p.portals
  for (let z = -23; z <= 23; z++) assert.ok(mine.value(arch.x, arch.y + 3, arch.z + z) > 0, 'clear arch')
  for (let z = -44; z <= 5; z++)
    for (const dx of [-1, 0, 1])
      for (const head of [1, 2, 3])
        assert.ok(mine.value(cave.x + dx, cave.y + head, cave.z + z) > 0, 'open cave')
  assert.ok(mine.value(arch.x, arch.y + 16, arch.z) < 0, 'rock arch roof')
  assert.ok(mine.value(cave.x, cave.y + 14, cave.z) < 0)
  assert.equal(differential(mine, base).size, 0)
  mine.stamp({ ...cave, y: cave.y + 3 }, 3, true)
  mine.finish()
  const delta = differential(mine, base)
  assert.ok(delta.size > 0 && delta.size < base.size)
  assert.deepEqual(compose(base, delta), mine.snapshot())
  const erase = new Mine(h)
  const tombstones = differential(erase, base)
  assert.equal(compose(base, tombstones).size, 0)
  assert.throws(() => compose(base, []))
  return signature(h)
}
// Nonoverlapping squares above lake level with <= 1 m relief per 8 m of side.
// Count edge-connected groups so scattered level pads cannot pass for a valley.
function lowlands(h, side) {
  const stride = side / STEP
  const plots = new Set()
  let dry = 0
  for (let z = 0; z < SIZE - 1; z += stride)
    for (let x = 0; x < SIZE - 1; x += stride) {
      let min = Infinity,
        max = -Infinity
      for (let j = z; j <= z + stride; j++)
        for (let i = x; i <= x + stride; i++) {
          const y = h[j * SIZE + i]
          min = Math.min(min, y)
          max = Math.max(max, y)
        }
      if (min <= 0) continue
      dry++
      if (max - min <= side / 8) plots.add(z * SIZE + x)
    }
  const fraction = plots.size / dry
  let largest = 0
  for (const p of plots) {
    const queue = [p]
    plots.delete(p)
    for (const at of queue)
      for (const delta of [stride, -stride, stride * SIZE, -stride * SIZE])
        if (plots.delete(at + delta)) queue.push(at + delta)
    largest = Math.max(largest, queue.length)
  }
  return { fraction, largest }
}
const signatures = new Set()
for (const seed of ['71403', ...(process.env.SURVEY_SEEDS ?? '').split(',').filter(Boolean)])
  for (const type of [...types, 'Veyra']) {
    test(
      type + ' / ' + seed + ' has an apron, passages, mixed LOD seams, landmarks and isolated edits',
      () => {
        const key = check(recipe(type, seed))
        assert.ok(!signatures.has(key))
        signatures.add(key)
      },
    )
  }
for (const type of ['Fractured', 'Veyra'])
  test(type + ' regenerates the same geometry, features and forest', () => {
    const r = recipe(type, 'Rimward')
    const a = generateRecipe(r),
      b = generateRecipe(r)
    assert.deepEqual(a.heights, b.heights)
    assert.deepEqual(a.keel, b.keel)
    assert.deepEqual(a.trees, b.trees)
    assert.deepEqual(a.formation, b.formation)
    assert.deepEqual(a.habitats, b.habitats)
  })

// Re-run the full clearance sweep with SURVEY_TUNING=1. Keep the two
// known edge cases in every normal run.
const tuningCases = [
  [0, 0, 0, 0, 0],
  [100, 100, 100, 100, 100],
  [100, 0, 0, 100, 0],
  [100, 100, 50, 0, 50],
]
for (const type of [...types, 'Veyra'])
  for (const seed of ['71403', 'Amber', '0', 'Peridot', 'Dawn'])
    for (const tune of tuningCases) {
      const regression =
        ((type === 'Archipelago' && seed === '71403') || (type === 'Fractured' && seed === 'Dawn')) &&
        tune === tuningCases[1]
      if (
        regression ||
        (type === 'Veyra' &&
          ((seed === '71403' && tune === tuningCases[1]) || (seed === 'Dawn' && tune === tuningCases[0]))) ||
        process.env.SURVEY_TUNING === '1'
      )
        test(
          type + ' / ' + seed + ' / ' + tune.join(',') + ' keeps its launch path, survey and water contained',
          () => {
            check(recipe(type, seed, tune))
          },
        )
    }
test('changing foliage or habitat diversity retains the same terrain', () => {
  const build = (tune) => generateRecipe(recipe('Archipelago', 'Rimward', tune))
  const neutral = build()
  const sparse = build([50, 50, 0, 50, 50])
  const diverse = build([50, 50, 50, 100, 50])
  assert.ok(sparse.trees.length < neutral.trees.length)
  assert.deepEqual(sparse.heights, neutral.heights)
  assert.deepEqual(sparse.habitats.data, neutral.habitats.data)
  assert.deepEqual(diverse.heights, neutral.heights)
  assert.ok(diverse.habitats.data.some((v, i) => v !== neutral.habitats.data[i]))
})
