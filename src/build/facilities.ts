import { degrees, local, type Part, type XYZ } from './parts.ts'
import type { Structures } from './structures.ts'
import type { Aircraft } from '../flight/aircraft.ts'
import { validateToggle } from './placement.ts'
import type { Explorer } from '../sim/explorer.ts'
import { type Cargo } from '../living/journal.ts'

const functions = {
  seat: ['chair', 'stool', 'pouf', 'settle', 'swivel', 'sofa', 'loveseat', 'lounge'],
  bed: ['single', 'bed', 'bunk'],
  storage: [
    'locker',
    'credenza',
    'wardrobe',
    'nightstand',
    'cupboards',
    'crate',
    'case',
    'freight',
    'bin',
    'toolbox',
    'pack',
    'fridge',
  ],
  atlas: ['map', 'atlas', 'book', 'terrainTable'],
  weather: ['weather', 'radar'],
  terminal: ['workstation', 'wallScreen', 'monitor', 'receiver'],
}
export type Use = keyof typeof functions
const roles = new Map<string, Use>()
for (const [role, kinds] of Object.entries(functions)) for (const k of kinds) roles.set(k, role as Use)
export const role = (p: Part) => roles.get(p.kind)
export const prompts: Record<Use, string> = {
  seat: 'Sit down',
  bed: 'Rest',
  storage: 'Open storage',
  atlas: 'Open field atlas',
  weather: 'Read weather station',
  terminal: 'Use terminal',
}

// A seated view is transient. Keep the standing capsule in its safe spot,
// and use the nearest cushion on a wide seat.
export function seatPose(item: Part, p: XYZ) {
  const across =
    item.kind === 'sofa' ? 0.71 : item.kind === 'loveseat' ? 0.38 : item.kind === 'settle' ? 0.46 : 0
  const right = local(item, 1, 0, 0)
  const side = (right.x - item.x) * (p.x - item.x) + (right.z - item.z) * (p.z - item.z)
  const x = across && (Math.abs(side) > 0.28 || item.kind === 'loveseat') ? (side < 0 ? -across : across) : 0
  return {
    ...local(item, x, item.kind === 'stool' ? 1.49 : 1.19, -0.075),
    yaw: (degrees(item) * Math.PI) / 180 + Math.PI,
  }
}
// Storage follows stable part IDs, never blueprint copies. If a box was
// dismantled, its contents are accessible from the pack on the next visit.
export function container(item: Cargo, site: Structures) {
  const box = item.box ? site.entries.get(item.box)?.part : undefined
  return box && role(box) === 'storage' ? box.id : undefined
}

export const linkRange = 160
export function nearestGate(site: Structures, origin: XYZ) {
  let gate: Part | undefined,
    best = linkRange
  for (const { part } of site.near(origin.x, origin.z, linkRange)) {
    if (part.kind !== 'bayGate') continue
    const range = Math.hypot(part.x - origin.x, part.y + 3 - origin.y, part.z - origin.z)
    if (range < best) {
      best = range
      gate = part
    }
  }
  return gate
}
export function gateBlocked(gate: Part, p: Explorer, a: Aircraft) {
  const next = { ...gate, active: !gate.active }
  if (validateToggle(next, p, a)) return true
  if (next.active) return false
  // Sweep the airframe over the 1.25 s door travel. Intersect a conservative
  // expanded doorway in gate coordinates with the aircraft's velocity ray.
  let enter = 0,
    exit = 1.25
  const yaw = (degrees(gate) * Math.PI) / 180,
    c = Math.cos(yaw),
    s = Math.sin(yaw)
  const x = a.x - gate.x,
    z = a.z - gate.z
  for (const [delta, speed, limit] of [
    [x * c - z * s, a.vx * c - a.vz * s, 11.5],
    [x * s + z * c, a.vx * s + a.vz * c, 5.5],
    [a.y - gate.y - 3, a.vy, 5.25],
  ]) {
    if (Math.abs(speed) < 0.001) {
      if (Math.abs(delta) > limit) return false
      continue
    }
    const u = (-limit - delta) / speed,
      v = (limit - delta) / speed
    enter = Math.max(enter, Math.min(u, v))
    exit = Math.min(exit, Math.max(u, v))
    if (exit < enter) return false
  }
  return true
}
