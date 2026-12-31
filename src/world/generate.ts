import { formWorld } from './formation.ts'
import type { Recipe } from './recipe.ts'
import { groveSpecies } from './botany.ts'
import { createHabitats } from './habitats.ts'
import { growReefs } from './reefs.ts'
import { suspend, rimApron } from './island.ts'
import { shoreByte, geography, ground, HALF, SIZE, STEP, START, type Region, slope } from './field.ts'
import { relief } from './relief.ts'
import { clamp, hash, noise, random, smooth } from './noise.ts'
import { treeSize, canopyWeight } from './ecology.ts'

export function generate(seed: number, floating = false, recipe?: Recipe): Region {
  const heights = new Float32Array(SIZE * SIZE)
  const cover = new Uint8Array(SIZE * SIZE * 4)
  const formed = recipe ? formWorld(heights, recipe) : undefined
  const formation = formed?.plan
  const shape = geography(seed),
    n = noise(seed + 158)
  if (!formed)
    for (let j = 0, k = 0; j < SIZE; j++)
      for (let i = 0; i < SIZE; i++, k++) heights[k] = shape(i * STEP - HALF, j * STEP - HALF)

  const keel = formed?.keel ?? (floating ? suspend(heights, seed) : undefined)
  const trees: number[] = []
  const rng = random(seed + 735)
  function plant(x: number, z: number, h: number, variant: number, planted = false) {
    x = Math.fround(x)
    z = Math.fround(z)
    const y = ground(heights, x, z)
    if (y < 2.4 || (floating && Math.hypot(x - rimApron.x, z - rimApron.z) < 34)) return
    if (
      formation &&
      (formation.sites.some((c) => Math.hypot(c.x - x, c.z - z) < 38) ||
        formation.landing.some((c) => Math.hypot(c.x - x, c.z - z) < 49) ||
        formation.gardens.some((c) => Math.hypot(c.x - x, c.z - z) < 45) ||
        formation.ancients.some((c) => Math.hypot(c.x - x, c.z - z) < 36) ||
        formation.portals.some((c) => Math.hypot(c.x - x, c.z - z) < 45))
    )
      return
    h = treeSize(heights, seed, x, z, y, h)
    if (!h) return
    // Thin existing cohorts without consuming another random draw or
    // changing identifiers at surviving roots. Keep the overlook framing.
    const openness = 0.27 + 0.24 * n(x / 82, z / 93)
    if (!planted && hash(Math.round(x * 8), Math.round(z * 8), seed + 903) / 4294967296 < openness) return
    trees.push(x, y, z, h, variant)
    const u = (x + HALF) / STEP,
      v = (z + HALF) / STEP
    for (let j = Math.max(0, Math.floor(v) - 2); j <= Math.min(SIZE - 1, v + 2); j++)
      for (let i = Math.max(0, Math.floor(u) - 2); i <= Math.min(SIZE - 1, u + 2); i++) {
        const k = 4 * (i + j * SIZE) + 2
        cover[k] = Math.max(
          cover[k],
          230 * clamp(1 - (((u - i) ** 2 + (v - j) ** 2) * 0.018 * 900) / (h * h)),
        )
      }
  }

  for (let j = 0, k = 0; j < SIZE; j++)
    for (let i = 0; i < SIZE; i++, k++) {
      const x = i * STEP - HALF,
        z = j * STEP - HALF,
        y = heights[k]
      cover[k * 4] = shoreByte(y)
      if (y < 1 || y > 503) continue
      const grade = slope(heights, x, z)
      const t = n(x / 228, z / 255) + 0.5 * n(x / 78, z / 93) + 0.27 * n(x / 32, z / 36)
      const line = 299 + 48 * n(x / 270, z / 333)
      const clearing = formation
        ? smooth(
            49,
            93,
            Math.min(
              Math.hypot(x - formation.landing[0].x, z - formation.landing[0].z),
              Math.hypot(x - formation.landing[1].x, z - formation.landing[1].z),
            ),
          )
        : Math.min(
            smooth(77, 141, Math.hypot(x + 646, z + 815)),
            smooth(70, 121, Math.hypot(x - 771, z + 162)),
          )
      const sight = Math.abs(x - START.x - 0.31 * (z - START.z)) - Math.max(0, z - START.z) * 0.55
      const view = formation
        ? 1
        : Math.max(smooth(15, 43, sight), smooth(182, 269, z - START.z), smooth(0, 53, START.z - z))
      const forest = smooth(1.6, 7, y) * smooth(line, line - 99, y) * smooth(1, 0.42, grade) * view * clearing
      // Veyra's low-gradient meadows need clear sight lines between forest stands.
      const meadow = recipe?.version === 3 ? 0.02 + 0.98 * smooth(-0.15, 0.27, t + grade * 0.6) : 1
      const density = Math.min(
        0.995,
        forest * (0.089 + 0.9 * smooth(-0.32, 0.29, t)) * (formation?.density ?? 1) * meadow,
      )
      // Keep the original draw schedule for all seeded candidates. Only
      // the ground tint and final, jittered placements use the new filter.
      cover[k * 4 + 1] = 255 * density * canopyWeight(grade)
      if (i < SIZE - 1 && j < SIZE - 1 && rng() < density * 0.7) {
        const height = (6 + 12 * rng() + 3 * density) * (1 - 0.35 * smooth(210, 425, y))
        plant(x + 0.25 + 3.5 * rng(), z + 0.25 + 3.5 * rng(), height, rng())
      }
    }
  if (!formation)
    for (const [dx, dz, h] of [
      [-5, 15, 12],
      [-11, 22, 19],
      [-13, 12, 11],
      [22, 14, 14],
      [32, 22, 20],
      [27, 21, 11],
      [40, 45, 22],
      [-19, 51, 19],
      [-24, 54, 13],
      [-22, 48, 10],
      [-18, 63, 9],
      [73, 62, 18],
      [69, 65, 12],
    ])
      plant(START.x + dx, START.z + dz, h, rng(), true)
  const reefs = keel
    ? growReefs(heights, keel, cover, formation?.seeds.geology ?? seed, formation?.recipe.type)
    : undefined
  const habitats = keel ? createHabitats(heights, keel, seed, formation) : undefined
  if (habitats) {
    const choose = groveSpecies(seed, habitats)
    for (let i = 0; i < trees.length; i += 5) {
      const kind = choose(trees[i], trees[i + 1], trees[i + 2])
      // Keep the original root IDs and random draw schedule.
      if (kind === 4) trees[i + 3] = Math.min(39, trees[i + 3] * 1.68)
      if (kind === 5) trees[i + 4] = 0.17 + 0.09 * trees[i + 4] + 0.13 * n(trees[i] / 184, trees[i + 2] / 184)
    }
  }
  return {
    seed,
    formation,
    keel,
    reefs,
    habitats,
    relief: relief(heights),
    heights,
    cover,
    trees: new Float32Array(trees),
  }
}

// Sweep orthogonal to the dominant sunlight axis. Carry the upstream horizon
// down one row at a time, interpolating between the two neighboring rays.
export function shade(region: Region, sx: number, sy: number, sz: number) {
  const { heights, trees, cover } = region
  const row = Math.abs(sz) > Math.abs(sx)
  const major = row ? sz : sx,
    minor = row ? sx : sz
  const rise = (STEP * sy) / Math.max(0.001, Math.abs(major))
  const shift = minor / Math.max(0.001, Math.abs(major))
  let prev = new Float32Array(SIZE).fill(-1000),
    next = new Float32Array(SIZE)
  for (let j = 0; j < SIZE; j++) {
    const a = major > 0 ? SIZE - 1 - j : j
    for (let i = 0; i < SIZE; i++) {
      const k = row ? a * SIZE + i : i * SIZE + a
      const p = clamp(i + shift, 0, SIZE - 1),
        l = Math.floor(p),
        r = Math.min(SIZE - 1, l + 1)
      const horizon = prev[l] + (prev[r] - prev[l]) * (p - l) - rise
      // An elevated common lip has no mass to cast a shadow.
      next[i] = region.keel && region.keel[k] >= heights[k] ? horizon : Math.max(heights[k], horizon)
      cover[k * 4 + 3] = 255 * smooth(0, 9, horizon - heights[k])
    }
    ;[prev, next] = [next, prev]
  }
  // Sample the projected crowns for middle and far-field forest shadows.
  for (let i = 0; i < trees.length; i += 5) {
    if (trees[i + 1] < -100) continue
    const x = trees[i],
      z = trees[i + 2],
      h = trees[i + 3]
    const span = h / Math.max(0.19, sy)
    for (let s = span * 0.16; s < span; s += 3) {
      const u = (x - sx * s + HALF) / STEP,
        v = (z - sz * s + HALF) / STEP
      const a = Math.floor(u),
        b = Math.floor(v)
      if (a < 0 || a >= SIZE - 1 || b < 0 || b >= SIZE - 1) continue
      for (let j = b; j <= b + 1; j++)
        for (let l = a; l <= a + 1; l++) {
          const k = (j * SIZE + l) * 4 + 3
          cover[k] = Math.max(cover[k], 235 * clamp(1 - ((l - u) ** 2 + (j - v) ** 2) * 0.71))
        }
    }
  }
}
