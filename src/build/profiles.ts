import { local, triangle, heightOf, pitched, pitchRise, type Part } from './parts.ts'

export const arc = (t: number) => ({
  x: -2 + 4 * Math.sin((t * Math.PI) / 2),
  z: 2 - 4 * Math.cos((t * Math.PI) / 2),
})
export const piers = [
  [-1.62, -1.13],
  [-1.62, 1.62],
  [1.13, 1.62],
]
export const apertures = { hinge: 1.2, glassDoor: 1.2, slider: 1.96, roller: 3.4 }
type Box = (x: number, y: number, z: number, w: number, h: number, d: number) => void
// Shared proxies for selection, walking, Havok, shelter and construction.
// Sample in local space before quarter turns to keep complementary cuts aligned.
export function profile(p: Part, box: Box, ground: (x: number, z: number, y?: number) => number) {
  const k = p.kind
  if (triangle(k) || k === 'roundFloor') {
    const depth = k === 'triBase' ? 0.32 : 0.2
    for (let i = 0; i < 24; i++) {
      const x = (i + 0.5) / 6
      const d = triangle(k) ? 4 - x : Math.sqrt(16 - x * x)
      box(x - 2, -depth / 2, 2 - d / 2, 1 / 6, depth, d)
    }
    if (k === 'triBase')
      for (const [x, z] of piers) {
        const pt = local(p, x, 0, z)
        const h = Math.max(0.12, p.y - ground(pt.x, pt.z, p.y) - 0.18)
        box(x, -0.28 - h / 2, z, 0.38, h, 0.38)
      }
  } else if (k === 'curve' || k === 'diagonal') {
    for (let i = 0; i < 32; i++) {
      const t = (i + 0.5) / 32
      const { x, z } = k === 'curve' ? arc(t) : { x: t * 4 - 2, z: t * 4 - 2 }
      box(x, 1.5, z, 0.23, 3, 0.23)
    }
  } else if (k === 'corner') {
    box(0, 1.5, -2, 3.98, 3, 0.15)
    box(2, 1.5, 0, 0.15, 3, 3.98)
  } else if (k === 'hatch') {
    for (const s of [-1, 1]) {
      box(s * 1.36, -0.1, 0, 1.28, 0.2, 4)
      box(0, -0.1, s * 1.36, 1.44, 0.2, 1.28)
    }
    if (!p.active) box(0, -0.1, 0, 1.44, 0.2, 1.44)
  } else if (k === 'ladder') {
    const h = Math.max(0.03, p.rise - 0.21)
    box(0, h / 2, 0, 0.85, h, 0.12)
  } else if (k === 'hinge' || k === 'slider' || k === 'roller' || k === 'glassDoor') {
    const w = apertures[k],
      h = k === 'roller' ? 2.68 : 2.48
    for (const s of [-1, 1]) box(s * (1 + w / 4), 1.5, 0, 2 - w / 2, 3, 0.18)
    box(0, (3 + h) / 2, 0, w, 3 - h, 0.19)
    if (!p.active) box(0, h / 2, 0, w, h, 0.1)
    else if (k === 'hinge' || k === 'glassDoor') box(-w / 2, h / 2, w / 2, 0.094, h, w)
  } else if (
    k === 'half' ||
    k === 'quarter' ||
    k === 'retaining' ||
    k === 'strip' ||
    k === 'glazing' ||
    k === 'partition' ||
    k === 'shutters' ||
    k === 'balustrade' ||
    k === 'cable'
  ) {
    const h = heightOf(k)
    box(0, h / 2, 0, 3.96, h, k === 'retaining' ? 0.38 : 0.16)
  } else if (k === 'raised' || k === 'ceiling' || k === 'skylight' || k === 'glassRoof') {
    const h = k === 'ceiling' ? 0.09 : k === 'raised' ? 0.32 : 0.2
    box(0, -h / 2, 0, 4, h, 4)
  } else if (pitched(k) || k === 'gable') {
    const gable = k === 'gable'
    for (let j = 0; j < 20; j++) {
      const x = (j + 0.5) * 0.2 - 2
      const y = (1 - Math.abs(x) / 2) * (gable ? p.rise : pitchRise(k))
      if (gable) box(x, y / 2, 0, 0.2, y, 0.124)
      else box(x, y - 0.1, 0, 0.2, 0.2, 4)
    }
  } else if (k === 'ridge') box(0, 0.066, 0, 0.23, 0.132, 4)
  else if (k === 'eave') box(0, -0.096, 0, 4, 0.192, 0.76)
  else if (k === 'beam' || k === 'truss') {
    const h = k === 'beam' ? 0.24 : 0.6
    box(0, h / 2, 0, 3.94, h, 0.16)
  } else if (k === 'brace') {
    for (let j = 0; j < 16; j++) box((j + 0.5) / 4 - 2, ((j + 0.5) * 3) / 16, 0, 0.25, 0.27, 0.13)
  } else if (k === 'clad' || k === 'trim') {
    const h = k === 'clad' ? 2.91 : 0.16
    box(0, h / 2, 0, 3.94, h, 0.06)
  } else return false
  return true
}
