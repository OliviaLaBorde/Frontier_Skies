import { wheelStrength, paintPercent } from '../src/terraform/pigment.ts'
import { Contacts } from '../src/sim/contacts.ts'
import assert from 'node:assert/strict'
import test from 'node:test'
import { Landscape, featureId, pageBytes } from '../src/terraform/landscape.ts'
import { pickFeature, insideStroke } from '../src/terraform/clearing.ts'
const at = (x, z, y = 50) => ({ x, z, y })
const point = at(0, 0),
  brush = { square: false, radius: 3, hardness: 0.55, strength: 1 }
test('paint keeps half-point steps, faint mixed layers and a working low-strength eraser', () => {
  let strength = 1
  for (let i = 0; i < 18; i++) strength = wheelStrength(strength, -1)
  assert.equal(strength, 0.1)
  for (let i = 19; i >= 1; i--) {
    strength = wheelStrength(strength, -1)
    assert.equal(paintPercent(strength), i / 2)
  }
  assert.equal(wheelStrength(strength, -1), 0.005)
  assert.equal(wheelStrength(0.1, 1), 0.15)
  assert.equal(wheelStrength(0.105, -1), 0.1)
  const w = new Landscape(),
    weak = { ...brush, strength }
  w.paint(point, point, weak, 0, false)
  w.paint(point, point, { ...weak, strength: 0.015 }, 1, false)
  w.finish()
  assert.equal(w.sample(4096, 4096, 0), 1)
  assert.equal(w.sample(4096, 4096, 1), 4)
  w.paint(point, point, weak, 0, true)
  w.finish()
  assert.equal(w.sample(4096, 4096, 0), 0)
  assert.equal(w.sample(4096, 4096, 1), 3)
})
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

test('glow strokes stay on the aimed layer across brick seams and vertical paths', () => {
  const w = new Landscape(),
    p = at(0, 0, 0),
    up = { x: 0, y: 1, z: 0 }
  w.illuminate(p, p, up, { ...brush, radius: 8 }, 0, false)
  w.finish()
  const before = structuredClone(w.snapshot())
  assert.ok(w.lumen.size > 4)
  assert.equal(w.pages.size, 0)
  assert.equal(w.cover(0, 0), 0)
  const key = 1024 * (4194304 + 2048 + 1)
  assert.equal(w.lumen.get(key)[0], 255)
  assert.equal(w.lumen.get(key - 1)[7 * 4], 255)
  assert.equal(w.lumen.get(key)[4 * 64 * 4], 0)
  const a = at(0, 0, 8),
    b = at(0, 0, 19)
  w.illuminate(a, b, { x: 1, y: 0, z: 0 }, brush, 3, false)
  w.finish()
  assert.equal(w.lumen.get(key + 4194304 * 4)[3], 255)
  assert.deepEqual(w.lumen.get(key), before.lumen.get(key))
  const after = structuredClone(w.snapshot())
  w.reverse(false, () => true)
  assert.deepEqual(w.snapshot(), before)
  w.reverse(true, () => true)
  assert.deepEqual(w.snapshot(), after)
  w.illuminate(a, b, { x: 1, y: 0, z: 0 }, brush, 3, true)
  w.finish(true)
  assert.deepEqual(w.snapshot(), after)
  const other = new Landscape()
  other.load(structuredClone(after))
  assert.deepEqual(other.snapshot(), after)
  assert.throws(() => other.load({ ...after, lumen: new Map([[key, new Uint8Array(3)]]) }))
})

test('all seven pigments mix across seams and legacy bricks survive undo, reload and erasure', async () => {
  const { lumenId, lumenBytes, extendedBytes, patterns } = await import('../src/terraform/lumen.ts')
  const w = new Landscape(),
    p = at(0, 0, 0),
    up = at(0, 0, 1),
    key = lumenId(0, 0, 0)
  const dab = (channel, strength, erase = false) => {
    w.illuminate(p, p, up, { ...brush, strength }, channel, erase)
    w.finish()
  }
  assert.equal(patterns.length, 7)
  for (let c = 0; c < 4; c++) dab(c, 0.1)
  const existing = structuredClone(w.snapshot())
  assert.equal(w.lumen.get(key).length, lumenBytes)
  dab(4, 0.005)
  w.reverse(false, () => true)
  assert.deepEqual(w.snapshot(), existing)
  w.reverse(true, () => true)
  dab(5, 0.015)
  dab(6, 0.02)
  const mixed = w.lumen.get(key)
  assert.equal(mixed.length, extendedBytes)
  assert.ok(mixed.subarray(0, 4).every(Boolean))
  assert.deepEqual([...mixed.subarray(lumenBytes, lumenBytes + 3)], [1, 4, 5])
  assert.deepEqual([...w.lumen.get(key - 1).subarray(lumenBytes + 21, lumenBytes + 24)], [1, 4, 5])
  const restored = new Landscape()
  restored.load(structuredClone(w.snapshot()))
  assert.deepEqual(restored.snapshot(), w.snapshot())
  dab(0, 1, true)
  assert.equal(w.lumen.size, 0)
  w.reverse(false, () => true)
  assert.deepEqual(w.snapshot(), restored.snapshot())
})

test('faint mixed stamps keep pigment and style across negative brick boundaries', async () => {
  const { readGlow, lumenId, styledBytes, extendedBytes } = await import('../src/terraform/lumen.ts')
  const w = new Landscape(),
    p = at(-3.5, -3.5, -3.75),
    up = at(0, 0, 1)
  const style = [200, 0, 156],
    mix = Array(7).fill(1 / 7)
  w.illuminate(p, p, up, { ...brush, strength: 0.005, mix, style }, 0, false)
  w.finish()
  const key = lumenId(-1, -1, -1)
  const page = w.lumen.get(key)
  assert.equal(page.length, styledBytes)
  const sample = readGlow(w.lumen, p, up)
  assert.deepEqual(sample.style, style)
  assert.equal(
    sample.mix.reduce((a, b) => a + b),
    1,
  )
  const neighbor = w.lumen.get(key - 1)
  assert.deepEqual(page.slice(0, 4), neighbor.slice(28, 32))
  assert.deepEqual(neighbor.slice(extendedBytes + 21, extendedBytes + 24), new Uint8Array(style))
  const original = structuredClone(w.snapshot())
  const other = new Landscape()
  other.load(original)
  assert.deepEqual(other.snapshot(), w.snapshot())
  w.illuminate(p, p, up, brush, 0, true)
  w.finish()
  assert.equal(w.lumen.size, 0)
  w.reverse(false, () => true)
  assert.deepEqual(w.snapshot(), original)
  w.reverse(true, () => true)
  assert.equal(w.lumen.size, 0)
  w.paint(point, point, { ...brush, strength: 0.005, mix: Array(5).fill(0.2) }, 0, false)
  assert.equal(
    [0, 1, 2, 3, 4].reduce((total, i) => total + w.sample(4096, 4096, i), 0),
    1,
  )
})
test('custom styles mix by coverage and undo restores a legacy brick byte for byte', async () => {
  const { readGlow, lumenBytes, lumenId } = await import('../src/terraform/lumen.ts')
  const w = new Landscape(),
    p = at(0, 0, -0.25),
    up = at(0, 0, 1)
  const dab = (strength, style, erase = false) => {
    w.illuminate(p, p, up, { ...brush, strength, style }, 0, erase)
    w.finish()
    return readGlow(w.lumen, p, up)
  }
  assert.deepEqual(dab(1).style, [100, 100, 100])
  const original = structuredClone(w.snapshot())
  assert.equal(w.lumen.get(lumenId(0, 0, 0)).length, lumenBytes)
  assert.deepEqual(dab(0.5, [200, 0, 150]).style, [150, 50, 125])
  const faded = dab(0.5, undefined, true)
  assert.deepEqual(faded.style, [150, 50, 125])
  assert.equal(faded.mix[0], 128)
  w.reverse(false, () => true)
  w.reverse(false, () => true)
  assert.deepEqual(w.snapshot(), original)
})
test('luminous color spreads through cave air and stops at a solid probe wall', async () => {
  const { spillField } = await import('../src/render/lumenSpill.ts')
  const { lumenId, lumenBytes } = await import('../src/terraform/lumen.ts')
  const block = new Uint8Array(lumenBytes)
  block[2] = 255
  const paint = new Map([[lumenId(0, 0, 0), block]])
  const grid = { origin: { x: -30, y: -34, z: -28 }, pixels: new Uint8Array(64 * 64 * 48 * 4) }
  const color = (x) => ((64 + 28) * 2048 + 2 * 64 + x) * 4
  const diffuse = spillField()
  const open = diffuse(grid, paint)
  assert.equal(open[color(30)], 255)
  assert.ok(open[color(34)] > 0 && open[color(34)] < open[color(31)])
  for (let i = 32; i < 64 * 64 * 48; i += 64) grid.pixels[i * 4 + 2] = 255
  const closed = diffuse(grid, paint)
  assert.ok(closed[color(31)] > 0)
  assert.equal(closed[color(33)], 0)
  assert.equal(diffuse(grid, new Map()), undefined)
  const dark = new Uint8Array(5120)
  dark.set(block)
  assert.equal(diffuse(grid, new Map([[lumenId(0, 0, 0), dark]])), undefined)
})
