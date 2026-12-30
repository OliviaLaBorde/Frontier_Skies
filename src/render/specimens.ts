import { random } from '../world/noise.ts'

// Metres per metre of tree height. Sweep tapered woody stems, then unfurl
// curved ribbons on the branches. A single mesh feeds both near and aerial LOD.
type V = [number, number, number]
const tau = Math.PI * 2
const add = (p: V, q: V, t = 1): V => [p[0] + q[0] * t, p[1] + q[1] * t, p[2] + q[2] * t]
const cross = (a: V, b: V): V => [
  a[1] * b[2] - a[2] * b[1],
  a[2] * b[0] - a[0] * b[2],
  a[0] * b[1] - a[1] * b[0],
]
const unit = (a: V): V => {
  const k = Math.hypot(...a) || 1
  return [a[0] / k, a[1] / k, a[2] / k]
}
const radial = (angle: number, len = 1, rise = 0): V => [len * Math.cos(angle), rise, len * Math.sin(angle)]
const move = (p: V, a: number, d: number, h: number) => add(p, radial(a, d, h))

export type Specimen = ReturnType<typeof specimen>
export function specimen(
  kind: number,
  shrub = false,
  wood?: (path: V[], radii: number[]) => void,
  canopy = false,
) {
  const rng = random(17892 + kind)
  const positions: number[] = [],
    normals: number[] = [],
    indices: number[] = [],
    uvs: number[] = []
  function vertex(p: V, n: V, u: number, v: number) {
    positions.push(...p)
    normals.push(...n)
    uvs.push(u, v)
  }
  function link(width: number) {
    const i = positions.length / 3 - 1
    indices.push(i - width - 1, i - width, i, i - width - 1, i, i - 1)
  }
  function sweep(path: V[], radii: number[], sides = 6, fruit = false) {
    if (canopy && !fruit) {
      // Keep branch endpoints, seed pod lengths and stem curvature. Only
      // decimate after all random draws that define their shape.
      sides = sides >= 10 ? 5 : 3
      if (path.length > 3) {
        const keep = path.map((_, i) => i).filter((i) => i === 0 || i === path.length - 1 || i % 3 === 0)
        path = keep.map((i) => path[i])
        radii = keep.map((i) => radii[i])
      }
    }
    if (!fruit) wood?.(path, radii)
    let axis: V = [1, 0, 0]
    let length = 0
    for (let j = 0; j < path.length; j++) {
      const p = path[j],
        tangent = unit(add(path[Math.min(j + 1, path.length - 1)], path[Math.max(0, j - 1)], -1))
      const binormal = unit(cross(tangent, axis))
      axis = unit(cross(binormal, tangent))
      if (j) length += Math.hypot(...add(p, path[j - 1], -1))
      for (let i = 0; i <= sides; i++) {
        const u = i / sides,
          a = u * tau
        const normal = add([0, 0, 0], axis, Math.cos(a))
        const n = add(normal, binormal, Math.sin(a))
        const r = radii[j] * (1 + (sides >= 10 ? 0.12 : 0.045) * Math.cos(a * 5 + 0.75 * j))
        vertex(add(p, n, r), n, u, fruit ? 2 + j / (path.length - 1) : -0.02 - length * 9)
        if (j && i) link(sides + 1)
      }
    }
  }
  // Round the change of direction at branch forks. Preserve the exact
  // endpoints shared with the parent bole and the spray growing at the tip.
  function branch(knots: V[], r: number[]) {
    if (canopy) {
      // The umbrella's secondary sprays branch from its third knot.
      const k = kind === 0 && knots.length > 3 ? 2 : 1
      sweep([knots[0], knots[k], knots.at(-1)!], [r[0], r[k], r.at(-1)!])
      return
    }
    const path = [knots[0]],
      thickness = [r[0]]
    for (let i = 1; i < knots.length - 1; i++)
      for (const j of [i - 1, i + 1]) {
        path.push(add(knots[i], add(knots[j], knots[i], -1), 0.28))
        thickness.push(0.72 * r[i] + 0.28 * r[j])
      }
    path.push(knots.at(-1)!)
    thickness.push(r.at(-1)!)
    sweep(path, thickness, 5)
  }
  // Feather UVs follow the central rib from stem to tip. Twist the whole
  // cross section as it curls. The shader shades both faces of the leaf.
  let feather = 0
  function frond(
    p: V,
    a: number,
    len: number,
    rise: number,
    bow: number,
    w: number,
    band: number,
    roll: number,
    turn = 0,
    steps = 3,
  ) {
    if (canopy) {
      // A handful of wider, still curved ribbons per spray. Keep the
      // phyllotaxis and the drooping curtains of each original species.
      if (feather++ % 3 !== 0) return
      w *= 1.92
      steps = 2
    }
    for (let j = 0; j <= steps; j++) {
      const t = j / steps,
        bend = t * (1 - t) * 4
      const yaw = a + turn * t
      const center = move(p, yaw, len * t, rise * t + bow * bend)
      const tangent = unit(radial(yaw, len, rise + 4 * bow * (1 - 2 * t)))
      const across = radial(yaw + Math.PI / 2)
      const up = cross(across, tangent)
      const angle = roll + 0.34 * (t - 0.5)
      const span = add(add([0, 0, 0], across, Math.cos(angle)), up, Math.sin(angle))
      const normal = unit(cross(span, tangent))
      const n = unit(add(normal[1] < 0 ? add([0, 0, 0], normal, -1) : normal, radial(yaw, 0.41, 0.16)))
      for (const side of [-1, 1])
        vertex(add(center, span, side * w), n, (band + 0.009 + 0.982 * t) / 4, (1408 + 122 * side) / 2048)
      if (j) link(2)
    }
  }
  function pod(p: V, len: number, w: number) {
    const nodes = [0, 0.19, 0.44, 0.69, 0.88, 1]
    sweep(
      nodes.map((t) => add(p, [0, -len, 0], t)),
      [0.09, 0.62, 1, 0.88, 0.43, 0.035].map((s) => s * w),
      8,
      true,
    )
  }
  const spin = 2.399963
  function plume(p: V, band: number, r: number, num: number, tilt: number) {
    const start = rng() * tau
    for (let i = 0; i < num; i++) {
      const t = i / num,
        a = start + spin * i
      const d = r * (1 - 0.68 * t) * (0.8 + 0.3 * rng())
      frond(
        p,
        a,
        d,
        r * (tilt + 0.55 * t + 0.19 * rng()),
        r * (0.16 + 0.18 * rng()),
        d * (0.31 + 0.11 * rng()),
        band,
        (rng() - 0.5) * 1.62,
        (rng() - 0.5) * 0.6,
      )
    }
  }
  if (shrub) {
    for (let i = 0; i < 25; i++) {
      const t = i / 25
      frond(
        [0, -0.052, 0],
        spin * i,
        0.45 - 0.37 * t,
        0.15 + 0.87 * t + 0.065 * rng(),
        0.19 + 0.18 * rng(),
        0.066 + 0.037 * rng(),
        i < 13 ? 0 : i < 21 ? 1 : 2,
        (rng() - 0.5) * 1.34,
        0.32,
        5,
      )
    }
  } else {
    const stem = (t: number): V => {
      const offset = Math.max(t - 0.14, 0)
      if (kind === 4) return radial(13 * t, offset * 0.067, t)
      if (kind === 5) return [offset * offset * 0.156, t, Math.sin(5 * t) * offset * 0.06]
      return radial(t * (kind === 2 ? 14 : 7) + kind, offset * (kind === 2 ? 0.038 : 0.054), t)
    }
    // Fluted bole and low spreading buttress roots.
    const high = [0.87, 0.89, 1, 0.8, 0.86, 0.94][kind]
    const ys = [-0.067, 0.015, 0.072, 0.18, 0.28, 0.38, 0.48, 0.58, 0.68, 0.78, 0.9, 1].map((y) => y * high)
    sweep(
      ys.map(stem),
      ys.map(
        (_, i) =>
          [0.036, 0.029, 0.021, 0.016, 0.015, 0.014, 0.013, 0.012, 0.011, 0.009, 0.006, 0.001][i] *
          (kind === 4 ? 1.37 : 1),
      ),
      12,
    )
    for (let i = 0; !canopy && i < 6; i++) {
      const a = i * spin
      sweep(
        [
          stem(0.129),
          radial(a, 0.022, 0.054),
          radial(a + 0.1, 0.045, 0.022),
          radial(a + 0.23, 0.066, -0.027),
        ],
        [0.006, 0.011, 0.008, 0.002],
        5,
      )
    }
    if (kind === 4) {
      // Tall charcoal buttresses with a braided bole and tiered crowns.
      for (let j = 0; !canopy && j < 3; j++) {
        const path = Array.from({ length: 10 }, (_, i) => {
          const y = 0.082 * i
          return move(stem(y), y * 10 + j * spin, 0.046 / (1 + 0.4 * i), -0.014)
        })
        sweep(
          path,
          path.map((_, i) => 0.017 - 0.00136 * i),
          5,
        )
      }
      for (let i = 0; i < 9; i++) {
        const a = i * spin,
          y = 0.32 + i * 0.05
        const end = move(stem(y), a, 0.166 + 0.064 * rng(), 0.29 - 0.015 * i)
        branch(
          [stem(y), move(stem(y), a - 0.27, 0.122, 0.065), move(end, a, -0.015, -0.11), end],
          [0.015, 0.012, 0.009, 0.002],
        )
        plume(end, 1, 0.149, 17, -0.16)
        for (let j = 0; j < 3; j++)
          frond(end, a + j * spin, 0.05, -0.14 - 0.11 * rng(), 0.025, 0.022, 3, 0.25, 0.4, 4)
      }
      plume(stem(0.86), 3, 0.213, 25, 0.08)
    } else if (kind === 5) {
      // Layered windward ribs support long, swept copper sails.
      for (let i = 0; i < 12; i++) {
        const h = 0.23 + i * 0.054,
          side = i % 2 ? 1 : -1
        const a = side * (0.62 + rng() * 0.62)
        const len = 0.12 + 0.111 * Math.sin(i * 0.28)
        const tip = move(stem(h), a, len, 0.08 + 0.064 * rng())
        branch([stem(h), move(stem(h), a + 0.32 * side, len * 0.61, 0.012), tip], [0.009, 0.007, 0.003])
        for (let j = 0; j < 10; j++) {
          const base = add(stem(h), add(tip, stem(h), -1), 0.78 + 0.024 * j)
          frond(
            base,
            a * (0.14 + 0.105 * j),
            0.103 + 0.076 * rng(),
            0.076 - 0.014 * j,
            0.081,
            0.053,
            2,
            side * (0.12 + 0.1 * j),
            -0.42 * side,
            6,
          )
        }
        frond(stem(h), 2.64 * side, 0.123, 0.069, 0.053, 0.041, 0, 0.41, 0.13, 5)
      }
      plume(stem(0.94), 2, 0.119, 13, -0.44)
    } else if (kind === 0) {
      // Broad branching fans in two shallow storeys, with curled margins.
      for (let i = 0; i < 11; i++) {
        const a = i * spin,
          t = i / 11
        const h = 0.44 + 0.33 * t
        const reach = 0.245 - 0.09 * t + 0.044 * rng()
        const tip = move(stem(h), a, reach, 0.23 - 0.115 * t + 0.065 * rng())
        const crook = move(stem(h), a - 0.27, reach * 0.51, 0.086)
        branch(
          [
            stem(h),
            move(stem(h), a - 0.22, reach * 0.22, 0.054),
            crook,
            move(tip, a, -reach * 0.24, -0.064),
            tip,
          ],
          [0.011, 0.01, 0.008, 0.005, 0.002],
        )
        plume(tip, 0, 0.133 + 0.042 * rng(), 14, -0.25)
        if (i % 2 === 0) {
          const fork = move(crook, a + 0.81, 0.107, 0.037)
          branch([crook, move(crook, a + 0.92, 0.051, 0.033), fork], [0.005, 0.003, 0.001])
          plume(fork, 0, 0.087, 8, -0.24)
        }
      }
      plume(stem(0.87), 0, 0.22, 23, -0.14)
    } else if (kind === 1) {
      // Pendulous curtains tied to living branches, ragged at their tips.
      for (let i = 0; i < 10; i++) {
        const a = i * spin,
          h = 0.45 + i * 0.035
        const end = move(stem(h), a, 0.15 + 0.087 * rng(), 0.17 + 0.056 * rng())
        branch(
          [stem(h), move(stem(h), a + 0.29, 0.074, 0.092), move(end, a, -0.06, 0.008), end],
          [0.01, 0.008, 0.005, 0.001],
        )
        plume(end, 1, 0.129, 11, -0.31)
        for (let j = 0; j < 9; j++) {
          const b = a + j * spin,
            trail = 0.1 + 0.33 * rng()
          frond(
            end,
            b,
            0.035 + rng() * 0.105,
            -trail,
            0.048,
            0.032 + 0.019 * rng(),
            1,
            (rng() - 0.5) * 2.5,
            0.51,
            4,
          )
        }
      }
      plume(stem(0.89), 1, 0.139, 17, 0.05)
    } else if (kind === 2) {
      // Copper vanes climbing the stem in a tightening helix.
      for (let i = 0; i < 54; i++) {
        const t = i / 54,
          a = t * 21.8 + (0.5 - rng()) * 0.31,
          h = 0.155 + 0.82 * t + 0.024 * (rng() - 0.5)
        const len = 0.203 * (0.37 + 0.63 * Math.sin(Math.PI * t) ** 0.54) * (1 - 0.54 * t)
        const q = move(stem(h), a, len * 0.48, 0.009)
        sweep([stem(h), q], [0.006, 0.002], 4)
        for (let j = -1; j <= 1; j++)
          frond(
            q,
            a + j * 0.52,
            len * (0.7 + 0.42 * rng()),
            0.025 + t * t * 0.045 + 0.036 * rng(),
            -0.038 * (1 - t),
            len * 0.32,
            2,
            -0.44 + j * 0.46,
            0.24,
            4,
          )
        if (i % 2 === 0) frond(stem(h), a - 1.84, len * 0.72, -0.083, 0.012, len * 0.25, 2, 0.22, 0.28)
      }
    } else {
      // Recurved violet sprays and ribbed seed lanterns.
      for (let i = 0; i < 9; i++) {
        const a = i * spin,
          h = 0.385 + i * 0.037
        const tip = move(stem(h), a, 0.17 + 0.081 * rng(), 0.12 + 0.038 * rng())
        branch(
          [stem(h), move(stem(h), a + 0.3, 0.065, 0.09), move(tip, a, -0.056, 0.045), tip],
          [0.011, 0.009, 0.006, 0.002],
        )
        plume(tip, 3, 0.155, 14, -0.23)
        if (i % 2 === 0) {
          const end = add(tip, [0, -0.076 - 0.103 * rng(), 0])
          sweep([tip, end], [0.002, 0.0012], 4)
          const length = 0.058 + rng() * 0.051
          pod(end, length, length * 0.189)
          for (let l = 0; l < 5; l++)
            frond(end, a + (l * tau) / 5, 0.015, -length * (0.54 + 0.62 * rng()), 0.006, 0.007, 3, 0, 0.59)
        }
      }
      plume(stem(0.8), 3, 0.22, 28, 0.27)
    }
  }
  return { positions, normals, indices, uvs }
}
