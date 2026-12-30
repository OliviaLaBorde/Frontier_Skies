import { column, type Mine } from './mine.ts'
import type { Explorer } from '../sim/explorer.ts'
import type { Target } from './field.ts'
const footprint = [
  [0, 0],
  [0.265, 0],
  [-0.265, 0],
  [0, 0.265],
  [0, -0.265],
  [0.19, 0.19],
  [-0.19, 0.19],
  [0.19, -0.19],
  [-0.19, -0.19],
]
export function clearance(mine: Mine, x: number, y: number, z: number) {
  let floor = -Infinity,
    ceiling = Infinity,
    solid = false
  for (const [dx, dz] of footprint) {
    const span = mine.span(x + dx, y, z + dz)
    floor = Math.max(floor, span.floor)
    ceiling = Math.min(ceiling, span.ceiling)
    solid ||= span.solid
  }
  return { floor, ceiling, solid }
}
export function fits(mine: Mine, p: Explorer) {
  if (p.airborne) return true
  const { floor, ceiling, solid } = clearance(mine, p.x, p.y - 0.79, p.z)
  return !solid && floor <= p.y - 1.3 && ceiling >= p.y + 0.055
}
export function underground(mine: Mine, p: Target) {
  return mine.columns.has(column(p.x, p.z)) && isFinite(mine.span(p.x, p.y, p.z).ceiling)
}
// Resolve each horizontal axis independently to slide along the rock. Use
// last tick's waist height to stay in the same air interval during a jump.
export function constrain(mine: Mine, p: Explorer, old: Target, eye: number) {
  const near = footprint.some(([dx, dz]) => mine.columns.has(column(p.x + dx * 1.5, p.z + dz * 1.5)))
  if (!near && !mine.keel) return
  const waist = old.y - eye + 0.9
  function allowed(x: number, z: number) {
    const a = clearance(mine, x, waist, z)
    return (
      !a.solid &&
      a.floor <= old.y - eye + 0.45 &&
      a.ceiling >= old.y + 0.055 &&
      a.ceiling - a.floor >= eye + 0.085
    )
  }
  if (!allowed(p.x, p.z)) {
    const x = p.x,
      z = p.z
    if (allowed(x, old.z)) {
      p.z = old.z
      p.vz = 0
    } else if (allowed(old.x, z)) {
      p.x = old.x
      p.vx = 0
    } else {
      p.x = old.x
      p.z = old.z
      p.vx = p.vz = 0
    }
  }
  const { floor, ceiling } = clearance(mine, p.x, waist, p.z)
  if (p.y > ceiling - 0.085) {
    p.y = ceiling - 0.085
    p.vy = Math.min(0, p.vy)
  }
  return floor
}
