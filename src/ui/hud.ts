import type { terraform } from '../terraform/editor'
import type { navigation } from '../living/navigation'
import type { Climate, Mode } from '../living/climate'
import type { Builder } from '../build/builder'
import type { Explorer } from '../sim/explorer'
import type { graphicsPanel } from './graphics'
import { cameraClear } from '../sim/freeCamera'
import { motionPanel } from './motion'
import { controls } from '../sim/input'
import { ASSISTS, type Aircraft, type Assist } from '../flight/aircraft'
import type { sound } from '../audio/sound'
import { flutePanel } from './flute'
import { soundPanel } from './mixer'
import type { FrameProfile } from '../render/profile'
import { performancePanel } from './performance'
import { flightHUD } from './instruments'

export const element = <T extends HTMLElement = HTMLElement>(selector: string) =>
  document.querySelector<T>(selector)!
const timeText = (hour: number) =>
  new Date(Math.floor(hour * 60 + 0.00001) * 60000).toISOString().slice(11, 16)
export function hud(
  canvas: HTMLCanvasElement,
  player: Explorer,
  aircraft: Aircraft,
  build: Builder,
  graphics: ReturnType<typeof graphicsPanel>,
  climate: Climate,
  atlas: ReturnType<typeof navigation>,
  earthworks: ReturnType<typeof terraform>,
  audio: ReturnType<typeof sound>,
  profile: FrameProfile,
) {
  const closeMotion = motionPanel(player.motion)
  const fineHint = element('#fine-hint')
  const hour = climate.hour
  const body = document.body,
    diag = element('#diagnostics'),
    tape = element('#tape')
  const flight = flightHUD(aircraft, player)
  const volume = element<HTMLInputElement>('#volume')
  volume.oninput = () => {
    element('#level').textContent = volume.value + '%'
  }
  function rememberedLevel(control: string, output: string, key: string) {
    const slider = element<HTMLInputElement>(control)
    const label = element(output)
    try {
      const value = localStorage.getItem(key)
      if (value !== null) slider.value = value
    } catch {
      /* Keep the default level. */
    }
    label.textContent = slider.value + '%'
    slider.oninput = () => {
      label.textContent = slider.value + '%'
      try {
        localStorage.setItem(key, slider.value)
      } catch {
        /* Session only. */
      }
    }
    return slider
  }
  const steps = rememberedLevel('#footsteps', '#step-level', 'frontier.steps')
  const ambience = rememberedLevel('#ambience', '#ambient-level', 'frontier.ambience')
  const assist = element<HTMLSelectElement>('#assist')
  assist.onchange = () => {
    aircraft.assist = assist.value as Assist
  }
  const scheme = element<HTMLSelectElement>('#scheme')
  let lamp = false,
    dayHour = hour >= 6 && hour < 18 ? hour : 15.75,
    nightHour = hour < 6 || hour >= 18 ? hour : 22.5
  function modeSwitch(relaxed: boolean, announce = true) {
    aircraft.setRelaxed(relaxed)
    scheme.value = relaxed ? 'Relaxed' : 'Classic'
    element('#assistance').style.display = relaxed ? 'none' : ''
    element('#lateral').textContent = relaxed ? 'Strafe left / right' : 'Turn / Strafe'
    element('#lateral-keys').textContent = relaxed ? 'A / D' : 'A D / Z C'
    element('#attitude').textContent = relaxed ? 'Steer / Look up and down' : 'Pitch / Roll'
    element('#attitude-keys').textContent = relaxed ? 'Mouse' : '↑ ↓ / ← →'
    element('#look-label').textContent = relaxed ? 'Brake to hover' : 'Look around / Assist'
    element('#look-keys').textContent = relaxed ? 'Release WASD' : 'Mouse / T'
    if (announce) {
      aircraft.signal(
        relaxed ? 'Relaxed · Mouse to steer · A / D to strafe' : 'Classic · A / D to turn · Mouse to look',
      )
      try {
        localStorage.setItem('frontier.flight', scheme.value)
      } catch {
        /* Session only */
      }
    }
  }
  try {
    modeSwitch(localStorage.getItem('frontier.flight') === 'Relaxed', false)
  } catch {
    modeSwitch(false, false)
  }
  scheme.onchange = () => modeSwitch(scheme.value === 'Relaxed')
  const slider = element<HTMLInputElement>('#sun')
  const clock = element('time'),
    output = element('label[for="sun"] output'),
    mode = element('#mode'),
    alt = element('#altitude'),
    hint = element('#switch')
  for (let i = -9; i <= 81; i++) {
    const tick = document.createElement('span')
    tick.style.transform = 'translateX(-50%)'
    tick.style.left = i * 19 + 'px'
    if (i % 9 === 0) {
      tick.className = 'major'
      tick.innerText = ['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW'][(i / 9 + 8) % 8]
    }
    tape.append(tick)
  }
  const weather = element<HTMLSelectElement>('#weather'),
    cycle = element<HTMLSelectElement>('#cycle')
  const air = element('#airflow'),
    skyName = element('#sky-name')
  weather.value = climate.mode
  cycle.value = String(climate.dayMinutes)
  weather.onchange = () => climate.set(weather.value as Mode)
  cycle.onchange = () => {
    climate.dayMinutes = Number(cycle.value)
  }
  let lastMinute = -1
  function time() {
    const h = climate.hour
    const m = Math.floor(h * 60)
    if (m === lastMinute) return
    lastMinute = m
    clock.textContent = output.textContent = timeText(h)
    slider.value = String(h)
    body.classList.toggle('night', h < 6 || h >= 18)
  }
  time()
  slider.oninput = () => {
    const h = (climate.hour = Number(slider.value) % 24)
    if (h < 6 || h >= 18) nightHour = h
    else dayHour = h
    time()
  }
  function show(open: boolean) {
    if (open) flute.close()
    if (open && document.pointerLockElement) document.exitPointerLock()
    if (!open) {
      graphics.close()
      closeMotion()
    }
    body.classList.toggle('settings', open)
    input.clear()
  }
  let returnToGame = false
  const mixer = soundPanel(audio.desk, diag, toggleDiagnostics)
  const panel = performancePanel(diag, profile, graphics.describe)
  function toggleDiagnostics() {
    diag.hidden = !diag.hidden
    panel.reset()
    profile.enable(!diag.hidden)
    if (!diag.hidden) {
      returnToGame = document.pointerLockElement === canvas
      if (returnToGame) document.exitPointerLock()
    } else if (
      returnToGame &&
      !flute.open &&
      !document.pointerLockElement &&
      !build.paused &&
      !atlas.paused &&
      !earthworks.paused
    ) {
      input.capture()
    }
    mixer.toggle()
  }
  function action(key: string) {
    switch (key) {
      case 'KeyH':
        show(!body.classList.contains('settings'))
        break
      case 'Escape':
        show(false)
        break
      case 'KeyR':
        aircraft.reset()
        input.clear()
        player.reset()
        break
      case 'KeyE':
        {
          const seated = aircraft.occupied
          aircraft.interact(player)
          if (aircraft.occupied !== seated) input.clear()
        }
        break
      case 'KeyV':
        if (aircraft.occupied) {
          aircraft.cockpit = !aircraft.cockpit
          aircraft.lookX = aircraft.lookY = 0
        }
        break
      case 'KeyM':
        modeSwitch(!aircraft.relaxed)
        break
      case 'KeyJ':
        weather.selectedIndex = (weather.selectedIndex + 1) % weather.options.length
        if (weather.value === climate.weather)
          weather.selectedIndex = (weather.selectedIndex + 1) % weather.options.length
        climate.set(weather.value as Mode)
        aircraft.signal('Weather · ' + weather.value)
        break
      case 'KeyN':
        climate.hour = body.classList.contains('night') ? dayHour : nightHour
        time()
        aircraft.signal(body.classList.contains('night') ? 'Night · L for light' : 'Daylight')
        break
      case 'KeyL':
        lamp = !lamp
        element('#lamp').hidden = !lamp
        break
      case 'KeyT':
        if (aircraft.relaxed) {
          aircraft.signal('Relaxed · M for classic assistance')
          break
        }
        aircraft.assist = ASSISTS[(ASSISTS.indexOf(aircraft.assist) + 1) % ASSISTS.length]
        assist.value = aircraft.assist
        aircraft.signal(aircraft.assist + ' assist')
        break
      case 'KeyG':
        if (aircraft.occupied) {
          aircraft.toggleLanding()
          if (aircraft.landing) input.timeline.clear(true)
        }
        break
      case 'Backquote':
        if (player.airborne && !player.study) {
          player.slow = !player.slow
          player.stop()
        }
        break
      case 'KeyO':
        if (!player.airborne || player.study) break
        if (player.noClip && !cameraClear(player, aircraft)) {
          aircraft.signal('Move clear of solids to restore collision')
          break
        }
        player.stop()
        player.noClip = !player.noClip
        aircraft.signal(
          player.noClip ? 'Pass through solids · O to restore collision' : 'Camera collision on',
        )
        break
      case 'KeyF':
        if (aircraft.occupied) aircraft.signal('Exit to use the free camera')
        else {
          const message = player.toggle()
          if (message) aircraft.signal(message)
        }
        break
      case 'KeyP':
        body.classList.toggle('clean')
        break
      case 'F3':
        toggleDiagnostics()
    }
  }
  const input = controls(
    canvas,
    player,
    aircraft,
    action,
    (e) => {
      if (flute.open) return flute.key(e)
      if (e.code === 'KeyK' && !e.ctrlKey && !e.altKey && !e.metaKey && canPlay()) {
        if (!e.repeat) flute.show()
        return true
      }
      return build.seatKey(e) || earthworks.key(e) || atlas.key(e) || build.key(e)
    },
    (time) => profile.input(time),
  )
  const flute = flutePanel(audio, input.clear, input.capture, toggleDiagnostics)
  const fluteHint = element('#flute-hint')
  function canPlay() {
    return (
      atlas.hasFlute &&
      !aircraft.occupied &&
      !player.airborne &&
      !player.swimming &&
      !build.seat &&
      !build.paused &&
      !earthworks.paused &&
      !atlas.paused &&
      !body.matches('.settings,.building,.terraform,.tuning')
    )
  }
  earthworks.bind(input)
  atlas.bind(input, () => flute.show(true))
  build.bind(input)
  element('#menu').onclick = () => show(true)
  element('#close').onclick = () => show(false)
  element('#resume').onclick = () => {
    show(false)
    input.capture()
  }
  element('#play').onclick = () => input.capture()
  document.addEventListener('pointerlockchange', () => {
    if (document.pointerLockElement) element('#play span').innerText = 'Click to explore'
  })
  document.addEventListener('pointerlockerror', () => (element('#play span').innerText = 'Drag to look'))
  let previous = ''
  function update(underCover: boolean) {
    const angle = (((((aircraft.occupied ? aircraft.yaw : player.yaw) * 180) / Math.PI) % 360) + 360) % 360
    time()
    if (skyName.textContent !== climate.reading) skyName.textContent = climate.reading
    air.style.transform = 'rotate(' + Math.round(climate.bearing - angle) + 'deg)'
    tape.style.transform = 'translateX(' + -angle * 3.8 + 'px)'
    flight()
    mixer.update()
    const playable = canPlay()
    if (flute.open && !playable) flute.close()
    if (fluteHint.hidden === playable) fluteHint.hidden = !playable
    audio.activity(
      flute.open
        ? 'flute'
        : body.classList.contains('building')
          ? 'build'
          : body.classList.contains('terraform')
            ? 'terrain'
            : undefined,
    )
    const indicator = element('#lamp')
    indicator.hidden = !lamp && (!underCover || aircraft.occupied)
    if (lamp) {
      const name = aircraft.occupied ? (aircraft.survey ? 'Landing light' : 'Searchlight') : 'Torch'
      if (indicator.textContent !== name) indicator.textContent = name
    } else if (!indicator.hidden && indicator.textContent !== 'L · Torch') indicator.textContent = 'L · Torch'
    const text = Math.round(player.y) + ' m'
    if (previous !== text) {
      alt.innerText = text
      previous = text
    }
    const free = player.airborne
    const hideFine = !free || player.study
    if (fineHint.hidden !== hideFine) fineHint.hidden = hideFine
    const status = build.seat
      ? 'Seated'
      : free
        ? 'Free camera' +
          (player.slow ? ' · Slow ' + player.motion.slowSpeed + ' m/s' : '') +
          (player.noClip ? ' · No clip' : '')
        : player.swimming
          ? 'Swimming'
          : 'On foot'
    if (mode.textContent !== status) {
      mode.textContent = status
      hint.textContent = free ? 'On foot' : 'Free camera'
    }
  }
  return {
    input,
    update,
    diag,
    panel,
    get lamp() {
      return lamp
    },
    get ambience() {
      return Number(ambience.value) / 100
    },
    get footsteps() {
      return Number(steps.value) / 100
    },
    get volume() {
      return +volume.value * 0.01
    },
    get paused() {
      return body.classList.contains('settings') || build.paused || atlas.paused || earthworks.paused
    },
  }
}
