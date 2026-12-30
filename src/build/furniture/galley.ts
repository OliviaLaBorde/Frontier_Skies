import { black, charcoal, metal, silver, white, cyan, red, sides, type Studio } from './studio'
export function galley(s: Studio) {
  const {
    k,
    w,
    d,
    h,
    a,
    box,
    rod,
    can,
    soft,
    pad,
    drawer,
    vents,
    dial,
    diode,
    shell,
    frame,
    timber,
    finish,
    g,
  } = s
  const face = -d / 2
  const porcelain = finish(0xf3ede1, 14, true)
  if (k === 'fridge') {
    soft(0, h * 0.5, 0.018, w, h, d - 0.036, frame)
    for (const j of sides) {
      soft(0.211 * j, 1.302, face + 0.045, 0.415, 1.315, 0.083, shell)
      box(0.057 * j, 1.15, face - 0.005, 0.023, 0.657, 0.041, charcoal)
    }
    drawer(0, 0.354, face + 0.015, w - 0.026, 0.534, shell)
    box(-0.238, 1.255, face - 0.001, 0.223, 0.285, 0.012, black)
    diode(-0.238, 1.333, face - 0.011, 0.124, cyan)
    vents(0, 0.047, face + 0.021, w - 0.073, 0.066, 4)
  } else if (k === 'range' || k === 'microwave') {
    const small = k === 'microwave',
      W = small ? 0.392 : 0.668,
      H = small ? 0.219 : 0.53
    soft(0, h / 2, 0.016, w, h - 0.016, d - 0.032, frame)
    const x = small ? -0.058 : 0,
      y = small ? 0.167 : 0.366
    box(x, y, face + 0.02, W, H, 0.043, black)
    box(x, y, face - 0.003, W - 0.049, H - 0.065, 0.009, 0x243943, 0.32)
    for (let i = 0; i < 6; i++) box(x, y - H * 0.27 + i * 0.011, face - 0.009, W - 0.103, 0.003, 0.003, metal)
    if (!small) {
      box(0, 0.912, 0, w - 0.025, 0.016, d - 0.028, black)
      for (const i of sides)
        for (const j of sides) {
          can(i * 0.185, 0.92, j * 0.144, 0.12, 0.005, silver)
          can(i * 0.185, 0.924, j * 0.144, 0.112, 0.004, charcoal)
          can(i * 0.185, 0.926, j * 0.144, 0.068, 0.003, black)
        }
      box(0, 0.704, face, 0.656, 0.044, 0.063, silver, 0.32)
      for (const i of [-3, -2, 2, 3]) dial(i * 0.1, 0.802, face + 0.021, 0.036)
      diode(0, 0.8, face, 0.141)
    } else {
      dial(0.212, 0.102, face + 0.024, 0.039)
      diode(0.215, 0.248, face + 0.019, 0.085)
      box(0.16, 0.17, face, 0.021, 0.173, 0.032, white)
    }
  } else if (k === 'brewer') {
    soft(0, 0.22, 0.089, w, 0.44, 0.196, frame)
    soft(0, 0.356, -0.06, w, 0.154, 0.251, black)
    box(0, 0.026, 0, w, 0.052, d, silver, 0.32)
    for (let i = -4; i <= 4; i++) box(0.028 * i, 0.056, -0.107, 0.013, 0.01, 0.124, black)
    can(0, 0.26, -0.102, 0.058, 0.04, silver)
    can(0, 0.226, -0.102, 0.012, 0.04, charcoal)
    for (const i of sides) dial(i * 0.101, 0.36, -0.18, 0.024)
    diode(0, 0.37, -0.185, 0.067)
    can(0, 0.12, -0.102, 0.045, 0.12, white, 0.06)
    can(0, 0.181, -0.102, 0.053, 0.002, 0x513421)
  } else if (k === 'shower') {
    soft(0, 0.048, 0, w, 0.096, d, porcelain)
    box(0, 1.1, 0.497, w, 2, 0.051, porcelain)
    for (const t of sides) {
      for (const u of sides) box(t * 0.504, h / 2, u * 0.5, 0.038, h, 0.041, metal)
      for (const y of [0.103, 2.09]) box(t * 0.5, y, 0, 0.03, 0.054, d, metal)
      for (let i = 0; i < 2; i++) {
        const z = i * 0.5 - 0.5
        g.quad(
          [t * 0.5, 0.12, z],
          [t * 0.5, 2.09, z],
          [t * 0.5, 2.09, z + 0.5],
          [t * 0.5, 0.12, z + 0.5],
          0x89c0cc,
          0.61,
        )
      }
    }
    rod([0, 0.807, 0.411], [0, 1.986, 0.411], 0.022, silver)
    rod([0, 1.98, 0.411], [0, 1.98, 0.144], 0.018, silver)
    can(0, 1.958, 0.144, 0.13, 0.047, charcoal, 0.057)
    dial(0, 0.922, 0.413, 0.064)
    can(0, 0.098, 0, 0.055, 0.01, silver)
  } else if (k === 'toilet') {
    soft(0, 0.548, 0.251, 0.438, 0.568, 0.22, shell)
    s.spin(
      0,
      0,
      -0.057,
      [
        [0, 0.18],
        [0.203, 0.139],
        [0.339, 0.224],
        [0.392, 0.227],
      ],
      shell,
    )
    pad(0, 0.423, -0.08, 0.48, 0.07, 0.58, white)
    can(0, 0.832, 0.251, 0.036, 0.008, silver)
  } else if (k === 'towel') {
    for (const t of sides) rod([t * 0.349, 0.59, 0], [t * 0.349, 0.59, 0.074], 0.021, silver)
    rod([-0.359, 0.59, 0], [0.359, 0.59, 0], 0.018, silver)
    pad(0, 0.33, -0.018, 0.55, 0.63, 0.087, s.fabric)
    for (const i of [0, 1, 2]) box(0, 0.08 + i * 0.023, -0.062, 0.535, 0.009, 0.008, a)
  } else if (k === 'cupboards') {
    box(0, h / 2, 0.025, w, h, d - 0.05, black)
    for (const t of sides) {
      box(t * 0.3, h / 2, face + 0.03, 0.588, h - 0.02, 0.058, timber)
      box(t * 0.079, 0.073, face, 0.096, 0.016, 0.032, silver)
    }
  } else {
    const sink = k === 'sink' || k === 'vanity',
      top = k === 'island' ? 0.94 : 0.92
    box(0, 0.064, 0, w - 0.121, 0.128, d - 0.126, black)
    box(0, 0.477, 0.017, w - 0.036, 0.731, d - 0.1, charcoal)
    const n = k === 'island' ? 4 : 2,
      W = (w - 0.06) / n
    for (let i = 0; i < n; i++) {
      const x = (i - (n - 1) / 2) * W
      if (i === 0 && !sink)
        for (let j = 0; j < 3; j++) drawer(x, 0.237 + j * 0.24, face + 0.035, W, 0.24, timber)
      else drawer(x, 0.48, face + 0.035, W, 0.724, k === 'vanity' ? shell : timber)
    }
    box(0, top - 0.043, 0, w, 0.086, d, porcelain)
    if (sink) {
      box(0, top + 0.004, -0.03, 0.648, 0.012, 0.388, silver, 0.32)
      soft(0, top + 0.01, -0.03, 0.613, 0.017, 0.356, metal)
      can(0, top + 0.02, -0.03, 0.04, 0.005, black)
      rod([0, top, 0.217], [0, h - 0.02, 0.217], 0.019, silver)
      rod([0, h - 0.02, 0.217], [0, h - 0.02, 0.011], 0.019, silver)
      can(0, h - 0.043, 0.011, 0.022, 0.056, silver)
      for (const t of sides) can(t * 0.112, top + 0.038, 0.221, 0.03, 0.076, t > 0 ? red : cyan)
    }
  }
}
