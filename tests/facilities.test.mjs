import assert from 'node:assert/strict'
import { test } from 'node:test'
import { part, openness } from '../src/build/parts.ts'
import { valid } from '../src/build/project.ts'
import { blockers } from '../src/build/lighting/shadow.ts'
import { Structures } from '../src/build/structures.ts'
import { container, role, seatPose, gateBlocked, nearestGate } from '../src/build/facilities.ts'
import { Journal } from '../src/living/journal.ts'
import { Climate } from '../src/living/climate.ts'
import { shoreByte } from '../src/world/field.ts'
const item = (k, x = 0, z = 0) => ({ ...part(k, x, 3, z), id: crypto.randomUUID() })
const setup = (...parts) => {
  const site = new Structures(new Float32Array())
  site.sample = () => 0
  site.set(parts)
  return site
}
test('the shoreline encoding resolves zero and both sides of the water plane', () => {
  assert.deepEqual([-20, -1, -0.0625, 0, 0.0625, 1, 20].map(shoreByte), [0, 112, 127, 128, 129, 144, 255])
})
test('seat faces local front at arbitrary yaw and uses the nearest cushion', () => {
  const sofa = { ...item('sofa', 8, 7), rot: 1, angle: 45 }
  const pt = seatPose(sofa, { x: 6, z: 5 })
  assert.equal(role(sofa), 'seat')
  assert.ok(pt.x < 7.5 && pt.z < 6.6)
  assert.ok(Math.abs(pt.y - 4.19) < 1e-6)
  assert.ok(Math.abs(pt.yaw - Math.PI * 1.75) < 1e-6)
  assert.equal(role(item('bed')), 'bed')
  assert.equal(role(item('radar')), 'weather')
  assert.equal(role(item('map')), 'atlas')
})
test('sleep crosses midnight and advances auto weather while respecting fixed clocks and explicit weather', () => {
  const c = new Climate(71403, 22)
  c.dayMinutes = 0
  c.rest(8)
  assert.equal(c.hour, 6)
  assert.equal(c.seconds, 960)
  assert.equal(c.dayMinutes, 0)
  c.tick(1)
  assert.equal(c.hour, 6)
  c.dayMinutes = 6
  c.set('Rain', true)
  c.rest(1)
  assert.equal(c.hour, 7)
  assert.equal(c.seconds, 976)
  assert.equal(c.outlook, 'Rain')
  assert.equal(c.rain, 1)
})
test('legacy and new samples can be stowed without duplicating the journal or copying cargo', () => {
  const sites = ['one', 'two'].map((id, i) => ({
    id,
    stone: id + '-stone',
    sample: { x: i * 10, y: 2, z: 2 },
  }))
  let save
  const book = new Journal(sites, (s) => (save = structuredClone(s)), { samples: ['one'] })
  book.collect(sites[1].sample)
  assert.equal(book.cargo.size, 2)
  assert.equal(book.pack('   '), undefined)
  const label = book.pack(' Survey optics ')
  const locker = item('locker'),
    copy = item('locker')
  const site = setup(locker, copy)
  for (const id of ['sample:one', 'sample:two', label]) book.transfer(id, locker.id)
  book.rest(6)
  const restored = new Journal(sites, () => {}, save)
  assert.equal(restored.restHour, 6)
  assert.equal(restored.cargo.size, 3)
  assert.equal(restored.cargo.get(label).name, 'Survey optics')
  const sample = restored.cargo.get('sample:two')
  assert.equal(container(sample, site), locker.id)
  site.set([{ ...locker, x: 174 }, copy])
  assert.equal(container(sample, site), locker.id)
  site.set([copy])
  assert.equal(container(sample, site), undefined)
  restored.transfer(sample.id, copy.id)
  restored.unpack(sample.id)
  restored.unpack(label)
  assert.equal(restored.cargo.size, 2)
  assert.equal(restored.samples.size, 2)
  assert.equal(container(restored.cargo.get(sample.id), site), copy.id)
})
test('shutters retain partial height in saved records and occlude progressively less light', () => {
  const blinds = item('shutters')
  const heights = []
  for (const blind of [0.25, 0.5, 0.75]) {
    const p = { ...blinds, blind }
    assert.equal(valid(p), true)
    assert.equal(openness(p), blind)
    heights.push(blockers(setup(p), p)[1].h)
  }
  assert.ok(heights[0] > heights[1] && heights[1] > heights[2])
  assert.equal(valid({ ...blinds, blind: 1.4 }), false)
  assert.equal(valid({ ...item('door'), blind: 0.25 }), false)
})
test('gate remote selects only nearby hangar doors and protects a pedestrian and approaching aircraft', () => {
  const door = { ...item('bayGate'), active: true }
  const site = setup(item('blast', 0, 2), door, item('bayGate', 0, 190))
  const p = { x: 0, y: 4.73, z: 0, structures: site, contacts: { nearby() {} } }
  const craft = { x: 0, y: 5, z: 32, vx: 0, vy: 0, vz: 0, occupied: false }
  assert.equal(nearestGate(site, craft), door)
  assert.equal(nearestGate(site, { ...craft, z: -170 }), undefined)
  assert.ok(gateBlocked(door, p, craft))
  craft.occupied = true
  assert.equal(gateBlocked(door, p, craft), false)
  assert.ok(gateBlocked(door, p, { ...craft, z: 0 }))
  assert.ok(gateBlocked(door, p, { ...craft, vz: -29 }))
  assert.equal(gateBlocked(door, p, { ...craft, vz: 29 }), false)
  assert.equal(gateBlocked(door, p, { ...craft, vz: -29, y: 31 }), false)
  assert.equal(gateBlocked({ ...door, active: false }, p, { ...craft, z: 1 }), false)
})
