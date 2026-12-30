import { black, charcoal, metal, silver, white, amber, cyan, jade, red, sides, type Studio } from './studio'

export function research(s: Studio) {
  const {
    k,
    w,
    h,
    d,
    a,
    box,
    soft,
    rod,
    spin,
    can,
    pad,
    display,
    screen,
    panel,
    diode,
    vents,
    dial,
    shell,
    frame,
    finish,
    g,
  } = s
  function keypad(x: number, y: number, z: number, W: number) {
    box(x, y + 0.015, z, W, 0.03, 0.206, black)
    for (let j = 0; j < 4; j++)
      for (let i = 0; i < 10; i++)
        box(
          x + (i - 4.5) * W * 0.095,
          y + 0.034,
          z + (j - 1.5) * 0.042,
          W * 0.083,
          0.008,
          0.032,
          i === 9 ? a : metal,
        )
  }
  function tripod(y: number, span: number) {
    for (let i = 0; i < 3; i++) {
      const angle = (i * Math.PI * 2) / 3
      const x = Math.sin(angle) * span,
        z = Math.cos(angle) * span
      rod([x, 0.021, z], [x * 0.5, y * 0.53, z * 0.5], 0.02, silver)
      rod([x * 0.545, y * 0.48, z * 0.545], [0, y, 0], 0.034, frame)
      rod([0, y * 0.58, 0], [x * 0.46, y * 0.58, z * 0.46], 0.012, black)
      can(x, 0.026, z, 0.044, 0.052, black)
    }
    can(0, y - 0.147, 0, 0.024, 0.331, silver)
    can(0, y, 0, 0.102, 0.114, black)
  }
  if (k === 'monitor') screen(0, 0, 0, w, h - 0.15, 0)
  else if (k === 'wallScreen') display(0, h / 2, 0, w, h, 1)
  else if (k === 'workstation' || k === 'labTable' || k === 'terrainTable') {
    const relief = k === 'terrainTable',
      height = relief ? 0.825 : k === 'labTable' ? h : 0.78
    for (const i of sides) {
      const x = (w / 2 - 0.156) * i
      box(x, 0.059, 0, 0.194, 0.118, d - 0.061, black)
      box(x, height / 2, 0, 0.138, height - 0.062, d - 0.329, frame)
      box(x, height * 0.36, -d / 2 + 0.16, 0.139, 0.054, 0.038, a)
    }
    box(0, height * 0.63, 0.179, w - 0.24, 0.18, 0.097, black)
    box(0, height - 0.066, 0, w, 0.11, d, charcoal)
    box(0, height - 0.016, 0, w - 0.024, 0.032, d - 0.022, shell)
    if (k === 'workstation') {
      for (const i of sides) screen(i * 0.456, height, 0.209, 0.884, 0.55, i === 1 ? 1 : 0)
      keypad(-0.23, height, -0.222, 0.565)
      pad(0.204, height + 0.026, -0.224, 0.087, 0.052, 0.139, metal)
      for (let j = 0; j < 7; j++)
        diode(0.546 + j * 0.044, height - 0.056, -d / 2, 0.028, j < 5 ? cyan : amber)
    } else if (relief) {
      box(0, 0.848, 0, 1.99, 0.065, 1.26, black)
      panel(0, 0.883, 0, 1.9, 1.19, 3, false, true)
      // Wire contours sit above the printed chart, forming a raised relief.
      const nx = 32,
        nz = 19,
        first = g.positions.length / 3
      for (let j = 0; j <= nz; j++)
        for (let i = 0; i <= nx; i++) {
          const u = i / nx,
            v = j / nz
          const lift =
            Math.sin(Math.PI * u) *
            Math.sin(Math.PI * v) *
            (0.5 + 0.27 * Math.sin(i * 0.58 + j * 0.64) + 0.21 * Math.cos(j * 0.93 - i * 0.21))
          g.vertex(
            [(u - 0.5) * 1.72, 0.902 + lift * 0.22, (v - 0.5) * 1.02],
            lift > 0.57 ? 0xa6eee8 : lift > 0.32 ? 0x448a82 : 0x274e57,
            0.32,
          )
          if (i && j) {
            const b = first + j * (nx + 1) + i
            g.indices.push(b - 1, b, b - nx - 1, b - nx - 1, b - nx - 2, b - 1)
          }
        }
      for (let i = 0; i < 4; i++) {
        const x = -0.54 + i * 0.35,
          z = Math.sin(i * 4) * 0.21
        rod([x, 0.92, z], [x, 1.115, z], 0.005, amber)
        can(x, 1.112, z, 0.022, 0.012, amber)
      }
      for (const i of sides) box(i * 0.994, 0.881, 0, 0.019, 0.026, 1.244, cyan, 0.81)
    }
  } else if (k === 'swivel') {
    for (let i = 0; i < 5; i++) {
      const x = Math.sin((i * 2 * Math.PI) / 5) * 0.296,
        z = Math.cos((i * 2 * Math.PI) / 5) * 0.296
      rod([0, 0.136, 0], [x, 0.091, z], 0.028, metal)
      s.wheel(x, 0.047, z, 0.045)
    }
    can(0, 0.241, 0, 0.046, 0.33, black)
    pad(0, 0.456, -0.023, 0.559, 0.147, 0.565, finish(0x40505a, 0.56))
    pad(0, 0.837, 0.227, 0.513, 0.639, 0.141, finish(0x36444d, 0.56), 0.049)
    pad(0, 1.077, 0.193, 0.324, 0.155, 0.151, finish(0x53666b, 0.56, true))
    for (const i of sides) {
      box(i * 0.289, 0.556, 0, 0.036, 0.24, 0.049, metal)
      soft(i * 0.29, 0.679, -0.028, 0.093, 0.056, 0.332, black)
    }
  } else if (k === 'server' || k === 'receiver') {
    const body = k === 'receiver' ? 0.31 : h
    soft(0, body / 2, 0, w, body, d - 0.043, frame)
    const n = k === 'server' ? 13 : 1
    for (let i = 0; i < n; i++) {
      const y = k === 'server' ? 0.135 + i * 0.15 : 0.155
      box(0, y, -d / 2 + 0.011, w - 0.06, 0.138, 0.037, black)
      vents(-w * 0.18, y, -d / 2 - 0.012, w * 0.4, 0.103, 5)
      for (let j = 0; j < 4; j++)
        diode(0.066 + j * 0.031, y + 0.023, -d / 2 - 0.012, 0.02, (i + j) % 7 === 0 ? amber : cyan)
      if (k === 'server') {
        box(0.132, y - 0.021, -d / 2 - 0.01, 0.146, 0.032, 0.017, metal)
        box(w * 0.38, y, -d / 2 - 0.016, 0.033, 0.098, 0.02, i % 4 === 0 ? a : metal)
      } else dial(0.191, 0.133, -d / 2 - 0.01, 0.05)
    }
    if (k === 'receiver') {
      box(-0.046, 0.255, -d / 2, 0.32, 0.049, 0.02, black)
      diode(-0.04, 0.257, -d / 2 - 0.014, 0.208)
      for (const i of sides) rod([i * 0.217, 0.29, 0.121], [i * 0.259, 0.52, 0.15], 0.009, black)
    }
  } else if (k === 'control' || k === 'radar') {
    const wall = k === 'control',
      y = wall ? 0.285 : 0.96,
      z = -d / 2
    if (!wall) {
      box(0, 0.393, 0.02, w - 0.27, 0.786, 0.586, frame)
      soft(0, 0.787, 0, w, 0.178, d, shell)
      keypad(-0.265, 0.877, -0.187, 0.524)
      can(0.32, 0.959, -0.19, 0.025, 0.199, black)
      can(0.32, 1.054, -0.19, 0.055, 0.071, a)
      display(0, 1.084, 0.208, 1.214, 0.386, 2)
    } else {
      soft(0, h / 2, 0.014, w, h, d - 0.03, frame)
      display(0, 0.652, -0.037, 0.569, 0.374, 0)
      for (let i = 0; i < 5; i++) {
        dial(-0.218 + i * 0.109, 0.369, z, 0.036)
        diode(-0.218 + i * 0.109, 0.247, z, 0.051, i === 3 ? amber : cyan)
      }
      for (let j = 0; j < 7; j++) box(-0.222 + j * 0.074, 0.139, z, 0.05, 0.074, 0.025, j === 0 ? a : black)
    }
    if (!wall) for (let j = 0; j < 9; j++) diode(0.165 + j * 0.046, y - 0.155, z, 0.023)
  } else if (k === 'telescope') {
    tripod(1.076, 0.579)
    rod([0, 1.034, 0], [0, 1.297, 0], 0.073, metal)
    const at = (t: number): [number, number, number] => [0, 1.28 - t * 0.41, t]
    rod(at(-0.561), at(0.46), 0.155, shell, 0.106, 28)
    for (const v of [-0.532, -0.161, 0.08, 0.338])
      rod(at(v - 0.028), at(v + 0.028), 0.137 - v * 0.05, black, 0.137 - v * 0.05, 26)
    rod(at(-0.576), at(-0.543), 0.172, charcoal, 0.172, 26)
    rod(at(-0.581), at(-0.58), 0.126, jade, 0.126, 26)
    rod(at(0.46), at(0.661), 0.044, black)
    rod([0.144, 1.422, 0.021], [0.144, 1.271, 0.392], 0.031, silver)
    dial(0.11, 1.232, 0, 0.039)
  } else if (k === 'dish') {
    tripod(0.945, 0.74)
    can(0, 1, 0, 0.077, 0.318, silver)
    // Parabolic reflector tilted towards the horizon.
    const at = (r: number, t: number, dist: number): [number, number, number] => [
      r * Math.cos(t),
      1.339 + r * Math.sin(t) * 0.834 + dist * 0.55,
      0.267 + r * Math.sin(t) * 0.55 - dist * 0.834,
    ]
    g.rings(
      Array.from({ length: 10 }, (_, i) =>
        Array.from({ length: 44 }, (_, j) => at(0.09 * i, (j / 22) * Math.PI, 0.0032 * i * i)),
      ),
      shell.color,
      shell.code,
      false,
    )
    for (let i = 0; i < 12; i++) {
      const t = (i * Math.PI) / 6
      rod(at(0.02, t, -0.028), at(0.806, t, 0.231), 0.018, metal)
      if (i % 4 === 0) rod(at(0.708, t, 0.201), at(0, 0, 0.849), 0.011, silver)
    }
    rod(at(0, 0, 0.78), at(0, 0, 0.955), 0.079, a)
  } else if (k === 'aerial' || k === 'weather') {
    tripod(0.79, 0.412)
    can(0, h / 2, 0, 0.046, h - 0.051, metal, 0.02)
    for (const y of [0.91, 1.97]) can(0, y, 0, 0.057, 0.089, a)
    if (k === 'aerial') {
      for (let i = 0; i < 8; i++) box(0, 2.03 + i * 0.232, 0, 0.83 - 0.066 * i, 0.03, 0.03, silver)
      can(0, 3.851, 0, 0.039, 0.098, red)
    } else {
      box(0, 2.12, 0, 1.134, 0.037, 0.032, frame)
      for (let i = 0; i < 6; i++) can(0.438, 2.1 + i * 0.055, 0, 0.128, 0.037, white, 0.091)
      can(-0.424, 2.179, 0, 0.027, 0.23, black)
      box(-0.424, 2.302, 0.064, 0.039, 0.136, 0.248, a)
      for (let i = 0; i < 3; i++) {
        const x = 0.302 * Math.cos((i * Math.PI * 2) / 3),
          z = 0.302 * Math.sin((i * Math.PI * 2) / 3)
        rod([0, 2.551, 0], [x, 2.551, z], 0.012, metal)
        spin(
          x,
          2.498,
          z,
          [
            [0, 0.016],
            [0.018, 0.064],
            [0.104, 0.085],
          ],
          black,
        )
      }
    }
  } else if (k === 'microscope') {
    soft(0, 0.033, 0, 0.257, 0.066, 0.32, shell)
    rod([0, 0.057, 0.109], [0, 0.293, 0.057], 0.034, frame)
    box(0, 0.147, -0.027, 0.206, 0.027, 0.152, black)
    rod([0, 0.236, -0.064], [0, 0.379, 0.039], 0.045, white)
    rod([0, 0.344, 0.013], [0, 0.403, 0.08], 0.024, black)
    box(0, 0.275, 0.003, 0.114, 0.075, 0.205, shell)
    can(0, 0.218, -0.059, 0.02, 0.079, silver)
    dial(0.071, 0.104, 0.076, 0.042)
  } else if (k === 'centrifuge') {
    soft(0, 0.133, 0, w, 0.266, d, shell)
    spin(
      0,
      0.262,
      0,
      [
        [0, 0.248],
        [0.052, 0.231],
        [0.074, 0.163],
      ],
      frame,
    )
    can(0, 0.338, 0, 0.153, 0.006, black)
    dial(0.163, 0.121, -0.247, 0.052)
    diode(-0.106, 0.131, -0.266, 0.185)
  } else if (k === 'samples') {
    box(0, 0.017, 0, w, 0.031, d, frame)
    box(0, 0.11, 0, w, 0.022, d, silver)
    for (let j = 0; j < 5; j++)
      for (const i of sides) {
        const x = (j - 2) * 0.071
        can(x, 0.11, i * 0.038, 0.022, 0.163, j % 2 ? amber : jade)
        can(x, 0.201, i * 0.038, 0.025, 0.037, j === 1 ? red : white)
      }
  } else {
    soft(0, 0.082, 0, w, 0.164, d, frame)
    for (const i of sides) for (const j of sides) box(i * 0.31, 0.424, j * 0.285, 0.045, 0.562, 0.045, black)
    box(0, 0.692, 0, w, 0.056, d, shell)
    box(0, 0.22, 0, 0.554, 0.037, 0.506, silver)
    box(0, 0.533, 0, 0.604, 0.039, 0.055, metal)
    soft(0.061, 0.475, 0, 0.156, 0.127, 0.16, black)
    can(0.061, 0.392, 0, 0.012, 0.054, amber, 0.028)
    can(0.062, 0.281, 0, 0.11, 0.099, a, 0.059)
    panel(0, 0.079, -0.321, 0.224, 0.087, 2)
  }
}
