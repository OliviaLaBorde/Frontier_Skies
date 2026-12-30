import type { Plane } from '@babylonjs/core/Maths/math.plane'
import { HALF, SIZE, STEP } from '../world/field.ts'

// Match basin() in lighting.glsl. A visible water pixel must be inside a
// basin and use at least one red texel <= .54. Include a full filter tap
// outside the cell on every edge, even where an edit straddles a seam.
const span = 64
export function lakeCoverage(cover: Uint8Array, lakes?: readonly { x: number; z: number; radius: number }[]) {
  const zones = lakes?.map((l) => ({ ...l, radius: l.radius + 62 })) ?? [
    { x: 0, z: 0, radius: 940 },
    { x: 1120, z: -693, radius: 260 },
  ]
  const positions: number[] = [],
    normals: number[] = [],
    indices: number[] = []
  function wet(x: number, z: number) {
    for (let j = z - STEP; j <= z + span + STEP; j += STEP)
      for (let i = x - STEP; i <= x + span + STEP; i += STEP) {
        if (i < -HALF || j < -HALF || i > HALF || j > HALF) continue
        if (cover[(4 * (i + HALF + (j + HALF) * SIZE)) / STEP] <= 138) return true
      }
    return false
  }
  for (let z = -HALF; z < HALF; z += span)
    for (let x = -HALF; x < HALF; x += span) {
      if (
        !zones.some(
          (l) =>
            (x + span / 2 - l.x) ** 2 + (z + span / 2 - l.z) ** 2 <= (l.radius + span * Math.SQRT1_2) ** 2,
        )
      )
        continue
      if (!wet(x, z)) continue
      const i = positions.length / 3
      positions.push(x, 0, z, x + span, 0, z, x, 0, z + span, x + span, 0, z + span)
      normals.push(0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1, 0)
      indices.push(i, i + 2, i + 1, i + 1, i + 2, i + 3)
    }
  function visible(planes: Plane[]) {
    cells: for (let i = 0; i < positions.length; i += 12) {
      const x = positions[i],
        z = positions[i + 2]
      for (const { normal: n, d } of planes) {
        if (n.x * (n.x > 0 ? x + span : x) + n.z * (n.z > 0 ? z + span : z) + d < -1) continue cells
      }
      return true
    }
    return false
  }
  return { positions, normals, indices, visible }
}
