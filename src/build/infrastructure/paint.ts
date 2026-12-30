import type { Geometry } from '../../render/geometry'
import { plate } from '../plate'
import type { Part } from '../parts'
export const steel = 0x465967,
  ink = 0x17232c,
  rim = 0x98a6ac,
  pale = 0xe6e6da,
  gold = 0xffb634,
  ice = 0x6aeaf6,
  red = 0xff3518,
  sides = [-1, 1]

export function infrastructurePrints(c: CanvasRenderingContext2D) {
  c.save()
  ;['BAY  01', 'ACCESS', 'FUEL  //  02', '←   EXIT', 'BAY   →', '←   MINE', 'OPS   →', 'SERVICE'].forEach(
    (s, i) => {
      const x = (i % 4) * 512,
        y = 1024 + 128 * Math.floor(i / 4)
      c.fillStyle = '#0c1a23'
      c.fillRect(x, y, 512, 128)
      c.fillStyle = i === 3 ? '#64ffd2' : i < 3 ? '#ffb442' : '#94dcf5'
      for (const j of [16, 474]) c.fillRect(x + j, y + 16, 22, 96)
      c.textAlign = 'center'
      c.font = 'bold 77px Consolas,monospace'
      c.fillText(s, x + 256, y + 88, 410)
    },
  )
  c.restore()
}
export function tag(
  g: Geometry,
  x: number,
  y: number,
  z: number,
  w: number,
  h: number,
  id: number,
  flip = 1,
) {
  const a = w * 0.5 * flip,
    b = h * 0.5
  g.quad([x - a, y + b, z], [x + a, y + b, z], [x + a, y - b, z], [x - a, y - b, z], pale, 0.917, [
    (id % 4) * 0.5 + 0.003,
    1 + Math.floor(id / 4) * 0.125 + 0.003,
    0.494,
    0.119,
  ])
}
export const plates =
  (g: Geometry) =>
  (x: number, y: number, z: number, w: number, h: number, d: number, c: number, f = 0) =>
    plate(g, x, y, z, w, h, d, c, f)
export function stripes(g: Geometry, x: number, y: number, z: number, w: number, count: number) {
  for (let j = 0; j < count; j++) {
    const a = y + j * 0.36
    g.quad(
      [x - w / 2, a, z],
      [x + w / 2, a + 0.16, z],
      [x + w / 2, a + 0.34, z],
      [x - w / 2, a + 0.18, z],
      gold,
    )
  }
}
export function paint(g: Geometry, p: Part) {
  const b = plates(g)
  if (p.kind === 'number') {
    if ((p.digit ?? 1) === 1) {
      // A seven-segment one otherwise reads as two more centreline dashes.
      b(0, 0.013, 0.115, 0.245, 0.022, 1.76, pale)
      b(0, 0.013, -0.896, 1.06, 0.022, 0.21, pale)
      g.quad(
        [-0.51, 0.024, 0.67],
        [-0.1225, 0.024, 0.995],
        [-0.1225, 0.024, 0.66],
        [-0.51, 0.024, 0.37],
        pale,
      )
      return
    }
    const mask = [119, 36, 93, 109, 46, 107, 123, 37, 127, 111][p.digit ?? 1]
    for (let j = 0; j < 7; j++)
      if (mask & (1 << j)) {
        const cross = j % 3 === 0
        b(
          cross ? 0 : j % 3 === 1 ? -0.52 : 0.52,
          0.013,
          cross ? 0.9 - j * 0.3 : j < 3 ? 0.45 : -0.45,
          cross ? 1.26 : 0.22,
          0.022,
          cross ? 0.21 : 0.653,
          pale,
        )
      }
  } else if (p.kind === 'guide')
    for (let j = -1; j <= 1; j++) b(0, 0.014, j * 1.33, 0.17, 0.022, 1, ice, 0.81)
  else if (p.kind === 'touchdown') {
    for (const i of sides) b(i * 0.77, 0.013, 0, 0.38, 0.022, 3.5, pale)
    b(0, 0.013, 0, 1.16, 0.022, 0.35, pale)
  } else if (p.kind === 'edgeLights') {
    b(0, 0.015, 0, 0.31, 0.03, 3.98, ink)
    for (let j = -2; j <= 2; j++) b(0, 0.044, j * 0.78, 0.154, 0.028, 0.52, gold, 0.81)
  } else
    for (const i of sides)
      for (const z of [-0.25, 0.5])
        g.quad(
          [0, 0.019, z],
          [i * 0.91, 0.019, z - 0.48],
          [i * 0.91, 0.019, z - 0.14],
          [0, 0.019, z + 0.34],
          gold,
          0.81,
        )
}
