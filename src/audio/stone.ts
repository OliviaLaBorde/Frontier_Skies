import type { Route } from './mixer'
import type { Shelter } from '../living/subsurface'

// Keep direct sounds present. Local sounds and the flute share two stereo tails.
// Synthetic impulses use decorrelated early reflections and a diffuse decay.
export function stone(ctx: AudioContext, destination: AudioNode, noise: AudioBuffer, route: Route) {
  const local = ctx.createGain()
  local.connect(destination)
  const drips = route('drips', local)
  const outside = ctx.createGain()
  const rock = ctx.createBiquadFilter()
  rock.type = 'lowpass'
  rock.Q.value = -4
  outside.connect(rock).connect(destination)
  function response(seconds: number) {
    const impulse = ctx.createBuffer(2, Math.floor(ctx.sampleRate * seconds), ctx.sampleRate)
    const send = ctx.createGain()
    send.gain.value = 0
    const convolver = ctx.createConvolver()
    for (let c = 0; c < 2; c++) {
      const data = impulse.getChannelData(c)
      const src = noise.getChannelData(c)
      let filtered = 0
      const delay = 0.014 * seconds + 0.006
      for (let i = 0; i < data.length; i++) {
        const t = i / ctx.sampleRate
        if (t < delay) continue
        // High frequencies die away before the body of the reflection.
        const decay = Math.exp((-5.7 * t) / seconds)
        filtered += (0.075 + 0.26 * decay) * (src[i] - filtered)
        data[i] = filtered * decay * Math.min(1, (t - delay) * 26)
      }
      // Uneven wall returns stand out from the tail, particularly on boots.
      // Scale with the diffuse energy before Web Audio normalizes the impulse.
      const strength = 6.5 * Math.sqrt((ctx.sampleRate / 48000) * seconds)
      for (const [offset, skew, level] of [
        [0.018, 0.002, 1],
        [0.036, -0.003, 0.78],
        [0.059, 0.005, -0.57],
        [0.094, -0.006, 0.35],
      ]) {
        const at = 0.012 + seconds * (offset + c * skew)
        data[Math.floor(ctx.sampleRate * at)] += strength * level
      }
    }
    convolver.buffer = impulse
    local.connect(send).connect(convolver).connect(destination)
    return { level: send.gain, convolver }
  }
  const small = response(1.05),
    large = response(3.3)
  // Give the flute an open-air tail without adding a third convolution.
  // In shelter the normal local sends gradually take over.
  const flute = ctx.createGain()
  const air = ctx.createGain()
  flute.connect(local)
  flute.connect(air).connect(large.convolver)
  air.gain.value = 0.42
  const rumble = ctx.createBufferSource()
  rumble.buffer = noise
  rumble.loop = true
  const band = ctx.createBiquadFilter()
  band.type = 'bandpass'
  band.frequency.value = 60
  band.Q.value = 1.6
  const upper = ctx.createBiquadFilter()
  upper.type = 'bandpass'
  upper.frequency.value = 120
  upper.Q.value = 3.4
  const body = ctx.createGain()
  body.gain.value = 0.58
  const damp = ctx.createBiquadFilter()
  damp.type = 'lowpass'
  damp.frequency.value = 185
  damp.Q.value = -3
  const bed = ctx.createGain()
  bed.gain.value = 0
  rumble.connect(band).connect(damp)
  rumble.connect(upper).connect(body).connect(damp)
  damp.connect(bed).connect(route('cave', destination))
  rumble.start()
  let environment = 1
  function update({ shelter: s, openness: r }: Shelter, ambience: number) {
    environment = ambience
    const t = ctx.currentTime
    outside.gain.setTargetAtTime(1 - 0.947 * s, t, 0.11)
    rock.frequency.setTargetAtTime(460 + 19000 * (1 - s) ** 2, t, 0.12)
    air.gain.setTargetAtTime(0.42 * (1 - s), t, 0.14)
    small.level.setTargetAtTime(0.84 * s * Math.cos((r * Math.PI) / 2), t, 0.12)
    large.level.setTargetAtTime(1.05 * s * Math.sin((r * Math.PI) / 2), t, 0.17)
    // Slow, overlapping swells around a low fundamental and a more audible
    // upper band. The bed never feeds its own room response.
    const swell = 1 + 0.17 * Math.sin(t * 0.74) + 0.12 * Math.sin(t * 0.31 + 1.1)
    bed.gain.setTargetAtTime(ambience * s * (0.048 + 0.022 * r) * swell, t, 0.24)
    band.frequency.setTargetAtTime(69 - 20 * r + 5 * Math.sin(t * 0.38), t, 0.3)
    upper.frequency.setTargetAtTime(128 - 27 * r + 9 * Math.sin(t * 0.52), t, 0.33)
  }
  // One short, pitched water impact per visible or nearby drip.
  function drip(pan: number, level: number, pitch: number) {
    if (!environment) return
    const t = ctx.currentTime
    const osc = ctx.createOscillator()
    const gain = ctx.createGain()
    const stereo = ctx.createStereoPanner()
    stereo.pan.value = pan
    osc.frequency.setValueAtTime(pitch, t)
    osc.frequency.exponentialRampToValueAtTime(1.78 * pitch, t + 0.045)
    gain.gain.setValueAtTime(0, t)
    gain.gain.linearRampToValueAtTime(environment * level * 0.023, t + 0.002)
    gain.gain.exponentialRampToValueAtTime(0.00001, t + 0.104)
    osc.connect(gain).connect(stereo).connect(drips)
    osc.start(t)
    osc.stop(t + 0.11)
  }
  return { outside, local, flute, update, drip }
}
