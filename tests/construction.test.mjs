import { marking } from '../src/build/infrastructure/kit.ts'
import { test } from 'node:test'
import { attached } from '../src/build/furniture/fit.ts'
import { stock, roomTools } from '../src/build/furniture/inventory.ts'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import Havok from '@babylonjs/havok'
import { generate } from '../src/world/generate.ts'
import { DEFAULT_SEED, APRON } from '../src/world/field.ts'
import { Explorer, DT } from '../src/sim/explorer.ts'
import { Aircraft, PEREGRINE } from '../src/flight/aircraft.ts'
import { flightBody } from '../src/flight/body.ts'
import {
  blocks,
  part,
  catalogue,
  STOREY,
  local,
  turn,
  degrees,
  covers,
  overlap,
  rayBox,
} from '../src/build/parts.ts'
import { aim, proposal, replacement, validate, validateToggle } from '../src/build/placement.ts'
import { Project, valid } from '../src/build/project.ts'

const hk = await Havok({
  wasmBinary: readFileSync('node_modules/@babylonjs/havok/lib/esm/HavokPhysics.wasm'),
})
const { heights } = generate(DEFAULT_SEED)
const x = 771,
  z = -162
const craft = { x: APRON.x, y: 75.8, z: APRON.z }
const options = (tool, rot = 0, offset = 0) => ({ tool, rot, finish: 2, snap: 'Join', offset })
function setup() {
  const p = new Explorer(heights),
    site = p.structures
  const project = new Project(site)
  const y = site.sample(x, z)
  const build = (...parts) => project.edit([], parts)
  const walk = (seconds, ...keys) => {
    const held = new Set(keys)
    for (let i = 0; i < Math.round(seconds / DT); i++) p.step(held, false)
  }
  const stand = (a, b, c, r = 0) => {
    p.stop()
    Object.assign(p, { x: a, y: b + 1.73, z: c, yaw: r, pitch: 0, grounded: true })
  }
  return { p, site, y, project, build, walk, stand }
}
test('every catalogue item has bounded collision volumes on all quarter turns', () => {
  const { site, y, p } = setup()
  for (const [tool] of catalogue)
    for (let i = 0; i < 4; i++) {
      const hit = marking(tool) ? { ...part('pad', x, y + 1, z), id: 'pad' } : undefined
      site.set(hit ? [hit] : [])
      const { items } = proposal(site, { x, y: hit?.y ?? y, z, hit, distance: 12 }, options(tool, i))
      assert.equal(validate(items, p, craft), '', tool)
      for (const item of items) {
        const boxes = blocks(item, site.sample)
        assert.ok(boxes.length)
        assert.ok(
          boxes.every((b) => Object.values(b).every(Number.isFinite) && b.w > 0 && b.h > 0 && b.d > 0),
        )
      }
    }
})
test('all catalogue tools can be previewed against the same site at an oblique heading', () => {
  const { site, y, p } = setup()
  for (const [tool] of catalogue) {
    const hit = marking(tool) ? { ...part('pad', x, y + 1, z), angle: 37, id: 'pad' } : undefined
    site.set(hit ? [hit] : [])
    const a = { x, y: hit?.y ?? y, z, hit, distance: 10 }
    const opts = { ...options(tool, 1), angle: hit ? undefined : 37 }
    const { items } = proposal(site, a, opts)
    assert.equal(validate(items, p, craft), '', tool)
    for (const o of items) {
      assert.ok(valid({ ...o, id: 'test' }), tool + ' ' + o.kind)
      for (const b of blocks(o, site.sample)) {
        assert.ok([b.x, b.y, b.z, b.w, b.h, b.d].every(Number.isFinite), tool)
        assert.equal(!!b.axes, !!o.angle, tool)
      }
    }
  }
})
test('aim acquires the correct slab and terrain, connects edge, corners and adjacent tiles', () => {
  const { site, y, p, build, project } = setup()
  const hit = aim(site, { x, y: y + 6, z }, 0, Math.PI / 2)
  assert.ok(!hit.hit && Math.abs(hit.y - y) < 0.1)
  build(part('foundation', x, y + 2, z))
  const a = aim(site, { x, y: y + 6, z: z - 1.95 }, 0, Math.PI / 2)
  assert.equal(a.hit, project.parts[0])
  const attach = (k) => proposal(site, a, options(k)).items[0]
  const door = attach('door')
  assert.deepEqual([door.x, door.y, door.z, door.rot], [x, y + 2, z - 2, 0])
  assert.equal(attach('floor').z, z - 4)
  assert.equal(attach('roof').y, y + 2 + STOREY)
  build(door)
  const ramp = attach('ramp')
  assert.equal(validate([ramp], p, craft), '')
  build(ramp)
  const turn = proposal(site, { ...a, x: x - 1.98, z }, options('wall')).items[0]
  assert.equal(turn.rot, 1)
  assert.equal(validate([turn], p, craft), '')
  build(turn)
  assert.match(validate([door], p, craft), /Overlaps/)
  assert.equal(replacement(door, options('pad')), undefined)
  assert.equal(replacement(door, options('window')).kind, 'window')
})
test('cabins have walkable access ramps, solid glazing and working doors in all orientations', () => {
  for (let rot = 0; rot < 4; rot++) {
    const { site, y, build, project, stand, walk, p } = setup()
    const cabin = proposal(site, { x, y, z, distance: 0 }, options('cabin', rot, 1.6))
    build(...cabin.items)
    const door = project.parts.find((p) => p.kind === 'door')
    const start = local(door, 0, 0, -5)
    stand(start.x, site.sample(start.x, start.z), start.z, (rot * Math.PI) / 2)
    const along = () => Math.hypot(p.x - door.x, p.z - door.z)
    walk(1.7, 'KeyW')
    assert.ok(along() > 0.32 && along() < 0.6, 'blocked at door ' + along())
    project.edit([door], [{ ...door, active: true }], false)
    walk(0.95, 'KeyW')
    assert.ok(along() > 3 && Math.abs(p.y - 1.73 - door.y) < 0.01)
    walk(1.5, 'KeyW')
    assert.ok(along() < 7.8 && along() > 7.4, 'window stops pilot')
  }
})
test('freeform grids carry through sockets, replacement and closed/open door collision', () => {
  for (const heading of [1, 37, 89, 127, 217, 307, 359]) {
    const { site, p, build, project, y, stand, walk } = setup()
    const base = { ...part('foundation', x, y + 2, z), ...turn(heading) }
    build(base)
    const hit = project.parts[0]
    const a = { ...local(hit, 0, 0, -1.8), hit, distance: 3 }
    const join = (k) => proposal(site, a, options(k)).items[0]
    const floor = join('floor'),
      door = join('door')
    assert.equal(degrees(floor), heading)
    // Looking at bare ground in the middle of the next tile should give
    // the same socket as aiming directly at the existing edge.
    const next = local(hit, 0, -2, -4)
    const groundAim = { ...next, distance: 5 }
    const adjacent = proposal(site, groundAim, options('floor'))
    assert.deepEqual(adjacent.items[0], floor)
    const free = proposal(site, groundAim, { ...options('floor'), snap: 'Free' })
    assert.equal(free.label, 'Free placement')
    assert.equal(degrees(door), heading)
    for (const [o, d] of [
      [floor, -4],
      [door, -2],
    ]) {
      const pos = local(hit, 0, 0, d)
      assert.ok(Math.hypot(pos.x - o.x, pos.z - o.z) < 1e-7)
      assert.equal(validate([o], p, craft), '')
      build(o)
    }
    const saved = JSON.parse(JSON.stringify(project.parts))
    assert.ok(saved.every(valid))
    assert.equal(degrees(replacement(door, options('window'))), heading)
    const panel = project.parts[2],
      start = local(hit, 0, 0, -3.6)
    stand(start.x, start.y, start.z, (heading * Math.PI) / 180)
    walk(0.8, 'KeyW')
    const distance = () => Math.hypot(p.x - door.x, p.z - door.z)
    assert.ok(distance() > 0.31 && distance() < 0.61, 'door stops at ' + heading)
    project.edit([panel], [{ ...panel, active: true }])
    walk(0.7, 'KeyW')
    assert.ok(distance() > 1 && Math.abs(p.y - 1.73 - hit.y) < 0.01)
  }
})
test('rotated footprints reject crossing walls but leave the empty corners clear', () => {
  const wall = { ...part('wall', x, 52, z), ...turn(37) }
  const box = (p) => blocks(p, () => 50)[0]
  const other = { ...wall, ...local(wall, 0, 0, 0.54) }
  const b = box(wall)
  assert.ok(!overlap(b, box(other)))
  assert.ok(overlap(b, box({ ...wall, ...turn(127) })))
  assert.ok(!covers(b, other.x, other.z))
  assert.equal(rayBox({ ...other, y: b.y + 3 }, { x: 0, y: -1, z: 0 }, b), Infinity)
  assert.ok(rayBox({ ...wall, y: b.y + 3 }, { x: 0, y: -1, z: 0 }, b) < 3)
})
test('pressing against a wall stops footfalls and allows sliding or immediate reversal', () => {
  const { stand, build, y, p, walk } = setup()
  const deck = y + 1
  build(part('floor', x, deck, z), part('wall', x, deck, z + 1))
  stand(x, deck, z - 1)
  walk(0.65, 'KeyW')
  const stride = p.stride,
    blocked = p.z
  walk(0.5, 'KeyW')
  assert.ok(blocked < z + 1 && Math.abs(p.stride - stride) < 0.001 && Math.abs(p.vz) < 0.001)
  walk(0.24, 'KeyW', 'KeyD')
  assert.ok(p.x > x + 0.45 && Math.abs(p.z - blocked) < 0.001)
  walk(DT, 'KeyS')
  assert.ok(p.z < blocked)
})

test('walk up and down stairs to an upper deck and fall after removal', () => {
  const { stand, build, y, p, walk, project } = setup()
  const deck = y + 1
  build(part('floor', x, deck, z - 4), part('stairs', x, deck, z), part('floor', x, deck + STOREY, z + 4))
  stand(x, deck, z - 4)
  p.motion.bob = 0
  let peakRise = 0,
    peakEyeRise = 0
  for (let i = 0; i < Math.round(1.8 / DT); i++) {
    const feet = p.y,
      eye = p.eyeY
    walk(DT, 'KeyW')
    peakRise = Math.max(peakRise, p.y - feet)
    peakEyeRise = Math.max(peakEyeRise, p.eyeY - eye)
  }
  console.log('Peak stair rise per tick', { peakRise, peakEyeRise })
  assert.ok(peakRise > 0.1 && peakEyeRise < peakRise / 2)
  assert.ok(Math.abs(p.y - deck - STOREY - 1.73) < 0.01)
  walk(2, 'KeyS')
  assert.ok(Math.abs(p.y - deck - 1.73) < 0.01)
  project.edit([project.parts[0]], [])
  walk(1)
  assert.ok(Math.abs(p.y - p.floor()) < 0.01)
})
test('overlap, player, aircraft, landscape and natural obstacle protection', () => {
  const { site, p, y, stand, build } = setup()
  const check = (q) => validate([q], p, craft)
  assert.match(check(part('floor', APRON.x, 75, APRON.z)), /Aircraft|launch/)
  assert.match(check(part('wall', 2048, 1000, 2048)), /region/)
  assert.match(check(part('foundation', x, y - 2, z)), /surface/)
  stand(x, y, z)
  assert.match(check(part('wall', x, y, z)), /Move clear/)
  p.reset()
  const deck = part('floor', x, y + 1, z)
  build(deck)
  assert.match(check(deck), /Overlaps/)
  p.contacts.add({ x: x + 4, y, z, height: 13, radius: 0.48, trunk: true })
  assert.match(check(part('platform', x + 4, y + 1, z)), /Tree/)
  assert.ok(site.surface(x, z) > y)
})
test('assembly undo and redo are atomic, guarded and branch on new edits', () => {
  const { site, y, project, build } = setup()
  const allow = () => true
  build(...proposal(site, { x, y, z, distance: 1 }, options('cabin')).items)
  const count = project.parts.length
  assert.equal(site.entries.size, count)
  assert.match(
    project.reverse(false, () => false),
    /clear/,
  )
  assert.equal(project.reverse(false, allow), 'Undone')
  assert.equal(site.entries.size, 0)
  assert.equal(project.reverse(true, allow), 'Redone')
  assert.equal(site.entries.size, count)
  project.reverse(false, allow)
  build(part('roof', x, y + 9, z))
  assert.equal(project.reverse(true, allow), 'Nothing to redo')
})
test('Havok resolves pad contact, landing and reboarding, then releases all removed colliders', (t) => {
  const { site, p, build, y, project } = setup()
  const body = flightBody(hk, heights, PEREGRINE)
  t.after(() => body.dispose())
  const a = new Aircraft(PEREGRINE, heights, body, p.contacts)
  a.interact(p)
  const top = y + 7
  build(part('pad', x, top, z))
  body.sync(site)
  Object.assign(a, { x, y: top + 8, z, yaw: 0, pitch: 0, roll: 0, grounded: false })
  for (let i = 0; i < 270; i++) body.simulate(a, 0, 0, 0)
  assert.ok(Math.abs(a.y - top - PEREGRINE.gear) < 0.06, 'skid contact ' + (a.y - top))
  a.step(new Set())
  assert.equal(a.hazard, '')
  if (!a.grounded) a.toggleLanding()
  for (let i = 0; i < 200; i++) a.step(new Set())
  assert.ok(a.grounded)
  a.interact(p)
  assert.ok(!a.occupied && Math.abs(p.y - top - 1.73) < 0.01)
  a.interact(p)
  assert.ok(a.occupied)
  project.edit(project.parts, [])
  body.sync(site)
  for (let i = 0; i < 270; i++) body.simulate(a, 0, 0, 0)
  assert.ok(Math.abs(a.y - y - PEREGRINE.gear) < 0.08)
})

test('pad joins use the targeted side, with a clear path from bridge door to aircraft', () => {
  for (let side = 0; side < 4; side++) {
    const { site, p, y, build, walk, stand, project } = setup()
    build(part('pad', x, y + 1.8, z))
    const pad = project.parts[0]
    const target = local({ ...pad, rot: side }, 4, 0, -5.6)
    const point = { ...target, hit: pad, distance: 10 }
    const a = proposal(site, point, options('rail')).items[0]
    assert.ok(Math.hypot(a.x - target.x, a.z - target.z) < 0.45)
    const assembly = proposal(site, point, options('cabin', (side + 3) % 4))
    assert.equal(assembly.label, 'Pad walkway')
    assert.equal(validate(assembly.items, p, craft), '')
    build(...assembly.items)
    const door = project.parts.find((d) => d.kind === 'door' && d.rot === (side + 2) % 4)
    assert.ok(door)
    project.edit([door], [{ ...door, active: true }], false)
    const pos = local(door, 0, 0, 1.2)
    stand(pos.x, pad.y, pos.z, (side * Math.PI) / 2)
    for (let i = 0; i < 13; i++) {
      walk(0.12, 'KeyW')
      assert.ok(p.grounded && Math.abs(p.y - 1.73 - pad.y) < 0.02)
    }
    assert.ok(Math.hypot(p.x - x, p.z - z) < 6)
  }
})
test('height, corner posts, upper landing, ceiling and crossed walls', () => {
  const { site, p, project, y, build, stand } = setup()
  const deck = proposal(site, { x: x + 0.37, y, z, distance: 4 }, { ...options('floor', 0, 4), snap: 'Free' })
    .items[0]
  assert.equal(deck.x, x + 0.35)
  build(deck)
  const col = proposal(
    site,
    { x: x + 1, y: deck.y, z: z + 1, distance: 5, hit: project.parts[0] },
    options('column', 1),
  ).items[0]
  assert.ok(Math.abs(col.y - site.sample(col.x, col.z)) < 0.001)
  assert.ok(Math.abs(col.y + col.rise - deck.y + 0.2) < 0.001)
  assert.equal(validate([col], p, craft), '')
  build(col, part('wall', x, deck.y, z - 2))
  assert.match(validate([part('wall', x, deck.y, z - 2, 1)], p, craft), /Overlaps/)
  const ceiling = part('floor', x, deck.y + 2.3, z)
  build(ceiling)
  stand(x, deck.y, z)
  let high = p.y
  for (let i = 0; i < 110; i++) {
    p.step(new Set(), i === 0)
    high = Math.max(high, p.y)
    assert.ok(p.y + 0.08 <= ceiling.y - 0.2 + 0.002)
    assert.ok(Math.hypot(p.x - x, p.z - z) < 0.001)
  }
  assert.ok(high > deck.y + 1.95 && p.grounded)
})

test('legacy trim, style fields and finish replacement survive history and serialization', () => {
  const { project, y, build } = setup()
  build(part('wall', x, y, z, 1, 3))
  const old = project.parts[0]
  assert.ok(valid(old))
  const style = { outer: 'ribbed', inner: 'cedar', tint: 3, smoked: true }
  const panel = replacement(old, { ...options('shutters'), ...style })
  project.edit([old], [panel])
  assert.equal(panel.id, old.id)
  assert.ok(valid(JSON.parse(JSON.stringify(panel))))
  assert.deepEqual(panel, { ...old, ...style, kind: 'shutters', finish: 2 })
  for (const patch of [{ tint: 7 }, { outer: 'missing' }, { smoked: 1 }, { inner: 2 }])
    assert.ok(!valid({ ...panel, ...patch }))
  project.reverse(false, () => true)
  assert.deepEqual(project.parts, [old])
  project.reverse(true, () => true)
  assert.deepEqual(project.parts, [panel])
})
test('hatch ladder climbs, holds, dismounts, descends and respects a shut lid', () => {
  for (let rot = 0; rot < 4; rot++) {
    const { p, project, site, y, build, walk, stand } = setup()
    const deck = part('floor', x, y + 2, z, rot)
    const hatch = part('hatch', x, deck.y + STOREY, z, rot)
    build(deck, hatch)
    const [ladder] = proposal(site, { ...hatch, hit: hatch }, options('ladder', 1)).items
    assert.equal(validate([ladder], p, craft), '')
    build(ladder)
    const lane = local(ladder, 0, 0, -0.72)
    stand(lane.x, deck.y, lane.z, (ladder.rot * Math.PI) / 2)
    walk(1.4, 'KeyW')
    assert.ok(p.y < hatch.y)
    const lid = project.parts[1]
    project.edit([lid], [{ ...lid, active: true }])
    walk(0.25, 'KeyW')
    const held = p.y
    walk(0.5)
    assert.equal(p.y, held)
    walk(0.54, 'KeyW')
    walk(0.4)
    assert.ok(Math.abs(p.y - 1.73 - hatch.y) < 0.02, 'step onto upper deck ' + (p.y - hatch.y))
    walk(1.4, 'KeyS')
    assert.ok(Math.abs(p.y - 1.73 - deck.y) < 0.02, 'step off bottom')
    assert.equal(validate([lid], p, craft, lid.id), '')
  }
})
test('both roof pitches fit gables, caps, eaves and adjoining roof sections', () => {
  for (const kind of ['alpine', 'pitch'])
    for (let rot = 0; rot < 4; rot++) {
      const { site, p, y, build } = setup()
      const base = part('floor', x, y + 2, z, rot)
      build(base)
      function join(hit, kind, u, v, turn = 0) {
        const item = proposal(site, { ...local(hit, u, 0, v), hit }, options(kind, turn)).items[0]
        assert.equal(validate([item], p, craft), '', kind)
        build(item)
        return item
      }
      join(base, 'wall', 0, -2)
      const roof = join(base, kind, 0, 0, rot)
      const end = join(roof, 'gable', 0, -1)
      assert.equal(end.rise, kind === 'alpine' ? 2 : 1)
      join(roof, 'ridge', 0, 0)
      join(roof, 'eave', 1, 0)
      join(roof, kind, 0, 1)
    }
})
test('partial footprints leave the cutout open and accept the matching facade', () => {
  for (let rot = 0; rot < 4; rot++)
    for (const kind of ['triFloor', 'roundFloor', 'floor']) {
      const { site, p, y, build } = setup()
      const floor = part(kind, x, y + 2, z, rot)
      build(floor)
      function join(k, u, v) {
        return proposal(site, { ...local(floor, u, 0, v), hit: floor }, options(k)).items[0]
      }
      const pt = local(floor, 1.8, 0, -1.8)
      if (kind !== 'floor') assert.ok(site.surface(pt.x, pt.z) < floor.y)
      if (kind === 'triFloor') {
        const other = join('triFloor', 0, 0)
        assert.equal(validate([other], p, craft), '')
        build(other)
        assert.equal(site.surface(pt.x, pt.z), floor.y)
      }
      const wall = join(kind === 'floor' ? 'corner' : kind === 'triFloor' ? 'diagonal' : 'curve', 1, -1)
      assert.equal(validate([wall], p, craft), '')
      build(wall)
      const cap = proposal(site, { ...local(wall, 1, 2, 1), hit: wall }, options(kind)).items[0]
      assert.deepEqual([cap.x, cap.y, cap.z, cap.rot], [floor.x, floor.y + STOREY, floor.z, wall.rot])
      assert.equal(validate([cap], p, craft), '')
      assert.match(validate([wall], p, craft), /Overlaps/)
      if (kind === 'floor') assert.match(validate([join('wall', 0, -2)], p, craft), /Overlaps/)
    }
})
test('lake house components are individually placeable and replaceable', () => {
  for (let rot = 0; rot < 4; rot++) {
    const { site, y, p, build, project } = setup()
    const { items } = proposal(site, { x, y, z }, options('lodge', rot, 1.4))
    for (const item of items) {
      assert.equal(validate([item], p, craft), '', item.kind)
      build(item)
    }
    for (const item of project.parts) assert.equal(validate([item], p, craft, item.id), '', item.kind)
  }
})

test('four radius decks and curved facades meet in a circle with no opening at the centre', () => {
  const { site, y, p, build } = setup()
  for (let rot = 0; rot < 4; rot++) {
    const c = local({ x, y, z, rot }, 2, 2, -2)
    for (const kind of ['roundFloor', 'curve']) {
      const item = part(kind, c.x, c.y, c.z, rot)
      assert.equal(validate([item], p, craft), '', kind)
      build(item)
    }
  }
  for (let i = 0; i < 120; i++) {
    const a = (i / 120) * Math.PI * 2
    for (const r of [0, 1.5, 3.7]) assert.equal(site.surface(x + Math.cos(a) * r, z + Math.sin(a) * r), y + 2)
    assert.ok(site.occupied(x + Math.cos(a) * 4, y + 2, z + Math.sin(a) * 4))
  }
})
test('open doors clear the walking lane while hinged leaves occupy the swing side', () => {
  for (const kind of ['hinge', 'glassDoor', 'slider', 'roller'])
    for (let rot = 0; rot < 4; rot++) {
      const { site, y, build, project } = setup()
      build(part(kind, x, y + 1, z, rot))
      assert.ok(site.occupied(x, y + 1, z))
      const door = project.parts[0]
      project.edit([door], [{ ...door, active: true }])
      assert.ok(!site.occupied(x, y + 1, z))
      const side = local(door, -0.6, 0, 0.72)
      assert.equal(site.occupied(side.x, side.y, side.z), kind === 'hinge' || kind === 'glassDoor')
    }
})
test('low panels stack, cladding and trim sit on opposite wall faces and a ceiling takes a light', () => {
  const { site, y, build, p } = setup()
  const deck = part('floor', x, y + 2, z)
  build(deck)
  function join(hit, kind, rot = 0) {
    const item = proposal(site, { ...hit, hit, z: hit.z - 1.95 }, options(kind, rot)).items[0]
    assert.equal(validate([item], p, craft), '', kind)
    build(item)
    return item
  }
  const low = join(deck, 'half')
  const upper = join(join(low, 'quarter'), 'quarter')
  assert.equal(upper.y + 0.75, deck.y + 3)
  const panel = join(low, 'wall')
  assert.ok(join(panel, 'clad').z < panel.z)
  assert.ok(join(panel, 'trim', 2).z > panel.z)
  const ceiling = join(join(deck, 'roof'), 'ceiling')
  const lamp = join(ceiling, 'lamp')
  assert.ok(Math.abs(lamp.y - ceiling.y + 0.09) < 0.001)
})

test('a rise beyond a hollow does not strand the entrance above the ground', () => {
  const { site, build, p, walk, stand } = setup()
  const a = { x: -225, y: 80, z: -591 }
  const [pad] = proposal(site, a, options('pad', 1, 4)).items
  build(pad)
  const { items } = proposal(site, { ...a, z: a.z - 5, hit: pad }, options('cabin'))
  assert.equal(validate(items, p, craft), '')
  const door = items.find((d) => d.kind === 'door' && d.rot === 0)
  assert.ok(items.some((d) => d.kind === 'ramp'))
  assert.ok(site.sample(door.x, door.z - 4) > door.y)
  assert.ok(site.sample(door.x, door.z) < door.y - 1)
  door.active = true
  build(...items)
  stand(door.x, site.sample(door.x, door.z - 10), door.z - 10)
  walk(3, 'KeyW')
  assert.ok(p.z > door.z + 2)
  assert.ok(Math.abs(p.y - 1.73 - door.y) < 0.02)
})

test('standing against the jamb allows opening but closing on the pilot is blocked', () => {
  const { p, project, y, build, stand } = setup()
  build(part('door', x, y + 1, z))
  const closed = project.parts[0],
    opened = { ...closed, active: true }
  stand(x - 0.62, y + 1, z - 0.395)
  assert.equal(validateToggle(opened, p, craft), '')
  project.edit([closed], [opened])
  stand(x, y + 1, z)
  assert.match(validateToggle(closed, p, craft), /Move clear/)
})

test('furnished buildings validate piece by piece on all four headings and preserve existing saves', () => {
  assert.equal(Object.keys(stock).length, 107)
  assert.equal(new Set(catalogue.map(([kind]) => kind)).size, catalogue.length)
  for (const [room] of roomTools)
    for (let rot = 0; rot < 4; rot++) {
      const { p, y, project, build, site } = setup()
      const { items } = proposal(site, { x, y, z, distance: 8 }, options(room, rot, 1.4))
      assert.ok(items.length > 35)
      for (const item of items) {
        assert.equal(validate([item], p, craft), '', room + ' ' + item.kind)
        build(item)
      }
      for (const item of project.parts)
        assert.equal(validate([item], p, craft, item.id), '', room + ' ' + item.kind)
      const saved = JSON.parse(JSON.stringify(project.parts))
      assert.ok(saved.every(valid))
      assert.ok(!valid({ ...saved[0], kind: room }))
      assert.ok(!valid({ ...saved[0], kind: 'unknown' }))
      assert.ok(project.parts.every((item) => !attached(site, item, new Set(project.parts.map((v) => v.id)))))
    }
})
test('worktops hold small items above the floor and block removal until cleared', () => {
  for (let rot = 0; rot < 4; rot++) {
    const { p, site, build, y, project } = setup()
    build(part('floor', x, y + 2, z), part('writingDesk', x, y + 2, z, rot))
    const desk = project.parts.at(-1)
    const target = aim(site, local(desk, 0.5, 2, 0.1), 0, Math.PI / 2)
    for (const kind of ['moonveil', 'signalLantern', 'fieldCamera']) {
      const pot = proposal(site, target, options(kind, rot))
      assert.ok(!pot.issue)
      assert.equal(validate(pot.items, p, craft), '')
    }
    const { items, issue } = proposal(site, target, options('mug', rot))
    assert.equal(issue, undefined)
    assert.equal(items[0].y, desk.y + 0.76)
    assert.equal(validate(items, p, craft), '')
    build(...items)
    assert.match(validate(items, p, craft), /Overlaps mug/)
    assert.ok(attached(site, desk, new Set([desk.id])))
    assert.ok(
      !attached(
        site,
        desk,
        new Set([desk.id]),
        replacement(desk, { ...options('writingDesk'), outer: 'tile' }),
      ),
    )
    project.reverse(false, () => true)
    assert.ok(!attached(site, desk, new Set([desk.id])))
    assert.equal(proposal(site, target, options('sofa')).issue, 'Aim at the floor')
  }
})
test('shelves use the selected level, reject oversize objects and prevent stacking through an upper board', () => {
  const { p, site, build, y, project } = setup()
  build(part('bookshelf', x, y + 2, z))
  const unit = project.parts[0]
  const ray = aim(site, local(unit, 0, 1.12, -0.45), 0, Math.atan2(0.27, 0.45))
  const shelf = (k) => proposal(site, ray, options(k))
  assert.ok(!shelf('toyEngine').issue)
  assert.equal(validate(shelf('toyEngine').items, p, craft), '')
  assert.ok(!shelf('volumes').issue)
  assert.ok(Math.abs(shelf('volumes').items[0].y - unit.y - 0.85) < 1e-6)
  assert.equal(validate(shelf('volumes').items, p, craft), '')
  assert.match(shelf('printer').issue, /too large/)
  assert.match(validate(shelf('control').items, p, craft), /Overlaps/)
  const tall = shelf('pack')
  assert.match(validate(tall.items, p, craft), /Overlaps/)
})
test('art follows both faces of rotated walls and rugs fit beneath seating', () => {
  for (let rot = 0; rot < 4; rot++) {
    const { p, y, site, build, project } = setup()
    build(part('floor', x, y + 2, z))
    const host = project.parts[0]
    const wallPos = local({ ...host, rot }, 0, 0, -2)
    build(part('wall', wallPos.x, wallPos.y, wallPos.z, rot))
    const target = project.parts[1]
    for (const side of [-1, 1]) {
      const a = aim(site, local(target, 0, 1.62, side), (rot * Math.PI) / 2 + (side === 1 ? Math.PI : 0), 0)
      for (const kind of ['gardenRack', 'stationClock', 'routeMap']) {
        const item = proposal(site, a, options(kind, rot))
        assert.ok(!item.issue)
        assert.equal(validate(item.items, p, craft), '')
      }
      const print = proposal(site, a, options('landscape', rot))
      assert.ok(!print.issue)
      assert.equal(print.rot, (rot + (side === 1 ? 2 : 0)) % 4)
      assert.equal(validate(print.items, p, craft), '')
      build(...print.items)
    }
    assert.ok(attached(site, target, new Set([target.id])))
    const a = aim(site, local(host, 0, 2, 0), 0, Math.PI / 2)
    assert.match(proposal(site, a, options('landscape')).issue, /wall/)
    const rug = proposal(site, a, options('rug', rot))
    assert.equal(rug.issue, undefined)
    build(...rug.items)
    const sofa = proposal(site, aim(site, local(host, 0, 2, 0), 0, Math.PI / 2), options('sofa', rot))
    assert.ok(!sofa.issue)
    assert.equal(validate(sofa.items, p, craft), '')
    build(...sofa.items)
    assert.ok(site.occupied(x, host.y, z))
    assert.match(validate(sofa.items, p, craft), /Overlaps sofa/)
  }
})
test('returning to foot on a raised entrance ramp keeps the player on the approach', () => {
  for (const kind of ['ramp', 'stairs'])
    for (let rot = 0; rot < 4; rot++) {
      const { p, build, y, walk, stand } = setup()
      const run = part(kind, x, y + 1, z, rot, 0, 2)
      build(run)
      const spot = local(run, 0, 1.5, 0.87)
      stand(spot.x, spot.y, spot.z, (rot * Math.PI) / 2)
      p.toggle()
      p.toggle()
      walk(0.2)
      assert.ok(Math.abs(p.y - spot.y - 1.73) < 0.01)
      walk(0.12, 'KeyW')
      assert.ok(p.y > spot.y + 1.73)
    }
})
test('a furnishing spanning a seam depends on both decks and blocks an occupied hatch', () => {
  const { p, build, y, project, site } = setup()
  build(part('floor', x, y + 2, z), part('hatch', x + 4, y + 2, z), part('dining', x + 1.75, y + 2, z))
  const [left, right] = project.parts
  assert.ok(attached(site, left, new Set([left.id])))
  assert.ok(attached(site, right, new Set([right.id])))
  assert.equal(validateToggle({ ...right, active: true }, p, craft), '')
  build(part('chair', x + 4, y + 2, z))
  assert.match(validateToggle({ ...right, active: true }, p, craft), /Clear the hatch/)
})
test('round side tables and steel drums reject objects extending beyond their rim', () => {
  for (const kind of ['sideTable', 'barrel', 'roundTable']) {
    const { site, build, y, project } = setup()
    build(part(kind, x, y + 2, z))
    const base = project.parts[0]
    const target = (u) => proposal(site, aim(site, local(base, u, 2, u), 0, Math.PI / 2), options('mug'))
    assert.equal(target(0).issue, undefined)
    assert.match(target(stock[kind].w * 0.46).issue, /inside round/)
  }
})

import { stationLayout } from '../src/build/infrastructure/layout.ts'
import { cameraReach } from '../src/flight/clearance.ts'
import { constructionCut, recordCuts, cutSocket } from '../src/terraform/infrastructure.ts'
import { Mine, mines } from '../src/terraform/mine.ts'
import { refine } from '../src/terraform/refine.ts'

test('hangar assembly, service connections, markings and persistence in all headings', () => {
  for (let rot = 0; rot < 4; rot++) {
    const { site, y, p, build, project } = setup()
    const bay = proposal(site, { x, y, z, distance: 10 }, options('hangar', rot))
    build(...bay.items)
    assert.ok(project.parts.every(valid))
    const rear = project.parts.find((o) => o.kind === 'blast')
    const pass = proposal(site, { ...rear, hit: rear, distance: 2 }, options('passage'))
    assert.equal(validate(pass.items, p, craft), '')
    const end = local(bay, 0, 0, 9)
    assert.ok(Math.hypot(pass.x - end.x, pass.z - end.z) < 1e-5)
    build(...pass.items)
    const tile = project.parts.find((o) => o.kind === 'grateDeck')
    const tube = proposal(site, { ...local(tile, 0, 0, 1.5), hit: tile, distance: 2 }, options('tube'))
    assert.equal(validate(tube.items, p, craft), '')
    assert.equal(tube.rot, rot)
    const apron = project.parts.find((o) => o.kind === 'apron')
    assert.ok(attached(site, apron, new Set([apron.id])))
    const num = project.parts.find((o) => o.kind === 'number')
    const painted = replacement(num, { ...options('number'), digit: 8 })
    assert.equal(validate([painted], p, craft, num.id), '')
    assert.ok(valid(painted) && !valid({ ...painted, digit: 10 }))
    assert.equal(validate([{ ...painted, x: x + 35 }], p, craft, num.id), 'Keep the marking on a deck')
    assert.equal(
      project.reverse(false, () => true),
      'Undone',
    )
    assert.equal(
      project.reverse(false, () => true),
      'Undone',
    )
    assert.equal(site.entries.size, 0)
    assert.equal(
      project.reverse(true, () => true),
      'Redone',
    )
    assert.ok(site.entries.size === bay.items.length)
  }
})

test('closed shutter blocks the Havok aircraft, opens for precision flight and refuses to close through it', (t) => {
  const { site, y, p, build, project } = setup()
  const top = y + 4,
    body = flightBody(hk, heights, PEREGRINE)
  t.after(() => body.dispose())
  const a = new Aircraft(PEREGRINE, heights, body, p.contacts)
  build(...stationLayout('hangar', { x, y: top, z }, 0, 0, {}))
  const gate = project.parts.find((o) => o.kind === 'bayGate')
  const closed = { ...gate, active: false }
  project.edit([gate], [closed], false)
  body.sync(site)
  Object.assign(a, {
    x,
    y: top + 2.5,
    holdY: top + 2.5,
    z: z - 16,
    yaw: 0,
    aimYaw: 0,
    grounded: false,
    occupied: true,
  })
  const keys = new Set(['KeyQ', 'KeyW'])
  for (let i = 0; i < 280; i++) a.step(keys)
  assert.ok(a.z < z - 9 && a.z > z - 12, 'blocked at ' + (a.z - z))
  assert.equal(validateToggle(gate, p, a), '')
  project.edit([closed], [gate], false)
  body.sync(site)
  for (let i = 0; i < 160; i++) a.step(keys)
  assert.equal(validateToggle(closed, p, a), 'Aircraft clearance')
  assert.ok(a.speed > 3.8 && a.speed < 4.2)
  for (let i = 0; i < 180 && a.z < z - 1.2; i++) a.step(keys)
  for (let i = 0; i < 150; i++) a.step(new Set(['KeyQ']))
  assert.ok(Math.abs(a.z - z) < 0.5, 'stopped ' + (a.z - z))
  assert.equal(a.hazard, '')
  a.toggleLanding()
  for (let i = 0; i < 300; i++) a.step(new Set())
  assert.ok(a.grounded)
  assert.equal(validateToggle(closed, p, a), '')
  a.interact(p)
  assert.ok(!a.occupied && Math.abs(p.y - top - 1.73) < 0.01)
  a.interact(p)
  assert.ok(a.occupied)
  a.setRelaxed(true)
  for (let i = 0; i < 86; i++) a.step(new Set(['KeyQ', 'Space']))
  assert.ok(!a.grounded && a.agl > 0.55 && a.agl < 1.65)
  for (let i = 0; i < 380; i++) a.step(new Set(['KeyQ', 'KeyS']))
  assert.ok(a.z < z - 14 && a.agl > 0.5, 'back out under the open shutter')
})

test('maintenance stand stairs, access shaft ladder and blast door obstruction', () => {
  const { site, p, y, build, walk, stand, project } = setup()
  const top = y + 1
  build(part('pad', x, top, z), part('serviceStand', x, top, z))
  stand(x, top, z - 3)
  walk(0.73, 'KeyW')
  assert.ok(Math.abs(p.y - top - 2.83) < 0.01, 'stand height ' + (p.y - top))
  project.edit(project.parts, stationLayout('shaftKit', { x, y: top, z }, 0, 0, {}))
  const hatch = project.parts.find((o) => o.kind === 'hatch')
  project.edit([hatch], [{ ...hatch, active: true }], false)
  stand(x, top, z - 0.18)
  walk(1.17, 'KeyW')
  assert.ok(Math.abs(p.y - top - 4.93) < 0.01, 'shaft height ' + (p.y - top))
  project.edit(project.parts, [part('grateDeck', x, top, z), part('blast', x, top, z + 1.8)])
  stand(x, top, z - 1)
  walk(0.85, 'KeyW')
  assert.ok(p.z < z + 1.5)
  const door = project.parts.at(-1)
  project.edit([door], [{ ...door, active: true }], false)
  stand(x, top, z + 1.8)
  assert.equal(validateToggle(door, p, craft), 'Move clear of the site')
  assert.equal(site.occupied(x, top, z + 1.8), false)
})

test('cut presets share the walking plane and camera boom stays inside rock and structural ceilings', () => {
  const field = new Float32Array(heights.length).fill(88)
  const mine = new Mine(field)
  mines.set(field, mine)
  const p = new Explorer(field)
  const cuts = [
    [-19, 'Hangar'],
    [-7, 'Hangar'],
    [7, 'Passage'],
    [14, 'Passage'],
    [21, 'Bore'],
  ]
  for (const [depth, name] of cuts) {
    const stamp = constructionCut({ x, y: 51.73, z: z + depth, yaw: 0.04 }, name, false)
    refine(mine, stamp)
    mine.finish()
    recordCuts(mine, name, [stamp])
  }
  const site = p.structures
  const target = { x: x + 0.75, y: 49, z: z + 24 }
  assert.equal(cutSocket(mine, target, 'tube')?.x, x)
  mine.reverse(false, () => true)
  assert.equal(cutSocket(mine, target, 'tube'), undefined)
  mine.reverse(true, () => true)
  assert.equal(cutSocket(mine, target, 'tube')?.z, z + 24)
  const origin = { x, y: 52, z },
    high = { ...origin, y: 61 }
  const distance = () => 9 * cameraReach(site, origin, high)
  assert.ok(distance() > 6.2 && distance() < 7)
  const project = new Project(site)
  const bay = proposal(site, { x, y: 50, z, distance: 4 }, options('hangar'))
  assert.equal(validate(bay.items, p, craft), '')
  project.edit([], bay.items)
  assert.ok(distance() < 5.51 && distance() > 5)
  const end = { ...origin, z: z - 13 }
  assert.equal(cameraReach(site, origin, end), 1)
  const gate = project.parts.find((o) => o.kind === 'bayGate')
  project.edit([gate], [{ ...gate, active: false }])
  assert.ok(cameraReach(site, origin, end) < 0.52)
  const bore = proposal(site, { x, y: 49, z: z + 25, distance: 4 }, options('tube'))
  assert.equal(validate(bore.items, p, craft), '')
  assert.ok(Math.abs(bay.y - bore.y) < 0.05)
})

test('view-aligned Bore creates an angled Join guide that follows undo and redo', () => {
  const field = new Float32Array(heights.length).fill(88)
  const mine = new Mine(field)
  mines.set(field, mine)
  const p = new Explorer(field)
  const start = { x: x + 0.13, y: 51.73, z: z - 0.21, yaw: (127.2 * Math.PI) / 180 }
  const stamp = constructionCut(start, 'Bore', false, true)
  refine(mine, stamp)
  mine.finish()
  recordCuts(mine, 'Bore', [stamp])
  const target = { ...local({ ...start, ...turn(127) }, 0, 0, 3), y: 49, distance: 4 }
  const guide = () => cutSocket(mine, target, 'tube')
  assert.equal(degrees(guide()), 127)
  mine.reverse(false, () => true)
  assert.equal(guide(), undefined)
  mine.reverse(true, () => true)
  const tube = proposal(p.structures, target, options('tube'))
  assert.ok(Math.hypot(target.x - tube.x, target.z - tube.z) < 1e-6)
  assert.equal(degrees(tube.items[0]), 127)
  assert.equal(validate(tube.items, p, craft), '')
})
test('assembly members validate against neighbours and leave the Peregrine lane clear', () => {
  for (const name of ['hangar', 'passage', 'tube', 'shaftKit']) {
    const { site, p, y, build, project } = setup()
    const top = y + 3
    for (const item of stationLayout(name, { x, y: top, z }, 0, 1, {})) {
      const issue = validate([item], p, craft)
      assert.equal(issue, '', name + ' / ' + item.kind + ' / ' + issue)
      build(item)
    }
    if (name === 'hangar') {
      for (let dz = -18; dz <= 0.7; dz += 0.25)
        assert.equal(site.obstruction(x, top, z + dz), false, 'approach obstructed at ' + dz)
    } else if (name === 'shaftKit') {
      const hit = project.parts.find((p) => p.kind === 'hatch')
      const next = proposal(site, { ...hit, z: z + 1.6, hit, distance: 4 }, options('passage'))
      assert.equal(next.z, z + 4)
      assert.equal(next.y, top + 3.2)
      assert.equal(validate(next.items, p, craft), '')
    } else
      for (const tool of ['blast', 'arch', 'bulkhead']) {
        const hit = project.parts[0]
        for (const sign of [-1, 1]) {
          const next = proposal(site, { ...hit, z: z + 1.6 * sign, hit, distance: 4 }, options(tool))
          assert.equal(validate(next.items, p, craft), '', tool + ' in ' + name)
        }
      }
  }
})
test('paint spanning a deck seam or closed hatch requires both supports and stays flush underfoot', () => {
  const { p, y, site, build, project, stand, walk } = setup()
  const top = y + 1.5
  build(part('hatch', x, top, z), part('floor', x + 4, top, z))
  const [hatch, floor] = project.parts
  const stripe = part('guide', x + 1.5, top, z, 1)
  assert.equal(validate([stripe], p, craft), '')
  build(stripe)
  assert.ok(attached(site, floor, new Set([floor.id])))
  assert.match(validateToggle({ ...hatch, active: true }, p, craft), /Clear the hatch/)
  stand(x, top, z)
  walk(0.3)
  assert.ok(Math.abs(p.y - top - 1.73) < 0.001)
})
