import { cellAt, type HabitatMap } from './habitats.ts'
import { hash, noise, smooth } from './noise.ts'

// Variants are a property of a root. Neither existing tree IDs nor the random
// stream for subsequent rocks and plants depend on the canopy chosen here.
export const species = [
  'Crown Spire',
  'Veil Tree',
  'Helix Pine',
  'Lantern Tree',
  'Ironwood',
  'Sail Tree',
] as const
// Center height and two radii in units of tree height for the clearing ray.
export const crownProfiles = [
  { center: 0.797, width: 0.316, vertical: 0.185 },
  { center: 0.667, width: 0.235, vertical: 0.33 },
  { center: 0.6, width: 0.16, vertical: 0.41 },
  { center: 0.72, width: 0.29, vertical: 0.27 },
  { center: 0.77, width: 0.291, vertical: 0.23 },
  { center: 0.68, width: 0.24, vertical: 0.32 },
] as const

export function groveSpecies(seed: number, map?: HabitatMap) {
  const grove = noise(seed + 6329)
  return (x: number, y: number, z: number) => {
    const exposure = grove(x / 175, z / 170)
    const wet = grove(x / 74 + 9, z / 92)
    const roll = hash(Math.round(x * 16), Math.round(z * 16), seed + 4321) / 4294967296
    if (map) {
      const k = cellAt(x, z)
      const iron = map.data[k + 2] / 255
      const sail = (map.data[k] + map.data[k + 1]) / 255
      const chance = hash(Math.floor(32 * x), Math.floor(32 * z), seed + 15733) / 4294967296
      // Keep the habitat roll independent. Reusing its lower 41% would
      // remove almost all ordinary Ironwoods from most world types.
      if (
        map.dominant !== undefined &&
        map.data[k + 3] < 180 &&
        hash(Math.floor(32 * x), Math.floor(32 * z), seed + 46291) / 4294967296 < 0.41
      )
        return map.dominant
      if (chance < iron * 0.28 + (1 - sail) * (1 - map.data[k + 3] / 255) * 0.095 * smooth(-0.17, 0.42, wet))
        return 4
      if (chance > 1 - sail * 0.58 - 0.09 * iron) return 5
    }
    const shore = 1 - smooth(9, 40, y)
    const ridge = smooth(102, 212, y + exposure * 61)
    if (roll < 0.035 + 0.72 * shore + 0.19 * smooth(0.33, 0.67, wet)) return 3
    if (roll > 1 - (0.045 + 0.79 * ridge + 0.26 * smooth(0.32, 0.72, exposure))) return 2
    return wet * 0.63 + exposure * 0.35 + (roll - 0.5) * 0.67 > -0.035 ? 1 : 0
  }
}
