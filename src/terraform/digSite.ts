import type { Trace } from '../world/district.ts'
import { ground } from '../world/field.ts'
import { clamp } from '../world/noise.ts'
import type { Bounds, Target } from './field.ts'
import { Mine } from './mine.ts'

// Keep the original atlas point at the surface. All geometry and soil use
// this shared datum, with the entrance facing downhill (local negative Z).
export function digSite(t: Trace, h: Float32Array) {
  const { x, z, dx, dz, kind } = t
  const home = kind === 'home'
  const rail = kind === 'rail'
  const studio = kind === 'studio'
  const ridge = kind === 'observatory'
  const width = ridge ? 6 : rail ? 8.5 : studio ? 6.2 : home ? 5.5 : 4
  const front = rail ? 10.5 : 5.6
  const back = rail ? 12 : 6
  const approach = rail ? 22 : 14
  const margin = width + 2
  const world = (a: number, c: number) => ({ x: x + a * dz + c * dx, z: z - a * dx + c * dz })
  const local = (u: number, v: number) => ({
    a: (u - x) * dz - (v - z) * dx,
    c: (u - x) * dx + (v - z) * dz,
  })
  const surface = (a: number, c: number) => ground(h, x + a * dz + c * dx, z - a * dx + c * dz)
  let floor = t.y - (ridge ? 3.78 : rail ? 3.95 : studio ? 4.1 : home ? 4.45 : 4.75)
  for (let a = -width; a <= width; a++)
    for (let c = rail ? -4 : -5; c <= (rail ? 9 : 5); c++)
      floor = Math.min(floor, surface(a, c) - (ridge ? 3.53 : rail ? 3.66 : 3.8))
  const contains = (p: Target) => {
    const { a, c } = local(p.x, p.z)
    return Math.abs(a) <= margin + 1 && c >= -approach && c <= back + 2 && p.y >= floor - (rail ? 1.9 : 0.6)
  }
  const intersects = (b: Bounds) => {
    const p = local(b.x0, b.z0),
      q = local(b.x1, b.z1)
    return (
      Math.min(p.a, q.a) <= margin &&
      Math.max(p.a, q.a) >= -margin &&
      Math.min(p.c, q.c) <= back + 1 &&
      Math.max(p.c, q.c) >= (rail ? -18 : home ? -10.5 : -7)
    )
  }
  return { x, z, kind, floor, width, front, back, approach, local, world, contains, intersects }
}
export type DigSite = ReturnType<typeof digSite>

// A sealed bay beneath the surviving roof. A slumped wedge of soil has
// spilled through the broken side. The entrance and front benches stay buried.
export function pocket(h: Float32Array, site: DigSite) {
  const { x, z, floor, local, width } = site
  const base = new Mine(h)
  base.modify({ x, y: floor + 1.6, z }, { x: width + 2, y: 2.7, z: width + 2 }, (i, j, k) => {
    const { a, c } = local(i / 2, k / 2)
    const y = j / 2 - floor
    const roof = 3.23 - 0.074 * a * a
    const slip = 0.42 * Math.sin(2 * c + a) + 0.15 * Math.sin(3 * a - y)
    if (site.kind === 'rail') {
      // A drift through the open platform ends just inside the waiting room.
      // The service passage and office survive under one unbroken roof.
      const d = Math.min(
        y + 0.12,
        3.28 - y,
        a - 2.12,
        8.12 - a,
        8.86 - c,
        c + 2.5 - 0.39 * y + 0.24 * (a - 4) + slip * 0.45,
      )
      return Math.round(clamp(127.5 * (1 + d), 0, 255))
    }
    if (site.kind === 'observatory') {
      // The dome filled with earth. An unbroken rear roof protects the tracking
      // consoles, with a drift through the separate entrance to the bunk.
      const bank = (a > 1.6 ? -0.74 : 1.77) + 0.26 * y + 0.23 * slip
      const d = Math.min(y + 0.12, 3.04 - y, 5.72 - Math.abs(a), 5.56 - c, c - bank)
      return Math.round(clamp(127.5 * (1 + d), 0, 255))
    }
    if (site.kind === 'studio') {
      // Two sealed wings. The darkroom is set back across a sunken tiled yard.
      // Keep the courtyard full so either doorway can be uncovered first.
      const bank = (a < 0 ? -2.9 : -0.88) + y * 0.37 + slip * 0.39
      const d = Math.min(y + 0.12, 3.23 - y, 2.73 - Math.abs(Math.abs(a) - 3.4), 5.14 - c, c - bank)
      return Math.round(clamp(127.5 * (1 + d), 0, 255))
    }
    if (site.kind === 'home') {
      // The porch collapsed. Soil fans out into the kitchen, leaving the
      // rooms under the intact rear roof accessible through the hall.
      const bank = -2.85 + 0.44 * y + 0.55 * slip + Math.max(0, a - 2) * 0.7
      const d = Math.min(y + 0.12, 3.1 - y, width - 0.08 - Math.abs(a), 4.92 - c, c - bank)
      return Math.round(clamp(127.5 * (1 + d), 0, 255))
    }
    const d = Math.min(
      y + 0.12,
      roof - y,
      3.69 - Math.abs(a),
      4.78 - c,
      c + 1.35 - 0.27 * a + slip,
      2.1 - a + 0.55 * c + 0.58 * y + slip,
    )
    return Math.round(clamp(127.5 * (1 + d), 0, 255))
  })
  base.finish()
  return base.snapshot()
}

export const spadeRadius = 2
export const spadeDepth = 0.9

// Work downward in passes, opening the column above the contact so the
// player cannot strand a thin lid of soil over the air pocket. A shallow
// approach outside the door connects the floor to undisturbed ground.
export function uncover(mine: Mine, site: DigSite, hit: Target, radius = spadeRadius) {
  if (!site.contains(hit)) return
  const { floor, local } = site
  const span = radius + 1
  const level = hit.y - spadeDepth
  return mine.modify({ x: hit.x, y: floor + 3.5, z: hit.z }, { x: span, y: 6.5, z: span }, (i, j, k, old) => {
    const x = i / 2,
      z = k / 2
    const dist = Math.hypot(x - hit.x, z - hit.z)
    if (dist > span) return old
    const { a, c } = local(x, z)
    const rise =
      Math.max(0, -c - site.front) * 0.48 + Math.max(0, Math.abs(a) - site.width - 1, c - site.back) * 0.88
    // The broken ends of both tracks overhang a narrow, sediment-filled rift.
    const rift =
      site.kind === 'rail'
        ? Math.max(0, Math.min(1.5, 1.8 - Math.abs(c - 10.3 + 0.12 * a) * 1.6, 1.6 - a))
        : 0
    const bottom = Math.max(level + (0.48 * dist * dist) / (radius * radius), floor - 0.12 + rise - rift)
    const cut = Math.min(radius - dist, j / 2 - bottom)
    return Math.max(old, Math.round(clamp(127.5 * (1 + cut), 0, 255)))
  })
}
