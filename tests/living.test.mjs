import { test } from 'node:test'
import assert from 'node:assert/strict'
import { Climate, celestial, forecast } from '../src/living/climate.ts'
import { locate, clearSites } from '../src/living/sites.ts'
import { bearing, Journal } from '../src/living/journal.ts'
import { generate } from '../src/world/generate.ts'
import { DEFAULT_SEED, ground, START } from '../src/world/field.ts'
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
