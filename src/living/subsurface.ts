import { bottomAt } from '../world/island.ts'
import { column, type Mine } from '../terraform/mine.ts'
import { ground } from '../world/field.ts'
import { clamp, smooth } from '../world/noise.ts'
import type { Target } from '../terraform/field.ts'

// One metre between probes. X and Z share a slice, Y selects the slice.
// A neighbourhood is rebuilt only near excavations, on edits or recentering.
export const width = 64,
  height = 48
const layer = width * width,
  count = layer * height
const neighbours = [1, -1, width, -width, layer, -layer]
const at = (x: number, y: number, z: number) => x + z * width + y * layer
export type Shelter = { shelter: number; sky: number; openness: number; cover: number; roofed: boolean }
export const outdoors = (): Shelter => ({ shelter: 0, sky: 1, openness: 1, cover: 0, roofed: false })

export class Subsurface {
  readonly pixels = new Uint8Array(count * 4)
  readonly origin = { x: 0, y: 0, z: 0 }
  readonly listener = outdoors()
  active = false
  revision = 0
  geometryRevision = 0
  private skyline = new Float32Array(layer)
  private dirty = true
  private queue = new Int32Array(count)
  private cells = new Int32Array(count)
  private used = 0
  private sun = { x: 0, y: 0, z: 0 }
  private last = { x: Infinity, y: 0, z: 0 }
  readonly mine: Mine
  constructor(mine: Mine) {
    this.mine = mine
  }
  invalidate() {
    this.dirty = true
  }
  private build() {
    const { mine, pixels: data, origin: o } = this
    this.used = 0
    data.fill(0)
    // R is indirect sky, G is vertical sky access, B is solid rock,
    // A is directional sunlight. Solid cells stay dark across thin roofs.
    for (let z = 0; z < width; z++)
      for (let x = 0; x < width; x++) {
        const wx = x + o.x,
          wz = z + o.z
        const base = ground(mine.h, wx, wz)
        this.skyline[x + width * z] = base
        const keel = mine.keel ? bottomAt(mine.keel, wx, wz) : -Infinity
        const roof = mine.skyHeight(2 * wx, 2 * wz, base)
        const range = mine.columns.get(column(wx, wz))
        for (let y = 0; y < height; y++) {
          const wy = y + o.y,
            i = at(x, y, z),
            p = i * 4
          if (wy <= keel) {
            data[p] = 164
            this.cells[this.used++] = i
          } else if (wy >= roof) {
            data[p] = data[p + 1] = data[p + 3] = 255
            if (wy < base) this.cells[this.used++] = i
          } else if (
            range &&
            wy >= range.min &&
            wy <= range.max &&
            mine.read(2 * wx, 2 * wy, 2 * wz) >= 128
          ) {
            this.cells[this.used++] = i
          } else data[p + 2] = 255
        }
      }
    // Flood from actual openings. This follows turns and cannot jump between
    // disconnected rooms at the same elevation.
    // A half-metre rock partition can lie between adjacent air probes.
    const connected = (i: number, step: number) => {
      const x = o.x + (i % width),
        z = o.z + ((i >> 6) % width),
        y = o.y + Math.floor(i / layer)
      const a = 2 * x + (Math.abs(step) === 1 ? Math.sign(step) : 0)
      const b = 2 * y + (Math.abs(step) === layer ? Math.sign(step) : 0)
      const c = 2 * z + (Math.abs(step) === width ? Math.sign(step) : 0)
      return (
        (mine.keel && b * 0.5 <= bottomAt(mine.keel, a * 0.5, c * 0.5)) ||
        mine.read(a, b, c) >= 128 ||
        b * 0.5 >= ground(mine.h, a * 0.5, c * 0.5)
      )
    }
    let end = 0
    for (let j = 0; j < this.used; j++) {
      const i = this.cells[j],
        x = i % width,
        z = (i >> 6) % width
      if (data[i * 4 + 1]) continue
      for (const step of neighbours) {
        const n = i + step
        if (!data[n * 4 + 1] || Math.abs(x - (n % width)) > 1 || Math.abs(z - ((n >> 6) % width)) > 1)
          continue
        if (!connected(i, step)) continue
        data[4 * i] = 214
        this.queue[end++] = i
        break
      }
    }
    for (let j = 0; j < end; j++) {
      const i = this.queue[j],
        light = Math.floor(data[i * 4] * 0.838)
      if (!light) continue
      for (const step of neighbours) {
        const n = i + step
        if (n < 0 || n >= count || data[n * 4] || data[n * 4 + 2]) continue
        if (Math.abs((i % width) - (n % width)) > 1 || Math.abs(((i >> 6) % width) - ((n >> 6) % width)) > 1)
          continue
        if (!connected(i, step)) continue
        data[n * 4] = light
        this.queue[end++] = n
      }
    }
  }
  private sunlight(dir: Target) {
    const { pixels: data } = this
    this.sun.x = dir.x
    this.sun.y = dir.y
    this.sun.z = dir.z
    for (let j = 0; j < this.used; j++) {
      const i = this.cells[j],
        x = i % width,
        z = (i >> 6) % width,
        y = Math.floor(i / layer)
      let light = 0
      if (data[i * 4] > 0 && dir.y > 0) {
        let exposed = data[i * 4 + 1] > 0
        for (let t = 0.6; t < 40; t += 0.6) {
          const u = Math.round(x + t * dir.x),
            v = Math.round(y + t * dir.y),
            w = Math.round(z + t * dir.z)
          if (u < 0 || u >= width || w < 0 || w >= width || v >= height) {
            light = exposed ? 255 : 0
            break
          }
          const n = 4 * at(u, v, w)
          if (data[n + 2]) break
          // A shaft is open to rain but its wall can still intercept a low sun.
          exposed = data[n + 1] > 0
          if (exposed && this.origin.y + v >= this.skyline[u + w * width]) {
            light = 255
            break
          }
        }
      }
      data[4 * i + 3] = light
    }
  }
  private locate(eye: Target) {
    const { mine, origin: o } = this
    const x = 8 * Math.round(eye.x / 8),
      z = 8 * Math.round(eye.z / 8),
      y = 8 * Math.round(eye.y / 8)
    o.x = x - width / 2
    o.y = y - height / 2
    o.z = z - width / 2
    if (!mine.columns.size) return false
    for (let k = o.z; k < o.z + width; k += 8)
      for (let i = o.x; i < o.x + width; i += 8) {
        const range = mine.columns.get(column(i, k))
        if (range && range.min <= o.y + height && range.max >= o.y) return true
      }
    return false
  }
  update(eye: Target, sun: Target, dt: number) {
    const { origin: o, listener: ear, mine } = this
    const moved =
      Math.abs(eye.x - o.x - width / 2) > 8 ||
      Math.abs(eye.y - o.y - height / 2) > 8 ||
      Math.abs(eye.z - o.z - width / 2) > 8
    const wasActive = this.active
    const refresh = this.dirty || moved
    if (refresh) {
      this.dirty = false
      this.active = this.locate(eye)
      if (this.active || wasActive) this.geometryRevision++
      if (this.active) this.build()
    }
    if (
      this.active &&
      (refresh || Math.hypot(sun.x - this.sun.x, sun.y - this.sun.y, sun.z - this.sun.z) > 0.035)
    ) {
      this.sunlight(sun)
      this.revision++
    } else if (!this.active && wasActive) this.revision++
    if (!this.active) {
      if (wasActive) Object.assign(ear, outdoors())
      return
    }
    const jump = Math.hypot(eye.x - this.last.x, eye.y - this.last.y, eye.z - this.last.z)
    this.last.x = eye.x
    this.last.y = eye.y
    this.last.z = eye.z
    const span = mine.span(eye.x, eye.y, eye.z)
    ear.roofed = !span.solid && Number.isFinite(span.ceiling)
    ear.cover = ear.roofed ? Math.max(0, mine.top(eye.x, eye.z) - span.ceiling) : 0
    const x = Math.round(eye.x - o.x),
      y = Math.round(eye.y - o.y),
      z = Math.round(eye.z - o.z)
    const cell = at(x, y, z)
    let sky = 0,
      weight = 0,
      vertical = 0
    for (let k = -1; k <= 1; k++)
      for (let i = -1; i <= 1; i++) {
        const q = 4 * (cell + i + k * width)
        if (this.pixels[q + 2]) continue
        const w = 1 / (1 + 2 * ((eye.x - o.x - x - i) ** 2 + (eye.z - o.z - z - k) ** 2))
        sky += (w * this.pixels[q]) / 255
        vertical += (w * this.pixels[q + 1]) / 255
        weight += w
      }
    sky = weight ? sky / weight : ear.roofed ? 0 : 1
    const open = weight ? vertical / weight : ear.roofed ? 0 : 1
    const target = span.solid ? 0 : clamp(0.5 * (1 - open) + 0.39 * (1 - sky) + 0.11 * Number(ear.roofed))
    let distance = 0
    for (const step of neighbours) {
      let k = 1
      while (k < 13 && !this.pixels[(cell + step * k) * 4 + 2]) k++
      distance += k
    }
    const s = jump > 8 || !wasActive ? 1 : 1 - Math.exp(-dt * 6)
    ear.shelter += (target - ear.shelter) * s
    ear.sky += (sky - ear.sky) * s
    ear.openness += (smooth(1.4, 9, distance / 6) - ear.openness) * s
  }
}
