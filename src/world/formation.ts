import { HALF, SIZE, STEP, ground, slope } from './field.ts'
import { keels, rimApron, rimLevel, shelf, waters } from './island.ts'
import { clamp, mix, noise, random, smooth } from './noise.ts'
import { streams, type Recipe } from './recipe.ts'
import { veyra } from './veyra.ts'
import { districtSurvey, type Trace } from './district.ts'

export type Spot = { x: number; z: number }
export type Lake = Spot & { radius: number }
export type Bench = Spot & { y: number }
export type Formation = {
  traces?: Trace[]
  recipe: Recipe
  seeds: ReturnType<typeof streams>
  lakes: Lake[]
  gardens: Bench[]
  landing: Bench[]
  sites: Bench[]
  ancients: (Bench & { height: number })[]
  portals: Bench[]
  tint: number
  density: number
  dominant: number
}

function profile(r: Recipe) {
  const { type } = r
  const seeds = streams(r)
  const rand = random(seeds.geography)
  const broken = type === 'Fractured',
    chain = type === 'Archipelago',
    caldera = type === 'Caldera'
  const green = type === 'Verdant',
    high = type === 'Highlands',
    ore = type === 'Mineral'
  const tilt = rand() * Math.PI * 2
  const axis = { x: Math.cos(tilt), z: Math.sin(tilt) }
  const center = { x: Math.round((rand() - 0.5) * 486), z: Math.round((rand() - 0.5) * 425) }
  const water = 1 + ((r.tuning?.[4] ?? 50) - 50) * 0.0065
  const lakes: Lake[] = [
    {
      ...center,
      radius: Math.round(water * ((caldera ? 482 : chain ? 179 : high || ore ? 168 : 334) + rand() * 118)),
    },
  ]
  const count = caldera ? 1 : chain ? 3 : green ? 4 : 1 + Math.floor(rand() * 3)
  for (let i = 0; i < 60 && lakes.length < count; i++) {
    const a = rand() * Math.PI * 2,
      d = 693 + rand() * 436
    const x = Math.round(center.x + d * Math.cos(a)),
      z = Math.round(center.z + d * Math.sin(a)),
      radius = Math.round(water * (119 + rand() * 111))
    if (
      z - radius < -1130 ||
      Math.max(Math.abs(x), Math.abs(z)) + radius > 1490 ||
      lakes.some((l) => Math.hypot(x - l.x, z - l.z) < radius + l.radius + 176)
    )
      continue
    lakes.push({ x, z, radius })
  }
  const masses = Array.from({ length: chain ? 16 : broken ? 8 : 5 }, (_, i) => {
    const a = tilt + (6.283 * i) / (chain ? 16 : broken ? 8 : 5)
    const dist = chain ? (i % 2 ? 1350 : 854) + rand() * 211 : 1230 + rand() * 455
    return {
      x: Math.cos(a) * dist,
      z: Math.sin(a) * dist,
      radius: (chain ? 137 : 208) + rand() * (chain ? 215 : 306),
    }
  })
  const spines = Array.from({ length: high ? 10 : green ? 4 : 7 }, (_, i) => {
    const a = tilt + 2.4 * i,
      dist = 620 + rand() * 780
    return {
      x: Math.cos(a) * dist,
      z: Math.sin(a) * dist,
      w: 221 + rand() * 326,
      d: 502 + rand() * 630,
      angle: rand() * 1.7 - 0.85,
      h: (high ? 485 : green ? 228 : 340) + rand() * 281,
    }
  })
  const eco = random(seeds.ecology)
  return {
    chain,
    broken,
    caldera,
    green,
    high,
    ore,
    axis,
    masses,
    spines,
    plan: {
      recipe: r,
      seeds,
      lakes,
      gardens: [],
      landing: [],
      sites: [],
      portals: [],
      ancients: [],
      tint: random(seeds.climate)() * 2 - 1,
      density:
        (chain ? 0.86 : ore ? 0.37 : green ? 0.94 : high ? 0.74 : 0.86) *
        (1 + ((r.tuning?.[2] ?? 50) - 50) * 0.015),
      dominant: green ? 1 : ore ? 5 : high ? 2 : Math.floor(eco() * 6),
    } as Formation,
  }
}

// Both skins meet at each dry rim. Lakes are carved only inside solid
// catchments. Their padded footprints are shared with physics and the GPU.
export function formWorld(h: Float32Array, r: Recipe) {
  if (r.version === 3) {
    const { keel, plan, original } = veyra(h, r)
    keels.set(h, keel)
    waters.set(h, plan.lakes)
    survey(h, keel, plan)
    plan.traces = districtSurvey(h, keel, original, plan)
    return { keel, plan }
  }
  const { plan, chain, broken, caldera, green, high, ore, axis, masses, spines } = profile(r)
  const b = new Float32Array(h.length)
  const n = noise(plan.seeds.geography),
    g = noise(plan.seeds.geology)
  const lake = plan.lakes[0]
  const breaks = ((r.tuning?.[0] ?? 50) - 50) / 50
  const relief = 1 + ((r.tuning?.[1] ?? 50) - 50) * 0.009
  const customCoast = breaks !== 0 || (r.tuning?.[4] ?? 50) !== 50
  const rimMin = customCoast ? 146 : 136
  for (let j = 0, k = 0; j < SIZE; j++)
    for (let i = 0; i < SIZE; i++, k++) {
      const x = i * STEP - HALF,
        z = j * STEP - HALF
      const slow = n(x / 511, z / 534),
        grain = n(x / 128, z / 114)
      const u = x + slow * 144 + grain * 37 + 10 * n(x / 32, z / 41),
        v = z + 136 * n(x / 416 + 7, z / 371) + 36 * n(x / 87, z / 135) + 7 * n(x / 26, z / 22)
      const a = u * axis.x + v * axis.z,
        c = v * axis.x - u * axis.z
      const warped = Math.sqrt(a * a * 0.85 + c * c * 1.28)
      let edge = (chain ? 465 : broken ? 1290 : green ? 1635 : 1470) - warped
      for (const m of masses) {
        const dx = u - m.x,
          dz = v - m.z
        if (Math.abs(dx) < m.radius + 160 && Math.abs(dz) < m.radius + 160)
          edge = Math.max(edge, m.radius - Math.sqrt(dx * dx + dz * dz))
      }
      const fault = Math.abs(c + 111 * Math.sin(a / 218) + 76 * grain)
      if (broken) {
        const splits = Math.min(
          fault,
          Math.abs(a - 0.31 * c + 277),
          Math.abs(c - 791 - 0.28 * a),
          Math.abs(a + 651 + 0.2 * c),
        )
        edge = Math.min(edge, splits - 51 - 31 * slow)
      }
      if (breaks < 0)
        edge = Math.max(
          edge,
          (chain ? 465 : broken ? 1290 : green ? 1635 : 1470) - warped - breaks * (chain ? 584 : 245),
        )
      if (breaks > 0) {
        const channel = Math.min(fault, Math.abs(a + 0.38 * c - 595), Math.abs(c + 770 + 0.27 * a))
        // Already fragmented islands need enough interior for landing sites.
        edge = chain
          ? Math.min(edge - breaks * 20, channel + 348 - breaks * 364)
          : Math.min(edge - breaks * 120, channel + 348 - breaks * 434)
      }
      let coast = 1e4
      for (const l of plan.lakes) {
        const dx = x - l.x,
          dz = z - l.z
        const distance = Math.sqrt(dx * dx + dz * dz)
        // Keep a watertight inner catchment, erode the outside asymmetrically.
        const margin = chain ? Math.max(121, 169 + 94 * slow + 72 * grain) : Math.max(rimMin, 190 + 89 * slow)
        edge = Math.max(edge, l.radius + margin + (chain ? Math.max(0, breaks) * 92 : 0) - distance)
        const east = dx + grain * l.radius * 0.28,
          north = dz + slow * l.radius * 0.37
        const cross = east * axis.z - north * axis.x
        const along = east * axis.x + north * axis.z
        const narrow = caldera ? 1.07 : 1.34 + 0.29 * slow
        const d = Math.hypot(along, (cross + 0.14 * l.radius * Math.sin((along * 4) / l.radius)) * narrow)
        coast = Math.min(
          coast,
          Math.max(distance - l.radius - 36, d - l.radius * (0.89 + 0.12 * grain) + 9 * n(x / 52, z / 48)),
        )
      }
      const cape = Math.hypot(x - rimApron.x, z - rimApron.z),
        hangar = Math.hypot(x - shelf.x, z - shelf.z)
      edge = Math.max(
        edge,
        Math.max(144, 181 + slow * 98 + grain * 42) - hangar,
        249 + grain * 78 - Math.hypot(x + 604, z + 1240),
      )
      edge = mix(
        edge,
        z + 1457 + 25 * grain,
        smooth(229, 58, Math.abs(x - rimApron.x)) * smooth(-1265, -1380, z),
      )
      edge = Math.min(edge, 1940 - Math.max(Math.abs(x), Math.abs(z)), Math.hypot(x + 1120, z + 1792) - 176)
      const seam = -107 + 39 * g(x / 132, z / 136) + 16 * grain
      if (edge <= 0) {
        h[k] = b[k] = seam
        continue
      }
      let ridge = 0
      for (const s of spines) {
        const dx = a - s.x,
          dz = c - s.z
        const ex = (dx + s.angle * dz) / s.w,
          ez = (dz - s.angle * dx) / s.d
        ridge = Math.max(ridge, s.h * Math.max(0, 1 - Math.sqrt(ex * ex + ez * ez)))
      }
      if (caldera)
        ridge = Math.max(
          ridge,
          525 * smooth(390, 32, Math.abs(Math.hypot(u - lake.x, v - lake.z) - lake.radius - 427)),
        )
      let rock = 0
      for (let scale = 302, amp = 1; scale > 6; scale *= 0.485, amp *= 0.535)
        rock += amp * (0.28 - Math.abs(g((0.7 * x + 0.3 * u) / scale, (0.7 * z + 0.3 * v) / scale)))
      const crags = clamp(0.82 + 0.58 * rock, 0.32, 1.23)
      const ravine = smooth(56, 276, fault)
      const valley = smooth(23, 122, Math.abs(a - 460 + 108 * Math.cos(c / 159)))
      const hills = Math.max(16, (high ? 117 : 66) + 49 * slow + 37 * grain + 44 * rock)
      let height = (ridge * crags * relief + hills) * (0.28 + 0.72 * ravine) * (0.52 + 0.48 * valley)
      if (ore || broken) {
        const bed = height / 24
        height = mix(height, (Math.floor(bed) + smooth(0.22, 0.83, bed % 1)) * 24, 0.62)
      }
      height = Math.min(815, height) + 1.2 * n(x / 24, z / 25) + 0.5 * n(x / 9, z / 9)
      const beach = coast < 0 ? Math.max(-53, coast * 0.32) : Math.min(14, coast * 0.146)
      height = mix(beach, height, smooth(16, green ? 292 : 230, coast))
      if ((customCoast || relief !== 1) && coast > 14) height = Math.max(height, 2.5 * smooth(14, 24, coast))
      const rise = clamp(edge / (chain ? 48 : 74)) ** 0.43
      const rockFace =
        mix(seam, height, rise) + 9 * Math.sin(rise * 23 + grain * 4) * Math.sin(rise * Math.PI)
      h[k] = mix(rimLevel, rockFace, smooth(21, 85, cape))
      const mantle = 129 + smooth(0, 910, edge) * 217 + Math.max(0, height) * 0.27 + 68 * g(x / 180, z / 207)
      const teeth = (1 - Math.abs(g(u / 92, v / 100))) ** 9 * (84 + 47 * grain)
      const base = seam - (mantle + teeth + 23 * grain) * clamp(edge / 134) ** 0.51
      b[k] = Math.min(
        h[k] - 0.1,
        mix(shelf.altitude + 1.5 * n(x / 46, z / 55), Math.max(-756, base), smooth(52, 125, hangar)),
      )
    }
  keels.set(h, b)
  waters.set(h, plan.lakes)
  survey(h, b, plan)
  return { keel: b, plan }
}

// Rank usable benches on the actual two skins. A local blend removes
// jagged footing without levelling an island or filling a lake.
function survey(h: Float32Array, b: Float32Array, p: Formation) {
  const rng = random(p.seeds.landmarks),
    taken: Spot[] = [rimApron, shelf]
  const candidates: Bench[] = []
  for (let z = -1728; z <= 1728; z += 48)
    for (let x = -1728; x <= 1728; x += 48) {
      const y = ground(h, x, z)
      if (y < 6 || p.lakes.some((l) => Math.hypot(l.x - x, l.z - z) < l.radius + 112)) continue
      let safe = true
      for (let i = 0; i < 12; i++) {
        const dx = x + 98 * Math.cos(i * 0.524),
          dz = z + 98 * Math.sin(i * 0.524)
        if (ground(h, dx, dz) < 2 || ground(b, dx, dz) > -120) {
          safe = false
          break
        }
      }
      // Check the full footprint, including any narrow channel that
      // crosses the interior between the twelve early rejection samples.
      if (safe) {
        const k = ((z + HALF) / STEP) * SIZE + (x + HALF) / STEP
        for (let j = -21; j <= 21 && safe; j++)
          for (let i = -21; i <= 21; i++) {
            if (i * i + j * j > 441) continue
            const index = k + j * SIZE + i
            if (h[index] < 2 || h[index] - b[index] < 60) {
              safe = false
              break
            }
          }
      }
      if (safe) candidates.push({ x, z, y: Math.round(y) })
    }
  function bench(target: number, r: number) {
    let best = -Infinity,
      chosen: Bench | undefined
    for (const c of candidates) {
      let clearance = Infinity
      for (const t of taken) clearance = Math.min(clearance, Math.hypot(t.x - c.x, t.z - c.z))
      if (clearance < 169) continue
      const score =
        Math.min(530, clearance) * 0.2 + rng() * 70 - Math.abs(c.y - target) * 0.65 - 130 * slope(h, c.x, c.z)
      if (score > best) {
        best = score
        chosen = c
      }
    }
    if (!chosen) throw Error('No accessible terrain bench')
    const { x, z, y } = chosen
    taken.push(chosen)
    const blend = r + 36
    for (let j = -blend; j <= blend; j += 4)
      for (let i = -blend; i <= blend; i += 4) {
        const d = Math.hypot(i, j)
        if (d >= blend) continue
        const k = ((z + j + HALF) / STEP) * SIZE + (x + i + HALF) / STEP
        h[k] = mix(y, h[k], smooth(r, blend, d))
      }
    return chosen
  }
  // In a very low archipelago, reserve an elevated ridge for the snow
  // habitat before allocating the lower benches.
  if (!h.some((v) => v > 375)) {
    const peak = bench(450, 28)
    for (let dz = -84; dz <= 84; dz += STEP)
      for (let dx = -84; dx <= 84; dx += STEP) {
        const k = ((peak.z + dz + HALF) / STEP) * SIZE + (peak.x + dx + HALF) / STEP
        h[k] += (395 - peak.y) * smooth(84, 0, Math.hypot(dx, dz))
      }
  }
  p.landing = [bench(64, 48), bench(123, 48)]
  p.sites = [14, 89, 63, 144, 465, 19].map((y) => bench(y, 36))
  for (let i = 0; i < (p.recipe.type === 'Verdant' ? 5 : 3); i++)
    p.ancients.push({ ...bench(38 + 134 * rng(), 28), height: Math.round(88 + 61 * rng()) })
  if (p.recipe.type === 'Mineral') {
    // Expose a pair of crystal gardens with clear centres.
    for (let i = 0; i < 2; i++) p.gardens.push(bench(88 + 99 * rng(), 44))
  }
  const g = noise(p.seeds.geology + 1)
  // A freestanding fin and a domed crag. The mine field cuts a through
  // arch in the former and a recessed cave in the latter.
  for (let i = 0; i < 2; i++) {
    const portal = bench(77 + 150 * rng(), 44)
    p.portals.push(portal)
    for (let j = -44; j <= 44; j += 4)
      for (let a = -44; a <= 44; a += 4) {
        const x = portal.x + a,
          z = portal.z + j
        const vein = g(x / 22, z / 21)
        const dist = Math.hypot(a * 0.93, (j + 5 * vein) * (i ? 1.05 : 2.78))
        const peak = Math.max(i ? 24 : 20, (i ? 34 : 25) + 11 * g(x / 12, z / 11) + 3 * g(x / 5, z / 5))
        const crag =
          Math.max(0, 1 - Math.hypot(a + 17, j - 3) / 19) * 18 +
          Math.max(0, 1 - Math.hypot(a - 22, j + 3) / 17) * 11
        const mass = peak * smooth(39, 14, dist) + crag
        const ledge = mass / 7
        h[((z + HALF) / STEP) * SIZE + (x + HALF) / STEP] += mix(
          mass,
          7 * (Math.floor(ledge) + smooth(0.13, 0.81, ledge % 1)),
          0.52,
        )
      }
  }
}
