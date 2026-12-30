import { clamp, mix, smooth, noise } from './noise.ts'
export const HALF = 2048,
  STEP = 4,
  SIZE = (HALF * 2) / STEP + 1,
  TILE = 256
// Reserve the red channel's precision for waterline detail. Preserve exact
// zero and 6.25 cm steps across the shallowest eight metres of lake bed.
export const shoreByte = (y: number) => clamp(Math.round(128 + 16 * y), 0, 255)
export const DEFAULT_SEED = 71403
export const START = { x: -236, z: -628, yaw: 0.31, pitch: 0.136 }
export const APRON = {
  x: START.x + 3,
  z: START.z + 10,
  yaw: Math.atan2(771 - START.x - 3, -162 - START.z - 10),
}
export type Region = {
  seed: number
  relief: Uint8Array
  keel?: Float32Array
  formation?: import('./formation.ts').Formation
  habitats?: import('./habitats.ts').HabitatMap
  reefs?: import('./reefs.ts').Reef[]
  heights: Float32Array
  cover: Uint8Array
  trees: Float32Array
}
export const indexAt = (x: number, z: number) => ((z + HALF) / STEP) * SIZE + (x + HALF) / STEP

export function geography(seed: number) {
  const n = noise(seed)
  return (x: number, z: number) => {
    // Glacial trough with a hooked northern arm and a secondary basin in the east.
    const u = x + 65 * n(x / 375 + 7, z / 430) + 14 * n(x / 111, z / 135) + 6 * n(x / 36, z / 38)
    const v = z + 55 * n(x / 385, z / 345 + 8) + 11 * n(x / 89, z / 87) + 4 * n(x / 17, z / 23)
    const dx = u - 105 * Math.sin(v / 218) - v * 0.13
    const coast = Math.min(
      Math.hypot(dx * 1.24, v) - 498,
      Math.hypot((u - 226) * 1.55, (v - 366) * 0.92) - 340,
      Math.hypot((u - 1120) * 1.17, v + 693) - 188,
    )
    const shelf = smooth(5, 355, coast)
    const hills = 49 + 46 * n(x / 397 + 18, z / 416) + 18 * n(u / 171, v / 201) + 8 * n(x / 90, z / 83)
    const low = coast < 0 ? Math.max(-56, coast * 0.24) : Math.min(11, coast * 0.1) + shelf * hills
    // Overlapping tilted spines leave passes along the river valleys.
    const ridge = (cx: number, cz: number, w: number, d: number, tilt: number, h: number) => {
      const a = u - cx,
        b = v - cz
      return h * Math.pow(Math.max(0, 1 - Math.hypot((a + tilt * b) / w, (b - tilt * a) / d)), 1.24)
    }
    const massif = Math.max(
      ridge(-1060, 670, 590, 1510, 0.42, 785),
      ridge(-1410, -695, 620, 1200, -0.17, 550),
      ridge(210, 1460, 1390, 730, 0.18, 1020),
      ridge(815, 1080, 710, 590, -0.33, 812),
      ridge(1480, 430, 598, 1340, 0.21, 760),
      ridge(-736, 1580, 700, 810, 0.1, 813),
      ridge(186, -1740, 1620, 612, -0.14, 636),
      ridge(1770, -1310, 845, 637, -0.22, 653),
    )
    let crag = 0,
      amp = 1,
      f = 1 / 356
    for (let i = 0; i < 6; i++) {
      const a = n((x * 0.7 + u * 0.3) * f + 4.3, (z * 0.7 + v * 0.3) * f + 7.3)
      crag += amp * (0.302 - Math.abs(a))
      amp *= 0.512
      f *= 2.09
    }
    const flank = smooth(250, 890, coast)
    const mountain = massif * (0.485 + crag * 0.276) + (37 + 72 * crag + 38 * n(x / 262, z / 289)) * flank
    let height = low + smooth(43, 291, coast) * Math.max(0, mountain)
    height += (0.38 + 1.2 * shelf) * n(x / 26, z / 29) + 0.28 * n(x / 10, z / 11)
    // A sunlit shoulder above the south beach and two broad landing meadows.
    const r = Math.hypot(x - START.x, z - START.z)
    height = mix(
      height,
      77 - 0.29 * (z - START.z) + 0.065 * (x - START.x) + 1.7 * n(x / 58, z / 60),
      1 - smooth(48, 162, r),
    )
    for (const [a, b, y] of [
      [-646, -815, 62],
      [771, -162, 47],
    ]) {
      height = mix(height, y + 0.64 * n(x / 88, z / 72), 1 - smooth(77, 225, Math.hypot(x - a, z - b)))
    }
    height = mix(74.3, height, smooth(6.1, 13.4, Math.hypot(x - APRON.x, z - APRON.z)))
    return height
  }
}

// Each working height buffer can own a sparse refinement. Generated arrays
// (including the solar worker copy) remain plain transferable Float32Arrays.
export interface Refinement {
  readonly topology: number
  refined(x: number, z: number): boolean
  sample(x: number, z: number, gradient?: { slope2: number }): number
}
export const refinements = new WeakMap<Float32Array, Refinement>()
export function ground(h: Float32Array, x: number, z: number, gradient?: { slope2: number }) {
  const fine = refinements.get(h)
  if (fine?.refined(x, z)) return fine.sample(x, z, gradient)
  return coarse(h, x, z, gradient)
}

// Match the diagonal used by the highest detail terrain, including at the +X/+Z edge.
export function coarse(h: Float32Array, x: number, z: number, gradient?: { slope2: number }) {
  const u = clamp((x + HALF) / STEP, 0, SIZE - 1),
    v = clamp((z + HALF) / STEP, 0, SIZE - 1)
  const i = Math.min(SIZE - 2, Math.floor(u)),
    j = Math.min(SIZE - 2, Math.floor(v))
  const a = i + j * SIZE,
    s = u - i,
    t = v - j
  if (gradient) {
    const corner = s + t <= 1 ? h[a] : h[a + SIZE + 1]
    gradient.slope2 = ((h[a + 1] - corner) ** 2 + (h[a + SIZE] - corner) ** 2) / (STEP * STEP)
  }
  return s + t <= 1
    ? h[a] + s * (h[a + 1] - h[a]) + t * (h[a + SIZE] - h[a])
    : h[a + SIZE + 1] + (1 - s) * (h[a + SIZE] - h[a + SIZE + 1]) + (1 - t) * (h[a + 1] - h[a + SIZE + 1])
}
export function slope(h: Float32Array, x: number, z: number) {
  return Math.hypot(ground(h, x + 3, z) - ground(h, x - 3, z), ground(h, x, z + 3) - ground(h, x, z - 3)) / 6
}
