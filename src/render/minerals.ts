import { random } from '../world/noise.ts'

type Point = [number, number, number]
// Each joint has its own face normals and edge UVs. The short bevel catches
// low sunlight even on shaded faces. Heights and footprints are normalized.
export function mineralModel(crystal: boolean, distant = false) {
  const positions: number[] = [],
    indices: number[] = [],
    normals: number[] = [],
    uvs: number[] = []
  const rng = random(crystal ? 7956 : 4518)
  function face(points: Point[], coords: number[]) {
    const [a, b, c] = points
    const x = b[0] - a[0],
      y = b[1] - a[1],
      z = b[2] - a[2],
      dx = c[0] - a[0],
      dy = c[1] - a[1],
      dz = c[2] - a[2]
    const nx = y * dz - z * dy,
      ny = z * dx - x * dz,
      nz = x * dy - y * dx
    const l = Math.hypot(nx, ny, nz)
    const k = positions.length / 3
    for (const p of points) {
      positions.push(...p)
      normals.push(nx / l, ny / l, nz / l)
    }
    for (let j = 0; j < coords.length; j++) uvs.push(coords[j] + (j % 2 ? 0 : crystal ? 4 : 2))
    indices.push(k, k + 2, k + 1)
    if (points.length === 4) indices.push(k, k + 3, k + 2)
  }
  function prism(x: number, z: number, w: number, h: number, tilt: number, dir: number) {
    const a0 = crystal ? rng() * 6.28 : 0.115
    const slope = 0.08 + rng() * 0.26
    const dx = tilt * Math.cos(dir),
      dz = tilt * Math.sin(dir)
    const tip = crystal ? 0.73 + 0.16 * rng() : 0.96
    const shape = Array.from({ length: 6 }, (_, i) => {
      const a = a0 + (Math.PI * i) / 3
      const r = w * (crystal ? 0.88 + 0.21 * rng() : 0.99)
      return [r * Math.cos(a), r * Math.sin(a)]
    })
    function point(j: number, t: number, r: number): Point {
      const [u, v] = shape[j]
      const lean = Math.max(0, t)
      return [
        x + dx * lean + u * r,
        t * h + r * slope * (u * 0.35 - v) * Math.max(0, t),
        z + dz * lean + v * r,
      ]
    }
    // The far mesh retains the main prisms at identical positions. Omit
    // the bevels, small splinters and hairline fractures below pixel size.
    const rings = distant
      ? crystal
        ? [
            [-0.24, 1.08],
            [tip, 0.972],
            [1, 0.07],
          ]
        : [
            [-0.48, 1.01],
            [1, 0.92],
          ]
      : crystal
        ? [
            [-0.24, 1.08],
            [0.09, 1.04],
            [tip - 0.018, 1],
            [tip, 0.972],
            [1, 0.07],
          ]
        : [
            [-0.48, 1.01],
            [0.24, 1.01],
            [0.55, 0.96],
            [0.565, 0.93],
            [0.58, 0.967],
            [tip, 0.94],
            [1, 0.829],
          ]
    for (let j = 0; j < 6; j++) {
      const k = (j + 1) % 6
      for (let i = 1; i < rings.length; i++) {
        const [a, r] = rings[i - 1],
          [b, s] = rings[i]
        face([point(j, a, r), point(j, b, s), point(k, b, s), point(k, a, r)], [0, a, 0, b, 1, b, 1, a])
      }
      const cap = rings.at(-1)![1]
      face([point(j, 1, cap), point(j, 1, 0), point(k, 1, cap)], [0, 1, 0.5, 1, 1, 1])
    }
  }
  if (crystal) {
    prism(0, 0, 0.317, 1, 0.23, 0.55)
    for (let i = 0; i < (distant ? 5 : 12); i++) {
      const a = i * 2.4,
        d = 0.21 + 0.17 * rng(),
        h = (0.48 + 0.43 * rng()) * (1 - i * 0.061)
      prism(Math.cos(a) * d, Math.sin(a) * d, 0.108 + h * 0.163, h, 0.28 + 0.15 * rng(), a)
    }
  } else {
    prism(0, 0, 0.349, 0.98, 0.046, 0.84)
    for (let i = 0; i < 6; i++) {
      const a = 0.115 + (Math.PI * (i + 0.5)) / 3
      prism(0.575 * Math.cos(a), 0.575 * Math.sin(a), 0.337, 0.4 + rng() * 0.47, 0.046, 0.84)
    }
  }
  return { positions, normals, indices, uvs }
}
