import type { Geometry, Point } from '../render/geometry'
import { plate } from '../build/plate'
import { tablets } from './tablets'

const ochre = 0xcf7143,
  pale = 0xf1d3a3,
  green = 0x377a73,
  dark = 0x24404a,
  timber = 0x825037,
  gold = 0xf3af51,
  ink = 0x2b2526
type Proxy = (a: number, b: number, c: number, w: number, height: number, d: number) => void

export function residence(g: Geometry, proxy: Proxy, terrain: (a: number, c: number) => number) {
  function panel(
    a: number,
    b: number,
    c: number,
    w: number,
    h: number,
    d: number,
    color: number,
    solid = false,
  ) {
    plate(g, a, b, c, w, h, d, color, color === pale || color === ochre ? 0.704 : 0.775)
    if (solid) proxy(a, b, c, w, h, d)
  }
  const rod = (p: Point, q: Point, r: number, color: number) => g.tube(p, q, r, color, 0.775, r, 12)
  // The two drains dip back into the soil and turn down into the porch.
  for (const a of [-3.7, -2.93]) {
    let start: Point = [a, terrain(a, -9.5) - 0.65, -9.5]
    for (const [c, offset] of [
      [-8, -0.07],
      [-6.8, 0.085],
      [-5.6, 0.02],
      [-4.55, -0.58],
    ]) {
      const b = terrain(a, c) + offset
      const end: Point = [a, b, c]
      rod(start, end, 0.25, pale)
      rod([a, b, c - 0.12], [a, b, c + 0.1], 0.31, timber)
      rod([a, b, c - 0.08], [a, b, c - 0.02], 0.32, gold)
      proxy(a, (b + start[1]) / 2, (c + start[2]) / 2, 0.52, 0.48, c - start[2])
      start = end
    }
    rod(start, [a, 0, -4.55], 0.25, pale)
    proxy(a, start[1] / 2, -4.55, 0.49, start[1], 0.49)
  }
  // One corner of the chimney still stands above the grass.
  const chimney = terrain(-4.62, -1.3) + 0.27
  panel(-4.62, chimney / 2, -1.3, 1.02, chimney, 0.92, ochre, true)
  panel(-4.62, chimney, -1.3, 1.2, 0.17, 1.09, pale)
  panel(-4.62, chimney + 0.09, -1.3, 0.73, 0.035, 0.68, ink)
  for (let j = 0; j < 5; j++) panel(-4.62, chimney - 0.28 * j - 0.1, -1.3, 1.04, 0.04, 0.94, timber)
  // Hearth faces the kitchen table.
  panel(-4.06, 0.62, -1.3, 0.19, 1.17, 1.49, timber, true)
  panel(-3.955, 0.55, -1.3, 0.04, 0.79, 1.01, ink)
  panel(-4.46, 1.24, -1.3, 1.36, 0.14, 1.65, pale, true)
  panel(-4.36, 0.1, -1.3, 1.66, 0.2, 1.72, 0x8b8574, true)
  for (let i = 0; i < 3; i++)
    rod([-3.88, 0.29 + i * 0.135, -1.67], [-3.86, 0.29 + i * 0.135, -0.95], 0.076, 0x4a372b)
  // Tile courses, ochre dado, lintels and the broken edge of the old roof.
  proxy(0, -0.2, 0.25, 11.25, 0.4, 9.7)
  for (let i = -5; i <= 5; i++)
    for (let j = -4; j <= 4; j++)
      panel(i, -0.14, j * 1.05 + 0.24, 0.995, 0.28, 1.042, (i + j) % 2 ? 0xc69366 : 0xe1b982)
  for (const s of [-1, 1]) {
    panel(5.5 * s, 1.55, 0.25, 0.32, 3.24, 9.7, pale, true)
    panel(5.31 * s, 0.48, 0.25, 0.09, 0.96, 9.6, green)
    panel(5.26 * s, 0.97, 0.25, 0.13, 0.09, 9.6, timber)
    // Open windows frame the buried soil as the facade is uncovered.
    panel(3.33 * s, 0.51, -4.39, 4.49, 1.12, 0.35, ochre, true)
    panel(3.33 * s, 1.08, -4.39, 4.56, 0.14, 0.57, pale, true)
    for (const u of [1.14, 1.75, 4.86, 5.38]) panel(u * s, 1.38, -4.39, 0.24, 2.84, 0.38, green, true)
    for (const u of [2.65, 3.73]) panel(u * s, 1.88, -4.39, 0.08, 1.56, 0.14, timber)
    panel(3.33 * s, 2.81, -4.39, 4.49, 0.45, 0.38, pale, true)
    panel(1.14 * s, 1.34, -4.65, 0.29, 2.73, 0.18, timber, true)
    panel(1.14 * s, 2.45, -4.65, 0.34, 0.13, 0.25, gold)
    panel(5.45 * s, 3.12, 0.21, 0.44, 0.32, 9.87, timber, true)
    for (let j = 0; j < 5; j++) {
      const length = [1.6, 1.05, 2.63, 1.48, 2.15][j]
      panel((5.41 - length / 2) * s, 3.05, -4.14 + 1.22 * j, length, 0.26, 0.23, timber, true)
    }
  }
  panel(0, 2.81, -4.6, 3.52, 0.45, 0.42, green, true)
  panel(0, 2.85, -4.83, 3.27, 0.063, 0.06, gold)
  panel(0, 1.57, 5, 11.25, 3.25, 0.32, pale, true)
  panel(0, 0.42, 4.8, 11.12, 0.84, 0.09, green)
  panel(0, 0.9, 4.78, 11.12, 0.13, 0.12, timber)
  for (let j = 0; j < 4; j++) {
    panel(-2.79, 3.16, 1.45 + j, 5.67, 0.29, 0.996, ochre, true)
    panel(-2.79, 2.97, 1.1 + j, 5.67, 0.18, 0.19, timber, true)
    panel(2.74, 2.97, 1.1 + j, 5.5, 0.16, 0.15, green, true)
  }
  panel(0, 1.48, 3.34, 0.21, 3, 3.34, green, true)
  panel(-4, 1.52, 1.14, 3, 3.08, 0.22, pale, true)
  panel(4.5, 1.52, 1.14, 2, 3.08, 0.22, pale, true)
  // A little runner leads into the hall.
  panel(0, 0.012, -1.6, 1.8, 0.021, 4.88, green)
  for (const s of [-1, 1]) panel(0.81 * s, 0.027, -1.6, 0.045, 0.012, 4.77, gold)
  for (let j = 0; j < 5; j++) {
    const c = -3.54 + 0.96 * j
    for (const s of [-1, 1])
      for (const t of [-1, 1]) rod([0, 0.03, c + 0.29 * s], [0.38 * t, 0.03, c], 0.021, pale)
  }
  // Cupboards and a built-in cooking surface.
  for (let j = 0; j < 4; j++) {
    const u = 2 + j * 0.82
    panel(u, 0.46, -3.51, 0.805, 0.91, 1.14, green, true)
    panel(u, 0.7, -2.91, 0.31, 0.055, 0.065, gold)
  }
  panel(3.21, 0.97, -3.51, 3.4, 0.14, 1.21, pale, true)
  for (const a of [2.4, 3.1]) rod([a, 1.04, -3.51], [a, 1.08, -3.51], 0.26, ink)
  rod([3.1, 1.08, -3.51], [3.1, 1.28, -3.51], 0.204, green)
  rod([3.1, 1.28, -3.51], [3.1, 1.31, -3.51], 0.218, gold)
  rod([3.1, 1.31, -3.51], [3.1, 1.36, -3.51], 0.057, dark)
  for (let j = 0; j < 2; j++) {
    const b = 1.57 + j * 0.57
    panel(5.08, b, -1.33, 0.5, 0.09, 2.66, timber)
    for (let i = 0; i < 5; i++) {
      if (i === 2 - j) continue
      const c = -2.33 + i * 0.49,
        height = 0.21 + 0.08 * ((i + j) % 3)
      rod([5.08, b + 0.045, c], [5.08, b + height, c], 0.143, [green, pale, ochre][(i + j) % 3])
      rod([5.08, b + height, c], [5.08, b + height + 0.04, c], 0.16, gold)
    }
  }
  // Two writing surfaces, with the readable objects and interaction points
  // sharing coordinates. Fine amber lines distinguish them from the tiles.
  for (const note of tablets) {
    const { a, c } = note
    panel(a, 0.86, c, 2.08, 0.14, 1.24, timber)
    proxy(a, 0.46, c, 2.08, 0.92, 1.24)
    for (const s of [-1, 1])
      for (const k of [-1, 1]) panel(a + 0.88 * s, 0.44, c + 0.5 * k, 0.12, 0.89, 0.12, dark)
    panel(a, 0.98, c, 0.64, 0.1, 0.46, gold)
    panel(a, 1.034, c, 0.59, 0.018, 0.4, dark)
    for (let i = 0; i < 5; i++)
      panel(a - 0.03, 1.048, c - 0.11 + i * 0.054, i === 4 ? 0.25 : 0.41, 0.01, 0.019, i === 4 ? gold : pale)
    rod([a - 0.67, 0.93, c], [a - 0.67, 1.14, c], 0.113, pale)
    rod([a - 0.67, 1.14, c], [a - 0.67, 1.145, c], 0.09, ink)
    rod([a - 0.57, 0.99, c], [a - 0.49, 0.99, c], 0.019, pale)
    rod([a - 0.49, 0.99, c], [a - 0.49, 1.1, c], 0.019, pale)
    rod([a - 0.49, 1.1, c], [a - 0.57, 1.1, c], 0.019, pale)
    for (let i = 0; i < 3; i++)
      panel(a - 0.19 + 0.07 * i, 1.008, c - 0.232, 0.045, 0.018, 0.011, i === 1 ? dark : green)
  }

  // Lina's bed, a little railway engine and a hand-painted panorama.
  panel(-4.02, 0.29, 3.06, 1.96, 0.58, 2.83, timber, true)
  panel(-4.02, 0.62, 3.06, 1.88, 0.17, 2.71, pale, true)
  panel(-4.02, 0.74, 2.72, 1.89, 0.11, 1.96, green)
  for (let j = 0; j < 3; j++) panel(-4.02, 0.803, 2 + j * 0.14, 1.9, 0.013, 0.05, gold)
  g.box([-4.02, 0.82, 4.03], [1.24, 0.22, 0.58], pale, 0.704)
  panel(-2.57, 1.93, 4.79, 3.46, 1.57, 0.09, timber)
  panel(-2.57, 1.93, 4.72, 3.23, 1.35, 0.09, 0x8bc3bd)
  rod([-1.62, 2.25, 4.65], [-1.62, 2.25, 4.63], 0.21, gold)
  for (let j = 0; j < 4; j++) {
    const x = -4.1 + j * 0.74
    const top: Point = [x + 0.43, j % 2 ? 1.86 : 2.29, 4.64]
    rod([x, 1.52, 4.64], top, 0.036, green)
    rod(top, [x + 0.86, 1.52, 4.64], 0.036, green)
  }
  for (let j = 0; j < 3; j++)
    rod([-4.03, 1.38 + j * 0.067, 4.64], [-1.12, 1.38 + j * 0.067, 4.64], 0.022, 0x276487)
  // Pots with the same bands as the greenhouse. Roots follow the split roof.
  panel(4.62, 0.49, 3.13, 1.17, 0.98, 2.8, green, true)
  for (const [a, b, c] of [
    [4.6, 0.98, 2.16],
    [4.65, 0.98, 3.08],
    [4.63, 0.98, 3.94],
    [3.57, 0.93, 3.85],
    [1.5, 0, 2.17],
  ]) {
    g.tube([a, b, c], [a, b + 0.41, c], 0.195, ochre, 0.704, 0.29, 16)
    rod([a, b + 0.34, c], [a, b + 0.43, c], 0.31, pale)
    rod([a, b + 0.43, c], [a, b + 0.44, c], 0.25, ink)
    rod([a, b + 0.18, c], [a, b + 0.23, c], 0.25, green)
  }
  // A botanical plate above Mira's desk.
  panel(2.81, 2.02, 4.79, 1.39, 1.58, 0.086, timber)
  panel(2.81, 2.02, 4.74, 1.24, 1.45, 0.04, dark)
  rod([2.81, 1.42, 4.69], [2.81, 2.23, 4.69], 0.016, pale)
  for (let j = 0; j < 8; j++) {
    const theta = (j * Math.PI) / 4
    const tip: Point = [2.81 + 0.345 * Math.sin(theta), 2.23 + 0.345 * Math.cos(theta), 4.69]
    g.tube([2.81, 2.23, 4.69], tip, 0.038, pale, 0.704, 0.078, 8)
  }
  rod([2.81, 2.23, 4.66], [2.81, 2.23, 4.59], 0.093, gold)
  for (const s of [-1, 1]) rod([2.81, 1.57, 4.69], [2.81 + s * 0.27, 1.78, 4.69], 0.054, 0x7ccf9a)
  panel(4.61, 2.96, 2.1, 1.04, 0.14, 2.28, timber, true)
  for (let j = 0; j < 6; j++) {
    const a = 4.63 + 0.38 * Math.sin(j * 4),
      c = 1.4 + 0.27 * j
    const kink: Point = [a - 0.35, 2.46, c + 0.19]
    g.tube([a, 2.96, c], kink, 0.069, timber, 0.704, 0.033, 7)
    g.tube(kink, [a - 0.24, 1.57 + j * 0.12, c + 0.35], 0.033, timber, 0.704, 0.005, 6)
    g.tube(kink, [a - 0.75, 2.01, c], 0.019, timber, 0.704, 0.003, 6)
  }
}
