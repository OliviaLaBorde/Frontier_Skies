import { catalogue, type Part, type Tool } from './parts'
import { channels, type Channel } from './creative'

export type EditSelection = (pieces: Part[], keys?: Channel[]) => void
export function selectionPanel(root: HTMLElement, parts: Part[], apply: EditSelection) {
  root.innerHTML = `<div class="scope-heading"><h2>Selected pieces</h2>
    <button id="scope-all">All</button><button id="scope-none">None</button></div>
    <div id="scope-types"></div>
    <div class="scope-heading"><strong id="scope-count"></strong><button id="keep-types">Keep in selection</button></div>
    <h3>Replace finishes</h3>
    <p>Choose materials on the right. Only checked finishes will change on the pieces above.</p>
    <div id="scope-channels"></div>
    <button id="apply-style">Apply finishes</button>`
  const button = (id: string) => root.querySelector<HTMLButtonElement>('#' + id)!
  const kinds = new Set<Tool>(parts.map((p) => p.kind))
  const mask = new Set<Channel>(['outer'])
  function selected() {
    return parts.filter((p) => kinds.has(p.kind))
  }
  function update() {
    const n = selected().length
    root.querySelector('#scope-count')!.textContent = n + ' of ' + parts.length + ' pieces'
    button('keep-types').disabled = !n
    button('apply-style').disabled = !n || !mask.size
    button('apply-style').textContent = 'Apply to ' + n + (n === 1 ? ' piece' : ' pieces')
  }
  function choice<K extends string>(list: string, key: K, name: string, set: Set<K>, count?: number) {
    const label = document.createElement('label')
    const check = document.createElement('input')
    check.type = 'checkbox'
    check.checked = set.has(key)
    check.value = key
    check.onchange = () => {
      if (check.checked) set.add(key)
      else set.delete(key)
      update()
    }
    label.append(check, name)
    if (count) {
      const n = document.createElement('b')
      n.textContent = String(count)
      label.append(n)
    }
    root.querySelector(list)!.append(label)
    return check
  }
  const counts = new Map<Tool, number>()
  for (const p of parts) counts.set(p.kind, (counts.get(p.kind) ?? 0) + 1)
  const boxes: HTMLInputElement[] = []
  for (const [kind, title] of catalogue)
    if (kinds.has(kind)) boxes.push(choice('#scope-types', kind, title, kinds, counts.get(kind)))
  channels.forEach((key, i) =>
    choice('#scope-channels', key, ['Outside / Top', 'Inside / Below', 'Tint', 'Glass', 'Trim'][i], mask),
  )
  for (const all of [true, false])
    button(all ? 'scope-all' : 'scope-none').onclick = () => {
      kinds.clear()
      for (const b of boxes) {
        b.checked = all
        if (all) kinds.add(b.value as Tool)
      }
      update()
    }
  button('keep-types').onclick = () => apply(selected())
  button('apply-style').onclick = () => apply(selected(), [...mask])
  update()
}
