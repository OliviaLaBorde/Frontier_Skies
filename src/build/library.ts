import { catalogue, type Tool, type Part } from './parts.ts'
import { valid } from './project.ts'
import { capture, footprint } from './creative.ts'
import { renderKit } from './thumbnails'

export type Blueprint = { name: string; items: Part[]; favorite?: boolean }
type Kit = { slots: Tool[]; stars: Tool[]; plans: Blueprint[] }
const key = 'frontier:field-kit:v1'

function load(): Kit {
  const kit: Kit = { slots: catalogue.slice(0, 9).map(([k]) => k), stars: [], plans: [] }
  const known = (tool: Tool) => catalogue.some(([k]) => k === tool)
  const raw = localStorage.getItem(key)
  if (!raw) return kit
  const saved = JSON.parse(raw) as Kit
  if (
    saved.slots.length !== 9 ||
    !saved.slots.every(known) ||
    !saved.stars.every(known) ||
    !saved.plans.every(
      (b) =>
        typeof b.name === 'string' &&
        (b.favorite === undefined || typeof b.favorite === 'boolean') &&
        b.items.length &&
        b.items.every(valid) &&
        new Set(b.items.map((p) => p.id)).size === b.items.length,
    )
  )
    throw Error('Unsupported field kit')
  return saved
}
export function library(root: HTMLElement, selection: () => Part[], use: (plan: Blueprint) => void) {
  const get = (id: string) => root.querySelector<HTMLElement>('#' + id)!
  const name = root.querySelector<HTMLInputElement>('#plan-name')!
  const message = get('kit-alert')
  let kit: Kit,
    readonly = false
  try {
    kit = load()
  } catch {
    kit = { slots: catalogue.slice(0, 9).map(([k]) => k), stars: [], plans: [] }
    readonly = true
    message.textContent = 'Library unavailable · Session only'
  }
  function save() {
    if (readonly) return
    try {
      localStorage.setItem(key, JSON.stringify(kit))
      message.textContent = ''
    } catch {
      message.textContent = 'Storage full or unavailable · Changes only in this session'
    }
  }
  const cache = new WeakMap<Blueprint, string>()
  let starred = false
  const search = root.querySelector<HTMLInputElement>('#piece-search')!
  const labels = new Map(catalogue.map(([kind, title, group]) => [kind, title + ' ' + group]))
  get('plan-stars').onclick = () => {
    starred = !starred
    render()
  }
  function render() {
    const list = get('plan-list')
    list.replaceChildren()
    const count = selection().length
    get('plan-label').textContent = count ? count + ' selected' : 'Select pieces with V first'
    name.disabled = !count
    ;(get('plan-save') as HTMLButtonElement).disabled = !count
    get('plans-tab').textContent = 'Blueprints  ·  ' + kit.plans.length
    const query = search.value.trim().toLowerCase()
    get('plan-stars').classList.toggle('selected', starred)
    get('plan-stars').setAttribute('aria-pressed', String(starred))
    const matches = kit.plans
      .filter(
        (p) =>
          (!starred || p.favorite) &&
          (!query ||
            p.name.toLowerCase().includes(query) ||
            p.items.some((part) => labels.get(part.kind)?.toLowerCase().includes(query))),
      )
      .sort((a, b) => Number(!!b.favorite) - Number(!!a.favorite))
    get('piece-count').textContent = String(matches.length)
    for (const plan of matches) {
      const card = document.createElement('article')
      card.innerHTML =
        '<button class="use-plan"><img alt=""><strong></strong><span></span></button><div class="plan-actions"><button class="star-plan" aria-label="Favourite blueprint">★</button><button class="rename-plan">Rename</button><button class="erase-plan">Delete</button></div><div class="plan-edit" hidden><input maxlength="42" aria-label="Rename blueprint"><button>Save</button><button>Cancel</button></div>'
      const { width, depth } = footprint(plan.items)
      card.querySelector('strong')!.textContent = plan.name
      card.querySelector('span')!.textContent =
        plan.items.length + ' pcs  /  ' + width.toFixed(1) + ' × ' + depth.toFixed(1) + ' m'
      const img = card.querySelector('img')!
      if (!cache.has(plan)) cache.set(plan, renderKit(plan.items))
      img.src = cache.get(plan)!
      const [place, star, rename, erase, confirm, cancel] = card.querySelectorAll('button')
      const field = card.querySelector('input')!
      const editor = card.querySelector<HTMLElement>('.plan-edit')!
      star.setAttribute('aria-pressed', String(!!plan.favorite))
      star.onclick = () => {
        plan.favorite = !plan.favorite
        save()
        render()
      }
      rename.onclick = () => {
        editor.hidden = false
        field.value = plan.name
        field.focus()
        field.select()
      }
      cancel.onclick = () => {
        editor.hidden = true
      }
      confirm.onclick = () => {
        const title = field.value.trim()
        if (!title || kit.plans.some((p) => p !== plan && p.name.toLowerCase() === title.toLowerCase())) {
          field.setCustomValidity(title ? 'Name already in use' : 'Enter a name')
          field.reportValidity()
          return
        }
        plan.name = title
        search.value = ''
        save()
        render()
      }
      field.oninput = () => field.setCustomValidity('')
      field.onkeydown = (e) => {
        e.stopPropagation()
        if (e.code === 'Enter' && !e.repeat) confirm.click()
        if (e.code === 'Escape') cancel.click()
      }
      place.onclick = () => use(plan)
      erase.onclick = () => {
        if (erase.textContent === 'Delete') {
          erase.textContent = 'Confirm removal'
          return
        }
        kit.plans = kit.plans.filter((p) => p !== plan)
        save()
        render()
      }
      erase.onblur = () => (erase.textContent = 'Delete')
      list.append(card)
    }
    if (!matches.length) list.innerHTML = '<p>No matching blueprints. Try another name or piece.</p>'
    if (!kit.plans.length) list.innerHTML = '<p>Save your first blueprint to reuse it in any local world.</p>'
  }
  function store() {
    const title = name.value.trim()
    const parts = selection()
    if (!parts.length) return
    if (!title || kit.plans.some((p) => p.name.toLowerCase() === title.toLowerCase())) {
      get('plan-label').textContent = title ? 'Name already in use' : 'Enter a name'
      name.focus()
      return
    }
    kit.plans.unshift({ name: title, items: capture(parts) })
    search.value = ''
    starred = false
    name.value = ''
    save()
    render()
  }
  get('plan-save').onclick = store
  name.onkeydown = (e) => {
    if (e.code === 'Tab' || e.code === 'Escape') return
    e.stopPropagation()
    if (e.code === 'Enter' && !e.repeat) store()
  }
  return { kit, save, render }
}
