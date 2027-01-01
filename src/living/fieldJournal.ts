import { connections, evidence, sections, type Section, type Page } from './evidence'
import type { Journal } from './journal'
import type { Design } from './discoveries'
import type { Tablet, TabletId } from './tablets'
import { stock } from '../build/furniture/inventory'
import { care, planter } from './moonveil'
import type { Structures } from '../build/structures'
import type { Climate } from './climate'
import type { Formation } from '../world/formation'
import './fieldJournal.css'

function node(tag: string, label: string, cls = '') {
  const el = document.createElement(tag)
  el.className = cls
  el.textContent = label
  return el
}
function button(label: string, action: () => void, cls = '') {
  const b = node('button', label, cls)
  b.onclick = action
  return b
}
export function fieldJournal(
  atlas: HTMLElement,
  book: Journal,
  structures: Structures,
  climate: Climate,
  region: Formation | undefined,
  noteCard: (t: Tablet) => HTMLElement,
  designCard: (k: Design) => HTMLElement,
  ridgeCard: (kind: keyof Journal['ridge']) => HTMLElement,
  locate: (x: number, z: number, label: string) => void,
) {
  const panel = document.createElement('section')
  panel.id = 'field-journal'
  panel.ariaLabel = 'Discovery journal'
  panel.hidden = true
  const back = button('←　Field atlas', close, 'fj-back')
  const head = node('div', '', 'fj-head')
  head.append(node('small', 'Veyra   /   Discovery journal'), back)
  const tabs = node('nav', ''),
    index = node('div', '', 'fj-list'),
    reader = node('div', '', 'fj-reader')
  panel.append(head, tabs, index, reader)
  atlas.append(panel)
  const toggle = button('Journal', () => open(), 'fj-toggle')
  toggle.title = 'Browse recovered records and discoveries'
  if (region?.traces) atlas.querySelector('#map-close')!.before(toggle)
  let active: Section = 'Locations'
  let selected = 0
  const pages = () => evidence(book, active, (k) => stock[k].name)
  function close() {
    panel.hidden = true
    atlas.classList.remove('reading')
  }
  function navigate(section: Section, id?: TabletId) {
    active = section
    selected = id
      ? Math.max(
          0,
          pages().findIndex((p) => p.notes[0]?.id === id),
        )
      : 0
    index.scrollTop = 0
    draw()
    index.querySelector('[aria-pressed=true]')?.scrollIntoView({ block: 'nearest' })
  }
  function botanical() {
    const m = book.moonveil!,
      pot = planter(m, structures)
    const card = node('article', '', 'fj-plant')
    card.append(
      node('small', 'Botanical Institute   /   Living collection'),
      node('strong', m.flowered ? 'Moonveil · First bloom recorded' : 'Moonveil'),
      node('p', care(m, structures, climate.hour)),
    )
    if (!book.discoveries.has('moonveil'))
      card.append(node('p', 'Look for the matching flower on a planter at the institute.'))
    else if (!pot) card.append(node('p', 'Build → Discoveries → Moonveil planter'))
    if (m.flowered) {
      const plate = node('div', '', 'fj-flower')
      const petals = Array.from(
        { length: 8 },
        (_, i) => `<g transform="rotate(${i * 45})">
        <path d="M0 1Q-26 -25 0 -51Q26 -25 0 1" fill="#d1edec" stroke="#8fbcc4"/>
        <path d="M0 -9V-38M0 -14L-7 -27M0 -21L7 -32" stroke="#7badb1" stroke-width="1.3"/>
        </g>`,
      ).join('')
      plate.innerHTML = `<svg viewBox="0 0 128 148" role="img" aria-label="Field sketch of Moonveil with eight pale petals">
      <path d="M64 60Q82 93 53 142M64 127Q79 105 103 107" fill="none" stroke="#9bcc99" stroke-width="3"/>
      <path d="M63 128Q68 93 113 105Q97 128 63 128 M65 116Q23 113 16 83Q57 85 65 116" fill="#73b49e"/>
      <path d="M65 116L28 91M64 127L103 108" stroke="#c1dc9e"/>
      <g transform="translate(64 58)">${petals}
        <circle r="13" fill="#edac52" stroke="#ffe098" stroke-width="3"/>
        <circle r="5" fill="#ffdd78"/>
      </g></svg>`
      card.prepend(plate)
      card.append(
        node('p', 'Eight pale petals and a gold centre. Someone painted this very flower on the planter.'),
      )
    }
    if (pot) card.append(button('↗　Locate planter', () => locate(pot.x, pot.z, 'Moonveil'), 'mineral'))
    return card
  }
  function read(page: Page) {
    reader.replaceChildren()
    const trace = region?.traces?.find((t) => t.kind === page.site)
    const heading = node('div', '', 'fj-heading')
    heading.append(node('small', active === 'Timeline' ? page.caption + '   /   Recovery order' : active))
    if (trace) heading.append(button('↗　Set course', () => locate(trace.x, trace.z, page.title), 'mineral'))
    reader.append(heading)
    if (active === 'Locations' || active === 'People') reader.append(node('h2', page.title))
    if (page.ridge) reader.append(ridgeCard(page.ridge))
    if (page.site === 'observatory')
      for (const kind of ['eastport', 'flute', 'telescope'] as const)
        if (book.ridge[kind]) reader.append(ridgeCard(kind))
    if (page.plant) reader.append(botanical())
    for (const t of page.notes) {
      const card = noteCard(t)
      for (const link of connections(t.id, book)) {
        const b = button('', () => navigate('Archive', link.other), 'fj-link')
        b.append(node('small', 'Compare with  ' + link.other + '   ↗'), node('span', link.text))
        card.append(b)
      }
      reader.append(card)
    }
    for (const k of page.items) reader.append(designCard(k))
    if (active === 'Timeline') {
      const list = pages()
      const steps = node('div', '', 'fj-steps')
      for (const step of [-1, 1]) {
        const next = list[selected + step]
        if (next)
          steps.append(
            button(
              (step < 0 ? '←  ' : '') + next.title + (step > 0 ? '  →' : ''),
              () => navigate('Timeline', next.notes[0].id),
              'mineral',
            ),
          )
      }
      reader.append(steps)
    }
    reader.scrollTop = 0
  }
  function draw() {
    if (panel.hidden) return
    tabs.replaceChildren()
    for (const section of sections) {
      const b = button(section, () => navigate(section))
      b.ariaPressed = String(active === section)
      tabs.append(b)
    }
    index.replaceChildren()
    const list = pages()
    if (!list.length) {
      index.append(node('small', active))
      reader.replaceChildren(
        node('h2', active === 'Collection' ? 'No finds recorded yet' : 'No records here yet'),
        node(
          'p',
          active === 'Collection'
            ? 'Inspect an exposed object on foot with Q to collect it or record its design.'
            : 'Use the surface traces in Field notes to visit a dig. Read exposed records with Q on foot.',
        ),
      )
      return
    }
    if (active === 'Timeline') index.append(node('small', 'Order of recovery'))
    selected = Math.min(selected, list.length - 1)
    const buttons = list.map((page, i) => {
      const b = button('', () => {
        selected = i
        buttons.forEach((b, j) => (b.ariaPressed = String(i === j)))
        read(page)
      })
      b.ariaPressed = String(i === selected)
      b.append(node('span', page.caption), node('strong', page.title))
      index.append(b)
      return b
    })
    read(list[selected])
  }
  function open() {
    panel.hidden = false
    atlas.classList.add('reading')
    if (!pages().length && (book.moonveil || book.discoveries.size || book.tablets.size))
      navigate('Locations')
    else draw()
  }
  return {
    draw,
    close,
    get visible() {
      return !panel.hidden
    },
  }
}
