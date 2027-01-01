import { blockPoint, coordinates } from './bounds.ts'
import { marking } from './infrastructure/kit.ts'
import { mines, topSurface, type Mine } from '../terraform/mine.ts'
import {
  blocks,
  degrees,
  covers,
  distanceTo,
  incline,
  slab,
  pitched,
  local,
  type XYZ,
  type Part,
  type Block,
} from './parts.ts'
import { clamp } from '../world/noise.ts'

export type Entry = { part: Part; boxes: Block[] }
const key = (x: number, z: number) => x + z * 1024
export class Structures {
  readonly digSites: import('../terraform/digSite.ts').DigSite[] = []
  // Immutable world features are indexed separately from player edits.
  readonly features = new Map<
    string,
    { x: number; z: number; boxes: Block[]; sample?: XYZ; ancient?: boolean; trace?: boolean | 'buried' }
  >();
  *scenery(x: number, z: number, r: number) {
    for (const entry of this.features.values())
      if (Math.abs(x - entry.x) < r + 48 && Math.abs(z - entry.z) < r + 48) yield entry
  }
  private *colliders(x: number, z: number, r: number): Generator<{ part?: Part; boxes: Block[] }> {
    yield* this.near(x, z, r)
    yield* this.scenery(x, z, r)
  }
  sheltered(x: number, y: number, z: number, maxGap = Infinity) {
    for (const e of this.near(x, z, 0)) {
      if (!slab(e.part.kind) && !pitched(e.part.kind) && e.part.kind !== 'slope' && e.part.kind !== 'eave')
        continue
      for (const b of e.boxes) if (covers(b, x, z) && b.y > y && b.y - y <= maxGap) return true
    }
    return false
  }
  readonly entries = new Map<string, Entry>()
  private cells = new Map<number, Set<Entry>>()
  revision = 0
  coverRevision = 0
  private cover = ''
  readonly mine?: Mine
  sample: (x: number, z: number, level?: number) => number
  constructor(h: Float32Array) {
    this.mine = mines.get(h)
    this.sample = (x, z, level) =>
      level === undefined || (!this.mine?.columns.size && !this.mine?.keel)
        ? topSurface(h, x, z)
        : this.mine.span(x, level, z).floor
  }
  set(parts: Part[]) {
    this.revision++
    const cover = parts
      .filter(
        (p) => slab(p.kind) || incline(p.kind) || pitched(p.kind) || p.kind === 'eave' || p.kind === 'slope',
      )
      .map((p) => [p.id, p.kind, p.x, p.y, p.z, degrees(p), p.active].join(':'))
      .join(',')
    if (this.cover !== cover) {
      this.cover = cover
      this.coverRevision++
    }
    this.cells.clear()
    this.entries.clear()
    for (const part of parts) {
      const entry = { part, boxes: blocks(part, this.sample) }
      this.entries.set(part.id, entry)
      for (const b of entry.boxes)
        for (let i = Math.floor((b.x - b.w / 2) / 16); i <= (b.x + b.w / 2) / 16; i++)
          for (let j = Math.floor((b.z - b.d / 2) / 16); j <= (b.z + b.d / 2) / 16; j++) {
            const k = key(i, j)
            if (!this.cells.has(k)) this.cells.set(k, new Set())
            this.cells.get(k)!.add(entry)
          }
    }
  }
  near(x: number, z: number, r: number) {
    const out = new Set<Entry>()
    for (let i = Math.floor((x - r) / 16); i <= (x + r) / 16; i++)
      for (let j = Math.floor((z - r) / 16); j <= (z + r) / 16; j++)
        this.cells.get(key(i, j))?.forEach((e) => out.add(e))
    return out
  }
  surface(x: number, z: number, max = Infinity, includeSteps = false) {
    let y = this.sample(x, z, max)
    // Re-enter walking mode on the exposed platform, above its buried footing.
    if (includeSteps) {
      const rail = this.features.get('trace:rail')
      if (rail && Math.abs(x - rail.x) < 18 && Math.abs(z - rail.z) < 18)
        for (const b of rail.boxes) {
          const top = b.y + b.h / 2
          if (top <= max && covers(b, x, z)) y = Math.max(y, top)
        }
    }
    for (const e of this.cells.get(key(Math.floor(x / 16), Math.floor(z / 16))) ?? []) {
      // Return from inspection mode on the tread below the camera. Keep
      // stairs out of the flat surface query used for footings and furniture.
      if (includeSteps && incline(e.part.kind)) {
        for (const b of e.boxes) {
          const top = b.y + b.h / 2
          if (top <= max && covers(b, x, z)) y = Math.max(y, top)
        }
      }
      if (!slab(e.part.kind)) continue
      if (
        e.part.y <= max &&
        e.boxes.some((b) => Math.abs(b.y + b.h / 2 - e.part.y) < 0.001 && covers(b, x, z))
      )
        y = Math.max(y, e.part.y)
    }
    return y
  }
  // Grip the front of a ladder while facing it. Both entry directions
  // use the same lane through the centre of a hatch.
  ladder(p: XYZ & { yaw: number }, feet: number, dir: number, held: boolean) {
    for (const { part: d } of this.near(p.x, p.z, 1)) {
      if (d.kind !== 'ladder' || feet < d.y - 0.3 || feet > d.y + d.rise + 0.18) continue
      const a = (degrees(d) * Math.PI) / 180,
        c = Math.cos(a),
        s = Math.sin(a)
      const across = (p.x - d.x) * c - (p.z - d.z) * s,
        depth = (p.x - d.x) * s + (p.z - d.z) * c
      const top = d.y + d.rise,
        descending = dir < 0 && feet >= top - 0.08
      if (
        Math.abs(across) > 0.41 ||
        Math.cos(p.yaw - a) < 0.55 ||
        depth < -0.91 ||
        depth > (descending ? 0.83 : 0.09)
      )
        continue
      if (!held && (dir === 0 || (dir < 0 && feet <= d.y + 0.05) || (dir > 0 && feet >= top - 0.03))) continue
      const pos = local(d, 0, clamp(feet - d.y + (dir * 2.85) / 90, 0, d.rise), -0.42)
      if (descending && this.surface(pos.x, pos.z, top + 0.02) > top - 0.21) continue
      if (this.occupied(pos.x, pos.y, pos.z)) continue
      // Step over the opening to solid decking. Never dismount into a wall.
      if (pos.y >= top - 0.001 && dir > 0) {
        const landing = local(d, 0, d.rise, 0.62)
        if (
          Math.abs(this.surface(landing.x, landing.z, top + 0.05) - top) < 0.05 &&
          !this.occupied(landing.x, top, landing.z)
        )
          return { ...landing, grip: false }
      }
      return { ...pos, grip: pos.y > d.y + 0.001 }
    }
  }
  // Pilot collision uses a short step and a head clearance check. Resolve
  // blocking sides first, then find the walkable top at the corrected point.
  walk(p: XYZ & { vy: number }, feet: number, eye: number) {
    let floor = -Infinity
    if (!this.entries.size && !this.features.size) return floor
    const nearby = [...this.colliders(p.x, p.z, 0.6)].filter((e) => !e.part || !marking(e.part.kind))
    for (const { boxes, part } of nearby)
      for (const b of boxes) {
        const radius =
          part &&
          (part.kind === 'serviceStand' || incline(part.kind) || part.kind === 'slope' || pitched(part.kind))
            ? 0.078
            : 0.295
        const high = b.y + b.h / 2,
          low = b.y - b.h / 2
        if (feet + 0.37 >= high || p.y + 0.08 <= low || !covers(b, p.x, p.z, radius)) continue
        if (p.y + 0.08 - p.vy / 90 <= low + 0.002 && p.vy > 0) {
          p.y = low - 0.081
          p.vy = 0
          continue
        }
        const q = coordinates(b, p.x, p.z),
          size = b.axes ?? b
        const x = q.x - clamp(q.x, -size.w / 2, size.w / 2)
        const z = q.z - clamp(q.z, -size.d / 2, size.d / 2)
        const dist = Math.hypot(x, z)
        if (dist >= radius) continue
        if (dist > 0) {
          q.x += x * (radius / dist - 1)
          q.z += z * (radius / dist - 1)
        } else if (size.w / 2 - Math.abs(q.x) < size.d / 2 - Math.abs(q.z))
          q.x = Math.sign(q.x || 1) * (size.w / 2 + radius)
        else q.z = Math.sign(q.z || 1) * (size.d / 2 + radius)
        const corrected = blockPoint(b, q.x, q.z)
        p.x = corrected.x
        p.z = corrected.z
      }
    for (const { boxes } of nearby)
      for (const b of boxes) {
        const high = b.y + b.h / 2
        if (high <= feet + 0.37 && distanceTo(b, p.x, p.z) < 0.09 && high <= p.y - eye + 0.48)
          floor = Math.max(floor, high)
      }
    return floor
  }
  occupied(x: number, y: number, z: number) {
    for (const e of this.colliders(x, z, 0.4))
      for (const b of e.boxes)
        if (b.y + b.h / 2 > y + 0.25 && b.y - b.h / 2 < y + 1.88 && distanceTo(b, x, z) < 0.35) return true
    return false
  }
  obstruction(x: number, y: number, z: number) {
    for (const e of this.colliders(x, z, 5))
      for (const b of e.boxes) {
        if (b.y + b.h / 2 > y + 0.18 && b.y - b.h / 2 < y + 4 && distanceTo(b, x, z) < 4.68) return true
      }
    return false
  }
}
