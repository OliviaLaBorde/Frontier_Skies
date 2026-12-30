import { black, charcoal, metal, white, ivory, jade, umber, sides, type Studio } from './studio'
import type { Point } from '../../render/geometry'
export function decor(s: Studio) {
  const { k, w, h, d, a, box, spin, rod, can, soft, panel, timber, frame, fabric, finish, g } = s
  if (k === 'rug' || k === 'runner') {
    box(0, 0.003, 0, w, 0.006, d, finish(0x954c35, 0.56))
    for (const i of sides) {
      for (const [v, r] of [
        [0.04, 0.016],
        [0.08, 0.01],
        [0.158, 0.035],
      ]) {
        box(i * (w / 2 - v), 0.007, 0, r, 0.002, d - v * 2, ivory, 0.56)
        box(0, 0.007, i * (d / 2 - v), w - v * 2, 0.002, r, ivory, 0.56)
      }
    }
    const n = k === 'rug' ? 5 : 1,
      m = k === 'rug' ? 3 : 5
    const W = (w - 0.39) / n,
      D = (d - 0.39) / m
    for (let i = 0; i < n; i++)
      for (let j = 0; j < m; j++) {
        const x = (i - (n - 1) / 2) * W,
          z = (j - (m - 1) / 2) * D
        for (let r = 0; r < 3; r++) {
          const R = 0.48 - r * 0.14,
            y = 0.009 + r * 0.002
          g.quad(
            [x - W * R, y, z],
            [x, y, z - D * R],
            [x + W * R, y, z],
            [x, y, z + D * R],
            r === 1 ? ivory : r === 2 ? a : 0x243f42,
            0.56,
          )
        }
      }
  } else if (k === 'curtains') {
    rod([-w / 2, h - 0.041, 0], [w / 2, h - 0.041, 0], 0.026, metal)
    for (const t of sides) {
      for (let i = 0; i < 28; i++) {
        const point = (j: number, y: number): Point => {
          const f = y / h
          return [
            t * (1.815 - (j / 28) * (0.49 + 0.13 * f + 0.068 * Math.cos(f * 6))),
            y,
            0.073 * Math.cos((j * Math.PI) / 2) - 0.017 * f,
          ]
        }
        for (let j = 0; j < 8; j++) {
          const y = 0.012 + (j * (h - 0.064)) / 8,
            Y = y + (h - 0.064) / 8
          g.quad(point(i, y), point(i + 1, y), point(i + 1, Y), point(i, Y), fabric.color, fabric.code)
        }
      }
      for (let j = 0; j < 8; j++) can(t * (1.789 - j * 0.093), h - 0.051, 0, 0.026, 0.085, timber)
    }
  } else if (k === 'blinds') {
    box(0, h - 0.047, 0, w, 0.094, 0.129, frame)
    for (let i = 0; i < 19; i++) box(0, 0.02 + i * 0.057, 0, w - 0.03, 0.025, 0.11, timber)
    for (const t of sides) box(t * 1.316, h / 2, -0.047, 0.026, h, 0.021, charcoal)
  } else if (k === 'clock') {
    rod([0, h / 2, 0.032], [0, h / 2, -0.019], 0.204, frame, 0.204, 40)
    rod([0, h / 2, -0.02], [0, h / 2, -0.023], 0.181, white, 0.181, 40)
    for (let j = 0; j < 12; j++)
      box(
        0.156 * Math.cos((j * Math.PI) / 6),
        h / 2 + 0.156 * Math.sin((j * Math.PI) / 6),
        -0.024,
        0.012,
        0.016,
        0.005,
        black,
      )
    rod([0, h / 2, -0.028], [-0.095, 0.243, -0.028], 0.008, black)
    rod([0, h / 2, -0.028], [0.076, 0.315, -0.028], 0.006, black)
  } else if (k === 'landscape' || k === 'poster' || k === 'photo' || k === 'map') {
    const photo = k === 'photo',
      m = photo ? 0.014 : 0.059,
      z = photo ? -0.032 : 0
    box(0, h / 2, z, w, h, photo ? 0.015 : 0.041, timber)
    const depth = z - (photo ? 0.008 : 0.021)
    box(0, h / 2, depth, w - m, h - m, 0.004, ivory)
    panel(
      0,
      h / 2,
      depth - 0.0025,
      w - 2 * m,
      h - 2 * m,
      k === 'landscape' ? 4 : k === 'poster' ? 5 : k === 'map' ? 3 : 6,
      false,
    )
    if (photo) rod([0, 0.126, -0.031], [0, 0.006, 0.044], 0.011, umber)
  } else {
    const large = k === 'palm',
      tiny = k === 'succulent',
      r = tiny ? 0.084 : 0.221,
      base = tiny ? 0.123 : large ? 0.449 : 0.336
    if (k === 'planter') {
      soft(0, base / 2, 0, w, base, d, shellTone())
      box(0, base, 0, w - 0.045, 0.006, d - 0.036, umber)
    } else {
      spin(
        0,
        0,
        0,
        [
          [0, r * 0.73],
          [base * 0.86, r],
          [base, r],
          [base, r * 0.907],
          [base * 0.93, r * 0.891],
        ],
        shellTone(),
      )
      can(0, base * 0.938, 0, r * 0.88, 0.008, umber)
      can(0, base * 0.833, 0, r, 0.012, a)
    }
    function shellTone() {
      return finish(large ? 0xb46842 : 0xd4cdbc)
    }
    const count = large ? 24 : tiny ? 25 : 52
    for (let i = 0; i < count; i++) {
      const phi = i * 2.39996,
        cs = Math.cos(phi),
        sn = Math.sin(phi)
      const u = i / count,
        len = (large ? 0.41 : tiny ? 0.103 : 0.21) * (0.92 - 0.7 * u)
      const x0 = k === 'planter' ? ((i % 9) - 4) * 0.107 : 0
      const height = (h - base) * (0.24 + u * 0.81)
      const point = (t: number, b: number): Point => {
        const dist = len * (0.2 * t + 0.8 * t * t)
        const width = (large ? 0.056 : tiny ? 0.021 : 0.033) * Math.sin(Math.PI * t) ** 0.74
        return [
          x0 + dist * cs + width * sn * b,
          base * 0.943 + height * (t + 0.26 * Math.sin(t * Math.PI)) - 0.25 * width * Math.abs(b),
          dist * sn - width * cs * b,
        ]
      }
      const c = [0x497549, 0x96a958, 0x285b48, 0x618c4d, jade][i % 5]
      if (large) rod(point(0, 0), point(0.48, 0), 0.006, 0x557742, 0.004, 6)
      for (let j = large ? 2 : 0; j < 6; j++)
        for (const b of sides)
          g.quad(point(j / 6, 0), point(j / 6, b), point((j + 1) / 6, b), point((j + 1) / 6, 0), c)
    }
  }
}
