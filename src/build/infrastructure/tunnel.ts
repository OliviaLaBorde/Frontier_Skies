import type { Geometry, Point } from '../../render/geometry'
import { colors, type Part } from '../parts'
import type { Track } from '../architecture'
import { swatch } from '../materials'
import { steel, ink, rim, pale, gold, ice, sides, plates, tag, stripes } from './paint'
import { boreCentre } from './kit'

export function tunnel(g: Geometry, p: Part, track?: Track) {
  const k = p.kind,
    b = plates(g),
    trim = colors[p.finish],
    cement = swatch(p, false, 'cast')
  if (k === 'grateDeck') {
    b(0, -0.09, 0, 4, 0.18, 4, rim, 12)
    for (const i of sides) {
      b(i * 1.45, 0.004, 0, 0.29, 0.011, 3.99, ink)
      b(i * 1.38, 0.013, 0, 0.058, 0.008, 3.98, gold)
      for (const j of sides) b(i * 1.502, 0.014, j * 1.14, 0.04, 0.015, 0.69, ice, 0.81)
      b(0, 0.002, i * 1.933, 3.93, 0.008, 0.096, steel, 0.32)
    }
  } else if (k === 'boxLiner' || k === 'tubeLiner') {
    const round = k === 'tubeLiner',
      h = round ? boreCentre : 3.98,
      x = round ? 2.14 : 2
    if (round) {
      // Hollow vault with full-depth segmented ribs and annular end faces.
      const arc = (a: number, r: number, z: number): Point => [Math.cos(a) * r, h + Math.sin(a) * r, z]
      for (let j = 0; j < 64; j++) {
        const u = (j * Math.PI) / 64,
          v = u + Math.PI / 64
        for (const i of sides) {
          const r = 2.14 + i * 0.13
          g.quad(arc(u, r, -2), arc(v, r, -2), arc(v, r, 2), arc(u, r, 2), cement.color, cement.code)
          g.quad(arc(u, 2.01, 2 * i), arc(v, 2.01, 2 * i), arc(v, 2.27, 2 * i), arc(u, 2.27, 2 * i), steel)
        }
        for (const z of [-1.84, 1.84])
          g.quad(
            arc(u, 1.988, z - 0.088),
            arc(v, 1.988, z - 0.088),
            arc(v, 1.988, z + 0.088),
            arc(u, 1.988, z + 0.088),
            steel,
            0.32,
          )
      }
    } else b(0, 4.08, 0, 4.32, 0.2, 4, cement.color, cement.code)
    for (const i of sides) {
      b(i * x, h / 2, 0, round ? 0.26 : 0.32, h, 4, cement.color, cement.code)
      const a = x - (round ? 0.13 : 0.16)
      b(i * (a - 0.013), 0.94, 0, 0.035, 0.25, 3.99, trim)
      b(i * (a - 0.043), 0.16, 0, 0.092, 0.31, 4, steel, 0.32)
      for (const j of sides) {
        b(i * (a - 0.029), h * 0.5, j * 1.84, 0.068, h, 0.174, steel, 0.32)
        b(i * (a - 0.067), 1.02, j * 1.84, 0.022, 1.26, 0.067, ice, 0.81)
        g.tube([i * (a - 0.082), 0.52, j * 1.84], [i * (a - 0.082), 0.52, j * 0.01], 0.042, rim, 0.32)
      }
    }
  } else if (k === 'blast' || k === 'arch' || k === 'bulkhead') {
    const w = k === 'arch' ? 1.56 : 1.06
    for (const i of sides) {
      b((i * (1.8 + w)) / 2, 1.25, 0, 1.8 - w, 2.5, 0.32, steel, 4)
      b(i * (w + 0.072), 1.25, 0, 0.143, 2.5, 0.348, ink)
      for (const j of sides) {
        stripes(g, i * (w + 0.073), 0.04, j * 0.18, 0.14, 3)
        b(i * (w + 0.078), 1.84, j * 0.18, 0.051, 1.17, 0.025, ice, 0.81)
        if (w < 1.5) {
          b(i * 1.51, 1.39, j * 0.175, 0.31, 0.64, 0.064, ink)
          b(i * 1.51, 1.51, j * 0.204, 0.22, 0.19, 0.025, p.active ? ice : gold, 0.81)
          for (let n = 0; n < 3; n++) b(i * 1.51, 1.19 + 0.063 * n, j * 0.208, 0.214, 0.032, 0.016, rim)
        }
      }
    }
    b(0, 2.58, 0, 3.6, 0.16, 0.316, ink)
    b(0, 2.805, 0, 3.24, 0.29, 0.316, ink)
    b(0, 3.075, 0, 2.8, 0.25, 0.316, ink)
    for (const j of sides) {
      b(0, 2.84, j * 0.16, 2.78, 0.339, 0.032, trim)
      tag(g, 0, 2.84, j * 0.18, 1.79, 0.44, k === 'bulkhead' ? 3 : 1, -j)
    }
    if (k === 'bulkhead') b(0, 1.25, 0, 2 * w, 2.5, 0.28, cement.color, cement.code)
    if (k === 'blast' && (track || !p.active))
      for (const i of sides) {
        const l = plates(track ? track((t) => ({ x: i * 1.062 * t, sx: 1 - 0.4 * t }))[0] : g)
        l(i * 0.531, 1.25, 0, 1.057, 2.495, 0.136, rim, 4)
        for (const j of sides) {
          l(i * 0.08, 1.25, j * 0.069, 0.126, 2.49, 0.018, ink)
          l(i * 0.6, 1.25, j * 0.069, 0.809, 0.22, 0.018, trim)
          for (const n of sides) l(i * 0.592, 1.25 + n * 0.592, j * 0.071, 0.665, 0.643, 0.022, steel, 5)
        }
      }
  } else if (k === 'duct') {
    b(0, 0.159, 0, 0.46, 0.292, 3.994, rim, 0.32)
    for (const z of [-1.78, 0, 1.78]) b(0, 0.16, z, 0.48, 0.32, 0.113, ink)
    for (const j of sides) b(0, 0.009, j * 0.86, 0.14, 0.025, 1.32, pale, 0.81)
  } else if (k === 'pipesOver' || k === 'conduit') {
    const pipe = k === 'pipesOver',
      n = pipe ? 2 : 5
    for (let j = 0; j < n; j++) {
      const x = ((j + 0.5) / n - 0.5) * 0.452,
        r = pipe ? 0.096 : 0.036
      g.tube([x, 0.16, -2], [x, 0.16, 2], r, pipe ? (j ? trim : 0x1b8b99) : j === 0 ? gold : ink, 0.32)
      for (const s of sides) g.tube([x, 0.16, s * 1.68], [x, 0.16, s * 1.79], r + 0.016, rim, 0.32)
    }
    if (!pipe) b(0, 0.088, 0, 0.47, 0.047, 3.98, steel, 12)
    for (const s of sides) b(0, 0.16, s * 0.86, 0.48, 0.32, 0.074, steel, 0.32)
  } else if (k === 'strut') {
    g.tube([0, 0, 0], [0, 3.5, 0], 0.105, rim, 0.32)
    g.tube([0, 0.2, 0], [0, 2.3, 0], 0.153, trim)
    for (const y of [0.14, 2.26, 3.35]) g.tube([0, y - 0.09, 0], [0, y + 0.09, 0], 0.193, ink)
    for (const y of [0.044, 3.456]) b(0, y, 0, 0.4, 0.088, 0.4, steel)
  } else if (k === 'sign') {
    b(0, 0.072, 0, 0.63, 0.144, 0.24, steel)
    b(0, 0.91, 0, 0.12, 1.82, 0.126, rim, 0.32)
    b(0, 1.886, 0, 1.36, 0.466, 0.156, ink)
    for (const j of sides) tag(g, 0, 1.88, j * 0.085, 1.31, 0.341, 3 + p.finish, -j)
  } else return false
  return true
}
