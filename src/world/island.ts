import { coarse, HALF, SIZE, STEP } from './field.ts'
import { clamp, mix, noise, smooth } from './noise.ts'

// The top and keel meet at the same vertices. Beyond the rim they coincide,
// so there is no floor (or water) preventing a descent round the edge.
export const rimStart = { x: -614, z: -1388, yaw: 3.09, pitch: 0.066 }
export const rimApron = { x: -616, z: -1399, yaw: Math.PI }
export const rimLevel = 214
export const shelf = { x: -236, z: -1350, altitude: -223, label: 'Hangar shelf' }
export const seam = -78
export const abyss = -850
export const keels = new WeakMap<Float32Array, Float32Array>()
export const waters = new WeakMap<Float32Array, import('./formation.ts').Lake[]>()
export const lakeBasin = (x: number, z: number, h?: Float32Array) => {
  const lakes = h && waters.get(h)
  return lakes
    ? lakes.some((l) => Math.hypot(x - l.x, z - l.z) < l.radius + 62)
    : Math.hypot(x, z) < 940 || Math.hypot(x - 1120, z + 693) < 260
}
export const bottomAt = (keel: Float32Array, x: number, z: number) => coarse(keel, x, z)

export function suspend(h: Float32Array, seed: number) {
  const base = new Float32Array(h.length)
  const n = noise(seed + 648)
  for (let k = 0; k < h.length; k++) {
    const x = (k % SIZE) * STEP - HALF,
      z = Math.floor(k / SIZE) * STEP - HALF
    const r = Math.hypot(x, z)
    const edge =
      1590 +
      175 * n(x / 525, z / 525) +
      91 * n(x / 193, z / 193) +
      33 * n(x / 63, z / 63) +
      13 * n(x / 20, z / 20)
    const east = Math.hypot(x - 1120, z + 693)
    let inside = Math.min(Math.max(edge - r, 333 - east), 1920 - Math.max(Math.abs(x), Math.abs(z)))
    const distance = Math.hypot(x - shelf.x, z - shelf.z)
    inside = Math.max(inside, 142 - distance)
    const cape = Math.hypot(x - rimApron.x, z - rimApron.z)
    const channel = smooth(260, 51, Math.abs(x - rimApron.x)) * smooth(-1270, -1380, z)
    inside = mix(inside, z + 1447 + 14 * n(x / 51, z / 45), channel)
    // A chain of smaller detached rocks, with actual collision and usable tops.
    const shard = Math.min(
      Math.hypot(x + 880, z + 1660) - 89,
      Math.hypot(x + 1100, z + 1550) - 45,
      Math.hypot(x + 382, z + 1807) - 81,
      Math.hypot(x + 668, z + 1810) - 29,
      Math.hypot(x - 395, z + 1860) - 62,
      Math.hypot(x + 1790, z - 630) - 119,
      Math.hypot(x - 1610, z - 1000) - 88,
    )
    const island = -shard + 18 * n(x / 65, z / 59) + 7 * n(x / 22, z / 23)
    const outer = island > inside
    inside = Math.max(inside, island)
    // Vary the join to avoid a ruler-straight horizontal band at the cliff foot.
    const rim =
      seam -
      (1 - smooth(0, 155, Math.abs(inside))) *
        Math.max(0, 36 + 42 * n(x / 125, z / 142) + 12 * n(x / 41, z / 32))
    if (inside <= 0) {
      h[k] = base[k] = rim
      continue
    }
    const height = outer ? 68 + 31 * n(x / 87, z / 93) + 11 * n(x / 23, z / 28) : h[k]
    const edgeRise = clamp(inside / (outer ? 27 : 69)) ** 0.42
    const bench = 10 * Math.sin(edgeRise * 21 + n(x / 41, z / 41) * 2) * Math.sin(edgeRise * Math.PI)
    const surface = mix(rim, height, edgeRise) + bench
    h[k] = mix(rimLevel, surface, smooth(17, 61, cape))
    const plate = n(x / 201, z / 222)
    const spine = 1 - Math.abs(n(x / 88 + plate, z / 89))
    const shards = spine ** 8 * (69 + 44 * n(x / 52, z / 61)) + 20 * n(x / 27, z / 28) + 9 * n(x / 10, z / 13)
    const root = outer ? 87 + inside * 0.75 : 104 + 230 * smooth(0, 1200, inside) + Math.max(0, height) * 0.23
    const mass = Math.max(65, root + 87 * plate + shards)
    let low = rim - mass * clamp(inside / 145) ** 0.47
    // A broad basalt soffit on the south shoulder for suspended construction.
    const flat = smooth(51, 124, distance)
    low = mix(shelf.altitude + 1.6 * n(x / 46, z / 55), low, flat)
    base[k] = Math.min(low, h[k] - 0.1)
  }
  keels.set(h, base)
  return base
}
