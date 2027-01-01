import { test } from 'node:test'
import assert from 'node:assert/strict'
import { Journal } from '../src/living/journal.ts'
import { evidence, connections, sections } from '../src/living/evidence.ts'
import { planter, nearbyPot, care } from '../src/living/moonveil.ts'
import { nearbyFind } from '../src/living/discoveries.ts'
import { part } from '../src/build/parts.ts'
import { Explorer } from '../src/sim/explorer.ts'
import { Mine, mines } from '../src/terraform/mine.ts'
import { digSite, pocket } from '../src/terraform/digSite.ts'
import { SIZE } from '../src/world/field.ts'

test('journal opens existing worlds without revealing other sites, people or related finds', () => {
  const pages = (j, key) => evidence(j, key, (k) => k)
  const book = new Journal([])
  for (const s of sections) assert.deepEqual(pages(book, s), [])
  book.readTablet('02-C')
  assert.deepEqual(pages(book, 'People'), [])
  assert.deepEqual(connections('02-C', book), [])
  book.readTablet('01-A')
  assert.equal(connections('02-C', book)[0].other, '01-A')
  assert.deepEqual(
    pages(book, 'People').map((p) => p.title),
    ['Tomas Renn', 'Lina'],
  )
  book.readTablet('PV-A')
  book.readTablet('PV-A')
  assert.deepEqual(
    pages(book, 'People').map((p) => p.title),
    ['Tomas Renn', 'Lina Solen', 'Nera'],
  )
  book.recordDesign('fieldCamera', false)
  assert.deepEqual(pages(book, 'People').find((p) => p.title === 'Nera').items, ['fieldCamera'])
  assert.deepEqual(
    pages(book, 'Collection').map((p) => p.title),
    ['fieldCamera'],
  )
  assert.deepEqual(
    pages(book, 'Locations').map((p) => p.site),
    ['rail', 'home', 'studio'],
  )
  assert.deepEqual(
    pages(book, 'Timeline').map((p) => p.notes[0].id),
    ['02-C', '01-A', 'PV-A'],
  )
  assert.deepEqual(
    pages(book, 'Archive').map((p) => p.notes[0].id),
    ['01-A', '02-C', 'PV-A'],
  )
  const old = new Journal([], undefined, {
    tablets: ['PV-B', '03-B'],
    discoveries: [{ kind: 'gardenRack', taken: false }],
  })
  assert.equal(connections('03-B', old)[0].other, 'PV-B')
  assert.deepEqual(
    pages(old, 'Locations').map((p) => p.site),
    ['studio', 'glasshouse'],
  )
  assert.deepEqual(
    pages(old, 'Collection').map((p) => p.title),
    ['gardenRack'],
  )
})
test('the seed tin is independently exposed, recoverable only once and separate from the tablet', () => {
  const h = new Float32Array(SIZE * SIZE).fill(30)
  const mine = new Mine(h)
  mines.set(h, mine)
  const site = digSite({ kind: 'glasshouse', x: 0, z: 0, y: 30, dx: 0, dz: 1 }, h)
  const p = new Explorer(h)
  p.structures.digSites.push(site)
  Object.assign(p, { x: -0.42, y: site.floor + 1.74, z: 2.44, yaw: -Math.PI / 2, pitch: 0.39 })
  const j = new Journal([])
  assert.equal(nearbyFind(p, j), undefined)
  mine.load(pocket(h, site))
  assert.equal(nearbyFind(p, j).seeds, true)
  j.recoverSeeds()
  assert.ok(!nearbyFind(p, j)?.seeds)
  assert.equal(j.tablets.size + j.discoveries.size, 0)
})
test('Moonveil follows its planter, cannot multiply and can be replanted after removing the pot', () => {
  const h = new Float32Array(SIZE * SIZE).fill(30)
  const p = new Explorer(h),
    s = p.structures
  const pot = { ...part('moonveil', 0, 30, 0), id: 'a' }
  const other = { ...pot, id: 'b', x: 3 }
  const roof = { ...part('floor', 0, 33, 0), id: 'roof' }
  s.set([pot, other])
  let save
  const j = new Journal([], (v) => (save = v))
  j.recordDesign('moonveil', false)
  assert.ok(!j.sow(s, 'a'))
  j.recoverSeeds()
  Object.assign(p, { x: 0, y: 31.73, z: -1.3, yaw: 0, pitch: 0.65 })
  assert.equal(nearbyPot(p, j.moonveil).id, 'a')
  s.set([pot, other, { ...part('wall', 0, 30, -0.65), id: 'wall' }])
  assert.equal(nearbyPot(p, j.moonveil), undefined)
  s.set([pot, other])
  assert.ok(j.sow(s, 'a'))
  assert.ok(!j.sow(s, 'b'))
  const grow = (hour, duration) => j.grow(s, hour, duration)
  grow(10, 50)
  assert.equal(j.moonveil.growth, 0)
  grow(22, 20)
  assert.equal(j.moonveil.growth, 15)
  grow(10, 20)
  assert.equal(j.moonveil.growth, 15)
  s.set([pot, other, roof])
  grow(10, 10)
  assert.equal(save.moonveil.growth, 25)
  s.set([other])
  assert.match(care(j.moonveil, s, 10), /replant/)
  grow(10, 120)
  assert.ok(j.sow(s, 'b'))
  s.set([pot, other, { ...roof, x: 3 }])
  assert.equal(planter(j.moonveil, s).id, 'b')
  j.recoverSeeds()
  assert.equal(j.moonveil.growth, 25)
  grow(10, 30)
  assert.equal(j.moonveil.flowered, false)
  grow(21, 1)
  assert.ok(j.moonveil.flowered)
  const restored = new Journal([], undefined, save)
  assert.match(care(restored.moonveil, s, 22), /in bloom/)
  assert.match(care(restored.moonveil, s, 11), /after dusk/)
})
