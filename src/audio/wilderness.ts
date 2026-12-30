import type { Route } from './mixer'
import { Vector3 } from '@babylonjs/core/Maths/math.vector'
import type { FreeCamera } from '@babylonjs/core/Cameras/freeCamera'
import type { Climate } from '../living/climate'
import type { Site } from '../living/sites'
import { smooth } from '../world/noise'

// A stereo wash, discrete rain impacts, and one spatial emitter per site.
// Reuse the continuous noise buffer. No per-frame voice allocations.
export function wilderness(ctx: AudioContext, output: AudioNode, noise: AudioBuffer, route: Route) {
  function band(buffer: AudioBuffer, freq: number, q: number, destination: AudioNode) {
    const src = ctx.createBufferSource()
    src.buffer = buffer
    src.loop = true
    const filter = ctx.createBiquadFilter()
    filter.type = 'bandpass'
    filter.frequency.value = freq
    filter.Q.value = q
    const gain = ctx.createGain()
    gain.gain.value = 0
    src.connect(filter).connect(gain).connect(destination)
    src.start(0, Math.random() * buffer.duration)
    return { level: gain.gain, freq: filter.frequency }
  }
  const patter = ctx.createBuffer(2, ctx.sampleRate * 5, ctx.sampleRate)
  for (let channel = 0; channel < 2; channel++) {
    const data = patter.getChannelData(channel)
    for (let i = 0; i < 1250; i++) {
      const start = Math.floor(Math.random() * (data.length - 2500)),
        decay = 100 + Math.random() * 360
      const amp = 0.75 * Math.random() ** 2
      for (let j = 0; j < 2200; j++) data[start + j] += amp * (Math.random() - 0.5) * Math.exp(-j / decay)
    }
  }
  const hiss = band(noise, 4120, 0.78, route('rain', output)),
    drops = band(patter, 1900, 1.3, route('drops', output))
  const landmarks = route('sites', output)
  function emitter(site: Site) {
    const pan = ctx.createPanner()
    pan.panningModel = 'equalpower'
    pan.refDistance = 12
    pan.connect(landmarks)
    const industrial = site.id === 'array' || site.id === 'light' || site.id === 'kiln'
    const freq = { array: 134, light: 244, kiln: 85, gate: 381, spire: 710, arches: 564 }[site.id]
    const source = band(noise, freq, industrial ? 13 : 4, pan)
    const lift = { array: 6, light: 20, kiln: 8, gate: 22, spire: 12, arches: 9 }[site.id]
    return { pan, source, freq, industrial, point: new Vector3(site.x, site.y + lift, site.z) }
  }
  let voices: ReturnType<typeof emitter>[] | undefined
  const v = new Vector3()
  return (c: Climate, sites: Site[], camera: FreeCamera, sheltered: boolean) => {
    const t = ctx.currentTime
    hiss.level.setTargetAtTime(c.rain * (sheltered ? 0.018 : 0.061), t, 0.19)
    drops.freq.setTargetAtTime(sheltered ? 920 : 2800, t, 0.18)
    drops.level.setTargetAtTime(c.rain * (sheltered ? 0.94 : 0.54), t, 0.19)
    voices ??= sites.map(emitter)
    for (const { pan, source, point, freq, industrial } of voices) {
      // The Babylon view looks down +Z. The default Web Audio listener faces -Z.
      Vector3.TransformCoordinatesToRef(point, camera.getViewMatrix(), v)
      const fade = 1 - smooth(58, 156, v.length())
      source.level.setTargetAtTime(fade * (industrial ? 0.53 : 0.14 + 0.023 * c.wind), t, 0.12)
      if (!fade) continue
      source.freq.setTargetAtTime(
        freq * (industrial ? 1 + 0.018 * Math.sin(t * 2) : 0.91 + 0.022 * c.wind),
        t,
        0.2,
      )
      pan.positionX.setTargetAtTime(v.x, t, 0.035)
      pan.positionY.setTargetAtTime(v.y, t, 0.035)
      pan.positionZ.setTargetAtTime(-v.z, t, 0.035)
    }
  }
}
