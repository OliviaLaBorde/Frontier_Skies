import { local, fixture, rayBox, type Part, type XYZ } from '../parts.ts'
import type { Structures } from '../structures.ts'
import type { Geometry } from '../../render/geometry'
import { profile, defaults, powerGrid, rgb, dusk } from './kit.ts'
import { blockers, capacity, steadyLights, ShadowAtlas } from './shadow.ts'

export const addressable = (p: Part) => fixture(p.kind) || p.kind === 'switchPanel'
export function emitter(p: Part) {
  const k = p.kind
  const setting = p.light ?? defaults(k)
  const { height, offset, aimY, aimZ, cone, power, halfSpan, fill } = profile(k)
  const origin = local(p, 0, height, offset)
  const pivot = { x: 0, y: 0, z: 0, rot: p.rot, angle: p.angle }
  const dir = local(pivot, 0, aimY, aimZ)
  const axis = local(pivot, 1, 0, 0)
  return {
    ...origin,
    dir,
    cone,
    axis,
    halfSpan,
    fill,
    watts: power * setting.intensity,
    tint: rgb(setting),
    range: setting.range,
    dusk: setting.dusk,
    part: p,
  }
}
const fullDistance = 220,
  cutoff = 320
type Source = ReturnType<typeof emitter>
export type LightFrame = {
  positions: number[]
  colors: number[]
  axes: number[]
  spans: number[]
  bounds: number[]
  hazeSlots: number[]
  end: number
  count: number
}
type Slot = { lamp: Source; weight: number }
export class LightRig {
  private site: Structures
  private lights: Part[] = []
  private indices = new Map<string, number>()
  private sources: Source[] = []
  private slots: (Slot | undefined)[] = Array(capacity)
  private focused = ''
  private stale = true
  private limit = steadyLights
  setLimit(limit: number) {
    if (limit === this.limit) return
    // Pack active fixtures into the first shader groups when reducing
    // quality. Leave four extra atlas slots for the usual crossfades.
    if (limit < this.limit) this.slots.fill(undefined)
    this.limit = limit
    this.stale = true
  }
  private lastNight = -1
  private revision = -1
  private elapsed = 1
  private lastEye = { x: Infinity, y: 0, z: 0 }
  private lastAim = { x: 0, y: 0, z: 0 }
  private hidden = new Map<string, boolean>()
  private frame: LightFrame = {
    positions: Array(capacity * 4).fill(0),
    colors: Array(capacity * 4).fill(0),
    axes: Array(capacity * 4).fill(0),
    spans: Array(capacity * 4).fill(0),
    hazeSlots: Array(8).fill(-1),
    bounds: Array(capacity * 2).fill(0),
    end: 0,
    count: 0,
  }
  readonly palette = new Uint8Array(256 * 256 * 4)
  readonly atlas = new ShadowAtlas()
  private selections = 0
  private uploads = 0
  get stats() {
    return {
      selections: this.selections,
      uploads: this.uploads,
      bakes: this.atlas.bakes,
      reused: this.atlas.reused,
      clear: this.slots.filter((s, i) => s && this.atlas.clear[i]).length,
    }
  }
  private send: (frame: LightFrame, pixels?: Uint8Array, palette?: Uint8Array) => void
  constructor(site: Structures, send: LightRig['send']) {
    this.site = site
    this.send = send
  }
  get count() {
    return this.frame.count
  }
  get total() {
    return this.sources.length
  }
  ambient(eye: XYZ) {
    let brightness = 0
    for (let i = 0; i < capacity; i++) {
      const j = 4 * i,
        pos = this.frame.positions,
        r = pos[j + 3]
      if (!r) continue
      const d = Math.hypot(pos[j] - eye.x, pos[j + 1] - eye.y, pos[j + 2] - eye.z)
      const falloff = Math.min(1, 1.2 * (1 - d / r))
      brightness = Math.max(brightness, falloff * Math.abs(this.frame.colors[j + 3]) * 0.4)
    }
    return Math.min(1, brightness)
  }
  sync(lights: Part[]) {
    this.lights = lights
    const ids = new Set(lights.map((p) => p.id))
    for (const id of this.indices.keys()) if (!ids.has(id)) this.indices.delete(id)
    const taken = new Set(this.indices.values())
    let cursor = 0
    for (const p of lights)
      if (!this.indices.has(p.id)) {
        while (taken.has(cursor)) cursor++
        this.indices.set(p.id, cursor++)
      }
    this.preview()
  }
  // Lens colour and power are independent of the nearby shading budget.
  lens(p: Part) {
    const i = this.indices.get(p.id)!
    return [((i % 256) + 0.5) / 256, (Math.floor(i / 256) + 0.5) / 256]
  }
  tag(g: Geometry, p: Part, start: number) {
    const [u, v] = this.lens(p)
    for (let j = start; j < g.colors.length; j += 4) {
      if (g.colors[j + 3] !== 0.81 && g.colors[j + 3] !== 0.86) continue
      g.colors[j + 3] = 0.794
      g.uvs[j / 2] = u
      g.uvs[j / 2 + 1] = v
    }
  }
  preview(edits: Part[] = []) {
    this.focused = edits.length === 1 && edits[0].kind !== 'switchPanel' ? edits[0].id : ''
    const map = new Map(edits.map((p) => [p.id, p]))
    const lights = this.lights.map((p) => map.get(p.id) ?? p)
    const on = powerGrid(lights)
    this.sources = []
    for (const p of lights) {
      const index = this.indices.get(p.id)! * 4
      const enabled = on(p)
      const setting = p.light ?? defaults(p.kind)
      const panel = p.kind === 'switchPanel'
      const tint = panel ? (enabled ? [0.27, 1, 0.8] : [1, 0.25, 0.06]) : rgb(setting)
      const brightness = panel ? 1 : enabled ? Math.min(1.8, Math.sqrt(setting.intensity) * 1.23) : 0
      for (let j = 0; j < 3; j++) this.palette[index + j] = Math.round(tint[j] * brightness * 127)
      this.palette[index + 3] = (setting.dusk && !panel ? 1 : 0) + (p.kind === 'warning' ? 2 : 0)
      if (!panel && enabled) this.sources.push(emitter(p))
    }
    this.stale = true
  }
  update(eye: XYZ, look: XYZ, night: number, dt: number) {
    this.elapsed += dt
    const moved = Math.hypot(eye.x - this.lastEye.x, eye.y - this.lastEye.y, eye.z - this.lastEye.z)
    const turned = Math.hypot(look.x - this.lastAim.x, look.y - this.lastAim.y, look.z - this.lastAim.z)
    const solar = dusk(night)
    const edited = this.stale,
      geometry = this.revision !== this.site.revision
    const select =
      edited ||
      geometry ||
      (solar !== this.lastNight &&
        (solar === 0 || solar === 1 || Math.abs(solar - this.lastNight) > 0.005)) ||
      moved > 2 ||
      turned > 0.26 ||
      (this.elapsed > 0.09 && (moved > 0.15 || turned > 0.045))
    let dirty = select,
      shadowDirty = false
    const frame = this.frame
    if (select) {
      this.selections++
      this.stale = false
      this.revision = this.site.revision
      this.lastNight = solar
      this.elapsed = 0
      this.lastEye = { x: eye.x, y: eye.y, z: eye.z }
      this.lastAim = { ...look }
      const prior = new Set(this.slots.map((s) => s?.lamp.part.id))
      // A turn changes scores, but not the segments from a fixed eye to
      // fixed lamps. Retest after travel or any geometry or light change.
      if (moved || geometry || edited) this.hidden.clear()
      const crowded = this.sources.length > this.limit
      let localBoxes: ReturnType<typeof blockers> | undefined
      const candidates = []
      for (const lamp of this.sources) {
        const x = lamp.x - eye.x,
          y = lamp.y - eye.y,
          z = lamp.z - eye.z
        const d = Math.hypot(x, y, z)
        if (d > cutoff || (lamp.dusk && solar === 0)) continue
        const dot = (x * look.x + y * look.y + z * look.z) / Math.max(d, 0.001)
        const inView = d < lamp.range * 0.75 || dot > 0.49
        let occluded = this.hidden.get(lamp.part.id)
        if (crowded && occluded === undefined) {
          localBoxes ??= blockers(this.site, eye)
          occluded = localBoxes.some((b) => rayBox(eye, { x, y, z }, b) < 0.97)
          this.hidden.set(lamp.part.id, occluded)
        }
        const score =
          this.focused === lamp.part.id
            ? Infinity
            : ((inView ? 1 : 0.29) *
                (occluded ? 0.55 : 1) *
                (prior.has(lamp.part.id) ? 1.24 : 1) *
                Math.sqrt(lamp.range * lamp.watts)) /
              (d + 3)
        candidates.push({ score, lamp, ahead: dot > 0.55 })
      }
      candidates.sort((a, b) => b.score - a.score)
      const wanted = new Map<string, Source>()
      // Give the strongest near lights first choice. Reserve the remaining
      // slots for distinct areas ahead so one bright room cannot starve a corridor.
      const cells = new Set<string>()
      const cell = (p: XYZ) => [Math.floor(p.x / 12), Math.floor(p.y / 6), Math.floor(p.z / 12)].join(',')
      if (candidates.length > this.limit) {
        const reserve = Math.round((10 * this.limit) / steadyLights)
        for (const { lamp } of candidates.slice(0, this.limit - reserve)) {
          cells.add(cell(lamp))
          wanted.set(lamp.part.id, lamp)
        }
        for (const { lamp, ahead } of candidates) {
          if (!ahead || cells.has(cell(lamp))) continue
          cells.add(cell(lamp))
          wanted.set(lamp.part.id, lamp)
          if (wanted.size === this.limit) break
        }
      }
      for (const { lamp } of candidates) {
        if (wanted.size === this.limit) break
        wanted.set(lamp.part.id, lamp)
      }
      // Pair every outgoing slot with a free slot for the incoming lamp.
      // Turning around between two full banks should never dim the entire room.
      const leaving: Slot[] = []
      const slotLimit = this.limit + (capacity - steadyLights)
      const maxLeaving = slotLimit - wanted.size
      const ranks = new Map(candidates.map(({ lamp }, i) => [lamp.part.id, i]))
      for (let i = 0; i < capacity; i++) {
        const slot = this.slots[i]
        if (!slot) continue
        const lamp = wanted.get(slot.lamp.part.id)
        if (!lamp) {
          if (edited || moved > 20) this.slots[i] = undefined
          else leaving.push(slot)
        } else {
          slot.lamp = lamp
          slot.weight = Math.abs(slot.weight)
          wanted.delete(lamp.part.id)
          if (geometry && this.atlas.bake(i, this.site, lamp)) shadowDirty = true
        }
      }
      const rank = (s: Slot) => (s.weight < 0 ? Infinity : (ranks.get(s.lamp.part.id) ?? Infinity))
      leaving.sort((a, b) => rank(b) - rank(a))
      leaving.forEach((s, i) => {
        s.weight = i < maxLeaving ? -Math.abs(s.weight) : Math.abs(s.weight)
      })
      for (const lamp of wanted.values()) {
        const i = this.slots.findIndex((v) => !v)
        if (i === -1 || i >= slotLimit) {
          this.elapsed = 1
          break
        }
        this.slots[i] = { lamp, weight: edited || moved > 20 ? 1 : 0.001 }
        if (this.atlas.bake(i, this.site, lamp)) shadowDirty = true
      }
    }
    let count = 0
    for (let i = 0; i < capacity; i++) {
      const s = this.slots[i]
      if (s && s.weight < 1) {
        dirty = true
        const leaving = s.weight < 0
        s.weight = Math.min(1, s.weight + dt * 6.5)
        if (leaving && s.weight >= 0) {
          this.slots[i] = undefined
          this.lastNight = -1
        }
      }
      if (this.slots[i]) count++
    }
    if (!dirty) return
    frame.count = count
    frame.end = 0
    const haze: { slot: number; score: number }[] = []
    for (let i = 0; i < capacity; i++) {
      const s = this.slots[i],
        j = 4 * i
      if (!s) {
        frame.positions[j + 3] = 0
        continue
      }
      const { lamp: l, weight } = s
      frame.end = i + 1
      const t = Math.max(
        0,
        Math.min(1, (cutoff - Math.hypot(l.x - eye.x, l.y - eye.y, l.z - eye.z)) / (cutoff - fullDistance)),
      )
      const fade = t * t * (3 - 2 * t)
      const power = l.watts * Math.abs(weight) * fade * (l.dusk ? solar : 1)
      // Bound secondary, per-pixel mist scattering independently of surface lighting.
      const dx = l.x - eye.x,
        dy = l.y - eye.y,
        dz = l.z - eye.z
      const d2 = dx * dx + dy * dy + dz * dz
      const forward = dx * look.x + dy * look.y + dz * look.z
      if (power > 0 && d2 < 66 * 66 && forward > -3) haze.push({ slot: i, score: power / (4 + d2) })
      frame.positions.splice(j, 4, l.x, l.y, l.z, l.range)
      frame.colors.splice(j, 4, ...l.tint, l.part.kind === 'warning' ? -power : power)
      frame.axes.splice(j, 4, l.dir.x, l.dir.y, l.dir.z, l.cone)
      frame.spans.splice(j, 4, l.axis.x, l.axis.z, l.halfSpan, l.fill)
    }
    haze.sort((a, b) => b.score - a.score)
    for (let i = 0; i < frame.hazeSlots.length; i++) frame.hazeSlots[i] = haze[i]?.slot ?? -1
    // Keep slot numbers stable for cached shadows. A pair of bounds per
    // four slots lets the GPU reject entire groups with two comparisons.
    for (let i = 0; i < frame.end; i += 4) {
      // Unused w stores a bit per empty structural shadow page. Rock
      // visibility is evaluated separately even for unblocked lamps.
      frame.bounds[2 * i + 3] =
        this.atlas.clear[i] +
        2 * this.atlas.clear[i + 1] +
        4 * this.atlas.clear[i + 2] +
        8 * this.atlas.clear[i + 3]
      for (let axis = 0; axis < 3; axis++) {
        let min = 1e6,
          max = -1e6
        for (let j = i * 4; j < i * 4 + 16; j += 4) {
          const r = frame.positions[j + 3]
          if (!r) continue
          min = Math.min(min, frame.positions[j + axis] - r)
          max = Math.max(max, frame.positions[j + axis] + r)
        }
        frame.bounds[2 * i + axis] = min
        frame.bounds[2 * i + 4 + axis] = max
      }
    }
    if (shadowDirty) this.uploads++
    this.send(frame, shadowDirty ? this.atlas.pixels : undefined, edited ? this.palette : undefined)
  }
}
