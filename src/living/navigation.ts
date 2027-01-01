import { northRidge } from './northRidge'
import { fieldJournal } from './fieldJournal'
import { nearbyPot, care, planter } from './moonveil'
import { discoveries, designs, locationOf, nearbyFind, type Design } from './discoveries'
import { stock } from '../build/furniture/inventory'
import { thumbnail } from '../build/thumbnails'
import { tablets, type Tablet } from './tablets'
import { contactSheet } from './contactSheet'
import { railwayChart } from './railwayChart'
import { favorites } from './favorites'
import { shelf } from '../world/island'
import { habitatName } from '../world/habitats'
import { ground, type Region } from '../world/field'
import type { Explorer } from '../sim/explorer'
import type { Aircraft } from '../flight/aircraft'
import type { controls } from '../sim/input'
import { chart } from './chart'
import { bearing, degreesText, distanceText, type Journal } from './journal'
import type { Climate } from './climate'
import './navigation.css'

export function navigation(
  region: Region,
  book: Journal,
  p: Explorer,
  aircraft: Aircraft,
  climate: Climate,
  cue: () => void,
) {
  const layer = document.createElement('div')
  document.body.append(layer)
  layer.id = 'survey-ui'
  layer.innerHTML = `
   <div id="course" class="glass" hidden></div>
   <div id="find" class="glass" hidden><small></small><strong></strong><span></span></div>
   <div id="specimen" class="glass" hidden></div>
   <section id="atlas" aria-label="Region map" hidden>
    <div id="chart-wrap">
     <canvas id="chart" width="1200" height="1200" aria-label="Terrain map. Click to set a waypoint."></canvas>
     <div id="chart-buttons">
       <button id="zoom-plus" title="Zoom in">+</button>
       <button id="zoom-fit" title="Show region"><span id="ruler"></span></button>
       <button id="zoom-minus" title="Zoom out">−</button>
       <button id="recenter" title="Centre on pilot">◎</button>
     </div>
     <div id="cursor">Drag to pan　·　Scroll to zoom</div>
    </div>
    <div id="log">
     <div id="map-title"><div><small>FRONTIER　/　FIELD ATLAS</small><h1>${region.formation?.recipe.type ?? (region.keel ? 'Aether Rift' : 'Kestrel Basin')}</h1></div><button id="map-close" title="Resume exploration">×</button></div>
     <div id="meteo"></div>
     <div id="destination"><div><small id="pin-name"></small><button id="clear-pin">Clear</button></div><div id="distance"></div></div>
     <div id="journal-title"><button id="notes-tab" aria-pressed="true">Field notes</button><button id="places-tab" aria-pressed="false">★ Places</button><span id="count"></span></div>
     <div id="places" hidden>
       <form id="place-form"><input maxlength="40" placeholder="Name this view" aria-label="Name this view" autocomplete="off"><button>Save view</button><button id="place-cancel" type="button" hidden>×</button></form>
       <div id="place-message" role="status"></div>
       <div id="place-list"></div>
       <p>Return opens the view in free camera.</p>
     </div>
     <div id="records"></div>
     <div id="legend">
       <button id="signals" aria-pressed="true">?　Signals</button><span>▲　Pilot</span><span>■　Outpost</span>
     </div>
     <div id="map-actions"><span id="journal-status"></span><button id="map-back"><kbd>U</kbd> Resume</button></div>
    </div>
   </section>`
  const el = (id: string) => layer.querySelector<HTMLElement>('#' + id)!
  const atlas = el('atlas'),
    notice = el('find'),
    sample = el('specimen'),
    course = el('course')
  const classes = document.body.classList
  let input: ReturnType<typeof controls>,
    expires = 0
  const me = () => (aircraft.occupied ? aircraft : p)
  const map = chart(el('chart') as HTMLCanvasElement, region, book, p, aircraft, refresh)
  const places = favorites(
    layer,
    book,
    p,
    aircraft,
    (v) => {
      book.mark({ x: v.x, z: v.z, altitude: v.y, label: v.name, place: v.id })
      map.locate(v.x, v.z)
      refresh()
    },
    () => show(false),
    refresh,
  )
  let inspecting: Design | undefined
  const images = new Map<Design, string>()
  function designCard(kind: Design) {
    const { origin, detail } = discoveries[kind]
    const where = locationOf(kind, book, p.structures)
    const learned = book.discoveries.has(kind)
    const card = document.createElement('article')
    card.className = 'entry transcript discovery'
    card.dataset.design = kind
    if (!images.has(kind)) images.set(kind, thumbnail(kind, 0, {}))
    const img = document.createElement('img')
    img.alt = ''
    img.src = images.get(kind)!
    card.innerHTML =
      '<small>' + origin + '</small><strong>' + stock[kind].name + '</strong><p>' + detail + '</p>'
    card.prepend(img)
    const status = document.createElement('div')
    status.textContent = !learned
      ? 'Either choice unlocks copies in Build → Discoveries.'
      : 'Build → Discoveries · ' +
        (where === 'carried'
          ? 'Next placement uses the original.'
          : where === 'displayed'
            ? 'Original on display. Remove it to carry it again.'
            : 'Original at the site.')
    card.append(status)
    function action(label: string, taken: boolean) {
      const button = document.createElement('button')
      button.className = 'mineral'
      button.textContent = label
      button.onclick = () => {
        if (taken && nearbyFind(p, book)?.design !== kind) return
        book.recordDesign(kind, taken)
        if (!taken && learned) {
          refresh()
          cue()
          return
        }
        show(false)
        flash(taken ? 'ORIGINAL COLLECTED' : 'DESIGN RECORDED', stock[kind].name, 'B  →  Tab  →  Discoveries')
      }
      card.append(button)
    }
    if (where === 'carried') action('Return to site', false)
    if (where === 'site' && inspecting === kind) {
      action('Collect original', true)
      if (!learned) action('Record design', false)
    }
    if (kind === 'routeMap' && region.formation) card.append(railwayChart(region.formation))
    return card
  }
  function locate(x: number, z: number, label: string, y?: number) {
    journal.close()
    book.mark({ x, z, altitude: Math.round(y ?? ground(region.heights, x, z)), label })
    map.locate(x, z)
    refresh()
  }
  function noteCard(note: Tablet) {
    const card = document.createElement('article')
    card.className = 'entry transcript'
    card.dataset.tablet = note.id
    card.innerHTML =
      '<small>' +
      note.id +
      '　/　' +
      note.author +
      '</small><strong>' +
      note.title +
      '</strong><p>' +
      note.text +
      '</p>'
    if ('attachment' in note) {
      const attachment = document.createElement('small')
      attachment.textContent = note.attachment
      card.append(attachment)
    }
    if (note.id === 'PV-B') card.querySelector('p')!.before(contactSheet())
    const lead = region.formation?.traces?.find((t) => t.kind === note.lead)
    if (lead && note.label) {
      const btn = document.createElement('button')
      btn.className = 'mineral'
      btn.textContent = '↗　Set course · ' + note.label
      btn.onclick = () => {
        locate(lead.x, lead.z, note.label, lead.y)
      }
      card.append(btn)
    }
    return card
  }
  let playFlute: () => void
  const ridge = northRidge(
    layer,
    book,
    climate,
    cue,
    () => {
      show(false)
    },
    () => {
      if (
        p.airborne ||
        aircraft.occupied ||
        p.swimming ||
        classes.contains('building') ||
        classes.contains('terraform')
      ) {
        return false
      }
      show(false, undefined, false)
      playFlute()
      return true
    },
  )
  const journal = fieldJournal(
    atlas,
    book,
    p.structures,
    climate,
    region.formation,
    noteCard,
    designCard,
    ridge.card,
    locate,
  )
  function refresh() {
    places.draw()
    map.draw()
    const pin = book.pin
    el('pin-name').textContent = pin?.label ?? 'NAVIGATION'
    el('distance').textContent = map.route()
    el('clear-pin').hidden = !pin
    el('meteo').textContent =
      document.querySelector('time')!.textContent +
      '　/　' +
      climate.reading +
      ' to ' +
      degreesText(climate.bearing)
    el('count').textContent =
      book.visited.size +
      ' / ' +
      book.sites.length +
      '　·　' +
      book.samples.size +
      (book.samples.size === 1 ? ' sample' : ' samples')
    const list = el('records')
    const top = list.scrollTop
    list.replaceChildren()
    if (!book.visited.size) {
      list.innerHTML =
        '<div id="intro"><svg viewBox="0 0 216 77" aria-hidden="true"><circle cx="149" cy="26" r="19" fill="#ffbe6d"/><g fill="none" stroke="#749a9e" stroke-width="1.7"><path d="M2 68 47 26 71 51 115 6 184 68 M31 41 51 35 57 41 M86 36 106 23 117 27 128 18 M154 41 178 24 214 68"/><path d="M4 69H207 M34 58 57 48 75 64 108 36 139 67 161 55 173 69"/></g></svg><strong>Uncharted sites</strong><p>Investigate a signal at low altitude or approach on foot. Landmarks and mineral samples you find will appear here.</p></div>'
    }
    if (region.keel) {
      if (region.habitats) {
        const guide = document.createElement('div')
        guide.id = 'habitat-guide'
        guide.innerHTML = '<small>HABITATS　/　SET COURSE</small>'
        for (const [i, site] of region.habitats.sites.entries()) {
          const button = document.createElement('button')
          button.dataset.habitat = String(i)
          button.style.setProperty(
            '--tint',
            ['#53cbc0', '#f69351', '#bceff2', '#c495fb', '#99f7ae', '#fff4d8', '#668aff'][i],
          )
          button.textContent = site.label
          button.ariaPressed = String(book.pin?.label === site.label)
          button.title =
            (i === 6 ? 'Descend past the rim, then approach beneath the island at ' : 'Mark terrain at ') +
            site.altitude +
            ' m'
          button.onclick = () => {
            book.mark({ ...site })
            map.locate(site.x, site.z)
            refresh()
          }
          guide.append(button)
        }
        const plan = region.formation
        if (plan) {
          const heading = document.createElement('small')
          heading.textContent = 'SURVEY　/　' + plan.recipe.seed
          guide.append(heading)
          const targets = [...plan.landing, ...plan.portals, ...plan.ancients, ...plan.gardens]
          const names = [
            'Landing A',
            'Landing B',
            'Wind Arch',
            'Hollow Vault',
            'First Elder',
            'Second Elder',
            'Third Elder',
            'Fourth Elder',
            'Fifth Elder',
          ]
          for (const [i, p] of targets.entries()) {
            const button = document.createElement('button')
            const label =
              i < 4 + plan.ancients.length ? names[i] : 'Prism garden ' + (i - plan.ancients.length - 3)
            button.dataset.survey = String(i)
            button.style.setProperty('--tint', i < 2 ? '#ffd089' : i < 4 ? '#91c2f3' : '#77d8b8')
            button.textContent = label
            button.ariaPressed = String(book.pin?.label === label)
            button.onclick = () => {
              book.mark({ x: p.x, z: p.z, altitude: p.y, label })
              map.locate(p.x, p.z)
              refresh()
            }
            guide.append(button)
          }
          const leads = [
            ['home', 'Paired drains'],
            ['rail', 'Two rails'],
            ['glasshouse', 'Broken frames'],
            ['road', 'Severed road'],
            ['studio', 'Copper swallow'],
            ['observatory', 'Split arch'],
          ] as const
          const traces = plan.traces
          if (traces?.length) {
            const header = document.createElement('small')
            header.textContent = 'SURFACE TRACES　/　SET COURSE'
            guide.append(header)
            for (const [kind, label] of leads) {
              const spot = traces.find((t) => t.kind === kind)
              if (!spot) continue
              const button = document.createElement('button')
              button.textContent = label
              button.dataset.trace = kind
              button.style.setProperty('--tint', '#eab47c')
              button.ariaPressed = String(book.pin?.label === label)
              button.onclick = () => {
                book.mark({ x: spot.x, z: spot.z, altitude: Math.round(spot.y), label })
                map.locate(spot.x, spot.z)
                refresh()
              }
              guide.append(button)
            }
          }
        }
        list.prepend(guide)
      }
      const card = document.createElement('div')
      card.className = 'entry'
      card.innerHTML =
        '<button id="shelf" class="site-name"><small>UNDERSIDE　/　−223 m</small><strong>Hangar shelf</strong><b>↗</b></button><p>Descend beyond the south rim, then approach from below. In free camera, look up and use Join to suspend a Peregrine hangar.</p>'
      card.querySelector('button')!.onclick = () => {
        book.mark({ ...shelf })
        map.locate(shelf.x, shelf.z)
        refresh()
      }
      list.insertBefore(card, list.querySelector('#intro'))
      const reach = region.reefs?.find((r) => r.pad >= 25)
      if (reach) {
        const landing = document.createElement('div')
        landing.className = 'entry'
        landing.innerHTML =
          '<button id="prism-reach" class="site-name"><small>MINERAL SHELF　/　' +
          reach.height +
          ' m</small><strong>Prism Reach</strong><b>↗</b></button><p>Approach from above the southwest belt. Descend between the crystal fans onto the broad basalt terrace.</p>'
        landing.querySelector('button')!.onclick = () => {
          const { x, z, height: altitude } = reach
          book.mark({ x, z, altitude, label: 'Prism Reach' })
          map.locate(x, z)
          refresh()
        }
        card.before(landing)
      }
    }
    for (const s of book.sites)
      if (book.visited.has(s.id)) {
        const card = document.createElement('div')
        card.className = 'entry'
        card.innerHTML =
          '<button class="site-name"><small>' +
          s.type +
          '</small><strong>' +
          s.name +
          '</strong><b>↗</b></button><p>' +
          s.note +
          '</p>'
        card.querySelector('button')!.onclick = () => {
          book.mark({ x: s.x, z: s.z, label: s.name })
          map.locate(s.x, s.z)
          refresh()
        }
        const mineral = document.createElement('button')
        mineral.className = 'mineral'
        const found = book.samples.has(s.id)
        mineral.innerHTML =
          '<i style="background:#' +
          s.color.toString(16).padStart(6, '0') +
          '"></i>' +
          s.stone +
          (found ? '　✓ Collected' : '　↗ Locate')
        mineral.onclick = () => {
          book.mark({ x: s.sample.x, z: s.sample.z, label: s.stone })
          map.locate(s.sample.x, s.sample.z)
          refresh()
        }
        card.append(mineral)
        list.append(card)
      }
    for (const id of book.tablets) {
      const note = tablets.find((t) => t.id === id)
      if (!note) continue
      list.prepend(noteCard(note))
    }
    for (const kind of designs)
      if (book.discoveries.has(kind) && inspecting !== kind) list.prepend(designCard(kind))
    for (const kind of ['telescope', 'flute', 'eastport'] as const)
      if (book.ridge[kind]) list.prepend(ridge.card(kind))
    if (inspecting) list.prepend(designCard(inspecting))
    list.scrollTop = top
    journal.draw()
  }
  function show(open: boolean, design?: Design, capture = true) {
    ridge.close()
    journal.close()
    inspecting = design
    input.clear()
    atlas.hidden = !open
    classes.toggle('mapping', open)
    if (open) {
      if (document.pointerLockElement) document.exitPointerLock()
      places.reset()
      refresh()
    } else if (capture) input.capture()
  }
  function flash(title: string, text: string, subtitle: string) {
    notice.querySelector('small')!.textContent = title
    notice.querySelector('strong')!.textContent = text
    notice.querySelector('span')!.textContent = subtitle
    expires = climate.seconds + 5.5
    cue()
  }
  function key(e: KeyboardEvent) {
    if (classes.contains('settings') || classes.contains('palette') || e.metaKey || e.ctrlKey || e.altKey)
      return false
    if (ridge.visible) {
      if (!e.repeat && (e.code === 'Escape' || e.code === 'KeyU')) show(false)
      return true
    }
    if (e.code === 'Escape' && journal.visible) {
      journal.close()
      return true
    }
    if (e.code === 'KeyU' || (!atlas.hidden && e.code === 'Escape')) {
      if (!e.repeat) show(!!atlas.hidden)
      return true
    }
    if (!atlas.hidden) return true
    if (
      e.code === 'KeyQ' &&
      !classes.contains('terraform') &&
      !aircraft.occupied &&
      !p.airborne &&
      !classes.contains('building')
    ) {
      if (!e.repeat) {
        const { design, note, seeds, instrument } = nearbyFind(p, book) ?? {}
        if (instrument) {
          input.clear()
          if (document.pointerLockElement) document.exitPointerLock()
          classes.add('mapping')
          ridge.open(instrument)
          cue()
          return true
        }
        if (seeds) {
          book.recoverSeeds()
          flash(
            'SEEDS RECOVERED',
            'Moonveil',
            book.discoveries.has('moonveil')
              ? 'Place your planter and press Q beside it.'
              : 'Look for the same flower on a planter here.',
          )
          return true
        }
        const m = book.moonveil
        const pot = m && nearbyPot(p, m)
        if (pot && m) {
          const planted = book.sow(p.structures, pot.id)
          flash(
            planted ? 'MOONVEIL PLANTED' : 'MOONVEIL',
            care(m, p.structures, climate.hour),
            'U  →  Journal  →  Collection',
          )
          return true
        }
        if (design) {
          show(true, design)
          el('notes-tab').click()
          el('records').scrollTop = 0
          cue()
          return true
        }
        if (note) {
          book.readTablet(note.id)
          show(true)
          el('notes-tab').click()
          layer.querySelector('[data-tablet="' + note.id + '"]')?.scrollIntoView({ block: 'start' })
          cue()
          return true
        }
        const item = book.collect(p)
        if (item) flash('SAMPLE RECORDED', item.stone, item.name + '   /   Field notes updated')
        else aircraft.signal('Move closer to a mineral seam')
      }
      return true
    }
    return false
  }
  const world = document.getElementById('world-name')
  function update() {
    if (ridge.visible) return
    if (!atlas.hidden) {
      if (el('journal-status').textContent !== book.storage) el('journal-status').textContent = book.storage
      return
    }
    const pos = me()
    if (world && region.keel && region.habitats) {
      const { x, y, z } = pos
      const label = habitatName(
        region.habitats,
        x,
        y,
        z,
        ground(region.heights, x, z),
        ground(region.keel, x, z),
      )
      if (world.textContent !== label) world.textContent = label
    }
    if (!book.pin?.place && book.pin?.label === 'Peregrine') {
      if (aircraft.occupied) book.mark(null)
      else if (bearing(book.pin, aircraft).distance > 1)
        book.mark({ x: aircraft.x, z: aircraft.z, label: 'Peregrine' })
    }
    if (
      !p.study &&
      !classes.contains('earth-menu') &&
      !classes.contains('settings') &&
      !classes.contains('palette')
    ) {
      const found = book.discover(pos)
      if (found) {
        if (!book.pin?.place && book.pin?.label === 'Unknown signal' && bearing(book.pin, found).distance < 1)
          book.mark({ x: found.x, z: found.z, label: found.name })
        flash('LANDMARK DISCOVERED', found.name, found.type + '   /   U for field notes')
      }
    }
    const vein = aircraft.occupied || p.airborne ? undefined : book.nearby(p)
    const tools =
      aircraft.occupied ||
      classes.contains('playing-flute') ||
      classes.contains('terraform') ||
      classes.contains('building')
    const { note, design, seeds, instrument } = tools ? {} : (nearbyFind(p, book) ?? {})
    const m = book.moonveil
    const pot = m && !tools && nearbyPot(p, m)
    sample.hidden =
      classes.contains('playing-flute') || (!instrument && !vein && !note && !design && !seeds && !pot)
    if (instrument)
      sample.textContent =
        'Q　' +
        {
          flute: 'Inspect wooden flute',
          desk: 'Use tracking desk',
          telescope: book.ridge.telescope ? 'Look through telescope' : 'Inspect telescope drive',
        }[instrument]
    else if (seeds) sample.textContent = 'Q　Recover Moonveil seeds'
    else if (pot && m)
      sample.textContent = planter(m, p.structures)
        ? 'Q　Check Moonveil'
        : 'Q　' + (m.pot ? 'Replant Moonveil' : 'Sow Moonveil seeds')
    else if (design) sample.textContent = 'Q　Inspect ' + stock[design].name
    else if (note?.id === 'PV-A') sample.textContent = 'Q　Read folded letter　·　PV-A'
    else if (note?.id === 'PV-B') sample.textContent = 'Q　Inspect contact sheet　·　PV-B'
    else if (note?.id === '02-C') sample.textContent = 'Q　Inspect unused tickets　·　02-C'
    else if (note) sample.textContent = 'Q　Read tablet ' + note.id + '　·　' + note.author
    else if (vein) sample.textContent = 'Q　Collect ' + vein.stone
    notice.hidden = expires <= climate.seconds
    course.hidden = !book.pin
    if (book.pin) {
      const { degrees, distance } = bearing(pos, book.pin)
      const turn = ((((degrees - (pos.yaw * 180) / Math.PI) % 360) + 540) % 360) - 180
      const direction =
        distance < 6 ? '◆' : Math.abs(turn) < 6 ? '↑' : Math.abs(turn) > 146 ? '↓' : turn < 0 ? '←' : '→'
      const text =
        direction +
        '　' +
        book.pin.label +
        (book.pin.altitude !== undefined ? '　' + Math.round(book.pin.altitude) + ' m' : '') +
        '　·　' +
        degreesText(degrees) +
        '　·　' +
        distanceText(distance)
      if (course.textContent !== text) course.textContent = text
    }
  }
  el('map-close').onclick = el('map-back').onclick = () => show(false)
  el('zoom-plus').onclick = () => map.zoom(1.5)
  el('zoom-minus').onclick = () => map.zoom(1 / 1.5)
  el('zoom-fit').onclick = map.reset
  el('recenter').onclick = map.center
  el('signals').onclick = () => el('signals').setAttribute('aria-pressed', String(map.toggle()))
  el('clear-pin').onclick = () => {
    book.mark(null)
    refresh()
  }
  return {
    bind: (i: typeof input, play: () => void) => {
      playFlute = play
      input = i
    },
    key,
    open: () => show(true),
    invalidate: map.invalidate,
    update,
    get hasFlute() {
      return !!book.ridge.flute || !p.structures.digSites.some((s) => s.kind === 'observatory')
    },
    get paused() {
      return ridge.visible || !atlas.hidden
    },
  }
}
