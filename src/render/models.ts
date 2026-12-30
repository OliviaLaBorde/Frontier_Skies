import { crowns, branchReach } from './crowns'
import { VertexData } from '@babylonjs/core/Meshes/mesh.vertexData'
import { random } from '../world/noise'

function geometry() {
  const positions: number[] = [],
    uvs: number[] = [],
    normals: number[] = [],
    indices: number[] = []
  function quad(points: number[][], uv: number[], n: number[]) {
    const k = positions.length / 3
    for (let i = 0; i < 4; i++) {
      positions.push(...points[i])
      normals.push(...n)
    }
    uvs.push(...uv)
    indices.push(k, k + 1, k + 2, k, k + 2, k + 3)
  }
  function data() {
    const vd = new VertexData()
    return Object.assign(vd, { positions, uvs, normals, indices })
  }
  return { quad, data }
}

export function cards(cross: boolean) {
  const { quad, data } = geometry()
  for (let i = 0; i < (cross ? 3 : 1); i++) {
    const a = (i * Math.PI) / 3,
      x = Math.cos(a) * 0.5,
      z = Math.sin(a) * 0.5
    quad(
      [
        [-x, -0.075, -z],
        [x, -0.075, z],
        [x, 1, z],
        [-x, 1, -z],
      ],
      [0, 1, 1, 1, 1, 0, 0, 0],
      [-z, 0.24, x],
    )
  }
  return data()
}

export function conifer(variant: number) {
  const { quad, data } = geometry()
  const rng = random(892 + variant)
  for (let i = 0; i < 10; i++) {
    const a = i * 0.62831853,
      b = (i + 1) * 0.62831853
    const stem = (angle: number, y: number, r: number) => [r * Math.cos(angle), y, r * Math.sin(angle)]
    const n = [Math.cos(a + 0.314), 0.012, Math.sin(a + 0.314)]
    quad(
      [stem(a, -0.09, 0.017), stem(b, -0.09, 0.017), stem(b, 0.96, 0.001), stem(a, 0.96, 0.001)],
      [i * 0.2, -0.001, (i + 1) * 0.2, -0.001, (i + 1) * 0.2, -10, i * 0.2, -10],
      n,
    )
  }
  const count = variant === 1 ? 106 : 148
  for (let i = 0; i < count; i++) {
    const t = i / count
    const y = 1 - t * crowns[variant].depth
    const a = i * 2.4 + rng() * 0.52
    const x = Math.cos(a),
      z = Math.sin(a)
    const len = branchReach(variant, t) * (0.57 + 0.5 * rng())
    const width = len * (0.21 + 0.11 * rng())
    const droop = len * (crowns[variant].droop + 0.35 * (rng() - 0.5) - 0.65 * (1 - t))
    const point = (u: number, v: number, w: number) => [
      x * len * u - z * v * width,
      y - droop * u + w * width,
      z * len * u + x * v * width,
    ]
    const uv = [0.001, 0.501, 0.499, 0.501, 0.499, 0.749, 0.001, 0.749]
    quad([point(0, -0.89, 0), point(1, -0.89, 0.16), point(1, 0.89, 0.16), point(0, 0.89, 0)], uv, [
      x,
      0.64,
      z,
    ])
    quad([point(0, -0.4, 0.68), point(1, -0.4, 0.86), point(1, 0.45, -0.81), point(0, 0.45, -0.92)], uv, [
      x,
      0.25,
      z,
    ])
  }
  return data()
}

export function boulder() {
  const vd = new VertexData(),
    positions: number[] = [],
    indices: number[] = [],
    uvs: number[] = [],
    normals: number[] = []
  const rng = random(9092)
  for (let j = 0; j <= 8; j++)
    for (let i = 0; i < 13; i++) {
      const a = (i * 2 * Math.PI) / 13,
        b = (Math.PI * j) / 8
      const r = j === 0 || j === 8 ? 1 : 0.89 + 0.19 * rng()
      const f = (x: number) => Math.sign(x) * Math.pow(Math.abs(x), 0.69)
      // Slanted fracture planes truncate the weathered mass.
      const x = r * f(Math.sin(b) * Math.cos(a)) + 0.19 * Math.cos(b)
      const z = r * f(Math.sin(b) * Math.sin(a))
      const y = Math.min(
        r * f(Math.cos(b)) * 0.96,
        0.78 + 0.21 * x - 0.09 * z,
        1.39 - 0.71 * x + 0.26 * z,
        1.13 + 0.64 * z,
      )
      positions.push(x, y, z)
      uvs.push(0, 0)
      const k = i + j * 13,
        l = ((i + 1) % 13) + j * 13
      if (j < 8) indices.push(k, k + 13, l, l, k + 13, l + 13)
    }
  VertexData.ComputeNormals(positions, indices, normals)
  if (normals[1] < 0) for (let i = 0; i < normals.length; i++) normals[i] *= -1
  return Object.assign(vd, { positions, indices, uvs, normals })
}
