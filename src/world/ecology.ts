import { ground, slope } from './field.ts'
import { hash, smooth } from './noise.ts'

const grade = (degrees: number) => Math.tan((degrees * Math.PI) / 180)
export const limits = { Trees: grade(35), Rocks: grade(40), Shrubs: grade(38), Grass: grade(29) }
const treeStart = grade(17),
  stoneStart = grade(23),
  shrubStart = grade(24)
type Kind = keyof typeof limits
type VoidTest = (x: number, z: number) => boolean

// Sample the triangle actually supporting the object as well as the 6 m
// neighbourhood. The latter alone can read as horizontal on a knife edge.
export function siteGrade(h: Float32Array, x: number, z: number, neighbourhood = slope(h, x, z)) {
  const g = { slope2: 0 }
  ground(h, x, z, g)
  return Math.max(Math.sqrt(g.slope2), neighbourhood)
}

const ring = Array.from(
  { length: 8 },
  (_, i) => [Math.cos((i * Math.PI) / 4), Math.sin((i * Math.PI) / 4)] as const,
)
export function supported(
  h: Float32Array,
  x: number,
  z: number,
  y: number,
  radius: number,
  limit: number,
  hole?: VoidTest,
) {
  if (hole?.(x, z)) return false
  const tolerance = radius * limit + 0.045
  for (const [dx, dz] of ring) {
    const u = x + dx * radius,
      v = z + dz * radius
    if (Math.abs(ground(h, u, v) - y) > tolerance || hole?.(u, v)) return false
  }
  return true
}

// Positive on exposed spurs, negative at the foot of a wall. A uniform
// incline cancels out, regardless of its compass bearing.
export function landform(h: Float32Array, x: number, z: number, y: number) {
  const dx = 2 * y - ground(h, x - 24, z) - ground(h, x + 24, z)
  const dz = 2 * y - ground(h, x, z - 24) - ground(h, x, z + 24)
  return (dx + dz) / 24
}

export function canopyWeight(g: number) {
  return smooth(limits.Trees, treeStart, g)
}

// Draw thinning decisions from coordinates. Never advance the original
// candidate stream, which would shift saved removals elsewhere in the seed.
export function chance(seed: number, x: number, z: number) {
  return hash(Math.floor(x * 256), Math.floor(z * 256), seed ^ 0x6427a) / 4294967296
}

export function treeSize(h: Float32Array, seed: number, x: number, z: number, y: number, height: number) {
  const g = siteGrade(h, x, z)
  if (g >= limits.Trees) return 0
  const exposure = smooth(0.12, 0.82, landform(h, x, z, y)) * smooth(75, 225, y)
  const weight = canopyWeight(g)
  if (chance(seed, x, z) >= weight * (1 - 0.87 * exposure)) return 0
  const size = height * (1 - 0.27 * exposure - 0.19 * (1 - weight) - 0.19 * smooth(185, 310, y))
  return supported(h, x, z, y, rootRadius(size), limits.Trees) ? size : 0
}
export const rootRadius = (height: number) => Math.max(0.44, height * 0.054)

export function stoneWeight(g: number, form: number, y: number) {
  const scree = smooth(0.09, 0.7, -form)
  const ridge = smooth(0.08, 0.65, form)
  return (
    smooth(limits.Rocks, stoneStart + 0.21 * scree, g) *
    (1 - 0.93 * ridge) *
    (1 - 0.85 * smooth(285, 455, y)) *
    (1 - 0.46 * smooth(0.23, 0.54, g) * (1 - scree))
  )
}

export function scrubWeight(g: number, y: number, shrub: boolean) {
  return shrub
    ? smooth(limits.Shrubs, shrubStart, g) * smooth(350, 210, y)
    : smooth(limits.Grass, 0.37, g) * smooth(335, 192, y)
}

export function fitsEdit(
  h: Float32Array,
  kind: Kind,
  x: number,
  z: number,
  y: number,
  radius: number,
  hole: VoidTest,
) {
  if (siteGrade(h, x, z) >= limits[kind]) return false
  return supported(h, x, z, y, radius, limits[kind], hole)
}
