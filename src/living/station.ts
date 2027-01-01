import type { Geometry, Point } from '../render/geometry'
import { plate } from '../build/plate'
import { tablets } from './tablets'
import { drawTablet } from './tabletModel'

type Proxy = (a: number, b: number, c: number, w: number, h: number, d: number) => void
const iron = 0x24353b,
  teal = 0x216967,
  light = 0x579687,
  brass = 0xe7a74d,
  ivory = 0xf3dfb6,
  rust = 0x965436,
  brick = 0xb7422c,
  timber = 0x8c4d2c,
  stone = 0x978e7d,
  glass = 0x15343e

// The rail bed is local y=0. Facing uphill the platform is on the right.
// Only the broken ends of the rails and top of the enamel sign reach the turf.
export function station(g: Geometry, proxy: Proxy, terrain: (a: number, c: number) => number) {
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
    plate(g, x, y, z, w, h, d, color, color === timber ? 8 : 0.775)
    if (solid) proxy(x, y, z, w, h, d)
  }
  function tube(a: Point, b: Point, r: number, color = iron, n = 8) {
    g.tube(a, b, r, color, 0.775, r, n)
  }

  // Torn-up rail pair. Broken line at the far end and a shorter freight siding.
  const crest = terrain(0, -16.6) - 0.025
  for (const z of [-17.2, -16.38]) {
    box(0, crest, z, 2.97, 0.16, 0.32, timber)
    for (const s of [-1, 1]) {
      box(1.13 * s, crest + 0.1, z, 0.4, 0.052, 0.26, rust)
      for (const offset of [-0.145, 0.145])
        box(1.13 * s + offset, crest + 0.151, z, 0.068, 0.062, 0.068, iron)
    }
  }
  for (const x of [0, -5.65]) {
    const start = x === 0 ? -10.5 : -7
    for (let c = start; c < 9; c += 0.84) {
      box(x, 0.015, c, 2.88, 0.16, 0.29, timber)
      for (const s of [-1, 1]) box(x + s * 1.05, 0.11, c, 0.34, 0.056, 0.23, rust)
    }
    for (const s of [-1, 1]) {
      const a = x + s * 1.05
      const end = 9.14 - x * 0.12 + 0.31 * s
      for (const [y, w, h, col] of [
        [0.135, 0.19, 0.055, rust],
        [0.2, 0.07, 0.1, iron],
        [0.27, 0.138, 0.055, stone],
      ]) {
        box(a, y, (start + end) / 2, w, h, end - start, col)
        if (x !== 0) continue
        // The near section buckled upwards, taking its last two sleepers with it.
        g.loft(
          'z',
          [
            [a + s * 0.08, crest + y - 0.04, -17.76 + s * 0.16, w / 2, h / 2],
            [a + s * 0.08, crest + y, -16.12, w / 2, h / 2],
            [a + s * 0.06, crest + y - 0.28, -15.61, w / 2, h / 2],
            [a, crest * 0.23 + y, -12.1, w / 2, h / 2],
            [a, y, start, w / 2, h / 2],
          ],
          col,
          0.12,
          0.775,
          8,
        )
      }
      tube([a, 0.22, end], [a + 0.26 * s, -0.23, end + 0.52], 0.094, rust, 6)
    }
  }
  // Low continuous step up from the track, broad steps at the end of the platform.
  box(5, 0.075, 0, 6.76, 0.76, 19.4, stone, true)
  box(5, 0, -10.1, 6.76, 0.31, 0.8, stone, true)
  box(1.31, 0, 0, 0.62, 0.32, 19.4, stone, true)
  for (let i = 0; i < 19; i++) {
    const z = i - 9
    box(5, 0.47, z, 6.72, 0.03, 0.98, i % 3 ? 0xb2a58e : 0xc2b8a1)
    box(1.8, 0.49, z, 0.32, 0.027, 0.97, ivory)
    box(2.13, 0.49, z, 0.2, 0.028, 0.98, brass)
    box(1.608, 0.32, z, 0.04, 0.18, 0.87, iron)
  }
  for (const x of [3, 5.28, 7.58]) box(x, 0.17, -10.32, 2.18, 0.04, 0.07, brass)

  // Hand-painted angular lettering on the approach board.
  const letters = [
    [
      [0, 0, 2, 6],
      [2, 6, 4, 0],
    ],
    [
      [0, 0, 0, 6],
      [0, 0, 4, 0],
      [0, 3, 3, 3],
      [0, 6, 4, 6],
    ],
    [
      [0, 0, 2, 3],
      [4, 0, 2, 3],
      [2, 3, 2, 6],
    ],
    [
      [0, 0, 0, 6],
      [0, 0, 3, 0],
      [3, 0, 4, 1],
      [4, 1, 4, 2],
      [4, 2, 3, 3],
      [0, 3, 3, 3],
      [2, 3, 4, 6],
    ],
    [
      [0, 6, 2, 0],
      [2, 0, 4, 6],
      [1, 4, 3, 4],
    ],
  ]
  const top = terrain(5, -8.65) + 0.32
  for (const x of [2.65, 7.35]) {
    box(x, top / 2, -8.65, 0.19, top, 0.23, iron, true)
    box(x, 0.84, -8.65, 0.37, 0.74, 0.39, teal)
    box(x, 1.21, -8.65, 0.39, 0.09, 0.41, brass)
  }
  box(5, top - 0.62, -8.65, 5.45, 1.24, 0.2, iron, true)
  box(5, top - 0.62, -8.77, 5.28, 1.08, 0.06, teal)
  for (const k of [0.14, 1.1]) box(5, top - k, -8.81, 5.22, 0.052, 0.042, brass)
  letters.forEach((strokes, i) => {
    const at = (u: number, v: number): Point => [3.06 + i * 0.85 + u * 0.12, top - 0.26 - v * 0.12, -8.83]
    for (const [u, v, w, h] of strokes) tube(at(u, v), at(w, h), 0.046, ivory)
  })
  for (const s of [-1, 1])
    for (const k of [-1, 0, 1]) box(5 + 2.25 * s, top - 0.62 + 0.14 * k, -8.84, 0.42, 0.042, 0.03, brass)

  // Ticket terminals and the departures reader on the lower of the two counters.
  for (const x of [6.16, 7.48]) {
    box(x, 1, -5.94, 1.04, 1.04, 0.92, teal, true)
    box(x, 1.5, -6.03, 1.12, 0.09, 1.13, ivory)
    box(x, 1.9, -5.56, 1.01, 0.92, 0.18, iron, true)
    box(x, 2, -5.66, 0.82, 0.44, 0.04, glass)
    for (let i = 0; i < 4; i++)
      box(x - 0.08, 2.15 - i * 0.09, -5.69, 0.52 - i * 0.06, 0.024, 0.028, i === 0 ? brass : light)
    box(x, 1.13, -6.419, 0.65, 0.24, 0.06, iron)
    box(x, 1.12, -6.46, 0.45, 0.052, 0.06, brass)
    if (x > 7)
      for (let j = 0; j < 3; j++)
        for (let i = 0; i < 4; i++)
          box(x + i * 0.14 - 0.21, 1.56, -6.28 + 0.14 * j, 0.11, 0.05, 0.11, i === 3 ? brick : iron)
  }

  // Waiting room, open colonnade and the passage to the repair office.
  box(5.18, 3.44, 2.42, 6.62, 0.27, 13.4, teal, true)
  for (let i = 0; i < 14; i++) box(5.18, 3.596, -4.06 + i, 6.61, 0.064, 0.08, light)
  box(5.16, 3.37, -4.29, 6.62, 0.092, 0.08, brass)
  box(8.25, 1.94, 2.5, 0.22, 2.98, 13, teal, true)
  box(5.16, 1.94, 8.99, 6.4, 2.98, 0.22, teal, true)
  box(2.04, 1.94, 6.4, 0.22, 2.98, 5.2, teal, true)
  for (const [a, w] of [
    [2.62, 1.25],
    [6.77, 3.06],
  ]) {
    box(a, 1.92, 3.84, w, 2.92, 0.21, light, true)
    box(a, 0.83, 3.71, w, 0.7, 0.06, teal)
    box(a, 1.2, 3.67, w, 0.07, 0.06, brass)
  }
  box(4.24, 3.08, 3.84, 2.03, 0.45, 0.22, iron, true)
  for (const x of [3.21, 5.26]) box(x, 1.69, 3.8, 0.14, 2.48, 0.32, iron)
  for (const c of [-3.91, -0.24, 3.73, 8.65]) {
    box(5.13, 3.21, c, 6.14, 0.16, 0.19, iron)
    for (const x of [2.28, 8]) {
      box(x, 1.89, c, 0.2, 2.91, 0.21, teal, true)
      box(x, 0.84, c, 0.35, 0.75, 0.36, iron)
      for (const h of [1.21, 2.69, 3.07]) box(x, h, c, 0.28, 0.084, 0.29, brass)
      tube([x, 2.7, c], [x + (x < 3 ? 0.68 : -0.68), 3.25, c], 0.072, light)
    }
  }
  box(4.12, 3.18, -4.16, 0.13, 0.34, 0.53, iron)
  for (const z of [-2, 1.6]) {
    box(8.11, 2.14, z, 0.05, 1.68, 2.97, glass)
    for (const v of [-1, 0, 1]) box(8.05, 2.14, z + v, 0.08, 1.72, 0.071, brass)
    for (let i = 0; i < 6; i++) {
      box(7.38 + 0.126 * i, 0.92, z, 0.109, 0.09, 2.88, timber)
      box(7.99, 1.09 + 0.116 * i, z, 0.09, 0.097, 2.88, timber)
    }
    for (const side of [-1, 1]) {
      box(7.66, 0.68, z + side * 1.17, 0.69, 0.48, 0.126, iron)
      box(7.66, 1.12, z + side * 1.17, 0.68, 0.08, 0.09, brass)
    }
    proxy(7.65, 0.96, z, 0.76, 1, 2.92)
  }
  box(5.3, 0.9, 7.48, 3.93, 0.83, 1.11, iron, true)
  box(5.3, 1.33, 7.48, 4.02, 0.06, 1.19, timber)
  for (let j = 0; j < 6; j++) {
    box(3.91 + 0.53 * j, 2.34, 8.85, 0.49, 0.77, 0.067, j % 2 ? ivory : stone)
    for (let i = 0; i < 4; i++) box(3.91 + 0.53 * j, 2.59 - i * 0.095, 8.812, 0.36, 0.017, 0.013, iron)
  }
  for (const note of tablets) if (note.site === 'rail') drawTablet(g, note)

  // A low freight wagon and its load of strapped cases.
  box(-5.65, 0.62, 0.2, 2.64, 0.46, 9, iron, true)
  for (let i = 0; i < 3; i++) {
    const z = -2.55 + i * 2.74
    box(-5.65, 1.49, z, 2.23, 1.26, 2.48, timber, true)
    for (const s of [-1, 1]) box(-5.65, 1.49, z + s * 0.73, 2.29, 1.32, 0.127, iron)
  }

  // Buckled passenger carriage. The end window and the last roof bay are missing.
  proxy(0, 1.72, 2.4, 2.88, 2.82, 10.7)
  box(0, 0.73, 2.4, 2.84, 0.44, 10.62, iron)
  box(0, 1.34, 2.4, 2.88, 1.18, 10.6, brick)
  for (const s of [-1, 1]) {
    for (const x of [0, -5.65])
      for (const v of [-1, 1])
        for (const j of [-1, 1]) {
          const c = (x === 0 ? 2.4 : 0.2) + v * (x === 0 ? 3.74 : 3.22) + j * 0.43
          tube([x + s * 0.88, 0.52, c], [x + s * 1.17, 0.52, c], 0.28, iron, 16)
          tube([x + s * 1.17, 0.52, c], [x + s * 1.21, 0.52, c], 0.148, rust, 12)
        }
    box(1.434 * s, 2.35, 2.4, 0.08, 1.36, 10.57, ivory)
    box(1.481 * s, 1.61, 2.4, 0.038, 0.082, 10.58, brass)
    for (let i = 0; i < 8; i++) {
      const z = -2.19 + i * 1.31
      box(s * 1.485, 2.39, z, 0.066, 0.91, 1.09, iron)
      box(s * 1.519, 2.39, z, 0.018, 0.79, 0.985, glass)
      if (i < 7) box(s * 1.53, 2.6, z, 0.025, 0.04, 0.99, light)
      else tube([s * 1.54, 2.81, z - 0.47], [s * 1.54, 2.05, z + 0.26], 0.035, rust)
    }
    box(s * 0.72, 2.4, -2.88, 1.43, 1.17, 0.14, ivory)
    box(s * 0.68, 2.43, -2.96, 1.16, 0.94, 0.05, iron)
    if (s === 1) box(s * 0.68, 2.43, -3, 1.02, 0.81, 0.05, glass)
    else
      for (const j of [-1, 0, 1])
        tube([-1.1 + j * 0.24, 2.87, -3], [-0.8 + j * 0.16, 2.33, -3.11], 0.036, stone)
    tube([s * 0.98, 1.34, -2.89], [s * 0.98, 1.34, -3.03], 0.24, iron, 16)
    tube([s * 0.98, 1.34, -3.04], [s * 0.98, 1.34, -3.08], 0.163, 0xffcd78, 16)
    tube([s * 1.39, 3.11, 6.27], [s * 1.1, 2.65, 7.95], 0.11, rust)
  }
  box(0, 1.32, -2.96, 0.85, 0.41, 0.09, teal)
  for (let j = 0; j < 9; j++) box(-0.82 + j * 0.205, 0.93, -3, 0.12, 0.31, 0.11, iron)
  box(0, 0.69, -3.08, 1.99, 0.14, 0.31, brass)
  box(0, 0.54, -3.38, 0.39, 0.29, 0.55, iron)
  for (let i = 0; i < 4; i++) box(0, 3.03 + 0.08 * i, 1.71, 3.12 - i * 0.27, 0.11, 9.45, iron)
  for (const c of [-0.9, 3.72]) box(0, 3.38, c, 1.48, 0.17, 1.56, stone)
  box(0, 2.38, 7.68, 2.87, 1.08, 0.15, iron)
}
