import type { Explorer } from '../sim/explorer.ts'
import { rayBox } from '../build/bounds.ts'

export const tablets = [
  {
    id: '01-A',
    a: -2.28,
    c: -0.35,
    y: 1.07,
    author: 'Tomas Renn',
    title: 'Household correspondence',
    text: "The western line should be operating again by the weekend. We replaced the damaged section beyond the reservoir yesterday. If you can get Lina ready before the morning service, we should reach the coast before sunset. Tell her I've remembered the binoculars this time.",
    lead: 'rail',
    label: 'Two rails',
  },
  {
    id: '01-B',
    a: 2.82,
    c: 3.72,
    y: 1.07,
    author: 'Mira Solen',
    title: 'Botanical notes',
    text: "The Moonveil specimens have finally flowered. Apparently I've spent six months giving them considerably more light than they actually require. I'll transfer the remaining samples to the institute tomorrow. Lina has already decided we're keeping one.",
    lead: 'glasshouse',
    label: 'Broken frames',
  },
] as const
export type TabletId = (typeof tablets)[number]['id']

export function readable(p: Explorer) {
  return tablets.find((note) => withinReach(p, 'home', note.a, note.y, note.c))
}

export function withinReach(p: Explorer, kind: 'home' | 'glasshouse', a: number, y: number, c: number) {
  if (p.airborne) return false
  const site = p.structures.digSites.find((s) => s.kind === kind)
  const mine = p.structures.mine
  if (!site || !mine || Math.abs(p.x - site.x) > 9 || Math.abs(p.z - site.z) > 9) return false
  const pos = site.world(a, c)
  const d = { x: pos.x - p.x, y: site.floor + y - p.y, z: pos.z - p.z }
  if (Math.hypot(d.x, d.y, d.z) > 2.65) return false
  // Block access through sediment, the ruin and player-built walls.
  if (p.structures.features.get('trace:' + kind)?.boxes.some((b) => rayBox(p, d, b) < 0.99)) return false
  for (const piece of p.structures.near(p.x, p.z, 3))
    if (piece.boxes.some((b) => rayBox(p, d, b) < 0.99)) return false
  for (let i = 1; i <= 20; i++) {
    const t = i / 20
    if (mine.value(p.x + d.x * t, p.y + d.y * t, p.z + d.z * t) < 0) return false
  }
  return true
}
