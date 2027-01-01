import assert from 'node:assert/strict'
import test from 'node:test'
import { Mine, mines, column } from '../src/terraform/mine.ts'
import { meshSection } from '../src/terraform/volume.ts'
import { SIZE, ground } from '../src/world/field.ts'
import { Earth } from '../src/terraform/field.ts'
import { Explorer } from '../src/sim/explorer.ts'
import { motionSettings, stepOffset } from '../src/sim/motion.ts'
import { cameraClear } from '../src/sim/freeCamera.ts'
import { keels } from '../src/world/island.ts'
import { fits } from '../src/terraform/contact.ts'

const flat = () => {
  const h = new Float32Array(SIZE * SIZE).fill(65)
  const m = new Mine(h)
  mines.set(h, m)
  return m
}
const near = (a, b, eps = 0.01) => assert.ok(Math.abs(a - b) < eps, a + ' versus ' + b)
const at = (x, y, z) => ({ x, y, z })
function fly(p, ticks, ...codes) {
  const keys = new Set(codes)
  for (let i = 0; i < ticks; i++) p.step(keys, false)
}

test('slow camera caps combined axes and sheds boost inertia even with tools active', () => {
  const p = new Explorer(flat().h)
  Object.assign(p, at(0, 85, 0), { pitch: -0.5, yaw: 0, airborne: true, slow: true })
  p.motion.slowSpeed = 0.75
  const speed = () => Math.hypot(p.vx, p.vy, p.vz)
  fly(p, 90, 'KeyW', 'KeyD', 'Space')
  near(speed(), 0.75)
  assert.ok(p.x > 0 && p.y > 85 && p.z > 0)
  fly(p, 18, 'KeyW', 'ShiftLeft')
  assert.ok(speed() > 25)
  fly(p, 1, 'KeyW')
  assert.ok(speed() <= 0.75001)
  const z = p.z
  fly(p, 24)
  assert.equal(speed(), 0)
  assert.ok(p.z - z < 0.02)
  p.excavating = true
  fly(p, 90, 'KeyQ')
  near(p.vy, -0.75)
  p.toggle()
  assert.equal(p.slow, false)
})
test('distant daylight reaches an open cut but leaves the chamber below in shadow', () => {
  const m = flat()
  m.stamp(at(4, 65, 4), 2.5, false, 62)
  m.stamp(at(4, 56, 4), 2.5, false, 53)
  m.finish()
  const { positions, normals } = meshSection(m.section(column(4, 4)))
  let cut = 0,
    cave = 0
  for (let i = 0; i < positions.length; i += 3) {
    const y = positions[i + 1]
    if (Math.hypot(positions[i] - 4, positions[i + 2] - 4) > 1) continue
    const length = Math.hypot(normals[i], normals[i + 1], normals[i + 2])
    if (y > 60 && y < 64) {
      near(1 / length - 1, 65 - y)
      cut++
    } else if (y < 60) {
      near(length - 1, 65 - y)
      cave++
    }
  }
  assert.ok(cut && cave)
})

test('step smoothing settles without changing support, jump or teleport height', () => {
  let offset = stepOffset(0, 0.25, true)
  near(0.25 + offset, 0.05)
  assert.equal(stepOffset(offset, 0.05, false), 0)
  assert.equal(stepOffset(offset, 3, true), 0)
  for (let i = 0; i < 32; i++) offset = stepOffset(offset, 0, true)
  assert.equal(offset, 0)
  const p = new Explorer(flat().h)
  p.motion.reduced = true
  fly(p, 65, 'KeyW')
  assert.ok(p.stride > 0)
  assert.equal(p.eyeY, p.y)
})

test('invalid saved movement preferences cannot break the camera', () => {
  assert.deepEqual(
    motionSettings({ reduced: 'yes', bob: null, look: Infinity, flightLook: -1, fov: 55, slowSpeed: 0.1 }),
    { reduced: false, bob: 75, look: 100, flightLook: 25, fov: 14, slowSpeed: 0.25 },
  )
})

test('boosted free camera stays inside a bore and slides down the side instead of entering rock', () => {
  const m = flat()
  for (let z = -4; z <= 18; z += 0.5) m.stamp(at(0, 50, z), 2, false)
  m.finish()
  const p = new Explorer(m.h)
  Object.assign(p, at(0, 50, 0), { yaw: 0, pitch: 0 })
  p.toggle()
  assert.equal(p.noClip, false)
  fly(p, 12, 'KeyW', 'KeyD', 'ShiftLeft')
  assert.ok(p.z > 5 && p.x > 1 && p.x < 1.9, JSON.stringify([p.x, p.y, p.z]))
  assert.ok(cameraClear(p))
  for (const [key, direction] of [
    ['KeyE', 1],
    ['KeyQ', -1],
    ['KeyW', 0],
  ]) {
    p.stop()
    Object.assign(p, at(0, 50, 0))
    fly(p, 50, key, 'ShiftLeft')
    assert.ok(cameraClear(p))
    if (direction) assert.ok((p.y - 50) * direction > 1.4 && (p.y - 50) * direction < 1.9)
    else assert.ok(p.z > 19 && p.z < 20)
  }
  p.noClip = true
  fly(p, 8, 'KeyW', 'ShiftLeft')
  assert.ok(p.z > 21 && !cameraClear(p))
  p.reset()
  assert.ok(!p.noClip && !p.airborne)
})

test('free camera respects the underside, a new opening and a restored thin shelf', () => {
  const h = new Float32Array(SIZE * SIZE).fill(1)
  keels.set(h, new Float32Array(h.length).fill(0.5))
  const m = new Mine(h)
  mines.set(h, m)
  const p = new Explorer(h)
  Object.assign(p, at(0, -25, 0), { airborne: true })
  fly(p, 30, 'KeyE', 'ShiftLeft')
  assert.ok(p.y < 0.26 && p.y > 0)
  m.stamp(at(0, 0.75, 0), 2, false)
  m.finish()
  fly(p, 20, 'KeyE', 'ShiftLeft')
  assert.ok(p.y > 12)
  m.reverse(false, () => true)
  fly(p, 60, 'KeyQ', 'ShiftLeft')
  assert.ok(p.y > 1.2 && p.y < 1.5)
})

test('free camera stops at closed doors and decks and fits through open doors at full speed', () => {
  const p = new Explorer(flat().h)
  const start = at(0, 67, -24)
  const door = { ...at(0, 65, 0), kind: 'door', rot: 0, rise: 3.2, finish: 0, active: false, id: 'a' }
  p.structures.set([door])
  Object.assign(p, start, { airborne: true, pitch: 0, yaw: 0 })
  fly(p, 35, 'ShiftLeft', 'KeyW')
  assert.ok(p.z < -0.3 && p.z > -0.5)
  p.structures.set([{ ...door, active: true }])
  fly(p, 35, 'ShiftLeft', 'KeyW')
  assert.ok(p.z > 30)
  p.stop()
  p.structures.set([{ ...door, kind: 'platform', y: 68 }])
  Object.assign(p, at(0, 100, 0))
  fly(p, 45, 'ShiftLeft', 'KeyQ')
  assert.ok(p.y > 68.2 && p.y < 68.5)
  p.toggle()
  near(p.y, 69.73)
  assert.ok(!p.noClip && !p.airborne)
})

test('minimum sphere and stacked cavities leave uncut rock above, between and below', () => {
  const m = flat()
  for (const y of [53, 44]) {
    for (let x = -12; x <= 12; x += 0.5) m.stamp(at(x, y, 0), 1, false)
    m.finish()
  }
  const layers = m.levels(0, 0)
  assert.equal(layers.length, 5)
  ;[65, 54, 52, 45, 43].forEach((v, i) => near(layers[i], v))
  assert.ok(m.value(0, 56, 0) < 0 && m.value(0, 48, 0) < 0 && m.value(0, 44, 0) > 0)
  assert.equal(m.top(0, 0), 65)
  assert.equal(ground(m.h, 0, 0), 65)
  const hit = m.ray(at(4, 44, 0), Math.PI / 2, 0, 0.5)
  near(hit.point.x, 13.5, 0.02)
  assert.equal(m.undo.length, 2)
  const copy = flat()
  copy.load(structuredClone(m.snapshot()))
  assert.deepEqual(copy.levels(0, 0), layers)
  assert.ok(copy.reverse(false, () => true) === undefined)
  assert.throws(() => copy.load(new Map([[0, new Float32Array(32)]])))
})
test('3D strokes are atomic, cancellable, reversible and backfill never adds above the host', () => {
  const m = flat()
  m.stamp(at(0, 63, 0), 4, false)
  m.finish()
  assert.equal(m.levels(0, 0).length, 1)
  near(m.top(0, 0), 59)
  const stored = structuredClone(m.snapshot())
  m.stamp(at(0, 60, 0), 5, false)
  m.finish(true)
  assert.deepEqual(m.snapshot(), stored)
  m.stamp(at(0, 63, 0), 5, true)
  m.finish()
  near(m.top(0, 0), 65)
  assert.equal(m.blocks.size, 0)
  m.reverse(false, () => true)
  assert.deepEqual(m.snapshot(), stored)
  m.reverse(true, () => false)
  assert.deepEqual(m.snapshot(), stored)
  m.reverse(true, () => true)
  assert.equal(m.blocks.size, 0)
})
test('edited host and meshed crossings agree at vertices on both sides of a block seam', () => {
  const m = flat()
  const earth = new Earth(m.h)
  earth.dab(
    { tool: 'Lower', radius: 7, strength: 1, hardness: 0.56, square: false, level: 0, interval: 1 },
    at(0, 65, 1),
    undefined,
    6,
  )
  earth.finish()
  for (let x = -7; x < 8; x += 0.65) m.stamp(at(x, 57, 3.25), 2.6, false, 55.55)
  m.finish()
  const edges = []
  for (const x of [-8, 0]) {
    const geom = meshSection(m.section(column(x, 0)))
    const { positions: v, indices: t } = geom
    assert.ok(t.length > 2000)
    const edge = new Set()
    for (let i = 0; i < v.length; i += 3) {
      near(m.value(v[i], v[i + 1], v[i + 2]), 0, 0.001)
      if (v[i] === 0) edge.add([v[i + 1], v[i + 2]].join(','))
    }
    edges.push(edge)
  }
  assert.ok(edges[0].size > 20)
  assert.deepEqual(...edges)
})
test('walk through a level bore, stop at rock or a low roof and refuse to seal around a walker', () => {
  const m = flat()
  for (let z = -8; z <= 16; z += 0.5) m.stamp(at(0, 50, z), 1.35, false, 48.92)
  m.finish()
  const p = new Explorer(m.h)
  Object.assign(p, at(0, 50, 0), { airborne: true, yaw: 0, pitch: 0 })
  p.toggle()
  near(p.y, 50.65)
  let peak = p.y
  for (let i = 0; i < 140; i++) {
    p.step(new Set(['KeyW']), i === 1)
    peak = Math.max(peak, p.y)
  }
  assert.ok(peak > 50.8 && peak < 51.32)
  assert.ok(p.grounded && p.z > 6)
  assert.ok(fits(m, p))
  assert.equal(
    m.reverse(false, () => fits(m, p)),
    undefined,
  )
  for (let i = 0; i < 90; i++) p.step(new Set(['KeyD']), false)
  assert.ok(p.x > 0.35 && p.x < 1.1)
  near(p.y, 50.65, 0.3)
  assert.ok(p.y < 60)
})

test('leaving the free camera respects a chamber deck and avoids trapping the player in a crawlspace', () => {
  const m = flat()
  m.stamp(at(0, 43, 0), 4, false, 41)
  m.stamp(at(0, 54, 0), 1, false, 53.6)
  m.finish()
  const p = new Explorer(m.h)
  p.structures.set([
    { ...at(0, 42, 0), id: 'pad', kind: 'platform', rot: 0, finish: 0, rise: 3.2, active: false },
  ])
  Object.assign(p, at(0, 45, 0), { airborne: true })
  p.toggle()
  near(p.y, 43.73)
  assert.ok(fits(m, p))
  Object.assign(p, at(0, 54, 0), { airborne: true, grounded: false, slow: true })
  assert.match(p.toggle(), /taller space/)
  assert.ok(p.airborne && p.slow && !p.grounded)
  near(p.y, 54)
  Object.assign(p, at(0, 45, 0))
  p.toggle()
  assert.ok(!p.airborne && fits(m, p))
  near(p.y, 43.73)
})

test('a descending drill can turn, follow the aimed face and break back into daylight', () => {
  const m = flat()
  const p = at(-10, 68, -26)
  const forward = Math.PI / 4
  const down = Math.PI / 5
  const direction = Math.cos(down) * Math.SQRT1_2
  // Aim through a sloped entrance across several block boundaries.
  let distance = 0
  for (let n = 0; n < 10; n++) {
    const aim = m.ray(p, forward, down, 0.35)
    assert.ok(aim && aim.distance > distance + 1.8)
    distance = aim.distance
    m.stamp(aim.point, 2.2, false)
  }
  m.finish()
  const turn = at(p.x + direction * distance, p.y - Math.sin(down) * distance, p.z + direction * distance)
  assert.ok(m.span(turn.x, turn.y, turn.z).ceiling < 60)
  assert.equal(m.top(turn.x, turn.z), 65)
  for (let n = 0; n < 12; n++) {
    const aim = m.ray(turn, forward + Math.PI / 2, -down, 0.35)
    if (!aim) break
    m.stamp(aim.point, 2.2, false)
  }
  m.finish()
  assert.equal(m.ray(turn, forward + Math.PI / 2, -down, 0), undefined)
  assert.equal(m.top(turn.x, turn.z), 65)
  assert.ok(m.reverse(false, () => true))
  assert.ok(m.ray(turn, forward + Math.PI / 2, -down, 0).distance < 3)
})

test('a 200 m tunnel beneath a mountain stores only the excavated band', () => {
  const m = flat()
  m.h.fill(620)
  for (let x = -100; x <= 100; x += 2) m.stamp(at(x, 42, 0), 6, false, 40)
  m.finish()
  const bytes = m.blocks.size * 4096
  const copy = flat()
  copy.h.fill(620)
  copy.load(structuredClone(m.snapshot()))
  for (let x = -100; x <= 100; x += 4) {
    const room = copy.span(x, 42, 0)
    near(room.floor, 40)
    assert.ok(room.ceiling >= 47.5)
    near(copy.top(x, 0), 620)
    const section = copy.section(column(x, 0))
    assert.ok(section.layers < 32 && !section.surface)
  }
  assert.ok(bytes < 2 * 1024 * 1024)
  const section = copy.section(column(0, 0))
  const mesh = meshSection(section)
  console.log('Deep tunnel', {
    bytes,
    blocks: m.blocks.size,
    layers: section.layers,
    triangles: mesh.indices.length / 3,
  })
  assert.ok(mesh.indices.length > 300)
})
