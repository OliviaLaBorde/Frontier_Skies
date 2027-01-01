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
  const width = home ? 5.5 : 4
  const margin = width + 2
  const world = (a: number, c: number) => ({ x: x + a * dz + c * dx, z: z - a * dx + c * dz })
  const local = (u: number, v: number) => ({
    a: (u - x) * dz - (v - z) * dx,
    c: (u - x) * dx + (v - z) * dz,
  })
  const surface = (a: number, c: number) => ground(h, x + a * dz + c * dx, z - a * dx + c * dz)
  let floor = t.y - (home ? 4.45 : 4.75)
  for (let a = -width; a <= width; a++)
    for (let c = -5; c <= 5; c++) floor = Math.min(floor, surface(a, c) - 3.8)
  const contains = (p: Target) => {
    const { a, c } = local(p.x, p.z)
    return Math.abs(a) <= margin + 1 && c >= -14 && c <= 8 && p.y >= floor - 0.6
  }
  const intersects = (b: Bounds) => {
    const p = local(b.x0, b.z0),
      q = local(b.x1, b.z1)
    return (
      Math.min(p.a, q.a) <= margin &&
      Math.max(p.a, q.a) >= -margin &&
      Math.min(p.c, q.c) <= 7 &&
      Math.max(p.c, q.c) >= (home ? -10.5 : -7)
    )
  }
  return { x, z, kind, floor, width, local, world, contains, intersects }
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
  return mine.modify({ x: hit.x, y: floor + 4, z: hit.z }, { x: span, y: 5.5, z: span }, (i, j, k, old) => {
    const x = i / 2,
      z = k / 2
    const dist = Math.hypot(x - hit.x, z - hit.z)
    if (dist > span) return old
    const { a, c } = local(x, z)
    const rise = Math.max(0, -c - 5.6) * 0.48 + Math.max(0, Math.abs(a) - site.width - 1, c - 6) * 0.88
    const bottom = Math.max(level + (0.48 * dist * dist) / (radius * radius), floor - 0.12 + rise)
    const cut = Math.min(radius - dist, j / 2 - bottom)
    return Math.max(old, Math.round(clamp(127.5 * (1 + cut), 0, 255)))
  })
}
