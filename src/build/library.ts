import { catalogue, type Tool, type Part } from './parts.ts'
import { valid } from './project.ts'
import { capture, footprint } from './creative.ts'
import { renderKit } from './thumbnails'

export type Blueprint = { name: string; items: Part[] }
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
  function render() {
    const list = get('plan-list')
    list.replaceChildren()
    const count = selection().length
    get('plan-label').textContent = count ? count + ' selected' : 'Select pieces with V first'
    name.disabled = !count
    ;(get('plan-save') as HTMLButtonElement).disabled = !count
    get('plans-tab').textContent = 'Blueprints  ·  ' + kit.plans.length
    for (const plan of kit.plans) {
      const card = document.createElement('article')
      card.innerHTML =
        '<button class="use-plan"><img alt=""><strong></strong><span></span></button><button class="erase-plan">Delete</button>'
      const { width, depth } = footprint(plan.items)
      card.querySelector('strong')!.textContent = plan.name
      card.querySelector('span')!.textContent =
        plan.items.length + ' pcs  /  ' + width.toFixed(1) + ' × ' + depth.toFixed(1) + ' m'
      const img = card.querySelector('img')!
      if (!cache.has(plan)) cache.set(plan, renderKit(plan.items))
      img.src = cache.get(plan)!
      const [place, erase] = card.querySelectorAll('button')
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
