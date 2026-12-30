import {
  activeGraphics,
  choices,
  defaults,
  presets,
  saveGraphics,
  sliders,
  treeRadius,
  type Field,
  type Graphics,
  type Preferences,
  type Quality,
} from '../render/graphics'
import './graphics.css'

const get = <T extends HTMLElement = HTMLElement>(id: string) => document.querySelector<T>(id)!
export function graphicsPanel(initial: Preferences, alien: boolean, apply: (setting: Graphics) => void) {
  const panel = get('#graphics')
  const opener = get('#tune-graphics')
  const selector = get<HTMLSelectElement>('#quality')
  const preset = get<HTMLSelectElement>('#graphics-preset')
  for (const option of selector.options) preset.add(option.cloneNode(true) as HTMLOptionElement)
  const resolution = get<HTMLSelectElement>('#resolution')
  const status = get('#graphics-save')
  let pref = initial
  const current = () => activeGraphics(pref)
  const fields = new Map<
    Field,
    {
      input: HTMLInputElement | HTMLSelectElement
      label: string
      format: (v: number) => string
      output?: HTMLElement
    }
  >()
  function field(group: string, key: Field, label: string, format: (v: number) => string, tip: string) {
    const box = document.createElement('div')
    const title = document.createElement('label')
    const id = 'gfx-' + key
    title.htmlFor = id
    title.textContent = label
    box.append(title)
    const edit = (value: number) => custom({ ...current(), [key]: value })
    if (Object.hasOwn(sliders, key)) {
      const [min, max, step] = sliders[key as keyof typeof sliders]
      const input = document.createElement('input')
      Object.assign(input, { id, type: 'range', min, max, step })
      const output = document.createElement('output')
      title.append(output)
      input.oninput = () => {
        output.textContent = format(+input.value)
      }
      // A drag can cross many expensive terrain / scatter rebuilds.
      input.onchange = () => edit(+input.value)
      box.append(input)
      fields.set(key, { input, label, format, output })
    } else {
      const input = document.createElement('select')
      input.id = id
      for (const value of choices[key as keyof typeof choices])
        input.add(new Option(format(value), String(value)))
      input.onchange = () => edit(+input.value)
      box.append(input)
      fields.set(key, { input, label, format })
    }
    const note = document.createElement('div')
    note.className = 'graphics-tip'
    note.id = id + '-tip'
    note.textContent = tip
    fields.get(key)!.input.setAttribute('aria-describedby', note.id)
    box.append(note)
    get('#graphics-' + group).append(box)
  }
  const metres = (v: number) => Math.round(v) + ' m'
  const percent = (v: number) => Math.round(v) + '%'
  field(
    'ranges',
    'terrain',
    'Terrain detail',
    (v) => metres((212 * v) / 100),
    'Fine mesh radius · farther bands scale too',
  )
  field(
    'ranges',
    'trees',
    'Full 3D trees',
    (v) => metres(treeRadius(alien, v)),
    'Twice the radius covers four times the area',
  )
  field('ranges', 'grassRange', 'Grass reach', metres, 'Blades fade into the terrain')
  field('ranges', 'density', 'Grass density', percent, 'More blades per meadow cell')
  field(
    'ranges',
    'canopy',
    'Distant vegetation',
    (v) => (v ? metres(v) : 'Horizon'),
    'Fades distant forest silhouettes',
  )
  field('ranges', 'shadowRange', 'Sun shadow reach', metres, 'Wider coverage softens edges')
  field('light', 'shadow', 'Shadow map', (v) => v + ' × ' + v, 'Larger maps sharpen nearby shadows')
  field(
    'light',
    'water',
    'Water reflections',
    (v) => (v ? 'Scene · ' + v + ' px' : 'Sky only'),
    'Sky skips a second view of the world',
  )
  field(
    'light',
    'lights',
    'Outpost lighting',
    (v) => ({ 12: 'Low', 20: 'Medium', 28: 'High' })[v] + ' · ' + v + ' lights',
    'Steady direct lights near the camera',
  )
  field(
    'light',
    'atmosphere',
    'Atmosphere',
    (v) => (v ? 'Full' : 'Light'),
    'Light reduces motes and disables bloom',
  )
  field(
    'render',
    'scale',
    'Render scale',
    (v) => (v === 1 ? '100% · Native' : percent(100 / v)),
    'Scene resolution per axis',
  )
  field(
    'render',
    'adaptive',
    'Adaptive resolution',
    (v) => ['Off', 'Outposts & caves', 'Everywhere'][v],
    'Down to 68% of scale',
  )
  field('render', 'cap', 'Frame limit', (v) => (v ? v + ' FPS' : 'Unlimited'), 'Rendering only')

  function sync() {
    const g = current()
    selector.value = preset.value = pref.quality
    resolution.parentElement!.hidden = pref.quality !== 'balanced'
    resolution.value = pref.balancedAuto ? 'auto' : 'native'
    get('#tune-graphics span').textContent = percent(100 / g.scale) + ' scale  ›'
    get('#gfx-scale-tip').textContent = g.scale < 1 ? 'Supersampling active' : 'Scene resolution per axis'
    for (const [key, { input, format, output }] of fields) {
      input.value = String(g[key])
      if (output) {
        output.textContent = format(g[key])
        input.setAttribute('aria-valuetext', output.textContent)
      }
    }
    const pixels = 1 / g.scale ** 2
    const diff = Math.round(100 * (pixels - 1))
    get('#graphics-cost').textContent =
      (diff === 0
        ? 'Native pixel count'
        : Math.abs(diff) + '% ' + (diff > 0 ? 'more' : 'fewer') + ' pixels') +
      (g.adaptive ? ' at full scale' : '')
    panel.style.setProperty('--pixel-load', 64 * pixels + '%')
    panel.classList.toggle('supersampled', pixels > 1)
  }
  function commit() {
    sync()
    status.textContent = saveGraphics(pref)
      ? pref.quality === 'custom'
        ? 'Custom saved on this browser.'
        : 'Adjustments save to Custom on this browser.'
      : 'Storage unavailable · session only'
    apply(current())
  }
  function settings(quality: Quality) {
    pref.quality = quality
    commit()
  }
  function custom(g: Graphics) {
    pref.custom = g
    settings('custom')
  }
  selector.onchange = preset.onchange = (e) => settings((e.target as HTMLSelectElement).value as Quality)
  resolution.onchange = () => {
    pref.balancedAuto = resolution.value === 'auto'
    commit()
  }
  get('#long-views').onclick = () =>
    custom({ ...activeGraphics({ ...pref, quality: 'balanced' }), terrain: presets.ultra.terrain })
  get('#native-ultra').onclick = () => custom({ ...presets.ultra, scale: 1 })
  get('#graphics-reset').onclick = () => {
    pref = defaults()
    commit()
    panel.parentElement!.scrollTop = 0
  }
  function close() {
    if (panel.hidden) return
    panel.hidden = true
    opener.focus()
  }
  opener.onclick = () => {
    panel.hidden = false
    panel.parentElement!.scrollTop = 0
    get('#graphics-back').focus()
  }
  get('#graphics-back').onclick = close
  get('#graphics-resume').onclick = () => get('#resume').click()
  sync()
  return {
    settings,
    close,
    describe() {
      const g = current()
      return [pref.quality, ...Array.from(fields, ([key, f]) => f.label + ' ' + f.format(g[key]))].join(' · ')
    },
    meter(renderer: string, width: number, height: number, fps: number) {
      if (panel.hidden) return
      get('#graphics-buffer').textContent = renderer + '  ·  ' + width + ' × ' + height
      get('#graphics-rate').textContent = fps.toFixed(1) + ' FPS  ·  ' + (1000 / fps).toFixed(1) + ' ms'
    },
  }
}
