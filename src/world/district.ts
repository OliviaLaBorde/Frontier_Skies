import type { Bench, Formation, Spot } from './formation.ts'
import { ground, indexAt, slope, STEP } from './field.ts'
import { rimApron, shelf } from './island.ts'
import { hash } from './noise.ts'

export type TraceKind =
  | 'home'
  | 'studio'
  | 'rail'
  | 'glasshouse'
  | 'observatory'
  | 'survey'
  | 'annex'
  | 'shelter'
  | 'monitor'
  | 'vault'
  | 'settlement'
  | 'control'
  | 'atlas'
  | 'road'
  | 'across'
export type Trace = Bench & { kind: TraceKind; dx: number; dz: number; depth: number }
const distance = (a: Spot, b: Spot) => Math.hypot(a.x - b.x, a.z - b.z)

// Find the two ends of ONE service road on the original grade, with enough
// surviving ground for a maintenance bay and a walkable approach on both sides.
function crossing(h: Float32Array, b: Float32Array, old: Float32Array, clear: (p: Spot) => boolean) {
  let best = Infinity
  let pair: Trace[] = []
  for (const dx of [0, 1]) {
    const dz = 1 - dx
    for (let row = -1872; row <= 1872; row += 8) {
      let last: Bench | undefined
      let air = 0
      for (let u = -1900; u <= 1900; u += STEP) {
        const x = u * dx + row * dz,
          z = row * dx + u * dz,
          k = indexAt(x, z)
        if (h[k] === b[k]) air++
        if (h[k] < 5 || Math.abs(old[k] - h[k]) > 1) continue
        const p = { x, z, y: h[k] },
          q = last,
          gap = air * STEP
        last = p
        air = 0
        if (!q || gap < 16 || p.y > 155 || q.y > 155) continue
        const span = distance(p, q)
        if (span > 420 || !clear(p) || !clear(q)) continue
        const grade = (p.y - q.y) / span
        let deviation = 0
        for (let t = 4; t < span; t += 4)
          deviation = Math.max(
            deviation,
            Math.abs(old[indexAt(q.x + t * dx, q.z + t * dz)] - q.y - t * grade),
          )
        if (deviation > 26) continue
        let rough = 0
        for (const side of [-1, 1]) {
          const end = side === 1 ? p : q
          for (let t = 4; t <= 36; t += 4)
            for (const w of [-8, 0, 8]) {
              const i = indexAt(end.x + t * dx * side + w * dz, end.z + t * dz * side - w * dx)
              const y = h[i]
              rough = Math.max(rough, Math.abs(y - end.y) / (t + 6))
              if (y < 4 || y - b[i] < 45 || Math.abs(y - old[i]) > 2) rough = Infinity
            }
        }
        if (rough > 0.35) continue
        const score = rough * 440 + Math.abs(grade) * 130 + deviation + Math.abs(span - 126) * 0.27
        if (score >= best) continue
        best = score
        const near = distance(q, rimApron) < distance(p, rimApron) ? q : p
        pair = [q, p].map((end, i) => ({
          ...end,
          kind: end === near ? 'road' : 'across',
          depth: 0,
          dx: i ? -dx : dx,
          dz: i ? -dz : dz,
        }))
      }
    }
  }
  return pair
}

export function districtSurvey(h: Float32Array, b: Float32Array, old: Float32Array, plan: Formation) {
  const fixed = [rimApron, shelf, ...plan.landing, ...plan.ancients, ...plan.sites, ...plan.portals]
  const free = (p: Spot) => fixed.every((f) => distance(p, f) > 105)
  const traces = crossing(h, b, old, free)
  type Plot = Bench & {
    water: number
    rough: number
    thickness: number
    grade: number
    jitter: number
    lower: number
    footing: number
  }
  const plots: Plot[] = []
  for (let z = -1680; z <= 1680; z += 32)
    for (let x = -1680; x <= 1680; x += 32) {
      const i = indexAt(x, z),
        y = h[i]
      if (y < 6 || Math.abs(y - old[i]) > 1 || !free({ x, z })) continue
      let rough = 0,
        lower = 0,
        footing = 0,
        thickness = Infinity
      for (let j = -16; j <= 16; j += 4)
        for (let u = -16; u <= 16; u += 4) {
          const k = indexAt(x + u, z + j)
          rough = Math.max(rough, Math.abs(h[k] - y))
          if (Math.abs(j) <= 8 && Math.abs(u) <= 8) footing = Math.max(footing, Math.abs(h[k] - y))
          lower = Math.max(lower, Math.abs(b[k] - b[i]))
          thickness = Math.min(thickness, h[k] - b[k])
          if (h[k] < 3 || Math.abs(old[k] - h[k]) > 2) thickness = 0
        }
      if (thickness < 60) continue
      const water = Math.min(...plan.lakes.map((l) => Math.abs(distance({ x, z }, l) - l.radius)))
      plots.push({
        x,
        y,
        z,
        water,
        rough,
        lower,
        footing,
        thickness,
        grade: slope(h, x, z),
        jitter: hash(x, z, plan.seeds.landmarks) / 4294967296,
      })
    }
  function place(kind: TraceKind, depth: number, rank: (p: Plot) => number, below = false) {
    let chosen: Plot | undefined,
      best = Infinity
    for (const p of plots) {
      if (p.thickness < depth + 32 || p.rough > 45 || traces.some((t) => distance(p, t) < 139)) continue
      const grade = below ? slope(b, p.x, p.z) : p.grade
      const score =
        rank(p) + p.jitter * 8 + grade * 260 + (below ? p.lower * 12 : p.rough * 4 + p.footing * 19)
      if (score < best) {
        chosen = p
        best = score
      }
    }
    if (!chosen) return
    const { x, z } = chosen
    const sheet = below ? b : h
    const y = ground(sheet, x, z)
    const dirs = [
      [1, 0],
      [-1, 0],
      [0, 1],
      [0, -1],
    ]
    const uphill = ([a, c]: number[]) => ground(sheet, x + a * 8, z + c * 8)
    const [dx, dz] = dirs.sort((a, c) => uphill(c) - uphill(a))[0]
    const trace = { x, y, z, dx, dz, depth, kind }
    traces.push(trace)
    return trace
  }
  // A low-gradient residential and transit district. Penalize a route that
  // would have crossed water or climbed a ridge before the district broke.
  const home = place('home', 2, (p) => distance(p, rimApron) * 0.16 + p.water * 0.12 + p.y * 0.6) ?? rimApron
  function route(p: Plot) {
    const dist = distance(home, p)
    let cost = Math.abs(dist - 296) * 0.16
    for (let j = 1; j < 16; j++) {
      const x = home.x + ((p.x - home.x) * j) / 16,
        z = home.z + ((p.z - home.z) * j) / 16
      const y = ground(old, x, z)
      cost += Math.abs(y - p.y) * 0.32 + (y < 2 ? 60 : 0)
    }
    return cost
  }
  place('rail', 3, (p) => route(p) + p.y * 0.25)
  place('glasshouse', 2, (p) => route(p) * 0.16 + p.water * 0.64 + p.y * 3)
  place('shelter', 7, (p) => distance(p, home) * 0.23 + p.y * 0.5)
  place('observatory', 1, (p) => -p.y * 1.35)
  place('survey', 6, (p) => Math.abs(p.y - 260) * 0.6)
  place('annex', 18, (p) => Math.abs(p.y - 185) * 0.6)
  place('monitor', 0, (p) => Math.abs(ground(b, p.x, p.z) + 265) * 0.22, true)
  place('vault', 28, (p) => Math.abs(p.y - 125) * 0.5 - p.thickness * 0.06)
  place('settlement', 39, (p) => Math.abs(p.y - 81) * 0.43 - p.thickness * 0.15)
  place('control', 56, (p) => Math.abs(p.y - 190) * 0.5 - p.thickness * 0.18)
  place('atlas', 88, (p) => Math.hypot(p.x, p.z) * 0.12 - p.thickness * 0.4)
  // Append supporting homes after the original survey so existing seeds keep every landmark.
  place('studio', 4, (p) => route(p) + Math.abs(distance(p, home) - 205) * 0.35 + p.footing * 25)
  return traces
}
