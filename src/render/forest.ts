import type { Plane } from '@babylonjs/core/Maths/math.plane'
import type { Vector3 } from '@babylonjs/core/Maths/math.vector'

// Tall crowns keep their branching silhouette a little longer than saplings.
// The exact extra distance also travels with the far card in world0.w.
export const canopyReach = (height: number) => Math.min(60, Math.max(26, height * 2.4))

type Draw = (data: Float32Array) => void

function visible(planes: Plane[], x: number, y: number, z: number, r: number) {
  for (const plane of planes) {
    const n = plane.normal
    if (n.x * x + n.y * y + n.z * z + plane.d < -r) return false
  }
  return true
}

// Re-evaluate membership from the actual camera, not the center of its
// scatter cell. The same packed prefix serves both views. Upload a species
// only when a root enters/leaves the view or changes representation.
export function treeViews(full: Draw, canopy: Draw) {
  let matrices = new Float32Array(0),
    near = new Float32Array(0),
    middle = new Float32Array(0)
  let membership = new Uint8Array(0)
  let count = 0,
    dirty = true
  return {
    stage(source: number[]) {
      if (source.length > matrices.length) {
        const capacity = Math.ceil(source.length / 64) * 80
        matrices = new Float32Array(capacity)
        near = new Float32Array(capacity)
        middle = new Float32Array(capacity)
        membership = new Uint8Array(capacity / 16)
      }
      matrices.set(source)
      count = source.length
      dirty = true
    },
    draw(p: Vector3, radius: number, main: Plane[], mirror?: Plane[]) {
      let changed = dirty
      let a = 0,
        b = 0
      for (let i = 0; i < count; i += 16) {
        const x = matrices[i + 12],
          y = matrices[i + 13],
          z = matrices[i + 14],
          h = matrices[i + 5]
        const d2 = (x - p.x) ** 2 + (y - p.y) ** 2 + (z - p.z) ** 2
        const extent = radius + matrices[i + 3]
        let type = 0
        if (d2 < extent * extent) {
          const center = y + 0.5 * h,
            r = h * 0.88 + 1
          if (visible(main, x, center, z, r) || (mirror && visible(mirror, x, center, z, r)))
            type = d2 < radius * radius ? 1 : 2
        }
        if (membership[i / 16] !== type) {
          membership[i / 16] = type
          changed = true
        }
      }
      if (!changed) return
      for (let i = 0; i < count; i += 16) {
        const type = membership[i / 16]
        if (!type) continue
        const into = type === 1 ? near : middle
        const offset = type === 1 ? a : b
        for (let j = 0; j < 16; j++) into[offset + j] = matrices[i + j]
        if (type === 1) a += 16
        else b += 16
      }
      full(near.subarray(0, a))
      canopy(middle.subarray(0, b))
      dirty = false
    },
  }
}
