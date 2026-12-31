import { test } from 'node:test'
import assert from 'node:assert/strict'
import { blocks, part, local, fixture } from '../src/build/parts.ts'
import { Project, valid } from '../src/build/project.ts'
import { Structures } from '../src/build/structures.ts'
import { defaults, fittings, toggleLights, powerGrid, dusk, rgb } from '../src/build/lighting/kit.ts'
import { LightRig, emitter } from '../src/build/lighting/rig.ts'
import {
  blockers,
  raster,
  resolution,
  atlasWidth,
  capacity,
  steadyLights,
} from '../src/build/lighting/shadow.ts'
import { fitLight } from '../src/build/lighting/fit.ts'
import { attached } from '../src/build/furniture/fit.ts'

const make = (kind, id = kind, x = 0, y = 0, z = 0, rot = 0) => ({ ...part(kind, x, y, z, rot, 0), id })
const setup = (...parts) => {
  const site = new Structures(new Float32Array())
  site.sample = () => 0
  site.set(parts)
  return site
}
test('original saves, new settings and rejected malformed lighting data', () => {
  for (const k of ['lamp', 'flood', 'warning', 'beacon', 'evac', ...fittings.map((a) => a[0])]) {
    const p = make(k)
    assert.ok(valid(p))
    assert.equal(fixture(k), k !== 'switchPanel')
    p.light = defaults(k)
    assert.ok(valid(p))
    assert.ok(valid(JSON.parse(JSON.stringify(p))))
    assert.ok(rgb(p.light).every((c) => Number.isFinite(c) && c >= 0 && c <= 1))
    for (const invalid of [
      { kelvin: 0 },
      { range: 1000 },
      { range: NaN },
      { intensity: -1 },
      { color: '#ab0' },
      { dusk: 1 },
      { group: 2.5 },
      { group: 13 },
    ])
      assert.equal(valid({ ...p, light: { ...p.light, ...invalid } }), false)
  }
  assert.ok(!valid({ ...make('wall'), light: defaults('lamp') }))
  assert.ok(!valid({ ...make('switchPanel'), light: defaults('lamp') }))
  assert.deepEqual(rgb({ ...defaults('led'), color: '#ff0088' }), [1, 0, 136 / 255])
  assert.ok(dusk(0) === 0 && dusk(1) === 1 && Math.abs(dusk(0.42) - 0.5) < 1e-6)
})

test('lighting changes retain geometry, survive redo and save as one edit', () => {
  const site = setup()
  const snapshots = []
  const project = new Project(site, [], (items) => snapshots.push(structuredClone(items)))
  project.edit([], [make('lamp'), make('switchPanel')])
  const revision = site.revision
  const before = site.entries.get('lamp').part
  const light = { ...defaults('lamp'), color: '#ffc906', group: 1 }
  project.setLights([
    { ...before, light },
    { ...make('switchPanel'), active: false },
  ])
  assert.equal(site.revision, revision)
  assert.equal(site.entries.get('lamp').part, before)
  assert.equal(snapshots.length, 2)
  assert.equal(snapshots[0][0].light, undefined)
  assert.deepEqual(snapshots[1][0].light, light)
  project.reverse(false, () => true)
  project.reverse(true, () => true)
  assert.deepEqual(project.parts, snapshots[1])
})
test('master switches synchronize and preserve independent and individually disabled lamps', () => {
  const a = make('switchPanel', 'a'),
    b = make('switchPanel', 'b')
  const lamp = { ...make('lamp'), light: { ...defaults('lamp'), group: 1 } }
  const single = make('inset')
  const off = toggleLights([a, b, lamp, single], a)
  assert.deepEqual(
    off.map((p) => p.active),
    [false, false],
  )
  assert.ok(!powerGrid(off)(lamp))
  assert.ok(powerGrid(off)(single))
  const [muted] = toggleLights([], lamp)
  const on = toggleLights(off, off[1])
  assert.ok(powerGrid(on)(lamp) && !powerGrid(on)(muted))
  assert.ok(toggleLights([a, off[1]], a).every((p) => p.active))
})

test('both wall faces, desk surface, ceiling and rock mounting follow their hosts', () => {
  const desk = make('writingDesk'),
    roof = make('roof', 'roof', 0, 3.2),
    wall = make('wall')
  const site = setup(desk, roof, wall)
  const fit = (k, host, x, y, z, other = {}) =>
    fitLight(
      site,
      { x, y, z, hit: host, distance: 2, ...other },
      { tool: k, rot: 0, finish: 0, offset: 0, snap: 'Join' },
      k,
    )
  for (let rot = 0; rot < 4; rot++) {
    wall.rot = rot
    for (const s of [-1, 1]) {
      const pos = local(wall, 0, 1.7, s * 0.09)
      const item = fit('yardSpot', wall, pos.x, pos.y, pos.z).items[0]
      const l = emitter(item)
      assert.ok(l.dir.x * pos.x + l.dir.z * pos.z > 0 && l.dir.y < 0)
      assert.equal(item.support, wall.id)
    }
  }
  const light = fit('deskLamp', desk, 0, 0.76, 0).items[0]
  assert.equal(light.y, 0.76)
  assert.equal(light.support, desk.id)
  site.set([desk, { ...light, id: 'task' }])
  assert.ok(attached(site, desk, new Set([desk.id])))
  assert.ok(!attached(site, desk, new Set([desk.id, 'task'])))
  const ceiling = fit('pendant', roof, 0, 3, 0).items[0]
  assert.equal(ceiling.y, 3)
  assert.equal(ceiling.support, roof.id)
  assert.ok(fit('switchPanel', undefined, 0, 0, 0).issue)
  site.mine = { span: () => ({ solid: false, ceiling: 3.5 }) }
  const rock = fit('fluorescent', undefined, 0, 3.5, 0, { rockCeiling: 3.5 })
  assert.equal(rock.items[0].y, 3.48)
})

test('lamp depth covers six directions, nearest wall wins, windows and doors transmit correctly', () => {
  const depth = new Uint16Array(atlasWidth * resolution)
  const planes = new Uint8Array(4 * depth.length)
  const sample = (face) => depth[(atlasWidth * resolution) / 2 + face * resolution + resolution / 2]
  const origin = { x: 0, y: 1.3, z: 0 }
  const box = { ...origin, w: 1, h: 1, d: 1 }
  const boxes = Array.from({ length: 6 }, (_, i) => {
    const axis = 'xyz'[i >> 1]
    return { ...box, [axis]: origin[axis] + (2 + i) * (i % 2 ? -1 : 1) }
  })
  raster(origin, [...boxes, { ...box, x: 8 }], depth, planes)
  for (let f = 0; f < 6; f++) assert.equal(sample(f), 1491 + 1000 * f)
  // At a grazing incidence (X face), the receiver is on a Z wall.
  raster(origin, [{ ...box, z: 2, w: 18, h: 6, d: 0.2 }], depth, planes)
  const grazing = 4 * (atlasWidth * 30 + 24)
  assert.equal(planes[grazing + 2], 254)
  assert.equal(planes[grazing] * 256 + planes[grazing + 1], 1891)
  for (const [kind, open, clear] of [
    ['wall', false, false],
    ['door', false, false],
    ['door', true, true],
    ['window', false, true],
    ['shutters', false, false],
    ['shutters', true, true],
    ['glazing', false, true],
    ['strip', false, false],
    ['slider', false, true],
  ]) {
    const site = setup({ ...make(kind, kind, 0, 0, 2), active: open })
    raster(origin, blockers(site, origin), depth, planes)
    assert.equal(sample(4) === 65535, clear, kind)
    const tilted = setup({ ...make(kind, kind, 0, 0, 2), angle: 37, active: open })
    raster(origin, blockers(tilted, origin), depth, planes)
    assert.equal(sample(4) === 65535, clear, kind + ' at 37°')
    if (!clear) {
      const i = 4 * ((atlasWidth * resolution) / 2 + 4 * resolution + resolution / 2)
      assert.ok(planes[i + 3] < 255)
      assert.ok(sample(4) > 1750 && sample(4) < 2100)
    }
  }
})

test('graphics lighting budgets reselect stationary fixtures without changing power or saved parts', () => {
  const fixtures = Array.from({ length: 42 }, (_, i) => make('lamp', 'lamp' + i, i % 7, 2, Math.floor(i / 7)))
  const rig = new LightRig(setup(...fixtures), () => {})
  rig.sync(fixtures)
  const parts = structuredClone(fixtures)
  for (const count of [28, 12, 20, 28]) {
    rig.setLimit(count)
    rig.update({ x: 0, y: 2, z: 0 }, { x: 0, y: 0, z: 1 }, 1, 0)
    assert.equal(rig.count, count)
    assert.equal(rig.total, 42)
    for (let i = 0; i < 100; i++) {
      rig.update({ x: 0, y: 2, z: 0 }, { x: Math.sin(i * 0.2), y: 0, z: Math.cos(i * 0.2) }, 1, 0.016)
      assert.ok(rig.count <= count + 4 && rig.frame.end <= count + 4)
    }
    assert.deepEqual(fixtures, parts)
  }
})

test('stationary lamps retain their slots, preview reverts and dusk fades fully to zero', () => {
  const lights = Array.from({ length: steadyLights * 2 }, (_, i) => ({
    ...make('inset', 'id' + i, (i % steadyLights) * 0.3 - 4, 0, i < steadyLights ? 11 : -11),
    light: { ...defaults('inset'), dusk: true },
  }))
  const site = setup(...lights)
  let renders = 0,
    bakes = 0
  const rig = new LightRig(site, (_, data) => {
    renders++
    if (data) bakes++
  })
  const eye = { x: 0, y: 1.5, z: 0 },
    look = { x: 0, y: 0, z: 1 }
  rig.sync(lights)
  rig.update(eye, look, 1, 0.016)
  assert.equal(rig.count, steadyLights)
  assert.ok(rig.slots.every((s) => s.lamp.z > 0))
  for (let i = 0; i < 120; i++) rig.update({ ...eye, x: 0.01 * Math.sin(i) }, look, 1, 0.016)
  assert.equal(renders, 1)
  assert.equal(bakes, 1)
  rig.preview([{ ...lights[5], light: { ...lights[5].light, color: '#0000ff' } }])
  rig.update(eye, look, 1, 0)
  assert.equal(rig.palette[20], 0)
  assert.equal(bakes, 1)
  rig.preview()
  rig.update(eye, look, 1, 0)
  assert.ok(rig.palette[20] > 0)
  look.z = -1
  for (let i = 0; i < 100; i++) {
    rig.update(eye, look, 1, 0.016)
    assert.ok(rig.count <= capacity && rig.count >= steadyLights)
    assert.ok(rig.slots.reduce((sum, s) => sum + Math.abs(s?.weight ?? 0), 0) > steadyLights - 0.5)
  }
  assert.equal(rig.count, steadyLights)
  assert.ok(rig.slots.every((s) => !s || s.lamp.z < 0))
  for (let i = 0; i < 100; i++) rig.update(eye, look, 0, 0.016)
  assert.equal(rig.count, 0)
  assert.equal(rig.ambient(eye), 0)
})

test('static shadow pages survive unrelated edits, invalidate on local edits and restore after undo', () => {
  const lamp = make('floorLamp'),
    site = setup(lamp),
    rig = new LightRig(site, () => {})
  const refresh = (...parts) => {
    site.set([lamp, ...parts])
    rig.sync([lamp])
    rig.update({ x: 0, y: 1, z: -3 }, { x: 0, y: 0, z: 1 }, 1, 0.1)
    return [rig.stats.bakes, rig.stats.uploads, rig.stats.clear]
  }
  assert.deepEqual(refresh(), [1, 1, 1])
  assert.equal(rig.frame.bounds[3], 1)
  const wall = make('wall', 'wall', 0, 0, 3)
  assert.deepEqual(refresh(wall), [2, 2, 0])
  assert.equal(rig.frame.bounds[3], 0)
  const original = rig.atlas.pixels.slice()
  assert.deepEqual(refresh(wall, make('wall', 'far', 90)), [2, 2, 0])
  const door = make('door', 'door', 0, 0, -3)
  assert.deepEqual(refresh(wall, door), [3, 3, 0])
  assert.deepEqual(refresh(wall, { ...door, active: !door.active }), [4, 4, 0])
  assert.deepEqual(refresh(wall), [4, 5, 0])
  assert.deepEqual(rig.atlas.pixels, original)
  assert.deepEqual(refresh(), [4, 6, 1])
  assert.ok(rig.stats.reused >= 3)
})
test('distant interior is fully lit at 200 m, with a smooth approach despite nearer lamps', () => {
  const near = Array.from({ length: 36 }, (_, i) =>
    make('lamp', 'hall' + i, (i % 6) - 3, 3, 3 + Math.floor(i / 6)),
  )
  const far = make('lamp', 'vault', 0, 3, 200)
  const fixtures = [...near, far]
  const rig = new LightRig(setup(...fixtures), () => {})
  const look = { x: 0, y: 0, z: 1 }
  rig.sync(fixtures)
  const sample = (z) => {
    rig.update({ x: 0, y: 1.7, z }, look, 1, 0.1)
    const i = rig.slots.findIndex((s) => s?.lamp.part.id === far.id)
    return i < 0 ? 0 : rig.frame.colors[4 * i + 3]
  }
  assert.equal(sample(-130), 0)
  const half = sample(-70)
  const full = sample(0)
  assert.ok(full > 0 && Math.abs(half / full - 0.5) < 0.01)
  assert.equal(sample(170), full)
})
