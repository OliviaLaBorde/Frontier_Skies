import type { Geometry, Point } from '../../render/geometry'
import { colors, type Part } from '../parts'
import { plate } from '../plate'
import { swatch, tints } from '../materials'
import { stock, type ObjectId } from './inventory'

export const black = 0x111b20,
  charcoal = 0x263139,
  metal = 0x556672,
  silver = 0xb4c5ca,
  white = 0xe2e3dc,
  umber = 0x693f29,
  wood = 0xb97943,
  copper = 0xd69956,
  jade = 0x3d7672,
  ocean = 0x244650,
  moss = 0x596951,
  red = 0xba4835,
  ivory = 0xd9d1b9,
  linen = 0xaca99d,
  cyan = 0x63e0ed,
  amber = 0xffb344
export const sides = [-1, 1]
export type Paint = number | { color: number; code: number }
export type Studio = ReturnType<typeof studio>
// The kit uses the outpost vertex stream. Curved upholstery and spun
// housings share normals along their profiles. Thin inlays use flat faces.
export function studio(g: Geometry, p: Part, k: ObjectId) {
  const { w, h, d } = stock[k],
    a = colors[p.finish],
    tint = tints[p.tint ?? 0][1]
  const tintColor = (rgb: number) => {
    const c = (i: number) => Math.round((((rgb >> i) & 255) * ((tint >> i) & 255)) / 255)
    return (c(16) << 16) | (c(8) << 8) | c(0)
  }
  function finish(color: number, code = 0, inside = false) {
    return (inside ? p.inner : p.outer) ? swatch(p, inside) : { color: tintColor(color), code }
  }
  const timber = finish(wood, 8),
    frame = finish(metal, 0.32),
    shell = finish(white),
    fabric = finish(0xbab29f, 0.56),
    lining = finish(0xdcd8c6, 0.56, true)
  const resolve = (paint: Paint, code: number) => (typeof paint === 'number' ? { color: paint, code } : paint)
  function box(x: number, y: number, z: number, W: number, H: number, D: number, c: Paint = charcoal, f = 0) {
    const { color, code } = resolve(c, f)
    plate(g, x, y, z, W, H, D, color, code)
  }
  function soft(x: number, y: number, z: number, W: number, H: number, D: number, c: Paint, f = 0) {
    const { color, code } = resolve(c, f)
    g.box([x, y, z], [W, H, D], color, code)
  }
  function pad(x: number, y: number, z: number, W: number, H: number, D: number, c: Paint, lean = 0) {
    const { color, code } = resolve(c, 0.56)
    const first = g.positions.length
    g.loft(
      'y',
      [-1, -0.91, -0.65, 0, 0.65, 0.91, 1].map((v) => {
        const r = 1 - 0.115 * Math.abs(v) ** 5
        return [x, y + (v * H) / 2, z + v * lean, (W * r) / 2, (D * r) / 2]
      }),
      color,
      0.35,
      code,
      20,
    )
    return first
  }
  function rod(start: Point, end: Point, r: number, c: Paint = silver, endR = r, n = 10) {
    const { color, code } = resolve(c, 0.32)
    g.tube(start, end, r, color, code, endR, n)
  }
  function can(x: number, y: number, z: number, r: number, H: number, c: Paint, endR = r, n = 20) {
    rod([x, y - H / 2, z], [x, y + H / 2, z], r, c, endR, n)
  }
  function spin(x: number, y: number, z: number, rows: [number, number][], c: Paint, f = 0, n = 24) {
    const { color, code } = resolve(c, f)
    g.loft(
      'y',
      rows.map(([t, r]) => [x, y + t, z, r, r]),
      color,
      1,
      code,
      n,
    )
  }
  function panel(
    x: number,
    y: number,
    z: number,
    W: number,
    H: number,
    id: number,
    lit = true,
    flat = false,
  ) {
    const u = (id % 2) * 0.5 + 0.005,
      v = Math.floor(id / 2) * 0.25 + 0.004
    const pt = (i: number, j: number): Point => (flat ? [x + i * W, y, z + j * H] : [x + i * W, y + j * H, z])
    g.quad(
      pt(-0.5, 0.5),
      pt(0.5, 0.5),
      pt(0.5, -0.5),
      pt(-0.5, -0.5),
      lit ? 0x2c7d88 : id === 4 ? 0xd88152 : 0x64849b,
      lit ? 0.917 : 0.98,
      [1 + u, v, 0.49, 0.242],
    )
  }
  function feet(W: number, D: number, H: number, r = 0.03, c: Paint = black, spread = 0) {
    for (const i of sides)
      for (const j of sides)
        rod([i * (W + spread), 0.01, j * (D + spread)], [i * W, H, j * D], r, c, r * 1.16)
  }
  function vents(x: number, y: number, z: number, W: number, H: number, n = 7) {
    box(x, y, z, W, H, 0.01, black)
    for (let i = 0; i < n; i++)
      box(x, y + ((i + 0.5) / n - 0.5) * H, z - 0.008, W * 0.97, (H / n) * 0.42, 0.014, metal, 0.32)
  }
  function diode(x: number, y: number, z: number, len = 0.06, c = cyan) {
    box(x, y, z, len, 0.015, 0.012, c, 0.81)
  }
  function drawer(x: number, y: number, z: number, W: number, H: number, c: Paint) {
    box(x, y, z, W - 0.009, H - 0.011, 0.032, c)
    box(x, y + H * 0.21, z - 0.023, Math.min(0.25, W * 0.52), 0.024, 0.024, black)
    box(x, y + H * 0.21, z - 0.036, Math.min(0.2, W * 0.45), 0.013, 0.012, silver, 0.32)
  }
  function display(x: number, y: number, z: number, W: number, H: number, id = 0) {
    soft(x, y, z, W, H, 0.055, black)
    panel(x, y, z - 0.028, W - 0.04, H - 0.04, id)
    diode(x + W * 0.38, y - H / 2 + 0.01, z - 0.029, 0.025)
  }
  function screen(x: number, y: number, z: number, W: number, H: number, id = 0) {
    soft(x, y + 0.014, z, 0.49 * W, 0.028, 0.2, metal, 0.32)
    box(x, y + 0.14, z + 0.033, 0.07, 0.26, 0.059, black)
    display(x, y + 0.15 + H / 2, z - 0.026, W, H, id)
  }
  function dial(x: number, y: number, z: number, r = 0.046) {
    rod([x, y, z], [x, y, z - 0.024], r, black, r, 16)
    rod([x, y, z - 0.024], [x, y, z - 0.035], r * 0.77, silver, r * 0.7, 16)
    box(x, y + r * 0.32, z - 0.036, r * 0.13, r * 0.6, 0.006, black)
  }
  function wheel(x: number, y: number, z: number, r: number) {
    rod([x, y, z - r * 0.38], [x, y, z + r * 0.38], r, black, r, 18)
    rod([x, y, z - r * 0.4], [x, y, z + r * 0.4], r * 0.47, silver)
  }
  function legs(W: number, D: number, H: number, c: Paint = timber) {
    for (const i of sides) for (const j of sides) box(i * W, H * 0.5, j * D, 0.057, H, 0.057, c)
  }
  return {
    g,
    id: p.id,
    k,
    w,
    h,
    d,
    a,
    box,
    soft,
    pad,
    rod,
    can,
    spin,
    panel,
    feet,
    legs,
    vents,
    diode,
    drawer,
    display,
    screen,
    dial,
    wheel,
    timber,
    frame,
    shell,
    fabric,
    lining,
    finish,
  }
}
