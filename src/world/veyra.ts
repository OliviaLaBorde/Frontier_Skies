import { HALF, SIZE, STEP } from './field.ts'
import type { Formation } from './formation.ts'
import { rimApron, rimLevel, shelf } from './island.ts'
import { clamp, mix, noise, random, smooth } from './noise.ts'
import { streams, type Recipe } from './recipe.ts'

// The valley and range share a coordinate frame. The fracture cuts across both,
// so a plain on one side of a gap continues at the same grade on the other.
export function veyra(h: Float32Array, recipe: Extract<Recipe, { version: 3 }>) {
  const seeds = streams(recipe)
  const rng = random(seeds.geography)
  const n = noise(seeds.geography)
  const g = noise(seeds.geology)
  const tune = (i: number) => ((recipe.tuning?.[i] ?? 50) - 50) / 50
  const breaks = tune(0),
    relief = tune(1),
    water = 1 + 0.28 * tune(4)
  const angle = rng() * Math.PI * 2,
    cs = Math.cos(angle),
    sn = Math.sin(angle)
  const phase = rng() * Math.PI * 2
  const lake = (a: number, c: number, r: number) => ({
    x: Math.round(a * cs - c * sn),
    z: Math.round(a * sn + c * cs),
    radius: Math.round(r * water),
  })
  const lakes = [
    lake(-76 + 110 * rng(), -90 + 165 * rng(), 390 + rng() * 62),
    lake(-715 - rng() * 84, 440 + rng() * 130, 160 + rng() * 64),
  ]
  // Each lake owns an extra 62 m of shoreline in both physics and the shader.
  // Scale both basins together if high water would flood the intervening land.
  const [main, pond] = lakes
  const separation = Math.hypot(main.x - pond.x, main.z - pond.z)
  const scale = (separation - 132) / (main.radius + pond.radius)
  if (scale < 1) for (const l of lakes) l.radius = Math.floor(l.radius * scale)
  const plan: Formation = {
    recipe,
    seeds,
    lakes,
    gardens: [],
    landing: [],
    sites: [],
    ancients: [],
    portals: [],
    tint: random(seeds.climate)() * 2 - 1,
    density: 0.87 * (1 + 0.75 * tune(2)),
    dominant: Math.floor(random(seeds.ecology)() * 6),
  }
  const keel = new Float32Array(h.length)
  // Temporary pre-fracture surface for fitting historical routes. This stays
  // in the worker and never replaces a playable height or a save layer.
  const original = new Float32Array(h.length)
  const peaks = Array.from({ length: 6 }, (_, i) => ({
    along: -1280 + i * 502 + 158 * rng(),
    height: 365 + 195 * rng(),
    width: 300 + 170 * rng(),
  }))
  for (let j = 0, k = 0; j < SIZE; j++)
    for (let i = 0; i < SIZE; i++, k++) {
      const x = i * STEP - HALF,
        z = j * STEP - HALF
      const a = x * cs + z * sn,
        c = z * cs - x * sn
      const broad = n(x / 558, z / 524),
        fold = n(x / 235 + 8, z / 266)
      const detail = g(x / 117, z / 124)
      const u = a + 126 * broad + 41 * fold + 14 * detail
      const v = c + 118 * n(x / 422 + 4, z / 514) + 22 * g(x / 93, z / 102)

      // A wide floodplain cut by a meandering dry channel and flanked by hills.
      // Keep short-wavelength detail out of the valley floor even at high relief.
      const channel = Math.abs(a + 370 + 174 * Math.sin(c / 377 + phase) + 35 * fold)
      const rolling = smooth(245, 880, channel + 102 * broad)
      const floor = 30 + 10 * broad + 2.4 * fold + 0.38 * detail - 6 * smooth(148, 13, channel)
      const hills = Math.max(3, 52 + 48 * broad + 21 * fold + 4 * detail)
      let y = floor + rolling * hills * (1 + 0.4 * relief)
      const across = u - 813 - 133 * Math.sin(v / 395 + phase)
      if (Math.abs(across) < 590) {
        let summit = 0
        for (const p of peaks) {
          const d = (v - p.along) / p.width
          summit = Math.max(summit, p.height * Math.max(0, 1 - d * d * 0.62))
        }
        const flank = smooth(544, 0, Math.abs(across))
        const ribs = Math.abs(g(u / 274, v / 252) + 0.26 * g(x / 88, z / 86) + 0.09 * g(x / 35, z / 32))
        // A tributary once crossed this range. Keep a low winding route from
        // the lake through the divide even when the peaks are at maximum relief.
        const pass = smooth(40, 430, Math.abs(c + 77 * Math.sin(a / 269 + phase) + 42 * fold))
        y += summit * flank * (1 - 0.34 * ribs) * (1 + 0.29 * relief) * pass
      }
      y = clamp(y, 9, 810) + 0.24 * n(x / 36, z / 38)

      // Offset fracture planes form long scarps. Split two margins into slabs
      // without moving the land, so soil and rock still line up across each cut.
      const warp = 89 * fold + 33 * detail + 14 * g(x / 34, z / 29)
      const r = 1540 - 74 * breaks
      let edge =
        Math.min(
          r - Math.abs(u + 0.11 * v),
          r - Math.abs(v - 0.16 * u),
          1880 - Math.abs(0.82 * u + 0.67 * v),
          1860 - Math.abs(0.72 * u - 0.76 * v),
        ) + warp
      const slit = Math.min(
        Math.abs(u + 1340 - 0.17 * v + warp * 0.6),
        Math.abs(v - 1410 + 0.26 * u - 0.45 * warp),
      )
      edge = Math.min(edge, slit - (57 + 37 * breaks))
      let shore = Infinity
      for (const l of lakes) {
        const dx = x - l.x,
          dz = z - l.z
        const distance = Math.sqrt(dx * dx + dz * dz)
        if (distance > l.radius + 380) continue
        const along = dx * cs + dz * sn,
          cross = dz * cs - dx * sn
        const curved = along * 1.19 + 0.13 * l.radius * Math.sin((4 * cross) / l.radius)
        shore = Math.min(
          shore,
          Math.max(
            distance - l.radius - 24,
            Math.sqrt(curved * curved + cross * cross) - l.radius * (0.95 + 0.13 * fold) + 17 * detail,
          ),
        )
        // Keep the padded water zone in solid terrain, including at max water.
        edge = Math.max(edge, l.radius + 133 - distance)
      }
      if (shore < 265) {
        const beach = shore < 0 ? Math.max(-54, shore * 0.24) : Math.min(12, shore * 0.11)
        y = mix(beach, y, smooth(22, 265, shore))
      }
      original[k] = y
      const cape = Math.hypot(x - rimApron.x, z - rimApron.z)
      const hangar = Math.hypot(x - shelf.x, z - shelf.z)
      edge = Math.max(edge, 184 - hangar, 292 - Math.hypot(x + 616, z + 1250))
      edge = mix(edge, z + 1457 + 18 * detail, smooth(234, 65, Math.abs(x + 616)) * smooth(-1250, -1390, z))
      edge = Math.min(edge, 1940 - Math.max(Math.abs(x), Math.abs(z)), Math.hypot(x + 1120, z + 1792) - 184)
      const seam = -105 + 41 * detail + 15 * fold
      if (edge <= 0) {
        h[k] = keel[k] = seam
        continue
      }
      // Leave the old surface intact right up to a narrow band of broken rock.
      const rise = clamp(edge / 39) ** 0.39
      const face = mix(seam, y, rise) + 7 * Math.sin(22 * rise + fold * 3) * Math.sin(Math.PI * rise)
      h[k] = mix(rimLevel, face, smooth(22, 152, cape))
      const teeth = (1 - Math.abs(g(u / 90, v / 107))) ** 8
      const thickness = 124 + 216 * smooth(0, 780, edge) + 0.24 * Math.max(0, y) + 71 * fold + 92 * teeth
      const bottom = seam - thickness * clamp(edge / 112) ** 0.51
      keel[k] = Math.min(
        h[k] - 0.1,
        mix(shelf.altitude + 1.4 * detail, Math.max(-754, bottom), smooth(52, 125, hangar)),
      )
    }
  return { keel, plan, original }
}
