import type { FreeCamera } from '@babylonjs/core/Cameras/freeCamera'
import type { Shelter } from '../living/subsurface'
import { stone } from './stone'
import type { Climate } from '../living/climate'
import type { Site } from '../living/sites'
import { wilderness } from './wilderness'
import type { Aircraft } from '../flight/aircraft'
import type { Explorer } from '../sim/explorer'
import { clamp, smooth } from '../world/noise'

export type ConstructionCue = 'fit' | 'remove' | 'door' | 'switch' | 'drill' | 'pack' | 'fell' | 'break'

// Start on a trusted input. All oscillators and noise paths are continuous,
// so boarding, throttle changes and view switches can crossfade without clicks.
export function sound(a: Aircraft, p: Explorer) {
  let mix: ReturnType<typeof mixer> | undefined
  const unlock = () => {
    if (!window.AudioContext) return
    mix ??= mixer()
    if (mix.ctx.state === 'suspended') void mix.ctx.resume()
  }
  function visibility() {
    if (!mix) return
    if (document.hidden) void mix.ctx.suspend()
    else unlock()
  }
  document.addEventListener('pointerdown', unlock, true)
  document.addEventListener('keydown', unlock, true)
  document.addEventListener('visibilitychange', visibility)
  return {
    drip: (pan: number, level: number, pitch: number) => mix?.drip(pan, level, pitch),
    construction: (action: ConstructionCue) => mix?.construction(action),
    update(
      volume: number,
      steps: number,
      paused: boolean,
      climate: Climate,
      sites: Site[],
      camera: FreeCamera,
      listener: Shelter,
    ) {
      mix?.update(a, p, volume, steps, paused, climate, sites, camera, listener)
    },
    dispose() {
      document.removeEventListener('pointerdown', unlock, true)
      document.removeEventListener('keydown', unlock, true)
      document.removeEventListener('visibilitychange', visibility)
      void mix?.ctx.close()
    },
  }
}

function mixer() {
  const ctx = new AudioContext()
  function gain(output: AudioNode, value = 0) {
    const node = ctx.createGain()
    node.gain.value = value
    node.connect(output)
    return node
  }
  const master = gain(ctx.destination)
  const filter = ctx.createBiquadFilter()
  filter.type = 'lowpass'
  filter.Q.value = -3
  filter.connect(master)
  const noise = ctx.createBuffer(2, ctx.sampleRate * 4, ctx.sampleRate)
  for (let channel = 0; channel < 2; channel++) {
    const data = noise.getChannelData(channel)
    for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1
  }
  const room = stone(ctx, filter, noise)
  const engine = gain(room.outside)
  function air(out: AudioNode, q: number) {
    const src = ctx.createBufferSource()
    src.buffer = noise
    src.loop = true
    const band = ctx.createBiquadFilter()
    band.type = 'bandpass'
    band.Q.value = q
    const amp = gain(out)
    src.connect(band).connect(amp)
    src.start(0, Math.random() * 3)
    return { volume: amp.gain, freq: band.frequency }
  }
  const weather = wilderness(ctx, room.outside, noise)
  const blades = air(engine, 1.3),
    draft = air(room.outside, 0.66),
    shore = air(room.outside, 0.8),
    scuff = air(room.local, 1.12),
    contact = air(room.local, 0.58)
  // Short filtered air pulses for latches, panel joins and the door carriage.
  const latch = air(room.local, 2.3),
    piston = air(room.local, 1.45)
  function construction(action: ConstructionCue) {
    const t = ctx.currentTime
    const started = new Set<typeof latch>()
    function pulse(channel: typeof latch, freq: number, delay: number, duration: number, level: number) {
      const start = t + delay
      // A delayed impact must not cancel the preceding crack on this channel.
      if (!started.has(channel)) {
        started.add(channel)
        channel.freq.cancelScheduledValues(t)
        channel.volume.cancelScheduledValues(t)
        channel.volume.setTargetAtTime(0, t, 0.004)
      }
      channel.freq.setValueAtTime(freq, start)
      channel.freq.exponentialRampToValueAtTime(freq * 0.45, start + duration)
      channel.volume.setTargetAtTime(level, start + 0.006, 0.007)
      channel.volume.setTargetAtTime(0, start + duration, 0.019)
    }
    if (action === 'fell') {
      pulse(latch, 890, 0, 0.082, 0.23)
      pulse(piston, 253, 0.04, 0.29, 0.43)
      pulse(piston, 118, 1.25, 0.39, 0.6)
      pulse(latch, 1260, 1.32, 0.32, 0.09)
    } else if (action === 'break') {
      pulse(piston, 206, 0, 0.26, 0.68)
      pulse(latch, 1970, 0.01, 0.095, 0.19)
      pulse(latch, 980, 0.15, 0.15, 0.09)
    } else if (action === 'drill' || action === 'pack') {
      pulse(piston, action === 'drill' ? 232 : 145, 0, 0.11, 0.59)
      pulse(latch, action === 'drill' ? 1460 : 640, 0.025, 0.068, 0.16)
    } else if (action === 'door') {
      pulse(piston, 1590, 0, 0.32, 0.14)
      pulse(latch, 432, 0.32, 0.045, 0.65)
    } else if (action === 'switch') pulse(latch, 2350, 0, 0.016, 0.19)
    else {
      pulse(piston, action === 'fit' ? 320 : 760, 0, 0.055, 0.42)
      pulse(latch, action === 'fit' ? 1430 : 980, 0.058, 0.022, 0.21)
    }
  }
  const tones = [
    [1, 0.132],
    [1.014, 0.092],
    [2, 0.056],
    [4.055, 0.034],
    [8.03, 0.018],
    [13, 0.012],
  ].map(([ratio, amp], i) => {
    const osc = ctx.createOscillator()
    osc.type = i < 2 ? 'triangle' : 'sine'
    const pan = ctx.createStereoPanner()
    pan.pan.value = i % 2 ? 0.42 : -0.42
    osc.connect(pan).connect(gain(engine, amp))
    osc.start()
    return { ratio, freq: osc.frequency }
  })
  let stride = 0,
    impact = 0,
    walking = false,
    last = 0
  function update(
    a: Aircraft,
    p: Explorer,
    volume: number,
    steps: number,
    paused: boolean,
    climate: Climate,
    sites: Site[],
    camera: FreeCamera,
    listener: Shelter,
  ) {
    const t = ctx.currentTime
    if (t - last < 0.018) return
    last = t
    const set = (param: AudioParam, value: number, lag = 0.09) => param.setTargetAtTime(value, t, lag)
    const inside = a.occupied && a.cockpit
    const sheltered = inside || (!a.occupied && climate.rain > 0.001 && p.structures.sheltered(p.x, p.y, p.z))
    room.update(listener)
    weather(climate, sites, camera, sheltered)
    const speed = a.occupied ? Math.hypot(a.speed, a.vy) : Math.hypot(p.vx, p.vz, p.vy)
    const y = a.occupied ? a.y : p.y
    const distance = a.occupied ? 0 : Math.hypot(p.x - a.x, p.z - a.z, p.y - a.y)
    set(master.gain, volume * (paused ? 0.15 : 1), 0.04)
    set(filter.frequency, inside ? 850 : 15500, 0.12)
    const force = a.thrust,
      flow = clamp(speed / 90)
    const rpm = 28 + force * 52 + flow * 16
    for (const { ratio, freq } of tones) set(freq, ratio * rpm, 0.18)
    set(
      engine.gain,
      ((inside ? 0.54 : 1) * smooth(0, 0.38, force) * (0.48 + 0.57 * force)) /
        (1 + 0.008 * distance * distance),
      0.16,
    )
    set(blades.volume, 0.32 + force * 0.52 + 0.024 * Math.sin(t * 22))
    set(blades.freq, 260 + force * 680, 0.19)
    set(draft.freq, 250 + flow * 530 + 58 * Math.sin(t * 0.93))
    set(
      draft.volume,
      (inside ? 0.5 : 1) *
        (0.049 + climate.wind * 0.007 + 0.019 * Math.sin(t * 1.65) + 0.036 * clamp(y / 410) + flow * 0.37),
    )
    set(shore.freq, 840 + 295 * Math.sin(t * 1.47))
    set(
      shore.volume,
      (p.structures.mine?.keel && (y < -2 || y > 11) ? 0 : 1 - smooth(1, 11, y)) *
        (0.124 + 0.072 * Math.sin(t * 2.1) + (p.swimming ? 0.1 : 0)),
    )
    const step = Math.floor(p.stride / Math.PI)
    const onFoot = !a.occupied && !p.airborne && p.grounded
    const hit = a.impact > impact + 0.05
    if (!paused && (hit || (onFoot && (!walking || (stride !== step && speed > 0.35))))) {
      const deck =
        onFoot && p.structures.surface(p.x, p.z, p.y - 1.36, true) > p.structures.sample(p.x, p.z, p.y) + 0.07
      const strideGain = (step % 2 ? 0.92 : 1.03) * (0.81 + 0.32 * Math.random())
      const level = hit ? 0.4 + a.impact : steps * strideGain * (!walking ? 0.46 : 0.175 + 0.035 * speed)
      const sand = p.y > 0 && p.y < 4.8 && !p.swimming && !deck
      const pitch = p.swimming ? 920 : deck ? 216 : sand ? 372 : 285 + listener.shelter * 178
      if (!hit) {
        // Delayed sole noise. Broad and dry on a beach, short on decking.
        const delay = 0.023 + Math.random() * 0.031
        scuff.freq.setValueAtTime((sand ? 1290 : deck ? 680 : 963) * (0.71 + Math.random() * 0.57), t)
        scuff.volume.cancelScheduledValues(t)
        scuff.volume.setTargetAtTime(
          level * (deck ? 0.028 : sand ? 0.13 : 0.075) * Math.random(),
          t + delay,
          0.007,
        )
        scuff.volume.setTargetAtTime(0, t + delay + 0.031, sand ? 0.041 : 0.027)
      }
      const duration = deck ? 0.032 : 0.041 + 0.022 * Math.random()
      contact.freq.setValueAtTime(hit ? 116 : pitch * (0.81 + 0.44 * Math.random()), t)
      contact.volume.cancelScheduledValues(t)
      contact.volume.setTargetAtTime(level, t, 0.005)
      contact.volume.setTargetAtTime(
        0,
        t + (hit ? 0.024 : 0.012 + 0.019 * Math.random()),
        hit ? 0.105 : duration,
      )
    }
    stride = step
    impact = a.impact
    walking = onFoot
  }
  return { ctx, update, construction, drip: room.drip }
}
