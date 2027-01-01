import type { Scene } from '@babylonjs/core/scene'
import type { Builder } from '../build/builder'
import type { Structures } from '../build/structures'
import type { Journal } from './journal'
import type { Climate } from './climate'
import { Geometry, TAU, type Point } from '../render/geometry'
import { budAt, sproutAt, seeds, moonlight, planter } from './moonveil'

function plant() {
  const foliage = new Geometry(),
    bud = new Geometry(),
    bloom = new Geometry()
  const green = 0x419c82
  // Two cupped halves meet at a raised midrib. The pale petals repeat the glaze pattern.
  function blade(
    g: Geometry,
    angle: number,
    height: number,
    length: number,
    width: number,
    rise: number,
    arch: number,
    colors: number[],
    finish: number,
  ) {
    const point = (t: number, side: number): Point => {
      const bulge = Math.sin(Math.PI * t),
        r = 0.012 + t * length,
        w = width * bulge * side
      return [
        r * Math.cos(angle) - w * Math.sin(angle),
        height + t * rise + bulge * (arch + Math.abs(side) * 0.024),
        r * Math.sin(angle) + w * Math.cos(angle),
      ]
    }
    for (const side of [-1, 1])
      for (let i = 0; i < 6; i++) {
        const a = i / 6,
          b = (i + 1) / 6
        // Taper the colour at the edges while leaving the central vein bright.
        const start = g.positions.length / 3
        for (const [t, edge] of [
          [a, 0],
          [a, side],
          [b, side],
          [b, 0],
        ]) {
          const tone = colors[Math.min(2, Math.floor(t * 3))]
          g.vertex(point(t, edge), tone, finish)
          if (edge)
            for (let c = 1; c <= 3; c++) g.colors[g.colors.length - 1 - c] *= g === bloom ? 0.54 : 0.76
        }
        g.indices.push(start, start + 1, start + 2, start, start + 2, start + 3)
      }
  }
  const stem = (y: number): Point => [0, y, 0]
  foliage.tube(stem(-0.02), stem(0.49), 0.023, green, 0.23, 0.012, 10)
  for (let i = 0; i < 9; i++) {
    const y = 0.027 + i * 0.036
    blade(
      foliage,
      i * 2.4,
      y,
      0.32 - y * 0.48,
      0.095 - y * 0.09,
      0.023 + i * 0.013,
      0.115,
      [0x184a49, green, 0x8acba3],
      0.23,
    )
  }
  bud.loft(
    'y',
    [
      [0, 0, 0, 0.017, 0.017],
      [0, 0.088, 0, 0.082, 0.082],
      [0, 0.15, 0, 0.052, 0.052],
      [0, 0.21, 0, 0.006, 0.006],
    ],
    0xd9e7c6,
    0.87,
    0.23,
    12,
  )
  bloom.tube(stem(-0.025), stem(0.034), 0.083, 0xba6213, 0.815, 0.07, 24)
  for (let i = 0; i < 8; i++) {
    const a = (i * TAU) / 8
    blade(bloom, a, 0, 0.326, 0.093, 0.085, -0.042, [0x255977, 0x83b1c4, 0x5793bf], 0.811)
    blade(bloom, a + 0.36, 0.009, 0.193, 0.049, 0.112, -0.024, [0xbf7129, 0xe4c892, 0xc2e0d7], 0.811)
    const x = 0.052 * Math.cos(a),
      z = 0.052 * Math.sin(a)
    bloom.tube([x, 0.025, z], [x, 0.073, z], 0.006, 0xd98a1c, 0.815, 0.014, 7)
  }
  // Luminous sepals carry a trace of the flower's colour down the stem.
  for (let i = 0; i < 5; i++)
    blade(
      bloom,
      i * 2.4,
      -0.07 - i * 0.046,
      0.17 + i * 0.018,
      0.051,
      0.03,
      0.066,
      [0x031310, 0x0b332e, 0x16463c],
      0.811,
    )
  return [foliage, bud, bloom]
}

export function moonveilModel(
  scene: Scene,
  structures: Structures,
  build: Builder,
  book: Journal,
  climate: Climate,
) {
  const site = structures.digSites.find((d) => d.kind === 'glasshouse')
  if (!site && !book.moonveil) return
  const mesh = (g: Geometry, name: string) => {
    const m = g.mesh(name, scene, build.materials.solid)
    build.materials.attach(m)
    return m
  }
  const vial = () => {
    if (!site || book.moonveil) return
    const g = new Geometry()
    const band = (y: number, h: number, r: number, color: number, code = 0.775) =>
      g.tube([0, y, 0], [0, y + h, 0], r, color, code, r, 24)
    band(0, 0.35, 0.142, 0x135251)
    band(0.024, 0.035, 0.15, 0xf2ae45)
    band(0.34, 0.077, 0.155, 0xf2ae45)
    band(0.416, 0.017, 0.107, 0x225755)
    for (const side of [-1, 1]) {
      const x = 0.14 * side
      for (let i = 0; i < 8; i++) {
        const a = (TAU * i) / 8
        g.tube(
          [x, 0.2, 0],
          [x, 0.2 + 0.095 * Math.sin(a), 0.095 * Math.cos(a)],
          0.012,
          0xf2f4dc,
          0.23,
          0.025,
          7,
        )
      }
      g.tube([x, 0.2, 0], [x * 1.16, 0.2, 0], 0.036, 0xffc05a, 0.813)
    }
    const tin = mesh(g, 'Moonveil · seed tin'),
      pos = site.world(seeds.a, seeds.c)
    tin.position.set(pos.x, site.floor + 0.855, pos.z)
    tin.rotation.y = Math.atan2(site.world(0, 1).x - site.x, site.world(0, 1).z - site.z)
    return tin
  }
  const tin = vial()
  let plants: ReturnType<typeof mesh>[] | undefined,
    openness = 0
  scene.onBeforeRenderObservable.add(() => {
    const m = book.moonveil
    if (!m) return
    tin?.setEnabled(false)
    const pot = planter(m, structures)
    if (!pot) {
      plants?.forEach((o) => o.setEnabled(false))
      return
    }
    if (!plants)
      plants = plant().map((g, i) =>
        mesh(g, ['Moonveil · foliage', 'Moonveil · bud', 'Moonveil · blossom'][i]),
      )
    const [leaves, bud, flower] = plants
    const scale =
      m.growth < sproutAt
        ? 0.06 + m.growth * 0.008
        : 0.25 + (0.75 * (m.growth - sproutAt)) / (budAt - sproutAt)
    leaves.setEnabled(true)
    leaves.position.set(pot.x, pot.y + 0.437, pot.z)
    leaves.scaling.setAll(scale)
    const night = m.growth >= budAt && moonlight(climate.hour)
    openness += (Number(night) - openness) * Math.min(1, scene.getEngine().getDeltaTime() * 0.003)
    for (const o of [bud, flower]) o.position.set(pot.x, pot.y + 0.437 + 0.475 * scale, pot.z)
    bud.setEnabled(m.growth >= sproutAt && openness < 0.98)
    bud.scaling.setAll(scale * (1 - openness))
    flower.setEnabled(openness > 0.02)
    flower.scaling.setAll(openness)
  })
}
