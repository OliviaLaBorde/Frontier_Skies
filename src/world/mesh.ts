import { STEP, TILE, ground, refinements } from './field.ts'

export function normalAt(
  h: Float32Array,
  px: number,
  pz: number,
  out: number[] | Float32Array,
  offset: number,
  fine: ReturnType<typeof refinements.get>,
) {
  const tight =
    fine &&
    (fine.refined(px, pz) ||
      fine.refined(px - 1, pz) ||
      fine.refined(px, pz - 1) ||
      fine.refined(px - 1, pz - 1))
  const s = tight ? 1 : STEP
  const dx = ground(h, px - s, pz) - ground(h, px + s, pz)
  const dz = ground(h, px, pz - s) - ground(h, px, pz + s)
  const l = Math.hypot(dx, 2 * s, dz)
  out[offset] = dx / l
  out[offset + 1] = (2 * s) / l
  out[offset + 2] = dz / l
}
// Keep all 65 boundary vertices even at the coarsest LOD. Fan outer
// cells from their center so any two adjacent levels share the exact edge.
export function tileData(
  h: Float32Array,
  x: number,
  z: number,
  level: number,
  width = TILE,
  hole?: { x: number; z: number; size: number },
  skip?: (x: number, z: number) => boolean,
) {
  const fine = level === 0 ? refinements.get(h) : undefined
  const isFine = (u: number, v: number) => fine?.refined(x + u + 2, z + v + 2) ?? false
  const positions: number[] = [],
    normals: number[] = [],
    indices: number[] = []
  const step = STEP << level
  const cache = new Map<number, number>()
  function vertex(u: number, v: number) {
    const k = u + v * (width + 1)
    const found = cache.get(k)
    if (found !== undefined) return found
    const id = positions.length / 3
    const px = x + u,
      pz = z + v
    normalAt(h, px, pz, normals, normals.length, fine)
    positions.push(px, ground(h, px, pz), pz)
    cache.set(k, id)
    return id
  }
  for (let v = 0; v < width; v += step)
    for (let u = 0; u < width; u += step) {
      if (
        hole &&
        x + u >= hole.x &&
        z + v >= hole.z &&
        x + u < hole.x + hole.size &&
        z + v < hole.z + hole.size
      )
        continue
      if (skip?.(x + u, z + v)) continue
      if (isFine(u, v)) {
        for (let j = v; j < v + step; j++)
          for (let i = u; i < u + step; i++) {
            const a = vertex(i, j),
              b = vertex(i + 1, j),
              c = vertex(i, j + 1),
              d = vertex(i + 1, j + 1)
            indices.push(a, b, c, c, b, d)
          }
        continue
      }
      const a = vertex(u, v),
        b = vertex(u + step, v),
        c = vertex(u, v + step),
        d = vertex(u + step, v + step)
      const stitch =
        fine && (isFine(u - step, v) || isFine(u + step, v) || isFine(u, v - step) || isFine(u, v + step))
      if (!stitch && (level === 0 || (u > 0 && v > 0 && u + step < TILE && v + step < TILE))) {
        indices.push(a, b, c, c, b, d)
        continue
      }
      const m = vertex(u + step / 2, v + step / 2)
      function side(i: number, j: number, du: number, dv: number, edge: boolean) {
        const s = level === 0 ? (isFine(u + dv * step, v - du * step) ? 1 : step) : edge ? STEP : step
        for (let k = 0; k < step; k += s)
          indices.push(m, vertex(i + k * du, j + k * dv), vertex(i + (k + s) * du, j + (k + s) * dv))
      }
      side(u, v, 1, 0, v === 0)
      side(u + step, v, 0, 1, u + step === TILE)
      side(u + step, v + step, -1, 0, v + step === TILE)
      side(u, v + step, 0, -1, u === 0)
    }
  return { positions, normals, indices }
}
