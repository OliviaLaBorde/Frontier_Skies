import { Fingering, keys, notes } from '../audio/flute'
import type { sound } from '../audio/sound'
import './flute.css'

// A tab-local audition. Stream directly from the chosen file through the
// Music fader, with no copy in the world save or the deployment.
function track(panel: HTMLElement, player: HTMLAudioElement) {
  const file = panel.querySelector<HTMLInputElement>('#flute-file')!
  const name = panel.querySelector<HTMLElement>('#flute-track')!
  const toggle = panel.querySelector<HTMLButtonElement>('#flute-toggle')!
  const repeat = panel.querySelector<HTMLSelectElement>('#flute-repeat')!
  let timer = 0
  function cancel() {
    window.clearTimeout(timer)
    timer = 0
    toggle.textContent = player.paused ? 'Play' : 'Pause'
  }
  function failed() {
    cancel()
    name.textContent = 'Cannot play this file'
    toggle.disabled = true
  }
  function play() {
    cancel()
    void player.play().catch((error) => {
      if (error.name !== 'AbortError') failed()
    })
  }
  file.onchange = () => {
    const clip = file.files?.[0]
    if (!clip) return
    if (player.src) URL.revokeObjectURL(player.src)
    player.src = URL.createObjectURL(clip)
    file.value = ''
    name.textContent = clip.name
    toggle.disabled = false
    play()
  }
  player.onplaying = cancel
  player.onpause = cancel
  player.onerror = failed
  player.onended = () => {
    cancel()
    if (repeat.value === 'rest') {
      timer = window.setTimeout(play, 30000 + Math.random() * 60000)
      toggle.textContent = 'Stop rest'
    }
  }
  repeat.onchange = () => {
    cancel()
    player.loop = repeat.value === 'loop'
  }
  toggle.onclick = () => {
    if (timer) cancel()
    else if (player.paused) play()
    else player.pause()
  }
  panel.querySelector<HTMLButtonElement>('#flute-load')!.onclick = () => file.click()
}

export function flutePanel(
  audio: ReturnType<typeof sound>,
  clear: () => void,
  capture: () => void,
  mixer: () => void,
) {
  const panel = document.createElement('section')
  panel.id = 'flute'
  panel.hidden = true
  panel.setAttribute('aria-label', 'Child’s flute')
  panel.innerHTML = `
    <div class="flute-head">
      <svg viewBox="0 0 32 32" aria-hidden="true"><g transform="rotate(42 16 16)" stroke="currentColor" stroke-width="1.5" fill="none"><path d="M13 2h6v6l-1 2v15l1 4h-6l1-4V10l-1-2zM13 7h6m-5 18h4"/><path stroke-linecap="round" d="M16 12h0m0 3h0m0 3h0m0 3h0"/></g></svg>
      <strong>Child’s flute</strong>
      <button id="flute-sound" aria-expanded="false" aria-controls="flute-options">Sound check</button>
      <button id="flute-close"><kbd>Esc</kbd> Put away</button>
    </div>
    <div id="flute-options" hidden>
      <label>Air <input type="range" min="0" max="100" value="45" id="flute-air"></label>
      <button id="flute-mix"><kbd>F3</kbd> Mixer</button>
      <input id="flute-file" type="file" accept="audio/*" hidden>
      <button id="flute-load">Open audio…</button>
      <span id="flute-track" role="status">Local file only</span>
      <button id="flute-toggle" disabled>Play</button>
      <select id="flute-repeat" aria-label="Music playback"><option value="once">Once</option><option value="loop">Loop</option><option value="rest">Rest 30–90 s</option></select>
    </div>
    <div class="flute-keys">${notes.map((note, i) => `<button aria-pressed="false" aria-label="${note} on ${keys[i]}"><span>${note}</span><kbd>${keys[i]}</kbd></button>`).join('')}</div>`
  document.body.append(panel)
  track(panel, audio.recording)
  const options = panel.querySelector<HTMLElement>('#flute-options')!
  const soundCheck = panel.querySelector<HTMLButtonElement>('#flute-sound')!
  soundCheck.onclick = () => {
    options.hidden = !options.hidden
    soundCheck.setAttribute('aria-expanded', String(!options.hidden))
  }
  const air = panel.querySelector<HTMLInputElement>('#flute-air')!
  air.oninput = () => audio.air(air.valueAsNumber / 100)
  panel.querySelector<HTMLButtonElement>('#flute-mix')!.onclick = mixer

  const fingers = new Fingering()
  let current: number | undefined
  const buttons = Array.from(panel.querySelectorAll<HTMLButtonElement>('.flute-keys button'))
  function soundNote() {
    const next = fingers.note
    if (current === next) return
    if (current !== undefined) buttons[current].setAttribute('aria-pressed', 'false')
    if (next !== undefined) buttons[next].setAttribute('aria-pressed', 'true')
    current = next
    audio.play(next)
  }
  function release(id: string) {
    fingers.release(id)
    soundNote()
  }
  function quiet() {
    fingers.clear()
    soundNote()
  }
  buttons.forEach((button, i) => {
    button.onpointerdown = (e) => {
      if (e.button !== 0) return
      button.setPointerCapture(e.pointerId)
      fingers.press(String(e.pointerId), i)
      soundNote()
    }
    button.onlostpointercapture = (e) => release(String(e.pointerId))
    button.onkeydown = (e) => {
      if (e.code === 'Space' || e.code === 'Enter') {
        e.preventDefault()
        e.stopPropagation()
        if (!e.repeat) fingers.press(e.code, i)
        soundNote()
      }
    }
  })
  document.addEventListener('keyup', (e) => {
    if (!panel.hidden) release(e.code)
  })
  window.addEventListener('blur', quiet)
  document.addEventListener('visibilitychange', quiet)
  let wasLocked = false
  function close() {
    if (panel.hidden) return
    quiet()
    clear()
    panel.hidden = true
    document.body.classList.remove('playing-flute')
    if (wasLocked && !document.body.classList.contains('mixing')) capture()
  }
  panel.querySelector<HTMLButtonElement>('#flute-close')!.onclick = close
  panel.onkeydown = (e) => {
    if (
      ['Tab', 'Enter', 'Space', 'ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'Home', 'End'].includes(
        e.code,
      )
    )
      e.stopPropagation()
  }
  return {
    get open() {
      return !panel.hidden
    },
    close,
    show(resume = false) {
      clear()
      wasLocked = resume || !!document.pointerLockElement
      if (document.pointerLockElement) document.exitPointerLock()
      document.body.classList.add('playing-flute')
      panel.hidden = false
      soundCheck.focus({ preventScroll: true })
    },
    key(e: KeyboardEvent) {
      if (e.metaKey || e.ctrlKey || e.altKey || e.repeat) return true
      if (e.code === 'Escape') close()
      else if (e.code === 'F3') mixer()
      else if (e.code.startsWith('Key')) {
        const note = keys.indexOf(e.code.slice(3))
        if (note >= 0) {
          fingers.press(e.code, note)
          soundNote()
        }
      }
      return true
    },
  }
}
