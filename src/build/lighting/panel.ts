import './panel.css'
import { catalogue, fixture, type Part } from '../parts'
import { defaults, rgb, circuit, powerGrid } from './kit'
import type { LightRig } from './rig'

const swatches = ['#ff4927', '#ff9438', '#ffe4ac', '#f2faff', '#79dfff', '#76ffd0', '#b1a2ff', '#ff94ad']
const field = (key: string, title: string, min: number, max: number, step: number) =>
  '<label for="lt-' +
  key +
  '">' +
  title +
  '<output id="lt-' +
  key +
  '-value"></output></label><input type="range" id="lt-' +
  key +
  '" min="' +
  min +
  '" max="' +
  max +
  '" step="' +
  step +
  '">'
const hex = (p: Part) =>
  '#' +
  rgb(p.light!)
    .map((v) =>
      Math.round(255 * v)
        .toString(16)
        .padStart(2, '0'),
    )
    .join('')

export function inspectLight(part: Part, parts: Part[], rig: LightRig, finish: (edits: Part[]) => void) {
  const panel = part.kind === 'switchPanel'
  const v = { ...(part.light ?? defaults(part.kind)) }
  const item = { ...part, light: v }
  const near = parts.filter(
    (p) => fixture(p.kind) && !circuit(p) && Math.hypot(p.x - part.x, p.y - part.y, p.z - part.z) <= 10,
  )
  const modal = document.createElement('dialog')
  modal.id = 'lighting'
  modal.setAttribute('aria-labelledby', 'lt-title')
  modal.innerHTML = `
  <header>OUTPOST &nbsp; / &nbsp; LIGHTING <button id="lt-cancel" aria-label="Cancel">×</button></header>
  <h2 id="lt-title">${catalogue.find((k) => k[0] === part.kind)![1]}</h2>
  <section><label>${panel ? 'Circuit power' : 'Fixture power'}<input type="checkbox" id="lt-on"></label>
  ${panel ? '' : '<label>Only after dusk<input type="checkbox" id="lt-dusk"></label>'}</section>
  ${
    panel
      ? ''
      : `<section>
   ${field('kelvin', 'White temperature', 1800, 8000, 50)}
   <div class="tints">${swatches.map((c) => '<button aria-label="Tint ' + c + '" data-tint="' + c + '" style="background:' + c + '"></button>').join('')}
   <input type="color" aria-label="Custom colour" title="Custom colour" id="lt-color"></div>
   ${field('intensity', 'Intensity', 10, 300, 5)}
   ${field('range', 'Range', 2, 20, 0.5)}
  </section>`
  }
  <section>
   <label>Group<select id="lt-group">
    ${panel ? '' : '<option value="0">Independent</option>'}
    ${Array.from({ length: 12 }, (_, i) => '<option value="' + (i + 1) + '">Circuit ' + String(i + 1).padStart(2, '0') + '</option>').join('')}
   </select></label>
   ${panel ? '<label>Link unassigned within 10 m (' + near.length + ')<input type="checkbox" id="lt-link"></label>' : ''}
   <p id="lt-info"></p>
  </section>
  <footer><button id="lt-reset">${panel ? 'Cancel' : 'Reset light'}</button><button id="lt-save">Apply</button></footer>`
  document.body.appendChild(modal)
  const get = (key: string) => modal.querySelector<HTMLInputElement>('#lt-' + key)!
  const on = get('on'),
    group = get('group'),
    link = get('link')
  let edits: Part[] = []
  function update() {
    on.checked = item.active
    group.value = String(v.group)
    if (!panel) {
      get('dusk').checked = v.dusk
      get('color').value = hex(item)
      get('kelvin').value = String(v.kelvin)
      get('intensity').value = String(v.intensity * 100)
      get('range').value = String(v.range)
      get('kelvin-value').textContent = v.color ? v.color.toUpperCase() : v.kelvin + ' K'
      get('intensity-value').textContent = Math.round(v.intensity * 100) + '%'
      get('range-value').textContent = v.range.toFixed(1) + ' m'
    }
    const peers = parts.filter((p) => v.group && circuit(p) === v.group && p !== part)
    const switches = peers.filter((p) => p.kind === 'switchPanel')
    edits = [item]
    if (panel) {
      for (const p of switches) if (p.active !== item.active) edits.push({ ...p, active: item.active })
      if (link.checked)
        for (const p of near)
          edits.push({ ...p, light: { ...(p.light ?? defaults(p.kind)), group: v.group } })
    }
    const total = peers.length - switches.length + (panel ? (link.checked ? near.length : 0) : 1)
    const count = switches.length + Number(panel)
    const status = panel ? !item.active : !powerGrid(switches)({ ...item, active: true })
    get('info').textContent = v.group
      ? total +
        ' fixture' +
        (total === 1 ? '' : 's') +
        ' · ' +
        count +
        ' switch' +
        (count === 1 ? '' : 'es') +
        (status ? ' · Circuit off' : count ? ' · Circuit on' : ' · Add a wall switch')
      : 'Assign a circuit to control several lights from one wall switch.'
    rig.preview(edits)
  }
  function close(save = false) {
    if (!modal.open) return
    modal.close()
    modal.remove()
    if (!save) rig.preview()
    finish(save ? edits : [])
  }
  on.onchange = () => {
    item.active = on.checked
    update()
  }
  group.onchange = () => {
    v.group = Number(group.value)
    if (panel) item.active = powerGrid(parts)({ ...item, active: true })
    update()
  }
  if (panel) {
    link.disabled = !near.length
    link.onchange = update
  } else {
    get('dusk').onchange = () => {
      v.dusk = get('dusk').checked
      update()
    }
    get('kelvin').oninput = () => {
      v.kelvin = Number(get('kelvin').value)
      v.color = ''
      update()
    }
    get('color').oninput = () => {
      v.color = get('color').value
      update()
    }
    for (const b of modal.querySelectorAll<HTMLButtonElement>('[data-tint]'))
      b.onclick = () => {
        v.color = b.dataset.tint!
        update()
      }
    get('range').oninput = () => {
      v.range = Number(get('range').value)
      update()
    }
    get('intensity').oninput = () => {
      v.intensity = Number(get('intensity').value) / 100
      update()
    }
  }
  get('cancel').onclick = () => close()
  get('save').onclick = () => close(true)
  get('reset').onclick = () => {
    if (panel) return close()
    Object.assign(v, defaults(part.kind), { group: v.group })
    item.active = true
    update()
  }
  modal.oncancel = (e) => {
    e.preventDefault()
    close()
  }
  modal.onkeydown = (e) => {
    e.stopPropagation()
    if (e.repeat) return
    if (e.code === 'KeyI' || e.code === 'Escape') {
      e.preventDefault()
      close()
    } else if (
      e.code === 'Enter' &&
      !(e.target instanceof HTMLButtonElement) &&
      !(e.target instanceof HTMLSelectElement)
    ) {
      e.preventDefault()
      close(true)
    }
  }
  update()
  modal.showModal()
}
