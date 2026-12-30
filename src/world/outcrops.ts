import { ground } from './field.ts'
import { hash, random } from './noise.ts'
import { siteGrade, limits, supported } from './ecology.ts'
import type { Reef } from './reefs.ts'
import type { Feature } from '../terraform/landscape.ts'

export type Outcrop = Feature & { mineral: 'basalt' | 'crystal' }

// Large interlocking growths stand on the detached terraces. Store them as
// ordinary removable rocks. The original boulders retain their footprints.
export function outcrops(h: Float32Array, keel: Float32Array, reefs: Reef[], seed: number) {
  const result: Outcrop[] = []
  // A planar common lip can pass the grade test but has no solid rock.
  const air = (x: number, z: number) => ground(h, x, z) - ground(keel, x, z) < 0.5
  function add(x: number, z: number, radius: number, height: number, angle: number, crystal: boolean) {
    const y = ground(h, x, z)
    if (siteGrade(h, x, z) >= limits.Rocks || !supported(h, x, z, y, radius * 0.86, limits.Rocks, air))
      return false
    result.push({ x, z, y, radius, height, angle, kind: 'Rocks', mineral: crystal ? 'crystal' : 'basalt' })
    return true
  }
  // Stay clear of the craft, skids and pilot entry paths at the overlook.
  for (const [x, z, r, h, kind] of [
    [-635, -1398, 1.85, 4.9, 1],
    [-638, -1396, 1.32, 2.45, 0],
    [-634, -1401, 1.11, 1.85, 1],
    [-603, -1407, 1.84, 4.34, 1],
    [-600, -1408, 1.65, 2.34, 0],
    [-602, -1405, 1.02, 2.53, 1],
    [-605, -1408, 1.06, 1.68, 0],
  ]) {
    add(x, z, r, h, x * 0.13, !!kind)
  }
  for (const { x, z, radius: r, pad } of reefs) {
    const rng = random(hash(x, z, seed + 4012))
    if (r < 32 && rng() < 0.53) continue
    const theta = rng() * 6.28
    const start = result.length
    for (let j = 0; j < r * 2.7; j++) {
      if (result.length - start >= (r < 32 ? 2 : r < 46 ? 5 : 32)) break
      const a = theta + (rng() - 0.5) * (j < r ? 2.8 : 6.28)
      const size = Math.min(5.6, r * (0.035 + 0.063 * rng()))
      const d = Math.max(pad + size + 2, r * (0.28 + 0.43 * rng()))
      const px = x + Math.cos(a) * d,
        pz = z + Math.sin(a) * d
      if (d + size > r * 0.68) continue
      let clear = true
      for (let k = start; k < result.length; k++) {
        const other = result[k]
        if (Math.hypot(other.x - px, other.z - pz) < (other.radius + size) * 0.83) {
          clear = false
          break
        }
      }
      if (!clear) continue
      const crystal = j < 3 || rng() < 0.24
      const height = size * (crystal ? 2.83 + 3.51 * rng() : 1.08 + 2.04 * rng())
      add(px, pz, size, height, theta + 0.8 * rng(), crystal)
    }
  }
  return result
}
