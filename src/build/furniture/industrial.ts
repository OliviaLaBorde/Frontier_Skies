import {
  black,
  charcoal,
  metal,
  white,
  silver,
  copper,
  jade,
  red,
  amber,
  cyan,
  sides,
  type Studio,
} from './studio'
export function industrial(s: Studio) {
  const {
    k,
    w,
    h,
    d,
    a,
    box,
    rod,
    can,
    spin,
    soft,
    legs,
    frame,
    timber,
    shell,
    drawer,
    vents,
    diode,
    panel,
    dial,
    wheel,
  } = s
  const front = -d / 2
  function door(x: number, y: number, W: number, H: number) {
    box(x, y, front + 0.033, W - 0.012, H - 0.02, 0.052, frame)
    vents(x, y + H * 0.34, front, W * 0.72, 0.184)
    box(x - W * 0.24, y, front - 0.014, 0.034, 0.212, 0.039, black)
    box(x, y + H * 0.217, front - 0.002, 0.11, 0.045, 0.012, white)
    box(x, y - H * 0.401, front, W - 0.02, 0.039, 0.015, a)
  }
  if (k === 'workbench') {
    legs(w / 2 - 0.082, 0.328, 0.834, frame)
    box(0, 0.866, 0, w, 0.108, d, timber)
    box(0, 0.192, 0, w - 0.212, 0.048, d - 0.088, frame)
    box(0, 0.699, 0, w - 0.218, 0.204, d - 0.048, charcoal)
    for (const i of [-1, 0, 1]) drawer(0.596 * i, 0.698, front + 0.026, 0.591, 0.199, i === 0 ? a : metal)
    for (const i of sides) box(i * (w / 2 - 0.043), 0.865, 0, 0.087, 0.11, d + 0.007, black)
  } else if (k === 'pegboard') {
    box(0, h / 2, 0.039, w, h, 0.052, frame)
    for (let i = 0; i < 19; i++) box((i - 9) * 0.097, h / 2, 0.006, 0.009, h - 0.069, 0.012, charcoal)
    for (const y of [0.067, 0.6, 1.011]) box(0, y, -0.008, w, 0.041, 0.03, black)
    for (let j = 0; j < 9; j++) {
      const x = -0.832 + j * 0.136,
        H = 0.363 - j * 0.021
      box(x, 0.849 - H / 2, -0.043, 0.03, H, 0.021, silver, 0.32)
      for (const y of [0.849, 0.849 - H]) dial(x, y, -0.029, 0.042 - j * 0.0019)
    }
    for (let j = 0; j < 7; j++) {
      const x = -0.785 + j * 0.122
      can(x, 0.218, -0.04, 0.024, 0.174, j % 3 ? a : charcoal)
      can(x, 0.381, -0.04, 0.009, 0.173, silver)
    }
    for (const i of sides) {
      box(0.36 + i * 0.164, 0.276, -0.044, 0.054, 0.309, 0.049, black)
      box(0.36 + i * 0.164, 0.441, -0.043, 0.22, 0.062, 0.058, silver)
    }
    panel(0.656, 0.792, -0.024, 0.467, 0.248, 7, false)
  } else if (k === 'vise') {
    can(0, 0.038, 0, 0.136, 0.076, black)
    box(0, 0.118, 0, 0.34, 0.111, 0.128, frame)
    for (const i of sides) {
      box(i * 0.094, 0.19, 0, 0.089, 0.142, 0.202, frame)
      box(i * 0.066, 0.248, 0, 0.039, 0.044, 0.231, silver)
    }
    rod([0.167, 0.054, -0.118], [0.167, 0.16, 0.111], 0.012, silver)
  } else if (k === 'drillPress') {
    soft(0, 0.081, 0, w, 0.161, d, charcoal)
    can(0, 0.935, 0.266, 0.079, 1.582, silver)
    soft(0, 1.666, 0, 0.469, 0.368, d, frame)
    vents(0, 1.694, front, 0.315, 0.121)
    can(0, 1.39, -0.218, 0.089, 0.205, black, 0.123)
    can(0, 1.193, -0.218, 0.012, 0.19, silver)
    box(0, 0.935, 0, 0.532, 0.087, 0.711, metal)
    for (let i = -2; i <= 2; i++) box(i * 0.083, 0.979, -0.101, 0.017, 0.004, 0.42, black)
    rod([0.219, 1.573, -0.207], [0.321, 1.283, -0.264], 0.023, silver)
    can(0.321, 1.271, -0.264, 0.041, 0.071, a)
  } else if (k === 'trolley') {
    for (const i of sides) for (const j of sides) wheel(0.392 * i, 0.073, 0.192 * j, 0.074)
    soft(0, 0.531, 0, w, 0.78, d - 0.049, frame)
    box(0, 0.938, 0, w, 0.044, d, black)
    for (let i = 0; i < 6; i++) drawer(0, 0.222 + i * 0.123, front + 0.019, 0.901, 0.122, i === 5 ? a : metal)
  } else if (k === 'locker') {
    box(0, 1, 0.027, w, h, d - 0.068, black)
    for (let i = -1; i <= 1; i++) door(0.408 * i, 1, 0.406, 1.97)
  } else if (k === 'rack') {
    for (const x of sides) for (const z of sides) box(x * 1.017, h / 2, z * 0.34, 0.046, h, 0.06, frame)
    for (const y of [0.14, 0.82, 1.5, 2.2]) {
      box(0, y - 0.022, 0, w, 0.044, d, metal)
      box(0, y - 0.029, front, 0.2 + w - 0.26, 0.043, 0.019, a)
      for (const i of [-1, 0, 1]) box(i * 0.71, y - 0.026, front - 0.011, 0.113, 0.03, 0.01, white)
    }
    for (const i of sides)
      rod([-0.98, i > 0 ? 0.16 : 2.139, 0.352], [0.98, i > 0 ? 2.139 : 0.16, 0.352], 0.016, charcoal)
  } else if (k === 'crate' || k === 'bin' || k === 'freight') {
    const large = k === 'freight',
      r = large ? 0.11 : w * 0.057
    soft(0, h / 2, 0, w - 0.043, h - 0.041, d - 0.049, k === 'bin' ? shell : frame)
    for (const i of sides)
      for (const j of sides) {
        box((i * (w - r)) / 2, h / 2, (j * (d - r)) / 2, r, h, r, black)
        box((i * (w - r)) / 2, ((h - r) / 2) * j + h / 2, 0, r, r, d, a)
        box(0, h / 2 + (i * (h - r)) / 2, (j * (d - r)) / 2, w, r, r, charcoal)
      }
    for (let i = 0; i < (large ? 17 : 6); i++) {
      const x = ((i + 0.5) / (large ? 17 : 6) - 0.5) * (w - r * 3)
      for (const j of sides) box(x, h / 2, j * (d / 2 - 0.022), r * 0.63, h - 2 * r, 0.034, metal)
    }
    panel(0, h * 0.61, front - 0.003, w * 0.397, w * 0.19, 7, false)
    for (const j of sides) box(w * 0.31 * j, h * 0.5, front, 0.046, h * 0.56, 0.017, black)
    if (large)
      for (const j of sides) for (const i of sides) box(j * 1.637, 1.09, i * 0.442, 0.047, 1.96, 0.832, frame)
  } else if (k === 'barrel' || k === 'tank') {
    const r = w * 0.48
    spin(
      0,
      0,
      0,
      [
        [0, r * 0.86],
        [0.06, r],
        [h - 0.13, r],
        [h - 0.043, r * 0.74],
      ],
      frame,
      0,
      32,
    )
    for (const v of [0.07, 0.318, 0.697, 0.935]) can(0, h * v, 0, w * 0.5, 0.04, black, w * 0.5, 32)
    can(0, h * 0.605, 0, r + 0.004, h * 0.097, a, r + 0.004, 32)
    can(0, h - 0.023, 0, r * 0.73, 0.044, metal)
    if (k === 'tank') {
      box(0, 1.13, -0.66, 0.31, 0.417, 0.065, black)
      dial(0, 1.191, -0.686, 0.104)
      for (const i of sides) can(0.342 * i, 1.217, -0.585, 0.035, 1.725, copper)
      rod([-0.34, 2.071, -0.581], [0.34, 2.071, -0.581], 0.034, copper)
    }
  } else if (k === 'generator' || k === 'battery') {
    soft(0, h / 2, 0, w - 0.079, h - 0.073, d - 0.086, frame)
    legs(w / 2 - 0.036, d / 2 - 0.037, h, black)
    for (const y of [0.04, h - 0.04]) box(0, y, 0, w, 0.08, d, charcoal)
    if (k === 'generator') {
      vents(-0.413, 0.658, front + 0.009, 0.83, 0.958, 16)
      box(0.388, 0.704, front + 0.03, 0.678, 0.925, 0.064, charcoal)
      panel(0.386, 0.913, front - 0.007, 0.529, 0.281, 7, false)
      for (let i = 0; i < 3; i++) dial(0.191 + i * 0.194, 0.504, front, 0.062)
      diode(0.398, 0.659, front, 0.38)
    } else
      for (let i = 0; i < 4; i++) {
        const y = 0.21 + i * 0.246
        soft(0, y, front + 0.023, 1.081, 0.205, 0.079, black)
        for (let j = 0; j < 7; j++)
          diode(-0.381 + j * 0.083, y, front - 0.021, 0.059, j < i + 4 ? cyan : metal)
        box(0.392, y, front - 0.022, 0.147, 0.082, 0.039, a)
      }
  } else if (k === 'compressor') {
    for (const i of sides) wheel(i * 0.532, 0.138, 0.114, 0.138)
    rod([-0.627, 0.456, 0], [0.627, 0.456, 0], 0.302, frame, 0.302, 24)
    for (const i of sides) rod([i * 0.623, 0.456, 0], [i * 0.752, 0.456, 0], 0.301, metal, 0.234, 24)
    soft(0.104, 0.879, 0, 0.76, 0.35, 0.42, black)
    vents(0.133, 0.883, -0.212, 0.58, 0.23, 8)
    dial(-0.422, 0.847, -0.104, 0.093)
    rod([-0.405, 0.758, 0], [0.329, 0.845, 0.12], 0.041, copper)
  } else if (k === 'fan') {
    box(0, h / 2, 0.038, w, h, 0.123, frame)
    rod([0, h / 2, 0], [0, h / 2, -0.047], 0.47, black, 0.47, 36)
    for (let j = 0; j < 8; j++) {
      const t = (j * Math.PI) / 4
      rod([0, h / 2, -0.057], [0.35 * Math.cos(t), h / 2 + 0.35 * Math.sin(t), -0.057], 0.025, metal, 0.092)
    }
    for (let i = -5; i <= 5; i++) box(i * 0.081, 0.526, -0.101, 0.015, 0.926, 0.012, silver)
    dial(0, 0.525, -0.076, 0.116)
  } else if (k === 'vent') {
    box(0, h / 2, 0.007, w, h, 0.068, frame)
    vents(0, h / 2, -0.032, 1.157, 0.37, 9)
  } else if (k === 'pipes' || k === 'cableTray') {
    for (const j of [-0.887, 0, 0.887]) box(j, h / 2, d * 0.27, 0.056, h, 0.147, metal)
    const n = k === 'pipes' ? 3 : 7
    for (let i = 0; i < n; i++) {
      const y = (h * (i + 0.5)) / n,
        r = n === 3 ? 0.069 : 0.017
      rod([-1, y, -0.059], [1, y, -0.059], r, [copper, jade, silver, red, amber, black, metal][i])
      for (const x of [-0.887, 0, 0.887])
        rod([x - 0.026, y, -0.059], [x + 0.026, y, -0.059], r + 0.009, black)
    }
    if (n === 7) box(0, 0.018, 0, w, 0.035, d, frame)
  } else {
    for (const j of sides) rod([0, 0.36, j * 0.207], [0, 0.36, j * 0.252], 0.36, frame, 0.36, 32)
    for (let i = 0; i < 11; i++)
      rod(
        [0, 0.36, -0.206 + i * 0.037],
        [0, 0.36, -0.173 + i * 0.037],
        0.287,
        i % 2 ? black : charcoal,
        0.287,
        28,
      )
    dial(0, 0.36, -0.239, 0.108)
    for (let j = 0; j < 5; j++)
      dial(Math.cos(j * 1.257) * 0.237, 0.36 + Math.sin(j * 1.257) * 0.237, -0.224, 0.03)
  }
}
