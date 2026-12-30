import { ground, slope } from './field.ts'
import { shelf, rimApron } from './island.ts'
import { hash, random, noise } from './noise.ts'
import type { Feature } from '../terraform/landscape.ts'

// Separate stream and jittered 12 m cells on the lower surface.
// Reserve the hangar approach and orbital apron descent corridor.
export function hangingSites(seed: number, top: Float32Array, base: Float32Array) {
  const shelter = noise(seed + 3281)
  return (cx: number, cz: number) => {
    const result: Feature[] = []
    for (let j = cz - 9; j <= cz + 9; j++)
      for (let i = cx - 9; i <= cx + 9; i++) {
        const rng = random(hash(i, j, seed + 2171))
        const x = (i + 0.14 + 0.72 * rng()) * 12,
          z = (j + 0.14 + 0.72 * rng()) * 12
        if (
          Math.max(Math.abs(x), Math.abs(z)) > 2010 ||
          Math.hypot(x - shelf.x, z - shelf.z) < 127 ||
          (Math.abs(x - rimApron.x) < 92 && z < -1250)
        )
          continue
        const ceiling = ground(base, x, z)
        if (ceiling > -120 || ground(top, x, z) - ceiling < 48 || slope(base, x, z) > 1.36) continue
        const patch = shelter(x / 95, z / 98) + 0.31 * shelter(x / 25, z / 27)
        if (rng() > 0.48 + 0.97 * patch) continue
        const height = 4 + 11 * rng() ** 1.6
        result.push({
          kind: 'Shrubs',
          hanging: true,
          x,
          z,
          y: ceiling - height,
          radius: 1.29 + height * 0.154,
          height,
          angle: rng() * Math.PI * 2,
        })
      }
    return result
  }
}
