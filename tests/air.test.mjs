import test from 'node:test'
import assert from 'node:assert/strict'
import { LocalAir, downwash, gustAt } from '../src/living/air.ts'
import { Climate } from '../src/living/climate.ts'
import { Structures } from '../src/build/structures.ts'
import { part } from '../src/build/parts.ts'
import { Contacts } from '../src/sim/contacts.ts'
import { SIZE, HALF, STEP } from '../src/world/field.ts'
import { waters } from '../src/world/island.ts'
import { cellAt, span } from '../src/world/habitats.ts'

const region = {
  heights: new Float32Array(SIZE * SIZE),
  keel: new Float32Array(SIZE * SIZE),
  habitats: { data: new Uint8Array(4 * span * span) },
}
const contacts = new Contacts()
const sample = (x, y, z, c = new Climate(71403, 12)) => {
  const air = new LocalAir()
  air.update(region, contacts, { x, y, z }, c)
  return air
}
test('water follows edited shore geometry and the selected lake, never the void', () => {
  region.heights.fill(-6)
  region.keel.fill(-230)
  waters.set(region.heights, [{ x: 1200, z: 900, radius: 55 }])
  assert.equal(sample(0, 1, 0).water.strength, 0)
  const at = sample(1200, 1, 900)
  assert.ok(at.water.strength > 0.97)
  assert.ok(sample(1200, 20, 900).water.strength < 0.35)
  assert.equal(sample(1200, -237, 900).water.strength, 0)
  region.heights.fill(5)
  assert.equal(sample(1200, 1, 900).water.strength, 0)
  region.heights.fill(-82)
  region.keel.fill(-82)
  const sky = sample(1200, -82, 900)
  assert.equal(sky.near + sky.water.strength + sky.rim, 0)
})
test('seven habitat layers distinguish the underside from the summit', () => {
  region.heights.fill(20)
  region.keel.fill(-222)
  const k = cellAt(0, 0)
  for (let i = 0; i < 5; i++) {
    region.habitats.data.fill(0)
    if (i) region.habitats.data[k + i - 1] = 255
    const a = sample(0, 22, 0)
    assert.equal(a.weights[i], 1)
  }
  assert.equal(sample(8, 22, 0).weights[4], 0.5)
  assert.equal(sample(8, 22, 8).weights[4], 0.25)
  region.heights.fill(371)
  assert.equal(sample(0, 375, 0).weights[5], 1)
  const roots = sample(0, -240, 0)
  assert.ok(roots.under > 0.8 && roots.weights[6] > 0.99)
  assert.equal(sample(0, -500, 0).under, 0)
})
test('canopy and rock sound follow the actual landing contacts, including removal', () => {
  const c = new Climate(110, 12)
  const p = { x: 0, y: 2, z: 0 }
  contacts.add({ x: -18, y: 0, z: 8, height: 18, trunk: true, radius: 0.3 })
  contacts.add({ x: 6, y: 0, z: 0, height: 4, trunk: false, radius: 2, mineral: true })
  const a = sample(0, 2, 0, c)
  assert.equal(a.canopy.x, -18)
  assert.ok(a.canopy.strength > 0.14 && a.stone.strength > 0.7)
  contacts.clear()
  a.update(region, contacts, p, c, true)
  assert.equal(a.canopy.strength + a.stone.strength, 0)
  const site = new Structures(region.heights)
  contacts.structures = site
  site.set([part('roof', 0, 6, 0)])
  assert.equal(sample(0, 2, 0).cabin, true)
  // A distant landing deck can block rain without muffling the wind.
  site.set([part('roof', 0, 30, 0)])
  assert.equal(site.sheltered(0, 2, 0), true)
  assert.equal(sample(0, 2, 0).cabin, false)
  contacts.structures = undefined
})
test('gusts advect continuously, lift selects the windward face and rotor flow falls away above the ship', () => {
  const c = new Climate(47, 12)
  const old = gustAt(23, -19, c)
  c.tick(0.73)
  assert.ok(Math.abs(gustAt(23 + c.driftX, -19 + c.driftZ, c) - old) < 1e-10)
  for (let i = 0; i < region.heights.length; i++) region.heights[i] = (i % SIZE) * STEP - HALF
  c.windX = 4
  c.windZ = 0
  assert.ok(sample(0, 2, 0, c).lift > 0.9)
  c.windX = -4
  assert.equal(sample(0, 2, 0, c).lift, 0)
  const a = { x: 0, y: 9, z: 0, thrust: 0.75 }
  assert.equal(downwash(1, 8, 1, a), 0.75)
  assert.equal(downwash(0, 12, 0, a) + downwash(16, 8, 0, a), 0)
  assert.ok(downwash(7, 6, 0, a) < 0.7)
})
