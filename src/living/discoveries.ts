import type { Structures } from '../build/structures.ts'
import type { Explorer } from '../sim/explorer.ts'
import type { Journal } from './journal.ts'
import { withinReach } from './tablets.ts'

export const discoveries = {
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
export function nearbyDesign(p: Explorer, book: Journal) {
  return designs.find((kind) => {
    const item = discoveries[kind]
    return (
      locationOf(kind, book, p.structures) === 'site' &&
      withinReach(p, item.site, item.a, item.y + (kind === 'gardenRack' ? 0.36 : 0.21), item.c)
    )
  })
}
