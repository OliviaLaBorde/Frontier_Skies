import { column, origin, stride, width, type Mine } from './mine.ts'
import type { Bounds } from './field.ts'
import type { Plane } from '@babylonjs/core/Maths/math.plane'

export type Room = Bounds & { exits: { x: number; z: number; min: number; max: number }[] }

// Bound every possible opening by a whole cut column plus a metre.
// A single intersection is enough to restore the full outdoor scene.
export function hiddenExterior(room: Room, planes: Plane[]) {
  exits: for (const { x, z, min, max } of room.exits) {
    for (const { normal: n, d } of planes) {
      if (
        n.x * (n.x > 0 ? x + width : x) + n.z * (n.z > 0 ? z + width : z) + n.y * (n.y > 0 ? max : min) + d <
        -1
      )
        continue exits
    }
    return false
  }
  return true
}

// A section with a surface or underside cut can see out. Conservatively
// connect even diagonal neighbours and separate floors in the same column.
// Invalidated on every worker install. Never classify an unfinished edit.
export function enclosures(mine: Mine) {
  const cache = new Map<number, Room>()
  function find(id: number) {
    if (!mine.installed.has(id)) return null
    if (cache.has(id)) return cache.get(id)!
    const columns = new Set([id])
    const b: Room = { x0: Infinity, x1: -Infinity, z0: Infinity, z1: -Infinity, exits: [] }
    for (const key of columns) {
      const patch = mine.installed.get(key)!
      const { x, z } = origin(key)
      if (patch.surface || patch.underside) {
        const range = mine.columns.get(key)
        if (!range) return null
        b.exits.push({ x, z, ...range })
      }
      b.x0 = Math.min(x, b.x0)
      b.x1 = Math.max(x + width, b.x1)
      b.z0 = Math.min(z, b.z0)
      b.z1 = Math.max(z + width, b.z1)
      for (let i = -1; i <= 1; i++)
        for (let j = -1; j <= 1; j++) {
          const near = key + i + j * stride
          if (mine.installed.has(near)) columns.add(near)
        }
    }
    for (const key of columns) cache.set(key, b)
    return b
  }
  return {
    invalidate: () => cache.clear(),
    at(x: number, y: number, z: number) {
      const id = column(x, z),
        range = mine.columns.get(id)
      if (!range || y < range.min || y > range.max) return null
      const bounds = find(id)
      if (!bounds) return null
      const { floor, ceiling, solid } = mine.span(x, y, z)
      return !solid && Number.isFinite(ceiling) && floor >= range.min && ceiling <= range.max ? bounds : null
    },
  }
}
