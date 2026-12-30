import type { Geometry, Point } from '../render/geometry'
import { plate } from './plate'
import { colors, heightOf, pitched, pitchRise, triangle, type Part } from './parts'
import { swatch, type Surface } from './materials'
import { arc, apertures, piers } from './profiles'

const black = 0x162127,
  steel = 0x43515b,
  zinc = 0xacb4b6,
  bronze = 0xb47f4a
const sides = [-1, 1]
type Finish = ReturnType<typeof swatch>
type Leg = (x: number, z: number) => void

// Style individual faces in the same vertex stream as the existing kit.
// Local -Z is outside on wall panels, +Y on a deck or roof.
export function skin(g: Geometry, first: number, facet: number, finish: Finish) {
  const start = (first / 3) * 4 + facet * 16
  for (let i = start; i < start + 16; i += 4) {
    g.colors[i] = (finish.color >> 16) / 255
    g.colors[i + 1] = ((finish.color >> 8) & 255) / 255
    g.colors[i + 2] = (finish.color & 255) / 255
    g.colors[i + 3] = finish.code
  }
}
export type Motion = (open: number) => {
  x?: number
  y?: number
  z?: number
  angle?: number
  sx?: number
  sy?: number
}
export type Track = (motion: Motion) => [Geometry, Geometry]
export function architecture(g: Geometry, glass: Geometry, p: Part, leg: Leg, track?: Track) {
  // Only the moving leaves need separate meshes. Previews and catalogue
  // thumbnails keep their geometry in the caller's static batch.
  function moving(motion: Motion) {
    if (track) [g, glass] = track(motion)
  }
  const open = p.active && !track
  const k = p.kind,
    accent = colors[p.finish]
  const box = (x: number, y: number, z: number, w: number, h: number, d: number, c = black, code = 0) =>
    plate(g, x, y, z, w, h, d, c, code)
  function panel(
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    d: number,
    flat = false,
    material: Surface = 'cedar',
  ) {
    const i = g.positions.length
    const outer = swatch(p, false, material),
      inner = swatch(p, true, material)
    box(x, y, z, w, h, d, outer.color, outer.code)
    skin(g, i, flat ? 2 : 1, inner)
  }
  function bar(a: Point, b: Point, w: number, d: number, c = black, code = 0.32) {
    const first = g.positions.length
    const dx = b[0] - a[0],
      dy = b[1] - a[1],
      dz = b[2] - a[2]
    const length = Math.hypot(dx, dy, dz),
      r = Math.hypot(dx, dz)
    const cos = r ? dx / r : 1,
      sin = r ? dz / r : 0
    box(0, 0, 0, length, w, d, c, code)
    for (let i = first; i < g.positions.length; i += 3) {
      const x = g.positions[i],
        y = g.positions[i + 1],
        z = g.positions[i + 2]
      const along = (x * r - y * dy) / length
      g.positions[i] = (a[0] + b[0]) * 0.5 + along * cos - z * sin
      g.positions[i + 1] = (a[1] + b[1]) * 0.5 + (x * dy + y * r) / length
      g.positions[i + 2] = (a[2] + b[2]) * 0.5 + along * sin + z * cos
    }
  }
  const window = (a: Point, b: Point, c: Point, d: Point) =>
    glass.quad(a, b, c, d, p.smoked ? 0x374754 : 0x87c6d4, p.smoked ? 0.67 : 0.61)
  function lite(x: number, y: number, z: number, w: number, h: number) {
    window([x - w / 2, y, z], [x + w / 2, y, z], [x + w / 2, y + h, z], [x - w / 2, y + h, z])
  }
  function jambs() {
    for (const s of sides) {
      box(s * 1.942, 1.5, 0, 0.116, 3, 0.22)
      box(s * 1.942, 0.27, -0.118, 0.096, 0.12, 0.018, accent)
    }
    box(0, 2.92, 0, 3.88, 0.16, 0.23)
    box(0, 2.935, -0.122, 3.87, 0.026, 0.02, accent)
  }
  const edge = swatch(p, false, 'steel')
  const beam = (a: Point, b: Point, w: number, d: number) => bar(a, b, w, d, edge.color, edge.code)
  if (triangle(k) || k === 'roundFloor') {
    const h = k === 'triBase' ? 0.32 : 0.2,
      top = swatch(p, false, 'cedar'),
      bottom = swatch(p, true, 'steel')
    if (k === 'triBase') for (const [x, z] of piers) leg(x, z)
    const segments = k === 'roundFloor' ? 24 : 1
    for (let j = 0; j < segments; j++) {
      const a = arc(j / segments),
        b = arc((j + 1) / segments)
      for (const y of [0, -h]) {
        const { color, code } = y === 0 ? top : bottom
        const start = g.positions.length / 3
        for (const pt of [
          [-2, y, 2],
          [a.x, y, a.z],
          [b.x, y, b.z],
        ] as Point[])
          g.vertex(pt, color, code)
        g.indices.push(start, start + 1, start + 2)
      }
      bar([a.x, -h / 2, a.z], [b.x, -h / 2, b.z], h, 0.048)
      bar([a.x, -h * 0.4, a.z], [b.x, -h * 0.4, b.z], 0.027, 0.052, accent)
    }
    box(-1.99, -h / 2, 0, 0.02, h, 4)
    box(0, -h / 2, 1.99, 4, h, 0.02)
  } else if (k === 'raised') {
    panel(0, -0.061, 0, 4, 0.122, 4, true, 'grate')
    for (const s of sides)
      for (const t of sides) {
        box(s * 1.79, -0.22, t * 1.79, 0.13, 0.2, 0.13, steel, 0.32)
        box(s * 1.79, -0.303, t * 1.79, 0.26, 0.034, 0.26)
      }
    for (const s of sides) box(0, -0.127, s * 1.92, 4, 0.06, 0.12, accent)
  } else if (k === 'ceiling') {
    for (let i = 0; i < 4; i++)
      for (let j = 0; j < 4; j++) panel(i - 1.5, -0.044, j - 1.5, 0.983, 0.082, 0.983, true, 'composite')
    for (let j = -2; j <= 2; j++) {
      box(j, -0.046, 0, 0.017, 0.088, 4, steel)
      box(0, -0.045, j, 4, 0.086, 0.017, steel)
    }
  } else if (k === 'clad' || k === 'trim') {
    const h = k === 'clad' ? 2.91 : 0.16
    panel(0, h / 2, 0, 3.94, h, 0.06, false, k === 'trim' ? 'aluminium' : 'ribbed')
    for (const s of sides) box(s * 1.955, h / 2, 0, 0.03, h, 0.073, black)
    box(0, h - 0.021, -0.035, 3.92, 0.034, 0.022, accent)
  } else if (k === 'quarter' || k === 'half' || k === 'retaining' || (k === 'wall' && p.outer)) {
    const h = heightOf(k),
      d = k === 'retaining' ? 0.32 : 0.16
    panel(
      0,
      h / 2,
      0,
      3.96,
      h - 0.095,
      d,
      false,
      k === 'retaining' ? 'stone' : k === 'wall' ? 'original' : 'cedar',
    )
    for (const s of sides) {
      box(s * 1.963, h / 2, 0, 0.074, h, 0.04 + d, black)
      box(0, h / 2 + s * (h / 2 - 0.025), 0, 3.87, 0.05, d + 0.041, steel, 0.32)
    }
    box(0, h - 0.083, -d / 2 - 0.006, 3.87, 0.018, 0.018, accent)
    if (k === 'retaining')
      for (const x of [-1.6, 0, 1.6]) {
        box(x, 0.95, 0.17, 0.18, 1.9, 0.08, steel)
        for (const y of [0.22, 1.72]) box(x, y, 0.221, 0.104, 0.097, 0.022, zinc, 0.32)
      }
  } else if (k === 'curve' || k === 'diagonal' || k === 'corner') {
    const n = k === 'curve' ? 12 : k === 'diagonal' ? 4 : 6
    function at(i: number) {
      if (k === 'curve') return arc(i / n)
      if (k === 'corner') return { x: Math.min(2, -2 + (i * 4) / 3), z: Math.max(-2, ((i - 3) * 4) / 3 - 2) }
      return { x: i - 2, z: i - 2 }
    }
    for (let i = 0; i <= n; i++) {
      const a = at(i),
        b = at(i + 1)
      box(a.x, 1.5, a.z, 0.092, 3, 0.092, black)
      if (i === n) break
      for (const y of [0.071, 2.928]) bar([a.x, y, a.z], [b.x, y, b.z], 0.142, 0.174)
      bar([a.x, 2.909, a.z], [b.x, 2.909, b.z], 0.025, 0.181, accent)
      if (k === 'diagonal') {
        const start = g.positions.length
        panel(0, 1.5, 0, Math.SQRT2, 2.72, 0.117)
        for (let j = start; j < g.positions.length; j += 3) {
          const x = g.positions[j],
            z = g.positions[j + 2]
          g.positions[j] = a.x + 0.5 + (x - z) * Math.SQRT1_2
          g.positions[j + 2] = a.z + 0.5 + (x + z) * Math.SQRT1_2
        }
      } else window([a.x, 0.14, a.z], [b.x, 0.14, b.z], [b.x, 2.86, b.z], [a.x, 2.86, a.z])
    }
  } else if (k === 'glazing' || k === 'partition' || k === 'strip' || k === 'shutters') {
    jambs()
    const low = k === 'strip' ? 1.68 : k === 'shutters' ? 0.68 : 0.105,
      high = k === 'strip' ? 2.5 : 2.84
    if (low > 0.2) panel(0, low / 2, 0, 3.88, low, 0.16)
    if (high < 2.8) panel(0, (high + 2.84) / 2, 0, 3.88, 2.84 - high, 0.16)
    box(0, low - 0.05, 0, 3.89, 0.102, k === 'strip' ? 0.38 : 0.185)
    lite(0, low, 0, 3.89, high - low)
    if (k !== 'partition')
      for (const s of sides) box(s * 0.638, (low + high) / 2, 0, 0.049, high - low, 0.109, black)
    if (k === 'shutters') {
      box(0, 2.821, -0.174, 3.91, 0.229, 0.27, steel, 0.32)
      moving((t) => ({ y: 2.75 * t, sy: 1 - t }))
      if (!open) for (let i = 0; i < 17; i++) panel(0, 0.754 + i * 0.12, -0.163, 3.84, 0.098, 0.059)
    }
  } else if (k === 'hinge' || k === 'slider' || k === 'roller' || k === 'glassDoor') {
    jambs()
    const w = apertures[k],
      h = k === 'roller' ? 2.68 : 2.48
    for (const s of sides) {
      panel(s * (1.006 + w / 4), 1.42, 0, 1.888 - w / 2, 2.84, 0.149)
      box(s * (w / 2 + 0.045), h / 2, 0, 0.09, h, 0.228)
      box(s * (w / 2 + 0.055), 1.06, -0.13, 0.076, 0.32, 0.054, steel)
      box(s * (w / 2 + 0.054), 1.1, -0.164, 0.034, 0.121, 0.017, p.active ? 0x65ddaa : accent, 0.81)
    }
    panel(0, (h + 2.84) / 2, 0, w + 0.13, 2.84 - h, 0.17)
    box(0, h + 0.031, 0, w + 0.19, 0.066, 0.256)
    if (k === 'roller') {
      box(0, 2.851, -0.094, 3.73, 0.28, 0.33)
      moving((t) => ({ y: h * t, sy: 1 - t }))
      if (!open)
        for (let i = 0; i < 18; i++) {
          box(0, ((i + 0.5) * h) / 18, 0, w, 0.149, 0.079, edge.color, edge.code)
          box(0, ((i + 0.1) * h) / 18, -0.042, w, 0.014, 0.017, i === 0 ? accent : black)
        }
    } else if (k === 'slider') {
      for (const s of sides) {
        moving((t) => ({ x: s * 0.96 * t, z: 0.176 * Math.min(1, t * 6) }))
        const x = s * (w / 4 + (open ? 0.96 : 0)),
          z = open ? 0.176 : 0
        lite(x, 0.118, z, w / 2, h - 0.236)
        for (const j of sides) {
          box(x + j * (w / 4 - 0.031), h / 2, z, 0.062, h, 0.082)
          box(x, h / 2 + j * (h / 2 - 0.058), z, w / 2 - 0.1, 0.116, 0.088)
          box(x - s * 0.38, 1.13, z + j * 0.07, 0.034, 0.49, 0.052, zinc, 0.32)
        }
      }
    } else {
      // Rotate around the left jamb in local space.
      moving((t) => ({
        x: ((Math.cos((t * Math.PI) / 2) - 1) * w) / 2,
        z: (Math.sin((t * Math.PI) / 2) * w) / 2,
        angle: (-t * Math.PI) / 2,
      }))
      const start = g.positions.length,
        clear = glass.positions.length
      if (k === 'hinge') panel(0, h / 2, 0, w - 0.08, h - 0.08, 0.075, false, 'walnut')
      else lite(0, 0.045, 0, w - 0.08, h - 0.09)
      for (const s of sides) {
        box(s * (w / 2 - 0.022), h / 2, 0, 0.044, h, 0.098)
        box(0, h / 2 + s * (h / 2 - 0.024), 0, w - 0.08, 0.048, 0.097)
        box(0.457, 1.13, s * 0.072, 0.044, 0.42, 0.067, bronze, 0.32)
      }
      if (open)
        for (const mesh of new Set([g, glass])) {
          for (let j = mesh === g ? start : clear; j < mesh.positions.length; j += 3) {
            const x = mesh.positions[j]
            mesh.positions[j] = -w / 2 - mesh.positions[j + 2]
            mesh.positions[j + 2] = x + w / 2
          }
        }
    }
  } else if (k === 'hatch') {
    for (const s of sides) {
      panel(s * 1.36, -0.1, 0, 1.28, 0.2, 4, true, 'steel')
      panel(0, -0.1, s * 1.36, 1.44, 0.2, 1.28, true, 'steel')
      box(0.762 * s, -0.012, 0, 0.088, 0.04, 1.56, accent)
      box(0, -0.013, s * 0.762, 1.44, 0.04, 0.088, accent)
    }
    moving((t) => ({ x: 0.714 * t, sx: 1 - t }))
    if (!open) {
      panel(0, -0.098, 0, 1.427, 0.19, 1.427, true, 'grate')
      box(0, 0.009, -0.5, 0.42, 0.035, 0.12)
      box(0, 0.029, -0.5, 0.32, 0.024, 0.037, zinc)
    }
  } else if (k === 'ladder') {
    const h = Math.max(0.03, p.rise - 0.21)
    for (const s of sides) {
      box(s * 0.403, h / 2, 0, 0.07, h, 0.105, edge.color, edge.code)
      box(s * 0.403, h - 0.225, -0.063, 0.082, 0.42, 0.031, accent)
    }
    const n = Math.ceil(h / 0.286)
    for (let j = 1; j <= n; j++)
      g.tube([-0.38, ((j - 0.28) * h) / n, 0], [0.38, ((j - 0.28) * h) / n, 0], 0.026, zinc, 0.32)
  } else if (k === 'cable' || k === 'balustrade') {
    for (const x of [-1.943, 0, 1.943]) {
      box(x, 0.552, 0, 0.068, 1.104, 0.078)
      box(x, 0.067, 0, 0.132, 0.134, 0.135, edge.color, edge.code)
      box(x, 0.96, 0, 0.076, 0.06, 0.084, accent)
    }
    panel(0, 1.09, 0, 4, 0.082, 0.13, true, 'aluminium')
    if (k === 'cable') for (let j = 1; j <= 6; j++) box(0, j * 0.151, 0, 3.91, 0.013, 0.013, zinc, 0.32)
    else lite(0, 0.064, 0, 3.88, 0.99)
  } else if (k === 'beam' || k === 'truss' || k === 'brace') {
    if (k === 'brace') beam([-1.946, 0.05, 0], [1.946, 2.95, 0], 0.123, 0.116)
    else {
      const h = k === 'truss' ? 0.6 : 0.24
      for (const y of [0.032, h - 0.032]) box(0, y, 0, 3.96, 0.064, 0.157, edge.color, edge.code)
      if (k === 'beam') box(0, h / 2, 0, 3.96, 0.118, 0.057, edge.color, edge.code)
      else
        for (let j = 0; j < 8; j++)
          beam(
            [-1.96 + j * 0.49, j % 2 ? 0.55 : 0.05, 0],
            [-1.47 + j * 0.49, j % 2 ? 0.05 : 0.55, 0],
            0.066,
            0.088,
          )
    }
    for (const s of sides)
      box(
        s * 1.93,
        k === 'brace' ? 1.5 + s * 1.41 : k === 'beam' ? 0.12 : 0.3,
        0,
        0.105,
        k === 'truss' ? 0.6 : 0.18,
        0.164,
        accent,
      )
  } else if (k === 'glassRoof' || k === 'skylight') {
    const span = k === 'glassRoof' ? 1.94 : 1.11
    for (const s of sides) {
      if (k === 'skylight') {
        panel(s * 1.555, -0.1, 0, 0.89, 0.2, 4, true, 'ribbed')
        panel(0, -0.1, s * 1.555, 2.22, 0.2, 0.89, true, 'ribbed')
      }
      box(s * span, -0.093, 0, 0.109, 0.213, span * 2 + 0.1)
      box(0, -0.093, s * span, span * 2, 0.213, 0.109)
      box(0, 0.019, s * span, span * 2, 0.015, 0.038, accent)
    }
    window([-span, -0.036, -span], [span, -0.036, -span], [span, -0.036, span], [-span, -0.036, span])
    for (const v of [-0.5, 0, 0.5]) box(v * span, -0.088, 0, 0.058, 0.152, 2 * span)
    box(0, -0.084, 0, span * 2, 0.151, 0.068)
  } else if (pitched(k)) {
    const rise = pitchRise(k)
    for (const s of sides) {
      const start = g.positions.length
      panel(s, -0.1, 0, 2, 0.2, 4, true, 'ribbed')
      for (let j = 0; j < 4; j++) box(s * (j * 0.5 + 0.25), 0.016, 0, 0.041, 0.042, 3.985, black)
      for (const t of sides) {
        box(s, -0.09, t * 1.99, 2, 0.231, 0.056, black)
        box(s, -0.068, t * 2.023, 2, 0.032, 0.018, accent)
      }
      for (let i = start; i < g.positions.length; i += 3)
        g.positions[i + 1] += rise * (1 - Math.abs(g.positions[i]) * 0.5)
    }
  } else if (k === 'gable') {
    const rise = p.rise
    for (const s of sides) {
      window([0, 0, 0], [s * 2, 0, 0], [0, rise, 0], [0, rise, 0])
      beam([s * 2, 0, 0], [0, rise, 0], 0.094, 0.12)
      for (const x of [0.67, 1.34])
        box(s * x, (1 - x * 0.5) * rise * 0.5, 0, 0.041, (1 - x * 0.5) * rise, 0.079)
    }
    box(0, rise / 2, 0, 0.099, rise, 0.126)
    panel(0, 0.058, 0, 3.985, 0.116, 0.127)
  } else if (k === 'ridge') {
    box(0, 0.057, 0, 0.23, 0.108, 4, edge.color, edge.code)
    box(0, 0.121, 0, 0.132, 0.027, 4, black)
    for (const s of sides) box(0, 0.066, s * 1.968, 0.239, 0.122, 0.055, accent)
  } else if (k === 'eave') {
    panel(0, -0.079, 0, 4, 0.143, 0.76, true, 'steel')
    box(0, -0.112, -0.352, 4, 0.16, 0.097)
    box(0, -0.13, -0.406, 3.983, 0.03, 0.019, accent)
    for (const x of [-1.74, -0.57, 0.57, 1.74]) box(x, -0.167, 0, 0.064, 0.051, 0.704, steel)
  } else return false
  return true
}
