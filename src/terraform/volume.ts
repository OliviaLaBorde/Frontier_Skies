import type { Section } from './mine.ts'
// Local positive-air scalar field. One 32 m surface patch is sampled at 0.5 m.
// Neighbouring 16 m bricks share lattice addresses, edge intersections and normals.
export const side = 32,
  pitch = 0.5,
  count = side / pitch,
  row = count + 1
export type Bore = { x: number; z: number; heights: Float32Array; dx: number; dz: number }
export function excavate({ x, z, heights, dx, dz }: Bore) {
  const low = Math.min(...heights),
    top = Math.max(...heights)
  if (!Number.isFinite(low + top) || top - low > 24 || low < 21 || heights.length !== row * row)
    throw Error('Find gentler ground above 21 m')
  const sample = (u: number, v: number) => heights[(u + 16) * 2 + (v + 16) * 2 * row]
  const start = sample(-9 * dx, -9 * dz) + 1
  const end = low - 10
  const height = end - start
  const bottom = Math.floor(end - 7)
  const layers = Math.ceil((top - bottom) / pitch) + 2
  const plane = row * row
  const density = new Float32Array(plane * layers)
  // Smooth union of a slant bore and a chamber with an irregular inner wall.
  for (let j = 0; j < row; j++)
    for (let i = 0; i < row; i++) {
      const u = i * pitch - 16,
        v = j * pitch - 16
      const along = dx * u + dz * v,
        across = dz * u - dx * v
      const index = i + j * row
      for (let k = 0; k < layers; k++) {
        const y = bottom + k * pitch
        let value = y - heights[index]
        if (Math.abs(across) < 8 && along > -14 && along < 15) {
          const t = Math.max(
            0,
            Math.min(1, ((along + 9) * 16 + (y - start) * height) / (256 + height * height)),
          )
          const bore =
            3.55 - Math.sqrt((along + 9 - 16 * t) ** 2 + across ** 2 + (y - start - t * height) ** 2)
          const room = 6.6 - Math.sqrt((along - 7) ** 2 + across ** 2 + 1.65 * (y - end) ** 2)
          const rough =
            0.21 * Math.sin(2 * u + y) * Math.sin(1.6 * v - 0.5 * y) + 0.16 * Math.cos(2 * v - u + 0.8 * y)
          value = Math.max(
            value,
            Math.max(room, bore) + 0.24 * Math.max(0, 1 - Math.abs(room - bore)) ** 2 + rough,
          )
        }
        density[index + k * plane] = value
      }
    }
  return { ...polygonize(x, z, bottom, heights, density, layers, count), start, end }
}

export function meshSection({ x, z, bottom, heights, values, layers, surface, keel, underside }: Section) {
  const density = new Float32Array(values.length)
  // Retain vertical sky access beyond the moving subsurface light grid.
  const skyline = surface ? new Float32Array(289).fill(-Infinity) : undefined
  for (let j = 0; j < layers; j++) {
    const y = bottom + j * pitch
    for (let i = 0; i < 289; i++) {
      const n = j * 289 + i
      const air = values[n]
      const host = keel ? Math.max(y - heights[i], keel[i] - y) : y - heights[i]
      density[n] = air ? Math.max(host, (air - 127.5) / 127.5) : host
      if (skyline && density[n] <= 0) skyline[i] = y
    }
  }
  return { ...polygonize(x, z, bottom, heights, density, layers, 16, keel, skyline), surface, underside }
}
function polygonize(
  x: number,
  z: number,
  bottom: number,
  heights: Float32Array,
  density: Float32Array,
  layers: number,
  count: number,
  keel?: Float32Array,
  skyline?: Float32Array,
) {
  const row = count + 1,
    plane = row * row
  const positions: number[] = [],
    indices: number[] = [],
    normals: number[] = [],
    depth: number[] = []
  const cache = new Map<number, number>()
  const px = (k: number) => x + (k % row) * pitch,
    pz = (k: number) => z + Math.floor((k % plane) / row) * pitch,
    py = (k: number) => bottom + Math.floor(k / plane) * pitch
  function intersection(a: number, b: number) {
    if (density[a] === 0) b = a
    else if (density[b] === 0) a = b
    const id = Math.min(a, b) * density.length + Math.max(a, b)
    const prev = cache.get(id)
    if (prev !== undefined) return prev
    const t = a === b ? 0 : density[a] / (density[a] - density[b])
    const y = py(a) * (1 - t) + py(b) * t
    const vertex = depth.length
    const upper = heights[a % plane] * (1 - t) + heights[b % plane] * t - y
    const lower = keel ? y - (keel[a % plane] * (1 - t) + keel[b % plane] * t) : Infinity
    const d = Math.max(0, Math.min(upper, lower))
    // At a cliff edge the air side can see sky even if its rock neighbour cannot.
    const open = skyline && y >= skyline[(density[a] > density[b] ? a : b) % plane]
    depth.push(open ? -d : d)
    positions.push(px(a) * (1 - t) + px(b) * t, y, pz(a) * (1 - t) + pz(b) * t)
    normals.push(0, 0, 0)
    cache.set(id, vertex)
    return vertex
  }
  function triangle(a: number, b: number, c: number, inside: number, outside: number) {
    if (a === b || b === c || c === a) return
    const A = a * 3,
      B = b * 3,
      C = c * 3
    const u = positions[B] - positions[A],
      v = positions[B + 1] - positions[A + 1],
      w = positions[B + 2] - positions[A + 2]
    const l = positions[C] - positions[A],
      m = positions[C + 1] - positions[A + 1],
      n = positions[C + 2] - positions[A + 2]
    let nx = v * n - w * m,
      ny = w * l - u * n,
      nz = u * m - v * l
    if (
      nx * (px(outside) - px(inside)) + ny * (py(outside) - py(inside)) + nz * (pz(outside) - pz(inside)) <
      0
    ) {
      nx = -nx
      ny = -ny
      nz = -nz
      indices.push(a, b, c)
    } else indices.push(a, c, b)
    for (const offset of [A, B, C]) {
      normals[offset] += nx
      normals[offset + 1] += ny
      normals[offset + 2] += nz
    }
  }
  const solid: number[] = [],
    air: number[] = []
  // Reverse Z so the face diagonal matches the heightfield at the interface.
  const offsets = [row, row + 1, 0, 1, row + plane, row + 1 + plane, plane, 1 + plane]
  const ring = [1, 3, 2, 6, 4, 5, 1]
  const bricks: number[] = []
  for (let k0 = 0; k0 < layers - 1; k0 += 32)
    for (let j0 = 0; j0 < count; j0 += 32)
      for (let i0 = 0; i0 < count; i0 += 32) {
        const begin = indices.length
        for (let k = k0; k < Math.min(layers - 1, k0 + 32); k++)
          for (let j = j0; j < Math.min(count, j0 + 32); j++)
            for (let i = i0; i < Math.min(count, i0 + 32); i++) {
              const base = k * plane + j * row + i
              const state = density[base] < 0
              if (offsets.every((off) => density[base + off] < 0 === state)) continue
              for (let r = 0; r < 6; r++) {
                solid.length = air.length = 0
                for (const corner of [0, ring[r], ring[r + 1], 7]) {
                  const id = base + offsets[corner]
                  ;(density[id] < 0 ? solid : air).push(id)
                }
                if (!solid.length || !air.length) continue
                const [a, b, c] = solid.length <= air.length ? air : solid
                const [p, q] = solid.length <= air.length ? solid : air
                const A = intersection(a, p),
                  B = intersection(b, p)
                if (solid.length === 2) {
                  const C = intersection(a, q),
                    D = intersection(b, q)
                  triangle(A, B, C, solid[0], air[0])
                  triangle(B, D, C, solid[0], air[0])
                } else triangle(A, B, intersection(c, p), solid[0], air[0])
              }
            }
        if (indices.length > begin) bricks.push((indices.length - begin) / 3)
      }
  for (let i = 0; i < normals.length; i += 3) {
    const length = Math.hypot(normals[i], normals[i + 1], normals[i + 2])
    if (!length) {
      normals[i + 1] = 1
      continue
    }
    const d = depth[i / 3]
    const f = (d < 0 ? 1 / (1 - d) : 1 + d) / length
    normals[i] *= f
    normals[i + 1] *= f
    normals[i + 2] *= f
  }
  return {
    positions: new Float32Array(positions),
    normals: new Float32Array(normals),
    indices: new Uint32Array(indices),
    bricks,
    bytes: density.byteLength,
  }
}
