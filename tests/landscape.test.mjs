import { Contacts } from '../src/sim/contacts.ts'
import assert from 'node:assert/strict'
import test from 'node:test'
import { Landscape, featureId, pageBytes } from '../src/terraform/landscape.ts'
import { pickFeature, insideStroke } from '../src/terraform/clearing.ts'
const at = (x, z, y = 50) => ({ x, z, y })
const point = at(0, 0),
  brush = { square: false, radius: 3, hardness: 0.55, strength: 1 }
const tree = { kind: 'Trees', ...at(0, 12), radius: 0.22, height: 14, angle: 0 }
const rock = { kind: 'Rocks', ...at(0, 5), radius: 1.1, height: 1.2, angle: 0 }
test('an intact tree blocks walking beside the trunk but not inside a tunnel beneath it', () => {
  const contacts = new Contacts()
  contacts.add({ ...tree, trunk: true })
  const p = { ...at(0.11, 12, 41) }
  contacts.resolve(p, 39.27)
  assert.equal(p.x, 0.11)
  p.y = 51.73
  contacts.resolve(p, 50)
  assert.ok(p.x >= 0.5)
})
test('continuous paint crosses negative pages and blends without touching ground or cover restoration', () => {
  const w = new Landscape()
  w.paint(at(-34, 0), at(34, 0), brush, 1, false)
  w.finish()
  for (let x = -68; x <= 68; x++) assert.equal(w.sample(4096 + x, 4096, 1), 255)
  assert.ok(w.cover(-0.32, 2.1) > 0.1 && w.cover(0.23, 2.1) < 1)
  w.paint(point, point, { ...brush, strength: 0.5 }, 4, false)
  w.finish()
  assert.equal(w.sample(4096, 4096, 4), 128)
  assert.ok(w.sample(4096, 4096, 1) >= 127)
  w.paint(point, point, brush, 5, false)
  w.finish()
  w.paint(point, point, brush, 1, true)
  w.finish()
  assert.equal(w.cover(0, 0), 1)
  w.paint(point, point, brush, 5, true)
  w.finish()
  assert.equal(w.cover(0, 0), 0)
})
test('mixed object and area strokes reload, cancel and undo atomically, respecting blocked restorations', () => {
  const w = new Landscape()
  w.change(tree, false)
  w.change(rock, false)
  w.paint(point, tree, brush, 5, false)
  w.finish()
  assert.equal(w.removed.size, 2)
  const saved = structuredClone(w.snapshot())
  const other = new Landscape()
  other.load(saved)
  assert.deepEqual(other.snapshot(), saved)
  assert.equal(other.undo.length, 0)
  assert.equal(
    w.reverse(false, (f) => f !== tree),
    undefined,
  )
  assert.deepEqual(w.snapshot(), saved)
  w.reverse(false, () => true)
  assert.equal(w.pages.size + w.removed.size, 0)
  assert.equal(w.cleared.size, 0)
  w.reverse(true, () => true)
  w.change(tree, true)
  w.paint(point, tree, brush, 5, true)
  w.finish(true)
  assert.deepEqual(w.snapshot(), saved)
  assert.equal(w.change(tree, false), false)
  assert.ok(w.removed.has(featureId(tree.kind, tree.x, tree.z)))
  assert.equal(
    featureId(tree.kind, tree.x, tree.z),
    featureId(tree.kind, Math.fround(tree.x), Math.fround(tree.z)),
  )
})
test('direct aim respects trunks, rocks, filters, occlusion and area edges', () => {
  const p = { ...at(0, 0, 51.73), yaw: 0, pitch: 0 }
  assert.equal(pickFeature([tree, rock], p, 'All', 40).item, tree)
  assert.equal(pickFeature([tree, rock], p, 'All', 7), undefined)
  assert.equal(pickFeature([tree, rock], { ...p, pitch: 0.27 }, 'Rocks', 40).item, rock)
  assert.equal(pickFeature([tree], p, 'Rocks', 40), undefined)
  assert.equal(insideStroke(rock, point, tree, 1), true)
  assert.equal(insideStroke(at(-1.01, 5), point, tree, 1), false)
})
test('world bounds, empty tile cleanup, validation and bounded history', () => {
  const w = new Landscape()
  for (let i = 0; i < 70; i++) {
    w.paint(at(-2047, -2047), at(-2047, -2047), { ...brush, square: true, hardness: 1 }, i % 4, false)
    w.finish()
  }
  assert.equal(w.undo.length, 64)
  assert.deepEqual([...w.pages.keys()], [0])
  w.paint(at(-2047, -2047), at(-2047, -2047), { ...brush, square: true, hardness: 1 }, 1, true)
  w.finish()
  assert.equal(w.pages.size, 0)
  assert.throws(() => w.load({ pages: new Map([[65536, new Uint8Array(pageBytes)]]), removed: new Map() }))
  assert.throws(() => w.load({ pages: new Map(), removed: new Map([[0, tree]]) }))
})
