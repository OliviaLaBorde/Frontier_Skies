import { intersects } from '../build/bounds.ts'
import { rimStart, rimApron } from '../world/island.ts'
import type { Explorer } from '../sim/explorer.ts'
import type { Aircraft } from '../flight/aircraft.ts'
import { APRON, HALF, START, ground } from '../world/field.ts'
import { overlaps, point, type Bounds, type Target, type Change } from './field.ts'

export function aim(p: Explorer, snap: boolean): Target | undefined {
  const dx = Math.sin(p.yaw) * Math.cos(p.pitch),
    dz = Math.cos(p.yaw) * Math.cos(p.pitch),
    dy = -Math.sin(p.pitch)
  const surface = (t: number) => p.y + dy * t - ground(p.heights, p.x + dx * t, p.z + dz * t)
  if (surface(0) < 0) return
  for (let t = 0.5; t <= 160; t += 0.5) {
    if (surface(t) > 0) continue
    let a = t - 0.5,
      b = t
    for (let j = 0; j < 10; j++) {
      const m = (a + b) * 0.5
      if (surface(m) > 0) a = m
      else b = m
    }
    const round = (n: number) => (snap ? Math.round(n / 4) * 4 : n)
    const x = round(p.x + b * dx),
      z = round(p.z + b * dz)
    const y = ground(p.heights, x, z)
    const keel = p.structures?.mine?.keel
    if (keel && ground(keel, x, z) >= y) return
    return { x, y, z }
  }
}
// Reserve a one-sample interpolation margin at the foot of existing structures.
// History checks only changed points so a new build beside a long stroke won't lock undo.
export function protect(
  p: Explorer,
  craft: Aircraft,
  b: Bounds,
  change?: Change | 'excavate' | 'spade' | 'history',
) {
  if (Math.max(-b.x0, b.x1, -b.z0, b.z1) >= HALF - 1) return 'Outside the region'
  function hits(x: number, z: number, w: number, d = w) {
    if (!overlaps(b, x, z, Math.max(w, d))) return false
    if (!change || typeof change === 'string')
      return x + w >= b.x0 && x - w <= b.x1 && z + d >= b.z0 && z - d <= b.z1
    for (const key of change.first.keys()) {
      const [u, v] = point(key)
      if (Math.abs(u - x) <= w && Math.abs(v - z) <= d) return true
    }
    return false
  }
  if (hits(craft.x, craft.z, 6)) return 'Parked aircraft'
  const apron = p.structures.mine?.keel ? rimApron : APRON,
    spawn = p.structures.mine?.keel ? rimStart : START
  if (hits(apron.x, apron.z, 6) || hits(spawn.x, spawn.z, 1.5)) return 'Protected launch site'
  if (change !== 'spade' && change !== 'history' && p.structures.digSites.some((s) => s.intersects(b)))
    return 'Buried structure · Press 8 and aim at the soil'
  const x = (b.x0 + b.x1) * 0.5,
    z = (b.z0 + b.z1) * 0.5,
    r = Math.max(b.x1 - x, b.z1 - z) + 2
  for (const f of p.structures.scenery(x, z, r)) {
    if (f.trace === 'buried') continue // Reserved by the full footprint above.
    if (f.trace) {
      if (f.boxes.some((q) => hits(q.x, q.z, q.w / 2 + 1, q.d / 2 + 1))) return 'Protected surface remains'
    } else if (hits(f.x, f.z, 21) || (f.sample && hits(f.sample.x, f.sample.z, 4)))
      return 'Protected landmark'
  }
  // Excavation protects placed objects in 3D when a sample adds rock.
  // Surface sculpting still reserves the entire outpost footprint.
  if (typeof change === 'string') return ''
  for (const f of p.structures.near(x, z, r))
    for (const box of f.boxes)
      if (hits(box.x, box.z, box.w * 0.5 + 1, box.d * 0.5 + 1)) {
        if (
          !box.axes ||
          intersects(box, { x, z, y: box.y, w: b.x1 - b.x0 + 2, d: b.z1 - b.z0 + 2, h: 1 }, -1e-6)
        )
          return 'Move clear of the outpost'
      }
  return ''
}
