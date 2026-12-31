import { Mesh } from '@babylonjs/core/Meshes/mesh'
import { VertexData } from '@babylonjs/core/Meshes/mesh.vertexData'
import type { Scene } from '@babylonjs/core/scene'
import type { ShaderMaterial } from '@babylonjs/core/Materials/shaderMaterial'
import { Vector3 } from '@babylonjs/core/Maths/math.vector'

export type Point = [number, number, number]
type Section = [number, number, number, number, number]
type Axis = 'x' | 'y' | 'z'
export const TAU = 2 * Math.PI
export const paint = {
  shell: 0xe5e5dd,
  gray: 0x9fabb0,
  dark: 0x252f37,
  black: 0x10181f,
  red: 0xed501b,
  orange: 0xff9b19,
  metal: 0x73818b,
  silver: 0xbdc9cb,
  light: 0xbafaff,
  glass: 0x102737,
  lining: 0x36434b,
}
const signed = (x: number, power: number) => Math.sign(x) * Math.abs(x) ** power

// One vertex stream per moving assembly. The fourth skin channel chooses finish.
export class Geometry {
  positions: number[] = []
  indices: number[] = []
  colors: number[] = []
  uvs: number[] = []
  vertex(p: Point, rgb: number, finish: number, u = 0, v = 0) {
    this.positions.push(...p)
    this.colors.push((rgb >> 16) / 255, ((rgb >> 8) & 255) / 255, (rgb & 255) / 255, finish)
    this.uvs.push(u, v)
  }
  quad(a: Point, b: Point, c: Point, d: Point, col: number, finish = 0, uv = [0, 0, 0, 0]) {
    const k = this.positions.length / 3
    const [x, y, w, h] = uv
    this.vertex(a, col, finish, x, y)
    this.vertex(b, col, finish, x + w, y)
    this.vertex(c, col, finish, x + w, y + h)
    this.vertex(d, col, finish, x, y + h)
    this.indices.push(k, k + 1, k + 2, k, k + 2, k + 3)
  }
  rings(rows: Point[][], col: number, finish: number, caps: boolean) {
    const width = rows[0].length,
      start = this.positions.length / 3
    for (const row of rows) for (const p of row) this.vertex(p, col, finish)
    for (let j = 1; j < rows.length; j++)
      for (let i = 0; i < width; i++) {
        const a = start + (j - 1) * width + i,
          b = start + (j - 1) * width + ((i + 1) % width)
        this.indices.push(a, b, b + width, a, b + width, a + width)
      }
    if (caps)
      for (const row of [rows[0], rows.at(-1)!]) {
        const k = this.positions.length / 3
        for (const p of row) this.vertex(p, col, finish)
        for (let i = 1; i < width - 1; i++) this.indices.push(k, k + i, k + i + 1)
      }
  }
  loft(axis: Axis, sections: Section[], col: number, power = 0.66, finish = 0, n = 32, caps = true) {
    this.rings(
      sections.map(([x, y, z, a, b]) => {
        const row: Point[] = []
        for (let i = 0; i < n; i++) {
          const u = a * signed(Math.cos((i * TAU) / n), power),
            v = b * signed(Math.sin((i * TAU) / n), power)
          row.push(axis === 'x' ? [x, y + v, z + u] : axis === 'z' ? [x + u, y + v, z] : [x + u, y, z + v])
        }
        return row
      }),
      col,
      finish,
      caps,
    )
  }
  box([x, y, z]: Point, [w, h, d]: Point, col: number, finish = 0) {
    const b = Math.min(0.018, w * 0.15, h * 0.15, d * 0.15)
    const row = (v: number, r = 0): Section => [x, y, z + v, w / 2 - r, h / 2 - r]
    this.loft('z', [row(-d / 2, b), row(-d / 2 + b), row(d / 2 - b), row(d / 2, b)], col, 0.22, finish, 12)
  }
  tube(a: Point, b: Point, r: number, col: number, finish = 0.25, end = r, n = 14) {
    const axis = Vector3.FromArray(b).subtract(Vector3.FromArray(a)).normalize()
    const left = Vector3.Cross(axis, Math.abs(axis.y) > 0.97 ? Vector3.Right() : Vector3.Up()).normalize()
    const up = Vector3.Cross(axis, left)
    const row = (p: Point, radius: number) =>
      Array.from({ length: n }, (_, i) => {
        const q = Vector3.FromArray(p)
          .addInPlace(left.scale(radius * Math.cos((i * TAU) / n)))
          .addInPlace(up.scale(radius * Math.sin((i * TAU) / n)))
        return [q.x, q.y, q.z] as Point
      })
    this.rings([row(a, r), row(b, end)], col, finish, true)
  }
  // Section of a lathed fan housing. Each pair is radius and axial position.
  lathe(profile: number[][], col: number, finish = 0, start = 0, angle = TAU, n = 64) {
    const base = this.positions.length / 3
    for (const [r, y] of profile)
      for (let i = 0; i <= n; i++) {
        const a = start + (i * angle) / n
        this.vertex([r * Math.cos(a), y, r * Math.sin(a)], col, finish)
      }
    for (let j = 1; j < profile.length; j++)
      for (let i = 0; i < n; i++) {
        const a = base + (j - 1) * (n + 1) + i
        this.indices.push(a, a + 1, a + n + 2, a, a + n + 2, a + n + 1)
      }
  }
  mesh(name: string, scene: Scene, mat: ShaderMaterial, dynamic = false) {
    const mesh = new Mesh(name, scene),
      vd = new VertexData(),
      normals: number[] = []
    VertexData.ComputeNormals(this.positions, this.indices, normals)
    Object.assign(vd, { positions: this.positions, indices: this.indices, normals, uvs: this.uvs })
    vd.applyToMesh(mesh,dynamic)
    mesh.setVerticesData('skin', this.colors, false, 4)
    mesh.material = mat
    mesh.isPickable = false
    return mesh
  }
}
