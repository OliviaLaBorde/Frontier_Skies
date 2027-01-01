import { validRidge } from '../living/ridge.ts'
import { validMoonveil } from '../living/moonveil.ts'
import { isDesign, designs, originalId } from '../living/discoveries.ts'
import { tablets } from '../living/tablets.ts'
import { validPlaces } from './places.ts'
import { valid } from '../build/project.ts'
import type { Part } from '../build/parts.ts'
import type { RecordBook } from '../living/journal.ts'
import { limit, point, type Snapshot as Elevation } from '../terraform/field.ts'
import { extendedBytes, lumenBytes, styledBytes } from '../terraform/lumen.ts'
import { Landscape, pageBytes, type Snapshot as Paint } from '../terraform/landscape.ts'
import { Mine } from '../terraform/mine.ts'
import { HALF } from '../world/field.ts'
import { keels } from '../world/island.ts'
import { validateTerrain, type Terrain } from './definition.ts'

export type Changes = {
  parts?: Part[]
  book?: RecordBook
  ground?: Elevation
  rocks?: Map<number, Uint8Array>
  paint?: Paint
}
export type Archive = { name: string; terrain: Terrain; changes: Changes }
export const maxBytes = 64 * 1024 * 1024
const text = (s: unknown, n = 128): s is string => typeof s === 'string' && !!s.trim() && s.length <= n
function check(ok: unknown): asserts ok {
  if (!ok) throw Error('Invalid or incomplete world file. No changes made.')
}
const within = (n: number) => Number.isFinite(n) && Math.abs(n) <= HALF
function journal(b: RecordBook) {
  const ids = ['arches', 'array', 'kiln', 'gate', 'spire', 'light']
  for (const list of [b.visited, b.samples])
    check(
      Array.isArray(list) &&
        list.length <= 6 &&
        list.every((k) => ids.includes(k)) &&
        new Set(list).size === list.length,
    )
  if (b.discoveries !== undefined)
    check(
      Array.isArray(b.discoveries) &&
        b.discoveries.length <= designs.length &&
        b.discoveries.every((d) => d && isDesign(d.kind) && typeof d.taken === 'boolean') &&
        new Set(b.discoveries.map((d) => d.kind)).size === b.discoveries.length,
    )
  if (b.ridge !== undefined) check(validRidge(b.ridge))
  if (b.moonveil !== undefined)
    check(validMoonveil(b.moonveil) && (!b.moonveil.pot || b.discoveries?.some((d) => d.kind === 'moonveil')))
  if (b.tablets !== undefined)
    check(
      Array.isArray(b.tablets) &&
        b.tablets.length <= tablets.length &&
        b.tablets.every((id) => tablets.some((t) => t.id === id)) &&
        new Set(b.tablets).size === b.tablets.length,
    )
  if (b.places !== undefined) check(validPlaces(b.places))
  const p = b.pin
  if (p?.place !== undefined) check(text(p.place, 64) && b.places?.some((v) => v.id === p.place))
  check(
    p === null ||
      (p && within(p.x) && within(p.z) && text(p.label) && (p.altitude === undefined || within(p.altitude))),
  )
  if (b.cargo !== undefined) {
    check(
      Array.isArray(b.cargo) &&
        b.cargo.length <= 10000 &&
        new Set(b.cargo.map((c) => c.id)).size === b.cargo.length,
    )
    for (const c of b.cargo)
      check(
        text(c.id) &&
          text(c.name, 48) &&
          (c.box === undefined || text(c.box)) &&
          (!c.id.startsWith('sample:') || b.samples.includes(c.id.slice(7))),
      )
  }
  if (b.restHour !== undefined) check(Number.isFinite(b.restHour) && b.restHour >= 0 && b.restHour < 24)
}
export function validate(archive: Archive) {
  const { parts, book, ground, rocks, paint } = archive.changes
  check(text(archive.name, 64))
  const t = validateTerrain(archive.terrain)
  if (parts !== undefined) {
    check(
      Array.isArray(parts) &&
        parts.length <= 50000 &&
        parts.every(
          (p) =>
            valid(p) &&
            text(p.id) &&
            within(p.x) &&
            within(p.y) &&
            within(p.z) &&
            (p.support === undefined || text(p.support)),
        ),
    )
    check(new Set(parts.map((p) => p.id)).size === parts.length)
  }
  if (book !== undefined) journal(book)
  for (const p of parts ?? []) {
    if (p.id.startsWith('original:')) check(isDesign(p.kind) && originalId(p.kind) === p.id)
    if (isDesign(p.kind))
      check(book?.discoveries?.some((d) => d.kind === p.kind && (p.id !== originalId(d.kind) || d.taken)))
  }
  if (ground !== undefined) {
    const { indices, offsets } = ground
    check(
      indices instanceof Uint32Array &&
        offsets instanceof Float32Array &&
        indices.length === offsets.length &&
        indices.length <= 2000000 &&
        new Set(indices).size === indices.length,
    )
    indices.forEach((k, i) => {
      const [x, z] = point(k)
      check(
        Math.max(Math.abs(x), Math.abs(z)) < HALF &&
          Number.isFinite(offsets[i]) &&
          Math.abs(offsets[i]) <= limit,
      )
    })
  }
  if (rocks !== undefined) {
    check(rocks instanceof Map && rocks.size <= 10000)
    const heights = new Float32Array()
    if (t.version !== 1 || t.world === 'aether') keels.set(heights, heights)
    new Mine(heights).load(rocks)
  }
  if (paint !== undefined) {
    check(paint.removed.size <= 180000)
    new Landscape().load(paint)
    for (const f of paint.removed.values())
      check(within(f.y) && (f.mineral === undefined || f.mineral === 'basalt' || f.mineral === 'crystal'))
  }
}
function encode(v: Uint8Array) {
  let s = ''
  for (let i = 0; i < v.length; i += 16384) s += String.fromCharCode(...v.subarray(i, i + 16384))
  return btoa(s)
}
function binary(v: unknown, n: number) {
  check(typeof v === 'string' && v.length === 4 * Math.ceil(n / 3))
  const s = atob(v)
  check(s.length === n)
  return Uint8Array.from(s, (c) => c.charCodeAt(0))
}
function tileList(map: Map<number, Uint8Array>) {
  return Array.from(map, ([id, v]) => [id, encode(v)])
}
function tiles(list: [number, string][], size: number, ...alternates: number[]) {
  check(Array.isArray(list) && list.length <= 10000)
  const map = new Map<number, Uint8Array>()
  for (const pair of list) {
    check(Array.isArray(pair) && pair.length === 2 && Number.isInteger(pair[0]) && !map.has(pair[0]))
    const extended = alternates.find(
      (n) => typeof pair[1] === 'string' && pair[1].length === 4 * Math.ceil(n / 3),
    )
    map.set(pair[0], binary(pair[1], extended ?? size))
  }
  return map
}
// CRC-32 detects accidental changes to the portable payload. Schema checks
// still run on both file generations and every local restore.
const table = Uint32Array.from({ length: 256 }, (_, i) => {
  let n = i
  for (let j = 0; j < 8; j++) n = (n >>> 1) ^ (n & 1 ? 0xedb88320 : 0)
  return n
})
function crc(text: string) {
  let n = -1
  for (const byte of new TextEncoder().encode(text)) n = table[(n ^ byte) & 255] ^ (n >>> 8)
  return ((n ^ -1) >>> 0).toString(16).padStart(8, '0')
}
function portable(a: Archive, includePlaces = true) {
  const { parts, book, ground, rocks, paint } = a.changes
  const notes = book ? { ...book } : null
  if (notes && !includePlaces) {
    delete notes.places
    if (notes.pin?.place) notes.pin = null
  }
  return {
    name: a.name,
    terrain: a.terrain,
    parts: parts ?? [],
    book: notes,
    ground: ground ? { indices: Array.from(ground.indices), offsets: Array.from(ground.offsets) } : null,
    rocks: rocks ? tileList(rocks) : [],
    paint: paint
      ? {
          pages: tileList(paint.pages),
          removed: [...paint.removed],
          lumen: paint.lumen ? tileList(paint.lumen) : undefined,
        }
      : null,
  }
}
export function checksum(a: Archive) {
  return crc(JSON.stringify(portable(a)))
}
export function exportFile(a: Archive, includePlaces = false) {
  validate(a)
  const data = {
    format: 'Frontier Skies',
    // Older clients can still exchange worlds without per-sample styles.
    version: Array.from(a.changes.paint?.lumen?.values() ?? []).some((b) => b.length === styledBytes) ? 3 : 2,
    exported: new Date().toISOString(),
    ...portable(a, includePlaces),
  }
  const file = new Blob([JSON.stringify({ ...data, checksum: crc(JSON.stringify(data)) })], {
    type: 'application/json',
  })
  if (file.size > maxBytes) throw Error('World exceeds the 64 MiB portable file limit. Use a local backup.')
  return file
}
export async function importFile(file: Blob): Promise<Archive> {
  if (file.size > maxBytes) throw Error('World file exceeds 64 MiB.')
  let data
  try {
    data = JSON.parse(await file.text(), (k, v) => {
      check(k !== '__proto__' && k !== 'constructor' && k !== 'prototype')
      return v
    })
  } catch {
    throw Error('Unreadable world file. Choose a Frontier Skies export.')
  }
  check(data?.format === 'Frontier Skies')
  if (data.version === 2 || data.version === 3) {
    const { checksum, ...body } = data
    if (checksum !== crc(JSON.stringify(body)))
      throw Error('Integrity check failed. Choose another export or restore a local backup.')
  } else if (data.version !== 1) throw Error('Unsupported world file version.')
  const { name, terrain, parts, book, ground, paint, rocks } = data
  check(Array.isArray(parts) && book !== undefined && ground !== undefined && paint !== undefined)
  const changes: Changes = { parts }
  if (book !== null) changes.book = book
  if (ground !== null) {
    check(
      Array.isArray(ground.indices) &&
        Array.isArray(ground.offsets) &&
        ground.indices.length === ground.offsets.length &&
        ground.indices.length <= 2000000,
    )
    check(
      ground.indices.every((i: number) => Number.isInteger(i) && i >= 0 && i <= 0xffffffff) &&
        ground.offsets.every(Number.isFinite),
    )
    changes.ground = { indices: Uint32Array.from(ground.indices), offsets: Float32Array.from(ground.offsets) }
  }
  const blocks = tiles(rocks, 4096)
  if (blocks.size) changes.rocks = blocks
  if (paint !== null) {
    check(
      Array.isArray(paint.removed) && paint.removed.every((p: unknown) => Array.isArray(p) && p.length === 2),
    )
    changes.paint = { pages: tiles(paint.pages, pageBytes), removed: new Map(paint.removed) }
    if (paint.lumen !== undefined)
      changes.paint.lumen = tiles(
        paint.lumen,
        lumenBytes,
        extendedBytes,
        ...(data.version === 3 ? [styledBytes] : []),
      )
    check(changes.paint.removed.size === paint.removed.length)
  }
  const a = { name, terrain: validateTerrain(terrain), changes }
  validate(a)
  return a
}
