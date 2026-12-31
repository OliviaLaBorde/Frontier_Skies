import { clamp } from '../world/noise'
import { TickInput } from './tickInput'
import type { Explorer } from './explorer'
import type { Aircraft } from '../flight/aircraft'

export function controls(
  canvas: HTMLCanvasElement,
  player: Explorer,
  aircraft: Aircraft,
  action: (key: string) => void,
  buildKey: (event: KeyboardEvent) => boolean,
  movement: (time: number) => void,
) {
  const timeline = new TickInput(movement)
  const keys = timeline.held
  let drag = false
  const clear = () => {
    timeline.clear()
    drag = false
  }
  const look = (event: MouseEvent) => {
    if (document.body.classList.contains('settings') || document.body.classList.contains('mapping')) return
    if (!document.pointerLockElement && !drag) return
    if (aircraft.occupied) {
      const factor = player.motion.flightLook / 100
      aircraft.mouse(event.movementX * factor, event.movementY * factor)
      return
    }
    const scale = (0.0021 * player.motion.look) / 100
    player.yaw += event.movementX * scale
    player.pitch = clamp(player.pitch + event.movementY * scale, -1.54, 1.54)
  }
  function capture() {
    if (document.pointerLockElement || document.body.classList.contains('settings')) return
    canvas.focus()
    canvas.requestPointerLock()?.catch(() => document.body.classList.add('drag'))
  }
  canvas.addEventListener(
    'mousedown',
    (event) => {
      if (event.button === 0 && !document.pointerLockElement) {
        drag = true
        capture()
      }
    },
    true,
  )
  document.addEventListener('mouseup', () => {
    drag = false
  })
  document.addEventListener('mousemove', look, true)
  document.addEventListener('pointerlockchange', () => {
    clear()
    document.body.classList.toggle('locked', !!document.pointerLockElement)
    if (document.pointerLockElement) document.body.classList.remove('drag')
  })
  document.addEventListener('pointerlockerror', () => document.body.classList.add('drag'))
  window.addEventListener('blur', clear)
  document.addEventListener('keydown', (e) => {
    if (document.body.classList.contains('tuning')) return
    if (buildKey(e)) {
      e.preventDefault()
      return
    }
    if (e.metaKey || e.altKey || (e.ctrlKey && e.code !== 'ControlLeft')) return
    if (['KeyH', 'KeyJ', 'Escape', 'KeyP', 'KeyF', 'KeyR', 'F3'].includes(e.code)) {
      if (!e.repeat) action(e.code)
      e.preventDefault()
      return
    }
    if (document.body.classList.contains('settings')) return
    if (
      (e.code === 'KeyE' && !player.airborne) ||
      (['Backquote', 'KeyO'].includes(e.code) && player.airborne) ||
      ['KeyV', 'KeyT', 'KeyG', 'KeyM', 'KeyL', 'KeyN'].includes(e.code)
    ) {
      if (!e.repeat) action(e.code)
      e.preventDefault()
      return
    }
    // G takes over from any held movement keys until they are released.
    if (e.repeat && !keys.has(e.code)) return
    if (e.code.startsWith('Arrow')) e.preventDefault()
    if (e.code === 'Space') e.preventDefault()
    timeline.change(e.code, true, e.timeStamp)
  })
  document.addEventListener('keyup', (e) => timeline.change(e.code, false, e.timeStamp))
  return {
    keys,
    clear,
    capture,
    timeline,
  }
}
