import { pigmentByte, faintMix } from './pigment.ts'
import { extendedBytes, styledBytes, lumenBytes, lumenLimit, stroke3D, type Bricks } from './lumen.ts'
import { HALF } from '../world/field.ts'
import { clamp, smooth } from '../world/noise.ts'
import { empty, include, type Target } from './field.ts'

export const finishes = ['Meadow', 'Earth', 'Sand', 'Gravel', 'Granite'] as const
export const alienFinishes = ['Jade turf', 'Red ash', 'Pearl sand', 'Amethyst', 'Basalt'] as const
export const filters = ['All', 'Trees', 'Rocks', 'Shrubs', 'Grass'] as const
export type Kind = 'Trees' | 'Rocks' | 'Shrubs'
export type Feature = Target & {
  hanging?: boolean
  mineral?: 'crystal' | 'basalt'
  kind: Kind
  radius: number
  height: number
  angle: number
}
export const pageSize = 32,
  channels = 6,
  pageBytes = pageSize * pageSize * channels
const world = HALF * 2 * 2
export const pageId = (i: number, j: number) => (i >> 5) + (j >> 5) * 256
const offset = (i: number, j: number) => ((i & 31) + (j & 31) * 32) * channels
// Stable across streaming, grass quality changes, terrain height changes and LOD.
export const featureId = (kind: Kind, x: number, z: number, hanging = false) =>
  (hanging ? 3 : kind === 'Trees' ? 0 : kind === 'Rocks' ? 1 : 2) * 2 ** 40 +
  Math.floor((x + HALF) * 256) +
  Math.floor((z + HALF) * 256) * 2 ** 20
export type Snapshot = { lumen?: Bricks; pages: Map<number, Uint8Array>; removed: Map<number, Feature> }
const blank = new Uint8Array(pageBytes)
function revision() {
  return {
    bounds: empty(),
    luminousBefore: new Map<number, Uint8Array>(),
    luminousAfter: new Map<number, Uint8Array>(),
    before: new Map<number, Uint8Array>(),
    after: new Map<number, Uint8Array>(),
    removed: new Map<number, Feature>(),
    restored: new Map<number, Feature>(),
    trees: false,
  }
}
export type Revision = ReturnType<typeof revision>
export type Stroke = {
  radius: number
  hardness: number
  strength: number
  square: boolean
  mix?: number[]
  style?: number[]
}
export class Landscape {
  readonly lumen: Bricks = new Map()
  readonly pages = new Map<number, Uint8Array>()
  readonly removed = new Map<number, Feature>()
  readonly undo: Revision[] = []
  readonly redo: Revision[] = []
  // Local index prevents edits in one clearing from forcing reprojection
  // of every streaming cell in the region.
  readonly cleared = new Map<number, number>()
  private mark(id: number, value?: Feature) {
    const f = value ?? this.removed.get(id)
    if (!f || !!value === this.removed.has(id)) return
    const cell = Math.floor((f.x + HALF) / 16) + Math.floor((f.z + HALF) / 16) * 256
    const n = (this.cleared.get(cell) ?? 0) + (value ? 1 : -1)
    if (n) this.cleared.set(cell, n)
    else this.cleared.delete(cell)
    if (value) this.removed.set(id, value)
    else this.removed.delete(id)
  }
  private edit?: Revision
  get current() {
    return this.edit
  }
  snapshot(): Snapshot {
    return { pages: this.pages, removed: this.removed, ...(this.lumen.size ? { lumen: this.lumen } : {}) }
  }
  load(data: Snapshot) {
    if (!(data?.pages instanceof Map) || !(data.removed instanceof Map)) throw Error('Invalid landscape')
    for (const [id, bytes] of data.pages)
      if (
        !Number.isInteger(id) ||
        id < 0 ||
        id >= 65536 ||
        !(bytes instanceof Uint8Array) ||
        bytes.length !== pageBytes
      )
        throw Error('Invalid material tile')
    for (const [id, f] of data.removed)
      if (
        !f ||
        !['Trees', 'Rocks', 'Shrubs'].includes(f.kind) ||
        (f.hanging !== undefined && (f.hanging !== true || f.kind !== 'Shrubs')) ||
        ![f.x, f.y, f.z, f.height, f.radius, f.angle].every(Number.isFinite) ||
        Math.max(Math.abs(f.x), Math.abs(f.z)) >= HALF ||
        f.height <= 0 ||
        f.height > 50 ||
        f.radius <= 0 ||
        f.radius > 12 ||
        id !== featureId(f.kind, f.x, f.z, f.hanging)
      )
        throw Error('Invalid clearing')
    if (data.lumen !== undefined) {
      if (!(data.lumen instanceof Map) || data.lumen.size > lumenLimit) throw Error('Invalid luminous paint')
      for (const [id, bytes] of data.lumen)
        if (
          !Number.isInteger(id) ||
          id < 0 ||
          id >= 2048 ** 3 ||
          !(bytes instanceof Uint8Array) ||
          (bytes.length !== lumenBytes && bytes.length !== extendedBytes && bytes.length !== styledBytes) ||
          (bytes.length === styledBytes && bytes.subarray(extendedBytes).some((v) => v > 200))
        )
          throw Error('Invalid luminous brick')
      for (const [id, bytes] of data.lumen) this.lumen.set(id, bytes)
    }
    for (const [id, b] of data.pages) this.pages.set(id, b)
    for (const [id, f] of data.removed) this.mark(id, f)
  }
  sample(i: number, j: number, c: number) {
    if (i < 0 || j < 0 || i >= world || j >= world) return 0
    return this.pages.get(pageId(i, j))?.[offset(i, j) + c] ?? 0
  }
  // Interpolate cover at the root so narrow painted trails have soft edges.
  cover(x: number, z: number) {
    const u = (x + HALF) * 2,
      v = (z + HALF) * 2,
      i = Math.floor(u),
      j = Math.floor(v)
    const bare = (a: number, b: number) => {
      if (a >= world || b >= world) return 0
      const p = this.pages.get(pageId(a, b))
      if (!p) return 0
      const k = offset(a, b)
      return Math.max(p[k + 5], p[k + 1] + p[k + 2] + p[k + 3] + p[k + 4])
    }
    return (
      ((bare(i, j) * (1 - u + i) + bare(i + 1, j) * (u - i)) * (1 - v + j) +
        (bare(i, j + 1) * (1 - u + i) + bare(i + 1, j + 1) * (u - i)) * (v - j)) /
      255
    )
  }
  // A capsule for dragged lines. Blend toward a swatch or normalized mix,
  // or toward the unpainted biome. Channel 5 is independent grass clearing.
  paint(a: Target, b: Target, brush: Stroke, channel: number, erase: boolean) {
    const { radius: r, square, strength, hardness } = brush
    const dx = b.x - a.x,
      dz = b.z - a.z,
      len = dx * dx + dz * dz
    const x0 = Math.max(-4096, Math.ceil((Math.min(a.x, b.x) - r) * 2))
    const x1 = Math.min(4095, Math.floor((Math.max(a.x, b.x) + r) * 2))
    const z0 = Math.max(-4096, Math.ceil((Math.min(a.z, b.z) - r) * 2))
    const z1 = Math.min(4095, Math.floor((Math.max(a.z, b.z) + r) * 2))
    const result = empty()
    for (let z = z0; z <= z1; z++)
      for (let x = x0; x <= x1; x++) {
        const u = x * 0.5 - a.x,
          v = z * 0.5 - a.z,
          t = len ? clamp((u * dx + v * dz) / len) : 0
        const h = Math.abs(u - t * dx),
          k = Math.abs(v - t * dz)
        const d = (square ? Math.max(h, k) : Math.hypot(h, k)) / r
        if (d >= 1) continue
        const alpha = strength * smooth(1, Math.min(0.999, hardness), d)
        const i = x + 4096,
          j = z + 4096,
          id = pageId(i, j),
          n = offset(i, j)
        let bytes = this.pages.get(id) ?? blank
        const dose =
          channel !== 5 && !erase && brush.mix?.length && alpha * 255 < 8
            ? faintMix(brush.mix, alpha, x, z)
            : undefined
        for (let c = channel === 5 ? 5 : 0; c < (channel === 5 ? 6 : 5); c++) {
          const old = bytes[n + c]
          const next = dose
            ? Math.min(255, Math.round(old * (1 - alpha)) + dose[c])
            : pigmentByte(old, alpha, c === channel, erase, channel === 5 ? undefined : brush.mix?.[c])
          if (next === old) continue
          const edit = (this.edit ??= revision())
          if (!edit.before.has(id)) edit.before.set(id, bytes.slice())
          if (bytes === blank) this.pages.set(id, (bytes = new Uint8Array(pageBytes)))
          bytes[n + c] = next
          include(result, x * 0.5, z * 0.5)
        }
      }
    if (!Number.isFinite(result.x0)) return
    include(this.edit!.bounds, result.x0, result.z0)
    include(this.edit!.bounds, result.x1, result.z1)
    return result
  }
  illuminate(a: Target, b: Target, normal: Target, brush: Stroke, pattern: number, erase: boolean) {
    const changes = stroke3D(this.lumen, a, b, normal, brush, pattern, erase)
    if (!changes.size) return changes
    let total = this.lumen.size
    for (const id of changes.keys()) if (!this.lumen.has(id)) total++
    if (total > lumenLimit) return
    const edit = (this.edit ??= revision())
    for (const [id, bytes] of changes) {
      // Copy-on-write. Empty arrays in history represent absent bricks.
      if (!edit.luminousBefore.has(id)) edit.luminousBefore.set(id, this.lumen.get(id) ?? new Uint8Array())
      if (bytes.some(Boolean)) this.lumen.set(id, bytes)
      else this.lumen.delete(id)
      edit.luminousAfter.set(id, this.lumen.get(id) ?? new Uint8Array())
    }
    return changes
  }
  change(f: Feature, restore: boolean) {
    const id = featureId(f.kind, f.x, f.z, f.hanging)
    if (this.removed.has(id) !== restore) return false
    const edit = (this.edit ??= revision())
    if (restore) {
      edit.restored.set(id, f)
      this.mark(id)
    } else {
      edit.removed.set(id, f)
      this.mark(id, f)
    }
    include(edit.bounds, f.x, f.z)
    edit.trees ||= f.kind === 'Trees'
    return true
  }
  private apply(edit: Revision, forward: boolean) {
    for (const [id, bytes] of forward ? edit.luminousAfter : edit.luminousBefore) {
      if (bytes.length) this.lumen.set(id, bytes)
      else this.lumen.delete(id)
    }
    for (const [id, bytes] of forward ? edit.after : edit.before) {
      if (bytes.some((v) => v !== 0)) this.pages.set(id, bytes.slice())
      else this.pages.delete(id)
    }
    for (const id of (forward ? edit.restored : edit.removed).keys()) this.mark(id)
    for (const [id, f] of forward ? edit.removed : edit.restored) this.mark(id, f)
  }
  finish(cancel = false) {
    const edit = this.edit
    if (!edit) return
    this.edit = undefined
    if (cancel) {
      this.apply(edit, false)
      return edit
    }
    for (const id of edit.before.keys()) {
      const bytes = this.pages.get(id)!
      edit.after.set(id, bytes.slice())
      if (!bytes.some((v) => v !== 0)) this.pages.delete(id)
    }
    this.undo.push(edit)
    if (this.undo.length > 64) this.undo.shift()
    this.redo.length = 0
    return edit
  }
  reverse(redo: boolean, allowed: (f: Feature) => boolean) {
    const source = redo ? this.redo : this.undo
    const edit = source.at(-1)
    if (!edit) return
    for (const f of (redo ? edit.restored : edit.removed).values()) if (!allowed(f)) return
    this.apply(edit, redo)
    source.pop()
    ;(redo ? this.undo : this.redo).push(edit)
    return edit
  }
}
