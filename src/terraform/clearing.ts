import type { Feature } from './landscape.ts'
import type { Target } from './field.ts'

export type View = Target & { yaw: number; pitch: number }
// Test the trunk and tapered canopy separately so a horizontal aim can
// select a tree even when the terrain ray misses the ground entirely.
export function pickFeature(
  items: Iterable<Feature>,
  p: View,
  filter: string,
  limit: number,
  crown?: (tree: Feature) => { center: number; width: number; vertical: number },
) {
  const dx = Math.sin(p.yaw) * Math.cos(p.pitch),
    dz = Math.cos(p.yaw) * Math.cos(p.pitch),
    dy = -Math.sin(p.pitch)
  let found: Feature | undefined
  const ellipsoid = (f: Feature, y: number, r: number, h: number) => {
    const x = p.x - f.x,
      z = p.z - f.z,
      k = (r / h) ** 2
    const a = dx * dx + dz * dz + dy * dy * k
    const b = x * dx + z * dz + (p.y - y) * dy * k
    const c = x * x + z * z + (p.y - y) ** 2 * k - r * r
    const det = b * b - a * c
    if (det < 0 || b > 0) return
    const t = Math.max(0, (-b - Math.sqrt(det)) / a)
    if (t < limit) {
      limit = t
      found = f
    }
  }
  for (const f of items) {
    if (filter !== 'All' && f.kind !== filter) continue
    const h = f.height
    const pad = f.mineral ? f.radius : crown && f.kind === 'Trees' ? Math.max(4, h * 0.33) : 4
    if (Math.abs(f.x - p.x) > limit + pad || Math.abs(f.z - p.z) > limit + pad) continue
    if (f.kind === 'Trees') {
      if (crown) {
        const { center, width, vertical } = crown(f)
        ellipsoid(f, f.y + h * 0.36, f.radius + 0.16, h * 0.385)
        ellipsoid(f, f.y + h * center, h * width, h * vertical)
        continue
      }
      ellipsoid(f, f.y + h * 0.24, f.radius + 0.14, h * 0.29)
      ellipsoid(f, f.y + h * 0.48, h * 0.105, h * 0.29)
      ellipsoid(f, f.y + h * 0.79, h * 0.055, h * 0.21)
    } else if (f.mineral) {
      ellipsoid(f, f.y + h * 0.29, f.radius, h * 0.42)
      ellipsoid(f, f.y + h * 0.73, f.radius * 0.57, h * 0.295)
    } else if (f.kind === 'Rocks') ellipsoid(f, f.y, f.radius + 0.038, h * 0.89)
    else ellipsoid(f, f.y + h * 0.46, f.radius * 0.77, h * 0.5)
  }
  if (found) return { item: found, hit: { x: p.x + dx * limit, y: p.y + dy * limit, z: p.z + dz * limit } }
}

export function insideStroke(f: Target, a: Target, b: Target, r: number) {
  const dx = b.x - a.x,
    dz = b.z - a.z
  const t = Math.max(0, Math.min(1, ((f.x - a.x) * dx + (f.z - a.z) * dz) / (dx * dx + dz * dz || 1)))
  return (f.x - a.x - t * dx) ** 2 + (f.z - a.z - t * dz) ** 2 <= r * r
}
