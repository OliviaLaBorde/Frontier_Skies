import { charcoal, silver, copper, ivory, umber, red, sides, type Studio } from './studio'
import { originalId, isDesign } from '../../living/discoveries'

export function discovery({ g, k, id, box, rod, can, finish }: Studio) {
  if (!isDesign(k)) return
  const worn = id === originalId(k)
  const enamel = finish(0x16847f)
  const gold = 0xf5b756
  if (k === 'toyEngine') {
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
