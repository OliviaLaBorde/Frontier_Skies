import { nearbyFind, locationOf, originalId } from '../src/living/discoveries.ts'
import { Project } from '../src/build/project.ts'
import { capture, instantiate } from '../src/build/creative.ts'
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { Climate, celestial, forecast } from '../src/living/climate.ts'
import { locate, clearSites } from '../src/living/sites.ts'
import { bearing, Journal } from '../src/living/journal.ts'
import { tablets } from '../src/living/tablets.ts'
import { Mine, mines } from '../src/terraform/mine.ts'
import { digSite, pocket } from '../src/terraform/digSite.ts'
import { generate } from '../src/world/generate.ts'
import { DEFAULT_SEED, ground, SIZE, START } from '../src/world/field.ts'
import { Explorer } from '../src/sim/explorer.ts'
import { part } from '../src/build/parts.ts'
import { validate } from '../src/build/placement.ts'

test('repeatable weather fronts, drifting cloud field and wrap at midnight', () => {
  const c = new Climate(DEFAULT_SEED, 23)
  const twin = new Climate(DEFAULT_SEED, 23)
  const seen = new Set()
  for (let i = 0; i < 1800; i++) {
    c.tick(1)
    twin.tick(1)
    seen.add(c.weather)
    assert.ok(c.rain >= 0 && c.rain <= 1 && c.wind < 18)
  }
  assert.deepEqual(c, twin)
  assert.equal(seen.size, 4)
  assert.ok(Math.abs(c.hour - 14) < 0.0001)
  assert.ok(c.driftX > 300)
  assert.equal(forecast(DEFAULT_SEED, 0), 'Clear')
  assert.equal(celestial(12).night, 0)
  assert.equal(celestial(0).night, 1)
  assert.ok(celestial(18).twilight > 0.9999)
})
test('the photographer’s camera and contact sheet are independent finds in any orientation', () => {
  const h = new Float32Array(SIZE * SIZE).fill(30)
  for (const [dx, dz] of [
    [1, 0],
    [-1, 0],
    [0, 1],
    [0, -1],
  ]) {
    const mine = new Mine(h)
    mines.set(h, mine)
    const site = digSite({ kind: 'studio', x: 0, z: 0, y: 30, dx, dz }, h)
    const p = new Explorer(h)
    p.structures.digSites.push(site)
    const book = new Journal([])
    const find = (a, c) => {
      Object.assign(p, site.world(a, c), { y: site.floor + 1.73, yaw: Math.atan2(dx, dz), pitch: 0.43 })
      return nearbyFind(p, book)
    }
    assert.equal(find(2.51, 2.36), undefined)
    mine.load(pocket(h, site))
    assert.equal(find(2.51, 2.36)?.note?.id, 'PV-B')
    assert.equal(find(4.61, 2.36)?.design, 'fieldCamera')
    book.recordDesign('fieldCamera', true)
    assert.equal(find(4.61, 2.36)?.design, undefined)
    assert.equal(find(2.51, 2.36)?.note?.id, 'PV-B')
    assert.equal(find(-4.61, -0.21)?.note?.id, 'PV-A')
  }
})

test('a buried tablet requires a clear approach on foot', () => {
  const h = new Float32Array(SIZE * SIZE).fill(30)
  const mine = new Mine(h)
  mines.set(h, mine)
  const site = digSite({ kind: 'home', x: 0, z: 0, y: 30, dx: 0, dz: 1 }, h)
  const p = new Explorer(h)
  p.structures.digSites.push(site)
  Object.assign(p, { x: -0.8, z: -0.5, y: site.floor + 1.73 })
  const readable = () => nearbyFind(p, book)?.note
  const book = new Journal([])
  assert.equal(readable(), undefined)
  mine.load(pocket(h, site))
  assert.equal(readable()?.id, '01-A')
  p.airborne = true
  assert.equal(readable(), undefined)
  p.airborne = false
  p.structures.features.set('trace:home', {
    x: 0,
    z: 0,
    boxes: [{ x: -1.5, y: p.y, z: -0.5, w: 0.2, h: 3, d: 2 }],
  })
  assert.equal(readable(), undefined)
})
test('exposed finds allow recording, collecting and displaying one original per world', () => {
  const h = new Float32Array(SIZE * SIZE).fill(30)
  const mine = new Mine(h)
  mines.set(h, mine)
  const site = digSite({ kind: 'home', x: 0, z: 0, y: 30, dx: 0, dz: 1 }, h)
  const p = new Explorer(h)
  const project = new Project(p.structures)
  p.structures.digSites.push(site)
  Object.assign(p, { x: -1.5, z: 2, y: site.floor + 1.73 })
  let data
  const book = new Journal([], (v) => (data = v))
  const kind = 'toyEngine',
    find = () => nearbyFind(p, book)?.design
  assert.equal(find(), undefined)
  mine.load(pocket(h, site))
  assert.equal(find(), kind)
  p.airborne = true
  assert.equal(find(), undefined)
  p.airborne = false
  book.recordDesign(kind, false)
  assert.equal(find(), kind)
  book.recordDesign(kind, true)
  book.mark(null)
  assert.equal(find(), undefined)
  assert.equal(new Journal([], undefined, data).discoveries.get(kind), true)
  assert.equal(new Journal([]).discoveries.size, 0)
  const status = () => locationOf(kind, book, p.structures)
  assert.equal(status(), 'carried')
  const original = { ...part(kind, 15, 30, 15), id: originalId(kind) }
  project.edit([], [original])
  assert.equal(status(), 'displayed')
  const [copy] = instantiate(capture([original]), project.parts)
  assert.notEqual(copy.id, original.id)
  project.edit([original], [])
  assert.equal(status(), 'carried')
  project.reverse(false, () => true)
  assert.equal(status(), 'displayed')
  project.reverse(true, () => true)
  assert.equal(status(), 'carried')
  book.onReturn = (k) => project.releaseOriginal(originalId(k))
  book.recordDesign(kind, false)
  assert.equal(find(), kind)
  assert.equal(book.discoveries.size, 1)
  project.reverse(false, () => true)
  assert.equal(project.parts.length, 1)
  assert.notEqual(project.parts[0].id, originalId(kind))
  assert.equal(find(), kind)
  project.reverse(false, () => true)
  assert.equal(project.parts.length, 0)
})
test('greenhouse finds follow the gaze across the aisle and respect soil and player walls', () => {
  const h = new Float32Array(SIZE * SIZE).fill(30)
  const mine = new Mine(h)
  mines.set(h, mine)
  const site = digSite({ kind: 'glasshouse', x: 0, z: 0, y: 30, dx: 0, dz: 1 }, h)
  const p = new Explorer(h)
  p.structures.digSites.push(site)
  const book = new Journal([])
  const target = () => nearbyFind(p, book)
  Object.assign(p, { x: 0, y: site.floor + 1.73, z: 0.8, yaw: -Math.PI / 2, pitch: 0.35 })
  assert.equal(target(), undefined)
  mine.load(pocket(h, site))
  assert.equal(target()?.note.id, '03-A')
  p.yaw = Math.PI / 2
  assert.equal(target()?.note.id, '03-B')
  p.structures.set([{ ...part('wall', 1, site.floor, 0.8, 1), id: 'test' }])
  assert.notEqual(target()?.note?.id, '03-B')
  p.structures.set([])
  p.z = -2.48
  assert.equal(target(), undefined)
  mine.modify({ x: 0, y: site.floor + 1, z: -2.48 }, { x: 4, y: 2, z: 2 }, () => 255)
  assert.equal(target()?.design, 'moonveil')
  p.yaw = -Math.PI / 2
  assert.equal(target()?.note.id, '03-C')
  assert.equal(book.discoveries.size, 0)
})
test('playable tablets retain their journal IDs, readable transcripts and paired course labels', () => {
  assert.deepEqual(
    tablets.map((note) => note.id).sort(),
    ['01-A', '01-B', '02-A', '02-B', '02-C', '03-A', '03-B', '03-C', '04-A', '04-B', 'PV-A', 'PV-B'],
  )
  for (const note of tablets) {
    for (const field of [note.author, note.title, note.text]) assert.ok(field.trim(), note.id)
    assert.equal(Boolean(note.lead), Boolean(note.label), note.id)
  }
})
test('tablet readings survive other journal changes and cannot duplicate', () => {
  const saves = []
  const journal = new Journal([], (data) => saves.push(data))
  journal.readTablet('03-C')
  journal.readTablet('03-C')
  assert.equal(saves.length, 1)
  journal.readTablet('01-B')
  journal.mark(null)
  const restored = new Journal([], undefined, saves.at(-1))
  assert.deepEqual([...restored.tablets], ['03-C', '01-B'])
  assert.equal(restored.samples.size, 0)
})
test('fixed clock leaves weather live, rain ramps in, surfaces dry slowly, Auto resumes', () => {
  const c = new Climate(32, 11)
  c.dayMinutes = 0
  c.set('Rain')
  c.tick(3)
  assert.equal(c.rain, 0.5)
  c.tick(3)
  assert.equal(c.rain, 1)
  c.set('Clear')
  c.tick(6)
  assert.equal(c.rain, 0)
  assert.ok(c.wet > 0.5)
  c.tick(90)
  assert.ok(c.wet < 0.25)
  c.set('Auto')
  for (let i = 0; i < 110; i++) c.tick(1)
  assert.equal(c.weather, forecast(32, 1))
  assert.equal(c.hour, 11)
})
test('navigation bearings use north +Z and wrap to three hundred and fifty-nine', () => {
  const p = { x: 5, z: 6 }
  assert.deepEqual(bearing(p, { x: 8, z: 10 }), { distance: 5, degrees: 37 })
  assert.equal(bearing(p, { x: 4, z: 72 }).degrees, 359)
  assert.equal(bearing(p, { x: -2, z: 6 }).degrees, 270)
})
const region = generate(DEFAULT_SEED)
const sites = locate(region)
test('deterministic, dry landmarks with accessible deposits clear only their own vegetation', () => {
  for (const r of [region, generate(1618)]) {
    const found = locate(r)
    assert.equal(found.length, 6)
    assert.deepEqual(found, locate(r))
    for (const s of found) {
      assert.ok(s.y > 0 && s.sample.y > 0)
      assert.equal(s.sample.y, ground(r.heights, s.sample.x, s.sample.z))
      assert.ok(bearing(s, START).distance > 142)
      assert.ok(bearing(s, s.sample).distance < 40)
    }
    const before = r.trees.length
    clearSites(r, found)
    assert.ok(r.trees.length < before)
    const after = r.trees.slice()
    clearSites(r, found)
    assert.deepEqual(after, r.trees)
  }
})
test('overfly limits, one sample per site, snapshot restore and malformed data', () => {
  const s = sites[1]
  const records = []
  const book = new Journal(sites, (v) => records.push(v))
  assert.equal(book.discover({ ...s, y: s.y + 120 }), undefined)
  assert.equal(book.discover(s), s)
  assert.equal(book.discover(s), undefined)
  assert.equal(book.collect({ ...s.sample, y: s.sample.y + 10 }), undefined)
  assert.equal(book.collect(s.sample), s)
  assert.equal(book.collect(s.sample), undefined)
  book.mark({ x: 10, z: 90, label: 'Ridge' })
  assert.equal(records.length, 3)
  const saved = new Journal(sites, undefined, records.at(-1))
  assert.equal(saved.pin.label, 'Ridge')
  assert.equal(saved.nearby(s.sample), undefined)
  assert.deepEqual(saved.visited, book.visited)
  const invalid = new Journal(sites, undefined, {
    visited: ['invalid'],
    pin: { x: 9000, z: 5, label: 'Stale' },
  })
  assert.equal(invalid.pin, null)
  assert.equal(invalid.visited.size, 0)
})
test('scenery participates in collision and placement but survives replacing the outpost', () => {
  const p = new Explorer(region.heights)
  const world = p.structures
  const { x, y, z } = sites[1]
  world.features.set('rock', { x, z, boxes: [{ x, y: y + 2, z, w: 3, h: 4, d: 3 }] })
  const floor = part('floor', x, y + 2, z)
  assert.equal(validate([floor], p, { x: 0, y: 0, z: 0 }), 'Landmark in footprint')
  world.set([part('roof', x + 10, y + 5, z)])
  assert.ok(world.sheltered(x + 10, y + 2, z))
  assert.ok(!world.sheltered(x + 10, y + 7, z))
  world.set([])
  assert.ok(!world.sheltered(x + 10, y + 2, z))
  assert.ok(world.occupied(x, y, z))
  assert.ok(world.obstruction(x, y, z))
  const visitor = { x, y: y + 5.6, z, vy: -1 }
  assert.equal(world.walk(visitor, y + 4, 1.6), y + 4)
})
