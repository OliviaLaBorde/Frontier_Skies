import type { Structures } from '../build/structures.ts'
import { type XYZ, rayBox } from '../build/parts.ts'

// Retract along the actual camera boom, including the portion through
// an open doorway. A top-down surface query would see the mountain roof.
export function cameraReach(site: Structures | undefined, a: XYZ, b: XYZ) {
  if (!site) return 1
  const d = { x: b.x - a.x, y: b.y - a.y, z: b.z - a.z }
  const length = Math.hypot(d.x, d.y, d.z)
  if (length < 0.001) return 1
  let t = 1
  for (const { boxes } of site.near(a.x, a.z, length))
    for (const box of boxes) t = Math.min(t, rayBox(a, d, box) - 0.22 / length)
  for (const { boxes } of site.scenery(a.x, a.z, length))
    for (const box of boxes) t = Math.min(t, rayBox(a, d, box) - 0.22 / length)
  const mine = site.mine
  if (mine?.columns.size || mine?.keel) {
    for (let i = 0.22 / length; i < t; i += 0.22 / length)
      if (mine.value(a.x + i * d.x, a.y + i * d.y, a.z + i * d.z) < 0.28) {
        t = i - 0.22 / length
        break
      }
  }
  return Math.max(0, t)
}
