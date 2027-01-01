export const keys = 'ASDFGHJK'
export const notes = ['C5', 'D5', 'E5', 'F5', 'G5', 'A5', 'B5', 'C6']
const steps = [0, 2, 4, 5, 7, 9, 11]

// Diatonic degrees relative to the flute's low C, including lower octaves for roots.
export function frequency(degree: number) {
  const octave = Math.floor(degree / 7)
  return 440 * 2 ** (octave + (steps[degree - octave * 7] + 3) / 12)
}

// Last finger down wins. A held finger can take over again without a new breath.
export class Fingering {
  private held = new Map<string, number>()
  get note() {
    return [...this.held.values()].at(-1)
  }
  press(id: string, note: number) {
    if (!this.held.has(id)) this.held.set(id, note)
  }
  release(id: string) {
    this.held.delete(id)
  }
  clear() {
    this.held.clear()
  }
}

export function flute(ctx: BaseAudioContext, output: AudioNode, noise: AudioBuffer) {
  const bore = ctx.createPeriodicWave(
    new Float32Array(6),
    new Float32Array([0, 1, 0.14, 0.065, 0.022, 0.012]),
  )
  let air = 0.45
  // Keep one continuous column of air through fingering changes. All sources
  // stop after the release so carrying the flute costs no running oscillators.
  function blow(hz: number) {
    const t = ctx.currentTime
    const pipe = ctx.createOscillator(),
      breath = ctx.createBufferSource()
    const tone = ctx.createGain(),
      hiss = ctx.createGain(),
      lip = ctx.createBiquadFilter()
    pipe.setPeriodicWave(bore)
    pipe.frequency.value = hz
    tone.gain.value = 0
    tone.gain.setTargetAtTime(0.073, t + 0.009, 0.019)
    tone.gain.setTargetAtTime(0.06, t + 0.072, 0.06)
    pipe.connect(tone).connect(output)
    // A little pressure movement on long breaths. Keep short notes straight.
    const vibrato = ctx.createOscillator()
    const depth = ctx.createGain()
    vibrato.frequency.value = 4.6 + Math.random() * 0.6
    depth.gain.value = 0
    depth.gain.setTargetAtTime(3.5, t + 0.28, 0.16)
    vibrato.connect(depth).connect(pipe.detune)
    vibrato.start(t)
    breath.buffer = noise
    breath.loop = true
    lip.type = 'bandpass'
    lip.frequency.value = hz * 2.5
    lip.Q.value = 2.6
    hiss.gain.value = 0
    hiss.gain.setTargetAtTime(0.095 * air, t, 0.006)
    hiss.gain.setTargetAtTime(0.032 * air, t + 0.025, 0.035)
    breath.connect(lip).connect(hiss).connect(output)
    pipe.start(t)
    breath.start(t, Math.random() * noise.duration)
    return {
      finger(next: number) {
        pipe.frequency.setTargetAtTime(next, ctx.currentTime, 0.003)
        lip.frequency.setTargetAtTime(next * 2.5, ctx.currentTime, 0.007)
      },
      wind() {
        hiss.gain.setTargetAtTime(0.032 * air, ctx.currentTime, 0.025)
      },
      end() {
        const now = ctx.currentTime
        for (const gain of [tone.gain, hiss.gain]) {
          gain.cancelScheduledValues(now)
          gain.setTargetAtTime(0, now, 0.026)
        }
        pipe.stop(now + 0.21)
        vibrato.stop(now + 0.21)
        breath.stop(now + 0.21)
      },
    }
  }
  let voice: ReturnType<typeof blow> | undefined
  return {
    air(value: number) {
      air = value
      voice?.wind()
    },
    play(note?: number) {
      if (note === undefined) {
        voice?.end()
        voice = undefined
      } else if (voice) voice.finger(frequency(note))
      else voice = blow(frequency(note))
    },
  }
}
