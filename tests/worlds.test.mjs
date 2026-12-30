import test from 'node:test'
import assert from 'node:assert/strict'
import { address, countOutposts, direct, legacy, terrainURL, selection } from '../src/worlds/definition.ts'
import { exportFile, importFile, validate } from '../src/worlds/archive.ts'
import { recipe, resolveWorld, streams, defaults, identity } from '../src/world/recipe.ts'
import { part } from '../src/build/parts.ts'
import { address as terrainKey } from '../src/terraform/field.ts'
import { featureId, pageBytes } from '../src/terraform/landscape.ts'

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
test('portable records preserve edits, cleared trees, paint, zero bricks, cargo and navigation', async () => {
  const a = sample()
  assert.deepEqual(await importFile(exportFile(a)), a)
  const file = await exportFile(a).text()
  assert.doesNotMatch(file, /blueprint|slot:|field-kit/)
  assert.equal((await importFile(new Blob([file]))).changes.rocks.get(0).length, 4096)
})
test('invalid imports are rejected before database access', async () => {
  const json = JSON.parse(await exportFile(sample()).text())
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
  ])
  const file = exportFile(a)
  assert.deepEqual(await importFile(file), a)
  const data = JSON.parse(await file.text())
  data.paint.lumen[1][1] = btoa('x'.repeat(3583))
  await assert.rejects(importFile(new Blob([JSON.stringify(data)])))
  data.paint.lumen.pop()
  data.paint.lumen[0][0] = -1
  await assert.rejects(importFile(new Blob([JSON.stringify(data)])))
})
