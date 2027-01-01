import { library, type Blueprint } from './library'
import { ceiling, mounted } from './lighting/kit'
import { catalogue, fixture, colors, finishes, type Part, type Tool } from './parts'
import { surfaces, tints, type Style } from './materials'
import { thumbnail } from './thumbnails'
import { furnishing, stock } from './furniture/inventory'
import { selectionPanel, type EditSelection } from './selection'
import './menu.css'

const hex = (c: number) => '#' + c.toString(16).padStart(6, '0')
export function constructionMenu(
  select: (i: number) => void,
  paint: (i: number) => void,
  close: () => void,
  style: Style,
  current: () => Part[],
  use: (plan: Blueprint) => void,
  apply: EditSelection,
  available: (k: Tool) => boolean,
) {
  const base = document.createElement('div')
  base.id = 'workshop'
  document.body.append(base)
  base.innerHTML = `
    <div id="save" class="glass"></div>
    <div id="operate" class="glass" hidden></div>
    <div id="assembly">
      <div id="readout" class="glass"><b id="fit"></b><span id="measure"></span><div id="guide"></div></div>
      <div id="toolbelt" class="glass">
        <div id="swatch"></div>
        <div id="partname"><small>FIELD KIT</small><strong></strong></div>
        <div id="tools"></div>
        <div id="library"><kbd>Tab</kbd> Catalogue</div>
      </div>
      <div id="edit-keys" hidden></div>
      <div id="keys"><b>Click</b> Place　<b>RMB</b> Remove　<b>R</b> Rotate　<b>±</b> Height　<b>G</b> Snap　<b>V</b> Select　<b>Alt V</b> Contents　<b>Shift V</b> Connected　<b>Y</b> Pick　<b>P</b> Paint　<b>Ctrl Z / Y</b> Undo / Redo　<b>B</b> Exit</div>
    </div>
    <section id="catalogue" aria-label="Construction catalogue">
      <div id="kithead">
        <div class="kit-title"><img src="${import.meta.env.BASE_URL}mark.svg" alt=""><div><small>FRONTIER &nbsp; / &nbsp; CONSTRUCTION</small><h1>Field kit</h1></div></div>
        <label id="findpiece"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="10" cy="10" r="6"/><path d="m15 15 6 6"/></svg><input id="piece-search" type="search" placeholder="Search pieces" aria-label="Search pieces" autocomplete="off"><span id="piece-count"></span></label>
        <button id="kitclose">Return &nbsp; <kbd>Tab</kbd></button>
      </div>
      <div id="kit-nav">
        <button id="selection-tab" hidden>Selection</button><button id="parts-tab">Pieces</button><button id="stars-tab">★ Favourites</button><button id="plans-tab">Blueprints</button>
        <button id="plan-stars" hidden>★ Favourites only</button>
        <span id="kit-alert" role="status"></span>
        <div id="fit-filter"><button>Any fit</button><button>Floor</button><button>Tabletop</button><button>Wall</button><button>Ceiling</button></div>
      </div>
      <div id="plans" hidden>
        <div id="plan-list"></div>
        <div id="blueprint-editor"><small>LOCAL LIBRARY</small><h2>Save selection</h2><p id="plan-label"></p>
        <input id="plan-name" maxlength="42" autocomplete="off" placeholder="Blueprint name" aria-label="Blueprint name">
        <button id="plan-save">Save blueprint</button>
        <h3>In the field</h3>
        <p><b>V</b> toggles a piece. <b>Alt V</b> adds it with its contents. <b>Shift V</b> adds the connected structure. <b>Ctrl S</b> opens this panel.</p>
        <p>Select a card to preview. <b>R</b> turns 90°, <b>[ ]</b> turns 15° (Shift for 1°), <b>±</b> adjusts height and <b>Enter</b> builds. <b>Esc</b> cancels.</p>
        <p><b>X</b> matches a heading. <b>Shift Enter</b> keeps a copy ready. Groups get independent circuits. Blueprints stay in this browser across world seeds.</p></div>
      </div>
      <div id="kitbody">
        <div id="scope" hidden></div><div id="browse-kit"><div id="groups"><div id="build-groups"></div><div id="object-groups"></div></div><div id="options"></div>
         <div id="description"></div>
         <div id="quick-help"><b>★</b> Right-click to favourite　 ·　Hover a piece and press <b>1–9</b> to assign a slot</div>
         <div id="quickbar"></div>
        </div>
        <div id="spec">
         <div class="kit-title"><strong>Materials</strong><button id="restore-spec">Reset</button></div>
         <div id="faces"><button data-face="outer"><span>Outside / Top</span><b></b></button><button data-face="inner"><span>Inside / Below</span><b></b></button></div>
         <div id="surfaces"></div>
         <div class="choices"><small>GLASS</small><div id="glazing"></div></div>
         <div class="choices"><small>TINT</small><div id="tints"></div></div>
         <div class="choices"><small>TRIM</small><div id="finishes"></div></div>
         <p>Choose finishes, then select a piece. P repaints installed parts.</p>
        </div>
      </div>
    </section>`
  const el = (id: string) => base.querySelector<HTMLElement>('#' + id)!
  const search = base.querySelector<HTMLInputElement>('#piece-search')!
  const { kit, save, render: plans } = library(base, current, use)
  const slots = () =>
    kit.slots.map((tool, i) => (available(tool) ? catalogue.findIndex(([k]) => k === tool) : i))
  let starred = false,
    fitFilter = 'Any fit'
  function page(section: string) {
    const blue = section === 'plans',
      scope = section === 'selection'
    el('selection-tab').hidden = !current().length
    el('scope').hidden = !scope
    el('browse-kit').hidden = scope
    el('plan-stars').hidden = !blue
    search.value = ''
    search.placeholder = blue ? 'Search blueprints or contents' : 'Search pieces'
    search.setAttribute('aria-label', search.placeholder)
    starred = section === 'stars'
    for (const id of ['parts', 'stars', 'plans', 'selection'])
      el(id + '-tab').classList.toggle('selected', id === section)
    el('kitbody').hidden = blue
    el('findpiece').hidden = scope
    el('fit-filter').hidden = blue || scope
    el('plans').hidden = !blue
    if (blue) {
      plans()
      if (current().length) el('plan-name').focus()
      else search.focus()
    } else if (scope) {
      selectionPanel(el('scope'), current(), apply)
      render()
    } else {
      group = 'All'
      search.value = ''
      fitFilter = 'Any fit'
      filter()
      render()
    }
  }
  for (const id of ['parts', 'stars', 'plans', 'selection']) el(id + '-tab').onclick = () => page(id)
  const filters = Array.from(el('fit-filter').querySelectorAll('button'))
  for (const b of filters)
    b.onclick = () => {
      fitFilter = b.textContent!
      group = 'All'
      search.value = ''
      filter()
    }
  function surface(k: Tool) {
    if (ceiling(k)) return 'Ceiling'
    if (mounted(k)) return 'Wall'
    if (k === 'deskLamp') return 'Tabletop'
    if (furnishing(k))
      return stock[k].fit === 'wall' ? 'Wall' : stock[k].fit === 'small' ? 'Tabletop' : 'Floor'
    if (['bench', 'floorLamp', 'inset', 'beacon', 'flood', 'warning'].includes(k)) return 'Floor'
    return ''
  }
  const images = new Map<number, string>()
  let face: 'inner' | 'outer' = 'outer',
    selected = 0,
    finish = 0,
    group = 'All'
  function button(id: string, text: string, click: () => void) {
    const b = document.createElement('button')
    b.innerHTML = text
    b.onclick = click
    el(id).append(b)
    return b
  }
  const groups = ['All', ...new Set(catalogue.map((item) => item[2]))].map((name) =>
    button(
      Object.values(stock).some((item) => item.group === name) ? 'object-groups' : 'build-groups',
      name,
      () => {
        group = name
        search.value = ''
        filter()
      },
    ),
  )
  const tiles = catalogue.map(([key, name, group, hint], i) => {
    const b = button('options', '<small>' + group + '</small><img alt=""><strong>' + name + '</strong>', () =>
      select(i),
    )
    b.dataset.piece = key
    const star = document.createElement('span')
    star.className = 'star'
    star.title = 'Toggle favourite'
    b.append(star)
    star.onclick = b.oncontextmenu = (e) => {
      e.preventDefault()
      e.stopPropagation()
      if (kit.stars.includes(key)) kit.stars = kit.stars.filter((k) => k !== key)
      else kit.stars.push(key)
      save()
      const top = grid.scrollTop
      filter()
      grid.scrollTop = top
      showImages()
    }
    b.onmouseenter = b.onfocus = () => describe(i)
    b.onmouseleave = () => describeSelection()
    return b
  })
  const empty = document.createElement('p')
  empty.textContent = 'No matching pieces. Try another name or category.'
  el('options').append(empty)
  function describe(i: number) {
    const [kind, name, , tip] = catalogue[i]
    const prop = furnishing(kind)
    el('faces')
      .querySelectorAll('span')
      .forEach(
        (span, j) =>
          (span.textContent = prop ? (j ? 'Secondary' : 'Primary') : j ? 'Inside / Below' : 'Outside / Top'),
      )
    el('spec').querySelector('p')!.textContent = prop
      ? 'Factory keeps original fabrics. P repaints compatible surfaces.'
      : 'Choose finishes, then select a piece. P repaints installed parts.'
    el('description').textContent = name + '   /   ' + tip
  }
  function describeSelection() {
    const i = tiles[selected].hidden ? tiles.findIndex((b) => !b.hidden) : selected
    if (i === -1) el('description').textContent = ''
    else describe(i)
  }
  function filter() {
    for (const b of filters) b.classList.toggle('selected', b.textContent === fitFilter)
    el('stars-tab').textContent = '★ Favourites  ·  ' + kit.stars.length
    el('plans-tab').textContent = 'Blueprints  ·  ' + kit.plans.length
    const query = search.value.trim().toLowerCase()
    // Search hints only as a fallback. A deck that mentions a curved
    // facade must not take Enter away from the facade itself.
    const words = query.split(/\s+/)
    const matches = (s: string) => words.every((word) => s.toLowerCase().includes(word))
    const scores = catalogue.map(([key, title, category, tip]) => {
      if (!available(key)) return 0
      if ((starred && !kit.stars.includes(key)) || (fitFilter !== 'Any fit' && surface(key) !== fitFilter))
        return 0
      if (group !== 'All' && category !== group && !(group === 'Lighting' && fixture(key))) return 0
      if (title.toLowerCase() === query) return 3
      const name = [title, category, key].join(' ')
      return matches(name) ? 2 : matches(name + ' ' + tip) ? 1 : 0
    })
    const best = Math.max(...scores)
    let n = 0
    groups.forEach((b) => {
      b.classList.toggle('selected', b.textContent === group)
      if (b.textContent === 'Discoveries')
        b.hidden = !catalogue.some(([k, , g]) => g === 'Discoveries' && available(k))
    })
    tiles.forEach((b, i) => {
      b.classList.toggle('starred', kit.stars.includes(catalogue[i][0]))
      b.hidden = !scores[i] || scores[i] < best
      if (!b.hidden) n++
    })
    el('options').scrollTop = 0
    el('piece-count').textContent = String(n)
    empty.hidden = !!n
    empty.textContent =
      starred && !kit.stars.length
        ? 'Right-click a piece to add your first favourite.'
        : 'No matching pieces. Try another name or filter.'
    describeSelection()
    showImages()
  }
  search.oninput = () => {
    if (!el('plans').hidden) return plans()
    group = 'All'
    filter()
  }
  search.onkeydown = (e) => {
    if (e.code === 'Tab' || e.code === 'Escape') return
    e.stopPropagation()
    if (!el('plans').hidden) {
      if (e.code === 'Enter' && !e.repeat)
        el('plan-list').querySelector<HTMLButtonElement>('.use-plan')?.click()
      return
    }
    if (/^Digit[1-9]$/.test(e.code) && tiles.some((b) => b.matches(':hover'))) {
      e.preventDefault()
      if (!e.repeat) assign(Number(e.code.slice(-1)) - 1)
    }
    if (e.code === 'Enter' && !e.repeat) tiles.find((b) => !b.hidden)?.click()
  }
  const materials = surfaces.map(([id, name, c], i) => {
    const b = button('surfaces', '<i style="background-color:' + hex(c) + '"></i>' + name, () => {
      style[face] = i ? id : undefined
      redraw()
    })
    b.dataset.material = id
    return b
  })
  const glass = ['Clear', 'Smoked'].map((name, i) =>
    button('glazing', name, () => {
      style.smoked = !!i
      redraw()
    }),
  )
  function chip(id: string, name: string, c: number, fn: () => void) {
    const b = button(id, '<i style="background:' + hex(c) + '"></i>', fn)
    b.title = name
    b.setAttribute('aria-label', name)
    return b
  }
  const paints = finishes.map((name, i) => chip('finishes', name, colors[i], () => paint(i)))
  const stains = tints.map(([name, c], i) =>
    chip('tints', name, c, () => {
      style.tint = i
      redraw()
    }),
  )
  const faces = Array.from(el('faces').querySelectorAll('button'))
  faces.forEach(
    (b, i) =>
      (b.onclick = () => {
        face = i ? 'inner' : 'outer'
        redraw()
      }),
  )
  el('restore-spec').onclick = () => {
    style.inner = style.outer = style.tint = style.smoked = undefined
    face = 'outer'
    paint(0)
    redraw()
  }
  el('kitclose').onclick = close
  function image(i: number) {
    if (!images.has(i)) images.set(i, thumbnail(catalogue[i][0], finish, style))
    return images.get(i)!
  }
  function redraw() {
    images.clear()
    selection(selected, finish)
  }
  // Only rasterize visible rows and one row of lookahead on a finish change.
  const grid = el('options')
  function showImages() {
    const frame = grid.getBoundingClientRect()
    if (!frame.height) return
    const visible = tiles.map((b) => b.getBoundingClientRect())
    visible.forEach(({ top, bottom }, i) => {
      if (tiles[i].hidden || top > frame.bottom + 152 || bottom < frame.top - 152) return
      const img = tiles[i].querySelector('img')!
      if (img.getAttribute('src') !== image(i)) img.src = image(i)
    })
  }
  grid.onscroll = showImages
  function render() {
    showImages()
    if (!el('scope').hidden)
      el('spec').querySelector('p')!.textContent =
        'Factory uses the original finish. Apply affects compatible surfaces only.'
    materials.forEach((b, i) =>
      b.classList.toggle('selected', surfaces[i][0] === (style[face] ?? 'original')),
    )
    paints.forEach((b, i) => b.classList.toggle('selected', i === finish))
    stains.forEach((b, i) => b.classList.toggle('selected', i === (style.tint ?? 0)))
    glass.forEach((b, i) => b.classList.toggle('selected', i === Number(!!style.smoked)))
    faces.forEach((b, i) => {
      const f = i ? 'inner' : 'outer'
      b.classList.toggle('selected', face === f)
      b.querySelector('b')!.textContent = surfaces.find(([k]) => k === (style[f] ?? 'original'))![1]
    })
  }
  function open(blue = false) {
    page(blue ? 'plans' : current().length ? 'selection' : 'parts')
    if (!blue && !current().length) tiles[selected].scrollIntoView({ block: 'nearest' })
  }
  function selection(index: number, color: number) {
    if (finish !== color) images.clear()
    finish = color
    selected = index
    tiles.forEach((b, i) => b.classList.toggle('selected', i === index))
    const [kind, name] = catalogue[index]
    describeSelection()
    el('partname').querySelector('small')!.textContent =
      (style.outer ?? 'Factory').toUpperCase() + '  /  ' + finishes[finish].toUpperCase()
    el('partname').querySelector('strong')!.textContent = name
    el('partname').dataset.tool = kind
    el('swatch').style.background = hex(colors[finish])
    el('tools').innerHTML = slots()
      .map(
        (i, j) =>
          '<span class="' +
          (i === index ? 'current' : '') +
          '"><b>' +
          (j + 1) +
          '</b><img alt="" src="' +
          image(i) +
          '"></span>',
      )
      .join('')
    el('quickbar').replaceChildren()
    slots().forEach((i, j) => {
      const b = button('quickbar', '<b>' + (j + 1) + '</b><img alt="" src="' + image(i) + '">', () =>
        select(i),
      )
      b.title = catalogue[i][1]
      b.classList.toggle('selected', i === index)
    })
    if (document.body.classList.contains('palette')) render()
  }
  function fit(text: string, invalid: boolean, detail: string, tip: string) {
    const guide = el('guide')
    if (guide.textContent !== tip) guide.textContent = tip
    const fit = el('fit')
    if (fit.textContent !== text) fit.textContent = text
    fit.classList.toggle('invalid', invalid)
    const measure = el('measure')
    if (measure.textContent !== detail) measure.textContent = detail
  }
  function assign(slot: number) {
    const i = tiles.findIndex((b) => !b.hidden && b.matches(':hover'))
    if (i < 0 || !el('plans').hidden || !el('scope').hidden) return
    const j = slots().indexOf(i)
    if (j >= 0) kit.slots[j] = kit.slots[slot]
    kit.slots[slot] = catalogue[i][0]
    save()
    selection(selected, finish)
  }
  function editing(mode: 'select' | 'transfer' | 'normal') {
    const normal = mode === 'normal'
    el('keys').hidden = el('toolbelt').hidden = !normal
    el('edit-keys').hidden = normal
    el('edit-keys').innerHTML =
      mode === 'select'
        ? '<b>Tab</b> Filter　 <b>V</b> Toggle　 <b>Shift V</b> Connected　 <b>M</b> Move　 <b>Ctrl D</b> Duplicate　 <b>P</b> Paint　 <b>Ctrl S</b> Blueprint　 <b>Delete</b> Remove　 <b>RMB</b> Clear'
        : '<b>Enter</b> Confirm　 <b>R</b> Rotate　 <b>±</b> Height　 <b>G</b> Snap　 <b>Z</b> Pin　 <b>Arrows</b> Nudge　 <b>Shift</b> Fine　 <b>RMB</b> Cancel'
  }
  return { editing, assign, slots, redraw, selection, open, fit, save: el('save'), operate: el('operate') }
}
