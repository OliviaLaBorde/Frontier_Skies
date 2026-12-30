import {
  black,
  charcoal,
  metal,
  silver,
  ivory,
  white,
  umber,
  red,
  jade,
  amber,
  moss,
  ocean,
  sides,
  type Studio,
} from './studio'
export function personal(s: Studio) {
  const { k, w, h, d, a, box, soft, spin, can, rod, pad, panel, frame, shell, finish } = s
  function handle(x: number, y: number, z: number, r: number) {
    for (let i = 0; i < 10; i++) {
      const at = (u: number): [number, number, number] => [x + r * Math.sin(u), y + r * Math.cos(u), z]
      rod(at((i * Math.PI) / 10), at(((i + 1) * Math.PI) / 10), 0.006, shell, 0.006, 7)
    }
  }
  if (k === 'mug') {
    spin(
      -0.015,
      0,
      0,
      [
        [0, 0.04],
        [0.01, 0.048],
        [0.108, 0.051],
        [0.11, 0.048],
        [0.082, 0.045],
      ],
      shell,
    )
    can(-0.015, 0.108, 0, 0.052, 0.005, charcoal)
    can(-0.015, 0.111, 0, 0.046, 0.004, umber)
    handle(0.03, 0.064, 0, 0.038)
    box(-0.016, 0.057, -0.049, 0.034, 0.025, 0.003, a)
  } else if (k === 'flask' || k === 'bottle') {
    const r = w * 0.49
    spin(
      0,
      0,
      0,
      [
        [0, r * 0.9],
        [0.012, r],
        [h - 0.065, r],
        [h - 0.045, r * 0.58],
        [h - 0.014, r * 0.58],
      ],
      k === 'flask' ? frame : finish(jade),
    )
    can(0, h - 0.018, 0, r * (k === 'flask' ? 1 : 0.72), 0.036, black)
    can(0, h * 0.27, 0, w / 2, h * 0.27, k === 'flask' ? charcoal : ivory)
    can(0, h * 0.39, 0, w * 0.507, 0.008, a)
  } else if (k === 'book') {
    box(0, 0.018, 0, 0.176, 0.026, 0.241, ivory)
    for (const y of [0.003, 0.033]) box(0, y, 0, w, 0.006, d, finish(ocean))
    box(-0.085, 0.018, 0, 0.013, 0.036, d, black)
    box(0, 0.037, 0.035, 0.112, 0.002, 0.05, ivory)
    box(0.06, 0.037, 0, 0.009, 0.002, 0.252, a)
  } else if (k === 'volumes') {
    for (let i = 0; i < 8; i++) {
      const H = 0.212 + ((i * 47) % 91) * 0.001
      const x = (i - 3.5) * 0.047
      box(x, H / 2, 0, 0.045, H, 0.219, [ocean, red, ivory, moss, amber, metal, a, umber][i])
      for (const y of [0.024, H - 0.019]) box(x, y, -0.11, 0.043, 0.005, 0.003, ivory)
      box(x, H * 0.695, -0.111, 0.023, 0.053, 0.003, i === 2 ? black : ivory)
    }
  } else if (k === 'atlas') {
    box(0, 0.005, 0, w, 0.009, d, ivory)
    panel(0, 0.01, 0, w - 0.014, d - 0.015, 3, false, true)
    for (let j = 1; j < 4; j++) box((j - 2) * 0.152, 0.011, 0, 0.003, 0.002, 0.349, ivory)
  } else if (k === 'pack') {
    pad(0, 0.301, 0.036, 0.428, 0.603, 0.263, finish(moss, 0.56))
    pad(0, 0.204, -0.078, 0.358, 0.326, 0.189, finish(0x475247, 0.56, true))
    pad(0, 0.541, -0.003, 0.429, 0.178, 0.312, finish(moss, 0.56))
    for (const j of sides) {
      box(j * 0.103, 0.452, -0.156, 0.03, 0.276, 0.012, charcoal)
      soft(j * 0.103, 0.381, -0.157, 0.049, 0.074, 0.03, black)
      box(j * 0.103, 0.378, -0.174, 0.034, 0.017, 0.009, a)
    }
    for (let j = 0; j < 3; j++) box(0, 0.111 + 0.053 * j, -0.169, 0.295, 0.021, 0.013, charcoal)
  } else if (k === 'helmet') {
    spin(
      0,
      0,
      0.011,
      [
        [0, 0.103],
        [0.036, 0.144],
        [0.119, 0.161],
        [0.205, 0.154],
        [0.255, 0.143],
        [0.3, 0.103],
        [0.325, 0.048],
        [0.33, 0.009],
      ],
      shell,
      0,
      30,
    )
    pad(0, 0.171, -0.069, 0.296, 0.161, 0.214, { color: 0x142c38, code: 0.32 })
    for (const j of sides) {
      rod([j * 0.125, 0.136, 0], [j * 0.169, 0.136, 0], 0.073, black, 0.07, 18)
      rod([j * 0.168, 0.136, 0], [j * 0.171, 0.136, 0], 0.05, metal, 0.05, 18)
    }
    box(0, 0.056, -0.14, 0.136, 0.031, 0.036, black)
    box(0, 0.28, -0.098, 0.111, 0.012, 0.027, a)
  } else if (k === 'toolbox' || k === 'case' || k === 'medkit') {
    const first = k === 'medkit'
    soft(0, h * 0.47, 0, w, h * 0.92, d - 0.022, first ? white : k === 'toolbox' ? finish(red) : frame)
    box(0, h * 0.71, 0, w + 0.002, 0.014, d - 0.012, black)
    box(0, h - 0.021, 0, w * 0.368, 0.031, 0.061, charcoal)
    for (const j of sides) {
      soft(j * w * 0.326, h * 0.674, -d / 2 + 0.012, w * 0.1, 0.073, 0.022, silver)
      box(j * w * 0.326, h * 0.661, -d / 2, 0.026, 0.026, 0.01, black)
      box(j * w * 0.409, h * 0.348, -d / 2 + 0.004, 0.027, h * 0.554, 0.021, metal)
    }
    if (first) {
      box(0, 0.124, -0.076, 0.122, 0.045, 0.011, red)
      box(0, 0.124, -0.076, 0.045, 0.122, 0.012, red)
    } else panel(0, 0.104, -d / 2 + 0.006, w * 0.35, 0.075, 7, false)
  } else if (k === 'wrench') {
    box(0, 0.011, 0, 0.029, 0.018, 0.25, silver, 0.32)
    for (const t of sides) {
      rod([0, 0.002, 0.106 * t], [0, 0.022, 0.106 * t], 0.038, silver, 0.038, 6)
      rod([0, 0.022, 0.106 * t], [0, 0.024, 0.106 * t], 0.022, charcoal, 0.022, 6)
    }
    box(0, 0.021, 0, 0.018, 0.003, 0.12, metal)
  } else if (k === 'hammer') {
    rod([0, 0.021, -0.155], [0, 0.021, 0.104], 0.019, umber, 0.014)
    rod([-0.079, 0.023, 0.113], [0.079, 0.023, 0.113], 0.023, metal, 0.015)
    rod([0.043, 0.023, 0.116], [0.073, 0.023, 0.154], 0.013, silver, 0.008)
    rod([0, 0.02, -0.156], [0, 0.02, -0.05], 0.021, black)
  } else if (k === 'powerDrill') {
    soft(0.049, 0.024, 0, 0.114, 0.046, 0.084, black)
    rod([0.04, 0.034, 0], [0.068, 0.185, 0], 0.028, a)
    rod([-0.043, 0.198, 0], [0.112, 0.198, 0], 0.043, a, 0.036)
    rod([-0.047, 0.198, 0], [-0.093, 0.198, 0], 0.039, black, 0.023)
    rod([-0.094, 0.198, 0], [-0.119, 0.198, 0], 0.008, silver)
    box(0.041, 0.123, 0, 0.032, 0.023, 0.048, black)
  } else if (k === 'binoculars') {
    box(0, 0.04, 0, 0.112, 0.043, 0.136, metal)
    for (const t of sides) {
      rod([t * 0.048, 0.042, -0.094], [t * 0.048, 0.042, 0.056], 0.042, black, 0.033)
      rod([t * 0.048, 0.042, 0.056], [t * 0.048, 0.042, 0.095], 0.026, metal)
      rod([t * 0.048, 0.042, -0.096], [t * 0.048, 0.042, -0.095], 0.032, jade)
    }
  } else if (k === 'camera') {
    soft(0, 0.052, 0.041, w, 0.104, 0.076, black)
    soft(0.064, 0.058, 0.011, 0.046, 0.103, 0.068, frame)
    rod([-0.017, 0.054, 0.021], [-0.017, 0.054, -0.071], 0.052, charcoal)
    rod([-0.017, 0.054, -0.07], [-0.017, 0.054, -0.076], 0.04, jade)
    can(0.062, 0.11, 0.03, 0.018, 0.017, silver)
  } else if (k === 'tablet') {
    soft(0, 0.013, 0, w, 0.026, d, black)
    panel(0, 0.0141 + 0.012, 0, w - 0.023, d - 0.022, 2, true, true)
  } else {
    for (const i of sides) {
      pad(i * 0.088, 0.083, 0, 0.055, 0.158, 0.127, black)
      box(i * 0.104, 0.086, -0.003, 0.023, 0.066, 0.084, a)
    }
    for (let i = 0; i < 14; i++) {
      const at = (t: number): [number, number, number] => [
        0.101 * Math.cos(t),
        0.114 + 0.137 * Math.sin(t),
        0,
      ]
      rod(at((i * Math.PI) / 14), at(((i + 1) * Math.PI) / 14), 0.012, charcoal)
    }
  }
}
