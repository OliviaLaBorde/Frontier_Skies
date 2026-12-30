import { HALF, ground, slope } from './field.ts'
import { noise, smooth, clamp } from './noise.ts'
import { lakeBasin } from './island.ts'

// One texel per 16 m. The four channels are Ember, Glass, Violet and Marsh.
// The remaining weight is Viridian. Snow and underside are vertical layers.
export const span = 257
export const habitats = [
  'Viridian Expanse',
  'Ember Fields',
  'Glasslands',
  'Violet Highlands',
  'Luminous Marsh',
  'Bleached Peaks',
  'The Undergrowth',
] as const
export type HabitatSite = { x: number; z: number; altitude: number; label: string }
export type HabitatMap = { data: Uint8Array; sites: HabitatSite[] }
const centres = [
  [-240, -624],
  [-656, -816],
  [768, -160],
  [-896, 352],
  [-480, -352],
  [192, 1344],
  [-464, -1216],
]

export function createHabitats(h: Float32Array, keel: Float32Array, seed: number): HabitatMap {
  const data = new Uint8Array(span * span * 4)
  const n = noise(seed + 6301),
    ash = noise(seed + 4781)
  const sites: HabitatSite[] = [],
    best = centres.map(() => -Infinity)
  for (let j = 0; j < span; j++)
    for (let i = 0; i < span; i++) {
      const x = i * 16 - HALF,
        z = j * 16 - HALF,
        y = ground(h, x, z),
        bottom = ground(keel, x, z)
      if (y <= bottom) continue
      const grade = slope(h, x, z)
      const heat = ash(x / 342, z / 387) + 0.23 * ash(x / 74, z / 82)
      const damp = n(x / 226, z / 212) + 0.31 * n(x / 63, z / 67)
      const exposure = clamp(grade * 0.74 + 0.41 * heat)
      const low = smooth(267, 94, y)
      const shore = lakeBasin(x, z) ? smooth(39, 6, y - 11 * damp + 7 * exposure) : 0
      const thermal = Math.min(Math.hypot(x + 670, z + 880), Math.hypot(x - 564, z - 656))
      const glass = Math.min(Math.hypot(x - 820, z + 153), Math.hypot(x + 1176, z - 185))
      const upland = Math.min(Math.hypot(x + 949, z - 378), Math.hypot(x - 1063, z - 681))
      const wet = shore * smooth(1.12, 0.41, grade)
      const salt =
        Math.max(smooth(376, 181, glass - 113 * damp + 53 * exposure) * low, bottom > -70 ? 1 : 0) * (1 - wet)
      const red = smooth(461, 183, thermal - 164 * heat + 72 * damp) * smooth(375, 165, y) * (1 - wet - salt)
      const violet =
        Math.max(smooth(107, 221, y + 61 * damp + 44 * exposure), smooth(389, 156, upland + 83 * heat)) *
        (1 - wet - salt - red)
      const weights = [1 - salt - red - wet - violet, red, salt, violet, wet]
      for (let c = 0; c < 4; c++) data[4 * (j * span + i) + c] = Math.round(weights[c + 1] * 255)
      if (bottom > -98) continue
      for (let c = 0; c < centres.length; c++) {
        const [cx, cz] = centres[c],
          d = Math.hypot(x - cx, z - cz)
        if (c === 6) {
          if (bottom > -160 || y - bottom < 65 || Math.hypot(x + 236, z + 1350) < 146) continue
        } else if (c === 5 ? y < 320 : y < 2 || y > 314) continue
        if (c === 3 && (y > 221 || y < 80)) continue
        const s = c === 6 ? slope(keel, x, z) : grade
        const score =
          (c === 5 ? clamp((y - 320) / 164) : c === 6 ? 1 : weights[c]) * 4 - d * 0.0028 - 0.71 * s
        if (score <= best[c]) continue
        if (c === 3 || c === 6) {
          const sheet = c === 6 ? keel : h,
            here = c === 6 ? bottom : y
          if (
            [
              [32, 0],
              [0, 32],
              [-32, 0],
              [0, -32],
            ].some(([dx, dz]) => Math.abs(ground(sheet, x + dx, z + dz) - here) > 12)
          )
            continue
        }
        best[c] = score
        sites[c] = { label: habitats[c], x, z, altitude: Math.round(c === 6 ? bottom - 24 : y) }
      }
    }
  return { sites, data }
}
export function cellAt(x: number, z: number) {
  return (
    (clamp(Math.round((x + HALF) / 16), 0, span - 1) +
      span * clamp(Math.round((z + HALF) / 16), 0, span - 1)) *
    4
  )
}

export function habitatName(map: HabitatMap, x: number, y: number, z: number, top: number, base: number) {
  if (base >= top) return 'Open sky'
  if (y <= base + 0.1) return habitats[6]
  if (top > 327) return habitats[5]
  const k = cellAt(x, z)
  let rest = 255,
    idx = 0,
    max = 0
  for (let c = 0; c < 4; c++) {
    const v = map.data[k + c]
    rest -= v
    if (v > max) {
      idx = c + 1
      max = v
    }
  }
  return habitats[max > rest ? idx : 0]
}
