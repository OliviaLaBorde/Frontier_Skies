import { random } from '../world/noise.ts'

// Parametric surfaces share the ground-cover material. The integer part
// of U selects a tissue, the local UV follows a petal, gill or filament.
type V = [number, number, number]
type Sample = (u: number, v: number) => V
const tau = Math.PI * 2
const radial = (x: number, y: number, z: number, a: number, r: number): V => [
  x + Math.cos(a) * r,
  y,
  z + Math.sin(a) * r,
]
export function colony(shape: 'flower' | 'roots' | 'spore' | 'glass') {
  const positions: number[] = [],
    normals: number[] = [],
    indices: number[] = [],
    uvs: number[] = []
  const rng = random(944)
  function surface(code: number, w: number, h: number, fn: Sample) {
    for (let j = 0; j <= h; j++)
      for (let i = 0; i <= w; i++) {
        const u = i / w,
          v = j / h
        const p = fn(u, v),
          a = fn(u + 0.002, v),
          b = fn(u, v + 0.002)
        const [x, y, z] = a.map((s, i) => s - p[i]),
          [l, m, n] = b.map((s, i) => s - p[i])
        const dx = y * n - z * m,
          dy = z * l - x * n,
          dz = x * m - y * l
        const len = Math.hypot(dx, dy, dz) || 1
        const k = positions.length / 3
        positions.push(...p)
        normals.push(dx / len, dy / len, dz / len)
        uvs.push(code + 0.003 + 0.994 * u, v)
        if (i && j) indices.push(k - w - 2, k - w - 1, k, k - w - 2, k, k - 1)
      }
  }
  if (shape === 'spore') {
    surface(8, 1, 1, (u, v) => [u - 0.5, v - 0.5, 0])
  } else if (shape === 'glass') {
    // Thin fluted blades curl away from a shared basal bulb.
    for (let j = 0; j < 11; j++) {
      const a = j * 2.4,
        length = 0.88 - 0.047 * j + 0.12 * rng()
      surface(14, 4, 8, (u, v) => {
        const angle = a + 0.71 * v
        const width = (u - 0.5) * (0.004 + 0.022 * (1 - v) + 0.145 * Math.sin(Math.PI * v) ** 2)
        const rise = -0.064 + length * v + 0.037 * Math.sin(Math.PI * u) * v * (1 - v * v)
        const reach =
          0.033 + (0.038 + 0.036 * j) * v ** 1.55 + 0.072 * Math.abs(u - 0.5) * Math.sin(Math.PI * v)
        return radial(-width * Math.sin(angle), rise, width * Math.cos(angle), angle, reach)
      })
    }
  } else if (shape === 'flower') {
    surface(4, 6, 3, (u, v) => radial(0, -0.071 + 0.728 * v, 0, u * tau, 0.021 - 0.011 * v))
    for (let j = 0; j < 19; j++) {
      const a = j * 2.4,
        base = j < 7
      const r = base ? 0.34 : 0.235 - 0.075 * (j % 2),
        lift = base ? 0.19 + 0.29 * rng() : 0.18 + 0.13 * (j % 2)
      surface(base ? 10 : 6, 2, 6, (u, t) => {
        const width = (u - 0.5) * (0.017 + 0.156 * Math.sin(Math.PI * t) ** 2)
        const curl = a + 0.31 * t
        return radial(
          Math.sin(curl) * width,
          (base ? 0.03 : 0.648) +
            lift * t +
            (base ? 0.19 : -0.095) * Math.sin(t * 3.14) +
            Math.abs(width) * 0.42,
          -Math.cos(curl) * width,
          curl,
          0.009 + r * t,
        )
      })
    }
    surface(12, 9, 5, (u, v) => radial(0, 0.64 + 0.194 * v, 0, u * tau, 0.004 + 0.073 * Math.sin(3.13 * v)))
  } else {
    // Inverted root, scalloped bracket fungi and braided pendant streamers.
    surface(4, 8, 8, (u, v) =>
      radial(0.07 * Math.sin(v * 6), 0.15 - 0.82 * v, 0, u * tau, 0.025 + 0.19 * (1 - v) ** 3),
    )
    for (let j = 0; j < 7; j++) {
      const a = j * 2.4,
        r = 0.72 - 0.067 * j,
        y = -0.04 - j * 0.071
      surface(2, 13, 5, (u, v) => {
        const angle = a + (u - 0.5) * 3.14
        const f = 0.82 + 0.144 * Math.sin(u * 3.14) + 0.03 * Math.sin(35 * u)
        return radial(
          0.07 * Math.sin(((0.15 - y) * 6) / 0.82),
          y + v * 0.074 + 0.042 * Math.cos(angle * 3) * v - 0.05 * v ** 4,
          0,
          angle,
          0.01 + f * r * v,
        )
      })
    }
    for (let j = 0; j < 12; j++) {
      const a = j * 2.4,
        len = 0.37 + 0.49 * rng(),
        phase = tau * rng(),
        r = 0.11 + 0.077 * rng()
      const point = (t: number) =>
        radial(0.058 * Math.sin(8 * t + phase), 0.051 - len * t, 0.069 * Math.cos(6 * t + phase), a + t, r)
      surface(4, 4, 9, (u, t) => {
        const [x, y, z] = point(t)
        return radial(x, y, z, u * tau, 0.021 - 0.013 * t)
      })
      const [x, y, z] = point(1)
      surface(12, 5, 4, (u, v) => radial(x, y - 0.089 * v, z, u * tau, 0.003 + 0.044 * Math.sin(v * 3.14)))
    }
  }
  return { positions, normals, indices, uvs }
}
