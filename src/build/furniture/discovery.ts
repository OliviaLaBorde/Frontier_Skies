import { charcoal, silver, copper, ivory, umber, red, sides, type Studio } from './studio'
import { originalId, isDesign } from '../../living/discoveries'

export function discovery({ g, k, id, box, rod, can, finish }: Studio) {
  if (!isDesign(k)) return
  const worn = id === originalId(k)
  const enamel = finish(0x16847f)
  const gold = 0xf5b756
  if (k === 'fieldCamera') {
    const leather = finish(worn ? 0x783826 : 0x943b27)
    box(0, 0.027, 0, 0.52, 0.054, 0.46, umber)
    box(0, 0.208, 0.127, 0.48, 0.326, 0.155, leather)
    for (const s of sides) {
      box(s * 0.227, 0.205, 0.108, 0.032, 0.336, 0.204, copper)
      box(s * 0.198, 0.066, -0.086, 0.027, 0.027, 0.276, gold)
      rod([s * 0.224, 0.235, 0.034], [s * 0.184, 0.079, -0.16], 0.012, copper)
    }
    for (let j = 0; j < 7; j++) {
      box(0, 0.204, 0.049 - 0.025 * j, 0.36 - j * 0.012, 0.281 - j * 0.01, 0.024, j % 2 ? 0x151b24 : charcoal)
    }
    box(0, 0.211, -0.129, 0.3, 0.278, 0.04, leather)
    rod([0, 0.211, -0.144], [0, 0.211, -0.205], 0.11, copper, 0.1, 24)
    rod([0, 0.211, -0.202], [0, 0.211, -0.226], 0.085, charcoal, 0.091, 24)
    rod([0, 0.211, -0.226], [0, 0.211, -0.23], 0.068, 0x246481, 0.068, 24)
    rod([-0.026, 0.237, -0.23], [-0.026, 0.237, -0.231], 0.017, ivory)
    box(-0.128, 0.39, 0.136, 0.116, 0.077, 0.122, charcoal)
    box(-0.128, 0.39, 0.073, 0.078, 0.044, 0.013, enamel)
    can(0.156, 0.383, 0.131, 0.038, 0.04, gold)
  } else if (k === 'stationClock') {
    const face = (x: number, y: number, z: number): [number, number, number] => [x, 0.39 + y, z]
    rod(face(0, 0, 0.079), face(0, 0, -0.042), 0.39, enamel, 0.39, 40)
    rod(face(0, 0, -0.042), face(0, 0, -0.05), 0.356, worn ? copper : gold, 0.356, 40)
    rod(face(0, 0, -0.05), face(0, 0, -0.054), 0.33, ivory, 0.33, 40)
    for (let j = 0; j < 12; j++) {
      const a = (j * Math.PI) / 6
      const mark = (r: number) => face(r * Math.sin(a), r * Math.cos(a), -0.059)
      rod(mark(j % 3 ? 0.265 : 0.234), mark(0.308), j % 3 ? 0.009 : 0.016, charcoal)
    }
    for (const [minute, r, w] of [
      [31.17, 0.19, 0.017],
      [14, 0.26, 0.01],
    ]) {
      const a = (minute * Math.PI) / 30
      rod(face(0, 0, -0.062), face(r * Math.sin(a), r * Math.cos(a), -0.062), w, charcoal, 0.007)
    }
    rod(face(0, 0, -0.06), face(0, 0, -0.08), 0.031, red)
    if (worn) rod(face(-0.277, -0.17, -0.059), face(-0.144, -0.084, -0.059), 0.004, umber)
  } else if (k === 'signalLantern') {
    can(0, 0.044, 0, 0.156, 0.088, enamel, 0.14)
    can(0, 0.115, 0, 0.126, 0.068, copper, 0.107)
    can(0, 0.226, 0, 0.102, 0.19, 0xffc974, 0.082)
    can(0, 0.349, 0, 0.145, 0.071, enamel, 0.084)
    can(0, 0.401, 0, 0.075, 0.059, copper)
    for (const sign of sides) {
      rod([0.129 * sign, 0.078, 0], [0.124 * sign, 0.35, 0], 0.017, charcoal)
      rod([0.124 * sign, 0.35, 0], [0.077 * sign, 0.55, 0], 0.012, copper)
      rod([0.103 * sign, 0.114, -0.064], [-0.094 * sign, 0.322, -0.079], 0.007, charcoal)
    }
    rod([-0.09, 0.55, 0], [0.09, 0.55, 0], 0.02, worn ? ivory : umber)
  } else if (k === 'routeMap') {
    box(0, 0.6, 0.014, 1.94, 1.2, 0.066, finish(umber, 8))
    box(0, 0.6, -0.021, 1.84, 1.1, 0.016, ivory)
    box(0, 1.02, -0.031, 1.8, 0.17, 0.008, enamel)
    for (let i = 0; i < 7; i++) box(-0.8 + i * 0.092, 1.02, -0.037, 0.062, 0.085, 0.005, ivory)
    for (const [u, v, r] of [
      [-0.41, 0.33, 0.16],
      [-0.26, 0.41, 0.108],
      [0.59, 0.68, 0.105],
    ])
      rod([u, v, -0.028], [u, v, -0.032], r, 0x7fbabc)
    for (const [x, y, u, v, col] of [
      [-0.84, 0.74, -0.44, 0.74, 0x216579],
      [-0.44, 0.74, 0, 0.52, 0x216579],
      [0, 0.52, 0.84, 0.52, 0x216579],
      [0, 0.52, 0.38, 0.15, red],
    ]) {
      rod([x, y, -0.036], [u, v, -0.036], 0.012, col)
      for (const n of [0, 0.5, 1]) {
        const a = x + n * (u - x),
          c = y + n * (v - y)
        rod([a, c, -0.034], [a, c, -0.046], 0.028, charcoal)
      }
    }
    box(0, 0.52, -0.04, 0.125, 0.09, 0.014, gold)
    if (worn) box(0.59, 0.189, -0.031, 0.36, 0.014, 0.006, copper)
  } else if (k === 'toyEngine') {
    box(0, 0.095, 0, 0.44, 0.047, 0.178, finish(red))
    box(-0.118, 0.192, 0, 0.152, 0.154, 0.176, enamel)
    box(-0.118, 0.288, 0, 0.19, 0.044, 0.217, finish(red))
    box(-0.118, 0.214, 0, 0.096, 0.073, 0.18, charcoal)
    rod([-0.048, 0.172, 0], [0.182, 0.172, 0], 0.073, enamel)
    rod([0.18, 0.172, 0], [0.194, 0.172, 0], 0.062, gold)
    can(0.118, 0.26, 0, 0.029, 0.076, charcoal, 0.042)
    can(0.118, 0.3, 0, 0.047, 0.019, gold)
    for (const x of [-0.14, 0, 0.14])
      for (const s of sides) {
        rod([x, 0.059, s * 0.08], [x, 0.059, s * 0.105], 0.059, umber, 0.059, 16)
        rod([x, 0.059, s * 0.105], [x, 0.059, s * 0.113], 0.032, worn && x === 0 ? copper : gold)
      }
    if (worn) box(-0.18, 0.29, -0.108, 0.042, 0.011, 0.003, umber)
  } else if (k === 'moonveil') {
    // Repeat the eight-petalled flower from Mira's botanical print around the glaze.
    can(0, 0.028, 0, 0.178, 0.056, gold)
    can(0, 0.212, 0, 0.18, 0.344, enamel, 0.26, 32)
    can(0, 0.375, 0, 0.27, 0.026, gold, 0.27, 32)
    can(0, 0.411, 0, 0.275, 0.047, ivory, 0.275, 32)
    can(0, 0.435, 0, 0.236, 0.01, 0x49302c, 0.236, 32)
    for (let i = 0; i < 6; i++) {
      const a = (i * Math.PI) / 3
      const point = (x: number, y: number, r = 0.226): [number, number, number] => {
        const radius = r + 0.232 * y
        return [radius * Math.sin(a) + x * Math.cos(a), 0.223 + y, x * Math.sin(a) - radius * Math.cos(a)]
      }
      for (let j = 0; j < 8; j++) {
        const b = (j * Math.PI) / 4
        rod(point(0, 0), point(0.09 * Math.cos(b), 0.098 * Math.sin(b)), 0.012, ivory, 0.025, 7)
      }
      rod(point(0, 0), point(0, 0, 0.251), 0.033, gold)
    }
    if (worn) for (const s of sides) rod([s * 0.237, 0.43, -0.14], [s * 0.224, 0.398, -0.163], 0.008, umber)
  } else {
    box(0, 0.36, 0.056, 1.08, 0.72, 0.048, finish(worn ? 0x694e38 : 0x845936, 8))
    for (let i = 0; i < 5; i++) box(0, 0.078 + i * 0.14, 0.028, 1.035, 0.128, 0.022, enamel)
    for (const x of [-0.49, 0.49])
      for (const y of [0.06, 0.66]) rod([x, y, 0.025], [x, y, -0.006], 0.018, worn ? copper : silver)
    for (const x of [-0.224, 0.213]) {
      rod([x, 0.57, 0.023], [x, 0.57, -0.067], 0.02, gold)
      rod([x, 0.57, -0.067], [x, 0.612, -0.067], 0.012, gold)
    }
    // Trowel blade, ferrule and grip.
    g.loft(
      'y',
      [
        [-0.224, 0.075, -0.028, 0.014, 0.005],
        [-0.224, 0.25, -0.028, 0.098, 0.022],
        [-0.224, 0.29, -0.028, 0.088, 0.02],
        [-0.224, 0.315, -0.028, 0.021, 0.012],
      ],
      silver,
      1,
      0.32,
      12,
    )
    can(-0.224, 0.38, -0.028, 0.018, 0.17, copper)
    can(-0.224, 0.511, -0.028, 0.04, 0.162, finish(0xe3994c))
    for (const s of sides) {
      const x = 0.213 + s * 0.082
      rod([x, 0.592, -0.034], [0.213, 0.337, -0.034], 0.035, finish(red), 0.022)
      rod([0.213, 0.337, -0.034], [0.213 - s * 0.042, 0.103, -0.034], 0.04, silver, 0.004)
    }
    rod([0.213, 0.337, -0.015], [0.213, 0.337, -0.08], 0.031, gold)
    if (worn) box(0.282, 0.02, 0.016, 0.19, 0.027, 0.012, 0xa65e35)
  }
}
