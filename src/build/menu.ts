import { catalogue, fixture, colors, finishes } from './parts'
import { surfaces, tints, type Style } from './materials'
import { thumbnail } from './thumbnails'
import { furnishing, stock } from './furniture/inventory'
import './menu.css'

const hex = (c: number) => '#' + c.toString(16).padStart(6, '0')
export function constructionMenu(
  select: (i: number) => void,
  paint: (i: number) => void,
  close: () => void,
  style: Style,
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
      <div id="keys"><b>Click</b> Place　<b>RMB</b> Remove　<b>R</b> Rotate　<b>±</b> Height　<b>G</b> Snap　<b>C</b> Trim　<b>I</b> Lighting　<b>X</b> Replace　<b>Ctrl Z / Y</b> Undo / Redo　<b>B</b> Exit</div>
    </div>
    <section id="catalogue" aria-label="Construction catalogue">
      <div id="kithead">
        <div class="kit-title"><img src="${import.meta.env.BASE_URL}mark.svg" alt=""><div><small>FRONTIER &nbsp; / &nbsp; CONSTRUCTION</small><h1>Field kit</h1></div></div>
        <label id="findpiece"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="10" cy="10" r="6"/><path d="m15 15 6 6"/></svg><input id="piece-search" type="search" placeholder="Search pieces" aria-label="Search pieces" autocomplete="off"><span id="piece-count"></span></label>
        <button id="kitclose">Return &nbsp; <kbd>Tab</kbd></button>
      </div>
      <div id="kitbody">
        <div id="browse-kit"><div id="groups"><div id="build-groups"></div><div id="object-groups"></div></div><div id="options"></div>
         <div id="description"></div>
        </div>
        <div id="spec">
         <div class="kit-title"><strong>Materials</strong><button id="restore-spec">Reset</button></div>
         <div id="faces"><button data-face="outer"><span>Outside / Top</span><b></b></button><button data-face="inner"><span>Inside / Below</span><b></b></button></div>
         <div id="surfaces"></div>
         <div class="choices"><small>GLASS</small><div id="glazing"></div></div>
         <div class="choices"><small>TINT</small><div id="tints"></div></div>
         <div class="choices"><small>TRIM</small><div id="finishes"></div></div>
         <p>Choose finishes, then select a piece. Settings carry over to the next placement. Use X to replace a matching piece.</p>
        </div>
      </div>
    </section>`
  const el = (id: string) => base.querySelector<HTMLElement>('#' + id)!
  const search = base.querySelector<HTMLInputElement>('#piece-search')!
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
    const b = button(
      'options',
      '<small>' + group + (i < 9 ? '　' + (i + 1) : '') + '</small><img alt=""><strong>' + name + '</strong>',
      () => select(i),
    )
    b.dataset.piece = key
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
      ? 'Factory keeps the original fabrics and finishes. Overrides apply to compatible surfaces. Select a piece, then R to rotate or X to refinish.'
      : 'Choose finishes, then select a piece. Settings carry over to the next placement. Use X to replace a matching piece.'
    el('description').textContent = name + '   /   ' + tip
  }
  function describeSelection() {
    const i = tiles[selected].hidden ? tiles.findIndex((b) => !b.hidden) : selected
    if (i === -1) el('description').textContent = ''
    else describe(i)
  }
  function filter() {
    const query = search.value.trim().toLowerCase()
    // Search hints only as a fallback. A deck that mentions a curved
    // facade must not take Enter away from the facade itself.
    const words = query.split(/\s+/)
    const matches = (s: string) => words.every((word) => s.toLowerCase().includes(word))
    const scores = catalogue.map(([key, title, category, tip]) => {
      if (group !== 'All' && category !== group && !(group === 'Lighting' && fixture(key))) return 0
      if (title.toLowerCase() === query) return 3
      const name = [title, category, key].join(' ')
      return matches(name) ? 2 : matches(name + ' ' + tip) ? 1 : 0
    })
    const best = Math.max(...scores)
    let n = 0
    groups.forEach((b) => b.classList.toggle('selected', b.textContent === group))
    tiles.forEach((b, i) => {
      b.hidden = !scores[i] || scores[i] < best
      if (!b.hidden) n++
    })
    el('options').scrollTop = 0
    el('piece-count').textContent = String(n)
    empty.hidden = !!n
    describeSelection()
    showImages()
  }
  search.oninput = () => {
    group = 'All'
    filter()
  }
  search.onkeydown = (e) => {
    if (e.code === 'Tab' || e.code === 'Escape') return
    e.stopPropagation()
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
  function open() {
    group = 'All'
    search.value = ''
    filter()
    render()
    tiles[selected].scrollIntoView({ block: 'nearest' })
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
    el('tools').innerHTML = Array.from({ length: 7 }, (_, j) => {
      const i = (index + j - 3 + catalogue.length) % catalogue.length
      return '<span class="' + (j === 3 ? 'current' : '') + '"><img alt="" src="' + image(i) + '"></span>'
    }).join('')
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
  return { selection, open, fit, save: el('save'), operate: el('operate') }
}
