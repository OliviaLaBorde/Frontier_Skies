import { instruments, type Instrument } from './ridge.ts'
import { seeds } from './moonveil.ts'
import type { Structures } from '../build/structures.ts'
import type { Explorer } from '../sim/explorer.ts'
import type { Journal } from './journal.ts'
import { tablets, type Tablet } from './tablets.ts'
import { rayBox } from '../build/bounds.ts'

export const discoveries = {
  stationClock: {
    site: 'rail',
    a: 4.12,
    y: 2.61,
    c: -4.46,
    origin: 'Veyra Transit Station',
    detail:
      'The clock has stopped at 06:14. A ring of bright enamel survives where the frame kept out the rain.',
  },
  fieldCamera: {
    site: 'studio',
    a: 4.61,
    y: 0.88,
    c: 3.96,
    origin: 'The photographer’s house',
    detail:
      'Nera’s folding camera. Three little swallows are scratched into the brass lens cap. The smallest one is flying the other way.',
  },
  signalLantern: {
    site: 'rail',
    a: 6.68,
    y: 1.36,
    c: 7.48,
    origin: 'Veyra Transit Station',
    detail:
      'A little brass lamp for checking the line before dawn. Someone has wound a strip of cloth around the carrying handle.',
  },
  routeMap: {
    site: 'rail',
    a: 6.54,
    y: 1.37,
    c: 3.61,
    origin: 'Veyra Transit Station',
    detail:
      'The blue line ran to Eastport on the coast. The lake and the ridge are still here. Most of the stations are gone.',
  },
  toyEngine: {
    site: 'home',
    a: -2.23,
    y: 0,
    c: 3.04,
    origin: 'Gardener’s Residence',
    detail:
      'One brass wheel wobbles. Someone has scratched the name Lina into the painted wood beneath the cab.',
  },
  moonveil: {
    site: 'glasshouse',
    a: 1.99,
    y: 0.855,
    c: -2.48,
    origin: 'Botanical Institute',
    detail:
      'Eight pale petals surround a gold centre. The same flower appears in a botanical drawing at the residence.',
  },
  gardenRack: {
    site: 'glasshouse',
    a: 0,
    y: 0.39,
    c: 4.71,
    origin: 'Botanical Institute',
    detail:
      'The rack has rusted through in places. The handles of the trowel and shears are still smooth from use.',
  },
} as const
export type Design = keyof typeof discoveries
export const designs = Object.keys(discoveries) as Design[]
export const isDesign = (kind: string): kind is Design => Object.hasOwn(discoveries, kind)
// Moves keep the part ID. Duplicates and blueprints always get fresh IDs.
export const originalId = (kind: Design) => 'original:' + kind
export function locationOf(kind: Design, book: Journal, structures: Structures) {
  if (structures.entries.has(originalId(kind))) return 'displayed'
  return book.discoveries.get(kind) ? 'carried' : 'site'
}

// Compare every visible tablet and keepsake together. Looking across the
// aisle should change Q's target even when both benches are within reach.
export function nearbyFind(p: Explorer, book: Journal) {
  const { mine, digSites } = p.structures
  if (p.airborne || !mine) return
  const site = digSites.find((s) => Math.abs(p.x - s.x) < s.back + 3 && Math.abs(p.z - s.z) < s.back + 3)
  if (!site) return
  type Find = { instrument?: Instrument; note?: Tablet; design?: Design; seeds?: boolean }
  let best: Find | undefined,
    score = -Infinity
  const consider = (a: number, y: number, c: number, find: Find) => {
    const pos = site.world(a, c)
    const d = { x: pos.x - p.x, y: site.floor + y - p.y, z: pos.z - p.z }
    const distance = Math.hypot(d.x, d.y, d.z)
    if (distance > 2.65) return
    const forward =
      (Math.sin(p.yaw) * d.x + Math.cos(p.yaw) * d.z) * Math.cos(p.pitch) - d.y * Math.sin(p.pitch)
    const rank = forward / Math.max(distance, 0.001) - distance * 0.15
    if (rank <= score) return
    // Block access through sediment, the ruin and player-built walls.
    if (p.structures.features.get('trace:' + site.kind)?.boxes.some((b) => rayBox(p, d, b) < 0.99)) return
    for (const piece of p.structures.near(p.x, p.z, 3))
      if (piece.boxes.some((b) => rayBox(p, d, b) < 0.99)) return
    for (let i = 1; i <= 20; i++) {
      const t = i / 20
      if (mine.value(p.x + d.x * t, p.y + d.y * t, p.z + d.z * t) < 0) return
    }
    best = find
    score = rank
  }
  if (site.kind === 'observatory') {
    for (const instrument of ['telescope', 'desk', 'flute'] as const) {
      if (instrument === 'flute' && book.ridge.flute) continue
      const { a, y, c } = instruments[instrument]
      consider(a, y, c, { instrument })
    }
  }
  if (site.kind === 'glasshouse' && !book.moonveil) consider(seeds.a, seeds.y, seeds.c, { seeds: true })
  for (const note of tablets) if (note.site === site.kind) consider(note.a, note.y, note.c, { note })
  for (const design of designs) {
    const item = discoveries[design]
    if (item.site === site.kind && locationOf(design, book, p.structures) === 'site')
      consider(
        item.a,
        item.y +
          (design === 'routeMap' ? 0.57 : design === 'gardenRack' || design === 'stationClock' ? 0.36 : 0.21),
        item.c,
        { design },
      )
  }
  return best
}
