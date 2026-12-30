import type { Shelter } from '../living/subsurface'

// Keep direct sounds present. Only local impacts feed the two stereo tails.
// Synthetic impulses use decorrelated early reflections and a diffuse decay.
export function stone(ctx: AudioContext, destination: AudioNode, noise: AudioBuffer) {
  const local = ctx.createGain()
  local.connect(destination)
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
      for (let i = 0; i < data.length; i++) {
        const t = i / ctx.sampleRate
        if (t < 0.014 * seconds + 0.006) continue
        filtered += 0.39 * (src[i] - filtered)
        data[i] = filtered * Math.exp((-6 * t) / seconds) * Math.min(1, t * 18)
      }
      for (let j = 1; j <= 5; j++)
        data[Math.floor(ctx.sampleRate * (0.009 + (0.013 * j + 0.003 * c) * seconds))] += 1.7 / j
    }
    convolver.buffer = impulse
    local.connect(send).connect(convolver).connect(destination)
    return send.gain
  }
  const small = response(0.54),
    large = response(2.05)
  const rumble = ctx.createBufferSource()
  rumble.buffer = noise
  rumble.loop = true
  const band = ctx.createBiquadFilter()
  band.type = 'bandpass'
  band.frequency.value = 112
  band.Q.value = 2
  const bed = ctx.createGain()
  bed.gain.value = 0
  rumble.connect(band).connect(bed).connect(destination)
  rumble.start()
  function update({ shelter: s, openness: r }: Shelter) {
    const t = ctx.currentTime
    outside.gain.setTargetAtTime(1 - 0.947 * s, t, 0.11)
    rock.frequency.setTargetAtTime(460 + 19000 * (1 - s) ** 2, t, 0.12)
    small.setTargetAtTime(0.52 * s * (1 - r), t, 0.12)
    large.setTargetAtTime(0.66 * s * r, t, 0.17)
    bed.gain.setTargetAtTime(s * (0.021 + 0.011 * r + 0.004 * Math.sin(t * 0.74)), t, 0.2)
    band.frequency.setTargetAtTime(115 - 37 * r + 7 * Math.sin(t * 0.38), t, 0.2)
  }
  // One short, pitched water impact per visible or nearby drip.
  function drip(pan: number, level: number, pitch: number) {
    const t = ctx.currentTime
    const osc = ctx.createOscillator()
    const gain = ctx.createGain()
    const stereo = ctx.createStereoPanner()
    stereo.pan.value = pan
    osc.frequency.setValueAtTime(pitch, t)
    osc.frequency.exponentialRampToValueAtTime(1.78 * pitch, t + 0.045)
    gain.gain.setValueAtTime(0, t)
    gain.gain.linearRampToValueAtTime(level * 0.023, t + 0.002)
    gain.gain.exponentialRampToValueAtTime(0.00001, t + 0.104)
    osc.connect(gain).connect(stereo).connect(local)
    osc.start(t)
    osc.stop(t + 0.11)
  }
  return { outside, local, update, drip }
}
