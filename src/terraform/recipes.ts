import type { Grounds } from './grounds'
import type { drill } from './drill'
import { brushes, alignments, type Profile } from './refine'
import type { Brush } from './field'
import { patterns } from './lumen'
import { finishes } from './landscape'
import './recipes.css'

type Paint = Omit<Grounds['paint'], 'mix'>
type Entry = { name: string } & ({ mode: 'Paint'; brush: Paint } | { mode: 'Excavate'; brush: Profile })
const storageKey = 'frontier.brushes.v1'
function valid(e: Entry) {
  const num = (v: number, min: number, max: number) => Number.isFinite(v) && v >= min && v <= max
  if (!e || typeof e.name !== 'string' || !e.name.trim() || e.name.length > 32 || !e.brush) return false
  if (e.mode === 'Excavate') {
    const b = e.brush
    return (
      brushes.includes(b.name) &&
      alignments.includes(b.align) &&
      num(b.radius, 1, 8) &&
      num(b.depth, 0, 6) &&
      num(b.height, 1, 12) &&
      num(b.length, 1, 16) &&
      num(b.offset, -1, 1) &&
      num(b.yaw, 0, 359) &&
      num(b.tilt, -90, 90) &&
      num(b.strength, 0.1, 1) &&
      typeof b.fill === 'boolean' &&
      typeof b.level === 'boolean'
    )
  }
  if (e.mode !== 'Paint') return false
  const b = e.brush,
    glow = b.material >= finishes.length
  return (
    Number.isInteger(b.material) &&
    num(b.material, 0, finishes.length + patterns.length - 1) &&
    num(b.radius, 1, glow ? 8 : 24) &&
    num(b.strength, 0.005, 1) &&
    num(b.hardness, 0, 0.95) &&
    typeof b.square === 'boolean' &&
    typeof b.line === 'boolean' &&
    Array.isArray(b.parts) &&
    (!b.parts.length || b.parts.length === (glow ? patterns.length : finishes.length)) &&
    b.parts.every((v) => num(v, 0, 100)) &&
    Array.isArray(b.style) &&
    b.style.length === 3 &&
    b.style.every((v) => num(v, 0, 200))
  )
}
const colors = [
  '#68cbb7',
  '#ed925b',
  '#f9e4bf',
  '#a387df',
  '#8292a4',
  '#52e6c9',
  '#bb97ff',
  '#ff9758',
  '#f06a90',
  '#bbf066',
  '#78cbff',
  '#e5a2ff',
]
export function recipes(
  root: HTMLElement,
  brush: Brush,
  site: Grounds,
  rock: ReturnType<typeof drill>,
  refresh: () => void,
) {
  const box = document.createElement('div')
  box.id = 'recipes'
  box.hidden = true
  root.querySelector('.tf-cols')!.append(box)
  box.innerHTML = `<div id="ink-controls"><div class="tf-title">Pigment mix <button id="ink-single">Reset</button></div>
  <div id="ink-strip"></div><div id="pigments"></div><div id="ink-style"></div>
  <p>Balance the colours here. Strength sets coverage. Press Y over paint to sample a mix.</p></div>
  <div id="rock-notes"><div class="tf-title">Fine work</div>
  <p><kbd>X</kbd> Alternate cut and finish brushes. Each remembers its own settings.</p>
  <p><kbd>Z</kbd> Pin your aim on uneven rock. Move around to check the preview, then click to apply. Press again to release.</p></div>
  <div class="tf-title" id="shelf-title"></div>
  <div id="save-brush"><input id="brush-name" maxlength="32" placeholder="Name this brush" aria-label="Brush name" autocomplete="off"><button id="keep-brush">Save</button></div>
  <div role="status"></div><div id="brush-list"></div>`
  const el = (id: string) => box.querySelector<HTMLElement>('#' + id)!
  const name = el('brush-name') as HTMLInputElement
  const status = box.querySelector<HTMLElement>('[role=status]')!
  let entries: Entry[] = [],
    readOnly = false
  try {
    const stored = JSON.parse(localStorage.getItem(storageKey) ?? '[]')
    if (!Array.isArray(stored) || !stored.every(valid)) throw Error()
    entries = stored
  } catch {
    readOnly = true
    status.textContent = 'Brush library unavailable · Session only'
  }
  const write = () => {
    if (readOnly) return
    try {
      localStorage.setItem(storageKey, JSON.stringify(entries))
      status.textContent = 'Saved on this browser'
    } catch {
      status.textContent = 'Storage unavailable · Session only'
    }
  }
  function list() {
    const target = el('brush-list')
    target.replaceChildren()
    for (const e of entries) {
      if (e.mode !== brush.tool) continue
      const row = document.createElement('div')
      row.innerHTML = '<button><b></b><small></small></button><button>×</button>'
      const [apply, remove] = row.querySelectorAll('button')
      apply.querySelector('b')!.textContent = e.name
      apply.querySelector('small')!.textContent =
        e.mode === 'Excavate'
          ? e.brush.name + ' · ' + e.brush.radius + ' m'
          : (e.brush.material >= 5 ? 'Glow' : 'Ground') +
            ' · ' +
            Math.round(e.brush.strength * 1000) / 10 +
            '%'
      apply.onclick = () => {
        if (e.mode === 'Paint') {
          site.reset()
          const b = structuredClone(e.brush)
          site.chooseMaterial(b.material)
          Object.assign(site.paint, {
            radius: b.radius,
            strength: b.strength,
            hardness: b.hardness,
            square: b.square,
            line: b.line,
            style: b.style,
          })
          if (b.parts.length) site.blend(b.parts)
        } else rock.restore({ ...e.brush })
        refresh()
        status.textContent = e.name + ' applied'
      }
      remove.setAttribute('aria-label', 'Remove ' + e.name)
      remove.onclick = () => {
        if (remove.textContent === '×') {
          remove.textContent = 'Delete?'
          return
        }
        entries = entries.filter((v) => v !== e)
        write()
        list()
      }
      remove.onblur = () => {
        remove.textContent = '×'
      }
      target.append(row)
    }
  }
  const save = () => {
    const title = name.value.trim()
    if (
      !title ||
      entries.some((e) => e.mode === brush.tool && e.name.toLowerCase() === title.toLowerCase())
    ) {
      status.textContent = title ? 'Name already used' : 'Enter a name'
      name.focus()
      return
    }
    const { mix: _, ...settings } = site.paint
    const e: Entry =
      brush.tool === 'Paint'
        ? { name: title, mode: 'Paint', brush: structuredClone(settings) }
        : { name: title, mode: 'Excavate', brush: { ...rock.settings } }
    if (!valid(e)) {
      status.textContent = 'Check the brush settings'
      return
    }
    entries.unshift(e)
    name.value = ''
    write()
    list()
  }
  el('keep-brush').onclick = save
  name.onkeydown = (e) => {
    if (e.code === 'Tab' || e.code === 'Escape') return
    e.stopPropagation()
    if (e.code === 'Enter' && !e.repeat) save()
  }
  const paint = site.paint
  let layer = -1,
    mode = ''
  function range(
    parent: string,
    id: string,
    title: string,
    max: number,
    color: string,
    set: (n: number) => void,
  ) {
    const row = document.createElement('label')
    row.innerHTML = '<span></span><input type="range" min="0"><output></output>'
    row.querySelector('span')!.textContent = title
    const input = row.querySelector('input')!
    input.id = id
    input.setAttribute('aria-label', title)
    input.max = String(max)
    input.style.accentColor = color
    input.oninput = () => {
      set(input.valueAsNumber)
      sync()
    }
    el(parent).append(row)
  }
  const traits = ['Pattern size', 'Point density', 'Glow intensity']
  traits.forEach((title, k) =>
    range('ink-style', 'ink-' + k, title, 200, '#ffbe6c', (v) => {
      paint.style[k] = v
    }),
  )
  const parts = () =>
    paint.parts.length
      ? paint.parts.slice()
      : (layer ? patterns : finishes).map((_, i) => (i + layer === paint.material ? 100 : 0))
  function sync() {
    const weights = parts(),
      sum = weights.reduce((a, b) => a + b, 0)
    let start = 0
    el('ink-strip').style.background =
      'linear-gradient(90deg,' +
      weights
        .map((v, i) => {
          const from = start
          start += (v * 100) / sum
          return colors[layer + i] + ' ' + from + '% ' + start + '%'
        })
        .join(',') +
      ')'
    el('pigments')
      .querySelectorAll('input')
      .forEach((s, i) => {
        s.value = String(weights[i])
        s.nextElementSibling!.textContent = Math.round((100 * weights[i]) / sum) + '%'
      })
    el('ink-style').hidden = !layer
    el('ink-style')
      .querySelectorAll('input')
      .forEach((s, i) => {
        const v = paint.style[i]
        s.value = String(v)
        s.nextElementSibling!.textContent = i
          ? v + '%'
          : (v <= 100 ? 0.5 + v / 200 : v / 100).toFixed(2) + '×'
      })
  }
  el('ink-single').onclick = () => {
    site.chooseMaterial(paint.material)
    paint.style = [100, 100, 100]
    refresh()
  }
  return () => {
    box.hidden = brush.tool !== 'Paint' && brush.tool !== 'Excavate'
    if (box.hidden) return
    const mixing = brush.tool === 'Paint'
    if (mode !== brush.tool) {
      mode = brush.tool
      el('ink-controls').hidden = !mixing
      el('rock-notes').hidden = mixing
      el('shelf-title').textContent = mixing ? 'Paint recipes' : 'Saved brushes'
      if (!readOnly) status.textContent = ''
      list()
    }
    if (!mixing) return
    const start = site.glowing() ? finishes.length : 0
    if (start !== layer) {
      layer = start
      el('pigments').replaceChildren()
      site.materials.slice(start, start + (start ? patterns.length : finishes.length)).forEach((title, i) => {
        range('pigments', 'pigment-' + i, title, 100, colors[i + start], (v) => {
          const weights = parts()
          weights[i] = v
          site.blend(weights)
          refresh()
        })
      })
    }
    sync()
  }
}
