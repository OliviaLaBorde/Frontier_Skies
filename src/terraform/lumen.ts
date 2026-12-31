import { pigmentByte, faintMix } from './pigment.ts'
import { clamp, smooth } from '../world/noise.ts'
import type { Target } from './field.ts'
import type { Stroke } from './landscape.ts'
import type { Mine } from './mine.ts'

// Each brick has seven half-metre intervals. Adjacent bricks share the
// last sample plane so the GPU can interpolate without a second lookup.
export const lumenBytes = 8 * 8 * 8 * 4
// Keep the original RGBA samples intact. Only bricks with new pigments
// append a second, RGB bank of samples in the same spatial order.
export const extendedBytes = lumenBytes + 512 * 3
// New styles append scale, point density and light per sample. A value of
// 100 in each channel is the original appearance, even in two-bank bricks.
export const styledBytes = extendedBytes + 512 * 3
export const neutral = () => [100, 100, 100]
export const lumenLimit = 8192
export const patterns = [
  'Tide moss',
  'Star bloom',
  'Ember veins',
  'Rose coral',
  'Spore lace',
  'Rift glass',
  'Veil nebula',
] as const
export const lumenId = (x: number, y: number, z: number) =>
  x + 1024 + (z + 1024) * 2048 + (y + 1024) * 4194304

export function faceNormal(mine: Mine, { x, y, z }: Target, viewer: Target): Target {
  let a = mine.value(x + 0.2, y, z) - mine.value(x - 0.2, y, z)
  let b = mine.value(x, y + 0.2, z) - mine.value(x, y - 0.2, z)
  let c = mine.value(x, y, z + 0.2) - mine.value(x, y, z - 0.2)
  let length = Math.hypot(a, b, c)
  if (!Number.isFinite(length) || length < 0.0001) {
    a = viewer.x - x
    b = viewer.y - y
    c = viewer.z - z
    length = Math.hypot(a, b, c) || 1
  }
  return { x: a / length, y: b / length, z: c / length }
}

export type Bricks = Map<number, Uint8Array>
const index = (i: number, c: number) => (c < 4 ? i * 4 + c : lumenBytes + i * 3 + c - 4)

// Match the shader's half-metre lattice, including signed brick coordinates.
export function readGlow(pages: Bricks, hit: Target, n: Target) {
  const f = [hit.x + n.x * 0.25, hit.z + n.z * 0.25, hit.y + n.y * 0.25].map((v) => v * 2)
  const [x, z, y] = f.map((v) => Math.floor(v / 7))
  const src = pages.get(lumenId(x, y, z))
  if (!src) return
  const [u, v, w] = f.map((v, i) => v - [x, z, y][i] * 7)
  const mix = patterns.map(() => 0),
    style = [0, 0, 0]
  let coverage = 0
  for (let j = 0; j < 8; j++) {
    const a = Math.floor(u) + (j & 1),
      b = Math.floor(v) + ((j >> 1) & 1),
      d = Math.floor(w) + (j >> 2)
    const weight = (1 - Math.abs(u - a)) * (1 - Math.abs(v - b)) * (1 - Math.abs(w - d))
    const i = a + b * 8 + d * 64
    let sum = 0
    for (let c = 0; c < mix.length; c++) {
      const part = weight * (src[index(i, c)] ?? 0)
      mix[c] += part
      sum += part
    }
    if (sum > 0) {
      for (let k = 0; k < 3; k++) style[k] += weight * (src[extendedBytes + i * 3 + k] ?? 100)
      coverage += weight
    }
  }
  if (coverage > 0) return { mix, style: style.map((v) => Math.round(v / coverage)) }
}
export function stroke3D(
  pages: Bricks,
  a: Target,
  b: Target,
  normal: Target,
  brush: Stroke,
  channel: number,
  erase: boolean,
) {
  const { radius: r, strength, hardness, square } = brush
  const custom = !erase && brush.style?.some((v) => v !== 100)
  const extra = !erase && (channel >= 4 || brush.mix?.some((v, i) => i >= 4 && v > 0))
  const changed: Bricks = new Map()
  const dx = b.x - a.x,
    dy = b.y - a.y,
    dz = b.z - a.z
  const len = dx * dx + dy * dy + dz * dz
  // The shader samples just outside the face. Keep a thin shell around the
  // tangent plane so even wide stamps don't cross a corridor or a thin roof.
  const reach = Math.min(0.85, 0.5 + 0.08 * r)
  const lo = (v: number, w: number) => Math.ceil((Math.min(v, w) - r - 0.25) / 3.5) - 1
  const hi = (v: number, w: number) => Math.floor((Math.max(v, w) + r + 0.25) / 3.5)
  for (let by = lo(a.y, b.y); by <= hi(a.y, b.y); by++)
    for (let bz = lo(a.z, b.z); bz <= hi(a.z, b.z); bz++)
      for (let bx = lo(a.x, b.x); bx <= hi(a.x, b.x); bx++) {
        const cx = bx * 3.5 + 1.75 - a.x,
          cy = by * 3.5 + 1.75 - a.y,
          cz = bz * 3.5 + 1.75 - a.z
        const near = len ? clamp((cx * dx + cy * dy + cz * dz) / len) : 0
        if (Math.hypot(cx - near * dx, cy - near * dy, cz - near * dz) > r * 1.733 + 3.3) continue
        const id = lumenId(bx, by, bz)
        const old = pages.get(id)
        if (erase && !old) continue
        const styled = old?.length === styledBytes || custom
        const extended = styled || old?.length === extendedBytes || extra
        let bytes: Uint8Array | undefined
        for (let i = 0; i < 512; i++) {
          const x = (bx * 7 + (i & 7)) * 0.5 - a.x - normal.x * 0.25
          const y = (by * 7 + (i >> 6)) * 0.5 - a.y - normal.y * 0.25
          const z = (bz * 7 + ((i >> 3) & 7)) * 0.5 - a.z - normal.z * 0.25
          const t = len ? clamp((x * dx + y * dy + z * dz) / len) : 0
          const u = x - dx * t,
            v = y - dy * t,
            w = z - dz * t
          const axial = Math.abs(u * normal.x + v * normal.y + w * normal.z)
          if (axial >= reach) continue
          const distance = square
            ? Math.max(Math.abs(u), Math.abs(v), Math.abs(w))
            : Math.sqrt(u * u + v * v + w * w)
          if (distance >= r) continue
          const alpha =
            erase && strength === 1
              ? 1
              : strength * smooth(1, hardness, distance / r) * smooth(reach, 0.27, axial)
          let prior = 0,
            total = 0
          const dose =
            !erase && brush.mix?.length && alpha * 255 < 8
              ? faintMix(brush.mix, alpha, bx * 7 + (i & 7), bz * 7 + ((i >> 3) & 7), by * 7 + (i >> 6))
              : undefined
          for (let c = 0; c < (extended ? patterns.length : 4); c++) {
            const k = index(i, c)
            const was = old?.[k] ?? 0
            const next = dose
              ? Math.min(255, Math.round(was * (1 - alpha)) + dose[c])
              : pigmentByte(was, alpha, c === channel, erase, brush.mix?.[c])
            prior += was
            total += next
            if (next === was) continue
            if (!bytes) {
              bytes = new Uint8Array(styled ? styledBytes : extended ? extendedBytes : lumenBytes)
              if (styled) bytes.fill(100, extendedBytes)
              if (old) bytes.set(old)
            }
            bytes[k] = next
          }
          if (styled && (total || prior)) {
            // Mix by the contributed pigment, so faint new artwork gets its
            // full style. Erasing removes coverage without recolouring it.
            const share = (255 * alpha) / (prior * (1 - alpha) + 255 * alpha || 1)
            for (let j = 0; j < 3; j++) {
              const k = extendedBytes + 3 * i + j
              const was = old?.[k] ?? 100
              const next = !total
                ? 100
                : erase
                  ? was
                  : Math.round(was + ((brush.style?.[j] ?? 100) - was) * share)
              if (was === next) continue
              if (!bytes) {
                bytes = new Uint8Array(styledBytes)
                bytes.fill(100, extendedBytes)
                if (old) bytes.set(old)
              }
              bytes[k] = next
            }
          }
        }
        if (bytes) {
          if (styled && !bytes.subarray(extendedBytes).some((v) => v !== 100))
            bytes = bytes.slice(0, extendedBytes)
          if (bytes.length === extendedBytes && !bytes.subarray(lumenBytes).some(Boolean))
            bytes = bytes.slice(0, lumenBytes)
          changed.set(id, bytes)
        }
      }
  return changed
}
