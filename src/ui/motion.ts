import { defaults, motionSettings, ranges, type Motion } from '../sim/motion'
import './motion.css'

export function motionPanel(settings: Motion) {
  const key = 'frontier.motion.v1'
  const panel = document.getElementById('motion')!
  const button = document.getElementById('tune-motion')!
  const reduced = panel.querySelector<HTMLInputElement>('#reduce-motion')!
  const message = panel.querySelector<HTMLElement>('[role=status]')!
  const fields = new Map<keyof typeof ranges, HTMLInputElement>()
  const names = {
    look: 'Exploration',
    flightLook: 'Aircraft',
    slowSpeed: 'Slow camera',
    bob: 'Head bob',
    fov: 'Field of view offset',
  }
  try {
    const raw = localStorage.getItem(key)
    if (raw) Object.assign(settings, motionSettings(JSON.parse(raw)))
    else settings.reduced = matchMedia('(prefers-reduced-motion: reduce)').matches
  } catch {
    /* Session preferences remain available. */
  }
  function sync() {
    for (const [id, input] of fields) {
      const value = settings[id]
      input.value = String(value)
      input.disabled = id === 'bob' && settings.reduced
      input.parentElement!.querySelector('output')!.textContent = input.disabled
        ? 'Off'
        : id === 'slowSpeed'
          ? value + ' m/s'
          : id === 'fov'
            ? (value > 0 ? '+' : '') + value + '°'
            : value + '%'
    }
    reduced.checked = settings.reduced
  }
  function save() {
    sync()
    try {
      localStorage.setItem(key, JSON.stringify(settings))
      message.textContent = 'Saved on this browser.'
    } catch {
      message.textContent = 'Session only.'
    }
  }
  for (const id of Object.keys(names) as (keyof typeof ranges)[]) {
    const [min, max, step] = ranges[id]
    const label = document.createElement('label')
    label.innerHTML = names[id] + '<output></output><input type="range">'
    const input = label.querySelector('input')!
    input.id = 'motion-' + id
    input.setAttribute('aria-label', names[id])
    input.min = String(min)
    input.max = String(max)
    input.step = String(step)
    input.oninput = () => {
      settings[id] = input.valueAsNumber
      save()
    }
    fields.set(id, input)
    panel
      .querySelector(id === 'look' || id === 'flightLook' ? '#mouse-ranges' : '#view-ranges')!
      .append(label)
  }
  reduced.onchange = () => {
    settings.reduced = reduced.checked
    save()
  }
  panel.querySelector<HTMLButtonElement>('#motion-defaults')!.onclick = () => {
    Object.assign(settings, defaults)
    save()
  }
  const back = panel.querySelector<HTMLButtonElement>('#motion-back')!
  function close() {
    if (!panel.hidden) {
      panel.hidden = true
      button.focus()
    }
  }
  button.onclick = () => {
    panel.hidden = false
    panel.parentElement!.scrollTop = 0
    back.focus()
  }
  back.onclick = close
  panel.querySelector<HTMLButtonElement>('#motion-resume')!.onclick = () =>
    document.getElementById('resume')!.click()
  sync()
  return close
}
