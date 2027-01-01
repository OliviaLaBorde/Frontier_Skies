import type { FreeCamera } from '@babylonjs/core/Cameras/freeCamera'
import type { Shelter } from '../living/subsurface'
import { SoundMixer } from './mixer'
import { flute } from './flute'
import type { Activity } from './pods'
import { habitatAudio } from './habitats'
import type { LocalAir } from '../living/air'
import { stone } from './stone'
import type { Climate } from '../living/climate'
import type { Site } from '../living/sites'
import { wilderness } from './wilderness'
import type { Aircraft } from '../flight/aircraft'
import type { Explorer } from '../sim/explorer'
import { clamp, smooth } from '../world/noise'

export type ConstructionCue = 'fit' | 'remove' | 'door' | 'switch' | 'drill' | 'pack' | 'fell' | 'break'

// Start on a trusted input. Engine tones and noise paths are continuous,
// so boarding, throttle changes and view switches can crossfade without clicks.
export function sound(a: Aircraft, p: Explorer, seed: number) {
  const desk = new SoundMixer()
  const recording = new Audio()
  let activity: Activity
  let mix: ReturnType<typeof mixer> | undefined
  const unlock = () => {
    if (!window.AudioContext) return
    mix ??= mixer(seed, desk, recording)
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
    desk,
    recording,
    play: (note?: number) => mix?.instrument.play(note),
    air: (value: number) => mix?.instrument.air(value),
    activity: (mode: Activity) => {
      activity = mode
    },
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
      air: LocalAir,
      night: number,
      ambience: number,
    ) {
      mix?.update(
        a,
        p,
        volume,
        steps,
        paused,
        climate,
        sites,
        camera,
        listener,
        air,
        night,
        ambience,
        activity,
      )
    },
    silence() {
      mix?.silence()
    },
    dispose() {
      document.removeEventListener('pointerdown', unlock, true)
      document.removeEventListener('keydown', unlock, true)
      document.removeEventListener('visibilitychange', visibility)
      recording.pause()
      if (recording.src) URL.revokeObjectURL(recording.src)
      void mix?.ctx.close()
    },
  }
}

function mixer(seed: number, desk: SoundMixer, recording: HTMLAudioElement) {
  const ctx = new AudioContext()
  function gain(output: AudioNode, value = 0) {
    const node = ctx.createGain()
    node.gain.value = value
    node.connect(output)
    return node
  }
  const master = gain(ctx.destination)
  desk.master = master
  const { route } = desk
  const filter = ctx.createBiquadFilter()
  filter.type = 'lowpass'
  filter.Q.value = -3
  filter.connect(master)
  const noise = ctx.createBuffer(2, ctx.sampleRate * 4, ctx.sampleRate)
  for (let channel = 0; channel < 2; channel++) {
    const data = noise.getChannelData(channel)
    for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1
  }
  const room = stone(ctx, filter, noise, route)
  const instrument = flute(ctx, route('flute', room.flute), noise)
  const music = route('music', master)
  // Leave headroom for mastered recordings. Measure the audible return so
  // muted music and quiet passages leave room for the environment.
  const score = ctx.createAnalyser()
  score.fftSize = 512
  const samples = new Float32Array(score.fftSize)
  ctx.createMediaElementSource(recording).connect(gain(music, 0.12))
  desk.strips.get('music')!.fader!.connect(score)
  let phraseEnd = 0
  const engine = gain(route('motor', room.outside))
  const rotor = gain(route('rotors', room.outside))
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
  const roof = ctx.createBiquadFilter()
  roof.type = 'lowpass'
  roof.Q.value = -3
  roof.connect(room.outside)
  const nature = gain(roof)
  const weather = wilderness(ctx, nature, noise, route)
  const habitats = habitatAudio(ctx, nature, noise, seed, route)
  // Roll off the steady wind without filtering rain, props or local cues.
  const wind = ctx.createBiquadFilter()
  wind.type = 'lowpass'
  wind.frequency.value = 580
  wind.Q.value = -3
  wind.connect(route('wind', nature))
  const footfalls = route('steps', room.local)
  const blades = air(rotor, 1.3),
    draft = air(wind, 0.66),
    scuff = air(route('scuff', room.local), 1.12),
    sole = air(footfalls, 0.73),
    touchdown = air(route('landing', room.local), 0.58)
  // Short filtered air pulses for latches, panel joins and the door carriage.
  const tools = route('tools', room.local)
  const latch = air(tools, 2.3),
    piston = air(tools, 1.45)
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
  // A short falling resonance underneath the contact texture. Let each
  // impact finish independently so its tail survives a fast second contact.
  function flex(start: number, hz: number, peak: number, decay: number) {
    const body = ctx.createOscillator()
    const envelope = gain(footfalls)
    body.connect(envelope)
    body.frequency.setValueAtTime(hz * 1.85, start)
    body.frequency.setTargetAtTime(hz, start, 0.012)
    envelope.gain.setValueAtTime(0, start)
    envelope.gain.linearRampToValueAtTime(peak, start + 0.004)
    envelope.gain.setTargetAtTime(0, start + 0.005, decay)
    body.start(start)
    body.stop(start + 0.006 + decay * 8)
  }
  let stride = 0,
    phase = 0,
    impact = 0,
    walking = false,
    lastFootStateKnown = false,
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
    local: LocalAir,
    night: number,
    ambience: number,
    activity: Activity,
  ) {
    const t = ctx.currentTime
    if (t - last < 0.018) return
    last = t
    muted = false
    const set = (param: AudioParam, value: number, lag = 0.09) => param.setTargetAtTime(value, t, lag)
    const inside = a.occupied && a.cockpit
    const sheltered = inside || local.cabin
    set(roof.frequency, local.cabin ? 1250 : 18200, 0.18)
    set(nature.gain, ambience * (local.cabin ? 0.33 : 1) * (inside ? 0.49 : 1), 0.14)
    room.update(listener, ambience)
    weather(climate, sites, camera, sheltered)
    if (!recording.paused) {
      score.getFloatTimeDomainData(samples)
      if (samples.some((value) => Math.abs(value) > 0.001)) phraseEnd = t + 0.5
    }
    habitats(local, climate, camera, night, paused, t < phraseEnd, activity)
    const speed = a.occupied ? Math.hypot(a.speed, a.vy) : Math.hypot(p.vx, p.vz, p.vy)
    const y = camera.position.y
    const distance = a.occupied ? 0 : Math.hypot(p.x - a.x, p.z - a.z, p.y - a.y)
    set(master.gain, volume * (paused ? 0.15 : 1), 0.04)
    set(filter.frequency, inside ? 850 : 15500, 0.12)
    const force = a.thrust,
      flow = clamp(speed / 90)
    const rpm = 28 + force * 52 + flow * 16
    for (const { ratio, freq } of tones) set(freq, ratio * rpm, 0.18)
    const drive =
      ((inside ? 0.54 : 1) * smooth(0, 0.38, force) * (0.48 + 0.57 * force)) /
      (1 + 0.008 * distance * distance)
    set(engine.gain, drive, 0.16)
    set(rotor.gain, drive, 0.16)
    set(blades.volume, 0.32 + force * 0.52 + 0.024 * Math.sin(t * 22))
    set(blades.freq, 260 + force * 680, 0.19)
    set(wind.frequency, 580 + 810 * flow + 15 * climate.wind, 0.28)
    set(draft.freq, 212 + flow * 490 + 35 * Math.sin(t * 0.73))
    set(
      draft.volume,
      (inside ? 0.5 : 1) *
        (0.027 +
          local.gust * climate.wind * 0.0045 +
          0.008 * Math.sin(t * 1.12) +
          0.025 * clamp(y / 410) +
          flow * 0.31),
    )
    const onFoot = !a.occupied && !p.airborne && p.grounded
    // Lengthen the audible stride at running speed. Derive travel from the
    // simulation rather than wall time, without changing motion or camera bob.
    const previous = Math.floor(phase)
    if (!paused && onFoot && walking && speed > 0.35) {
      const length = p.swimming ? 1 : 1.43 + 0.34 * smooth(4.45, 8.7, speed)
      phase += Math.max(0, p.stride - stride) / (Math.PI * length)
    }
    const step = Math.floor(phase)
    const hit = a.impact > impact + 0.05
    if (!paused && (hit || (onFoot && ((!walking && lastFootStateKnown) || previous !== step)))) {
      const deck =
        onFoot && p.structures.surface(p.x, p.z, p.y - 1.36, true) > p.structures.sample(p.x, p.z, p.y) + 0.07
      const strideGain = (step % 2 ? 0.92 : 1.03) * (0.81 + 0.32 * Math.random())
      const level = hit
        ? (a.grounded ? 0.21 : 0.4) + a.impact
        : steps * strideGain * (!walking ? 0.46 : 0.175 + 0.035 * speed)
      const sand = p.y > 0 && p.y < 4.8 && !p.swimming && !deck && listener.shelter < 0.25
      const pitch = p.swimming ? 920 : deck ? 216 : sand ? 372 : 285 + listener.shelter * 178
      if (!hit) {
        const delay = (0.047 + Math.random() * 0.024) * (speed > 6 ? 0.74 : 1)
        if (!p.swimming && level > 0) {
          // Heel compression, then a lighter forefoot as the boot rolls.
          const base = deck ? 111 : sand ? 75 : 83 + 13 * listener.shelter
          const hz = base * (step % 2 ? 0.96 : 1.03) * (0.93 + 0.14 * Math.random())
          const decay = deck ? 0.017 : sand ? 0.024 : 0.022
          flex(t, hz, level * (sand ? 0.18 : 0.23), decay)
          flex(t + delay, hz * 1.24, level * (0.07 + Math.random() * 0.055), decay * 0.72)
        }
        // Delayed sole noise. Broad and dry on a beach, short on decking.
        scuff.freq.setValueAtTime((sand ? 1290 : deck ? 680 : 963) * (0.71 + Math.random() * 0.57), t)
        scuff.volume.cancelScheduledValues(t)
        scuff.volume.setTargetAtTime(
          level * (deck ? 0.018 : sand ? 0.075 : 0.044) * Math.random(),
          t + delay,
          0.007,
        )
        scuff.volume.setTargetAtTime(0, t + delay + 0.031, sand ? 0.041 : 0.027)
      }
      const duration = deck ? 0.032 : 0.041 + 0.022 * Math.random()
      const contact = hit ? touchdown : sole
      contact.freq.setValueAtTime(hit ? 116 : pitch * (0.81 + 0.44 * Math.random()), t)
      contact.volume.cancelScheduledValues(t)
      contact.volume.setTargetAtTime(level * (hit || p.swimming ? 1 : deck ? 0.67 : 0.54), t, 0.005)
      contact.volume.setTargetAtTime(
        0,
        t + (hit ? 0.024 : 0.012 + 0.019 * Math.random()),
        hit ? 0.105 : duration,
      )
    }
    stride = p.stride
    lastFootStateKnown = true
    impact = a.impact
    walking = onFoot
  }
  let muted = false
  function silence() {
    if (!muted) master.gain.setTargetAtTime(0, ctx.currentTime, 0.05)
    muted = true
  }
  return { ctx, instrument, update, construction, drip: room.drip, silence }
}
