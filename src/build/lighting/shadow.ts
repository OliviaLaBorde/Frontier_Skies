import { openness, fixture, type XYZ, type Block } from '../parts.ts'
import type { Structures } from '../structures.ts'
import { marking } from '../infrastructure/kit.ts'
import { furnishing } from '../furniture/inventory.ts'

export const resolution = 48,
  capacity = 32
export const steadyLights = capacity - 4
export const atlasWidth = resolution * 6,
  atlasHeight = resolution * capacity
const inverse = Float32Array.from({ length: resolution }, (_, i) => resolution / (2 * i + 1 - resolution))
const clamp = (i: number) => Math.min(resolution, Math.max(0, i))

// Depth chooses the nearest blocker along each sample ray. Store the
// actual hit plane, not the ray distance, so all four shadow taps agree
// on a flat wall even at grazing angles.
export function raster(origin: XYZ, boxes: Block[], depth: Uint16Array, planes: Uint8Array) {
  depth.fill(65535)
  planes.fill(255)
  for (const b of boxes) {
    const delta = [b.x - origin.x, b.y - origin.y, b.z - origin.z]
    const half = [b.w * 0.5, b.h * 0.5, b.d * 0.5]
    const lo = delta.map((v, i) => v - half[i] - 0.009),
      hi = delta.map((v, i) => v + half[i] + 0.009)
    if (lo.every((v, i) => v < 0 && hi[i] > 0)) continue
    for (let f = 0; f < 6; f++) {
      const k = f >> 1,
        u = (k + 1) % 3,
        v = (k + 2) % 3
      const a = Math.max(0.001, f % 2 ? -hi[k] : lo[k]),
        z = f % 2 ? -lo[k] : hi[k]
      if (z < a || a > 20 || lo[u] > z || hi[u] < -z || lo[v] > z || hi[v] < -z) continue
      const min = (i: number) => clamp(Math.floor((1 + lo[i] / (lo[i] < 0 ? a : z)) * resolution * 0.5))
      const max = (i: number) => clamp(Math.ceil((1 + hi[i] / (hi[i] > 0 ? a : z)) * resolution * 0.5))
      const x0 = min(u),
        x1 = max(u),
        y0 = min(v),
        y1 = max(v)
      for (let y = y0; y < y1; y++) {
        const dy = inverse[y]
        const near = Math.max(a, (dy > 0 ? lo[v] : hi[v]) * dy)
        const far = Math.min(z, (dy > 0 ? hi[v] : lo[v]) * dy)
        if (near > far) continue
        let index = y * atlasWidth + f * resolution + x0
        for (let x = x0; x < x1; x++, index++) {
          const dx = inverse[x]
          const enter = Math.max(near, (dx > 0 ? lo[u] : hi[u]) * dx)
          if (enter > Math.min(far, (dx > 0 ? hi[u] : lo[u]) * dx) || enter * 1000 >= depth[index]) continue
          depth[index] = Math.round(enter * 1000)
          const axis = enter === a ? k : enter === near ? v : u
          const value = Math.round(1000 * Math.max(0, lo[axis], -hi[axis]))
          planes[4 * index] = value >> 8
          planes[4 * index + 1] = value & 255
          planes[4 * index + 2] = axis * 127
        }
      }
    }
  }
}
export function blockers(site: Structures, point: XYZ) {
  const boxes: Block[] = []
  for (const { part: p, boxes: bounds } of site.near(point.x, point.z, 20)) {
    const k = p.kind
    if (
      fixture(k) ||
      marking(k) ||
      furnishing(k) ||
      [
        'switchPanel',
        'glassRoof',
        'glazing',
        'partition',
        'curve',
        'corner',
        'balustrade',
        'sock',
        'tower',
        'rail',
        'cable',
        'trim',
        'clad',
      ].includes(k)
    )
      continue
    if (k === 'glassDoor' || k === 'slider') {
      boxes.push(...bounds.slice(0, 3))
    } else if (k === 'skylight') {
      for (const sign of [-1, 1]) {
        boxes.push(
          { ...bounds[0], x: p.x + sign * 1.555, w: 0.89 },
          { ...bounds[0], z: p.z + sign * 1.555, w: 2.22, d: 0.89 },
        )
      }
    } else if (k === 'strip' || (k === 'shutters' && openness(p) > 0)) {
      const low = k === 'strip' ? 1.68 : 0.68,
        high = k === 'strip' ? 2.5 : 0.68 + 2.16 * openness(p)
      boxes.push(
        { ...bounds[0], y: p.y + low * 0.5, h: low },
        { ...bounds[0], y: p.y + (high + 3) * 0.5, h: 3 - high },
      )
    } else if (k === 'window') {
      const wall = bounds[0]
      boxes.push({ ...wall, y: p.y + 0.37, h: 0.74 }, { ...wall, y: p.y + 2.78, h: 0.51 })
      for (const sign of [-1, 1])
        boxes.push(
          p.rot % 2 ? { ...wall, z: p.z + sign * 1.75, d: 0.5 } : { ...wall, x: p.x + sign * 1.75, w: 0.5 },
        )
    } else for (const b of bounds) if (Math.abs(b.y - point.y) < 20 + b.h / 2) boxes.push(b)
  }
  return boxes
}
export class ShadowAtlas {
  pixels = new Uint8Array(atlasWidth * atlasHeight * 4)
  private temp = new Uint16Array(atlasWidth * resolution)
  private slots: (string | undefined)[] = Array(capacity)
  private pages = new Map<string, { pixels: Uint8Array; empty: boolean }>()
  readonly clear = new Uint8Array(capacity)
  bakes = 0
  reused = 0
  // Slots can change as the player turns. Cache by the exact inputs to
  // raster(), so unrelated edits and power changes can reuse all six faces.
  bake(index: number, site: Structures, source: XYZ) {
    const stride = this.temp.length * 4
    const boxes = blockers(site, source)
    const key = boxes.length
      ? [source.x, source.y, source.z, ...boxes.flatMap((b) => [b.x, b.y, b.z, b.w, b.h, b.d])].join(',')
      : 'clear'
    if (this.slots[index] === key) {
      this.reused++
      return false
    }
    let page = this.pages.get(key)
    if (page) {
      this.pages.delete(key)
      this.reused++
    } else {
      const pixels = new Uint8Array(stride)
      raster(source, boxes, this.temp, pixels)
      page = { pixels, empty: this.temp.every((d) => d === 65535) }
      this.bakes++
      if (this.pages.size >= capacity * 2) this.pages.delete(this.pages.keys().next().value!)
    }
    this.pages.set(key, page)
    this.slots[index] = key
    this.clear[index] = +page.empty
    this.pixels.set(page.pixels, index * stride)
    return true
  }
}
