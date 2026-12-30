import { link, recipe, types, seedLimit, seedCharacters, type WorldLink } from '../world/recipe'
import { DEFAULT_SEED } from '../world/field'

export function worldSettings(current: WorldLink) {
  const world = document.querySelector<HTMLSelectElement>('#world')!
  const panel = document.querySelector<HTMLFormElement>('#generator')!
  const type = panel.querySelector('select')!
  const seed = panel.querySelector('input')!
  const copy = panel.querySelector<HTMLButtonElement>('#share-world')!
  const feedback = panel.querySelector('output')!
  const named = String(current.saveKey).startsWith('slot:')
  if (named) world.add(new Option('Current save', 'slot'), 0)
  const active = named ? 'slot' : current.recipe ? 'aether-v2' : current.floating ? 'aether' : 'kestrel'
  world.value = active
  panel.hidden = named || !current.recipe
  for (const t of types) type.add(new Option(t, t))
  type.value = current.recipe?.type ?? types[0]
  seed.value = current.recipe?.seed ?? String(current.seed)
  const address = () => link(new URL(location.href), recipe(type.value, seed.value, current.recipe?.tuning))
  panel.onkeydown = (e) => {
    if (e.key !== 'Escape') e.stopPropagation()
  }
  panel.oninput = () => {
    feedback.textContent =
      seedCharacters(seed.value).length > seedLimit
        ? 'Only the first ' + seedLimit + ' characters will be used.'
        : ''
  }
  world.onchange = () => {
    panel.hidden = world.value !== 'aether-v2'
    if (!panel.hidden) {
      seed.focus()
      seed.select()
      return
    }
    if (world.value === active) return
    const dest = new URL(location.href)
    dest.searchParams.delete('slot')
    dest.searchParams.delete('tune')
    dest.searchParams.set('world', world.value)
    if (current.recipe || named) {
      dest.searchParams.delete('type')
      dest.searchParams.set('seed', String(DEFAULT_SEED))
    }
    location.assign(dest)
  }
  panel.onsubmit = (e) => {
    e.preventDefault()
    location.assign(address())
  }
  copy.onclick = async () => {
    const url = address()
    url.search = new URLSearchParams({
      world: 'aether-v2',
      type: url.searchParams.get('type')!,
      seed: url.searchParams.get('seed')!,
      ...(url.searchParams.has('tune') ? { tune: url.searchParams.get('tune')! } : {}),
    }).toString()
    url.hash = ''
    try {
      await navigator.clipboard.writeText(url.href)
      feedback.textContent = 'Terrain link copied. Builds stay local.'
    } catch {
      feedback.textContent = url.href
    }
  }
}
