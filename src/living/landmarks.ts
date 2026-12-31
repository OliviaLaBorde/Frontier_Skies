import { Geometry, TAU, type Point } from '../render/geometry'
import { plate } from '../build/models'
import { hash, random } from '../world/noise'
import { type Region, ground } from '../world/field'
import { overlap } from '../build/parts'
import type { Builder } from '../build/builder'
import type { Structures } from '../build/structures'
import type { Scene } from '@babylonjs/core/scene'
import { ancientSites } from '../world/ancients'
import { clearSites, locate, type Site } from './sites'
import { installRemains } from './remains'

const iron = 0x374352,
  steel = 0x728696,
  bone = 0xe5e7da,
  rust = 0x934a32,
  safety = 0xef581f,
  red = 0xff4423,
  bronze = 0xcf8751,
  black = 0x1b252c,
  blue = 0x86e9ff,
  stone = 0.704,
  light = 0.81,
  metal = 0.32

// Coordinates below are local to the site's surveyed datum. Only the large
// physical masses get proxies. Thin trim and open trusswork stay decorative.
function scenery(site: Site, region: Region) {
  const g = new Geometry(),
    proxies = site.boxes
  const rng = random(hash(site.x, site.z, region.formation?.seeds.landmarks ?? region.seed))
  const terrain = (x: number, z: number) => ground(region.heights, x + site.x, z + site.z) - site.y
  function block(x: number, y: number, z: number, w: number, h: number, d: number) {
    proxies.push({ x: x + site.x, y: y + site.y, z: z + site.z, w, h, d })
  }
  function panel(x: number, y: number, z: number, w: number, h: number, d: number, c: number, f = 0) {
    plate(g, x, y, z, w, h, d, c, f)
  }
  function pipe(a: Point, b: Point, r: number, c: number, f = metal, n = 8) {
    g.tube(a, b, r, c, f, r, n)
  }
  function drum(x: number, y: number, z: number, r: number, h: number, c: number, f = metal, end = r) {
    g.tube([x, y, z], [x, y + h, z], r, c, f, end, 36)
  }
  function stoneBlock(x: number, y: number, z: number, w: number, h: number, d: number, c: number) {
    const l = Math.min(0.15, h * 0.16)
    g.loft(
      'y',
      [
        [x, y - h * 0.5, z, w * 0.48, d * 0.48],
        [x, y - h * 0.5 + l, z, w * 0.5, d * 0.5],
        [x, y + h * 0.5 - l, z, w * 0.5, d * 0.5],
        [x, y + h * 0.5, z, w * 0.48, d * 0.48],
      ],
      c,
      0.195,
      stone,
      12,
    )
  }
  function ladder(x: number, z: number, lo: number, hi: number) {
    for (const s of [-1, 1]) pipe([x + s * 0.36, lo, z], [x + s * 0.36, hi, z], 0.06, safety)
    for (let y = lo; y < hi; y += 0.41) pipe([x - 0.36, y, z], [x + 0.36, y, z], 0.032, steel, metal, 5)
  }
  function lattice(x: number, z: number, size: number, count: number) {
    const base = terrain(x, z) - 0.32,
      h = count * 3.5
    const p = (i: number, j: number): Point => {
      const scale = size * (1 - (0.72 * j) / count)
      return [
        x + Math.cos((i * Math.PI) / 2 + 0.785) * scale,
        base + 3.5 * j,
        z + Math.sin((i * Math.PI) / 2 + 0.785) * scale,
      ]
    }
    for (let i = 0; i < 4; i++) {
      const [u, , v] = p(i, 0)
      panel(u, base + 0.32, v, 1.71, 1.44, 1.71, 0x888079, stone)
      for (let j = 0; j < count; j++) {
        const c = j % 4 < 2 ? safety : bone
        pipe(p(i, j), p(i, j + 1), 0.157, c)
        pipe(p(i, j), p(i + 1, j), 0.11, iron)
        pipe(p(i, j), p(i + 1, j + 1), 0.077, c)
        pipe(p(i + 1, j), p(i, j + 1), 0.077, c)
        const [a, b, d] = p(i, j)
        block(a, b + 1.75, d, 0.54, 3.5, 0.54)
      }
      pipe(p(i, count), p(i + 1, count), 0.116, iron)
    }
    const y = base + h
    drum(x, y, z, size * 0.54, 0.61, iron)
    drum(x, y + 0.6, z, 0.22, 5, steel)
    drum(x, y + 5.6, z, 0.29, 0.48, red, 0.86)
    block(x, y + 2.4, z, 1.32, 5.6, 1.32)
    for (const s of [-1, 1]) {
      pipe([x, y + 2, z], [x + s * 1.34, y + 2, z], 0.09, iron)
      panel(x + s * 1.34, y + 2, z, 0.32, 2.37, 0.67, bone)
    }
    return y
  }
  function cabinet(x: number, z: number, c: number) {
    const y = terrain(x, z) + 0.36
    panel(x, y - 1.1, z, 6.5, 2.3, 3.7, 0x848784, stone)
    panel(x, y + 1.42, z, 6.1, 2.86, 3.1, c)
    block(x, y + 0.33, z, 6.23, 5.2, 3.25)
    for (const s of [-1, 1]) {
      for (let i = 0; i < 21; i++)
        panel(x + i * 0.284 - 2.84, y + 1.4, z + 1.56 * s, 0.084, 2.63, 0.11, steel)
      panel(x, y + 2.61, z + s * 1.62, 6.06, 0.26, 0.14, safety)
      panel(x, y + 1.24, z + s * 1.69, 1.32, 2.48, 0.14, iron)
      panel(x, y + 1.96, z + s * 1.779, 0.99, 0.54, 0.05, black)
      panel(x + 0.45, y + 1.2, z + s * 1.8, 0.08, 0.38, 0.12, bone)
      panel(x - 0.15, y + 2.54, z + s * 1.76, 0.86, 0.063, 0.12, blue, light)
    }
    panel(x, y + 2.93, z, 6.36, 0.16, 3.29, iron)
    for (let i = -2; i <= 2; i++) panel(x + i * 1.15, y + 3.04, z, 1.1, 0.09, 2.84, 0x284256, metal)
  }
  if (site.id === 'array') {
    // Segmented paraboloid with a rear space frame and suspended feed horn.
    const dish = (r: number, a: number, lift = 0): Point => {
      const u = r * Math.cos(a),
        v = r * Math.sin(a),
        w = r * r * 0.021 + lift
      return [u * 0.93 + v * 0.19 - w * 0.315, 17 + v * 0.851 + w * 0.525, -u * 0.368 + v * 0.488 - w * 0.79]
    }
    for (let j = 0; j < 48; j++) {
      const a = (TAU * j) / 48,
        b = (TAU * (j + 1)) / 48
      for (let i = 0; i < 9; i++) {
        const s = 0.68 + i * 1.38,
          t = s + 1.375
        const c = [0xd7dcd8, 0xf5f2e5, 0xbecbd0, 0xe9ebdf][(i * 3 + (j % 7)) % 4]
        g.quad(dish(s, a), dish(s, b), dish(t, b), dish(t, a), c, 0.25)
      }
      pipe(dish(13.1, a), dish(13.1, b), 0.18, j % 6 < 3 ? safety : bone)
      if (j % 2) continue
      for (let ring = 1; ring <= 4; ring++) {
        const r = ring * 3.25
        pipe(dish(r, a, -0.21), dish(r, a + TAU / 24, -0.21), 0.079, iron)
        pipe(dish(r, a, -0.25), dish(r - 3.25, a, -0.25), 0.09, steel)
        pipe(dish(r, a, -0.25), dish(r - 3.25, a, -1.7), 0.068, iron)
      }
      pipe(dish(0, a, -2), dish(13.14, a, -0.23), 0.113, iron)
      if (j % 12 === 0) {
        pipe(dish(11.5, a), dish(0.42, a, 10.3), 0.153, safety)
        pipe(dish(8.5, a), dish(0.46, a, 10.3), 0.09, steel)
      }
    }
    pipe(dish(0, 0, 8.9), dish(0, 0, 11.1), 0.74, black, metal, 18)
    pipe(dish(0, 0, 10.7), dish(0, 0, 11.4), 0.51, safety)
    drum(0, -2, 0, 6, 3.35, 0x868987, stone)
    drum(0, 1.34, 0, 4.54, 1.2, iron)
    drum(0, 2.3, 0, 4.6, 0.29, safety)
    drum(0, 2.57, 0, 3.28, 10.42, bone, 0.26, 1.91)
    for (let i = 0; i < 12; i++) {
      const a = (i * TAU) / 12,
        c = Math.cos(a),
        s = Math.sin(a)
      pipe([c * 4.55, 1.3, s * 4.55], [c * 1.84, 12.7, s * 1.84], 0.184, iron)
    }
    drum(0, 10, 0, 2.72, 1.55, safety)
    drum(0, 12.8, 0, 3.02, 2.26, iron)
    ladder(-1, -3.6, 1.4, 9.5)
    block(0, 0.2, 0, 10.6, 3, 10.6)
    block(0, 7, 0, 6.54, 12.8, 6.54)
    for (let i = -2; i <= 2; i++) {
      const h = Math.sqrt(13.1 ** 2 - i * i * 25)
      for (let j = -1; j <= 1; j++) {
        const p = dish(Math.hypot(i * 5, j * h * 0.66), Math.atan2(j * h * 0.66, i * 5))
        block(...p, 5.05, h * 0.61 + 1, h * 0.42 + 1)
      }
    }
    lattice(13, 7, 2.37, 9)
    cabinet(-10, 6, steel)
  } else if (site.id === 'light') {
    const y = lattice(0, 0, 6.36, 10)
    site.lamp = { x: site.x, y: site.y + y + 2.34, z: site.z }
    drum(0, y - 0.35, 0, 4.8, 0.69, iron)
    drum(0, y + 0.21, 0, 3.36, 0.46, safety)
    drum(0, y + 0.64, 0, 2.89, 3.64, 0x80ddeb, light)
    drum(0, y + 4.14, 0, 3.58, 1.44, safety, metal, 1.37)
    for (let i = 0; i < 20; i++) {
      const a = (TAU * i) / 20
      pipe(
        [Math.sin(a) * 2.92, y + 0.65, Math.cos(a) * 2.92],
        [Math.sin(a) * 2.92, y + 4.21, Math.cos(a) * 2.92],
        0.111,
        iron,
      )
    }
    block(0, y + 2, 0, 8.14, 5.7, 8.14)
    cabinet(9, 0, 0xe0ba71)
    ladder(0, -1.75, 0, y)
  } else if (site.id === 'kiln') {
    for (const side of [-1, 1]) {
      const x = side * 7,
        top = side > 0 ? 18 : 26
      drum(x, -2, 0, 4.6, top, side === 1 ? 0x6e8684 : 0x9c583a, 0.28, 3.91)
      drum(x, top - 2, 0, 4, 2.34, iron, metal, 2.81)
      drum(x, top + 0.34, 0, 2.8, 0.22, black)
      block(x, top * 0.5 - 1, 0, 8, top + 3, 8)
      for (let j = 0; j < top - 2; j += 1.75) {
        const r = 4.7 - ((j + 2) * 0.69) / top
        drum(x, j, 0, r, 0.17, iron)
        for (let k = 0; k < 16; k++) {
          const a = (k * TAU) / 16
          panel(x + Math.sin(a) * r, j + 0.054, Math.cos(a) * r, 0.17, 0.31, 0.17, bronze)
        }
      }
      drum(x, -2.8, 0, 5.21, 3.32, 0x888782, stone)
      drum(x, 0.48, 0, 4.87, 0.27, rust)
      block(x, -1, 0, 9, 3.45, 9)
      // Service deck and double guard rails.
      const deck = top - 3.18
      drum(x, deck, 0, 5.02, 0.21, iron)
      block(x, deck + 0.1, 0, 9, 0.2, 9)
      for (let k = 0; k < 28; k++) {
        const pt = (i: number, y: number): Point => [
          x + 4.96 * Math.sin((i * TAU) / 28),
          deck + y,
          4.96 * Math.cos((i * TAU) / 28),
        ]
        pipe(pt(k, 0), pt(k, 1.33), 0.052, safety)
        if (k !== 0) for (const y of [0.78, 1.32]) pipe(pt(k, y), pt(k + 1, y), 0.047, bronze)
      }
      ladder(x, -4.67, 0, top - 1)
      ladder(x + 0.52, 5.01, 0.48, deck + 1.24)
      for (const side of [-1, 1]) {
        pipe([x + side * 2.21, 0.21, 4.41], [x + side * 2.21, deck, 4.41], 0.21, side === 1 ? iron : bronze)
        for (const y of [2, 3, deck - 2]) drum(x + side * 2.21, y, 4.41, 0.32, 0.14, steel)
        pipe([x + side * 2.21, deck - 1, 4.41], [x + side * 2.21, deck - 1, 2], 0.21, iron)
      }
      for (const d of [-1, 1]) {
        pipe([x + d * 2.41, -1, -4.6], [x + d * 2.41, 11, -4.6], 0.297, rust)
        pipe([x + d * 2.41, 11, -4.6], [x + d * 2.41, 11, -1], 0.297, rust)
      }
    }
    for (let j = 0; j < 3; j++) pipe([-4, 10 + j, 0], [4, 10 + j, 0], 0.43, j === 2 ? bronze : iron)
    block(0, 11, 0, 6, 3, 1)
    cabinet(0, 8, rust)
    for (let i = 0; i < 2; i++) {
      drum(-13 + i * 4, -3, 9, 1.77, 35 + i * 4, 0xab7256, stone, 1.1)
      drum(-13 + i * 4, -3, 9, 2.31, 4.62, 0x737571, stone)
      for (let y = 4; y < 28; y += 4) drum(-13 + i * 4, y, 9, 1.91 - y * 0.018, 0.16, iron)
      drum(-13 + i * 4, 32 + i * 4, 9, 0.24, 0.47, red, 0.86)
      block(-13 + i * 4, 14 + i * 2, 9, 2.75, 35 + i * 4, 2.75)
      for (let j = 0; j < 3; j++) drum(-13 + i * 4, 28 + i * 4 + j * 1.4, 9, 1.24, 0.54, bone)
    }
  } else if (site.id === 'arches') {
    for (let k = -2; k <= 2; k++) {
      const x = k * 14,
        top = 9
      const bottom = Math.min(7.5, terrain(x, 0) - 1.25)
      for (let h = 0; h < 12; h++) {
        const dh = (top - bottom) / 12
        stoneBlock(
          x,
          bottom + dh * (h + 0.5),
          0,
          3.6 - h * 0.046,
          dh,
          4.19 - h * 0.044,
          h % 3 ? 0x998c77 : 0xb2a18b,
        )
      }
      stoneBlock(x, 9.21, 0, 4.12, 0.56, 4.43, 0x60594c)
      block(x, (bottom + 9.42) / 2, 0, 3.38, 9.42 - bottom, 4)
      if (k === 2) continue
      for (let i = 0; i < 19; i++) {
        if (k === 1 && i > 3 && i < 16) continue
        const at = (j: number, r: number, z: number): Point => [
          x + 7 + Math.cos((j * Math.PI) / 19) * r,
          9.46 + Math.sin((j * Math.PI) / 19) * r,
          z,
        ]
        const a = i + 0.008,
          b = i + 0.99
        const row = (z: number) => [at(a, 5.41, z), at(a, 7, z), at(b, 7, z), at(b, 5.41, z)]
        g.rings([row(-1.74), row(1.74)], i % 4 ? 0xaea290 : 0x796f60, stone, true)
        const p = at(i + 0.5, 6.26, 0)
        block(...p, 1.62, 1.76, 3.47)
        for (const z of [-1.78, 1.78]) pipe(at(a, 5.75, z), at(b, 5.75, z), 0.127, 0x867558, stone)
      }
      if (k === 1) continue
      panel(x + 7, 16.57, 0, 14, 0.75, 4.24, 0x979084, stone)
      block(x + 7, 16.57, 0, 14, 0.77, 4.24)
      pipe([x, 17.81, 0], [x + 14, 17.81, 0], 0.824, rust, metal, 24)
      for (let i = 0; i < 4; i++) {
        pipe([x + i * 3.5, 17.81, 0], [x + i * 3.5 + 0.22, 17.81, 0], 0.95, iron, metal, 24)
        panel(x + i * 3.5, 17.44, -1.89, 0.14, 1.4, 0.14, iron)
      }
      panel(x + 7, 18.08, -1.89, 14, 0.1, 0.12, bronze)
    }
    for (let i = 0; i < 20; i++) {
      const x = 18 + rng() * 9,
        z = rng() * 7 - 3.5
      stoneBlock(x, terrain(x, z) - 0.14, z, rng() * 2 + 0.65, 0.4 + rng() * 1.1, 1 + rng(), 0x80796d)
    }
  } else {
    const bridge = site.id === 'gate'
    function crag(x: number, z: number, w: number, base: number, h: number, lean: number, c: number) {
      const sides = 7 + Math.floor(rng() * 4)
      const profile = Array.from({ length: sides }, () => 0.74 + 0.49 * rng())
      const rows = Array.from({ length: 7 }, (_, j) =>
        profile.map((r, i): Point => {
          const a = (TAU * i) / sides,
            t = j / 6
          const radius = r * w * (1.15 - t * 0.51 + rng() * 0.22 - (j === 6 ? 0.26 : j === 4 ? 0.14 : 0))
          return [
            x + radius * Math.cos(a) + lean * t,
            base + h * (t + (rng() - 0.5) * 0.129),
            z + radius * Math.sin(a),
          ]
        }),
      )
      g.rings(rows, c, 0.742, true)
      for (let j = 0; j < 3; j++)
        block(
          x + (lean * (j + 0.5)) / 3,
          base + (h * (j + 0.5)) / 3,
          z,
          w * (1.72 - j * 0.26),
          h / 3,
          w * (1.71 - j * 0.25),
        )
    }
    if (bridge) {
      for (const side of [-1, 1])
        for (let j = 0; j < 7; j++) {
          const x = side * (17 + rng() * 4),
            z = (j - 3) * 2.4
          const bottom =
            Math.min(...[-6, 0, 6].flatMap((i) => [-6, 0, 6].map((j) => terrain(x + i, z + j)))) - 5
          crag(x, z, 4 + rng() * 2.1, bottom, 34 + rng() * 10 - bottom, -side * (4 + rng() * 3), 0x9e907f)
        }
      for (let j = -5; j <= 5; j++) {
        const y = 25 - j * j * 0.5
        crag(j * 2.6, 0, 6.4, y, 12 + rng() * 6, -j * 0.39, 0x9d8874)
      }
    } else {
      for (let j = 0; j < 24; j++) {
        const x = rng() * 26 - 13,
          z = rng() * 19 - 8,
          base =
            Math.min(
              terrain(x, z),
              terrain(x + 5, z),
              terrain(x - 5, z),
              terrain(x, z - 5),
              terrain(x, z + 5),
            ) - 5
        crag(
          x,
          z,
          2.5 + rng() * 3.5,
          base,
          Math.max(12, 71 - Math.hypot(x, z) * 2.95 + rng() * 16 - base),
          3 + rng() * 5,
          j % 3 === 0 ? 0xa1a6a9 : 0x636775,
        )
      }
    }
  }
  // Mineral seam. Each faceted prism grows from the host rock at a different angle.
  const sx = site.sample.x - site.x,
    sz = site.sample.z - site.z,
    sy = site.sample.y - site.y
  for (let j = 0; j < 34; j++) {
    const a = rng() * TAU,
      d = j === 0 ? 0 : rng() * 1.75
    const x = sx + Math.cos(a) * d,
      z = sz + Math.sin(a) * d * 0.83
    const base = terrain(x, z)
    const radius = j === 0 ? 1.15 : 0.27 + rng() * 0.49
    const rim = Array.from({ length: 9 }, () => 0.68 + 0.46 * rng())
    const rock = (y: number, r: number) =>
      rim.map((f, i): Point => [
        x + Math.cos((i * TAU) / 9) * f * r * radius,
        base + y * radius + rng() * 0.13,
        z + Math.sin((i * TAU) / 9) * f * r * radius,
      ])
    g.rings(
      [rock(-0.6, 0.9), rock(0.11, 1), rock(0.47, 0.68), rock(0.54, 0.34)],
      j % 2 ? 0x545464 : 0x706365,
      0.742,
      true,
    )
  }
  block(sx, sy + 0.28, sz, 3, 0.92, 2.55)
  for (let j = 0; j < 54; j++) {
    const a = rng() * TAU,
      u = Math.cos(a),
      v = Math.sin(a),
      d = 0.24 + rng() * 0.79
    const r = 0.043 + rng() ** 2 * 0.158
    const h = 0.37 + 4.3 * r + (1.04 - d) * rng() * 0.65
    const base = terrain(sx + u * d, sz + v * d)
    const row = (y: number, size: number) =>
      Array.from({ length: 6 }, (_, k): Point => [
        sx + u * (d + y * 0.38) + Math.cos(a + (k * TAU) / 6) * size,
        base + y,
        sz + v * (d + y * 0.38) + Math.sin(a + (k * TAU) / 6) * size,
      ])
    const root = row(0.04, r),
      end = row(h, r * 0.89),
      tip = row(h + r * 1.59, 0.003)
    for (let i = 0; i < 6; i++) {
      const k = (i + 1) % 6
      g.quad(root[i], root[k], end[k], end[i], site.color, 0.63)
      g.quad(end[i], end[k], tip[k], tip[i], site.color, 0.65)
    }
  }
  return g
}

export function installSites(scene: Scene, region: Region, structures: Structures, build: Builder) {
  if (region.formation)
    for (const t of ancientSites(region.formation)) {
      structures.features.set('ancient:' + t.x + ',' + t.z, t)
    }
  const sites = locate(region)
  const meshes = new Map<Site, Geometry>()
  for (const s of sites) {
    const g = scenery(s, region)
    // Respect older saves without letting subsequent nearby edits move features.
    const conflict = [...structures.near(s.x, s.z, 49)].some((e) =>
      e.boxes.some((b) => s.boxes.some((q) => overlap(q, b))),
    )
    if (!conflict) meshes.set(s, g)
  }
  for (const [site, g] of meshes) {
    structures.features.set('feature:' + site.id, site)
    const mesh = g.mesh(site.name, scene, build.materials.solid)
    mesh.position.set(site.x, site.y, site.z)
    mesh.freezeWorldMatrix()
    build.materials.attach(mesh)
  }
  const placed = [...meshes.keys()]
  clearSites(region, placed)
  installRemains(scene, region, structures, build)
  return placed
}
