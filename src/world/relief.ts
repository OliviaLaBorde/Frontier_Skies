import type { Bounds } from '../terraform/field.ts'
import { HALF, SIZE, STEP, refinements, type Region } from './field.ts'
import { clamp } from './noise.ts'

// Retain the complete 4 m surface normals and concavity under coarse geometry.
export function relief(heights: Float32Array) {
  const texels = new Uint8Array(4 * heights.length)
  raster(heights, texels, 0, 0, SIZE - 1, SIZE - 1)
  return texels
}
function raster(heights: Float32Array, texels: Uint8Array, x0: number, z0: number, x1: number, z1: number) {
  for (let j = z0; j <= z1; j++)
    for (let i = x0; i <= x1; i++) {
      const k = i + j * SIZE
      const x = heights[k - (i > 0 ? 1 : 0)] - heights[k + (i < SIZE - 1 ? 1 : 0)]
      const z = heights[k - (j > 0 ? SIZE : 0)] - heights[k + (j < SIZE - 1 ? SIZE : 0)]
      const len = Math.sqrt(x * x + z * z + 4 * STEP * STEP)
      texels[k * 4] = 127.5 + (127.5 * x) / len
      texels[k * 4 + 1] = 127.5 + (127.5 * z) / len
      let valley = 0
      for (let r = 2; r <= 32; r *= 2) {
        const h = heights[k]
        const dx = heights[k - Math.min(i, r)] + heights[k + Math.min(SIZE - 1 - i, r)] - 2 * h
        const dz = heights[k - Math.min(j, r) * SIZE] + heights[k + Math.min(SIZE - 1 - j, r) * SIZE] - 2 * h
        valley += clamp((dx + dz) / (4 * r * STEP), -0.2, 0.55)
      }
      texels[k * 4 + 2] = clamp(0.82 - 0.33 * valley) * 255
      if (!refinements.has(heights)) texels[k * 4 + 3] = 255
    }
}
export function refreshRelief(region: Region, b?: Bounds) {
  const lo = (x: number) => Math.max(0, Math.floor((x + HALF) / STEP) - 2)
  const hi = (x: number) => Math.min(SIZE - 1, Math.ceil((x + HALF) / STEP) + 2)
  const x0 = b ? lo(b.x0) : 0,
    x1 = b ? hi(b.x1) : SIZE - 1,
    z0 = b ? lo(b.z0) : 0,
    z1 = b ? hi(b.z1) : SIZE - 1
  const { heights, cover, relief } = region
  const fine = refinements.get(heights)
  raster(
    heights,
    relief,
    Math.max(x0 - 32, 0),
    Math.max(z0 - 32, 0),
    Math.min(SIZE - 1, x1 + 32),
    Math.min(SIZE - 1, z1 + 32),
  )
  for (let j = z0; j <= z1; j++)
    for (let i = x0; i <= x1; i++) {
      const k = i + SIZE * j,
        x = i * STEP - HALF,
        z = j * STEP - HALF
      cover[k * 4] = clamp(0.5 + heights[k] / 64) * 255
      relief[k * 4 + 3] =
        fine &&
        (fine.refined(x, z) || fine.refined(x - 1, z) || fine.refined(x, z - 1) || fine.refined(x - 1, z - 1))
          ? 0
          : 255
    }
}
