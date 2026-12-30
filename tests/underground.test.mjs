import { rainCover } from '../src/living/cover.ts'
import { part } from '../src/build/parts.ts'
import test from 'node:test'
import assert from 'node:assert/strict'
import { Mine, mines } from '../src/terraform/mine.ts'
import { SIZE } from '../src/world/field.ts'
import { Subsurface, outdoors, width } from '../src/living/subsurface.ts'
import { Explorer } from '../src/sim/explorer.ts'
import { aim, proposal, validate } from '../src/build/placement.ts'

const at = (x, y, z) => ({ x, y, z })
const overhead = at(0, 1, 0)
const sample = (grid, x, y, z) => {
  const o = grid.origin
  const p = 4 * (x - o.x + width * (z - o.z) + width * width * (y - o.y))
  return [...grid.pixels.slice(p, p + 4)]
}
function mine() {
  const h = new Float32Array(SIZE * SIZE).fill(65)
  const m = new Mine(h)
  mines.set(h, m)
  return m
}
function passage() {
  const m = mine()
  for (let y = 50; y <= 66; y++) m.stamp(at(0, y, -10), 2.5, false, 48.4)
  for (let z = -10; z <= 16; z++) m.stamp(at(0, 50, z), 2.5, false, 48.4)
  m.finish()
  return m
}
test('upper crossing for weather agrees with collision across a portal and a second level', () => {
  const m = passage()
  m.stamp(at(0, 42, -10), 3, false)
  m.finish()
  for (let k = -30; k <= 10; k++)
    for (let i = -10; i <= 10; i++) {
      const h = m.skyHeight(i, k),
        top = m.top(i * 0.5, k * 0.5)
      assert.ok(Math.abs(h - top) < 0.0001, [i, k, h, top].join(','))
    }
  assert.ok(m.skyHeight(0, -20) < 49)
  assert.equal(m.skyHeight(0, 0), 65)
  assert.ok(m.span(0, 42, -10).ceiling < 46)
})
test('a vertical cut admits overhead light but its wall blocks oblique sunlight', () => {
  const grid = new Subsurface(passage()),
    eye = at(0, 50, -10)
  grid.update(eye, overhead, 0.1)
  assert.deepEqual(sample(grid, 0, 50, -10), [255, 255, 0, 255])
  assert.equal(grid.listener.roofed, false)
  const rev = grid.revision
  grid.update(eye, overhead, 0.1)
  assert.equal(grid.revision, rev)
  grid.update(eye, at(0.8, 0.6, 0), 0.1)
  assert.deepEqual(sample(grid, 0, 50, -10), [255, 255, 0, 0])
  assert.equal(grid.revision, rev + 1)
})
test('skylight follows a bend, fades with distance and cannot enter a separate room', () => {
  const m = passage()
  for (let x = 0; x <= 7; x++) m.stamp(at(x, 50, -2), 2, false)
  m.stamp(at(-6, 50, -2), 2, false)
  m.finish()
  const grid = new Subsurface(m)
  grid.update(at(0, 50, 0), overhead, 1)
  const near = sample(grid, 0, 50, -6),
    far = sample(grid, 0, 50, 9),
    turn = sample(grid, 7, 50, -2)
  assert.ok(near[0] > turn[0] && turn[0] > far[0] && turn[0] > 0)
  assert.deepEqual(near.slice(1), [0, 0, 0])
  assert.deepEqual(sample(grid, -6, 50, -2), [0, 0, 0, 0])
  assert.deepEqual(sample(grid, -3, 50, -2), [0, 0, 255, 0])
  assert.ok(grid.listener.cover > 12 && grid.listener.shelter > 0.8)
  grid.update(at(124, 80, 93), overhead, 0.1)
  assert.equal(grid.active, false)
  assert.deepEqual(grid.listener, outdoors())
})
test('sealing a corridor removes the sky path, and undo, redo and reload rebuild it', () => {
  const m = passage(),
    grid = new Subsurface(m)
  function probe(g) {
    g.invalidate()
    g.update(at(0, 50, 1), overhead, 0.1)
    return sample(g, 0, 50, 1)[0]
  }
  const before = probe(grid)
  assert.ok(before > 0)
  m.stamp(at(0, 50, -4), 3.3, true)
  m.finish()
  assert.equal(probe(grid), 0)
  m.reverse(false, () => true)
  assert.equal(probe(grid), before)
  m.reverse(true, () => true)
  assert.equal(probe(grid), 0)
  const other = mine()
  other.load(structuredClone(m.snapshot()))
  assert.equal(probe(new Subsurface(other)), 0)
})
test('a half-metre rock division between adjacent air probes stays opaque', () => {
  const m = mine()
  for (let y = 54; y <= 66; y++) m.stamp(at(0, y, 0), 2, false, 53.75)
  m.stamp(at(0, 51, 0), 2.1, false)
  m.finish()
  assert.ok(m.value(0, 53, 0) > 0 && m.value(0, 53.5, 0) < 0 && m.value(0, 54, 0) > 0)
  const grid = new Subsurface(m)
  grid.update(at(0, 51, 0), overhead, 0.1)
  assert.equal(sample(grid, 0, 51, 0)[0], 0)
})
test('Join seats a light against the lower ceiling and rejects a buried fixture', () => {
  const m = passage()
  m.stamp(at(0, 59, 1), 3, false)
  m.finish()
  const p = new Explorer(m.h)
  Object.assign(p, at(0, 50, 1))
  const site = p.structures
  const target = aim(site, p, 0, -Math.PI / 2)
  const options = { tool: 'lamp', snap: 'Join', offset: 0, rot: 1, finish: 0 }
  const snapped = proposal(site, target, options)
  assert.equal(snapped.label, 'Rock ceiling')
  assert.equal(snapped.issue, undefined)
  const broken = proposal(site, { ...target, z: -10 }, options)
  assert.match(broken.issue, /ceiling/)
  assert.ok(snapped.y > 52 && snapped.y < 52.6)
  assert.equal(validate(snapped.items, p, at(100, 80, 100)), '')
  const buried = proposal(site, target, { ...options, offset: 0.5 })
  assert.ok(validate(buried.items, p, at(100, 80, 100)))
  assert.equal(aim(site, p, 0, Math.PI / 2).rockCeiling, undefined)
})
test('rain texture protects rock and constructed roofs while leaving nearby shafts open', () => {
  const m = passage(),
    site = new Explorer(m.h).structures,
    grid = new Subsurface(m)
  const eye = at(0, 50, 0)
  const data = new Uint8Array(256 * 256 * 4),
    roof = { x: 0, z: 0 }
  const height = (x, z) => {
    const i = Math.floor((x - roof.x + 32) * 4),
      j = Math.floor((z - roof.z + 32) * 4)
    const a = (i + 256 * j) * 4
    return (data[a] * 256 + data[a + 1]) / 32 - 128
  }
  grid.update(eye, overhead, 1)
  const fill = () => rainCover(data, roof, -1.2, 0.26, grid, site)
  fill()
  assert.equal(height(0, 0), 65)
  assert.ok(height(0, -10) < 49)
  assert.ok(height(-0.5, -10) < 49)
  site.set([part('roof', 0, 54, -10, 0, 0), part('roof', 0, 54, 0, 0, 0)])
  fill()
  assert.equal(height(0, -10), 54)
  assert.equal(height(0, 0), 65)
  site.set([])
  fill()
  assert.ok(height(0, -10) < 49)
})
test('camera and sun vectors with component getters reuse the local grid between frames', () => {
  const grid = new Subsurface(passage())
  class Direction {
    get x() {
      return 0
    }
    get y() {
      return 1
    }
    get z() {
      return 0
    }
  }
  const sun = new Direction(),
    eye = at(0, 50, 0)
  grid.update(eye, sun, 0.016)
  const a = grid.revision
  for (let j = 0; j < 35; j++) grid.update(eye, sun, 0.016)
  assert.equal(grid.revision, a)
  const before = grid.geometryRevision
  grid.update(eye, at(1, 0, 0), 0.016)
  assert.equal(grid.geometryRevision, before)
  grid.update(at(0, 50, 11), sun, 0.016)
  assert.equal(grid.geometryRevision, before + 1)
})
