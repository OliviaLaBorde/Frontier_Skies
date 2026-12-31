import { test } from 'node:test'
import assert from 'node:assert/strict'
import {
  capture,
  relative,
  transform,
  turn,
  instantiate,
  connected,
  contents,
  refinish,
  candidate,
  canTurn,
} from '../src/build/creative.ts'
import { attached } from '../src/build/furniture/fit.ts'
import { blocks, local, part, degrees } from '../src/build/parts.ts'
import { defaults, powerGrid } from '../src/build/lighting/kit.ts'
import { emitter } from '../src/build/lighting/rig.ts'
import { Project, valid } from '../src/build/project.ts'
import { Structures } from '../src/build/structures.ts'
import { aim, validate } from '../src/build/placement.ts'

const make = (kind, x = 0, y = 1, z = 0) => ({ ...part(kind, x, y, z), id: crypto.randomUUID() })
const siteFor = (...parts) => {
  const site = new Structures(new Float32Array())
  site.sample = () => 0
  site.set(parts)
  return site
}
const opt = { tool: 'mug', rot: 0, offset: 0, finish: 0, snap: 'Join' }
const craft = { x: 100, y: 1, z: 100 }
const player = (structures) => ({ x: -100, y: 2, z: -100, structures, contacts: { nearby() {} } })

test('capture preserves the deck pivot, internal supports, light state and finishes without world references', () => {
  const deck = make('pad', 45, 4, 45)
  const inset = {
    ...make('inset', 40, 4, 50),
    support: deck.id,
    light: { ...defaults('inset'), group: 1, color: '#1245fe' },
  }
  const panel = { ...make('switchPanel', 46, 5, 47), active: false, support: 'outside' }
  const ramp = { ...make('ramp', 45, 0, 37), outer: 'cedar', rise: 4 }
  const template = capture([deck, inset, panel, ramp])
  assert.equal(template[0].x, 0)
  assert.equal(template[3].y, -4)
  assert.equal(template[2].support, undefined)
  assert.equal(template[1].support, template[0].id)
  assert.ok(template.every(valid))
  const copy = instantiate(template, [deck, inset, panel, ramp])
  const another = instantiate(template, [...copy, inset])
  assert.equal(new Set([...copy, ...another].map((p) => p.id)).size, 8)
  assert.equal(copy[1].support, copy[0].id)
  assert.equal(copy[2].light.group, 2)
  assert.equal(another[1].light.group, 3)
  assert.equal(copy[3].outer, 'cedar')
  assert.equal(powerGrid(copy)(copy[1]), false)
  assert.equal(powerGrid([inset, ...copy])(inset), true)
  inset.light.color = ''
  copy[1].light.group = 8
  assert.equal(template[1].light.color, '#1245fe')
  assert.equal(template[1].light.group, 1)
  assert.equal(
    instantiate(
      template,
      Array.from({ length: 12 }, (_, i) => ({ ...inset, light: { ...inset.light, group: i + 1 } })),
    ),
    undefined,
  )
})
test('quarter turns are exact and free yaw rotates meshes, bounds and light direction together', () => {
  const lamp = { ...make('led'), ...turn(-15) }
  assert.ok(valid(lamp))
  assert.equal(lamp.rot, 3)
  assert.equal(degrees(lamp), 345)
  assert.equal(valid({ ...lamp, angle: 90 }), false)
  assert.equal(valid({ ...lamp, kind: 'foundation', light: undefined }), true)
  assert.ok(canTurn({ ...opt, tool: 'wall' }))
  assert.ok(!canTurn({ ...opt, tool: 'number' }))
  assert.ok(canTurn(opt))
  const pt = local(lamp, 1, 0, 0),
    box = blocks(lamp, () => 0)[0]
  assert.equal(emitter(lamp).axis.z, pt.z)
  assert.ok(box.w > 1.9 && box.d > 0.5)
  const origin = { x: 10, y: 5, z: 20 }
  const [copy] = transform([{ ...lamp, x: 2, z: 1 }], origin, 90)
  assert.deepEqual([copy.x, copy.z, degrees(copy)], [11, 18, 75])
})
test('a repeated door inherits the new socket once and templates retain the whole local frame', () => {
  const deck = { ...make('floor'), ...turn(37) }
  const door = { ...make('door', 0, 1, -2), ...turn(37) }
  const site = siteFor(deck)
  const a = { ...local(deck, 0, 0, -1.75), distance: 4, hit: deck }
  const single = { items: [door], ignore: new Set(), label: 'Duplicate' }
  const join = candidate(site, a, opt, 0, 0, single)
  assert.equal(degrees(join.items[0]), 37)
  const next = candidate(site, a, { ...opt, ...turn(-15) }, 0, 0, single)
  assert.equal(degrees(next.items[0]), 22)
  const copy = candidate(site, a, { ...opt, snap: 'Free', ...turn(15) }, 0, 0, single)
  assert.equal(degrees(copy.items[0]), 52)
  const pieces = [deck, { ...door, ...local(deck, 0, 0, -2) }]
  const template = JSON.parse(JSON.stringify(capture(pieces)))
  const items = instantiate(template, pieces)
  assert.ok(canTurn(opt, { items }))
  const [base, panel] = transform(items, { x: 17, y: 8, z: -4 }, -95)
  assert.equal(degrees(base), 302)
  assert.equal(degrees(panel), 302)
  const edge = local(base, 0, 0, -2)
  assert.ok(Math.hypot(panel.x - edge.x, panel.z - edge.z) < 1e-8)
  assert.ok([base, panel].every(valid))
})
test('connected selection spans deck, walls, furniture and trim and excludes other buildings', () => {
  const deck = make('foundation'),
    wall = make('wall', 0, 1, 2),
    desk = make('writingDesk'),
    lamp = { ...make('deskLamp', 0, 1.8, 0), support: desk.id }
  const next = make('foundation', 4),
    other = make('foundation', 12)
  const site = siteFor(deck, wall, desk, lamp, next, other)
  assert.deepEqual(connected(site, wall), new Set([deck, wall, desk, lamp, next].map((p) => p.id)))
  assert.deepEqual(contents(site, desk), new Set([desk.id, lamp.id]))
  assert.deepEqual(contents(site, lamp), new Set([lamp.id]))
  assert.ok(attached(site, desk, new Set([desk.id]), { ...desk, x: 1 }))
  assert.ok(!attached(site, desk, new Set([desk.id]), { ...desk, finish: 3 }))
  assert.ok(attached(site, deck, new Set([deck.id]), { ...deck, x: 1 }))
})
test('a rotated group joins the outside of a floor and keeps relative offsets', () => {
  const host = { ...make('floor', 1.7, 3, 9), ...turn(23) }
  const site = siteFor(host),
    first = make('floor'),
    second = make('floor', 4)
  const transfer = { items: relative([first, second]), before: [], ignore: new Set(), label: 'Copy' }
  for (const side of [-1, 1]) {
    const aim = { ...local(host, side * 1.8, 0, 0.2), hit: host }
    const result = candidate(site, aim, { ...opt, ...turn(23) }, 0, 0, transfer)
    assert.match(result.label, /Edge joined/)
    for (const [i, p] of result.items.entries()) {
      const expected = local(host, (side === 1 ? 4 : -8) + 4 * i, 0, 0)
      assert.ok(Math.hypot(p.x - expected.x, p.z - expected.z) < 1e-6)
      assert.equal(p.y, host.y)
    }
    assert.equal(validate(result.items, player(site), craft), '')
  }
})
test('a desk and lamp travel together on a deck and reject unsupported corners', () => {
  const pad = make('pad'),
    desk = make('writingDesk'),
    lamp = { ...make('deskLamp', 0, 1.76, 0), support: desk.id }
  const site = siteFor(pad)
  const items = instantiate(capture([desk, lamp]), [pad])
  const place = (x) =>
    candidate(site, { x, y: 1, z: 0, hit: pad }, opt, 0, 0, {
      items,
      before: [],
      ignore: new Set(),
      label: 'Copy',
    })
  const result = place(2.06)
  assert.ok(!result.issue)
  assert.equal(result.items[0].y, 1)
  assert.equal(result.items[1].support, result.items[0].id)
  assert.equal(validate(result.items, player(site), craft), '')
  assert.match(place(5.98).issue, /Uneven support/)
})
test('two cups stay together on a rotated worktop and reject overhang', () => {
  const desk = { ...make('writingDesk'), ...turn(36) }
  const site = siteFor(desk),
    box = blocks(desk, site.sample)[0]
  const items = instantiate(capture([make('mug', -0.19), make('mug', 0.19)]), [desk])
  const place = (x) =>
    candidate(site, { ...local(desk, x, 0.76, 0), box, hit: desk }, { ...opt, ...turn(36) }, 0, 0, {
      items,
      before: [],
      ignore: new Set(),
      label: 'Copy',
    })
  const center = place(0)
  assert.ok(!center.issue, center.issue)
  assert.equal(center.y, 1.76)
  assert.equal(validate(center.items, player(site), craft), '')
  assert.match(place(0.71).issue, /worktop/)
})
test('selective refinish undo preserves live switches and untouched channels', () => {
  const p = { ...make('inset'), inner: 'cedar', tint: 2, light: defaults('inset') },
    site = siteFor()
  const project = new Project(site, [p])
  const edited = refinish([p], { outer: 'cedar', tint: 0, finish: 2 }, ['outer'])
  assert.deepEqual(edited[0], { ...p, outer: 'cedar' })
  project.edit([p], edited, 'finish')
  project.setLights([{ ...edited[0], active: !p.active }])
  const state = edited[0].active
  assert.equal(
    project.reverse(false, () => false),
    'Undone',
  )
  assert.equal(project.parts[0].active, state)
  assert.equal(project.parts[0].outer, undefined)
  assert.equal(
    project.reverse(true, () => false),
    'Redone',
  )
  assert.equal(project.parts[0].outer, 'cedar')
})
test('move ignores only its originals, preserves IDs and refreshes shelter on undo', () => {
  const pad = make('pad'),
    lamp = { ...make('inset', 1), support: pad.id }
  const other = make('foundation', 18)
  const site = siteFor(),
    before = [pad, lamp],
    ignore = new Set(before.map((p) => p.id))
  const project = new Project(site, [...before, other])
  assert.equal(aim(site, { x: 1, y: 5, z: 0 }, 0, Math.PI / 2, ignore).hit, undefined)
  const transfer = { items: relative(before), before, ignore, label: 'Move' }
  const at = (x) =>
    candidate(site, { x, y: 0, z: 0, distance: 10 }, { ...opt, offset: 0.62 }, 0, 0, transfer).items
  assert.match(validate(at(16), player(site), craft, ignore), /Overlaps/)
  assert.equal(validate(at(2), player(site), craft, ignore), '')
  const revision = site.coverRevision
  project.edit(before, at(2))
  assert.equal(site.coverRevision, revision + 1)
  assert.equal(site.entries.get(lamp.id).part.x, 3)
  assert.equal(
    project.reverse(false, () => true),
    'Undone',
  )
  assert.equal(site.entries.get(lamp.id).part.x, 1)
  assert.equal(
    project.reverse(true, () => true),
    'Redone',
  )
  assert.equal(site.entries.get(lamp.id).part.support, pad.id)
})

test('fine placement clamps to rotated worktops and rebinds wall and ceiling fixtures to the destination', () => {
  const desk = { ...make('writingDesk'), ...turn(33) },
    wall = make('wall', 0, 1, 2),
    roof = make('roof', 0, 4.2)
  const site = siteFor(desk, wall, roof)
  const fit = (host, kind, point) => {
    const box = site.entries.get(host.id).boxes[0]
    const object = { ...make(kind), support: 'old-host' }
    return candidate(site, { ...point, hit: host, box, distance: 2 }, opt, 0, 0, {
      items: [object],
      before: [],
      ignore: new Set(),
      label: 'Duplicate',
    })
  }
  for (const kind of ['mug', 'deskLamp']) {
    const c = fit(desk, kind, local(desk, 0.71, 0.76, 0.32))
    assert.equal(c.issue, undefined)
    assert.ok(Math.abs(c.y - 1.76) < 1e-8)
    const q = local({ x: 0, y: 0, z: 0, ...turn(-33) }, c.x, 0, c.z)
    assert.ok(q.x > 0 && q.x < 0.7 && q.z > 0 && q.z < 0.3)
    if (kind === 'deskLamp') assert.equal(c.items[0].support, desk.id)
  }
  const lamp = fit(roof, 'led', { x: 0, y: 4, z: 0 })
  assert.equal(lamp.issue, undefined)
  assert.equal(lamp.items[0].support, roof.id)
  const sconce = fit(wall, 'sconce', { x: 0, y: 2, z: 1.91 })
  assert.equal(sconce.issue, undefined)
  assert.equal(sconce.items[0].support, wall.id)
})
