import type { Aircraft } from '../flight/aircraft.ts'
import { EYE, type Explorer } from '../sim/explorer.ts'
import { clearAt } from '../sim/freeCamera.ts'
import { HALF } from '../world/field.ts'
import { abyss } from '../world/island.ts'

export type View = { x: number; y: number; z: number; yaw: number; pitch: number }
export type Place = View & { id: string; name: string }
export type Stop = { view: View; camera: boolean; parked: View; hour: number }
export const maxPlaces = 64
export function view({ x, y, z, yaw, pitch }: View): View {
  return { x, y, z, yaw, pitch }
}
export function validView(v: View) {
  return (
    !!v &&
    [v.x, v.y, v.z, v.yaw, v.pitch].every(Number.isFinite) &&
    Math.max(Math.abs(v.x), Math.abs(v.z)) <= HALF &&
    v.y >= abyss + 20 &&
    v.y <= HALF &&
    Math.abs(v.pitch) <= Math.PI / 2 &&
    Math.abs(v.yaw) <= 1e6
  )
}
export function validPlaces(list: Place[]) {
  return (
    Array.isArray(list) &&
    list.length <= maxPlaces &&
    list.every(
      (v) =>
        validView(v) &&
        typeof v.id === 'string' &&
        !!v.id.trim() &&
        v.id.length <= 64 &&
        typeof v.name === 'string' &&
        !!v.name.trim() &&
        v.name.length <= 40,
    ) &&
    new Set(list.map((v) => v.id)).size === list.length
  )
}

export function returnTo(p: Explorer, a: Aircraft, v: View, camera = true) {
  if (a.occupied || p.study || !validView(v) || (!p.structures.mine?.keel && v.y < -92) || !clearAt(p, v, a))
    return false
  if (!camera) {
    const floor = p.structures.surface(v.x, v.z, v.y, true)
    if (Math.abs(v.y - EYE - floor) > 0.16) return false
    for (const offset of [0.44, 0.88, 1.32])
      if (!clearAt(p, { x: v.x, y: v.y - offset, z: v.z }, a)) return false
  }
  p.stop()
  Object.assign(p, view(v))
  p.slow = false
  p.noClip = false
  p.airborne = camera
  p.grounded = !camera
  return true
}

// Only remember still, unoccupied starts. Never recreate a moving rigid body,
// a seat attachment or an ongoing edit after a reload.
export function remember(p: Explorer, a: Aircraft, hour: number): Stop | undefined {
  if (
    a.occupied ||
    !a.grounded ||
    p.study ||
    p.noClip ||
    p.climbing ||
    p.swimming ||
    (!p.airborne && !p.grounded) ||
    !validView(p) ||
    !validView(a) ||
    !clearAt(p, p, a)
  )
    return
  return { view: view(p), camera: p.airborne, parked: view(a), hour }
}

// Check the fuselage and all four fan housings against cave walls too.
// The ordinary skid test handles the angle of the support underneath.
function roomToPark(p: Explorer, a: Aircraft) {
  if (a.hazard || Math.abs(a.supportY - a.y) >= 0.45) return false
  for (const right of [-a.config.span, 0, a.config.span])
    for (const forward of [-a.config.podZ, 0, a.config.podZ]) {
      if (right && !forward) continue
      const [x, z] = a.local(right, forward)
      const y = a.supportY + Math.tan(a.groundRoll) * right - Math.tan(a.groundPitch) * forward
      if (!clearAt(p, { x, y, z }) || !clearAt(p, { x, y: y + (right ? 0.45 : 1), z })) return false
    }
  return true
}
export function resume(p: Explorer, a: Aircraft, stop: Stop) {
  if (
    !validView(stop?.parked) ||
    !validView(stop.view) ||
    typeof stop.camera !== 'boolean' ||
    !(Number.isFinite(stop.hour) && stop.hour >= 0 && stop.hour < 24)
  )
    return false
  const s = stop.parked
  Object.assign(a, view(s))
  a.terrain()
  if (roomToPark(p, a)) {
    a.aimYaw = a.yaw
    a.y = a.holdY = a.supportY
    a.pitch = a.groundPitch
    a.roll = a.groundRoll
    if (returnTo(p, a, stop.view, stop.camera)) return true
  }
  a.reset()
  return false
}
