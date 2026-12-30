import { hash, noise, smooth } from './noise.ts'

// Variants are a property of a root. Neither existing tree IDs nor the random
// stream for subsequent rocks and plants depend on the canopy chosen here.
export const species = ['Crown Spire', 'Veil Tree', 'Helix Pine', 'Lantern Tree'] as const
// Center height and two radii in units of tree height for the clearing ray.
export const crownProfiles = [
  { center: 0.797, width: 0.316, vertical: 0.185 },
  { center: 0.667, width: 0.235, vertical: 0.33 },
  { center: 0.6, width: 0.16, vertical: 0.41 },
  { center: 0.72, width: 0.29, vertical: 0.27 },
] as const

export function groveSpecies(seed: number) {
  const grove = noise(seed + 6329)
  return (x: number, y: number, z: number) => {
    const exposure = grove(x / 175, z / 170)
    const wet = grove(x / 74 + 9, z / 92)
    const roll = hash(Math.round(x * 16), Math.round(z * 16), seed + 4321) / 4294967296
    const shore = 1 - smooth(9, 40, y)
    const ridge = smooth(102, 212, y + exposure * 61)
    if (roll < 0.035 + 0.72 * shore + 0.19 * smooth(0.33, 0.67, wet)) return 3
    if (roll > 1 - (0.045 + 0.79 * ridge + 0.26 * smooth(0.32, 0.72, exposure))) return 2
    return wet * 0.63 + exposure * 0.35 + (roll - 0.5) * 0.67 > -0.035 ? 1 : 0
  }
}
