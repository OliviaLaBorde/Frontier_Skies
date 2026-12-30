import { HALF, STEP, indexAt, shoreByte } from './field.ts'
import { clamp, hash, noise, random, smooth } from './noise.ts'

export type Reef = { x: number; z: number; radius: number; height: number; pad: number }
export const crownLanding = { x: -1120, z: -1792, height: 156, radius: 92, pad: 27 }

// The outer breakaway belt uses its own stream. Complete the original
// land and forest first so loading an existing world never re-rolls roots.
export function growReefs(
  h: Float32Array,
  keel: Float32Array,
  cover: Uint8Array,
  seed: number,
  type?: string,
) {
  const reefs: Reef[] = []
  const ridge = noise(seed + 9304)
  function add(site: Reef) {
    const { x, z, radius: r, height: y, pad } = site
    const limit = r + 12
    if (Math.max(Math.abs(x), Math.abs(z)) + limit > HALF - 24) return
    if (reefs.some((a) => Math.hypot(a.x - x, a.z - z) < a.radius + r + 23)) return
    // Reject an entire intrusion if its lip or the surrounding edit cells
    // could touch old terrain. Every accepted shelf has air on all sides.
    const margin = limit + 2 * STEP
    for (let v = -margin; v <= margin; v += STEP)
      for (let u = -margin; u <= margin; u += STEP) {
        const i = indexAt(x + u, z + v)
        if (h[i] !== keel[i]) return
      }
    // Include the final interpolated cells outside the lip in the barren
    // mask so grass cannot grow on the invisible join to the old grid.
    const border = limit + STEP
    for (let u = -border; u <= border; u += STEP)
      for (const v of [-border, border]) {
        cover[4 * indexAt(x + u, z + v) + 1] = 255
        cover[4 * indexAt(x + v, z + u) + 1] = 255
      }
    const rng = random(hash(x, z, seed + 499))
    const a = 6.28 * rng(),
      c = Math.cos(a),
      s = Math.sin(a)
    const deep = r * (0.65 + 0.84 * rng())
    const stepHeight = clamp(r * 0.095, 1.4, 7)
    const lip = y - Math.max(6, r * 0.34)
    for (let v = -limit; v <= limit; v += STEP)
      for (let u = -limit; u <= limit; u += STEP) {
        const i = indexAt(x + u, z + v)
        // Reserve the maximum canopy-density byte for barren mineral sites.
        cover[i * 4 + 1] = 255
        const p = (u * c + v * s) / r,
          q = (v * c - u * s) / r
        const warp = ridge(p * 2.1 + x, q * 2.4 + z)
        const tooth = ridge(p * 6.9 + z, q * 6.5 + x)
        const d = Math.max(
          Math.abs(p) * 0.94,
          Math.abs(0.48 * p + 0.96 * q),
          Math.abs(0.59 * p - 0.92 * q),
          Math.hypot(p, q) * 0.94,
        )
        const edge = Math.min(0.945 - Math.hypot(p, q) * 0.91, 0.85 - d + 0.24 * warp + 0.084 * tooth)
        if (edge <= 0) {
          // An elevated common lip has zero thickness. It is discarded on
          // both skins, including the transition back to the old void grid.
          h[i] = keel[i] = lip
          continue
        }
        const radial = Math.hypot(u, v)
        const t = smooth(pad, pad + Math.max(5, r * 0.21), radial)
        const slab = warp * 2 + q * 2.9 + p * 0.84 + tooth * 0.54
        const terraces = Math.floor(slab) + smooth(0.32, 0.61, slab - Math.floor(slab))
        const top = y + t * (terraces * stepHeight + tooth * 2.2) - smooth(0.17, 0, edge) * r * 0.195
        const drop =
          deep *
          Math.sqrt(clamp(edge * 1.32)) *
          (0.7 + 0.41 * warp + 0.34 * tooth + 0.52 * (1 - smooth(0.05, 0.39, d)))
        h[i] = Math.max(lip + 2, top)
        keel[i] = lip - 2 - drop
        cover[i * 4] = shoreByte(h[i])
      }
    reefs.push(site)
  }
  add(crownLanding)
  // Frame the release corridor. Keep a clear route south along X -616.
  if (type) {
    const scatter = random(seed + 925)
    const count = type === 'Fractured' ? 28 : type === 'Archipelago' ? 19 : type === 'Mineral' ? 25 : 12
    for (let i = 0; i < 150 && reefs.length < count; i++) {
      const a = scatter() * 6.283,
        d = 1100 + scatter() * 1130
      const x = 4 * Math.round((d * Math.cos(a)) / 4),
        z = 4 * Math.round((d * Math.sin(a)) / 4)
      const radius = 32 + 4 * Math.floor(15 * scatter())
      if (Math.abs(x + 616) < radius + 98 || Math.hypot(x + 236, z + 1350) < 260) continue
      add({ x, z, height: 28 + Math.round(scatter() * 302), radius, pad: radius >= 52 ? 16 : 5 })
    }
  } else
    for (const [x, z, radius, height] of [
      [-752, -1516, 48, 226],
      [-872, -1488, 44, 185],
      [-520, -1664, 32, 265],
      [-972, -1876, 48, 116],
      [-1304, -1704, 64, 225],
      [-1560, -1620, 84, 103],
      [612, -1792, 64, 204],
      [1008, -1816, 92, 92],
      [1704, -1312, 80, 149],
      [1792, 256, 68, 225],
      [1328, 1536, 84, 176],
      [-1840, 192, 64, 108],
      [-1480, 1328, 80, 156],
      [-976, 1728, 80, 249],
    ])
      add({ x, z, radius, height, pad: radius > 47 ? 16 : 6 })
  const rng = random(seed + 77193)
  for (const site of [...reefs]) {
    for (let j = 0; j < (type ? 18 : 32); j++) {
      const theta = rng() * 6.283,
        distance = site.radius + 36 + rng() * 135
      const x = 4 * Math.round((site.x + distance * Math.cos(theta)) / 4)
      const z = 4 * Math.round((site.z + distance * Math.sin(theta)) / 4)
      const radius = 12 + 4 * Math.floor(rng() ** 2 * 5)
      const height = 4 * Math.round((site.height + 32 + 99 * Math.sin(theta * 2) + 115 * (rng() - 0.5)) / 4)
      if (Math.abs(x + 616) < radius + 79 || Math.hypot(x + 236, z + 1350) < 250 || height < 15) continue
      add({ x, z, radius, height, pad: 0 })
    }
  }
  return reefs
}

// Keep the actual four-metre triangles for small shards even from afar.
// Coarser 32 m samples would join neighbouring lips or erase thin spurs.
export const intersectsReef = (a: Reef, x: number, z: number, size: number) =>
  Math.max(Math.abs(x + size * 0.5 - a.x), Math.abs(z + size * 0.5 - a.z)) <= size * 0.5 + a.radius + 16
