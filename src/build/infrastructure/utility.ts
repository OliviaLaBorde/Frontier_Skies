import type { Geometry, Point } from '../../render/geometry'
import { colors, type Part } from '../parts'
import type { Track } from '../architecture'
import { steel, ink, rim, pale, gold, ice, red, sides, plates, tag } from './paint'
export function utility(g: Geometry, p: Part, track?: Track) {
  const k = p.kind,
    b = plates(g),
    trim = colors[p.finish]
  const post = (y: number, h: number, r: number, c: number) => g.tube([0, y, 0], [0, y + h, 0], r, c, 0.32)
  if (k === 'sock') {
    post(0, 0.16, 0.25, ink)
    post(0.1, 4.41, 0.048, rim)
    post(0.1, 1.2, 0.098, trim)
    post(4.41, 0.18, 0.09, ink)
    // The suspension lines and sleeve pivot about the bearing at the mast head.
    const a = track ? track(() => ({}))[0] : g,
      y = track ? 0 : 4.5
    for (const i of sides)
      for (const j of sides) a.tube([0, y, 0], [i * 0.235, y + j * 0.235, 0.53], 0.012, ink)
    for (let j = 0; j < 6; j++) {
      const z = 0.53 + 0.334 * j,
        r = 0.335 - j * 0.034
      a.loft(
        'z',
        [
          [0, y, z, r, r],
          [0, y, z + 0.334, r - 0.034, r - 0.034],
        ],
        j % 2 ? pale : 0xff4a19,
        1,
        0.55,
        20,
        false,
      )
    }
  } else if (k === 'tower') {
    for (let j = 0; j < 6; j++) {
      const r = 1 - 0.13 * j,
        t = r - 0.13,
        y = j * 1.5,
        c = j % 2 ? pale : trim
      for (const i of sides)
        for (const s of sides) {
          const u: Point = [i * r, y, s * r]
          g.tube(u, [i * t, y + 1.5, s * t], 0.069, c)
          if (s > 0) g.tube(u, [i * r, y, -s * r], 0.041, steel)
          if (i > 0) g.tube(u, [-i * r, y, s * r], 0.041, steel)
          g.tube(u, [-i * t, y + 1.5, s * t], 0.038, c)
          g.tube(u, [i * t, y + 1.5, -s * t], 0.038, c)
        }
    }
    post(0, 9.97, 0.076, rim)
    post(9, 0.18, 0.55, ink)
    post(9.91, 0.34, 0.137, red)
    for (const i of sides) b(i * 0.38, 9.34, 0, 0.215, 0.39, 0.215, red, 0.86)
  } else if (k === 'warning' || k === 'evac') {
    const y = k === 'warning' ? 1.04 : 0.68
    post(0, 0.132, k === 'warning' ? 0.18 : 0.13, ink)
    post(0.1, y - 0.18, 0.08, steel)
    post(y - 0.29, 0.168, 0.121, trim)
    post(y - 0.129, 0.222, 0.118, ink)
    post(y + 0.097, 0.028, 0.129, rim)
    if (!p.active) post(y - 0.12, 0.21, 0.124, steel)
    if (p.active)
      g.loft(
        'y',
        [
          [0, y - 0.106, 0, 0.124, 0.124],
          [0, y + 0.096, 0, 0.124, 0.124],
        ],
        k === 'warning' ? red : ice,
        1,
        k === 'warning' ? 0.86 : 0.81,
      )
  } else if (k === 'flood') {
    post(0, 0.24, 0.355, ink)
    post(0.17, 4.87, 0.088, rim)
    post(0.21, 1.17, 0.15, trim)
    b(0, 4.89, 0, 1, 0.127, 0.21, ink)
    for (const i of sides) {
      g.box([i * 0.253, 5.194, 0], [0.485, 0.601, 0.422], steel)
      for (let j = 0; j < 4; j++)
        b(
          i * 0.253,
          5.022 + j * 0.117,
          -0.216,
          0.384,
          0.076,
          0.032,
          p.active ? pale : ink,
          p.active ? 0.81 : 0,
        )
      b(i * 0.253, 5.499, -0.045, 0.49, 0.042, 0.591, trim)
    }
  } else if (k === 'serviceStand') {
    b(0, 1.033, 0.61, 1.2, 0.134, 2.5, rim, 12)
    for (let j = 0; j < 5; j++) {
      const y = (j + 1) * 0.19
      b(0, y - 0.055, -1.765 + 0.25 * j, 1.188, 0.11, 0.25, steel, 12)
      b(0, y - 0.028, -1.89 + 0.25 * j, 1.19, 0.058, 0.033, gold)
    }
    for (const i of sides) {
      g.tube([i * 0.55, 0.045, -1.866], [i * 0.55, 1, -0.626], 0.053, steel)
      for (const j of sides) {
        const z = 0.61 + j * 1.094
        b(i * 0.54, 0.51, z, 0.098, 1.02, 0.121, ink)
        g.tube([i * 0.54, 0.08, z], [i * 0.54, 1, 1.22 - z], 0.034, rim)
      }
      g.tube([0.565, 1, 0.61 + i * 1.221], [0.565, 2.03, 0.61 + i * 1.221], 0.036, gold)
    }
    for (const y of [1.58, 2.03]) g.tube([0.565, y, -0.61], [0.565, y, 1.83], 0.034, gold)
  } else if (k === 'fuel') {
    b(0, 0.12, 0, 1.35, 0.24, 2.46, ink, 12)
    for (const i of sides) {
      const z = 0.264 + i * 0.494
      g.loft(
        'y',
        [
          [0, 0.24, z, 0.31, 0.31],
          [0, 0.39, z, 0.448, 0.448],
          [0, 1.54, z, 0.448, 0.448],
          [0, 1.74, z, 0.312, 0.312],
          [0, 1.8, z, 0.11, 0.11],
        ],
        pale,
        1,
        4,
      )
      for (const y of [0.41, 1.08, 1.4]) g.tube([0, y, z], [0, y + 0.108, z], 0.459, y === 1.08 ? trim : rim)
      g.tube([0, 1.76, z], [0, 1.896, z], 0.114, ink)
      for (const j of sides) b(i * 0.592, 0.99, j * 1.16, 0.086, 1.871, 0.09, steel)
      b(i * 0.592, 1.858, 0, 0.09, 0.09, 2.412, trim)
    }
    g.box([0, 0.93, -0.966], [1.055, 1.403, 0.47], steel)
    tag(g, 0, 1.349, -1.211, 0.98, 0.256, 2)
    for (let j = 0; j < 25; j++) {
      const point = (v: number): Point => [
        0.577 + v * 0.003,
        0.824 + 0.412 * Math.cos(v * 0.76),
        -0.37 + 0.422 * Math.sin(v * 0.76),
      ]
      g.tube(point(j), point(j + 1), 0.032, ink, 0.11)
    }
    b(0, 0.894, -1.211, 0.461, 0.202, 0.034, ink)
    b(0, 0.906, -1.232, 0.356, 0.09, 0.018, ice, 0.81)
  }
}
