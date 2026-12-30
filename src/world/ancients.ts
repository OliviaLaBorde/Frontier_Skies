import { specimen } from '../render/specimens.ts'
import type { Block } from '../build/parts.ts'
import type { Formation } from './formation.ts'

// Sample the very same wood splines as the renderer. Keep leaves soft.
// Each protected tree is an immutable scenery entry to the aircraft,
// construction tools and pedestrian collision queries.
export function ancientSites(plan: Formation) {
  const features = plan.ancients.map((t) => ({ ...t, ancient: true, boxes: [] as Block[] }))
  specimen(4, false, (path, radii) => {
    for (const { x, y, z, height: h, boxes } of features) {
      for (let i = 1; i < path.length; i++) {
        const a = path[i - 1],
          b = path[i]
        const dx = h * (b[0] - a[0]),
          dy = h * (b[1] - a[1]),
          dz = h * (b[2] - a[2])
        const steps = Math.max(
          1,
          Math.ceil(Math.max(Math.abs(dx), Math.abs(dz)) / 1.75),
          Math.ceil(Math.abs(dy) / 3),
        )
        for (let j = 0; j < steps; j++) {
          const t = (j + 0.5) / steps
          const diameter = 2 * h * (radii[i - 1] * (1 - t) + radii[i] * t)
          boxes.push({
            x: x + h * a[0] + dx * t,
            y: y + h * a[1] + dy * t,
            z: z + h * a[2] + dz * t,
            w: diameter + Math.abs(dx) / steps,
            h: diameter + Math.abs(dy) / steps,
            d: diameter + Math.abs(dz) / steps,
          })
        }
      }
    }
  })
  return features
}
