import { width, height, type Subsurface } from '../living/subsurface.ts'
import type { Bricks } from '../terraform/lumen.ts'

const plane = width * width,
  count = plane * height
const adjacent = [1, -1, width, -width, plane, -plane]

// Reuse the one-metre rock/air field. Carry the four pigment intensities
// through nearby air, never through a solid probe. The working set is bounded
// by the existing cave grid even if an entire world has been painted.
export function spillField() {
  const pixels = new Uint8Array(count * 4)
  const packed = new Uint8Array(2048 * 128 * 4)
  const queue = new Int32Array(count)
  const active = new Uint8Array(count)
  return function diffuse(grid: Subsurface, bricks: Bricks) {
    const { origin: o, pixels: rock } = grid
    let used = 0
    pixels.fill(0)
    active.fill(0)
    for (const [key, block] of bricks) {
      const x = ((key % 2048) - 1024) * 3.5 - o.x
      const z = ((Math.floor(key / 2048) % 2048) - 1024) * 3.5 - o.z
      const y = (Math.floor(key / 4194304) - 1024) * 3.5 - o.y
      if (x < -4 || x >= width || y < -4 || y >= height || z < -4 || z >= width) continue
      for (let i = 0; i < 512; i++) {
        const u = Math.round(x + (i & 7) * 0.5),
          v = Math.round(y + (i >> 6) * 0.5),
          w = Math.round(z + ((i >> 3) & 7) * 0.5)
        if (u < 1 || u >= width - 1 || w < 1 || w >= width - 1 || v < 1 || v >= height - 1) continue
        const cell = u + w * width + v * plane
        if (rock[cell * 4 + 2]) continue
        for (let k = 0; k < 4; k++) {
          const value = block[i * 4 + k]
          if (value <= pixels[cell * 4 + k]) continue
          pixels[cell * 4 + k] = value
          if (!active[cell]) {
            active[cell] = 1
            queue[used++] = cell
          }
        }
      }
    }
    if (!used) return
    // Process shells from the painted cells out. At most one queue entry
    // per cell. Leave a zero border around the volume.
    let start = 0
    for (let ring = 0; ring < 8 && start < used; ring++) {
      const end = used
      for (; start < end; start++) {
        const cell = queue[start]
        for (const step of adjacent) {
          const n = cell + step
          if (
            rock[n * 4 + 2] ||
            n < plane ||
            n >= count - plane ||
            n % width === 0 ||
            n % width === width - 1 ||
            n % plane < width ||
            n % plane >= plane - width
          )
            continue
          if (!active[n]) {
            active[n] = 1
            queue[used++] = n
          }
          for (let c = 0; c < 4; c++) {
            const value = Math.round(pixels[cell * 4 + c] * 0.68)
            if (value > pixels[n * 4 + c]) pixels[n * 4 + c] = value
          }
        }
      }
    }
    for (let y = 0; y < height; y++)
      for (let z = 0; z < width; z++) {
        const first = (y * plane + z * width) * 4
        packed.set(
          pixels.subarray(first, first + width * 4),
          ((y >> 5) * width + z) * 2048 * 4 + (y % 32) * width * 4,
        )
      }
    return packed
  }
}
