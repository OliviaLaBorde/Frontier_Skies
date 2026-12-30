import assert from 'node:assert/strict'
import test from 'node:test'
import { Mine } from '../src/terraform/mine.ts'
import { profile, frame, dot, along, orientation, stampAt, refine } from '../src/terraform/refine.ts'
import { SIZE } from '../src/world/field.ts'
import { fits } from '../src/terraform/contact.ts'
const at = (x, y, z) => ({ x, y, z })
const wall = at(0, 50, 0)
const h = new Float32Array(SIZE * SIZE).fill(75)
const straight = frame(0, 0)
const brush = (name, options = {}) => ({ ...profile(), name, ...options })
function bay() {
  const m = new Mine(h)
  refine(m, stampAt(at(0, 50, -11.5), brush('Box', { radius: 5, height: 6, length: 12 }), straight))
  m.finish()
  return m
}
function rough() {
  const m = bay()
  m.stamp(at(0, 50, -0.35), 1.35, false)
  m.stamp(at(-1, 51, 0.71), 1.09, true)
  m.finish()
  return m
}
const near = (a, b, e = 0.017) => assert.ok(Math.abs(a - b) < e, a + ' vs ' + b)
const zAt = (m, x, y = 50) => m.ray(at(x, y, -4), 0, 0, 0).hit.z
test('box dimensions and floor stay level across brick boundaries, overlap and backfill', () => {
  const m = new Mine(h),
    b = brush('Box', { align: 'Level', radius: 3, height: 5, length: 8 })
  for (let i = 0; i < 5; i++) refine(m, stampAt(at(0, 50, -10 + i * 7.5), b, straight))
  m.finish()
  for (let z = -9.5; z < 26.5; z += 0.13) {
    const s = m.span(0, 50, z)
    assert.ok(!s.solid)
    near(s.floor, 48.27)
    near(s.ceiling, 53.27)
    near(m.ray(at(0, 50, z), Math.PI / 2, 0, 0).hit.x, 3)
  }
  assert.equal(m.undo.length, 1)
  const edit = refine(m, stampAt(at(0, 50, 27.5), b, straight, true))
  assert.ok(edit.count > 0)
  m.finish()
  assert.ok(m.span(0, 50, 25).solid)
  assert.ok(!m.span(0, 50, 17).solid)
  m.reverse(false, () => true)
  assert.ok(!m.span(0, 50, 25).solid)
})
test('cylinders have constant cross-section on vertical and oblique axes', () => {
  for (const f of [frame(0.7, 0.56), frame(0, Math.PI / 2), frame(-1.1, -0.28)]) {
    const m = new Mine(h)
    const s = stampAt(wall, brush('Cylinder', { radius: 3, length: 14 }), f)
    refine(m, s)
    m.finish()
    for (let j = -5; j <= 5; j++)
      for (let i = 0; i < 16; i++) {
        const radial = along(along(at(0, 0, 0), f.right, Math.cos(i * 0.4)), f.up, Math.sin(i * 0.4))
        const center = along(s.point, f.axis, j)
        const testAt = (r) => {
          const v = along(center, radial, r)
          return m.value(v.x, v.y, v.z)
        }
        assert.ok(testAt(2.92) > 0 && testAt(3.08) < 0)
      }
    assert.ok(m.top(0, 0) === 75)
  }
})
test('Smooth reduces relief, Polish takes a smaller pass, and strength scales the edit', () => {
  function change(name, strength) {
    const m = rough(),
      initial = zAt(m, 0)
    const s = stampAt(at(0, 50, initial), brush(name, { radius: 3, strength }), straight)
    const first = refine(m, s)
    m.finish()
    assert.ok(first.samples > 0)
    near(zAt(m, 4), 0)
    return initial - zAt(m, 0)
  }
  const polish = change('Polish', 1),
    smooth = change('Smooth', 1),
    weak = change('Smooth', 0.25)
  assert.ok(polish > 0 && polish < smooth && weak > 0 && weak < smooth)
  assert.ok(smooth > 0.1)
})
test('flat walls are stable and a broad stroke leaves the opposing wall intact', () => {
  const m = bay()
  refine(m, stampAt(wall, brush('Smooth', { radius: 2 }), straight))
  near(zAt(m, 0), 0)
  const n = new Mine(h)
  n.stamp(wall, 2, false)
  n.finish()
  const before = n.ray(wall, Math.PI, 0, 0).distance
  refine(n, stampAt(at(0, 50, 2), brush('Smooth', { radius: 6 }), straight))
  assert.ok(n.ray(wall, 0, 0, 0).distance < 2)
  near(n.ray(wall, Math.PI, 0, 0).distance, before)
})
test('pinned Flatten cuts peaks and fills hollows on one plane through repeated passes', () => {
  const m = rough()
  assert.ok(zAt(m, -1, 51) < -0.2 && zAt(m, 0) > 0.9)
  const b = brush('Flatten', { radius: 3 })
  const pin = { point: wall, frame: straight }
  for (const x of [0, -1, 1]) {
    const s = stampAt(at(x, 50, zAt(m, x)), b, frame(1, 0.5), false, pin)
    near(s.point.z, 0)
    refine(m, s)
  }
  m.finish()
  for (let x = -1.5; x <= 1.5; x += 0.25) for (let y = 49; y <= 51; y += 0.25) near(zAt(m, x, y), 0)
  near(m.span(0, 50, -5).floor, 47)
  const shifted = stampAt(wall, { ...b, offset: 0.5 }, straight, false, pin)
  refine(m, shifted)
  near(zAt(m, 0), 0.5)
})
test('floor, ceiling and custom angled reference planes follow their selected axes', () => {
  const m = bay()
  for (const side of [-1, 1]) {
    const p = at(0, 50 + side * 3, -5)
    const b = brush('Flatten', { radius: 3, offset: 0.3, align: 'Surface' })
    const f = orientation(m, p, 0, -side * 1.4, b)
    near(f.axis.y, side)
    refine(m, stampAt(p, b, f))
    const s = m.span(0, 50, -5)
    near(side === 1 ? s.ceiling : s.floor, p.y + side * 0.3)
  }
  const b = brush('Flatten', { radius: 3, align: 'Custom', yaw: 17, tilt: 10 })
  const f = orientation(m, wall, 0.9, 0.8, b)
  near(dot(f.axis, f.right), 0)
  near(dot(f.axis, f.up), 0)
  refine(m, stampAt(wall, b, f))
  for (const x of [-1, 0, 1])
    for (const y of [49.5, 50, 50.5]) near(dot(at(x, y - 50, zAt(m, x, y)), f.axis), 0)
})
test('cancel, undo, redo and reload preserve exact rock bytes across brush types', () => {
  const m = rough(),
    before = structuredClone(m.snapshot())
  const pass = () => {
    for (const name of ['Smooth', 'Polish', 'Flatten'])
      refine(m, stampAt(wall, brush(name, { radius: 3 }), straight))
  }
  pass()
  m.finish(true)
  assert.deepEqual(m.snapshot(), before)
  pass()
  m.finish()
  const after = structuredClone(m.snapshot())
  assert.notDeepEqual(after, before)
  m.reverse(false, () => true)
  assert.deepEqual(m.snapshot(), before)
  m.reverse(true, () => true)
  assert.deepEqual(m.snapshot(), after)
  const n = new Mine(h)
  n.load(after)
  for (let i = -2; i <= 2; i += 0.5) near(zAt(n, i), zAt(m, i))
})
test('a stamp that would entomb the player rolls back before it reaches history', () => {
  const m = bay(),
    before = structuredClone(m.snapshot())
  const player = at(0, 50, -3)
  assert.ok(fits(m, player))
  const s = stampAt(wall, brush('Box', { radius: 3, height: 6 }), straight, true)
  assert.equal(
    refine(m, s, () => fits(m, player)),
    undefined,
  )
  assert.equal(m.finish(), undefined)
  assert.deepEqual(m.snapshot(), before)
  assert.equal(m.undo.length, 1)
  assert.ok(fits(m, player))
})
test('sweeping a finishing brush includes the space between two disjoint tips', () => {
  const m = bay()
  m.stamp(at(0, 50, -0.3), 1, false)
  m.finish()
  const b = brush('Flatten', { radius: 1 })
  const first = stampAt(at(-1.15, 50, 0), b, straight)
  const last = stampAt(at(1.15, 50, 0), b, straight)
  refine(m, first)
  assert.ok(zAt(m, 0) > 0.55)
  refine(m, last, undefined, first)
  near(zAt(m, 0), 0)
})
