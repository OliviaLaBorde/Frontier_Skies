import { rainCover } from '../src/living/cover.ts'
import { part } from '../src/build/parts.ts'
import test from 'node:test'
import assert from 'node:assert/strict'
import { Mine, mines } from '../src/terraform/mine.ts'
import { SIZE } from '../src/world/field.ts'
import { Subsurface, outdoors, width } from '../src/living/subsurface.ts'
import { Explorer } from '../src/sim/explorer.ts'
import { aim, proposal, validate } from '../src/build/placement.ts'
import { protect } from '../src/terraform/target.ts'
import { blocksHistory, fillMask, rememberBuilds } from '../src/terraform/outpost.ts'
import { frame, profile, refine, stampAt } from '../src/terraform/refine.ts'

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
test('floor edges can enter a curved tunnel wall while an exposed strip remains walkable', () => {
  const m = passage()
  const p = new Explorer(m.h)
  const craft = at(100, 80, 100)
  const site = p.structures
  const centre = { ...part('floor', 0, 50, 0), id: 'centre' }
  site.set([centre])
  const edge = proposal(
    site,
    { ...at(1.9, 50, 0), hit: centre, distance: 2 },
    { tool: 'floor', snap: 'Join', offset: 0, rot: 0, finish: 0 },
  ).items[0]
  assert.equal(edge.x, 4)
  assert.ok(m.value(edge.x, 50, 0) < 0 && m.value(2.25, 50, 0) > 0)
  assert.equal(validate([edge], p, craft), '')
  site.set([centre, { ...edge, id: 'edge' }])
  assert.equal(site.walk({ ...at(2.2, 51.73, 0), vy: 0 }, 50, 1.73), 50)
  assert.match(validate([edge], p, craft), /Overlaps/)
  site.set([])
  assert.equal(validate([edge], p, at(2, 51, 0)), 'Aircraft clearance')
  Object.assign(p, at(2.25, 51, 0))
  assert.equal(validate([edge], p, craft), 'Move clear of the site')
  Object.assign(p, at(0, 52, 10))
  for (const kind of ['floor', 'raised', 'triFloor', 'roundFloor']) {
    assert.equal(validate([part(kind, 4.35, 50, 0)], p, craft), '', kind)
    assert.ok(validate([part(kind, 4.6, 50, 0)], p, craft), kind)
  }
  // The same horizontal position above the tunnel must still be rejected.
  assert.ok(validate([part('floor', 4, 56, 0)], p, craft))
  assert.equal(validate([part('floor', 1, 50, 0)], p, craft), '')
  assert.equal(validate([part('floor', 0, 48.38, 0)], p, craft), 'Floor hidden in rock')
  assert.equal(validate([{ ...edge, angle: 37 }], p, craft), '')
  for (const kind of ['foundation', 'wall', 'roof', 'hatch', 'pad', 'lamp'])
    assert.ok(validate([part(kind, 4, 50, 0)], p, craft), kind)
})

test('excavation can cross a build footprint without changing surface, launch or aircraft protections', () => {
  const p = new Explorer(mine().h),
    craft = at(100, 75, 100)
  p.structures.set([part('floor', 0, 50, 0)])
  const area = { x0: -1, x1: 1, z0: -1, z1: 1 }
  assert.match(protect(p, craft, area), /outpost/)
  assert.equal(protect(p, craft, area, 'excavate'), '')
  assert.equal(protect(p, at(0, 50, 0), area, 'excavate'), 'Parked aircraft')
  assert.equal(
    protect(p, craft, { x0: -238, x1: -232, z0: -630, z1: -616 }, 'excavate'),
    'Protected launch site',
  )
})

test('backfill respects angled construction locally while allowing changes above and beside it', () => {
  for (const shape of ['Drill', 'Box', 'Cylinder']) {
    const m = mine()
    m.stamp(at(0, 50, 0), 6, false)
    m.finish()
    const site = new Explorer(m.h).structures
    site.set([{ ...part('floor', 0, 50, 0), angle: 37 }])
    const mask = fillMask(site, { x0: -6, x1: 6, z0: -6, z1: 6 })
    if (shape === 'Drill') m.stamp(at(0, 50, 0), 4, true, -Infinity, mask.reserved)
    else {
      const brush = { ...profile(), name: shape, radius: 4, length: 8, height: 8, align: 'Aim' }
      refine(m, stampAt(at(0, 50, 3.5), brush, frame(0, 0), true), undefined, undefined, mask.reserved)
    }
    assert.ok(mask.clipped, shape)
    assert.ok(m.value(0, 50, 0) > 0 && m.value(2.5, 50, 0) > 0, shape)
    assert.ok(m.value(0, 52, 0) < 0 && m.value(2.5, 50, 2.5) < 0, shape)
  }
})

test('excavation history can restore a wall beside original parts but cannot bury a later build', () => {
  const m = mine(),
    site = new Explorer(m.h).structures
  const deck = { ...part('floor', -12, 50, -18), id: 'deck' }
  site.set([deck])
  m.stamp(at(-13, 50, -17), 3, false)
  m.finish()
  const edit = m.undo.at(-1)
  rememberBuilds(site, edit)
  assert.equal(blocksHistory(site, edit, false), false)
  const panel = { ...part('wall', -13, 50, -17), id: 'panel', angle: 37 }
  site.set([deck, panel])
  assert.equal(blocksHistory(site, edit, false), true)
  assert.equal(blocksHistory(site, edit, true), false)
  site.set([deck, { ...panel, y: 60 }])
  assert.equal(blocksHistory(site, edit, false), false)
  m.stamp(at(-13, 50, -17), 2, true)
  m.finish()
  site.set([panel])
  assert.equal(blocksHistory(site, m.undo.at(-1), true), true)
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
