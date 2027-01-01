import { clamp } from '../world/noise.ts'

// Keep source controls upstream of shared room acoustics, cockpit filters,
// ambience and master. No edits or monitoring choices belong in a world save.
export const groups = [
  [
    'Landscape',
    [
      ['wind', 'Wind'],
      ['leaves', 'Leaves'],
      ['waves', 'Wave wash'],
      ['ripples', 'Water laps'],
      ['pods', 'Seed pods'],
      ['rock', 'Rock resonance'],
      ['rim', 'Rim wind'],
    ],
  ],
  [
    'Weather, places & music',
    [
      ['rain', 'Rain hiss'],
      ['drops', 'Raindrops'],
      ['sites', 'Landmarks'],
      ['cave', 'Cave rumble'],
      ['drips', 'Cave drips'],
      ['flute', 'Child’s flute'],
      ['music', 'Music'],
    ],
  ],
  [
    'Aircraft & actions',
    [
      ['motor', 'Engine tones'],
      ['rotors', 'Rotor wash'],
      ['landing', 'Touchdown'],
      ['steps', 'Footfalls'],
      ['scuff', 'Shoe scuff'],
      ['tools', 'Tools & switches'],
    ],
  ],
] as const
export type Channel = (typeof groups)[number][1][number][0]
export type Route = (id: Channel, output: AudioNode) => AudioNode
export const minDb = -48,
  maxDb = 6
const storageKey = 'frontier.mixer.v1'

// Absolute console values, shared by every biome, world and seed. Existing
// browser overrides are also absolute, so a saved audition never stacks.
const defaults: Partial<Record<Channel, [db: number, cutoff: number]>> = {
  leaves: [-17.5, 2340],
  ripples: [6, 0],
  pods: [-6.5, 0],
  rock: [6, 0],
  drops: [-4.5, 1700],
  motor: [-12, 0],
  rotors: [-11.5, 0],
  steps: [-10, 2410],
}

class Strip {
  readonly name: string
  readonly id: Channel
  readonly defaultDb: number
  readonly defaultCutoff: number
  db: number
  cutoff: number
  solo = false
  mute = false
  input?: GainNode
  fader?: GainNode
  // Allocate the optional filter path only when a preset or edit needs it.
  tone?: { filter: BiquadFilterNode; wet: GainNode; dry: GainNode }
  constructor(id: Channel, name: string) {
    this.id = id
    this.name = name
    const [level, hz] = defaults[id] ?? [0, 0]
    this.db = this.defaultDb = level
    this.cutoff = this.defaultCutoff = hz
  }
  get edited() {
    return this.db !== this.defaultDb || this.cutoff !== this.defaultCutoff
  }
  reset() {
    this.db = this.defaultDb
    this.cutoff = this.defaultCutoff
  }
  apply(audible: boolean, bypass: boolean, initial: boolean) {
    const { input, fader } = this
    if (!input || !fader) return
    const ctx = fader.context
    const target = (param: AudioParam, value: number, time = 0.012) => {
      if (initial) param.value = value
      else param.setTargetAtTime(value, ctx.currentTime, time)
    }
    const level = bypass ? this.defaultDb : this.db
    target(fader.gain, audible && level > minDb ? 10 ** (level / 20) : 0)
    const hz = bypass ? this.defaultCutoff : this.cutoff
    if (hz && !this.tone) {
      const filter = ctx.createBiquadFilter(),
        wet = ctx.createGain(),
        dry = ctx.createGain()
      filter.type = 'lowpass'
      filter.Q.value = -3
      filter.frequency.value = hz
      wet.gain.value = 0
      input.disconnect(fader)
      input.connect(dry).connect(fader)
      input.connect(filter).connect(wet).connect(fader)
      this.tone = { filter, wet, dry }
    }
    if (this.tone) {
      if (hz) target(this.tone.filter.frequency, hz, 0.025)
      target(this.tone.wet.gain, hz ? 1 : 0)
      target(this.tone.dry.gain, hz ? 0 : 1)
    }
  }
}

export class SoundMixer {
  readonly strips = new Map<Channel, Strip>()
  bypass = false
  sessionOnly = false
  master?: AudioNode
  constructor() {
    for (const [, rows] of groups) for (const [id, name] of rows) this.strips.set(id, new Strip(id, name))
    try {
      const saved = JSON.parse(localStorage.getItem(storageKey) ?? '{}')
      for (const [id, s] of this.strips) {
        const rec = saved?.[id]
        if (Number.isFinite(rec?.db)) s.db = clamp(rec.db, minDb, maxDb)
        if (Number.isFinite(rec?.cutoff) && rec.cutoff >= 0)
          s.cutoff = rec.cutoff === 0 ? 0 : clamp(rec.cutoff, 80, 18000)
      }
    } catch {
      this.sessionOnly = true
    }
  }
  readonly route: Route = (id, output) => {
    const s = this.strips.get(id)!
    if (s.input) throw new Error('Duplicate audio route ' + id)
    const ctx = output.context
    s.input = ctx.createGain()
    s.fader = ctx.createGain()
    s.input.connect(s.fader).connect(output)
    s.apply(this.audible(s), this.bypass, true)
    return s.input
  }
  get solos() {
    return [...this.strips.values()].filter((s) => s.solo)
  }
  audible(s: Strip) {
    return !s.mute && (!this.solos.length || s.solo)
  }
  solo(id: Channel, add = false) {
    const s = this.strips.get(id)!
    const enabled = !s.solo || (!add && this.solos.length > 1)
    if (!add) for (const other of this.strips.values()) other.solo = false
    s.solo = enabled
    if (enabled) s.mute = false
    this.apply()
  }
  mute(id: Channel) {
    const s = this.strips.get(id)!
    // Cutting the last solo must not suddenly open the rest of the mix.
    s.mute = !s.mute
    this.apply()
  }
  clear() {
    for (const s of this.strips.values()) s.mute = s.solo = false
    this.apply()
  }
  reset() {
    this.bypass = false
    for (const s of this.strips.values()) {
      s.reset()
    }
    this.clear()
    this.save()
  }
  apply() {
    for (const s of this.strips.values()) s.apply(this.audible(s), this.bypass, false)
  }
  save() {
    const values: Partial<Record<Channel, { db: number; cutoff: number }>> = {}
    for (const [id, s] of this.strips) if (s.edited) values[id] = { db: s.db, cutoff: s.cutoff }
    try {
      localStorage.setItem(storageKey, JSON.stringify(values))
      this.sessionOnly = false
    } catch {
      this.sessionOnly = true
    }
  }
}

// Tap the mono sum before each fader, and the actual output after master.
// Disconnect just the taps when F3 closes. No analysis runs during normal play.
export function meter(node: AudioNode) {
  const analyser = node.context.createAnalyser()
  analyser.fftSize = 2048
  node.connect(analyser)
  const samples = new Float32Array(analyser.fftSize)
  return {
    read() {
      analyser.getFloatTimeDomainData(samples)
      let sum = 0
      for (const v of samples) sum += v * v
      return 10 * Math.log10(sum / samples.length)
    },
    dispose() {
      node.disconnect(analyser)
    },
  }
}
