import { keels, seam } from '../world/island.ts'
import { HALF, SIZE, STEP, coarse, refinements, indexAt } from '../world/field.ts'
import { clamp, mix, smooth } from '../world/noise.ts'

export type Bounds = { x0: number; x1: number; z0: number; z1: number }
export const empty = (): Bounds => ({ x0: Infinity, z0: Infinity, x1: -Infinity, z1: -Infinity })
export function include(b: Bounds, x: number, z: number) {
  b.x0 = Math.min(b.x0, x)
  b.z0 = Math.min(b.z0, z)
  b.x1 = Math.max(b.x1, x)
  b.z1 = Math.max(b.z1, z)
}
export function overlaps(b: Bounds, x: number, z: number, pad: number) {
  return x + pad >= b.x0 && x - pad <= b.x1 && z + pad >= b.z0 && z - pad <= b.z1
}
const stride = 2 * HALF + 1
export const address = (x: number, z: number) => x + HALF + (z + HALF) * stride
export const point = (key: number) => [(key % stride) - HALF, Math.floor(key / stride) - HALF] as const
export const limit = 120
export type Snapshot = { indices: Uint32Array; offsets: Float32Array }
export type Change = {
  cut: number
  fill: number
  first: Map<number, number>
  last: Map<number, number>
  bounds: Bounds
}
export type Target = { x: number; y: number; z: number }
export const tools = [
  'Raise',
  'Lower',
  'Flatten',
  'Smooth',
  'Grade',
  'Terrace',
  'Restore',
  'Excavate',
  'Paint',
  'Clear',
] as const
export type Tool = (typeof tools)[number]
export type Brush = {
  tool: Tool
  radius: number
  hardness: number
  strength: number
  square: boolean
  level: number
  interval: number
}
export function extent(a: Target, b: Target, r: number): Bounds {
  return {
    x0: Math.floor(Math.min(a.x, b.x) - r),
    z0: Math.floor(Math.min(a.z, b.z) - r),
    x1: Math.ceil(Math.max(a.x, b.x) + r),
    z1: Math.ceil(Math.max(a.z, b.z) + r),
  }
}
// Sparse 1 m displacement lattice over the original 4 m triangles. At
// coarse nodes mirror the modified value for distant shading and the map.
export class Earth {
  readonly heights: Float32Array
  readonly original: Float32Array
  readonly offsets = new Map<number, number>()
  topology = 0
  private readonly cells = new Uint8Array(SIZE * SIZE)
  private current?: Change
  get quantities() {
    return this.current ?? this.undo.at(-1)
  }
  readonly undo: Change[] = []
  readonly redo: Change[] = []
  constructor(heights: Float32Array) {
    this.heights = heights
    this.original = heights.slice()
    refinements.set(heights, this)
  }
  refined(x: number, z: number) {
    if (!this.offsets.size || Math.max(Math.abs(x), Math.abs(z)) >= HALF) return false
    return this.cells[indexAt(Math.floor(x / STEP) * STEP, Math.floor(z / STEP) * STEP)] > 0
  }
  vertex(x: number, z: number) {
    return coarse(this.original, x, z) + (this.offsets.get(address(x, z)) ?? 0)
  }
  sample(x: number, z: number, gradient?: { slope2: number }) {
    if (!gradient && Number.isInteger(x) && Number.isInteger(z)) return this.vertex(x, z)
    const i = Math.floor(x),
      j = Math.floor(z),
      s = x - i,
      t = z - j
    const b = this.vertex(i + 1, j),
      c = this.vertex(i, j + 1)
    if (s + t <= 1) {
      const a = this.vertex(i, j)
      if (gradient) gradient.slope2 = (b - a) ** 2 + (c - a) ** 2
      return a * (1 - s - t) + b * s + c * t
    }
    const d = this.vertex(i + 1, j + 1)
    if (gradient) gradient.slope2 = (d - b) ** 2 + (d - c) ** 2
    return d * (s + t - 1) + c * (1 - s) + b * (1 - t)
  }
  private write(key: number, offset: number) {
    const [x, z] = point(key)
    const keel = keels.get(this.heights)
    if (keel) {
      const base = coarse(this.original, x, z),
        lower = coarse(keel, x, z)
      if (base < seam + 10 || base <= lower + 0.5) return
      offset = Math.max(offset, lower + 0.5 - base)
    }
    const present = this.offsets.has(key)
    if (offset) this.offsets.set(key, offset)
    else this.offsets.delete(key)
    // Boundary samples belong to both cells, corners to all four.
    if (present !== !!offset) {
      for (let i = Math.floor((x - 1) / STEP); i <= Math.floor(x / STEP); i++)
        for (let j = Math.floor((z - 1) / STEP); j <= Math.floor(z / STEP); j++) {
          const k = indexAt(i * STEP, j * STEP)
          const was = this.cells[k]
          this.cells[k] += offset ? 1 : -1
          if (!was || !this.cells[k]) this.topology++
        }
    }
    if (x % STEP === 0 && z % STEP === 0) {
      const k = indexAt(x, z)
      this.heights[k] = this.original[k] + offset
    }
  }
  snapshot(): Snapshot {
    return {
      indices: Uint32Array.from(this.offsets.keys()),
      offsets: Float32Array.from(this.offsets.values()),
    }
  }
  load(data: Snapshot) {
    if (
      !(data?.indices instanceof Uint32Array) ||
      !(data?.offsets instanceof Float32Array) ||
      data.indices.length !== data.offsets.length
    )
      throw Error('Invalid terrain record')
    for (let i = 0; i < data.indices.length; i++) {
      const k = data.indices[i],
        d = data.offsets[i],
        [x, z] = point(k)
      if (Math.max(Math.abs(x), Math.abs(z)) >= HALF || !Number.isFinite(d) || Math.abs(d) > limit)
        throw Error('Invalid terrain sample')
    }
    data.indices.forEach((k, i) => this.write(k, data.offsets[i]))
  }
  // All values in a dab read the same input surface (not scan-order dependent).
  dab(brush: Brush, a: Target, b = a, amount = 1) {
    const { tool, radius: r, strength, hardness, level, interval } = brush
    const grade = tool === 'Grade'
    const dx = b.x - a.x,
      dz = b.z - a.z
    const bounds = extent(a, b, r)
    const patch = new Map<number, number>()
    const changed = empty()
    for (let z = Math.max(bounds.z0, -HALF + 1); z <= Math.min(bounds.z1, HALF - 1); z++)
      for (let x = Math.max(bounds.x0, -HALF + 1); x <= Math.min(bounds.x1, HALF - 1); x++) {
        const t = grade ? clamp(((x - a.x) * dx + (z - a.z) * dz) / Math.max(0.001, dx * dx + dz * dz)) : 0
        const u = Math.abs(x - a.x - t * dx),
          v = Math.abs(z - a.z - t * dz)
        const d = (brush.square && !grade ? Math.max(u, v) : Math.hypot(u, v)) / r
        if (d >= 1) continue
        const key = address(x, z),
          old = this.offsets.get(key) ?? 0
        const base = coarse(this.original, x, z),
          h = base + old
        const keel = keels.get(this.heights)
        const bottom = keel ? coarse(keel, x, z) + 0.5 : -Infinity
        if (keel && (base < seam + 10 || base <= bottom)) continue
        const weight = 1 - smooth(hardness, 1, d)
        let target = h
        switch (tool) {
          case 'Raise':
          case 'Lower':
            target = h + (tool === 'Raise' ? 1 : -1) * 1.45 * strength * amount
            break
          case 'Flatten':
            target = level
            break
          case 'Grade':
            target = mix(a.y, b.y, t)
            break
          case 'Restore':
            target = base
            break
          case 'Terrace':
            target = level + Math.round((h - level) / interval) * interval
            break
          case 'Smooth': {
            let sum = 0
            for (let i = -2; i <= 2; i++) for (let j = -2; j <= 2; j++) sum += this.vertex(x + i, z + j)
            target = sum / 25
          }
        }
        const blend = tool === 'Raise' || tool === 'Lower' ? weight : weight * clamp(strength * amount)
        const out = Math.fround(
          clamp(
            mix(h, target, blend) - base,
            Math.max(-limit, -70 - base, bottom - base),
            Math.min(limit, 1180 - base),
          ),
        )
        const next = Math.abs(out) < 0.0005 ? 0 : out
        if (Math.abs(next - old) < 0.00001) continue
        patch.set(key, next)
        include(changed, x, z)
      }
    if (!patch.size) return
    const history = (this.current ??= { cut: 0, fill: 0, first: new Map(), last: new Map(), bounds: empty() })
    include(history.bounds, changed.x0, changed.z0)
    include(history.bounds, changed.x1, changed.z1)
    for (const [key, value] of patch) {
      if (!history.first.has(key)) history.first.set(key, this.offsets.get(key) ?? 0)
      // Each interior sample owns one square metre. Report work relative
      // to the stroke's opening surface, even when a drag crosses itself.
      const first = history.first.get(key)!
      const prior = (history.last.get(key) ?? first) - first
      history.cut += Math.max(0, first - value) - Math.max(0, -prior)
      history.fill += Math.max(0, value - first) - Math.max(0, prior)
      history.last.set(key, value)
      this.write(key, value)
    }
    return changed
  }
  finish(cancel = false) {
    const change = this.current
    this.current = undefined
    if (!change) return
    if (cancel) change.first.forEach((d, k) => this.write(k, d))
    else {
      this.undo.push(change)
      if (this.undo.length > 64) this.undo.shift()
      this.redo.length = 0
    }
    return change.bounds
  }
  reverse(redo: boolean) {
    const change = (redo ? this.redo : this.undo).pop()
    if (!change) return
    ;(redo ? change.last : change.first).forEach((d, k) => this.write(k, d))
    ;(redo ? this.undo : this.redo).push(change)
    return change.bounds
  }
}
