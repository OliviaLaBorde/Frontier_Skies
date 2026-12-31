import { abyss, bottomAt, keels } from '../world/island.ts'
import { ground, HALF } from '../world/field.ts'
import { empty, include, type Bounds, type Target } from './field.ts'

// Positive air. 8 m blocks own 16³ half-metre lattice points, including
// the low faces. Adjacent blocks read these same points across every seam.
export const width = 8,
  cells = 16,
  stride = 1024
export const column = (x: number, z: number) => Math.floor(x / width) + stride * Math.floor(z / width)
export const origin = (id: number) => {
  const v = Math.round(id / stride)
  return { x: (id - v * stride) * width, z: v * width }
}
const idOf = (i: number, j: number, k: number) => (i >> 4) + (k >> 4) * stride + (j >> 4) * stride * stride
const offset = (i: number, j: number, k: number) => (i & 15) + ((k & 15) << 4) + ((j & 15) << 8)
type Blocks = Map<number, Uint8Array>
export type Revision = { before: Blocks; after: Blocks; bounds: Bounds }
export type FillMask = (x: number, y: number, z: number) => boolean

// History must remain atomic. Check only samples which restore material,
// in the same world coordinates and direction as a live brush.
export function wouldBury(edit: Revision, redo: boolean, protectedAt: FillMask) {
  for (const [id, before] of edit.before) {
    const after = edit.after.get(id)!
    const layer = Math.round(id / (stride * stride))
    const { x, z } = origin(id - layer * stride * stride)
    for (let n = 0; n < before.length; n++) {
      if (redo ? after[n] >= before[n] : before[n] >= after[n]) continue
      if (
        protectedAt(
          x + (n % cells) / 2,
          layer * width + Math.floor(n / (cells * cells)) / 2,
          z + (Math.floor(n / cells) % cells) / 2,
        )
      )
        return true
    }
  }
  return false
}
export type Section = {
  x: number
  z: number
  bottom: number
  heights: Float32Array
  values: Uint8Array
  layers: number
  surface: boolean
  keel?: Float32Array
  underside?: boolean
}
export type Interval = { floor: number; ceiling: number; solid: boolean }
const missing = new Uint8Array(4096)
export class Mine {
  readonly installed = new Map<
    number,
    { positions: Float32Array; indices: Uint32Array; surface: boolean; underside?: boolean }
  >()
  readonly skipsKeel = (x: number, z: number) => this.installed.get(column(x, z))?.underside ?? false
  readonly skips = (x: number, z: number) => this.installed.get(column(x, z))?.surface ?? false
  readonly blocks: Blocks = new Map()
  readonly columns = new Map<number, { min: number; max: number }>()
  readonly undo: Revision[] = []
  readonly redo: Revision[] = []
  private current?: Revision
  readonly h: Float32Array
  readonly keel?: Float32Array
  constructor(h: Float32Array) {
    this.keel = keels.get(h)
    this.h = h
  }
  snapshot() {
    return new Map(this.blocks)
  }
  load(data: unknown) {
    if (!(data instanceof Map)) throw Error('Invalid excavation')
    for (const [id, b] of data) {
      const y = Math.round(id / (stride * stride))
      const { x, z } = origin(id - y * stride * stride)
      if (
        !Number.isSafeInteger(id) ||
        !(b instanceof Uint8Array) ||
        b.length !== 4096 ||
        Math.min(x, z) < -HALF ||
        Math.max(x, z) >= HALF ||
        y < (this.keel ? -108 : 0) ||
        y > 148
      )
        throw Error('Invalid rock block')
    }
    for (const [id, b] of data) this.blocks.set(id, b)
    this.index()
  }
  private index() {
    this.columns.clear()
    for (const id of this.blocks.keys()) {
      const y = Math.round(id / (stride * stride)),
        base = id - y * stride * stride
      for (const key of [base, base - 1, base - stride, base - stride - 1]) {
        const prior = this.columns.get(key)
        const min = y * width - 1,
          max = min + width + 2
        if (prior) {
          prior.min = Math.min(prior.min, min)
          prior.max = Math.max(prior.max, max)
        } else this.columns.set(key, { min, max })
      }
    }
  }
  // The light and precipitation grids align to these half-metre lattice nodes.
  read(i: number, j: number, k: number) {
    return this.blocks.get(idOf(i, j, k))?.[offset(i, j, k)] ?? 0
  }
  // Highest sky-facing crossing along a lattice column. Skip solid overburden
  // in constant time. Only open cuts need a downward walk through the samples.
  skyHeight(i: number, k: number, surface = ground(this.h, i * 0.5, k * 0.5)) {
    const region = this.columns.get(column(i * 0.5, k * 0.5))
    if (this.keel) {
      const base = bottomAt(this.keel, i * 0.5, k * 0.5)
      if (base >= surface) return abyss
      if (region && base >= region.min && surface <= region.max)
        return this.levels(i * 0.5, k * 0.5)[0] ?? abyss
    }
    if (!region || surface > region.max || surface < region.min) return surface
    const top = Math.ceil(surface * 2)
    let previous = top * 0.5 - surface
    for (let j = top; j >= region.min * 2; j--) {
      const b = this.read(i, j, k)
      const d = b ? Math.max(j * 0.5 - surface, (b - 127.5) / 127.5) : j * 0.5 - surface
      if (d < 0) return j * 0.5 - (0.5 * d) / (previous - d)
      previous = d
    }
    return surface
  }
  // Quantized narrow band. Backfill only restores rock inside the host terrain.
  stamp(p: Target, r: number, fill: boolean, bed = -Infinity, protectedAt?: FillMask) {
    const span = r + 1
    return this.modify(
      p,
      { x: span, y: span, z: span },
      (i, j, k, old) => {
        const d2 = (i * 0.5 - p.x) ** 2 + (j * 0.5 - p.y) ** 2 + (k * 0.5 - p.z) ** 2
        if (d2 >= span * span) return old
        const d = Math.sqrt(d2)
        return fill
          ? Math.min(old, Math.max(0, Math.floor(127.5 + (d - r) * 127.5)))
          : Math.max(old, Math.min(255, Math.round(127.5 + Math.min(r - d, j * 0.5 - bed) * 127.5)))
      },
      undefined,
      protectedAt,
    )
  }
  // All samples of a pass read the same input, including neighbours in
  // other bricks. Publish the touched copies together, then validate contact.
  modify(
    p: Target,
    span: Target,
    write: (i: number, j: number, k: number, old: number) => number,
    allowed?: () => boolean,
    protectedAt?: FillMask,
  ) {
    const edited = empty(),
      nextBlocks: Blocks = new Map(),
      prior: Blocks = new Map()
    let count = 0,
      samples = 0
    for (let k = Math.ceil((p.z - span.z) * 2); k <= (p.z + span.z) * 2; k++)
      for (let i = Math.ceil((p.x - span.x) * 2); i <= (p.x + span.x) * 2; i++) {
        const surface = ground(this.h, i * 0.5, k * 0.5)
        const stop = Math.min((p.y + span.y) * 2, surface * 2 + 2)
        const base = this.keel ? bottomAt(this.keel, i * 0.5, k * 0.5) : -Infinity
        if (base >= surface) continue
        for (
          let j = Math.max(this.keel ? Math.floor(base * 2) - 2 : 1, Math.ceil((p.y - span.y) * 2));
          j <= stop;
          j++
        ) {
          const id = idOf(i, j, k),
            a = offset(i, j, k),
            block = this.blocks.get(id) ?? missing
          const old = block[a],
            next = write(i, j, k, old)
          if (next === old) continue
          if (next < old && protectedAt?.(i * 0.5, j * 0.5, k * 0.5)) continue
          let out = nextBlocks.get(id)
          if (!out) {
            prior.set(id, block)
            out = block.slice()
            nextBlocks.set(id, out)
          }
          out[a] = next
          samples++
          if (j * 0.5 > base && j * 0.5 < surface && old >= 128 !== next >= 128) count++
          include(edited, i * 0.5, k * 0.5)
        }
      }
    if (!samples) return
    for (const [id, b] of nextBlocks) this.blocks.set(id, b)
    this.index()
    if (allowed && !allowed()) {
      for (const [id, old] of prior) {
        if (old === missing) this.blocks.delete(id)
        else this.blocks.set(id, old)
      }
      this.index()
      return
    }
    const stroke = (this.current ??= { before: new Map(), after: new Map(), bounds: empty() })
    for (const [id, old] of prior) if (!stroke.before.has(id)) stroke.before.set(id, old)
    include(stroke.bounds, edited.x0, edited.z0)
    include(stroke.bounds, edited.x1, edited.z1)
    return { bounds: edited, count, samples }
  }
  private apply(data: Blocks) {
    for (const [id, values] of data) {
      if (values.some((v) => v !== 0)) this.blocks.set(id, values.slice())
      else this.blocks.delete(id)
    }
    this.index()
  }
  finish(cancel = false, canCancel = () => true) {
    const stroke = this.current
    this.current = undefined
    if (!stroke) return
    if (cancel) {
      const live = new Map<number, Uint8Array>()
      for (const key of stroke.before.keys()) live.set(key, this.blocks.get(key)!)
      this.apply(stroke.before)
      if (canCancel()) return stroke.bounds
      this.apply(live)
    }
    // Discard residual distance bands when the final air cell is backfilled.
    // Neighbouring active bricks still need the band to interpolate a shared edge.
    const active = new Set<number>()
    for (const [id, values] of this.blocks) if (values.some((v) => v >= 128)) active.add(id)
    for (const [id, values] of this.blocks) {
      if (active.has(id)) continue
      let neighbour = false
      for (let i = -1; i <= 1; i++)
        for (let j = -1; j <= 1; j++)
          for (let k = -1; k <= 1; k++)
            if (active.has(id + i + k * stride + j * stride * stride)) neighbour = true
      if (!neighbour) {
        if (!stroke.before.has(id)) stroke.before.set(id, values.slice())
        values.fill(0)
        const { x, z } = origin(id - Math.round(id / (stride * stride)) * stride * stride)
        include(stroke.bounds, x, z)
        include(stroke.bounds, x + 8, z + 8)
      }
    }
    for (const id of stroke.before.keys()) {
      const values = this.blocks.get(id)!
      stroke.after.set(id, values.slice())
      if (!values.some((v) => v !== 0)) this.blocks.delete(id)
    }
    this.index()
    this.undo.push(stroke)
    if (this.undo.length > 64) this.undo.shift()
    this.redo.length = 0
    return stroke.bounds
  }
  reverse(redo: boolean, allowed: () => boolean) {
    const src = redo ? this.redo : this.undo
    const stroke = src.at(-1)
    if (!stroke) return
    this.apply(redo ? stroke.after : stroke.before)
    if (!allowed()) {
      this.apply(redo ? stroke.before : stroke.after)
      return
    }
    src.pop()
    ;(redo ? this.undo : this.redo).push(stroke)
    return stroke.bounds
  }
  // A block is shared with neighbouring columns only when it actually
  // contributes to that column. Don't open empty surface patches.
  section(id: number): Section | undefined {
    const range = this.columns.get(id)
    if (!range) return
    const { x, z } = origin(id)
    const heights = new Float32Array(289)
    const keel = this.keel ? new Float32Array(289) : undefined
    let low = Infinity,
      high = -Infinity
    let minY = Infinity,
      maxY = -Infinity
    for (let k = 0; k <= 16; k++)
      for (let i = 0; i <= 16; i++) {
        const y = ground(this.h, x + i * 0.5, z + k * 0.5)
        heights[i + k * 17] = y
        if (keel && this.keel) {
          const base = bottomAt(this.keel, x + i * 0.5, z + k * 0.5)
          keel[i + k * 17] = base
          low = Math.min(low, base)
          high = Math.max(high, base)
        }
        minY = Math.min(minY, y)
        maxY = Math.max(maxY, y)
      }
    // Keep the native roof intact over deep tunnels. Bound the density
    // lattice to the actual changed layers, even under a high mountain.
    let first = Infinity,
      last = -Infinity
    const band = new Uint8Array(((range.max - range.min) * 2 + 1) * 289)
    let air = false
    for (let j = range.min * 2; j <= range.max * 2; j++) {
      for (let k = 0; k <= 16; k++)
        for (let i = 0; i <= 16; i++) {
          const value = this.read(x * 2 + i, j, z * 2 + k)
          if (!value) continue
          first = Math.min(first, j)
          last = Math.max(last, j)
          air ||= value >= 128
          band[(j - range.min * 2) * 289 + i + k * 17] = value
        }
    }
    if (first === Infinity) return
    const surface = (last + 1) * 0.5 >= minY
    const underside = !!keel && (first - 1) * 0.5 <= high
    if (!surface && !underside && !air) return
    let bottom = surface ? Math.min((first - 1) * 0.5, Math.floor(minY - 1)) : (first - 1) * 0.5
    let top = surface ? Math.max((last + 1) * 0.5, Math.ceil(maxY + 1)) : (last + 1) * 0.5
    if (underside) {
      bottom = Math.min(bottom, Math.floor(low - 1))
      top = Math.max(top, Math.ceil(high + 1))
    }
    const layers = (top - bottom) * 2 + 1
    const values = new Uint8Array(layers * 289)
    values.set(
      band.subarray((first - 2 * range.min) * 289, (last + 1 - 2 * range.min) * 289),
      (first - 2 * bottom) * 289,
    )
    return { x, z, bottom, heights, layers, values, surface, keel, underside }
  }
  // Evaluate the very same tetrahedra as the worker. For a vertical line,
  // the only slope changes are at the two horizontal fractions and layer ends.
  private line(x: number, z: number) {
    const i = Math.floor(x * 2),
      k = Math.floor(z * 2),
      u = x * 2 - i,
      v = 1 - (z * 2 - k)
    const high = Math.max(u, v),
      low = Math.min(u, v)
    const a = ground(this.h, i * 0.5, (k + 1) * 0.5),
      c = ground(this.h, (i + 1) * 0.5, k * 0.5)
    const ix = u >= v ? i + 1 : i,
      kz = u >= v ? k + 1 : k
    const b = ground(this.h, ix * 0.5, kz * 0.5)
    const density = (x: number, j: number, z: number, h: number) => {
      const val = this.read(x, j, z)
      const host = this.keel
        ? Math.max(j * 0.5 - h, bottomAt(this.keel, x * 0.5, z * 0.5) - j * 0.5)
        : j * 0.5 - h
      return val ? Math.max(host, (val - 127.5) / 127.5) : host
    }
    function value(y: number) {
      const j = Math.floor(y * 2),
        s = y * 2 - j
      const A = density(i, j, k + 1, a),
        D = density(i + 1, j + 1, k, c)
      if (s <= low)
        return (
          A * (1 - high) + density(ix, j, kz, b) * (high - low) + density(i + 1, j, k, c) * (low - s) + D * s
        )
      const C = density(ix, j + 1, kz, b)
      if (s >= high)
        return A * (1 - s) + density(i, j + 1, k + 1, a) * (s - high) + C * (high - low) + D * low
      return A * (1 - high) + density(ix, j, kz, b) * (high - s) + C * (s - low) + D * low
    }
    return { value, high, low }
  }
  value(x: number, y: number, z: number) {
    const range = this.columns.get(column(x, z))
    if (!range || y < range.min || y > range.max) {
      const height = ground(this.h, x, z)
      if (!this.keel) return y - height
      const base = bottomAt(this.keel, x, z)
      return base >= height ? Infinity : Math.max(y - height, base - y)
    }
    return this.line(x, z).value(y)
  }
  levels(x: number, z: number) {
    const surface = ground(this.h, x, z)
    const range = this.columns.get(column(x, z))
    const base = this.keel ? bottomAt(this.keel, x, z) : -Infinity
    if (base >= surface) return []
    if (!range || range.min > surface || range.max < base) return this.keel ? [surface, base] : [surface]
    const { value, high, low } = this.line(x, z)
    const levels: number[] = []
    if (surface > range.max) levels.push(surface)
    let last = Math.min(range.max, Math.ceil(surface) + 1),
      prev = value(last)
    const test = (y: number) => {
      if (last === y) return
      const d = value(y)
      if (d < 0 !== prev < 0) levels.push(last + ((y - last) * prev) / (prev - d))
      last = y
      prev = d
    }
    for (let j = last * 2 - 1; j >= range.min * 2; j--) {
      test((j + high) * 0.5)
      test((j + low) * 0.5)
      test(j * 0.5)
    }
    if (this.keel && base < range.min) levels.push(base)
    return levels
  }
  span(x: number, y: number, z: number): Interval {
    const range = this.columns.get(column(x, z))
    const floor = ground(this.h, x, z)
    if (this.keel) {
      const base = bottomAt(this.keel, x, z)
      if (base >= floor) return { floor: abyss, ceiling: Infinity, solid: false }
      if (!range || (range.min > base && y <= base)) {
        if (y <= base) return { floor: abyss, ceiling: base, solid: false }
        return { floor, ceiling: Infinity, solid: y < floor }
      }
    }
    if (!range || (range.max < floor && y >= floor)) return { floor, ceiling: Infinity, solid: y < floor }
    const levels = this.levels(x, z)
    let ceiling = Infinity
    for (let n = 0; n < levels.length; n += 2) {
      const floor = levels[n]
      if (y >= floor) return { floor, ceiling, solid: false }
      if (n + 1 >= levels.length || y > levels[n + 1]) return { floor, ceiling, solid: true }
      ceiling = levels[n + 1]
    }
    if (this.keel) return { floor: abyss, ceiling, solid: false }
    return { floor: ground(this.h, x, z), ceiling: Infinity, solid: true }
  }
  top(x: number, z: number) {
    const surface = ground(this.h, x, z),
      range = this.columns.get(column(x, z))
    if (this.keel && bottomAt(this.keel, x, z) >= surface) return abyss
    return !range || surface > range.max ? surface : (this.levels(x, z)[0] ?? (this.keel ? abyss : surface))
  }
  ray(p: Target, yaw: number, pitch: number, depth: number) {
    const dx = Math.sin(yaw) * Math.cos(pitch),
      dy = -Math.sin(pitch),
      dz = Math.cos(yaw) * Math.cos(pitch)
    const at = (t: number) => ({ x: p.x + dx * t, y: p.y + dy * t, z: p.z + dz * t })
    const solid = (t: number) => {
      const a = at(t)
      return this.value(a.x, a.y, a.z) < 0
    }
    if (solid(0)) return
    for (let t = 0.2; t < 96; t += 0.2)
      if (solid(t)) {
        let lo = t - 0.2,
          hi = t
        for (let i = 0; i < 10; i++) {
          const mid = (lo + hi) / 2
          if (solid(mid)) hi = mid
          else lo = mid
        }
        return { point: at(hi + depth), hit: at(hi), distance: hi }
      }
  }
}
export const mines = new WeakMap<Float32Array, Mine>()
export function topSurface(h: Float32Array, x: number, z: number) {
  const mine = mines.get(h)
  return mine?.columns.size || mine?.keel ? mine.top(x, z) : ground(h, x, z)
}
