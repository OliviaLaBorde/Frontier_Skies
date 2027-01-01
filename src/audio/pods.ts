import { frequency } from './flute.ts'
import { clamp } from '../world/noise.ts'

// Diatonic register, spacing in seconds and the envelope of a single strike.
// Bright partials die away before the fundamental. All ratios are harmonics.
const colors = [
  // first, range, gap, attack, decay, partial, brightness, breath, reply
  [-5, 8, 5, 0.006, 0.15, 3, 0.32, 0, 0.39], // canopy
  [-7, 7, 6, 0.009, 0.09, 2, 0.43, 0, 0.72], // ember
  [-2, 9, 7, 0.008, 0.52, 4, 0.48, 0, 0.12], // glass
  [-5, 10, 8, 0.17, 0.58, 2, 0.19, 0.39, 0.21], // violet
  [-3, 9, 3.8, 0.005, 0.115, 3, 0.23, 0.04, 0.57], // lantern pods
  [2, 6, 12, 0.28, 0.48, 2, 0.06, 0.82, 0.06], // peaks
  [-14, 7, 7, 0.035, 0.49, 2, 0.52, 0.08, 0.23], // roots
  [-8, 7, 5, 0.004, 0.078, 3, 0.36, 0.07, 0.18], // wood
  [-7, 8, 7, 0.065, 0.48, 5, 0.29, 0, 0.09], // mineral
]
export type Activity = 'build' | 'terrain' | 'flute' | undefined

export class PodClock {
  private next = 0
  private replying = false
  private fluteOut = false
  private tails: number[] = []
  private blend = 0
  private tool = 7
  private last = 0
  private rng: () => number
  constructor(random = Math.random) {
    this.rng = random
  }

  tick(
    now: number,
    weights: ArrayLike<number>,
    near: number,
    gust: number,
    night: number,
    rain: number,
    pan: number,
    paused: boolean,
    score: boolean,
    activity: Activity,
  ) {
    const random = this.rng
    const target = activity === 'terrain' ? 8 : 7
    const dt = now - this.last
    this.last = now
    if (this.blend < 0.02) this.tool = target
    const playing = activity === 'flute'
    const toolActive = activity && !playing && this.tool === target
    this.blend += ((toolActive ? 0.44 : 0) - this.blend) * (1 - Math.exp(-dt / 2))
    // Follow the instrument mode, independent of key presses and held notes.
    if (playing !== this.fluteOut) {
      this.fluteOut = playing
      this.replying = false
      if (playing) this.next = Math.min(this.next, now + 0.14)
    }
    if (paused) return
    if (now < this.next) return
    this.next = now + 0.4
    this.tails = this.tails.filter((end) => end > now)
    if (near < 0.035 || this.tails.length >= 3) {
      this.replying = false
      return
    }

    let pick = random(),
      color = this.tool
    if (pick >= this.blend) {
      pick = (pick - this.blend) / (1 - this.blend)
      color = 0
      while (color < 6 && (pick -= weights[color]) > 0) color++
    }
    const [first, range, gap, attack, decay, partial, bright, breath, reply] = colors[color]
    const strength = near * (1 - 0.76 * rain) * (0.53 + 0.47 * night) * (0.77 + 0.38 * gust)
    const answering = this.replying
    this.replying = !answering && random() < reply * (0.55 + 0.5 * night)
    // Keep the different habitat rhythms, with shorter rests even under a score.
    const spacing = (0.92 + gap * 0.27) * (0.68 + random() * 0.61) * (1.12 - 0.21 * strength)
    this.next = now + (this.replying ? 0.19 + random() * 0.38 : spacing * (playing ? 0.39 : score ? 1.12 : 1))
    const fade = decay * (0.81 + 0.41 * random())
    this.tails.push(now + attack + fade * 7)
    return {
      color,
      attack,
      fade,
      partial,
      breath,
      hz: frequency(first + Math.floor(random() * range)),
      brightness: bright * (0.73 + 0.54 * gust),
      pan: clamp((answering ? -0.65 : 0.72) * pan + (random() - 0.5) * 0.76, -0.95, 0.95),
      peak:
        (0.028 + 0.035 * random()) *
        strength *
        (answering ? 0.64 : 1) *
        (playing ? 1.42 : 0.4) *
        (score ? 0.84 : 1) *
        (color === 5 ? 0.43 : 1),
    }
  }
}

// A dry attack and three progressively darker stereo taps. No feedback
// loop, so the tail always ends even if the player rapidly switches modes.
export function podDelay(ctx: BaseAudioContext, output: AudioNode) {
  const input = ctx.createGain()
  input.connect(output)
  const quarter = 60 / 85
  for (const [beat, level, pan, cutoff] of [
    [1, 0.44, -0.46, 3100],
    [2, 0.25, 0.54, 2100],
    [3, 0.12, -0.21, 1450],
  ]) {
    const delay = ctx.createDelay(3 * quarter)
    delay.delayTime.value = beat * quarter
    const tone = ctx.createBiquadFilter()
    tone.type = 'lowpass'
    tone.frequency.value = cutoff
    tone.Q.value = -3
    const gain = ctx.createGain()
    gain.gain.value = level
    const stereo = ctx.createStereoPanner()
    stereo.pan.value = pan
    input.connect(delay).connect(tone).connect(gain).connect(stereo).connect(output)
  }
  return input
}

export function strike(
  ctx: BaseAudioContext,
  output: AudioNode,
  noise: AudioBuffer,
  n: NonNullable<ReturnType<PodClock['tick']>>,
) {
  const t = ctx.currentTime
  const stereo = ctx.createStereoPanner()
  stereo.pan.value = n.pan
  stereo.connect(output)
  function envelope(level: number, decay: number) {
    const gain = ctx.createGain()
    gain.gain.value = 0
    gain.gain.linearRampToValueAtTime(level * n.peak, t + n.attack)
    gain.gain.setTargetAtTime(0, t + n.attack, decay)
    gain.connect(stereo)
    return gain
  }
  for (const ratio of [1, n.partial]) {
    const osc = ctx.createOscillator()
    osc.frequency.value = n.hz * ratio
    const fade = ratio === 1 ? n.fade : n.fade * 0.4
    osc.connect(envelope(ratio === 1 ? 1 : n.brightness, fade))
    osc.start(t)
    osc.stop(t + n.attack + fade * 7)
  }
  if (n.breath) {
    const src = ctx.createBufferSource(),
      band = ctx.createBiquadFilter()
    src.buffer = noise
    src.loop = true
    band.type = 'bandpass'
    band.frequency.value = n.hz * 2
    band.Q.value = 1.7
    src.connect(band).connect(envelope(n.breath, n.fade * 0.72))
    src.start(t, Math.random() * noise.duration)
    src.stop(t + n.attack + n.fade * 6)
  }
}
