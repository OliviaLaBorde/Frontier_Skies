import test from 'node:test'
import assert from 'node:assert/strict'
import { address, countOutposts, direct, legacy, terrainURL, selection } from '../src/worlds/definition.ts'
import { exportFile, importFile, validate } from '../src/worlds/archive.ts'
import { recipe, resolveWorld, streams, defaults, identity } from '../src/world/recipe.ts'
import { Journal } from '../src/living/journal.ts'
import { remember, resume, returnTo, view } from '../src/worlds/places.ts'
import { Mine, mines } from '../src/terraform/mine.ts'
import { SIZE } from '../src/world/field.ts'
import { Explorer } from '../src/sim/explorer.ts'
import { Aircraft, PEREGRINE } from '../src/flight/aircraft.ts'
import { part } from '../src/build/parts.ts'
import { address as terrainKey } from '../src/terraform/field.ts'
import { featureId, pageBytes } from '../src/terraform/landscape.ts'

test('North Ridge records and the saved destination survive export without granting a flute', async () => {
  const a = sample()
  const b = a.changes.book
  b.tablets = ['04-A', '04-B', '02-C', 'PV-B']
  b.ridge = { telescope: true, eastport: true }
  assert.deepEqual(await importFile(exportFile(a)), a)
  for (const bad of [{ eastport: true }, { flute: 'yes' }, { alien: true }, null]) {
    b.ridge = bad
    assert.throws(() => validate(a))
  }
})
test('portable Moonveil progress survives packing and rejects malformed or impossible growth', async () => {
  const a = sample()
  const b = a.changes.book
  b.moonveil = { growth: 0, flowered: false }
  assert.deepEqual(await importFile(exportFile(a)), a)
  b.moonveil = { pot: 'original:moonveil', growth: 45, flowered: true }
  assert.throws(() => validate(a))
  b.discoveries = [{ kind: 'moonveil', taken: false }]
  assert.deepEqual(await importFile(exportFile(a)), a)
  for (const bad of [
    { growth: 46 },
    { growth: 0 },
    { pot: '' },
    { pot: 1 },
    { growth: NaN },
    { flowered: 'yes' },
  ]) {
    b.moonveil = { pot: 'replica', growth: 45, flowered: true, ...bad }
    assert.throws(() => validate(a))
  }
})
const base = new URL('https://example.test/Frontier_Skies/?slot=private&renderer=webgl&day=0#hidden')
const r = recipe('Verdant', 'Rim: 1 🌎', [70, 24, 50, 89, 65])
test('terrain URLs exclude local IDs and renderer, direct and named worlds use separate keys', () => {
  const original = recipe('Verdant', r.seed)
  assert.deepEqual(recipe('Verdant', r.seed, defaults), original)
  assert.deepEqual(streams(original), streams(r))
  assert.notEqual(identity(original), identity(r))
  for (const t of [
    r,
    original,
    recipe('Veyra', r.seed, r.tuning),
    recipe('Veyra', '71403'),
    { world: 'kestrel', version: 1, seed: -423 },
    { world: 'aether', version: 1, seed: 71403 },
  ]) {
    const url = terrainURL(t, base)
    assert.equal(url.pathname, base.pathname)
    assert.doesNotMatch(url.href, /slot|renderer|day=|hidden/)
    const l = resolveWorld(url.searchParams)
    assert.deepEqual(l, selection(t))
    assert.deepEqual(legacy(String(l.saveKey)), direct(t))
    assert.equal(address({ ...direct(t), id: 'slot:test' }, base).search, '?slot=test&renderer=webgl')
  }
  for (const invalid of ['', '40,,50,50,50', '100,101,100,100,100', '9,9,9,9', 'a,b,c,d,e']) {
    assert.throws(() => resolveWorld(new URLSearchParams({ world: 'aether-v2', tune: invalid })))
  }
})
test('world files keep display ownership and reject unknown or duplicated finds', async () => {
  const a = sample()
  const book = a.changes.book
  book.discoveries = [
    { kind: 'moonveil', taken: true },
    { kind: 'gardenRack', taken: false },
  ]
  a.changes.parts.push({ ...part('moonveil', 12, 60, 10), id: 'original:moonveil' })
  assert.deepEqual(await importFile(exportFile(a)), a)
  book.discoveries[0].taken = false
  assert.throws(() => validate(a))
  book.discoveries[0].taken = true
  book.discoveries.push({ kind: 'moonveil', taken: true })
  assert.throws(() => validate(a))
  book.discoveries[2].kind = 'unknown'
  assert.throws(() => validate(a))
})
test('outpost count groups neighbouring map cells and separates remote outposts', () => {
  const points = [-45, -1, 0, 1, 32, 290, 291].map((x) => ({ x, z: x }))
  assert.equal(countOutposts(points), 2)
  assert.equal(countOutposts([]), 0)
})
const removed = { x: 23, y: 30, z: -300, height: 17, radius: 1, angle: 0.5, kind: 'Trees' }
function sample() {
  const b = new Uint8Array(4096)
  b[8] = 128
  b[4095] = 255
  const f = new Uint8Array(pageBytes)
  f[100] = 82
  return {
    name: 'Iris',
    terrain: r,
    changes: {
      parts: [{ ...part('foundation', 10, 5, 8), id: 'p' }],
      book: {
        visited: ['arches'],
        samples: ['arches'],
        pin: { x: 24, z: -542, altitude: 31, label: 'Relay' },
        cargo: [{ name: 'Sample', id: 'sample:arches' }],
        restHour: 6,
      },
      ground: { indices: new Uint32Array([terrainKey(12, -3)]), offsets: new Float32Array([2.45]) },
      paint: { pages: new Map([[42, f]]), removed: new Map([[featureId('Trees', 23, -300), removed]]) },
      rocks: new Map([
        [-1048576, b],
        [0, new Uint8Array(4096)],
      ]),
    },
  }
}
test('Veyra archives preserve terrain version and underground edits', async () => {
  const a = { ...sample(), terrain: recipe('Veyra', r.seed, r.tuning) }
  a.changes.book.tablets = ['03-C', '01-B', '02-B', '03-A', '03-B', '01-A', '02-C', '02-A', 'PV-A', 'PV-B']
  assert.deepEqual(await importFile(exportFile(a)), a)
  a.changes.book.tablets.push('01-A')
  assert.throws(() => validate(a))
  a.changes.book.tablets = ['unknown']
  assert.throws(() => validate(a))
})
test('portable records preserve edits, cleared trees, paint, zero bricks, cargo and navigation', async () => {
  const a = sample()
  assert.deepEqual(await importFile(exportFile(a)), a)
  const file = await exportFile(a).text()
  assert.doesNotMatch(file, /blueprint|slot:|field-kit/)
  assert.equal((await importFile(new Blob([file]))).changes.rocks.get(0).length, 4096)
})
test('invalid imports are rejected before database access', async () => {
  const json = JSON.parse(await exportFile(sample()).text())
  // Exercise validation independently of the new integrity envelope.
  json.version = 1
  delete json.checksum
  assert.deepEqual(await importFile(new Blob([JSON.stringify(json)])), sample())
  for (const change of [
    (x) => (x.version = 7),
    (x) => (x.format = 'Unknown'),
    (x) => (x.terrain.version = 3),
    (x) => (x.terrain.tuning[0] = -1),
    (x) => (x.terrain.seed = ''),
    (x) => x.parts.push(x.parts[0]),
    (x) => (x.parts[0].x = 2400),
    (x) => (x.parts[0].kind = 'invalid'),
    (x) => x.book.samples.push('fake'),
    (x) => (x.book.pin.x = null),
    (x) => (x.book.cargo[0].name = ''),
    (x) => (x.book.restHour = 24),
    (x) => (x.ground.indices[0] = 1.5),
    (x) => (x.ground.indices[0] = -1),
    (x) => (x.ground.offsets[0] = 400),
    (x) => (x.ground.offsets[0] = null),
    (x) => (x.rocks[0][0] = 99999999999),
    (x) => x.rocks.push(x.rocks[0]),
    (x) => (x.rocks[0][1] = 'broken'),
    (x) => (x.paint.pages[0][0] = -1),
    (x) => (x.paint.removed[0][0] = 2),
    (x) => delete x.paint,
    (x) => delete x.parts,
  ]) {
    const bad = structuredClone(json)
    change(bad)
    await assert.rejects(importFile(new Blob([JSON.stringify(bad)])))
  }
  await assert.rejects(importFile(new Blob(['garbage'])))
  await assert.rejects(importFile({ size: 128 * 1024 * 1024 }))
  const a = sample()
  a.terrain = { version: 1, world: 'kestrel', seed: 1 }
  assert.throws(() => validate(a))
})

test('portable luminous paint round trips with legacy layers and rejects invalid bricks', async () => {
  const a = sample()
  a.changes.paint.lumen = new Map([
    [5114811387, new Uint8Array(2048).fill(73)],
    [5114811388, new Uint8Array(3584).fill(19)],
    [5114811389, new Uint8Array(5120).fill(50)],
  ])
  const file = exportFile(a)
  assert.deepEqual(await importFile(file), a)
  const data = JSON.parse(await file.text())
  assert.equal(data.version, 3)
  const old = structuredClone(a)
  old.changes.paint.lumen.delete(5114811389)
  const legacy = exportFile(old)
  assert.equal(JSON.parse(await legacy.text()).version, 2)
  assert.deepEqual(await importFile(legacy), old)
  const bad = structuredClone(a)
  bad.changes.paint.lumen.get(5114811389)[5119] = 201
  assert.throws(() => exportFile(bad))
  data.version = 1
  delete data.checksum
  data.paint.lumen[2][1] = btoa('x'.repeat(5119) + String.fromCharCode(201))
  await assert.rejects(importFile(new Blob([JSON.stringify(data)])))
  data.paint.lumen.pop()
  data.paint.lumen[1][1] = btoa('x'.repeat(3583))
  await assert.rejects(importFile(new Blob([JSON.stringify(data)])))
  data.paint.lumen.pop()
  data.paint.lumen[0][0] = -1
  await assert.rejects(importFile(new Blob([JSON.stringify(data)])))
})

test('file checksum catches plausible edits, personal places and their course stay local by default', async () => {
  const a = sample()
  const favorite = { id: '1', name: 'North window', x: 1, y: 2, z: 3, yaw: -0.2, pitch: 0.7 }
  a.changes.book.places = [favorite]
  a.changes.book.pin = { x: 1, z: 3, altitude: 2, label: favorite.name, place: favorite.id }
  const shared = exportFile(a)
  assert.doesNotMatch(await shared.text(), /North window/)
  const book = (await importFile(shared)).changes.book
  assert.equal(book.pin, null)
  assert.equal(book.places, undefined)
  const included = exportFile(a, true)
  assert.deepEqual(await importFile(included), a)
  await assert.rejects(
    importFile(new Blob([(await included.text()).replace('North window', 'East window')])),
    /Integrity/,
  )
  favorite.pitch = Infinity
  assert.throws(() => validate(a))
})

test('favorite changes follow the selected course without affecting another world', () => {
  let saved
  const a = new Journal([], (value) => (saved = value))
  const place = { id: '1', name: 'Vault', x: 1, y: 2, z: 3, pitch: 0.2, yaw: 0.5 }
  a.changePlaces([place])
  a.mark({ x: 1, z: 3, place: place.id, label: 'Vault' })
  a.changePlaces([{ ...place, name: 'Sun room' }])
  assert.equal(saved.pin.label, 'Sun room')
  const copy = new Journal([], undefined, saved)
  a.changePlaces([])
  assert.equal(saved.pin, null)
  assert.equal(saved.places, undefined)
  assert.equal(copy.places[0].name, 'Sun room')
  assert.equal(new Journal([]).places.length, 0)
})
test('excavated views remain reachable until a wall or filled tunnel blocks them', () => {
  const h = new Float32Array(SIZE * SIZE).fill(65)
  const m = new Mine(h)
  mines.set(h, m)
  const p = new Explorer(h)
  const a = new Aircraft(PEREGRINE, h, {}, p.contacts)
  const target = { x: 1, y: 45, z: 0, pitch: 0.32, yaw: 1.25 }
  m.stamp(target, 3, false)
  m.finish()
  assert.equal(returnTo(p, a, target), true)
  assert.deepEqual(view(p), target)
  assert.ok(p.airborne && !p.noClip)
  p.reset()
  const before = view(p)
  p.structures.set([part('floor', 1, 45, 0)])
  assert.equal(returnTo(p, a, target), false)
  p.structures.set([])
  m.stamp(target, 3, true)
  m.finish()
  assert.equal(returnTo(p, a, target), false)
  assert.deepEqual(view(p), before)
  assert.equal(p.airborne, false)
})
test('resume restores the parked ship and pilot together or keeps both at launch', () => {
  const h = new Float32Array(SIZE * SIZE).fill(65)
  const p = new Explorer(h)
  const a = new Aircraft(PEREGRINE, h, {}, p.contacts)
  const launch = [view(p), view(a)]
  p.x = 12
  a.x = 25
  const stop = remember(p, a, 7)
  p.reset()
  a.reset()
  assert.ok(resume(p, a, stop))
  assert.equal(p.x, 12)
  assert.equal(a.x, 25)
  p.reset()
  a.reset()
  p.structures.set([part('floor', 12, stop.view.y, p.z)])
  assert.equal(resume(p, a, stop), false)
  assert.deepEqual([view(p), view(a)], launch)
  a.occupied = true
  assert.equal(remember(p, a, 7), undefined)
})
