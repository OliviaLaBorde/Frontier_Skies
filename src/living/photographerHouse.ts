import type { Geometry, Point } from '../render/geometry'
import { plate } from '../build/plate'
import { tablets } from './tablets'
import { drawTablet } from './tabletModel'

type Proxy = (a: number, b: number, c: number, w: number, h: number, d: number) => void
const chalk = 0xf4dbad,
  linen = 0xffefcf,
  cedar = 0x87492e,
  saffron = 0xf2ac3e,
  red = 0xba4937,
  ink = 0x222734,
  plum = 0x714354,
  blue = 0x295568,
  tile = 0x50a69b,
  copper = 0xcb7036

export function photographerHouse(g: Geometry, proxy: Proxy, terrain: (a: number, c: number) => number) {
  function box(x: number, y: number, z: number, w: number, h: number, d: number, col: number, solid = false) {
    plate(g, x, y, z, w, h, d, col, col === cedar ? 8 : 0.704)
    if (solid) proxy(x, y, z, w, h, d)
  }
  function rod(a: Point, b: Point, r: number, col: number, end = r) {
    g.tube(a, b, r, col, 0.775, end, 12)
  }
  // A cut-metal swallow on the weather vane, echoed in the folded paper mobile.
  function swallow(x: number, y: number, z: number, s: number, col: number, fold: number) {
    const at = (a: number, b: number, d = 0): Point => [x + a * s, y + b * s, z + d * s]
    const tip = at(0.74, 0.07),
      breast = at(0.18, -0.135),
      shoulder = at(0.24, 0.14),
      tail = at(-0.41, 0)
    g.quad(tip, shoulder, tail, breast, col, 0.775)
    for (const side of [-1, 1]) {
      g.quad(tail, at(-0.83, 0.29 * side), at(-0.24, 0.075 * side), breast, col, 0.775)
      g.quad(
        shoulder,
        at(-0.42, 0.74 * side, fold),
        at(-0.29, 0.36 * side, fold * 0.6),
        tail,
        side === 1 ? col : col === copper ? saffron : chalk,
        0.775,
      )
    }
  }
  const vane = terrain(-2.04, -4) + 0.57
  rod([-2.04, 3.2, -4], [-2.04, vane, -4], 0.063, ink)
  for (const h of [3.49, vane - 0.33]) rod([-2.04, h, -4], [-2.04, h + 0.13, -4], 0.112, saffron, 0.075)
  rod([-2.95, vane - 0.2, -4], [-1.18, vane - 0.2, -4], 0.032, copper)
  for (const j of [-1, 1]) rod([-1.42, vane - 0.2 + j * 0.12, -4], [-1.16, vane - 0.2, -4], 0.031, saffron)
  swallow(-2.04, vane + 0.12, -4, 0.73, copper, 0.28)
  proxy(-2.04, (3.2 + vane) / 2, -4, 0.15, vane - 3.2, 0.15)
  // Interlocking tiles lead sideways to the second door even when its roof is buried.
  box(0, -0.09, -4.79, 10, 0.17, 1.5, blue)
  for (let j = 0; j < 3; j++)
    for (let i = -10; i < 10; i++)
      box(
        0.25 + i * 0.5,
        0.002,
        -5.29 + j * 0.5,
        0.478,
        0.014,
        0.475,
        j === 1 ? (i % 2 ? saffron : chalk) : tile,
      )
  for (let i = 0; i < 4; i++)
    for (let j = 0; j < 4; j++)
      box(
        2.65 + i * 0.5,
        0.002,
        -3.77 + j * 0.5,
        0.48,
        0.02,
        0.48,
        i === 0 || i === 3 ? tile : (i + j) % 2 ? chalk : saffron,
      )
  for (const side of [-1, 1]) {
    const x = 3.4 * side,
      living = side < 0,
      front = living ? -4 : -2,
      depth = 5 - front,
      z = 5 - depth / 2
    const wall = living ? chalk : blue,
      trim = living ? red : tile
    box(x, -0.11, z, 5.4, 0.22, depth, cedar, true)
    for (let i = -4; i <= 4; i++)
      box(x + i * 0.59, 0.004, z, 0.578, 0.009, depth, living ? 0xbe8054 : 0x52626b)
    box(x, 1.54, 5, 5.4, 3.1, 0.2, wall, true)
    for (const s of [-1, 1]) {
      box(x + s * 2.62, 1.54, z, 0.18, 3.1, depth, wall, true)
      box(x + s * 1.83, 1.54, front, 1.74, 3.1, 0.21, wall, true)
      box(x + s * 1.01, 1.28, front, 0.16, 2.56, 0.35, trim, true)
      box(x + s * 2.55, 1.55, front, 0.26, 3.1, 0.31, trim)
      box(x + s * 2.5, 0.18, z, 0.1, 0.35, depth, trim)
      // Tall shuttered windows with brass muntins.
      box(x + s * 1.81, 1.69, front - 0.13, 1.18, 1.48, 0.06, ink)
      for (const v of [-1, 0, 1])
        box(x + s * 1.81 + v * 0.53, 1.69, front - 0.18, 0.047, 1.53, 0.055, saffron)
      for (const v of [-1, 0, 1])
        box(x + s * 1.81, 1.69 + v * 0.72, front - 0.18, 1.17, 0.055, 0.055, saffron)
      box(x + s * 1.81, 0.92, front - 0.22, 1.36, 0.1, 0.42, trim)
    }
    box(x, 2.81, front, 2, 0.55, 0.24, trim, true)
    box(x, 2.58, front - 0.06, 2.49, 0.18, 0.39, cedar)
    box(x, 3.19, z, 5.73, 0.27, depth + 0.6, trim, true)
    for (let i = -5; i <= 5; i++) {
      box(x + i * 0.51, 3.34, z, 0.483, 0.085, depth + 0.52, living ? 0xb6442b : blue)
      box(x + i * 0.51, 3.015, front - 0.24, 0.11, 0.18, 0.58, cedar)
    }
    box(x, 3.18, front - 0.315, 5.77, 0.108, 0.06, saffron)
    // Raised roof lantern above each room.
    box(x, 3.44, z, 2.82, 0.15, 2.04, ink)
    for (let i = -2; i <= 2; i++) box(x + i * 0.53, 3.53, z, 0.465, 0.07, 1.88, living ? tile : plum)
  }
  function desk(x: number, z: number, w: number) {
    box(x, 0.81, z, w, 0.14, 1.15, cedar, true)
    box(x, 0.68, z, w - 0.05, 0.16, 1.08, blue)
    for (const s of [-1, 1]) {
      box(x + s * (w / 2 - 0.12), 0.36, z, 0.16, 0.72, 1.03, cedar, true)
      box(x + s * w * 0.23, 0.68, z - 0.56, 0.22, 0.04, 0.046, saffron)
    }
  }
  // Breakfast, scissors and the pile of trimmings saved for Lina.
  desk(-4.64, 1.46, 2.04)
  rod([-5.26, 0.88, 1.65], [-5.26, 1.08, 1.65], 0.12, blue, 0.14)
  rod([-5.26, 1.08, 1.65], [-5.26, 1.087, 1.65], 0.115, cedar)
  rod([-5.15, 0.96, 1.65], [-5.04, 1.026, 1.65], 0.028, blue)
  rod([-5.04, 1.026, 1.65], [-5.18, 1.06, 1.65], 0.028, blue)
  for (let i = 0; i < 6; i++) box(-3.98 + 0.03 * (i % 3), 0.894 + i * 0.012, 1.61, 0.24, 0.012, 0.47, linen)
  for (const s of [-1, 1]) {
    rod([-4.07 + s * 0.055, 0.9, 1.05], [-4.07 - s * 0.05, 0.9, 1.33], 0.021, ink, 0.009)
    rod([-4.07 + s * 0.055, 0.89, 1.05], [-4.07 + s * 0.055, 0.91, 1.05], 0.046, red)
  }
  // Sleeping alcove, quilt and a mobile of folded swallows.
  box(-2.46, 0.27, 3.59, 2.32, 0.54, 1.72, cedar, true)
  box(-2.46, 0.59, 3.59, 2.28, 0.19, 1.68, linen, true)
  box(-1.71, 0.73, 3.6, 0.53, 0.15, 1.14, chalk)
  box(-2.85, 0.696, 3.59, 1.44, 0.075, 1.76, red)
  for (let i = 0; i < 7; i++)
    for (let j = 0; j < 4; j++)
      box(-3.44 + j * 0.38, 0.739, 2.87 + i * 0.236, 0.33, 0.015, 0.207, (i + j) % 2 ? plum : saffron)
  box(-3.33, 0.015, -0.89, 1.96, 0.018, 3.58, plum)
  for (const s of [-1, 1]) box(-3.33 + s * 0.85, 0.029, -0.89, 0.043, 0.014, 3.46, saffron)
  rod([-3.63, 2.68, 3.3], [-1.43, 2.68, 3.3], 0.027, cedar)
  for (let i = 0; i < 5; i++) {
    const x = -3.49 + i * 0.47,
      y = 1.76 + ((i * 3) % 5) * 0.145
    rod([x, 3.11, 3.3], [x, y, 3.3], 0.008, ink)
    swallow(x, y, 3.3, 0.27, [red, tile, linen, saffron, blue][i], 0.54)
  }
  // A shelf above the headboard. The albums have the same cloth spines as the film boxes.
  box(-4.39, 1.68, 4.66, 2.46, 0.09, 0.43, cedar)
  for (let i = 0; i < 7; i++) {
    const h = 0.39 + ((i * 3) % 5) * 0.041
    box(-5.39 + i * 0.125, 1.72 + h / 2, 4.66, 0.115, h, 0.309, [blue, plum, red][i % 3])
    box(-5.39 + i * 0.125, 1.84, 4.5, 0.113, 0.027, 0.014, saffron)
  }
  rod([-3.78, 1.72, 4.65], [-3.78, 1.93, 4.65], 0.113, tile, 0.164)
  rod([-3.78, 1.93, 4.65], [-3.78, 2.07, 4.65], 0.164, tile, 0.067)
  rod([-3.78, 2.07, 4.65], [-3.78, 2.1, 4.65], 0.078, saffron)
  for (let i = 0; i < 3; i++) {
    box(-5.76, 1.36 + i * 0.52, 1.42, 0.34, 0.46, 0.6, cedar)
    box(-5.58, 1.36 + i * 0.52, 1.42, 0.046, 0.394, 0.546, i === 1 ? tile : plum)
    box(-5.55, 1.36 + i * 0.52, 1.42, 0.035, 0.07, 0.19, saffron)
  }
  // The darkroom. Prints clipped to a sagging line over the camera and contact sheet.
  desk(3.4, 4.09, 4.56)
  function print(x: number, y: number, z: number, i: number) {
    box(x, y, z, 0.507, 0.61, 0.016, linen)
    box(x, y + 0.034, z - 0.013, 0.451, 0.463, 0.012, i % 2 ? 0x719b96 : 0xc38c60)
    const sun = x + 0.14 * Math.sin(2 * i)
    rod([sun, y + 0.15, z - 0.021], [sun, y + 0.15, z - 0.026], 0.052, chalk)
    // Overlapping ridge lines and water. Each negative takes in a different skyline.
    for (let layer = 0; layer < 2; layer++) {
      const base = y - 0.12 - layer * 0.06
      const edge = (j: number) => base + 0.096 + 0.052 * Math.sin(2 * j + i + layer) + 0.037 * Math.cos(i - j)
      const at = (j: number, h: number): Point => [x - 0.219 + 0.073 * j, h, z - 0.031 - layer * 0.006]
      for (let j = 0; j < 6; j++)
        g.quad(
          at(j, base),
          at(j, edge(j)),
          at(j + 1, edge(j + 1)),
          at(j + 1, base),
          layer === 0 ? blue : ink,
          0.704,
        )
    }
    box(x, y - 0.146, z - 0.041, 0.44, 0.091, 0.005, i % 2 ? tile : 0xc47e50)
    box(sun, y - 0.14, z - 0.047, 0.08, 0.012, 0.004, chalk)
    box(x, y + 0.306, z - 0.01, 0.05, 0.144, 0.059, saffron)
  }
  const line = (i: number): Point => [1.03 + i * 0.68, 2.59 - 0.27 * Math.sin((Math.PI * i) / 7), 4.36]
  for (let i = 1; i <= 7; i++) {
    rod(line(i - 1), line(i), 0.014, ink)
    const [x, y, z] = line(i)
    if (i < 7) print(x, y - 0.309, z, i)
  }
  // Enlarger, red safelight and three shallow developing trays.
  box(5.36, 0.45, 1.26, 0.98, 0.9, 3.17, cedar, true)
  for (let i = 0; i < 3; i++) {
    const z = 0.38 + 0.82 * i
    box(5.29, 0.94, z, 0.76, 0.1, 0.69, linen)
    box(5.29, 0.996, z, 0.68, 0.02, 0.6, ink)
    if (i === 1) box(5.25, 1.01, z, 0.38, 0.013, 0.48, chalk)
  }
  // The scratched cap stays on the table when the player takes the camera.
  rod([3.78, 0.881, 3.92], [3.78, 0.921, 3.92], 0.126, copper)
  rod([3.78, 0.921, 3.92], [3.78, 0.925, 3.92], 0.107, saffron)
  for (const [x, z, s] of [
    [3.74, 3.96, 0.035],
    [3.82, 3.94, 0.032],
    [3.77, 3.87, -0.025],
  ])
    for (const side of [-1, 1]) rod([x + s, 0.926, z], [x - s, 0.926, z + s * side], 0.004, ink)
  rod([1.47, 0.88, 4.29], [1.47, 2.06, 4.29], 0.042, ink)
  box(1.47, 2, 4.1, 0.38, 0.33, 0.49, ink)
  rod([1.47, 1.84, 3.99], [1.47, 1.66, 3.99], 0.136, copper, 0.09)
  rod([4.82, 3.08, 0.12], [4.82, 2.58, 0.12], 0.04, ink)
  rod([4.82, 2.6, 0.12], [4.82, 2.45, 0.12], 0.11, ink, 0.29)
  rod([4.82, 2.46, 0.12], [4.82, 2.29, 0.12], 0.135, red, 0.092)
  for (const note of tablets) if (note.site === 'studio') drawTablet(g, note)
}
