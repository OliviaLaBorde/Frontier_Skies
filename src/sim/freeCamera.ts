import { coordinates } from '../build/bounds.ts'
import { marking } from '../build/infrastructure/kit.ts'
import type { Block, XYZ } from '../build/parts.ts'
import type { Aircraft } from '../flight/aircraft.ts'
import { ground } from '../world/field.ts'
import { clamp } from '../world/noise.ts'
import type { Obstacle } from './contacts.ts'
import type { Explorer } from './explorer.ts'

// Leave space for the near plane, but still fit through an inspection bore.
// Density is signed, not a distance. Probe around the eye in world metres.
const radius = 0.26
const probes = [
  [0, 0, 0],
  [radius, 0, 0],
  [-radius, 0, 0],
  [0, radius, 0],
  [0, -radius, 0],
  [0, 0, radius],
  [0, 0, -radius],
]
for (const x of [-0.15, 0.15])
  for (const y of [-0.15, 0.15]) for (const z of [-0.15, 0.15]) probes.push([x, y, z])

// Gather nearby solid pieces once per tick, including authored landmarks.
// Surface markings and leaves don't stop the eye.
function surroundings(
  p: Pick<Explorer, 'structures' | 'contacts' | 'heights' | 'x' | 'y' | 'z'>,
  distance: number,
  craft?: Aircraft,
) {
  const reach = distance + radius
  const boxes: Block[] = []
  const site = p.structures
  if (site.entries.size)
    for (const entry of site.near(p.x, p.z, reach)) if (!marking(entry.part.kind)) boxes.push(...entry.boxes)
  if (site.features.size) for (const entry of site.scenery(p.x, p.z, reach)) boxes.push(...entry.boxes)
  const obstacles: Obstacle[] = []
  p.contacts.nearby(
    p.x,
    p.z,
    (o) => {
      if (Math.abs(o.x - p.x) < reach + o.radius && Math.abs(o.z - p.z) < reach + o.radius) obstacles.push(o)
    },
    2,
  )
  const plane =
    craft && Math.hypot(p.x - craft.x, p.y - craft.y, p.z - craft.z) < reach + 6 ? craft : undefined
  const density = (x: number, y: number, z: number) =>
    site.mine ? site.mine.value(x, y, z) : y - ground(p.heights, x, z)

  function normal(x: number, y: number, z: number): XYZ | undefined {
    for (const b of boxes) {
      const { x: dx, z: dz } = coordinates(b, x, z),
        size = b.axes ?? b
      const dy = y - b.y
      const a = size.w / 2 + radius - Math.abs(dx),
        c = b.h / 2 + radius - Math.abs(dy),
        d = size.d / 2 + radius - Math.abs(dz)
      if (a <= 0 || c <= 0 || d <= 0) continue
      if (c <= a && c <= d) return { x: 0, y: Math.sign(dy), z: 0 }
      const cos = b.axes?.c ?? 1,
        sin = b.axes?.s ?? 0
      if (a <= d) return { x: Math.sign(dx) * cos, y: 0, z: -Math.sign(dx) * sin }
      return { x: Math.sign(dz) * sin, y: 0, z: Math.sign(dz) * cos }
    }
    for (const o of obstacles) {
      const hit = cylinder(
        x - o.x,
        y - o.y,
        z - o.z,
        o.radius,
        o.trunk || o.mineral ? -0.18 : -o.height,
        o.height,
      )
      if (hit) return hit
    }
    if (plane) {
      const s = Math.sin(plane.yaw),
        c = Math.cos(plane.yaw)
      const u = (x - plane.x) * c - (z - plane.z) * s,
        v = (z - plane.z) * c + (x - plane.x) * s
      const h = y - plane.y
      const body = v - clamp(v, -2.32, 2.52)
      if (u * u + h * h + body * body < (radius + 0.94) ** 2)
        return { x: u * c + body * s, y: h, z: body * c - u * s }
      const pod = cylinder(
        u - (u < 0 ? -1 : 1) * plane.config.span,
        h,
        v - (v < 0 ? -1 : 1) * plane.config.podZ,
        1.24,
        -0.13,
        0.41,
      )
      if (pod) return { x: pod.x * c + pod.z * s, y: pod.y, z: pod.z * c - pod.x * s }
    }
    for (const [dx, dy, dz] of probes) {
      const a = x + dx,
        b = y + dy,
        c = z + dz
      if (density(a, b, c) > 0) continue
      const e = 0.055
      const n = {
        x: density(a + e, b, c) - density(a - e, b, c),
        y: density(a, b + e, c) - density(a, b - e, c),
        z: density(a, b, c + e) - density(a, b, c - e),
      }
      // Empty space off the island is +Infinity, including at a sharp lip.
      return Number.isFinite(n.x + n.y + n.z) ? n : { x: -dx, y: -dy, z: -dz }
    }
  }
  return normal
}

function cylinder(x: number, y: number, z: number, r: number, base: number, top: number) {
  const cap = Math.min(top + radius - y, y - base + radius)
  if (cap <= 0 || x * x + z * z >= (r + radius) ** 2) return
  if (cap < r + radius - Math.hypot(x, z)) return { x: 0, y: y > (top + base) / 2 ? 1 : -1, z: 0 }
  return { x, y: 0, z }
}

export function clearAt(p: Explorer, { x, y, z }: XYZ, craft?: Aircraft) {
  const { structures, contacts, heights } = p
  return !surroundings({ structures, contacts, heights, x, y, z }, 0, craft)(x, y, z)
}

export function cameraClear(p: Explorer, craft?: Aircraft) {
  return !surroundings(p, 0, craft)(p.x, p.y, p.z)
}

export function moveCamera(p: Explorer, dt: number, craft?: Aircraft) {
  const length = Math.hypot(p.vx, p.vy, p.vz) * dt
  if (!length) return
  // The temporary mesh in the bore study replaces the live density field.
  if (p.noClip || p.study) {
    p.x += p.vx * dt
    p.y += p.vy * dt
    p.z += p.vz * dt
    return
  }
  const normal = surroundings(p, length, craft)
  // Boost can travel several metres in a tick. Sample more frequently
  // than the eye radius, then slide the remaining motion along the hit.
  const count = Math.ceil(length / 0.12)
  const step = dt / count
  for (let i = 0; i < count; i++) {
    for (let pass = 0; pass < 3; pass++) {
      const x = p.x + p.vx * step,
        y = p.y + p.vy * step,
        z = p.z + p.vz * step
      const n = normal(x, y, z)
      if (!n) {
        p.x = x
        p.y = y
        p.z = z
        break
      }
      const norm = n.x * n.x + n.y * n.y + n.z * n.z
      const dot = p.vx * n.x + p.vy * n.y + p.vz * n.z
      // A new edit or a low walking ceiling can overlap the padding.
      // Allow movement back out of the overlap.
      if (dot > 0 && normal(p.x, p.y, p.z)) {
        p.x = x
        p.y = y
        p.z = z
        break
      }
      if (dot >= 0 || norm < 1e-10) return
      p.vx -= (n.x * dot) / norm
      p.vy -= (n.y * dot) / norm
      p.vz -= (n.z * dot) / norm
      if (Math.abs(p.vx) + Math.abs(p.vy) + Math.abs(p.vz) < 1e-5) return
    }
  }
}
