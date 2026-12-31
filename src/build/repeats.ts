import type { Mesh } from '@babylonjs/core/Meshes/mesh'
import type { Scene } from '@babylonjs/core/scene'
import type { Environment } from '../render/environment'
import { Geometry } from '../render/geometry'
import { furnishing } from './furniture/inventory'
import { fitting } from './lighting/kit'
import { addressable, type LightRig } from './lighting/rig'
import { degrees, type Part } from './parts'
import { model } from './models'

type Materials = ReturnType<Environment['structureMaterials']>

// A handful of one-off items are cheaper in the surrounding solid batch.
// Bound instance groups spatially so a matching chair on another island
// never drags the whole set into view. Contact decals stay with the floor.
export function repeats(scene: Scene, materials: Materials, rig: LightRig) {
  const current = new Map<string, { parts: Part[]; mesh: Mesh }>()
  return (parts: Iterable<Part>) => {
    const groups = new Map<string, Part[]>()
    const included = new Set<Part>()
    for (const p of parts) {
      if (!furnishing(p.kind) && !fitting(p.kind)) continue
      const key = [
        Math.floor(p.x / 64),
        Math.floor(p.y / 32),
        Math.floor(p.z / 64),
        p.kind,
        p.finish,
        p.tint,
        p.outer,
        p.inner,
        p.smoked,
        p.digit,
      ].join('/')
      if (!groups.has(key)) groups.set(key, [])
      groups.get(key)!.push(p)
    }
    for (const [key, old] of current) {
      const next = groups.get(key)
      if (next && next.length === old.parts.length && next.every((p, i) => p === old.parts[i])) continue
      old.mesh.dispose()
      current.delete(key)
    }
    for (const [key, items] of groups) {
      if (items.length < 8) continue
      for (const p of items) included.add(p)
      if (current.has(key)) continue
      const first = items[0],
        light = addressable(first)
      const local = { ...first, x: 0, y: 0, z: 0, rot: 0, angle: 0, active: light || first.active }
      const g = new Geometry()
      model(g, g, local, () => 0)
      if (light) rig.tag(g, first, 0)
      const matrices = new Float32Array(items.length * 16)
      const palette = new Float32Array(items.length * 4)
      items.forEach((p, i) => {
        const angle = (degrees(p) * Math.PI) / 180,
          c = Math.cos(angle),
          s = Math.sin(angle)
        matrices.set([c, 0, -s, 0, 0, 1, 0, 0, s, 0, c, 0, p.x, p.y, p.z, 1], i * 16)
        if (light) palette.set(rig.lens(p), i * 4)
      })
      const mesh = g.mesh('repeated ' + key, scene, materials.solid)
      mesh.thinInstanceSetBuffer('instanceColor', palette, 4, true)
      mesh.thinInstanceSetBuffer('matrix', matrices, 16, true)
      mesh.freezeWorldMatrix()
      materials.attach(mesh)
      current.set(key, { parts: items, mesh })
    }
    return included
  }
}
