import type { Journal } from './journal.ts'

// Interaction points are in the same floor-relative frame as the ruins.
export const instruments = {
  telescope: { a: -2, y: 1.7, c: -1.63 },
  desk: { a: -1.55, y: 1.35, c: 4.18 },
  flute: { a: 4.74, y: 0.93, c: -1.48 },
}
export type Instrument = keyof typeof instruments
export type Ridge = { flute?: true; telescope?: true; eastport?: true }
export const fix = 'E +18.42 km   ·   N −7.16 km   ·   Δh +326 m'
export function validRidge(r: Ridge) {
  return (
    !!r &&
    typeof r === 'object' &&
    !Array.isArray(r) &&
    Object.entries(r).every(([k, v]) => ['flute', 'telescope', 'eastport'].includes(k) && v === true) &&
    (!r.eastport || !!r.telescope)
  )
}
export function references(book: Pick<Journal, 'tablets' | 'discoveries'>) {
  const route = book.discoveries.has('routeMap')
    ? 'Regional route map'
    : book.tablets.has('02-C')
      ? '02-C · Two tickets'
      : book.tablets.has('02-A')
        ? '02-A · Morning departures'
        : undefined
  const chart = book.tablets.has('03-B')
    ? '03-B · Mira’s chart'
    : book.tablets.has('PV-B')
      ? 'PV-B · Nera’s negatives'
      : undefined
  return { route, chart }
}
