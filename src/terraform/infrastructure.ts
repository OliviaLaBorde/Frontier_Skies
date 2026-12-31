import { turn } from '../build/parts.ts'
import { frame, profile, stampAt, type Stamp } from './refine.ts'
import type { Mine } from './mine.ts'
import type { Target } from './field.ts'
import { boreCentre, boreRadius, foundationLift } from '../build/infrastructure/kit.ts'

export const cuts = ['Hangar', 'Passage', 'Bore'] as const
export type Cut = (typeof cuts)[number]
export function dimensions(cut: Cut) {
  const bay = cut === 'Hangar',
    round = cut === 'Bore'
  return {
    ...profile(),
    name: round ? ('Cylinder' as const) : ('Box' as const),
    align: 'Level' as const,
    radius: round ? boreRadius : bay ? 8 : 2.5,
    height: bay ? 9 : 5,
    length: bay ? 16 : 8,
  }
}
// Start one metre behind the pilot. A half-metre elevation grid and a
// shared deck datum keep mixed bores and box passages on one walking plane.
export function constructionCut(p: Target & { yaw: number }, cut: Cut, fill: boolean, follow = false) {
  const b = dimensions(cut)
  const yaw = follow ? Math.round((p.yaw * 180) / Math.PI) : Math.round(p.yaw / (Math.PI / 2)) * 90
  const basis = frame((yaw * Math.PI) / 180, 0)
  const floor = Math.round((p.y - 1.73) * 2) * 0.5
  const hit = {
    x: (follow ? p.x : Math.round(p.x)) - 0.5 * basis.axis.x,
    z: (follow ? p.z : Math.round(p.z)) - 0.5 * basis.axis.z,
    y: floor + (cut === 'Bore' ? boreCentre + foundationLift : 1.73),
  }
  const stamp = stampAt(hit, b, basis)
  stamp.fill = fill
  return stamp
}

// Tie optional construction guides to the existing undo records. Undo removes
// the guide from consideration and redo restores it without changing the save.
const guides = new WeakMap<object, { cut: Cut; centres: Stamp[] }>()
export function recordCuts(mine: Mine, cut: Cut, centres: Stamp[]) {
  const stroke = mine.undo.at(-1)
  if (stroke && centres.length) guides.set(stroke, { cut, centres })
}
export function cutSocket(mine: Mine | undefined, hit: Target, tool: string) {
  const cut =
    tool === 'hangar' ? 'Hangar' : tool === 'tube' ? 'Bore' : tool === 'passage' ? 'Passage' : undefined
  if (!mine || !cut) return
  let nearest = cut === 'Hangar' ? 5 : 2.65
  let result
  for (const edit of mine.undo) {
    const guide = guides.get(edit)
    if (guide?.cut !== cut) continue
    for (const { point, frame } of guide.centres) {
      const { x, z } = point
      const bottom = point.y - (cut === 'Bore' ? boreRadius : cut === 'Hangar' ? 4.5 : 2.5)
      if (Math.abs(hit.y - bottom) > 1.42) continue
      const d = Math.hypot(hit.x - x, hit.z - z)
      if (d > nearest) continue
      nearest = d
      result = {
        x,
        z,
        y: bottom + foundationLift + (cut === 'Bore' ? boreRadius - boreCentre - foundationLift : 0),
        ...turn((Math.atan2(frame.axis.x, frame.axis.z) * 180) / Math.PI),
      }
    }
  }
  return result
}
