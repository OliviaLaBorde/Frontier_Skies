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
import { blocks, part, catalogue, STOREY, local } from '../src/build/parts.ts'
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
      const { items } = proposal(site, { x, y, z, distance: 12 }, options(tool, i))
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
test('walk up and down stairs to an upper deck and fall after removal', () => {
  const { stand, build, y, p, walk, project } = setup()
  const deck = y + 1
  build(part('floor', x, deck, z - 4), part('stairs', x, deck, z), part('floor', x, deck + STOREY, z + 4))
  stand(x, deck, z - 4)
  walk(1.8, 'KeyW')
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
  assert.equal(Object.keys(stock).length, 100)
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
