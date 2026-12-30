import type { Contacts } from '../sim/contacts.ts'
import { HALF, ground, type Region } from '../world/field.ts'
import { span } from '../world/habitats.ts'
import { lakeBasin } from '../world/island.ts'
import { clamp, mix, smooth } from '../world/noise.ts'
import type { Climate } from './climate.ts'

type Point = { x: number; y: number; z: number }

// The same two travelling waves drive foliage in flora.vert. Using integrated
// displacement keeps wavefronts continuous across changes of wind direction.
export function gustAt(x: number, z: number, c: Climate) {
  const u = x - c.driftX,
    v = z - c.driftZ
  return 1 + 0.28 * Math.sin(0.193 * u + 0.071 * v) + 0.16 * Math.sin(0.065 * u - 0.238 * v)
}

export function downwash(x: number, y: number, z: number, craft: Point & { thrust: number }) {
  return (
    craft.thrust *
    smooth(14, 4, Math.hypot(x - craft.x, y - craft.y, z - craft.z)) *
    smooth(3, 0, y - craft.y)
  )
}

class Source {
  x = 0
  y = 0
  z = 0
  distance = Infinity
  strength = 0
  reset() {
    this.distance = Infinity
    this.strength = 0
  }
  offer(p: Point, x: number, y: number, z: number, range: number, power = 1) {
    const d = Math.hypot(x - p.x, y - p.y, z - p.z)
    const strength = (power * smooth(range, range * 0.1, d)) / (1 + (d / (range * 0.48)) ** 2)
    if (strength > this.strength) {
      this.x = x
      this.y = y
      this.z = z
      this.distance = d
      this.strength = strength
    }
    return strength
  }
}

// Transient, camera-relative observations. Reuse the landing broad phase so
// felled trees, removed crystals and construction exclusions stay in sync.
export class LocalAir {
  readonly canopy = new Source()
  readonly stone = new Source()
  readonly water = new Source()
  readonly surface = new Source()
  readonly roots = new Source()
  readonly cliff = new Source()
  readonly weights = new Float32Array(7)
  near = 0
  rim = 0
  under = 0
  lift = 0
  gust = 1
  cabin = false
  alien = false
  private last = -Infinity
  private origin = { x: 0, y: 0, z: 0 }
  update(region: Region, contacts: Contacts, p: Point, c: Climate, changed = false) {
    this.gust = gustAt(p.x, p.z, c)
    if (
      !changed &&
      c.seconds - this.last < 0.125 &&
      Math.hypot(p.x - this.origin.x, p.y - this.origin.y, p.z - this.origin.z) < 3
    )
      return
    this.last = c.seconds
    this.origin.x = p.x
    this.origin.y = p.y
    this.origin.z = p.z
    this.cabin = contacts.structures?.sheltered(p.x, p.y, p.z, 12) ?? false
    this.alien = !!region.keel
    const { heights: h, keel, habitats } = region
    const { canopy, stone, water, surface, roots, cliff, weights } = this
    for (const s of [canopy, stone, water, surface, roots, cliff]) s.reset()
    contacts.nearby(
      p.x,
      p.z,
      (o) => {
        if (o.trunk) canopy.offer(p, o.x, o.y + o.height * 0.55, o.z, Math.max(40, o.height))
        else stone.offer(p, o.x, o.y + o.height * 0.5, o.z, 42, o.mineral ? 1 : clamp(0.26 + o.radius * 0.21))
      },
      6,
    )
    // Sample real water and both faces of the island on a world-fixed grid.
    // Empty columns at the seam must never produce shoreline or root sounds.
    let wetX = 0,
      wetZ = 0,
      wet = 0
    let edge = 0,
      lift = 0
    const cx = Math.round(p.x / 6) * 6,
      cz = Math.round(p.z / 6) * 6
    const gradient = { slope2: 0 }
    for (let z = cz - 36; z <= cz + 36; z += 6)
      for (let x = cx - 36; x <= cx + 36; x += 6) {
        const y = ground(h, x, z, gradient)
        const bottom = keel ? ground(keel, x, z) : -Infinity
        if (bottom >= y - 0.01) {
          edge = Math.max(edge, smooth(38, 0, Math.hypot(p.x - x, p.z - z)))
          continue
        }
        if (y < 0 && (!keel || lakeBasin(x, z, h))) {
          // Keep the nearest distance for loudness, but pan to the entire
          // audible shoreline. Out over open water it naturally centres.
          const amount = water.offer(p, x, 0, z, 34)
          wetX += x * amount
          wetZ += z * amount
          wet += amount
        }
        surface.offer(p, x, y, z, 70)
        if (keel) roots.offer(p, x, bottom, z, 96)
        const steep = smooth(0.16, 1.6, gradient.slope2)
        if (steep > 0) {
          cliff.offer(p, x, y, z, 60, steep)
          const speed = Math.max(1, c.wind)
          const rise = y - ground(h, x - (6 * c.windX) / speed, z - (6 * c.windZ) / speed)
          lift = Math.max(lift, smooth(36, 2, Math.hypot(x - p.x, y - p.y, z - p.z)) * smooth(0.5, 6, rise))
        }
      }
    if (wet) {
      water.x = wetX / wet
      water.z = wetZ / wet
    }
    this.lift = lift
    this.under = roots.strength
    this.near = Math.max(surface.strength, roots.strength, water.strength, canopy.strength)
    this.rim = keel
      ? Math.max(
          cliff.strength * smooth(-155, -60, cliff.y) * smooth(170, 25, cliff.y),
          edge * smooth(80, 10, Math.min(surface.distance, roots.distance)),
        )
      : 0
    weights.fill(0)
    if (habitats && surface.strength) {
      // Interpolate like the shader instead of switching timbres and
      // colours at the borders of the 16 m survey cells.
      const x = clamp((p.x + HALF) / 16, 0, span - 1),
        z = clamp((p.z + HALF) / 16, 0, span - 1)
      const i = Math.min(Math.floor(x), span - 2),
        j = Math.min(Math.floor(z), span - 2)
      const k = (j * span + i) * 4,
        data = habitats.data
      const line = (index: number) => mix(data[index], data[index + 4], x - i)
      let rest = 1
      for (let i = 0; i < 4; i++) {
        weights[i + 1] = mix(line(k + i), line(k + i + 4 * span), z - j) / 255
        rest -= weights[i + 1]
      }
      weights[0] = Math.max(0, rest)
    } else weights[0] = 1
    weights[5] = surface.strength ? smooth(298, 352, surface.y) : 0
    for (let i = 0; i < 5; i++) weights[i] *= 1 - weights[5]
    const lower = roots.strength / (roots.strength + surface.strength + 0.0001)
    for (let i = 0; i < 6; i++) weights[i] *= 1 - lower
    weights[6] = lower
  }
}
