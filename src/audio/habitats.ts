import type { Route, Channel } from './mixer'
import type { FreeCamera } from '@babylonjs/core/Cameras/freeCamera'
import type { LocalAir } from '../living/air'
import type { Climate } from '../living/climate'
import { clamp, random } from '../world/noise'

// Damped clusters of hollow impacts, overlapping leaf grains and water.
function textures(ctx: AudioContext, seed: number) {
  const rng = random(seed ^ 32295)
  const rate = ctx.sampleRate
  const pods = ctx.createBuffer(1, rate * 19, rate)
  const foliage = ctx.createBuffer(1, rate * 7, rate)
  const taps = pods.getChannelData(0),
    leaves = foliage.getChannelData(0)
  for (let t = 0.4; t < 18; t += 1.1 + rng() * 2.6) {
    const n = 1 + Math.floor(4 * rng())
    const pitch = 330 + 350 * rng()
    let at = t
    for (let i = 0; i < n; i++) {
      const start = Math.floor(at * rate),
        decay = 16 + 21 * rng(),
        freq = pitch * (0.86 + 0.33 * rng())
      const power = (0.28 + 0.41 * rng()) / (1 + 0.36 * i)
      for (let j = 0; j < rate * 0.42; j++) {
        const s = j / rate,
          phase = 6.283 * freq * (s + 0.002 * (1 - Math.exp(-s * 36)))
        const shell = Math.sin(phase) + 0.38 * Math.sin(phase * 2.71) * Math.exp(-s * 45)
        taps[(start + j) % taps.length] += power * shell * Math.exp(-s * decay) * Math.min(1, s * 750)
      }
      at += 0.056 + 0.178 * rng()
    }
  }
  for (let i = 0; i < 1600; i++) {
    const start = Math.floor(rng() * leaves.length),
      span = rate * (0.04 + 0.125 * rng()),
      amp = 0.355 * rng() ** 2
    for (let j = 0; j < span; j++)
      leaves[(start + j) % leaves.length] += amp * (2 * rng() - 1) * Math.sin((Math.PI * j) / span)
  }
  // Sparse, rising bubble resonances on a receding wave. Keep the
  // occasional clusters apart and wrap their tails across the loop seam.
  const water = ctx.createBuffer(1, rate * 13, rate)
  const lap = water.getChannelData(0)
  for (let at = 0.15; at < 13; at += 0.19 + 0.74 * rng()) {
    const group = 4 + Math.floor(16 * rng())
    for (let i = 0; i < group; i++) {
      const start = Math.floor(rate * (at + 0.36 * rng() ** 2))
      const hz = 290 + 710 * rng() ** 1.45
      const decay = 33 + 0.069 * hz + 20 * rng()
      const amp = (0.08 + 0.38 * rng() ** 2) * (1 - (0.5 * i) / group)
      for (let j = 0; j < 0.15 * rate; j++) {
        const t = j / rate
        const angle = 2 * Math.PI * hz * (t + 1.5 * t * t)
        lap[(start + j) % lap.length] += amp * Math.sin(angle) * Math.exp(-decay * t) * Math.min(1, 480 * t)
      }
    }
  }
  // Short, softened splashes break up the longer wash behind the bubbles.
  for (let i = 0; i < 96; i++) {
    const start = Math.floor(rng() * lap.length)
    const size = rate * (0.07 + 0.26 * rng())
    const level = 0.055 + 0.23 * rng() ** 2
    let prior = 0
    for (let j = 0; j < size; j++) {
      prior = 0.78 * prior + 0.22 * (2 * rng() - 1)
      const u = j / size
      lap[(start + j) % lap.length] += level * prior * 4.5 * Math.sin(Math.PI * u) * (1 - u) ** 2
    }
  }
  return { pods, foliage, water }
}

// Six persistent, decorrelated mono sources. A view-space pan and smoothed
// gain per source avoid spawning Web Audio nodes as scatter cells stream.
export function habitatAudio(
  ctx: AudioContext,
  output: AudioNode,
  noise: AudioBuffer,
  seed: number,
  route: Route,
) {
  const { pods, foliage, water: laps } = textures(ctx, seed)
  function voice(id: Channel, buffer: AudioBuffer, q: number, offset: number, cutoff?: number) {
    const src = ctx.createBufferSource()
    src.buffer = buffer
    src.loop = true
    const band = ctx.createBiquadFilter()
    band.type = 'bandpass'
    band.Q.value = q
    band.channelCount = 1
    band.channelCountMode = 'explicit'
    const gain = ctx.createGain()
    gain.gain.value = 0
    const stereo = ctx.createStereoPanner()
    src.connect(band)
    if (cutoff) {
      const soften = ctx.createBiquadFilter()
      soften.type = 'lowpass'
      soften.frequency.value = cutoff
      soften.Q.value = -3
      band.connect(soften).connect(gain)
    } else band.connect(gain)
    gain.connect(stereo).connect(route(id, output))
    src.start(0, offset)
    return (strength: number, pan: number, freq: number, speed = 1) => {
      const t = ctx.currentTime
      gain.gain.setTargetAtTime(strength, t, 0.16)
      stereo.pan.setTargetAtTime(pan, t, 0.095)
      band.frequency.setTargetAtTime(freq, t, 0.27)
      src.playbackRate.setTargetAtTime(speed, t, 0.48)
    }
  }
  const foliageBed = voice('leaves', foliage, 0.86, 0, 1550),
    podsBed = voice('pods', pods, 0.48, 0),
    crystal = voice('rock', noise, 26, 0.13),
    breath = voice('rim', noise, 3.8, 2.3),
    swash = voice('waves', noise, 0.83, 1.7, 920),
    ripple = voice('ripples', laps, 0.68, 2.9, 1550)
  return (air: LocalAir, c: Climate, camera: FreeCamera, night: number) => {
    const m = camera.getViewMatrix().m,
      p = camera.position
    function pan(point: LocalAir['stone']) {
      if (!point.strength) return 0
      const x = point.x - p.x,
        y = point.y - p.y,
        z = point.z - p.z
      return (0.86 * (x * m[0] + y * m[4] + z * m[8])) / Math.max(3, Math.hypot(x, y, z))
    }
    const { canopy, stone, water, cliff, surface, roots, weights: w } = air
    const gust = clamp((c.wind * air.gust) / 11),
      t = c.seconds
    const [green, ember, glass, violet, marsh, snow, under] = w
    const rock = stone.strength > cliff.strength ? stone : cliff
    const anchor = under > 0.5 ? roots : surface
    const leaves = canopy.strength
    const rustle = green + 0.69 * ember + 0.27 * glass + 0.77 * violet + marsh + 0.11 * snow + 0.45 * under
    const beds = 0.19 * air.near * rustle + 0.84 * leaves + 0.32 * air.under
    foliageBed(
      beds * (0.098 + 0.21 * gust) * (1 - 0.33 * night),
      pan(leaves > 0.1 ? canopy : anchor),
      930 + 1410 * gust + 330 * ember - 380 * night,
      0.67 + gust * 0.49,
    )
    const seedPods =
      (0.38 * green + 0.94 * ember + 0.18 * glass + 0.52 * violet + marsh + 0.64 * under) * air.near
    podsBed(
      air.alien ? (0.49 * leaves + 0.56 * seedPods) * (1 - 0.76 * c.rain) * (0.044 + 0.051 * night) : 0,
      pan(leaves > 0.05 ? canopy : anchor),
      875 + 510 * marsh + 190 * ember,
      0.79 + 0.21 * ember + 0.46 * marsh - 0.28 * under + 0.13 * gust,
    )
    const echo = Math.max(
      rock.strength,
      air.near * (0.69 * glass + 0.48 * violet + 0.61 * snow + 0.4 * under),
    )
    crystal(
      echo * (air.alien ? 1 : 0.16) * (0.24 + 0.39 * gust + 0.11 * night),
      pan(rock.strength > 0.09 ? rock : anchor),
      285 + 562 * glass + 138 * violet + 341 * snow - 96 * under + 26 * gust + 9 * Math.sin(t * 0.76),
    )
    const airspeed = 0.36 + gust + 0.34 * air.lift
    breath(
      (0.063 * air.near + 0.38 * air.rim + 0.42 * air.under + 0.09 * air.lift) * airspeed,
      pan(roots.strength > cliff.strength ? roots : cliff) * 0.6,
      106 + 96 * air.rim + 48 * gust + 52 * snow + 18 * Math.sin(t * 0.31),
    )
    const surge = 0.5 + 0.31 * Math.sin(t * 1.71) + 0.19 * Math.sin(t * 2.29 + 0.9)
    const strength = water.strength * (0.78 + 0.59 * gust)
    swash(strength * (0.035 + 0.128 * surge), pan(water) * 0.74, 310 + 294 * surge)
    ripple(strength * (0.047 + 0.039 * surge), pan(water), 620, 0.91 + 0.19 * gust)
  }
}
