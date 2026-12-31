import type { Scene } from '@babylonjs/core/scene'
import type { ShaderMaterial } from '@babylonjs/core/Materials/shaderMaterial'
import type { XYZ } from './parts'
import { Geometry } from '../render/geometry'

// Keep each leaf's local geometry and animation independent. Only the
// cell's moving stream is uploaded, once per frame when something moves.
export function panels(g: Geometry, pending: Set<() => void>) {
  let positions: Float32Array, normals: Float32Array, localNormals: Float32Array
  let flush: () => void
  function add(leaf: Geometry) {
    const start = g.positions.length
    for (const i of leaf.indices) g.indices.push(start / 3 + i)
    for (const field of ['positions', 'colors', 'uvs'] as const) for (const n of leaf[field]) g[field].push(n)
    const end = g.positions.length
    return (v: XYZ, angle: number, sx: number, sy: number) => {
      const c = Math.cos(angle),
        s = Math.sin(angle)
      const visible = sx * sy > 0.001 ? 1 : 0
      for (let i = start; i < end; i += 3) {
        const x = g.positions[i] * sx,
          z = g.positions[i + 2]
        positions[i] = v.x + visible * (c * x + s * z)
        positions[i + 1] = v.y + visible * sy * g.positions[i + 1]
        positions[i + 2] = v.z + visible * (c * z - s * x)
        const nx = localNormals[i] * sx,
          nz = localNormals[i + 2]
        normals[i] = c * nx + s * nz
        normals[i + 1] = localNormals[i + 1] * sy
        normals[i + 2] = c * nz - s * nx
      }
      pending.add(flush)
    }
  }
  function create(name: string, scene: Scene, material: ShaderMaterial) {
    if (!g.indices.length) return
    const mesh = g.mesh(name, scene, material, true)
    // The jambs keep their world coordinates. Only the leaf ranges are local.
    positions = new Float32Array(g.positions)
    localNormals = new Float32Array(mesh.getVerticesData('normal')!)
    normals = localNormals.slice()
    flush = () => {
      mesh.updateVerticesData('position', positions, true)
      mesh.updateVerticesData('normal', normals)
    }
    return mesh
  }
  return { add, create }
}
export type MovePanel = ReturnType<ReturnType<typeof panels>['add']>
