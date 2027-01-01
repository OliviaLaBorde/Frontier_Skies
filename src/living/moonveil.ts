import type { Structures } from '../build/structures.ts'
import type { Part } from '../build/parts.ts'
import type { Explorer } from '../sim/explorer.ts'
import { rayBox } from '../build/bounds.ts'

export const seeds = { a: -2.09, c: 2.44, y: 1.12 }
export const sproutAt = 15,
  budAt = 45
export type Moonveil = { pot?: string; growth: number; flowered: boolean }
export function validMoonveil(m: Moonveil) {
  return (
    !!m &&
    (m.pot === undefined || (typeof m.pot === 'string' && m.pot.length > 0 && m.pot.length <= 128)) &&
    Number.isFinite(m.growth) &&
    m.growth >= 0 &&
    m.growth <= budAt &&
    typeof m.flowered === 'boolean' &&
    (!m.flowered || m.growth === budAt) &&
    (m.growth === 0 || !!m.pot)
  )
}
export function planter(m: Moonveil, s: Structures) {
  const p = m.pot ? s.entries.get(m.pot)?.part : undefined
  return p?.kind === 'moonveil' ? p : undefined
}
export function nearbyPot(p: Explorer, m: Moonveil) {
  const s = p.structures
  if (p.airborne) return
  const planted = planter(m, s)
  let target: Part | undefined,
    best = 0.54
  for (const { part } of s.near(p.x, p.z, 3)) {
    if (part.kind !== 'moonveil' || (planted && part !== planted)) continue
    const d = { x: part.x - p.x, y: part.y + 0.44 - p.y, z: part.z - p.z }
    const distance = Math.hypot(d.x, d.y, d.z)
    if (distance > 2.7) continue
    const score =
      ((d.x * Math.sin(p.yaw) + d.z * Math.cos(p.yaw)) * Math.cos(p.pitch) - d.y * Math.sin(p.pitch)) /
        distance -
      distance * 0.06
    if (score <= best) continue
    let blocked = false
    for (const item of s.near(p.x, p.z, 3))
      if (item.part !== part && item.boxes.some((b) => rayBox(p, d, b) < 0.99)) blocked = true
    for (const item of s.scenery(p.x, p.z, 3))
      if (item.boxes.some((b) => rayBox(p, d, b) < 0.99)) blocked = true
    if (s.mine)
      for (let i = 1; i <= 16; i++) {
        const f = i / 16
        if (s.mine.value(p.x + d.x * f, p.y + d.y * f, p.z + d.z * f) < 0) blocked = true
      }
    if (!blocked) {
      target = part
      best = score
    }
  }
  return target
}
export function moonlight(hour: number) {
  return hour >= 18.5 || hour < 5.5
}
export function growingConditions(s: Structures, p: Part, hour: number) {
  const { x, z } = p,
    y = p.y + 0.45
  const buried = s.sample(x, z) > y
  const covered = buried || s.sheltered(x, y, z)
  return { night: moonlight(hour), covered, buried }
}
type Conditions = ReturnType<typeof growingConditions>
// Only active simulation time counts. Poor conditions pause a phase without
// harming the specimen. A roof shades the seed while admitting indirect light.
export function advance(m: Moonveil, c: Conditions, seconds: number) {
  if (m.growth < sproutAt) {
    if (c.night || c.covered) m.growth = Math.min(sproutAt, m.growth + seconds)
  } else if (m.growth < budAt && !c.night && c.covered && !c.buried) {
    m.growth = Math.min(budAt, m.growth + seconds)
  }
  if (m.growth === budAt && c.night) m.flowered = true
}
export function care(m: Moonveil, s: Structures, hour: number) {
  const pot = planter(m, s)
  if (!pot)
    return m.pot
      ? 'Safe in your field kit. Use Q at another Moonveil planter to replant it.'
      : 'Use Q at a Moonveil planter you’ve placed to sow the seeds.'
  const c = growingConditions(s, pot, hour)
  if (m.growth < sproutAt)
    return c.covered || c.night ? 'Germinating in the dark.' : 'Waiting for shade or nightfall.'
  if (m.growth < budAt) {
    if (c.buried) return 'The shoot needs a little daylight above ground.'
    if (!c.covered) return 'Add a roof for indirect sunlight.'
    return c.night ? 'Sheltered shoot. Waiting for daylight.' : 'Growing in filtered daylight.'
  }
  return c.night ? 'Moonveil in bloom.' : 'The bud will open after dusk.'
}
