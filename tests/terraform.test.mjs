import assert from 'node:assert/strict'
import test from 'node:test'
import { Earth } from '../src/terraform/field.ts'
import { excavate, row } from '../src/terraform/volume.ts'
import { tileData } from '../src/world/mesh.ts'
import { SIZE, ground, indexAt } from '../src/world/field.ts'
import { Explorer } from '../src/sim/explorer.ts'
import { protect, aim } from '../src/terraform/target.ts'
import { digSite } from '../src/terraform/digSite.ts'
import { part } from '../src/build/parts.ts'

const flat = () => new Float32Array(SIZE * SIZE).fill(48)
const brush = (tool, values = {}) => ({
  tool,
  radius: 7,
  strength: 1,
  hardness: 0.65,
  square: false,
  level: 52,
  interval: 3,
  ...values,
})
test('both ends of the station and freight siding reserve hand digging on all headings', () => {
  const craft = { x: 500, z: 500 }
  for (const [dx, dz] of [
    [1, 0],
    [-1, 0],
    [0, 1],
    [0, -1],
  ]) {
    const h = flat(),
      p = new Explorer(h)
    const station = digSite({ kind: 'rail', ...center, dx, dz }, h)
    p.structures.digSites.push(station)
    for (const [a, c] of [
      [0, -16],
      [8, 9],
      [-7, 11],
      [4, -10],
    ]) {
      const point = station.world(a, c)
      const b = { x0: point.x - 1, x1: point.x + 1, z0: point.z - 1, z1: point.z + 1 }
      assert.equal(station.contains({ ...point, y: center.y }), true)
      assert.match(protect(p, craft, b, 'excavate'), /Buried/)
      assert.equal(protect(p, craft, b, 'spade'), '')
    }
  }
})
const center = { x: 0, y: 48, z: 0 }
const close = (a, b, eps = 0.0001) => assert.ok(Math.abs(a - b) < eps, a + ' vs ' + b)

test('sparse surface is reversible, deterministic and isolated from the generation buffer', () => {
  const f = new Earth(flat())
  f.dab(brush('Raise'), center)
  f.dab(brush('Lower'), { ...center, x: 6 })
  f.finish()
  assert.equal(f.undo.length, 1)
  assert.ok(f.quantities.cut > 0 && f.quantities.fill > 0)
  close(
    f.quantities.fill - f.quantities.cut,
    Array.from(f.offsets.values()).reduce((sum, d) => sum + d, 0),
  )
  const snap = f.snapshot()
  const sample = ground(f.heights, 1.8, 1.3)
  assert.ok(sample > 48)
  const copy = new Earth(flat())
  copy.load(snap)
  assert.equal(sample, ground(copy.heights, 1.8, 1.3))
  assert.equal(f.original[indexAt(0, 0)], 48)
  f.reverse(false)
  assert.equal(f.offsets.size, 0)
  assert.deepEqual(f.original, f.heights)
  f.reverse(true)
  assert.equal(ground(f.heights, 1.8, 1.3), sample)
  f.dab(brush('Smooth'), center)
  f.finish(true)
  assert.deepEqual(f.snapshot(), snap)
  f.dab(brush('Restore', { radius: 26 }), center)
  f.finish()
  assert.equal(f.offsets.size, 0)
  const invalid = new Earth(flat())
  snap.offsets[3] = Infinity
  assert.throws(() => invalid.load(snap))
  assert.equal(invalid.offsets.size, 0)
})

test('flatten, terraces, smooth, square footprint and two-point grade', () => {
  const f = new Earth(flat())
  f.dab(brush('Flatten', { square: true }), center)
  f.finish()
  assert.equal(f.sample(4, 4), 52)
  f.dab(brush('Terrace', { level: 48 }), center)
  f.finish()
  assert.equal(f.sample(0, 0), 51)
  f.dab(brush('Grade'), center, { ...center, x: 20, y: 60 })
  f.finish()
  close(f.sample(10, 1), 54)
  close(f.sample(5.5, 0), 51.3)
  f.dab(brush('Raise', { radius: 2 }), center)
  f.dab(brush('Smooth'), center)
  f.finish()
  assert.ok(f.sample(0, 0) < 49.45)
  const p = new Explorer(f.heights)
  Object.assign(p, { x: 0, z: 0, y: 60, pitch: 1.5, yaw: 0 })
  assert.deepEqual(aim(p, true), { x: 0, y: f.sample(0, 0), z: 0 })
  const craft = { x: 500, z: 500 }
  const edit = f.undo.at(-1)
  assert.equal(protect(p, craft, edit.bounds, edit), '')
  p.structures.set([part('platform', 0, 53, 0)])
  assert.match(protect(p, craft, edit.bounds, edit), /outpost/)
})
test('glasshouse reserves the whole room while permitting hand digging and its history', () => {
  const h = flat()
  const p = new Explorer(h)
  const craft = { x: 500, z: 500 }
  const site = digSite({ kind: 'glasshouse', ...center, dx: -1, dz: 0 }, h)
  p.structures.digSites.push(site)
  const b = { x0: -10, x1: 5, z0: -3, z1: 3 }
  assert.match(protect(p, craft, b), /Buried/)
  assert.match(protect(p, craft, b, 'excavate'), /Buried/)
  assert.equal(protect(p, craft, b, 'spade'), '')
  assert.equal(protect(p, craft, b, 'history'), '')
  assert.equal(protect(p, center, b, 'spade'), 'Parked aircraft')
  assert.equal(protect(p, craft, { ...b, x1: -8 }, 'excavate'), '')
})
test('surface traces protect distant slabs but leave adjacent earth editable', () => {
  const f = new Earth(flat())
  const p = new Explorer(f.heights)
  const craft = { x: 500, z: 500 }
  p.structures.features.set('trace:road', {
    x: 32,
    z: 0,
    trace: true,
    boxes: [{ ...center, w: 2, h: 0.6, d: 3 }],
  })
  f.dab(brush('Lower'), center)
  f.finish()
  const edit = f.undo.at(-1)
  assert.match(protect(p, craft, edit.bounds, edit), /surface remains/)
  assert.match(protect(p, craft, edit.bounds, 'excavate'), /surface remains/)
  assert.equal(protect(p, craft, { x0: -3, x1: 3, z0: 4, z1: 7 }, 'excavate'), '')
})
test('shared 1 m tile borders, stitch fans, ground and Havok triangles agree even on slopes', () => {
  const array = flat()
  for (let i = -48; i <= 48; i += 4)
    for (let j = -48; j <= 48; j += 4) array[indexAt(i, j)] += Math.sin(i * 0.8 + j * 0.3) * 6
  const f = new Earth(array)
  f.dab(brush('Lower'), { ...center, z: -12, x: 1 })
  f.finish()
  const borders = []
  for (const x of [-32, 0]) {
    const { positions: v, indices: t } = tileData(array, x, -32, 0, 32)
    const border = []
    for (let i = 0; i < v.length; i += 3) if (!v[i]) border.push([v[i + 2], v[i + 1]])
    borders.push(border.sort((a, b) => a[0] - b[0]))
    let area = 0
    for (let k = 0; k < t.length; k += 3) {
      const a = t[k] * 3,
        b = t[k + 1] * 3,
        c = t[k + 2] * 3
      const determinant = (v[b] - v[a]) * (v[c + 2] - v[a + 2]) - (v[c] - v[a]) * (v[b + 2] - v[a + 2])
      assert.ok(determinant > 0)
      area += determinant / 2
      const avg = (i) => (v[a + i] + v[b + i] + v[c + i]) / 3
      close(ground(array, avg(0), avg(2)), avg(1))
    }
    assert.equal(area, 1024)
  }
  assert.ok(borders[0].length > 9)
  assert.deepEqual(borders[0], borders[1])
})

test('study bricks join without internal boundary edges and make a real floor, roof and top surface', () => {
  for (const dx of [0, 1]) {
    const heights = Float32Array.from({ length: row ** 2 }, (_, i) => (dx ? 48 + (i % row) * 0.015625 : 48))
    const { positions, indices, normals, bricks } = excavate({ x: -16, z: -16, dx, dz: 1 - dx, heights })
    assert.equal(bricks.reduce((a, b) => a + b) * 3, indices.length)
    assert.ok(bricks.length >= 4)
    assert.ok(normals.every(Number.isFinite))
    const edge = new Map()
    for (let i = 0; i < indices.length; i += 3)
      for (let j = 0; j < 3; j++) {
        const a = indices[i + j],
          b = indices[i + ((j + 1) % 3)]
        const k = Math.min(a, b) * positions.length + Math.max(a, b)
        edge.set(k, (edge.get(k) ?? 0) + 1)
      }
    let perimeter = 0
    for (const [k, n] of edge) {
      if (n === 2) continue
      assert.equal(n, 1)
      const a = Math.floor(k / positions.length) * 3,
        b = (k % positions.length) * 3
      assert.ok(
        [0, 2].some((i) => Math.abs(positions[a + i]) === 16 && positions[a + i] === positions[b + i]),
      )
      for (const j of [a, b]) {
        close(positions[j + 1], 48 + dx * (positions[j] + 16) * 0.03125)
      }
      perimeter += Math.hypot(positions[a] - positions[b], positions[a + 2] - positions[b + 2])
    }
    close(perimeter, 128)
    const levels = []
    for (let k = 0; k < positions.length; k += 3)
      if (positions[k] === 7 * dx && positions[k + 2] === 7 * (1 - dx)) levels.push(positions[k + 1])
    assert.equal(levels.length, 3)
    console.log({ bricks: bricks.length, triangles: indices.length / 3, levels })
  }
})

test('a temporary aperture replaces exactly its footprint and meets an edited rim', () => {
  const f = new Earth(flat())
  f.dab(brush('Raise', { radius: 11 }), { x: -16, z: 7, y: 48 })
  f.dab(brush('Lower'), { x: 8, z: 16, y: 48 })
  f.finish()
  const hole = { x: -16, z: -16, size: 32 }
  const tile = tileData(f.heights, -32, -32, 0, 64, hole)
  let area = 0
  const { positions: v, indices: t } = tile
  for (let k = 0; k < t.length; k += 3) {
    const a = t[k] * 3,
      b = t[k + 1] * 3,
      c = t[k + 2] * 3
    area += ((v[b] - v[a]) * (v[c + 2] - v[a + 2]) - (v[c] - v[a]) * (v[b + 2] - v[a + 2])) / 2
    assert.ok(
      Math.abs((v[a] + v[b] + v[c]) / 3) >= 16 || Math.abs((v[a + 2] + v[b + 2] + v[c + 2]) / 3) >= 16,
    )
  }
  assert.equal(area, 64 * 64 - 32 * 32)
  const heights = Float32Array.from({ length: row * row }, (_, k) =>
    ground(f.heights, (k % row) / 2 - 16, Math.floor(k / row) / 2 - 16),
  )
  const { positions: p } = excavate({ ...hole, dx: 0, dz: -1, heights })
  let edges = 0
  for (let k = 0; k < p.length; k += 3)
    if (Math.max(Math.abs(p[k]), Math.abs(p[k + 2])) === 16) {
      close(p[k + 1], ground(f.heights, p[k], p[k + 2]))
      edges++
    }
  assert.ok(edges >= 256)
  assert.throws(() => excavate({ ...hole, dx: 1, dz: 0, heights: heights.fill(0) }))
})
