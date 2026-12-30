import { colors, type Part } from '../parts'
import type { Geometry, Point } from '../../render/geometry'
import { fitting, mounted, size } from './kit'
import { plates, ink, rim, steel, pale, ice, sides } from '../infrastructure/paint'

const brass = 0xb88851,
  black = 0x1a242b,
  opal = 0xffe7ba
export function lightModel(g: Geometry, p: Part) {
  const k = p.kind
  if (!fitting(k)) return false
  const b = plates(g),
    accent = colors[p.finish]
  const glow = p.active ? 0.81 : 0
  if (mounted(k)) {
    const [w, h, d] = size[k]
    // Backplates bridge the clearance around panel mouldings.
    b(0, h * 0.5, d * 0.5 + 0.029, w * 0.68, h * 0.61, 0.112, ink)
  }
  function post(y: number, top: number, r: number, c: number, end = r, f = 0.32, x = 0, z = 0) {
    g.tube([x, y, z], [x, top, z], r, c, f, end, 32)
  }
  if (k === 'pendant') {
    post(-0.055, 0, 0.095, ink)
    post(-0.58, -0.033, 0.009, black)
    post(-0.649, -0.54, 0.04, brass)
    g.loft(
      'y',
      [
        [0, -0.893, 0, 0.277, 0.277],
        [0, -0.86, 0, 0.275, 0.275],
        [0, -0.735, 0, 0.205, 0.205],
        [0, -0.654, 0, 0.115, 0.115],
        [0, -0.62, 0, 0.05, 0.05],
      ],
      0xad6035,
      1,
      0.32,
      48,
    )
    post(-0.904, -0.888, 0.28, brass)
    post(-0.921, -0.904, 0.247, opal, 0.247, glow)
    post(-0.944, -0.921, 0.13, opal, 0.243, glow)
    for (let j = 0; j < 3; j++) post(-0.62 + j * 0.021, -0.611 + j * 0.021, 0.048, black)
  } else if (k === 'downlight' || k === 'inset') {
    const down = k === 'downlight',
      s = down ? -1 : 1
    post(0, 0.038 * s, 0.155, steel)
    post(0.038 * s, 0.06 * s, 0.148, rim, 0.135)
    post(0.06 * s, 0.062 * s, 0.119, ink)
    post(0.062 * s, 0.065 * s, 0.096, opal, 0.096, glow)
    for (const i of sides)
      for (const j of sides) post(0.06 * s, 0.064 * s, 0.008, ink, 0.008, 0, i * 0.086, j * 0.086)
  } else if (k === 'fluorescent') {
    g.box([0, -0.044, 0], [1.68, 0.088, 0.4], steel)
    for (const i of sides) {
      const z = 0.091 * i
      g.tube([-0.775, -0.145, z], [0.775, -0.145, z], 0.042, pale, glow)
      b(0.79 * i, -0.13, 0, 0.088, 0.118, 0.35, ink)
      b(0.79 * i, -0.19, 0, 0.061, 0.017, 0.268, accent)
      b(0, -0.178, 0.18 * i, 1.59, 0.023, 0.021, rim, 0.32)
    }
    for (let j = -3; j <= 3; j++) b(0.22 * j, -0.2, 0, 0.021, 0.016, 0.38, steel, 0.32)
  } else if (k === 'led' || k === 'cove') {
    const led = k === 'led'
    b(0, led ? -0.03 : 0.058, 0, led ? 2 : 1.78, led ? 0.06 : 0.116, led ? 0.103 : 0.19, steel, 0.32)
    b(
      0,
      led ? -0.068 : 0.13,
      0,
      led ? 1.94 : 1.721,
      led ? 0.018 : 0.03,
      led ? 0.073 : 0.128,
      led ? ice : opal,
      glow,
    )
    for (const s of sides)
      b(s * (led ? 0.98 : 0.87), led ? -0.038 : 0.07, 0, 0.04, led ? 0.076 : 0.14, led ? 0.1 : 0.19, ink)
  } else if (k === 'sconce' || k === 'emergency') {
    const alert = k === 'emergency',
      h = alert ? 0.46 : 0.54
    g.box([0, h * 0.5, 0.069], [0.173, h, 0.05], ink)
    post(0.055, h - 0.055, 0.079, alert ? 0xff4322 : opal, 0.079, glow, 0, -0.019)
    for (const y of [0.034, h - 0.085])
      post(y, y + 0.052, 0.094, alert ? steel : brass, 0.094, 0.32, 0, -0.019)
    for (const s of sides) b(s * 0.081, h * 0.5, -0.036, 0.012, h - 0.099, 0.018, alert ? steel : brass)
    if (alert)
      for (let j = 0; j < 4; j++)
        post(0.12 + j * 0.074, 0.131 + j * 0.074, 0.086, steel, 0.086, 0.32, 0, -0.019)
  } else if (k === 'floorLamp') {
    for (let j = 0; j < 3; j++) {
      const a = (j * Math.PI * 2) / 3
      const foot: Point = [Math.sin(a) * 0.288, 0.014, Math.cos(a) * 0.288]
      g.tube(foot, [0, 1.29, 0], 0.023, 0x985c31, 0.49, 0.017)
      g.tube([foot[0], 0, foot[2]], [foot[0], 0.052, foot[2]], 0.027, ink)
    }
    post(1.16, 1.32, 0.05, brass)
    g.loft(
      'y',
      [
        [0, 1.29, 0, 0.305, 0.305],
        [0, 1.752, 0, 0.212, 0.212],
      ],
      opal,
      1,
      glow,
      48,
    )
    post(1.29, 1.31, 0.306, brass)
    post(1.75, 1.768, 0.213, brass)
    for (let j = 0; j < 24; j++) {
      const a = (j * Math.PI) / 12,
        x = Math.cos(a),
        z = Math.sin(a)
      g.tube([x * 0.302, 1.31, z * 0.302], [x * 0.212, 1.75, z * 0.212], 0.0025, 0xc89e6a, 0.54, 0.0025, 5)
    }
  } else if (k === 'deskLamp') {
    post(0, 0.035, 0.141, ink)
    post(0.035, 0.053, 0.126, brass, 0.097)
    const hinge: Point = [0, 0.275, 0.153]
    for (const s of sides) {
      const x = s * 0.022
      g.tube([x, 0.038, 0], [x, hinge[1], hinge[2]], 0.011, steel)
      g.tube([x, 0.275, 0.153], [x, 0.48, -0.073], 0.011, rim)
    }
    g.tube([-0.053, 0.275, 0.153], [0.053, 0.275, 0.153], 0.03, brass)
    post(0.377, 0.514, 0.109, ink, 0.043, 0.32, 0, -0.074)
    post(0.37, 0.378, 0.101, opal, 0.101, glow, 0, -0.074)
  } else if (k === 'yardSpot') {
    g.box([0, 0.269, 0.239], [0.24, 0.36, 0.07], ink)
    b(0, 0.228, 0.053, 0.07, 0.07, 0.346, steel)
    for (const s of sides) {
      const x = s * 0.125
      g.tube([x, 0.284, -0.019], [x, 0.161, -0.219], 0.104, steel, 0.32, 0.115, 20)
      g.tube([x, 0.161, -0.219], [x, 0.156, -0.227], 0.096, pale, glow)
      b(x, 0.28, -0.025, 0.121, 0.063, 0.17, accent)
    }
  } else {
    g.box([0, 0.1375, 0], [0.19, 0.275, 0.045], ink)
    b(0, 0.134, -0.024, 0.134, 0.153, 0.012, rim, 0.32)
    b(0, 0.222, -0.025, 0.083, 0.018, 0.012, ice, 0.81)
    for (const s of sides) b(s * 0.076, 0.032, -0.022, 0.013, 0.012, 0.013, brass, 0.32)
  }
  return true
}
