import type { Point } from '../../render/geometry'
import { black, charcoal, silver, sides, type Paint, type Studio } from './studio'
import { ruleUV, plateUV, spanners } from './workshopPrints'

const iron = 0x34434b,
  zinc = 0x687980
const uv = (rect: number[]) => rect.map((n) => n / 1024)
// Negative solid finish IDs are private to the packed workshop map (outpost.frag).
const timber = -1,
  board = -2,
  drawer = -3,
  cast = -4,
  steel = -5,
  powder = -6,
  grip = -7
const knurl = -8
const rubber = { color: 0x131a1f, code: grip }
const woodUV = [8, 8, 1008, 428],
  boardUV = [8, 520, 624, 332]

// Lay out the existing UV stream before static cells bake in placement.
// Dedicated faces sample padded islands. Small hardware shares repeating
// swatches in local metres, with a skew so even end caps pick up grain.
export function workshop(s: Studio) {
  const { g, k } = s
  const first = g.positions.length / 3
  if (k === 'workbench') workbench(s)
  else if (k === 'pegboard') toolBoard(s)
  else vise(s)
  for (let i = first; i < g.positions.length / 3; i++) {
    const j = i * 4,
      x = g.positions[i * 3],
      y = g.positions[i * 3 + 1],
      z = g.positions[i * 3 + 2]
    let id = g.colors[j + 3]
    if (id === 0) id = powder
    if (id === 0.32) id = steel
    if (id > drawer || id === knurl) continue // Printed labels, board, timber and named overrides.
    g.colors[j + 3] = id
    if (id === drawer) {
      const center = Math.round(x / 0.58) * 0.58
      g.uvs[2 * i] = (172 + ((x - center) * (center === 0 ? -1 : 1) * 328) / 0.568) / 1024
      g.uvs[2 * i + 1] = (924 + ((0.708 - y) * 104) / 0.18) / 1024
    } else if (g.uvs[2 * i] === 0 && g.uvs[2 * i + 1] === 0) {
      g.uvs[2 * i] = x + 0.56 * z
      g.uvs[2 * i + 1] = -y + 0.64 * z
    }
  }
}

// A folded lip with mitred corners. Keep broad faces flat and give the edge
// its own normal so it picks up highlights under a ceiling lamp.
function fascia(
  { g }: Studio,
  x: number,
  y: number,
  z: number,
  w: number,
  h: number,
  depth: number,
  paint: Paint,
  cut = 0.012,
) {
  const { color, code } = typeof paint === 'number' ? { color: paint, code: 0 } : paint
  const layer = (inset: number, Z: number) => {
    const a = w / 2 - inset,
      b = h / 2 - inset,
      k = cut - inset * 0.5
    return [
      [-a + k, b],
      [a - k, b],
      [a, b - k],
      [a, -b + k],
      [a - k, -b],
      [-a + k, -b],
      [-a, -b + k],
      [-a, b - k],
    ].map(([u, v]): Point => [x + u, y + v, Z])
  }
  const edge = Math.min(cut * 0.55, depth * 0.45)
  const front = layer(edge, z),
    lip = layer(0, z + edge),
    back = layer(0, z + depth)
  for (let i = 0; i < 8; i++) {
    const j = (i + 1) % 8
    g.quad(front[i], front[j], lip[j], lip[i], color, code)
    g.quad(lip[i], lip[j], back[j], back[i], color, code)
  }
  // The rear is embedded in the frame.
  const first = g.positions.length / 3
  for (const p of front) g.vertex(p, color, code)
  for (let i = 1; i < 7; i++) g.indices.push(first, first + i, first + i + 1)
}

function badge({ g }: Studio, x: number, y: number, z: number, w: number, h: number, rect: number[]) {
  const l = x - w / 2,
    r = x + w / 2,
    t = y + h / 2,
    b = y - h / 2
  g.quad([l, t, z], [r, t, z], [r, b, z], [l, b, z], charcoal, 0.98, uv(rect))
}

function workbench(s: Studio) {
  const { g, w, h, d, box, a, finish, rod } = s
  const post = finish(0x425761),
    enamel = finish(0x314654, drawer),
    top = finish(0xb68560, timber)
  const r = d / 2,
    end = w / 2,
    half = end - 0.09
  // The surface and bullnose meet at the surveyed work height. Only factory
  // wood uses local grain. Replacement materials keep their normal mapping.
  const wood = (p: Point, q: Point, u: Point, v: Point, rect = woodUV) =>
    g.quad(p, q, u, v, top.color, top.code, uv(rect))
  const corner = (x: number, Y: number, z: number): Point => [x * half, Y, z]
  const row = (y: number, z: number, Y: number, Z: number, rect: number[]) =>
    wood(corner(-1, y, z), corner(1, y, z), corner(1, Y, Z), corner(-1, Y, Z), rect)
  row(h, r - 0.006, h, -r + 0.006, woodUV)
  for (const i of sides) {
    row(h, i * (r - 0.006), h - 0.006, i * r, [8, 451, 1008, 3])
    row(h - 0.006, i * r, h - 0.077, i * r, [8, 454, 1008, 43])
    row(h - 0.077, i * r, h - 0.082, i * (r - 0.005), [8, 497, 1008, 3])
  }
  row(h - 0.082, -r + 0.005, h - 0.082, r - 0.005, woodUV)
  box(0, 0.824, 0, w - 0.042, 0.034, d - 0.042, rubber)
  box(0, 0.699, 0, 1.773, 0.22, 0.735, black)
  box(0, 0.592, 0, 1.83, 0.038, 0.722, post)
  // Replaceable end guards, wear strips, flush sockets and levelling feet.
  for (const i of sides) {
    const x = i * (end - 0.045)
    box(x, 0.868, 0, 0.09, 0.096, d - 0.002, charcoal)
    box(x, 0.911, 0, 0.058, 0.018, d - 0.2, iron)
    for (const j of sides) {
      const X = 0.932 * i,
        Z = 0.318 * j
      const t = j * 0.338
      rod([x, 0.916, t], [x, h, t], 0.014, black, 0.012, 6)
      box(X, 0.449, Z, 0.104, 0.722, 0.107, post)
      box(X, 0.365, Z + j * 0.054, 0.057, 0.478, 0.007, iron)
      box(X, 0.667, Z, 0.115, 0.271, 0.12, charcoal)
      box(X, 0.58, Z, 0.116, 0.028, 0.121, a)
      box(X, 0.112, Z, 0.117, 0.083, 0.122, charcoal)
      box(X, 0.058, Z, 0.064, 0.041, 0.071, zinc, 0.32)
      box(X, 0.023, Z, 0.134, 0.046, 0.137, rubber)
      if (j < 0) {
        fascia(s, X, 0.702, -0.393, 0.102, 0.192, 0.024, post)
        for (const Y of [0.645, 0.758]) rod([X, Y, -0.392], [X, Y, -0.399], 0.013, zinc, 0.011, 6)
      }
    }
    box(i * 0.931, 0.524, 0, 0.079, 0.068, 0.644, iron)
    box(i * 0.932, 0.222, 0, 0.086, 0.092, 0.64, post)
    box(i * 0.933, 0.529, 0, 0.088, 0.017, 0.47, a)
    box(x, 0.869, -0.409, 0.058, 0.016, 0.002, a)
  }
  // Bent tray, back stop and inset non-slip liner.
  box(0, 0.188, 0, 1.801, 0.04, 0.637, post)
  box(0, 0.237, 0.311, 1.78, 0.092, 0.024, charcoal)
  box(0, 0.21, 0, 1.726, 0.006, 0.571, 0x243239)
  box(0, 0.199, -0.319, 1.805, 0.058, 0.022, iron)
  box(0, 0.222, -0.332, 1.727, 0.01, 0.009, zinc, 0.32)
  for (const i of [-1, 0, 1]) {
    const x = i * 0.58
    fascia(s, x, 0.708, -0.388, 0.568, 0.18, 0.029, enamel, 0.018)
    // A wide undercut finger pocket below the pull.
    fascia(s, x, 0.743, -0.393, 0.459, 0.064, 0.009, rubber, 0.009)
    box(x, 0.76, -0.4, 0.421, 0.019, 0.019, zinc, 0.32)
    box(x, 0.768, -0.401, 0.419, 0.005, 0.018, silver, 0.32)
    box(x - 0.236, 0.656, -0.39, 0.039, 0.012, 0.006, a)
    badge(s, x + 0.159, 0.657, -0.39, 0.163, 0.035, [882, 874 + (i + 1) * 32, 132, 26])
  }
}

function vise(s: Studio) {
  const { g, h, box, spin, rod, finish, a } = s
  const casting = finish(0x1b4054, cast),
    shadow = 0x18272d
  // Unwrap the paired halves of each casting by distance around a ring.
  // Mirror at the parting line, so the closed seam needs no extra vertices.
  function wrapCasting(rows: number) {
    const end = g.positions.length / 3,
      start = end - (rows + 2) * 12
    for (let i = start; i < end; i++) {
      const j = i * 3,
        column = (i - start) % 12
      if (i >= end - 24) {
        g.uvs[i * 2] = g.positions[j]
        g.uvs[i * 2 + 1] = g.positions[j + 2]
      } else {
        const step = Math.hypot(g.positions[j] - g.positions[j - 3], g.positions[j + 2] - g.positions[j - 1])
        g.uvs[i * 2] = column === 0 ? 0.03 : g.uvs[i * 2 - 2] + (column > 6 ? -step : step)
        g.uvs[i * 2 + 1] = -g.positions[j + 1]
      }
    }
  }
  // Fixed jaw on a bolted swivel. The right jaw travels on the exposed ways.
  spin(
    -0.031,
    0,
    0,
    [
      [0, 0.108],
      [0.012, 0.108],
      [0.019, 0.102],
      [0.02, 0.088],
    ],
    shadow,
    0,
    12,
  )
  spin(
    -0.031,
    0.02,
    0,
    [
      [0, 0.085],
      [0.008, 0.085],
      [0.011, 0.081],
    ],
    zinc,
    0.32,
    12,
  )
  spin(
    -0.031,
    0.031,
    0,
    [
      [0, 0.092],
      [0.017, 0.092],
      [0.032, 0.073],
      [0.045, 0.067],
    ],
    casting,
    0,
    12,
  )
  wrapCasting(4)
  for (const i of sides) {
    for (const j of sides) {
      const x = -0.031 + i * 0.076,
        z = j * 0.082
      box(x, 0.01, z, 0.056, 0.02, 0.054, shadow)
      rod([x, 0.019, z], [x, 0.029, z], 0.013, zinc, 0.012, 6)
    }
  }
  box(-0.005, 0.111, 0, 0.234, 0.057, 0.094, shadow)
  for (const i of sides) box(0, 0.134, i * 0.039, 0.19, 0.018, 0.024, zinc, 0.32)
  // Successive sections flare from the sleeve into the jaw shoulders.
  for (const dir of sides) {
    const x = dir < 0 ? -0.082 : 0.081
    g.loft(
      'y',
      [
        [x, 0.058, 0, 0.042, 0.044],
        [x, 0.07, 0, 0.055, 0.052],
        [x, 0.123, 0, 0.056, 0.061],
        [x - dir * 0.007, 0.185, 0, 0.031, 0.068],
        [x - dir * 0.008, 0.213, 0, 0.039, 0.09],
        [x - dir * 0.006, 0.229, 0, 0.041, 0.096],
        [x - dir * 0.006, 0.254, 0, 0.041, 0.096],
        [x - dir * 0.006, 0.261, 0, 0.035, 0.091],
      ],
      casting.color,
      0.39,
      casting.code,
      12,
    )
    wrapCasting(8)
    const jawStart = g.positions.length / 3
    box(dir * 0.035, 0.248, 0, 0.02, 0.028, 0.201, iron, 0.32)
    box(dir * 0.034, h - 0.004, 0, 0.019, 0.008, 0.202, zinc, 0.32)
    // Run the milling lines parallel to each jaw along local Z.
    for (let i = jawStart; i < g.positions.length / 3; i++) {
      g.uvs[2 * i] = g.positions[3 * i + 2]
      g.uvs[2 * i + 1] = g.positions[3 * i] - g.positions[3 * i + 1]
    }
    // Only the two inward plate faces have a diamond-cut gripping surface.
    const inner = jawStart + (dir < 0 ? 16 : 20)
    for (let i = inner; i < inner + 4; i++) {
      g.colors[4 * i + 3] = knurl
      g.uvs[2 * i] = (172 + (g.positions[3 * i + 2] * 328) / 0.201) / 1024
      g.uvs[2 * i + 1] = (1002 + ((0.248 - g.positions[3 * i + 1]) * 28) / 0.028) / 1024
    }
    for (const j of sides) {
      rod([dir * 0.026, 0.248, j * 0.061], [dir * 0.024, 0.248, j * 0.061], 0.006, black, 0.006, 6)
      box(x - dir * 0.007, 0.234, j * 0.096, 0.041, 0.006, 0.003, a)
    }
  }
  box(-0.136, 0.15, 0, 0.071, 0.031, 0.1, casting)
  box(-0.14, 0.17, 0, 0.082, 0.011, 0.105, zinc, 0.32)
  fascia(s, -0.08, 0.116, -0.064, 0.086, 0.036, 0.014, shadow, 0.005)
  badge(s, -0.08, 0.116, -0.065, 0.076, 0.028, plateUV)
  // The screw terminates in a bored boss. The tommy bar shifts off centre.
  // Share the shoulders of the sleeves instead of capping every colour band.
  const shaft = (x: number, X: number, r: number, R: number, c: number) =>
    g.loft(
      'x',
      [
        [x, 0.11, 0, r, r],
        [X, 0.11, 0, R, R],
      ],
      c,
      1,
      0.32,
      12,
      false,
    )
  shaft(0.11, 0.139, 0.047, 0.043, shadow)
  shaft(0.139, 0.145, 0.043, 0.04, zinc)
  shaft(0.145, 0.15, 0.04, 0.031, black)
  shaft(0.15, 0.179, 0.031, 0.031, iron)
  shaft(0.179, 0.184, 0.031, 0.025, zinc)
  rod([0.183, 0.11, 0], [0.185, 0.11, 0], 0.026, iron, 0.024, 12)
  const bar = (t: number): Point => [0.165, 0.11 + t * 0.565, t * 0.818]
  rod(bar(-0.135), bar(0.148), 0.008, zinc, 0.008, 8)
  for (const i of sides) {
    const t = i === 1 ? 0.148 : -0.135
    rod(bar(t - 0.019 * i), bar(t - 0.012 * i), 0.009, iron, 0.014, 8)
    rod(bar(t - 0.012 * i), bar(t), 0.014, zinc, 0.012, 8)
  }
}

// Silhouette and through holes use actual geometry. The wall hides the rear
// of each wrench, so the stamped faces only need front, inner and outer walls.
function wrench({ g, box, rod }: Studio, x: number, r: number, end: number, index: number) {
  const top = 0.896,
    z = -0.042,
    bottom = r * 0.72
  function head(y: number, radius: number, open: boolean) {
    const count = 8
    const ring = (i: number, k: number, Z: number): Point => {
      const angle = (open ? 0.72 : 0) + ((Math.PI * 2 - (open ? 1.44 : 0)) * i) / count
      return [x + radius * k * Math.sin(angle), y + radius * k * Math.cos(angle), Z]
    }
    // Indexed bands share vertices around the curve but keep the rims sharp.
    function band(k: number, l: number, depth: number, color: number) {
      const base = g.positions.length / 3
      for (let i = 0; i < count + (open ? 1 : 0); i++) {
        g.vertex(ring(i, k, z), color, 0.32)
        g.vertex(ring(i, l, z + depth), color, 0.32)
        if (i === count) break
        const a = base + i * 2,
          b = !open && i === count - 1 ? base : a + 2
        g.indices.push(a, b, b + 1, a, b + 1, a + 1)
      }
    }
    band(1, 0.57, 0, 0x788a92)
    band(1, 1, 0.014, zinc)
    band(0.57, 0.57, 0.014, iron)
    if (open)
      for (const i of [0, count]) {
        const dir = i === 0 ? 1 : -1
        const a = ring(i, 0.57, z),
          b = ring(i, 1, z)
        const c: Point = [x + dir * radius * 0.48, y + radius * 1.13, z]
        const d: Point = [x + dir * radius * 0.39, y + radius * 1.06, z]
        g.quad(a, b, c, d, 0x788a92, 0.32)
        g.quad(b, c, [c[0], c[1], z + 0.014], ring(i, 1, z + 0.014), zinc, 0.32)
        g.quad(a, d, [d[0], d[1], z + 0.014], ring(i, 0.57, z + 0.014), iron, 0.32)
      }
  }
  head(top, r, true)
  head(end, bottom, false)
  const y0 = end + bottom * 0.79,
    y1 = top - r * 0.79
  box(x, (y0 + y1) / 2, z + 0.008, r * 0.67, y1 - y0, 0.012, 0x788a92, 0.32)
  g.quad(
    [x - r * 0.16, y1 - 0.015, z + 0.001],
    [x + r * 0.16, y1 - 0.015, z + 0.001],
    [x + r * 0.16, y0 + 0.015, z + 0.001],
    [x - r * 0.16, y0 + 0.015, z + 0.001],
    0x526169,
    0.98,
    uv([10 + 40 * index, 820, 28, 188]),
  )
  // Retaining post in the ring.
  rod([x, end, 0.014], [x, end, -0.051], 0.007, black, 0.008, 6)
}

function toolBoard(s: Studio) {
  const { g, w, h, box, rod, finish, a, spin, panel } = s
  const rim = finish(0x435765),
    face = finish(0x455e70, board)
  box(0, h / 2, 0.042, w, h, 0.056, rim)
  // A recessed stamped sheet in a folded frame.
  g.quad(
    [-0.895, 1.012, 0.012],
    [0.895, 1.012, 0.012],
    [0.895, 0.058, 0.012],
    [-0.895, 0.058, 0.012],
    face.color,
    face.code,
    uv(boardUV),
  )
  for (const i of sides) {
    const x = i * 0.917
    box(x, 0.535, 0.004, 0.065, 1.07, 0.05, charcoal)
    box(x, 0.535, -0.021, 0.022, 1.004, 0.007, rim)
    box(x, 0.954, -0.026, 0.025, 0.064, 0.008, a)
    for (const y of [0.04, 0.532, 1.03]) rod([x, y, -0.022], [x, y, -0.031], 0.011, zinc, 0.009, 6)
  }
  for (const y of [0.033, 0.52, 1.036]) {
    box(0, y, 0.003, 1.786, 0.055, 0.038, rubber)
    box(0, y + 0.017, -0.017, 1.782, 0.008, 0.008, zinc, 0.32)
  }
  box(-0.32, 0.825, -0.005, 1.073, 0.046, 0.04, black)
  for (const [index, { x, r, end }] of spanners.entries()) wrench(s, x, r, end, index)
  fascia(s, 0.562, 0.798, -0.019, 0.549, 0.283, 0.04, black, 0.022)
  panel(0.562, 0.798, -0.021, 0.485, 0.224, 7, false)
  for (const i of sides)
    rod([0.562 + i * 0.255, 0.798, -0.018], [0.562 + i * 0.255, 0.798, -0.026], 0.009, zinc, 0.008, 6)

  // Skip hidden caps between the ferrules and shafts.
  function sleeve(
    x: number,
    z: number,
    y: number,
    Y: number,
    r: number,
    R: number,
    color: number,
    code: number,
  ) {
    g.loft(
      'y',
      [
        [x, y, z, r, r],
        [x, Y, z, R, R],
      ],
      color,
      1,
      code,
      7,
      false,
    )
  }
  // Magnetic driver rack.
  box(-0.506, 0.247, -0.006, 0.711, 0.061, 0.048, black)
  box(-0.506, 0.24, -0.032, 0.694, 0.016, 0.007, zinc, 0.32)
  for (let i = 0; i < 6; i++) {
    const x = -0.81 + 0.12 * i
    const tip = 0.455 - (i % 3) * 0.031
    const grip = i < 3 ? a : 0x578887
    sleeve(x, -0.046, 0.248, tip, 0.008, 0.006, zinc, 0.32)
    rod([x, tip, -0.046], [x, tip + 0.021, -0.046], 0.008, iron, i < 3 ? 0.002 : 0.009, 5)
    spin(
      x,
      0.082,
      -0.046,
      [
        [0, 0.018],
        [0.012, 0.024],
        [0.109, 0.022],
        [0.139, 0.015],
        [0.152, 0.02],
      ],
      rubber,
      0,
      7,
    )
    box(x, 0.146, -0.067, 0.016, 0.093, 0.005, grip)
    sleeve(x, -0.046, 0.234, 0.245, 0.02, 0.021, grip, 0)
    sleeve(x, -0.046, 0.245, 0.248, 0.021, 0.008, grip, 0)
  }
  // Dead-blow mallet with a replaceable striking face.
  box(0.046, 0.376, -0.005, 0.263, 0.059, 0.04, black)
  box(0.046, 0.246, -0.041, 0.026, 0.316, 0.032, zinc, 0.32)
  box(0.046, 0.172, -0.043, 0.044, 0.173, 0.044, charcoal)
  box(0.046, 0.22, -0.066, 0.018, 0.034, 0.005, a)
  box(0.046, 0.383, -0.042, 0.114, 0.068, 0.056, iron)
  for (const i of sides) {
    rod([0.046 + i * 0.052, 0.383, -0.042], [0.046 + i * 0.086, 0.383, -0.042], 0.023, zinc, 0.027, 8)
    rod(
      [0.046 + i * 0.086, 0.383, -0.042],
      [0.046 + i * 0.113, 0.383, -0.042],
      0.028,
      i < 0 ? rubber : 0xd4c4ae,
      0.027,
      8,
    )
  }
  // Two-tone insulated pliers, opposing jaws and a pivot rivet.
  box(0.34, 0.366, -0.005, 0.178, 0.044, 0.044, black)
  for (const i of sides) {
    rod([0.34 + i * 0.064, 0.093, -0.045], [0.34 + i * 0.047, 0.247, -0.045], 0.016, a, 0.021, 7)
    rod([0.34 + i * 0.047, 0.247, -0.045], [0.34 - i * 0.024, 0.383, -0.045], 0.016, zinc, 0.022, 6)
    rod([0.34 + i * 0.023, 0.383, -0.045], [0.34 + i * 0.008, 0.461, -0.045], 0.022, zinc, 0.006, 6)
  }
  rod([0.34, 0.344, -0.025], [0.34, 0.344, -0.069], 0.032, iron, 0.031, 10)
  rod([0.34, 0.344, -0.067], [0.34, 0.344, -0.07], 0.014, silver, 0.014, 7)
  // Graduated socket set on a shallow shelf.
  fascia(s, 0.669, 0.149, -0.069, 0.377, 0.116, 0.085, charcoal)
  badge(s, 0.669, 0.153, -0.07, 0.306, 0.072, ruleUV)
  for (let i = 0; i < 5; i++) {
    const x = 0.531 + 0.071 * i,
      y = 0.344 + i * 0.018
    sleeve(x, -0.033, 0.204, y, 0.024, 0.024, iron, 0.32)
    rod([x, y, -0.033], [x, y + 0.029, -0.033], 0.028, zinc, 0.028, 7)
  }
}
