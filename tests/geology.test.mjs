import test from 'node:test'
import assert from 'node:assert/strict'
import { SIZE, STEP, ground, indexAt } from '../src/world/field.ts'
import { suspend, abyss, keels } from '../src/world/island.ts'
import { crownLanding, growReefs } from '../src/world/reefs.ts'
import { outcrops } from '../src/world/outcrops.ts'
import { mineralModel } from '../src/render/minerals.ts'
import { Earth } from '../src/terraform/field.ts'
import { Landscape } from '../src/terraform/landscape.ts'
import { Mine, column } from '../src/terraform/mine.ts'
import { tileData } from '../src/world/mesh.ts'
import { Contacts } from '../src/sim/contacts.ts'
import { pickFeature } from '../src/terraform/clearing.ts'

const seed = 71403
const h = new Float32Array(SIZE * SIZE).fill(122)
const bottom = suspend(h, seed)
const old = h.slice(),
  oldBase = bottom.slice()
const mask = new Uint8Array(h.length * 4)
const sites = growReefs(h, bottom, mask, seed)
const { x, z, height, pad } = crownLanding

test('detached belt is repeatable, leaves all solid vertices intact and keeps the flight lane clear', () => {
  const copy = old.slice(),
    keel = oldBase.slice()
  assert.deepEqual(growReefs(copy, keel, new Uint8Array(mask.length), seed), sites)
  assert.ok(sites.length > 50)
  assert.deepEqual(copy, h)
  assert.deepEqual(keel, bottom)
  for (let k = 0; k < h.length; k++) {
    if (h[k] === old[k] && bottom[k] === oldBase[k]) continue
    assert.equal(old[k], oldBase[k])
    assert.ok(h[k] >= bottom[k])
    // A raised lip must never lift the original edge of an island.
    for (const i of [-1, 0, 1])
      for (const j of [-SIZE, 0, SIZE]) assert.equal(old[k + i + j], oldBase[k + i + j])
  }
  for (let v = -1480; v >= -1750; v -= STEP)
    for (let u = -660; u <= -580; u += STEP) {
      const k = indexAt(u, v)
      assert.equal(h[k], old[k])
      assert.equal(bottom[k], oldBase[k])
    }
  for (const r of sites) {
    assert.ok(ground(h, r.x, r.z) > ground(bottom, r.x, r.z))
    if (!r.pad) continue
    for (let a = 0; a < 24; a++) {
      const u = r.x + (r.pad - 6) * Math.cos((a * Math.PI) / 12),
        v = r.z + (r.pad - 6) * Math.sin((a * Math.PI) / 12)
      assert.ok(Math.abs(ground(h, u, v) - r.height) < 0.01)
    }
  }
})

test('elevated lips are open air, with no connecting walls or stretched triangles', () => {
  const mine = new Mine(h)
  const shelf = mine.span(x, height + 1, z)
  assert.equal(shelf.floor, height)
  const base = ground(bottom, x, z)
  assert.deepEqual(mine.span(x, base - 1, z), { floor: abyss, ceiling: base, solid: false })
  const lip = x + 104
  assert.equal(ground(h, lip, z), ground(bottom, lip, z))
  assert.equal(mine.span(lip, 200, z).floor, abyss)
  assert.equal(mine.span(lip, 100, z).ceiling, Infinity)
  const { positions: p, indices: t } = tileData(h, x - 104, z - 104, 0, 208)
  assert.ok(t.length > 500)
  const edges = new Set()
  for (let j = 0; j < t.length; j++) {
    const a = t[j] * 3,
      b = t[j % 3 === 2 ? j - 2 : j + 1] * 3
    assert.ok(Math.abs(p[a + 1] - p[b + 1]) < 105)
    const edge = [p.slice(a, a + 3).join(','), p.slice(b, b + 3).join(',')].sort().join('|')
    if (!edges.delete(edge)) edges.add(edge)
  }
  assert.equal(edges.size, 0)
})
test('a seam cut on Prism Reach survives reload and a lowering stroke cannot punch through the keel', () => {
  const surface = h.slice()
  const low = bottom.slice()
  // Register the copied field separately from the shared unedited fixture.
  const mine = new Mine(h)
  mine.stamp({ x, z, y: height }, 3, false)
  mine.finish()
  for (const u of [-1, 1])
    for (const v of [-1, 1]) {
      assert.ok(mine.section(column(x + u, z + v)).surface)
      assert.ok(mine.span(x + u, height + 1, z + v).floor < height - 1)
    }
  const clone = new Mine(h)
  clone.load(structuredClone(mine.snapshot()))
  assert.deepEqual(clone.levels(x, z), mine.levels(x, z))
  keels.set(surface, low)
  const earth = new Earth(surface)
  const brush = { tool: 'Lower', radius: 2, strength: 1, hardness: 0, square: false }
  const shard = sites.find((a) => a.radius === 12)
  earth.dab(brush, { x: shard.x, z: shard.z, y: shard.height }, undefined, 150)
  assert.ok(ground(surface, shard.x, shard.z) >= ground(low, shard.x, shard.z) + 0.49)
  const air = x + 104
  earth.dab({ ...brush, tool: 'Raise' }, { x: air, z, y: 100 }, undefined, 10)
  assert.equal(ground(surface, air, z), ground(low, air, z))
})
test('outcrop footprints leave the terrace open, are pickable and restore without a new save schema', () => {
  const group = outcrops(h, bottom, sites, seed)
  assert.deepEqual(outcrops(h, bottom, sites, seed), group)
  const edits = new Landscape()
  for (const f of group) {
    assert.ok(ground(h, f.x, f.z) > ground(bottom, f.x, f.z))
    assert.ok(Math.hypot(f.x - x, f.z - z) > pad + f.radius)
    edits.change(f, false)
  }
  edits.finish()
  const saved = new Landscape()
  saved.load(structuredClone(edits.snapshot()))
  assert.equal(saved.removed.size, group.length)
  for (const mineral of ['crystal', 'basalt']) {
    const f = group.find((a) => a.mineral === mineral && a.height > 8)
    const p = { x: f.x, y: f.y + f.height * 0.8, z: f.z - 15, yaw: 0, pitch: 0 }
    assert.equal(pickFeature([f], p, 'Rocks', 22)?.item, f)
    const contacts = new Contacts()
    contacts.add({ ...f, trunk: false })
    const walker = { x: f.x, y: f.y + 1.73, z: f.z }
    contacts.resolve(walker, f.y)
    assert.ok(walker.x > f.x + f.radius)
    const below = { x: f.x, y: f.y - 2, z: f.z }
    contacts.resolve(below, below.y - 1.73)
    assert.equal(below.x, f.x)
  }
})
test('bounded deterministic mineral meshes have unit face normals and non-degenerate triangles', () => {
  for (const crystal of [false, true]) {
    const mesh = mineralModel(crystal)
    const low = mineralModel(crystal, true)
    assert.ok(low.indices.length < mesh.indices.length * 0.32)
    assert.ok(low.normals.every(Number.isFinite))
    assert.deepEqual(mesh, mineralModel(crystal))
    const { positions: p, normals: n, indices: t, uvs } = mesh
    assert.equal(p.length, n.length)
    assert.equal(p.length / 3, uvs.length / 2)
    assert.ok(t.length > 150 && t.length / 3 < 1200)
    for (let i = 0; i < p.length; i += 3) {
      assert.ok(Math.abs(Math.hypot(n[i], n[i + 1], n[i + 2]) - 1) < 1e-5)
      assert.ok(Math.hypot(p[i], p[i + 2]) <= 1.09 && p[i + 1] < 1.1)
    }
    assert.ok(t.every((i) => Number.isInteger(i) && i >= 0 && i < p.length / 3))
  }
})

test('a level but weightless lip cannot host a crystal even at a different seed', () => {
  for (const other of [1618, 42]) {
    const surface = new Float32Array(SIZE * SIZE).fill(145)
    const low = suspend(surface, other)
    const reefs = growReefs(surface, low, new Uint8Array(mask.length), other)
    assert.deepEqual(reefs[0], crownLanding)
    assert.notDeepEqual(reefs.slice(-4), sites.slice(-4))
    for (const f of outcrops(surface, low, reefs, other)) {
      assert.ok(ground(surface, f.x, f.z) - ground(low, f.x, f.z) >= 0.5)
    }
  }
})
