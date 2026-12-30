import type { Geometry } from '../../render/geometry'
import type { Track } from '../architecture'
import { colors, radius, type Part } from '../parts'
import { swatch } from '../materials'
import { plate } from '../plate'
import { facility, marking, bayClear, baySpan } from './kit'
import { steel, ink, rim, gold, ice, sides, plates, tag, stripes, paint } from './paint'
import { utility } from './utility'
import { tunnel } from './tunnel'

export function infrastructureModel(
  g: Geometry,
  p: Part,
  leg: (x: number, z: number) => void,
  track?: Track,
) {
  const k = p.kind
  if (!facility(k)) return false
  const b = plates(g),
    trim = colors[p.finish],
    skin = swatch(p, false, 'ribbed')
  if (marking(k)) paint(g, p)
  else if (k === 'bayDeck' || k === 'apron') {
    const r = radius(k),
      bay = k === 'bayDeck'
    // Painted guides stay in the receiving surface shader at all distances.
    plate(g, 0, -0.12, 0, 2 * r, 0.24, 2 * r, ink, 0, { accent: trim, finish: bay ? 1.05 : 1.06 })
    for (const i of sides)
      for (const j of sides) {
        leg(i * (r - 0.48), j * (r - 0.48))
        b(i * (r - 1), -0.12, j * r, 1.6, 0.09, 0.04, trim)
      }
  } else if (k === 'bayRoof') {
    b(0, -0.14, 0, 14, 0.28, 14, skin.color, skin.code)
    for (let j = -2; j <= 2; j++) {
      b(0, -0.374, j * 3.17, 13.56, 0.172, 0.245, steel, 0.32)
      b(0, -0.448, j * 3.17, 13.5, 0.026, 0.32, rim, 0.32)
      for (const i of sides) b(i * 1.36, -0.469, j * 3.17, 2.5, 0.026, 0.08, ice, 0.81)
    }
    for (const i of sides) {
      b(i * 6.84, -0.315, 0, 0.32, 0.26, 14, ink)
      b(0, -0.29, 6.97 * i, 14, 0.24, 0.084, trim)
    }
  } else if (k === 'baySide') {
    b(0, 3.6, 0, 12.8, 7.2, 0.24, skin.color, skin.code)
    const lining = swatch(p, true, 'composite')
    b(0, 3.6, 0.129, 12.78, 7.12, 0.02, lining.color, lining.code)
    for (const side of sides) {
      for (const y of [0.37, 5.92, 6.99]) b(0, y, side * 0.153, 12.8, 0.28, 0.053, ink)
      b(0, 1.33, side * 0.151, 12.78, 0.28, 0.022, trim)
    }
    for (let j = -2; j <= 2; j++) {
      const x = j * 3.124
      b(x, 3.6, 0, 0.218, 7.2, 0.4, steel, 0.32)
      b(x, 0.58, 0, 0.36, 1.16, 0.428, ink)
      for (const i of sides) {
        b(x, 4.52, i * 0.204, 0.091, 4.807, 0.021, rim, 0.32)
        b(x, 3.52, i * 0.226, 0.056, 1.48, 0.024, ice, 0.81)
      }
    }
  } else if (k === 'bayGate' || k === 'bayBack') {
    const gate = k === 'bayGate',
      h = gate ? bayClear : 3.2,
      w = gate ? baySpan : 3.6
    b(0, h + (7.2 - h) * 0.5, 0, 14, 7.2 - h, 0.53, skin.color, skin.code)
    for (const i of sides) {
      b((i * (7 + w / 2)) / 2, h * 0.5, 0, 7 - w / 2, h, 0.54, skin.color, skin.code)
      b(i * (w * 0.5 + 0.095), h * 0.5, 0, 0.19, h, 0.602, ink)
      b(i * (w * 0.5 + 0.35), h * 0.5, 0, 0.34, h, 0.608, steel, 0.32)
      for (const j of sides) {
        stripes(g, i * (w * 0.5 + 0.35), 0.08, j * 0.311, 0.32, 5)
        b(i * (w * 0.5 + 0.35), h * 0.5 + 1, j * 0.306, 0.092, h - 2.25, 0.028, ice, 0.81)
        b(i * (w * 0.5 + 0.74), h * 0.5, j * 0.27, 0.28, h - 0.21, 0.045, trim)
        for (let n = 0; n < 4; n++)
          b(i * (w * 0.5 + 0.75), 0.42 + n * 0.234, j * 0.297, 0.241, 0.072, 0.03, ink)
      }
    }
    if (!gate)
      for (const i of sides) {
        b(i * 1.71, 2.93, 0, 0.18, 0.54, 0.442, ink)
        b(i * 1.51, 3.075, 0, 0.22, 0.25, 0.442, ink)
      }
    for (const j of sides) {
      b(0, h + 0.18, j * 0.272, 14, 0.32, 0.071, ink)
      b(0, h + 0.67, j * 0.275, 13.88, 0.49, 0.072, trim)
      b(0, h + 0.64, j * 0.316, 3.41, 0.862, 0.076, ink)
      tag(g, 0, h + 0.64, j * 0.36, 3.26, 0.79, gate ? 0 : 7, -j)
      for (const i of sides) {
        b(i * 3.95, h + 0.156, j * 0.316, 3.89, 0.071, 0.021, ice, 0.81)
        for (let n = 0; n < 5; n++) b(i * (2 + n * 0.21), h + 0.674, j * 0.315, 0.095, 0.51, 0.027, ink)
      }
    }
    if (gate && (track || !p.active)) {
      // Each shutter segment rises until it nests in the header cassette.
      for (let j = 0; j < 8; j++) {
        const y = 0.375 + j * 0.75
        const leaf = track ? track((t) => ({ y: Math.min(6.04 - j * 0.75, t * 6.06) }))[0] : g
        const l = plates(leaf)
        l(0, y, 0, 11.99, 0.742, 0.142, steel, 4)
        for (const s of sides) {
          l(0, y - 0.308, s * 0.074, 11.98, 0.082, 0.028, j ? ink : gold)
          for (let i = -3; i <= 3; i++) l(i * 1.69, y + 0.02, s * 0.079, 0.108, 0.59, 0.046, rim, 0.32)
          for (const i of sides) l(i * 5.578, y, s * 0.078, 0.38, 0.72, 0.024, trim)
        }
      }
    }
  } else if (!tunnel(g, p, track)) utility(g, p, track)
  return true
}
