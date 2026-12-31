import type { Subsurface } from './subsurface.ts'
import type { Structures } from '../build/structures.ts'
import { slab, cover, covers } from '../build/parts.ts'

// 256² RGBA texture centred at the returned origin. R and G encode the
// highest intercept in 1/32 m increments with a 128 m bias.
export function rainCover(
  data: Uint8Array,
  roof: { x: number; z: number },
  x: number,
  z: number,
  grid: Subsurface,
  site: Structures,
) {
  // A pair of adjacent texels straddles each rock sample.
  roof.x = grid.active ? Math.round(2 * x) * 0.5 - 0.25 : Math.round(4 * x) / 4
  roof.z = grid.active ? Math.round(2 * z) * 0.5 - 0.25 : Math.round(4 * z) / 4
  data.fill(0)
  // Store the highest rock crossing in the same map as built roofs.
  // Rain stays visible beyond a portal even with the listener under cover.
  if (grid.active) {
    const x0 = Math.round(roof.x * 2) - 64,
      z0 = Math.round(roof.z * 2) - 64
    for (let j = 0; j < 128; j++)
      for (let i = 0; i < 128; i++) {
        const h = Math.round((grid.mine.skyHeight(x0 + i, z0 + j) + 128) * 32)
        const a = 8 * (i + j * 256)
        data[a] = data[a + 4] = data[a + 1024] = data[a + 1028] = h >> 8
        data[a + 1] = data[a + 5] = data[a + 1025] = data[a + 1029] = h & 255
      }
  }
  for (const { part, boxes } of site.near(x, z, 34)) {
    if (
      !slab(part.kind) &&
      !cover(part.kind) &&
      part.kind !== 'eave' &&
      part.kind !== 'stairs' &&
      part.kind !== 'ramp'
    )
      continue
    for (const b of boxes) {
      const h = Math.round((b.y + b.h * 0.5 + 128) * 32)
      const x0 = (b.x - roof.x - b.w * 0.5 + 32) * 4,
        z0 = (b.z - roof.z - b.d * 0.5 + 32) * 4
      for (let j = Math.max(0, Math.round(z0)); j < Math.min(256, Math.round(z0 + b.d * 4)); j++)
        for (let i = Math.max(0, Math.round(x0)); i < Math.min(256, Math.round(x0 + b.w * 4)); i++) {
          if (b.axes && !covers(b, roof.x - 32 + (i + 0.5) / 4, roof.z - 32 + (j + 0.5) / 4)) continue
          const a = (i + 256 * j) * 4
          if (data[a] * 256 + data[a + 1] < h) {
            data[a] = h >> 8
            data[a + 1] = h & 255
          }
        }
    }
  }
}
