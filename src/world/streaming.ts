import { HALF, SIZE, STEP, TILE } from './field.ts'
import { keels } from './island.ts'
import { gridLayout } from './mesh.ts'

// Reuse the reference triangulation (including its stitched edges). Only
// intact grid tiles qualify. Edited tiles and the rim use the general mesher.
const layouts = new Map<number, { offsets: Uint16Array; top: Uint16Array; both: Uint16Array }>()
function layout(level: number) {
  const cached = layouts.get(level)
  if (cached) return cached
  const { positions, indices } = gridLayout(level)
  const count = positions.length / 3
  const offsets = new Uint16Array(count * 2)
  for (let i = 0; i < count; i++) {
    offsets[2 * i] = positions[3 * i]
    offsets[2 * i + 1] = positions[3 * i + 2]
  }
  const top = new Uint16Array(indices)
  const both = new Uint16Array(top.length * 2)
  both.set(top)
  for (let i = 0; i < top.length; i += 3) {
    both[i + top.length] = count + top[i]
    both[i + 1 + top.length] = count + top[i + 2]
    both[i + 2 + top.length] = count + top[i + 1]
  }
  const value = { offsets, top, both }
  layouts.set(level, value)
  return value
}

export function gridTile(h: Float32Array, x: number, z: number, level: number) {
  const { offsets, top, both } = layout(level)
  const keel = keels.get(h)
  const count = offsets.length / 2
  const positions = new Float32Array(count * (keel ? 6 : 3))
  const normals = new Float32Array(positions.length)
  for (let layer = 0; layer < (keel ? 2 : 1); layer++) {
    const field = layer ? keel! : h
    for (let i = 0; i < count; i++) {
      const px = x + offsets[2 * i],
        pz = z + offsets[2 * i + 1]
      const k = (px + HALF + (pz + HALF) * SIZE) / STEP
      if (!layer && keel && h[k] <= keel[k]) return undefined
      const j = (layer * count + i) * 3
      positions[j] = px
      positions[j + 1] = field[k]
      positions[j + 2] = pz
      const dx = field[px === -HALF ? k : k - 1] - field[px === HALF ? k : k + 1]
      const dz = field[pz === -HALF ? k : k - SIZE] - field[pz === HALF ? k : k + SIZE]
      const inv = (layer ? -1 : 1) / Math.sqrt(dx * dx + 4 * STEP * STEP + dz * dz)
      normals[j] = dx * inv
      normals[j + 1] = 2 * STEP * inv
      normals[j + 2] = dz * inv
    }
  }
  return { positions, normals, indices: keel ? both : top }
}

export function priority(
  dx: number,
  dz: number,
  distance: number,
  forwardX: number,
  forwardZ: number,
  upgrade: boolean,
) {
  // The nearest edge wins locally. Farther away, lead the camera and put
  // cosmetic downgrades behind upgrades. Recompute every frame on reversal.
  const alignment = (dx * forwardX + dz * forwardZ) / Math.max(1, Math.hypot(dx, dz))
  return distance * (1 - 0.38 * alignment) + (upgrade ? 0 : TILE * 2)
}
