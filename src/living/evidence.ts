import { discoveries, type Design } from './discoveries.ts'
import type { Journal } from './journal.ts'
import { tablets, type TabletId, type Tablet } from './tablets.ts'

export const places = {
  home: 'Gardener’s Residence',
  rail: 'Veyra Transit Station',
  glasshouse: 'Botanical Institute',
  studio: 'The photographer’s house',
  observatory: 'North Ridge Observatory',
}
type Place = keyof typeof places
export const sections = ['Locations', 'People', 'Archive', 'Collection', 'Timeline'] as const
export type Section = (typeof sections)[number]
export type Page = {
  title: string
  caption: string
  notes: Tablet[]
  items: Design[]
  site?: Place
  plant?: boolean
  ridge?: keyof Journal['ridge']
}

// Reference only the names actually in the recovered material. In particular,
// two anonymous tickets do not identify their intended passengers on their own.
const mentions: Partial<Record<TabletId, string[]>> = {
  '01-A': ['Lina'],
  '01-B': ['Lina'],
  '03-B': ['Elara'],
  'PV-A': ['Nera'],
  'PV-B': ['Mira'],
}
const pairs: [TabletId, TabletId, string][] = [
  ['04-A', '04-B', 'What could fill the entire field of a telescope?'],
  ['04-A', '03-B', 'Mira’s monitoring chart leads to the instrument reassigned to HELIOS.'],
  ['01-A', '02-C', 'Two places on the coastal service. Did anyone ever use the binoculars?'],
  ['02-B', '03-A', 'Two requests for measurements. What had changed at the station and the nursery?'],
  [
    '03-B',
    'PV-B',
    'Nearly forty seconds. Compare the leaf in Mira’s letter with the timer in Nera’s prints.',
  ],
  ['03-A', 'PV-B', 'The monitoring request and the negatives both lead to North Ridge.'],
  ['01-B', '03-C', 'What finally made the Moonveil flower?'],
  ['01-B', 'PV-A', 'A flower to keep and a whole sky of folded birds.'],
]
export function connections(id: TabletId, book: Journal) {
  return pairs.flatMap(([a, b, text]) => {
    const other = id === a ? b : id === b ? a : undefined
    return other && book.tablets.has(other) && book.tablets.has(id) ? [{ other, text }] : []
  })
}
export function evidence(book: Journal, section: Section, name: (kind: Design) => string): Page[] {
  const notes = Array.from(book.tablets, (id) => tablets.find((t) => t.id === id)!)
  const items = [...book.discoveries.keys()]
  if (section === 'Locations') {
    const sites = new Set<Place>([...notes.map((t) => t.site), ...items.map((k) => discoveries[k].site)])
    if (Object.keys(book.ridge).length) sites.add('observatory')
    if (book.moonveil) sites.add('glasshouse')
    return Array.from(sites, (site) => {
      const records = notes.filter((t) => t.site === site),
        designs = items.filter((k) => discoveries[k].site === site)
      const plant = site === 'glasshouse' && !!book.moonveil
      const count =
        records.length +
        designs.length +
        Number(plant) +
        (site === 'observatory' ? Object.keys(book.ridge).length : 0)
      return {
        site,
        title: places[site],
        caption: count === 1 ? '1 find' : count + ' finds',
        notes: records,
        items: designs,
        plant,
      }
    })
  }
  if (section === 'People') {
    const people = new Map<string, Tablet[]>()
    const names = new Map<string, string>()
    for (const note of notes) {
      const list = mentions[note.id]?.slice() ?? []
      if (note.author !== 'Veyra Regional Transit' && note.site !== 'observatory') {
        const first = note.author.split(' ')[0]
        names.set(first, note.author)
        list.unshift(first)
      }
      for (const person of list) {
        if (!people.has(person)) people.set(person, [])
        people.get(person)!.push(note)
      }
    }
    const owner: Partial<Record<Design, string>> = { toyEngine: 'Lina', fieldCamera: 'Nera' }
    for (const k of items) {
      const first = owner[k]
      if (first && !people.has(first)) people.set(first, [])
    }
    return Array.from(people, ([first, records]) => ({
      title: names.get(first) ?? first,
      caption: names.has(first)
        ? records.length + (records.length === 1 ? ' record' : ' records')
        : records.length
          ? 'Mentioned in correspondence'
          : 'Personal belonging',
      notes: records,
      items: items.filter((k) => owner[k] === first),
    }))
  }
  if (section === 'Collection') {
    const pages: Page[] = items.map((k) => ({
      title: name(k),
      caption: discoveries[k].origin,
      notes: [],
      items: [k],
    }))
    if (book.ridge.flute)
      pages.unshift({
        title: 'Child’s flute',
        caption: places.observatory,
        notes: [],
        items: [],
        ridge: 'flute',
      })
    if (book.ridge.eastport)
      pages.unshift({
        title: 'Eastport',
        caption: 'Fragment coordinates',
        notes: [],
        items: [],
        ridge: 'eastport',
      })
    if (book.moonveil)
      pages.unshift({
        title: 'Moonveil',
        caption: book.moonveil.flowered ? 'First bloom recorded' : 'Living specimen',
        notes: notes.filter((t) => t.id === '03-C'),
        items: [],
        plant: true,
      })
    return pages
  }
  // The records are undated. Preserve the player's actual order of recovery.
  const timeline = section === 'Timeline'
  return notes
    .map((note, i) => ({
      title: note.title,
      caption: (timeline ? String(i + 1).padStart(2, '0') + '  ·  ' : note.id + '  ·  ') + places[note.site],
      notes: [note],
      items: [],
    }))
    .sort((a, b) => (timeline ? 0 : a.caption.localeCompare(b.caption)))
}
