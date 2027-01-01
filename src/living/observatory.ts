import { plate } from '../build/plate'
import { TAU, type Geometry, type Point } from '../render/geometry'
import { drawTablet } from './tabletModel'
import { tablets } from './tablets'

const blue = 0x214159,
  ink = 0x142b38,
  copper = 0xb45e34,
  gold = 0xf9b958,
  cream = 0xeedbb4,
  green = 0x3b8884,
  sky = 0x91dedd,
  brick = 0xb44130,
  oak = 0x925535,
  linen = 0xffefcf
type Proxy = (a: number, b: number, c: number, w: number, h: number, d: number) => void

export function observatory(g: Geometry, proxy: Proxy, terrain: (a: number, c: number) => number) {
  function box(
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    d: number,
    color: number,
    solid = false,
  ) {
    plate(g, x, y, z, w, h, d, color, color === oak ? 8 : 0.704)
    if (solid) proxy(x, y, z, w, h, d)
  }
  function rod(p: Point, q: Point, r: number, col: number, end = r, n = 12) {
    g.tube(p, q, r, col, 0.775, end, n)
  }
  // A split meridian arch. The outer scale rises just clear of the local
  // snow line, even where the ridge slopes across the observation floor.
  const crown = terrain(-2, -1) + 0.66
  const arch = (angle: number, z: number, r = 1): Point => [
    -2 + 3.42 * r * Math.cos(angle),
    1.48 + (crown - 1.48) * r * Math.sin(angle),
    z,
  ]
  for (const z of [-1.93, -0.25]) {
    for (let i = 0; i < 36; i++) {
      if (z < -1 && i > 9 && i < 14) continue
      const a = (i * Math.PI) / 36,
        b = ((i + 1) * Math.PI) / 36
      rod(arch(a, z), arch(b, z), 0.148, i % 6 ? green : copper)
      rod(arch(a, z, 0.88), arch(b, z, 0.88), 0.053, gold)
      rod(arch(a, z), arch(a, z, i % 3 ? 0.934 : 0.88), i % 3 ? 0.02 : 0.041, cream)
      if (z > -1 && !(i % 6)) rod(arch(a, z), arch(a, -1.93), 0.066, copper)
    }
  }
  for (const x of [-5.42, 1.42]) {
    box(x, 0.79, -1.09, 0.58, 1.58, 2.46, blue, true)
    box(x, 1.47, -1.09, 0.66, 0.13, 2.52, gold)
  }
  // Stone apron, brass azimuth circles and a long north pointer.
  box(0, -0.15, 0, 12, 0.29, 10.9, blue, true)
  for (let i = 0; i < 48; i++) {
    const a = (TAU * i) / 48,
      b = (TAU * (i + 1)) / 48
    const ring = (r: number, t = a): Point => [-2 + r * Math.cos(t), 0.012, -1 + r * Math.sin(t)]
    for (const r of [1.27, 2.93]) rod(ring(r), ring(r, b), 0.03, gold)
    rod(ring(2.94), ring(i % 4 ? 2.8 : 2.55), 0.025, cream)
    if (!(i % 6))
      g.quad(
        ring(1.14),
        ring(1.47, a - 0.116),
        ring(i % 12 ? 2.09 : 2.5),
        ring(1.47, a + 0.116),
        i % 12 ? green : copper,
        0.704,
      )
  }
  // Rotating pier with a counterweight and a brass-banded refractor.
  const pier = (y: number): Point => [-2, y, -1]
  rod(pier(0), pier(0.24), 0.81, ink, 0.71, 24)
  rod(pier(0.24), pier(1.64), 0.51, cream, 0.34, 24)
  for (const h of [0.32, 1.21, 1.53]) rod(pier(h), pier(h + 0.09), h < 1 ? 0.53 : 0.42, copper)
  proxy(-2, 0.9, -1, 1.17, 1.8, 1.17)
  for (const side of [-1, 1]) {
    const x = -2 + side * 0.45
    box(x, 1.89, -1, 0.14, 0.76, 0.32, green)
    rod([x, 2.2, -1], [x + 0.18 * side, 2.2, -1], 0.24, gold)
    rod([x + 0.18 * side, 2.2, -1], [x + 0.23 * side, 2.2, -1], 0.138, ink)
  }
  const axis = (t: number): Point => [-2 + t * 0.67, 2.2 + t * 0.68, -1 + t * 0.31]
  rod(axis(-1.25), axis(1.85), 0.24, cream, 0.37, 24)
  for (const t of [-1.26, -0.87, 0.46, 1.49, 1.84])
    rod(axis(t), axis(t + 0.12), 0.32 + t * 0.046, t === 0.46 ? green : copper)
  rod(axis(1.96), axis(2), 0.354, ink)
  rod(axis(2), axis(2.02), 0.292, green)
  rod(axis(-1.26), axis(-1.56), 0.108, blue)
  rod(axis(-1.56), axis(-1.66), 0.145, gold)
  box(-2, 1.47, -1.48, 0.42, 0.33, 0.22, blue)
  box(-2, 1.49, -1.6, 0.28, 0.14, 0.035, gold)
  rod([-2, 1.49, -1.615], [-2, 1.49, -1.63], 0.055, ink)
  // The same socket and brass retaining pin appear in the inspection view.
  // Back wall, tracking bay, and a lower sleeping wing on the east side.
  box(0, 1.57, 5.36, 12, 3.14, 0.18, cream, true)
  box(-2.24, 3.19, 3.4, 7.52, 0.24, 4.16, green, true)
  box(3.75, 3.19, 1.19, 4.5, 0.24, 8.58, green, true)
  box(-5.9, 1.55, 3.38, 0.18, 3.1, 4.16, cream, true)
  box(5.9, 1.55, 1.18, 0.18, 3.1, 8.52, cream, true)
  for (const [x, z, w, d] of [
    [1.55, -0.73, 0.18, 4.72],
    [1.55, 4.58, 0.18, 1.52],
    [2.19, -3, 1.3, 0.18],
    [5.35, -3, 1.2, 0.18],
  ]) {
    box(x, 1.53, z, w, 3.06, d, cream, true)
    box(x, 0.42, z, w + 0.04, 0.79, d + 0.04, blue)
  }
  for (const [x, z, w, d] of [
    [3.74, -3, 4.55, 0.31],
    [-2.2, 1.47, 7.67, 0.31],
    [1.55, 2.71, 0.26, 2.34],
  ]) {
    box(x, 2.83, z, w, 0.49, d, blue, true)
    box(x, 2.68, z, w + 0.02, 0.065, d + 0.02, gold)
  }
  for (const x of [-5.73, -3.45, 0.97, 2.83, 4.72]) {
    const z = x > 2 ? -3 : 1.51
    box(x, 1.37, z, 0.18, 2.74, 0.24, green, true)
    for (const y of [0.22, 2.54]) box(x, y, z, 0.23, 0.21, 0.29, copper)
  }
  for (let i = 0; i < 3; i++) box(3.79 + (i - 1) * 0.19, 2.91, -3.17, 0.084, 0.26, 0.04, gold)
  for (const x of [-4.52, -1.55, 4.69]) {
    const w = x === -1.55 ? 3.23 : 2.08
    box(x, 0.44, 4.45, w - 0.14, 0.88, 1.15, green, true)
    box(x, 0.85, 4.43, w, 0.1, 1.26, oak)
    box(x, 0.75, 3.86, w, 0.043, 0.063, gold)
    for (const y of [0.23, 0.55]) box(x, y, 3.86, 0.46, 0.052, 0.09, copper)
  }
  // A bank of receivers, patch leads and the tracking display.
  box(-4.55, 1.9, 5.06, 2.16, 1.94, 0.32, blue)
  for (let j = 0; j < 4; j++) {
    const y = 1.2 + j * 0.422
    box(-4.55, y, 4.88, 1.92, 0.36, 0.06, j % 2 ? green : ink)
    for (let i = 0; i < 7; i++) {
      const x = -5.31 + i * 0.25
      rod([x, y, 4.85], [x, y, 4.75], i < 3 ? 0.09 : 0.035, i < 3 ? cream : (i + j) % 3 ? gold : brick)
    }
  }
  box(-1.55, 1.69, 4.78, 2.65, 1.54, 0.39, blue, true)
  box(-1.55, 1.69, 4.565, 2.47, 1.33, 0.05, ink)
  for (const r of [0.24, 0.46, 0.59]) {
    const circle = (i: number): Point => [
      -1.55 + r * Math.cos((i * TAU) / 36),
      1.69 + r * Math.sin((i * TAU) / 36),
      4.52,
    ]
    for (let i = 0; i < 36; i++) rod(circle(i), circle(i + 1), 0.009, green)
  }
  rod([-1.55, 1.69, 4.51], [-1.08, 1.97, 4.51], 0.016, sky)
  for (const x of [-2.5, -1.14, -0.64]) rod([x, 1.95, 4.51], [x, 1.95, 4.47], 0.055, gold)
  for (let i = 0; i < 12; i++)
    box(-2.68 + 0.2 * i, 0.94, 4.11, 0.14, 0.082, 0.21, i === 9 ? brick : i % 4 ? cream : gold)
  // A short bunk, quilt, a paper constellation and a travelling case.
  box(5.07, 0.29, 1.43, 1.35, 0.54, 2.57, oak, true)
  box(5.07, 0.64, 1.43, 1.38, 0.24, 2.5, linen)
  box(5.07, 0.81, 2.29, 1, 0.16, 0.48, cream)
  for (let i = 0; i < 6; i++)
    box(5.04, 0.738, 0.27 + i * 0.24, 1.45, 0.14, 0.245, i === 4 ? gold : i % 2 ? brick : copper)
  // A child's blanket with a narrow stitched border.
  for (const z of [0.23, 0.29, 1.47, 1.52]) box(5.04, 0.812, z, 1.44, 0.012, 0.019, linen)
  for (let i = 0; i < 8; i++) box(4.48 + 0.16 * i, 0.814, 1.24, 0.052, 0.013, 0.07, cream)
  box(3.13, 1.96, 5.25, 1.63, 1.43, 0.06, blue)
  for (let i = 0; i < 21; i++) {
    const x = 3.13 + 0.69 * Math.sin(i * 7.31),
      y = 1.96 + 0.56 * Math.sin(i * 4.72 + 0.3)
    rod([x, y, 5.21], [x, y, 5.18], i % 4 ? 0.018 : 0.046, i % 4 ? cream : gold)
  }
  box(4.74, 0.39, -1.48, 1.52, 0.78, 0.83, oak, true)
  box(4.74, 0.8, -1.48, 1.43, 0.07, 0.76, blue)
  box(4.74, 0.854, -1.48, 1.14, 0.05, 0.39, brick)
  box(4.74, 1.1, -1.15, 1.42, 0.57, 0.09, oak)
  box(4.74, 1.1, -1.207, 1.28, 0.44, 0.042, green)
  for (const x of [4.24, 5.24]) box(x, 0.69, -1.91, 0.11, 0.19, 0.053, gold)
  for (const note of tablets) if (note.site === 'observatory') drawTablet(g, note)
}

export function woodenFlute(g: Geometry) {
  const at = (x: number, y = 0, z = 0): Point => [x, y, z]
  g.tube(at(-0.41), at(0.41), 0.049, 0xe8a65f, 8, 0.062, 16)
  for (const x of [-0.35, -0.21, 0.26, 0.37]) g.tube(at(x), at(x + 0.024), 0.067, copper, 0.775, 0.067, 16)
  for (let i = 0; i < 6; i++) {
    const x = -0.167 + 0.068 * i
    g.tube(at(x, 0.045), at(x, 0.059), 0.014, ink, 0.704, 0.014, 8)
  }
  // Incised on the side facing the door. The last window stops at the sill.
  function scratch(a: number, b: number, c: number, d: number) {
    const p = (x: number, y: number): Point => [x, y, -Math.sqrt(0.051 ** 2 - y * y)]
    g.tube(p(a, b), p(c, d), 0.0019, 0x562918, 0.704, 0.0019, 5)
  }
  scratch(-0.329, 0.012, -0.299, 0.033)
  scratch(-0.299, 0.033, -0.237, 0.012)
  for (let i = 0; i < 3; i++) {
    const x = -0.318 + i * 0.027
    scratch(x, -0.015, x, 0.003)
    scratch(x, 0.003, x + 0.013, 0.003)
    if (i === 2) break
    scratch(x + 0.013, 0.003, x + 0.013, -0.015)
    scratch(x + 0.013, -0.015, x, -0.015)
  }
  g.tube(at(0.411), at(0.412), 0.04, ink, 0.704, 0.04, 12)
}
