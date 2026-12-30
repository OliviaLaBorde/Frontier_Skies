import { lightModel } from './lighting/model'
import { Geometry, type Point } from '../render/geometry'
import { architecture, skin, type Track } from './architecture'
import { swatch, tints } from './materials'
import { plate } from './plate'
import { infrastructureModel } from './infrastructure/model'
import { furnish } from './furniture/model'
import { colors, fixture, footing, incline, local, radius, slab, type Part } from './parts'

const ink = 0x17212c,
  steel = 0x455462,
  edge = 0x94a3ab,
  shell = 0xd8dbd4,
  charcoal = 0x29353d,
  amber = 0xf4b45a,
  ice = 0x8beaff
// Material codes: painted alloy, deck, brushed metal, timber, glass,
// backlit diffuser, stencil. Each mesh carries a single interleaved palette.
const deck = 0.16,
  metal = 0.32,
  wood = 0.49,
  glass = 0.63,
  lit = 0.81,
  stencil = 0.98
export { plate } from './plate'
function place(g: Geometry, p: Part, first: number) {
  for (let i = first; i < g.positions.length; i += 3) {
    const v = local(p, g.positions[i], g.positions[i + 1], g.positions[i + 2])
    g.positions[i] = v.x
    g.positions[i + 1] = v.y
    g.positions[i + 2] = v.z
  }
}

export function model(
  g: Geometry,
  pane: Geometry,
  p: Part,
  height: (x: number, z: number, level?: number) => number,
  preview = false,
  track?: Track,
) {
  const start = g.positions.length,
    clearStart = pane.positions.length
  const k = p.kind,
    accent = colors[p.finish],
    r = radius(k),
    span = r * 2
  function box(x: number, y: number, z: number, w: number, h: number, d: number, c: number, f = 0) {
    plate(g, x, y, z, w, h, d, c, f)
  }
  function tag(x: number, y: number, z: number, w: number, h: number, row: number) {
    g.quad(
      [x - w / 2, y + h / 2, z],
      [x + w / 2, y + h / 2, z],
      [x + w / 2, y - h / 2, z],
      [x - w / 2, y - h / 2, z],
      shell,
      stencil,
      [0.003, row * 0.125 + 0.001, 0.994, 0.123],
    )
  }
  function leg(x: number, z: number) {
    if (p.suspended) return
    const pos = local(p, x, 0, z)
    const h = Math.max(0.17, p.y - height(pos.x, pos.z, p.y) - 0.21)
    box(x, -0.24 - h * 0.5, z, 0.34, h, 0.34, steel, metal)
    box(x, -0.29 - h * 0.31, z, 0.42, h * 0.62, 0.42, charcoal)
    box(x, -0.27 - h * 0.62, z, 0.44, 0.082, 0.44, accent)
    box(x, -h - 0.16, z, 0.59, 0.22, 0.59, ink)
  }
  const outer = swatch(p),
    inner = swatch(p, true)
  if (
    lightModel(g, p) ||
    infrastructureModel(g, p, leg, track) ||
    furnish(g, p) ||
    architecture(g, preview ? g : pane, p, leg, track)
  ) {
    // The new profiles share the same local-to-world transform below.
  } else if (slab(k)) {
    const pad = k === 'pad',
      platform = k === 'platform',
      roof = k === 'roof'
    const h = footing(k) ? 0.32 : 0.2
    // A single skin at the walking height. UVs are local metres so
    // markings rotate with the part. See deckPaint in outpost.frag.
    const finish = pad ? 1.04 : roof ? 1.03 : platform ? 1.02 : 1.01
    plate(g, 0, -h / 2, 0, span, h, span, ink, 0, { accent: pad ? accent : tints[p.tint ?? 0][1], finish })
    if (p.outer && !pad) skin(g, start, 3, outer)
    if (p.inner) skin(g, start, 2, inner)
    for (const s of [-1, 1]) {
      box(0, -h * 0.61, s * (r - 0.008), span - 0.03, h * 0.31, 0.025, accent)
      box(s * (r - 0.008), -h * 0.61, 0, 0.025, h * 0.31, span - 0.03, accent)
      for (const t of [-1, 1]) {
        if (footing(k)) leg(s * (r - 0.38), t * (r - 0.38))
      }
      if (!preview && (roof || k === 'floor')) {
        box(s * 1.17, -0.2, 0, 0.054, 0.03, 3.92, steel)
        box(0, -0.199, s * 1.66, 3.84, 0.02, 0.05, steel)
      }
      if (pad && !preview) {
        for (const t of [-1, 1]) {
          for (let j = 0; j < 4; j++) {
            box(s * 5.65, 0.028, t * (j * 1.43 + 0.745), 0.115, 0.064, 0.87, j === 3 ? amber : ice, lit)
            box(s * (j * 1.43 + 0.745), 0.028, t * 5.65, 0.87, 0.064, 0.115, j === 3 ? amber : ice, lit)
          }
          leg(s * 2.01, t * 2.01)
        }
      }
    }
  } else if (k === 'column') {
    const h = p.rise
    box(0, h / 2, 0, 0.287, h, 0.287, p.outer ? outer.color : steel, p.outer ? outer.code : metal)
    for (const y of [0.1, h - 0.1]) {
      box(0, y, 0, 0.389, 0.183, 0.389, ink)
      box(0, y, 0, 0.394, 0.057, 0.394, accent)
    }
    for (const s of [-1, 1]) box(s * 0.145, h / 2, 0, 0.028, h - 0.42, 0.1, edge, metal)
  } else if (k === 'rail') {
    for (const x of [-1.92, 0, 1.92]) {
      box(x, 0.565, 0, 0.086, 1.13, 0.11, ink)
      box(x, 0.114, 0, 0.168, 0.228, 0.164, steel)
      box(x, 0.93, 0, 0.097, 0.152, 0.119, accent)
    }
    g.tube([-2, 1.11, 0], [2, 1.11, 0], 0.061, p.outer ? outer.color : edge, p.outer ? outer.code : metal)
    for (const y of [0.37, 0.665, 0.893]) box(0, y, 0, 3.94, 0.026, 0.028, edge, metal)
    box(0, 0.091, 0, 3.97, 0.12, 0.074, steel)
  } else if (incline(k) || k === 'slope') {
    const roof = k === 'slope',
      w = roof ? 3.995 : 2,
      rise = roof ? 1.6 : p.rise
    const inclinePanel = (x: number, y: number, width: number, h: number, c: number, f = 0) => {
      const first = g.positions.length
      box(x, y, 0, width, h, 4, c, f)
      for (let i = first; i < g.positions.length; i += 3)
        g.positions[i + 1] += ((g.positions[i + 2] + 2) * rise) / 4
    }
    inclinePanel(0, -0.155, w, 0.131, p.inner ? inner.color : charcoal, inner.code)
    if (k !== 'stairs')
      inclinePanel(
        0,
        -0.052,
        w,
        0.102,
        p.outer ? outer.color : roof ? steel : 0x747e81,
        p.outer ? outer.code : deck,
      )
    for (const s of [-1, 1]) {
      inclinePanel(s * (w / 2 - 0.046), -0.071, 0.089, 0.18, ink)
      inclinePanel(s * (w / 2 - 0.045), 0.024, 0.084, 0.02, accent)
    }
    for (let j = 0; j < 16; j++) {
      const z = (j + 0.5) / 4 - 2,
        y = (rise * (j + 1)) / 16
      if (k === 'stairs') {
        box(0, y - 0.093, z, 1.963, 0.186, 0.245, p.outer ? outer.color : steel, p.outer ? outer.code : deck)
        box(0, y - 0.026, z - 0.118, 1.93, 0.052, 0.037, j % 4 === 0 ? accent : edge)
      } else box(0, y - rise / 32 + 0.008, z, w - 0.16, 0.031, 0.04, roof ? edge : charcoal, metal)
    }
    if (roof) {
      // Filled end cheeks and a clerestory under the high edge.
      for (const s of [-1, 1]) {
        const x = s * 1.94
        box(x, -0.158, 0, 0.093, 0.093, 3.98, edge, metal)
        const a: Point = [x, -0.16, -1.99],
          b: Point = [x, -0.16, 1.99],
          c: Point = [x, 1.43, 1.99]
        g.quad(a, b, c, a, shell)
        for (let j = 0; j < 8; j++) {
          const h = (j + 0.5) * 0.2
          box(x + s * 0.024, h / 2 - 0.16, (j + 0.5) * 0.5 - 2, 0.043, h, 0.08, steel)
        }
      }
      box(0, 0.565, 1.937, 3.87, 1.49, 0.081, shell)
      box(0, 0.573, 1.986, 3.64, 0.984, 0.012, steel)
      for (let i = 0; i < 16; i++) box((i - 7.5) * 0.217, 0.573, 1.999, 0.16, 0.86, 0.016, ink)
      box(0, 1.302, 1.948, 3.92, 0.171, 0.107, accent)
    }
  } else if (k === 'bench') {
    // Instrument console, slatted wood worktop and lockable field cases.
    for (const side of [-1, 1]) {
      const x = side * 0.866
      box(x, 0.446, 0, 0.542, 0.847, 0.74, charcoal)
      box(x, 0.056, 0, 0.59, 0.112, 0.792, ink)
      for (let i = 0; i < 3; i++) {
        const y = 0.231 + 0.249 * i
        box(x, y, -0.38, 0.516, 0.232, 0.052, i === 2 ? accent : shell)
        box(x, y + 0.046, -0.414, 0.273, 0.04, 0.051, ink)
        box(x + 0.204, y - 0.057, -0.414, 0.044, 0.021, 0.012, steel)
      }
    }
    box(0, 0.849, 0, 2.4, 0.082, 0.82, ink)
    for (let i = 0; i < 5; i++)
      box(
        0,
        0.91,
        (i - 2) * 0.164,
        2.4,
        0.064,
        0.161,
        p.outer ? outer.color : 0xd2975d,
        p.outer ? outer.code : wood,
      )
    box(0.25, 1.146, 0.239, 0.086, 0.421, 0.076, steel)
    box(0.25, 0.96, 0.186, 0.407, 0.046, 0.32, ink)
    box(0.25, 1.382, 0.167, 1.071, 0.623, 0.084, ink)
    g.quad(
      [-0.259, 1.664, 0.122],
      [0.759, 1.664, 0.122],
      [0.759, 1.1, 0.122],
      [-0.259, 1.1, 0.122],
      shell,
      0.917,
      [0.002, 0.502, 0.995, 0.279],
    )
    box(0.25, 1.087, 0.118, 0.059, 0.009, 0.02, ice, lit)
    box(0.24, 0.963, -0.19, 0.712, 0.042, 0.239, charcoal)
    if (!preview)
      for (let j = 0; j < 5; j++)
        for (let i = 0; i < 15; i++)
          box(
            (i - 7) * 0.045 + 0.24,
            0.991,
            -0.19 + (j - 2) * 0.041,
            0.04,
            0.023,
            0.034,
            i === 14 ? accent : steel,
          )
    box(-0.839, 1.093, 0.05, 0.502, 0.305, 0.395, 0x445851)
    for (const s of [-1, 1]) {
      box(-0.839 + s * 0.2, 1.094, 0.05, 0.057, 0.317, 0.416, ink)
      box(-0.839 + s * 0.155, 1.154, -0.159, 0.047, 0.087, 0.021, edge)
    }
    box(-0.839, 1.147, 0.049, 0.526, 0.046, 0.406, charcoal)
    tag(-0.839, 1.047, -0.15, 0.216, 0.069, 1)
    g.tube([0.974, 0.94, -0.109], [0.974, 1.169, -0.109], 0.068, accent)
    g.tube([0.974, 1.156, -0.109], [0.974, 1.192, -0.109], 0.072, ink)
  } else if (fixture(k)) {
    if (k === 'beacon') {
      box(0, 0.067, 0, 0.365, 0.135, 0.365, ink)
      box(0, 0.475, 0, 0.19, 0.823, 0.19, steel, metal)
      box(0, 0.811, 0, 0.235, 0.072, 0.235, accent)
      box(0, 0.941, 0, 0.258, 0.184, 0.258, p.active ? ice : steel, p.active ? lit : 0)
      box(0, 1.059, 0, 0.294, 0.064, 0.294, ink)
      box(0, -0.14, 0.223, 0.19, 0.29, 0.62, steel)
    } else {
      box(0, -0.032, 0, 1.36, 0.094, 0.48, ink)
      box(0, -0.092, 0, 1.244, 0.048, 0.404, p.active ? 0xffdf9f : steel, p.active ? lit : 0)
      for (const s of [-1, 1]) box(s * 0.638, -0.081, 0, 0.108, 0.117, 0.5, accent)
    }
  } else {
    // Sandwich panels, recessed frames, glazed openings and sliding doors.
    for (const s of [-1, 1]) {
      box(s * 1.905, 1.5, 0, 0.185, 3, 0.238, steel, metal)
      box(s * 1.905, 1.52, -0.128, 0.09, 2.63, 0.033, shell)
      box(s * 1.906, 0.272, -0.132, 0.142, 0.12, 0.04, accent)
    }
    box(0, 2.874, 0, 4, 0.269, 0.27, ink)
    box(0, 2.942, -0.144, 3.976, 0.07, 0.045, accent)
    box(0, 2.751, -0.17, 3.914, 0.082, 0.156, edge, metal)
    const field = (x: number, w: number, y: number, h: number) => {
      // Solid sandwich panel with an inset perimeter instead of a
      // full dark core immediately behind two thin sheets.
      const first = g.positions.length
      box(x, y, 0, w - 0.046, h - 0.034, 0.195, shell)
      if (p.outer || p.tint) skin(g, first, 0, outer)
      if (p.inner || p.tint) skin(g, first, 1, inner)
      for (const side of [-1, 1]) {
        box(x + side * (w - 0.023) * 0.5, y, 0, 0.023, h, 0.158, ink)
        box(x, y + side * (h - 0.017) * 0.5, 0, w - 0.046, 0.017, 0.158, ink)
      }
      box(x, y - h / 2 + 0.093, -0.113, w - 0.039, 0.141, 0.061, charcoal)
      if (!preview && h > 1)
        for (let i = 0; i < 3; i++)
          box(x, y - h / 2 + 0.251 + i * 0.044, -0.108, w * 0.62, 0.018, 0.021, steel)
    }
    if (k === 'wall') {
      for (let j = 0; j < 3; j++) field((j - 1) * 1.207, 1.207, 1.37, 2.74)
      box(0, 2.36, -0.107, 3.63, 0.248, 0.026, accent)
      tag(0.9, 2.36, -0.122, 0.75, 0.183, 1)
    } else if (k === 'window') {
      field(0, 3.67, 0.302, 0.604)
      for (const s of [-1, 1]) {
        box(s * 1.663, 1.704, 0, 0.344, 2.21, 0.185, ink)
        for (let i = 0; i < 4; i++)
          box(s * (1.534 + i * 0.079), 1.692, -0.116, 0.065, 2.142, 0.078, 0xb07547, wood)
      }
      box(0, 0.61, 0, 3.346, 0.104, 0.347, steel, metal)
      box(0, 0.705, 0, 3.078, 0.11, 0.174, ink)
      box(0, 2.622, 0, 3.2, 0.211, 0.2, ink)
      for (const s of [-1, 1]) box(s * 0.947, 1.64, 0, 0.048, 1.883, 0.112, steel, metal)
      const target = preview ? g : pane
      target.quad(
        [-1.51, 0.75, 0],
        [1.51, 0.75, 0],
        [1.51, 2.54, 0],
        [-1.51, 2.54, 0],
        p.smoked ? 0x374754 : 0x5bafc0,
        p.smoked ? 0.67 : glass,
      )
    } else {
      for (const s of [-1, 1]) {
        field(s * 1.352, 0.905, 1.37, 2.74)
        box(s * 0.968, 1.225, 0, 0.139, 2.46, 0.268, ink)
        box(s * 0.981, 1.21, -0.133, 0.094, 2.391, 0.042, accent)
        box(s * 0.968, 1.19, 0.137, 0.056, 2.393, 0.021, amber)
      }
      box(0, 2.58, 0, 2.091, 0.311, 0.282, charcoal)
      box(0, 2.412, 0, 1.838, 0.028, 0.217, ice, lit)
      tag(0, 2.563, -0.145, 0.927, 0.218, k === 'door' ? 0 : 2)
      box(1.19, 1.2, -0.146, 0.186, 0.324, 0.116, ink)
      box(1.19, 1.239, -0.209, 0.107, 0.101, 0.023, p.active ? ice : amber, lit)
      if (k === 'door' && preview) box(0, 1.2, 0, 1.8, 2.4, 0.11, steel)
    }
  }
  place(g, p, start)
  if (pane !== g) place(pane, p, clearStart)
}
export function leaf(side: number, p: Part) {
  const g = new Geometry(),
    finish = p.finish
  plate(g, 0, 1.36, 0, 0.828, 1.918, 0.133, shell)
  if (p.outer || p.tint) skin(g, 0, 0, swatch(p))
  if (p.inner || p.tint) skin(g, 0, 1, swatch(p, true))
  plate(g, 0, 0.2025, 0, 0.914, 0.397, 0.111, steel, metal)
  plate(g, 0, 2.3695, 0, 0.914, 0.101, 0.111, steel, metal)
  for (const s of [-1, 1]) {
    plate(g, s * 0.4355, 1.36, 0, 0.043, 1.918, 0.111, steel, metal)
    plate(g, 0, 1.776, s * 0.073, 0.739, 0.312, 0.033, ink)
    plate(g, 0, 1.776, s * 0.091, 0.69, 0.25, 0.011, 0x306275, metal)
    plate(g, 0, 0.605, s * 0.076, 0.821, 0.227, 0.05, colors[finish])
    plate(g, -side * 0.348, 1.116, s * 0.083, 0.078, 0.428, 0.047, ink)
    plate(g, -side * 0.348, 1.116, s * 0.11, 0.03, 0.284, 0.01, ice, lit)
  }
  return g
}
