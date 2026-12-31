import type { Scene } from '@babylonjs/core/scene'
import type { Builder } from '../build/builder'
import { plate } from '../build/plate'
import { overlap, type Block } from '../build/parts'
import type { Structures } from '../build/structures'
import { Geometry, TAU, type Point } from '../render/geometry'
import { ground, type Region } from '../world/field'
import { hash, random } from '../world/noise'
import type { Trace } from '../world/district'

const chalk = 0xdcd5bc,
  enamel = 0x407d7a,
  brass = 0xe9a046,
  rust = 0x9a4b2b,
  steel = 0x505e61,
  iron = 0x2e393e,
  rubber = 0x202c30,
  cement = 0x8b8574

// Local +Z points into the hill or across the gap. The two road pieces have
// opposite local axes. Reverse the bay offset too to preserve its alignment.
function remains(t: Trace, h: Float32Array) {
  const { x, y, z, dx, dz, kind } = t
  const g = new Geometry(),
    boxes: Block[] = []
  const rng = random(hash(x, z, 609))
  const pos = (a: number, c: number) => ({ x: x + a * dz + c * dx, z: z - a * dx + c * dz })
  const terrain = (a: number, c: number) => {
    const p = pos(a, c)
    return ground(h, p.x, p.z) - y
  }
  function proxy(a: number, b: number, c: number, w: number, height: number, d: number) {
    boxes.push({ ...pos(a, c), y: y + b, w: dx ? d : w, h: height, d: dx ? w : d })
  }
  function panel(
    a: number,
    b: number,
    c: number,
    w: number,
    height: number,
    d: number,
    color: number,
    solid = false,
  ) {
    plate(g, a, b, c, w, height, d, color, color === cement ? 0.704 : 0.775)
    if (solid) proxy(a, b, c, w, height, d)
  }
  function tube(a: Point, b: Point, r: number, color = steel, n = 9) {
    g.tube(a, b, r, color, 0.775, r, n)
  }
  function cable(a: Point, b: Point, sag: number) {
    let last = a
    for (let j = 1; j <= 9; j++) {
      const f = j / 9
      const p: Point = [
        a[0] + f * (b[0] - a[0]),
        a[1] + f * (b[1] - a[1]) - 4 * sag * f * (1 - f),
        a[2] + f * (b[2] - a[2]),
      ]
      tube(last, p, 0.042, rubber, 5)
      last = p
    }
  }
  function bolts(a: number, b: number, c: number, w: number, height: number) {
    for (const i of [-1, 1])
      for (const j of [-1, 1])
        tube(
          [a + (i * w) / 2, b + (j * height) / 2, c],
          [a + (i * w) / 2, b + (j * height) / 2, c - 0.045],
          0.045,
          steel,
          6,
        )
  }
  function serviceBox(a: number, b: number, c: number) {
    panel(a, b + 0.68, c, 1.45, 1.78, 0.8, enamel, true)
    panel(a, b + 1.6, c, 1.64, 0.12, 0.97, steel)
    panel(a, b + 0.83, c - 0.42, 1.26, 1.26, 0.07, iron)
    for (let i = 0; i < 7; i++) panel(a, b + 0.35 + i * 0.098, c - 0.49, 1.1, 0.048, 0.11, steel)
    panel(a, b + 1.22, c - 0.48, 1.1, 0.22, 0.04, brass)
    bolts(a, b + 0.83, c - 0.48, 1.14, 1.17)
    for (const i of [-1, 1]) tube([a + i * 0.47, b - 1.1, c], [a + i * 0.47, b + 0.23, c], 0.12, rust)
  }
  // A repeated split-circle survey insignia and Veyra district number.
  function sign(a: number, b: number, c: number) {
    panel(a, b, c, 3.8, 1.47, 0.18, iron, true)
    panel(a, b, c - 0.1, 3.59, 1.31, 0.045, enamel)
    panel(a - 1.6, b, c - 0.14, 0.16, 1.3, 0.04, brass)
    const stroke = (u: number, v: number, s: number, q: number) =>
      tube([a + u, b + v, c - 0.16], [a + s, b + q, c - 0.16], 0.055, chalk, 6)
    for (let i = 0; i < 18; i++) {
      const r = (TAU * i) / 18
      if (i === 0 || i === 9) continue
      stroke(
        -0.88 + 0.44 * Math.cos(r),
        0.44 * Math.sin(r),
        -0.88 + 0.44 * Math.cos(r + TAU / 18),
        0.44 * Math.sin(r + TAU / 18),
      )
    }
    stroke(-1.34, -0.22, -0.38, 0.24)
    stroke(0.01, 0.38, 0.54, 0.38)
    stroke(0.01, -0.38, 0.54, -0.38)
    for (const x of [0.01, 0.54]) stroke(x, -0.4, x, 0.4)
    stroke(0.83, 0.38, 1.38, 0.38)
    stroke(1.38, 0.4, 0.94, -0.42)
    bolts(a, b, c - 0.15, 3.42, 1.13)
  }
  function hatch(a: number, b: number, c: number) {
    panel(a, b - 0.47, c, 4.7, 1.38, 3.7, cement, true)
    panel(a, b + 0.26, c, 4.3, 0.13, 3.3, iron)
    for (const side of [-1, 1]) {
      panel(a + side * 1.02, b + 0.35, c, 1.98, 0.09, 3.02, enamel)
      panel(a + side * 1.81, b + 0.41, c, 0.1, 0.045, 2.95, brass)
      for (let i = 0; i < 4; i++)
        panel(a + side * 1.15, b + 0.41, c + 0.35 + i * 0.21, 0.67, 0.04, 0.095, rubber)
    }
  }
  if (kind === 'road' || kind === 'across') {
    const s = kind === 'road' ? 1 : -1
    // Lost roadway. Each slab follows the old grade, with mismatched joints,
    // a faded centre line, raised kerbs and the last torn reinforcement bars.
    for (let j = 0; j < 17; j++) {
      const c = 1 - j * 2.1
      const level = terrain(0, Math.min(-1, c))
      for (const side of [-1, 1]) {
        if (j > 10 && rng() < 0.36) continue
        const a = side * 1.56
        const top = level + 0.17 - 0.14 * rng() - (j > 8 ? 0.24 * rng() : 0)
        const d = j === 0 ? 1.7 + rng() * 1.9 : 2.055
        panel(a, top - 0.33, c, 3.05, 0.66, d, rng() < 0.52 ? 0x827f74 : 0x716e65, true)
        if (rng() > 0.18) panel(side * 0.18, top + 0.01, c, 0.095, 0.018, d * 0.94, brass)
        if (j < 6 || rng() > 0.43) panel(side * 2.87, top + 0.01, c, 0.084, 0.018, d * 0.97, chalk)
        if (j < 12 && rng() > 0.26) panel(side * 3.23, top, c, 0.26, 0.29, d, cement)
        if (j === 0)
          for (let i = 0; i < 8; i++) {
            const end: Point = [a - 1.2 + i * 0.34, top - 0.28, 1 + d / 2]
            tube(
              end,
              [end[0] + rng() * 0.22, end[1] - rng() * 0.62, end[2] + 0.3 + rng() * 1.3],
              0.037,
              rust,
              5,
            )
          }
      }
      if (j % 3 === 0 && j < 14) {
        panel(-3.66 * s, level, c, 0.29, 2.4, 0.31, iron, true)
        panel(-3.66 * s, level + 0.98, c, 0.31, 0.24, 0.34, brass)
        if (j > 0) cable([-3.66 * s, level + 0.78, c], [-3.66 * s, terrain(0, c + 6.3) + 0.78, c + 6.3], 0.52)
      }
    }
    const a = s * 7.4,
      base = terrain(a, -6) + 0.1
    panel(a, base - 0.66, -4.5, 7, 1.32, 12.6, cement, true)
    for (const side of [-1, 1]) {
      const u = a + side * 3.11
      for (const v of [-10, -5, -0.4]) {
        panel(u, base + 2.54, v, 0.39, 5.4, 0.48, iron, true)
        panel(u, base + 0.63, v, 0.48, 1.25, 0.57, brass)
        panel(u, base + 4.85, v, 0.51, 0.24, 0.59, rust)
      }
      panel(u, base + 5.13, -4.4, 0.42, 0.43, 12.78, steel, true)
      panel(u, base + 1.24, -7.5, 0.18, 2.48, 4.8, enamel, true)
      for (let j = 0; j < 10; j++) panel(u, base + 1.24, -9.8 + j * 0.49, 0.23, 2.4, 0.065, steel)
      tube([u, base + 2.5, -9.9], [u, base + 4.98, -5], 0.105, rust)
      tube([u, base + 5, -5], [u, base + 2.1, -0.4], 0.09, steel)
      tube([u, base + 5.15, 1.74], [u + s * 0.37, base + 4.46, 3.46], 0.085, rust)
    }
    for (const v of [-10, -5, -0.4]) {
      panel(a, base + 5.1, v, 6.9, 0.41, 0.39, iron, true)
      panel(a, base + 5.07, v - 0.21, 6.6, 0.14, 0.04, brass)
    }
    for (let j = 0; j < 12; j++) {
      const end = 1.8 - rng() ** 2 * 5.6
      if (j === 4 || j === 9) continue
      panel(
        a - 3.2 + j * 0.58,
        base + 5.4,
        (end - 10.44) / 2,
        0.57,
        0.15,
        10.44 + end,
        j % 4 === 0 ? rust : enamel,
      )
    }
    proxy(a, base + 5.38, -5, 7, 0.17, 11)
    sign(a, base + 4.18, -10.35)
    serviceBox(a + s * 1.9, base, -3.6)
    cable([a - 3, base + 4.9, -0.5], [a + 3, base + 5, -0.5], 2.2)
    for (let j = 0; j < 3; j++) {
      const u = a + s * (1.7 - j * 0.6)
      tube([u, base + 0.32, -2], [u, base + 0.32, 2.6 + j * 0.3], 0.23, j === 0 ? rust : steel)
      tube([u, base + 0.32, 2.6 + j * 0.3], [u, base + 0.32, 2.62 + j * 0.3], 0.18, rubber)
    }
  } else if (kind === 'home') {
    // A garden wall, a shattered lintel and paired, flanged ceramic drains.
    for (let i = 0; i < 10; i++) {
      const a = (i - 4) * 1.3
      panel(a, -0.44, 2, 1.27, 1.45 + rng() * 1.21, 0.51, cement, true)
      if (i > 5) tube([a, 0, 2], [a + 0.13, 1.1 + rng() * 0.7, 2.12], 0.04, rust)
    }
    for (const a of [-3.4, -2.45]) {
      tube([a, -0.24, -5.6], [a, 0.69, 1.92], 0.33, chalk, 18)
      for (const c of [-4, -1.5, 1]) {
        const v = 0.45 + 0.124 * c
        tube([a, v, c], [a, v + 0.035, c + 0.26], 0.415, rust, 18)
        tube([a, v + 0.01, c + 0.07], [a, v + 0.025, c + 0.16], 0.426, brass, 18)
      }
      proxy(a, 0.24, 0, 0.69, 0.92, 3.6)
    }
    for (const a of [0, 2.8]) {
      panel(a, 0.95, 1.4, 0.38, 3.8, 0.4, cement, true)
      panel(a, 2.61, 1.4, 0.41, 0.23, 0.44, enamel)
    }
    panel(1.4, 2.91, 1.4, 3.44, 0.34, 0.56, steel, true)
    panel(1.4, 2.96, 1.1, 3.2, 0.12, 0.05, brass)
    for (let j = 0; j < 3; j++) panel(1.4, -0.39, -0.6 - j * 1.13, 2.7, 1 - j * 0.19, 1.04, cement, true)
    for (let j = 0; j < 4; j++) {
      const a = 4 + rng() * 1.42,
        c = -1.2 - j * 0.62
      const v = terrain(a, c)
      tube([a, v - 0.16, c], [a, v + 0.41, c], 0.25, rust, 16)
      tube([a, v + 0.4, c], [a, v + 0.47, c], 0.32, chalk, 16)
      tube([a, v + 0.47, c], [a, v + 0.48, c], 0.26, iron, 16)
    }
  } else if (kind === 'rail') {
    for (let j = -11; j <= 10; j++) {
      const c = j * 1.25,
        v = terrain(0, c)
      if (j < 8 && rng() > 0.17) panel(0, v - 0.1, c, 3.2, 0.32, 0.34, 0x75503d, true)
      for (const a of [-1.05, 1.05]) {
        const next = terrain(0, c + 1.25)
        tube([a, v + 0.15, c], [a, next + 0.15, c + 1.25], 0.093, steel, 6)
        panel(a, v + 0.08, c, 0.35, 0.115, 0.28, rust)
      }
    }
    for (const a of [2.4, 5.5]) panel(a, 1.38, 0, 0.2, 4.5, 0.22, steel, true)
    sign(3.95, 2.86, 0)
    serviceBox(-3, terrain(-3, 1), 1)
  } else if (kind === 'glasshouse') {
    for (const side of [-1, 1]) {
      tube([side * 4, 3, -5], [side * 4, 3, 5.7], 0.13, steel)
      tube([side * 2.6, 4.4, -5], [side * 2.6, 4.4, 2], 0.09, enamel)
      tube([side * 4, 0, -4.95], [side * 4, 2.95, -2.85], 0.075, rust)
      for (let j = 0; j < 9; j++) {
        const c = -3.29 + j * 0.82
        panel(2 * side, 0.51, c, 1.14, 0.11, 0.75, 0x584638)
        if (j % 3 !== 1) tube([side * 2, 0.57, c], [side * 2, 0.65, c], 0.27, rust, 12)
      }
    }
    cable([-4, 3, -5], [4, 3, -5], 0.55)
    cable([-4, 3, 1.42], [4, 3, 1.42], 1.05)
    for (let j = 0; j < 6; j++) {
      const c = j * 2.14 - 5
      for (const side of [-1, 1]) {
        const a = side * 4
        if ((side === 1 && j === 1) || j === 4) continue
        panel(a, 0.6, c, 0.18, 4.8, 0.2, enamel, true)
        tube([a, 3, c], [side * 2.6, 4.4, c], 0.125, chalk)
        tube([side * 2.6, 4.4, c], [j === 2 ? side * 1.3 : 0, 5, c], 0.1, steel)
        if (j === 0) panel(a, -0.42, 0, 0.41, 1.95, 11, cement, true)
      }
    }
    for (const a of [-2.6, -1.4, 1.4, 2.6]) {
      panel(a, 0.18, 0, 0.22, 0.95, 7, enamel, true)
      tube([a, 0.73, -3.5], [a, 0.73, 3.5], 0.065, rust)
    }
  } else if (kind === 'monitor') {
    panel(0, 1.6, 0, 10, 7, 7, cement, true)
    panel(0, -2.13, 0, 9.6, 0.51, 6.8, brass, true)
    panel(0, -2.72, 0, 8.9, 0.69, 6.2, iron, true)
    for (const a of [-3, -1, 1, 3]) panel(a, -3.09, 0, 1.8, 0.08, 5.4, 0x305562)
    for (const a of [-4.5, 4.5]) {
      tube([a, -1.88, 0], [a, -6, 0], 0.094, steel)
      tube([a, -5.99, 0], [a, -6.27, 0], 0.14, brass)
      for (const c of [-3, 3]) tube([a, -2.5, c], [a, 8, c], 0.22, enamel)
    }
    for (const a of [-3, -1, 1, 3]) for (const c of [-2, 0, 2]) panel(a, -3.16, c, 1.88, 0.07, 0.1, steel)
  } else if (kind === 'observatory') {
    for (let i = 0; i < 28; i++) {
      if (i === 8 || i === 9) continue
      const p = (a: number, r = 1): Point => [
        6 * r * Math.cos(a),
        1.8 + r * 4.2 * Math.sin(a),
        0.8 * Math.cos(a),
      ]
      const a = (i * Math.PI) / 28,
        next = ((i + 1) * Math.PI) / 28
      tube(p(a), p(next), 0.36, i % 6 === 0 ? rust : chalk)
      tube(p(a, 0.77), p(next, 0.77), 0.13, steel)
      tube(p(a), p(i % 2 ? a : next, 0.77), 0.065, enamel)
      if (i % 4 === 0) tube(p(a), p(a, 0.77), 0.08, brass)
    }
    for (const a of [-6, 6]) {
      const base = Math.min(-3, terrain(a, a / 7) - 1)
      panel(a, (base + 1.95) / 2, a / 7, 1.64, 1.95 - base, 1.6, steel, true)
      panel(a, 1.36, a / 7, 1.7, 0.37, 1.7, brass)
      tube([a, 1.32, a / 7], [a * 0.72, 1.32, a / 7], 0.48, steel)
    }
    serviceBox(0, 0, -2)
  } else if (kind === 'survey') {
    for (const a of [-3, 0, 3]) {
      const v = terrain(a, 0)
      panel(a, v + 0.8, 0, 0.22, 2.55, 0.22, steel, true)
      for (let j = 0; j < 7; j++) panel(a, v + 0.31 + j * 0.235, -0.13, 0.19, 0.085, 0.05, chalk)
      panel(a, v + 2, 0, 0.26, 0.32, 0.26, brass)
    }
    tube([-3, 2, 0], [0, terrain(-4, -6), -6], 0.16, rust)
  } else {
    const industrial = kind === 'control' || kind === 'atlas'
    if (kind !== 'annex') hatch(0, 0, 0)
    const count = kind === 'atlas' ? 4 : kind === 'settlement' ? 3 : kind === 'annex' ? 2 : 1
    for (let i = 0; i < count; i++) {
      const a = (i - (count - 1) / 2) * 2.42,
        c = 3.5
      const top = terrain(a, c) + (industrial ? 4.6 : 1.86) + rng()
      panel(a, top - 2.8, c, 1.98, 5.6, 1.83, steel, true)
      panel(a, top - 0.19, c, 2.17, 0.32, 2.04, industrial ? brass : chalk)
      panel(a, top - 1.12, c - 0.92, 1.68, 1.37, 0.04, rubber)
      for (let j = 0; j < 9; j++) panel(a, top - 0.54 - j * 0.143, c - 0.99, 1.56, 0.056, 0.17, steel)
    }
    if (kind === 'vault' || industrial) serviceBox(-3.3, terrain(-3.3, -1), -1)
    if (kind === 'settlement' || kind === 'control') sign(0, 1.19, 2.26)
  }
  return { g, boxes }
}

export function installRemains(scene: Scene, region: Region, structures: Structures, build: Builder) {
  const plan = region.formation
  if (!plan?.traces) return
  const placed: Trace[] = []
  for (const t of plan.traces) {
    const { x, y, z, kind, dx, dz } = t
    const road = kind === 'road' || kind === 'across'
    const reach = road ? 37 : kind === 'rail' ? 15 : 9
    const { g, boxes } = remains(t, region.heights)
    // Old V3 saves take priority. Do not bury a player's construction or
    // materialise a surface clue above a previously cleared excavation.
    const mine = structures.mine
    if (
      mine &&
      boxes.some((p) => {
        if (kind === 'monitor' && region.keel)
          return mine.value(p.x, ground(region.keel, p.x, p.z) + 0.25, p.z) > 0
        const base = ground(region.heights, p.x, p.z)
        return Math.abs(ground(mine.h, p.x, p.z) - base) > 0.1 || mine.value(p.x, base - 0.25, p.z) > 0
      })
    )
      continue
    if (
      [...structures.near(x, z, reach + 16)].some((e) =>
        e.boxes.some((b) => boxes.some((q) => overlap(q, b))),
      )
    )
      continue
    const mesh = g.mesh('Veyra · ' + kind, scene, build.materials.solid)
    mesh.rotation.y = Math.atan2(dx, dz)
    mesh.position.set(x, y, z)
    mesh.freezeWorldMatrix()
    build.materials.attach(mesh)
    structures.features.set('trace:' + kind, { x, z, boxes, trace: true })
    placed.push(t)
  }
  plan.traces = placed
  const trees = region.trees
  let write = 0
  for (let i = 0; i < trees.length; i += 5) {
    const x = trees[i],
      z = trees[i + 2]
    if (
      placed.some((t) => {
        if (t.kind === 'monitor') return false
        const a = (x - t.x) * t.dz - (z - t.z) * t.dx,
          c = (x - t.x) * t.dx + (z - t.z) * t.dz
        if (t.kind === 'road' || t.kind === 'across')
          return c >= -38 && c <= 5 && Math.abs(a) < (c < -15 ? 7 : 14)
        return Math.abs(a) < 10 && Math.abs(c) < (t.kind === 'rail' || t.kind === 'glasshouse' ? 16 : 9)
      })
    )
      continue
    if (write !== i) trees.copyWithin(write, i, i + 5)
    write += 5
  }
  region.trees = trees.slice(0, write)
}
