import type { Scene } from '@babylonjs/core/scene'
import { Mesh } from '@babylonjs/core/Meshes/mesh'
import { VertexData } from '@babylonjs/core/Meshes/mesh.vertexData'
import type { Environment } from '../render/environment'
import { hash, random } from '../world/noise'
import type { Target } from './field'

// A short, bounded burst at the rock face. Cosmetic fragments never enter
// the saved world, the landing sensors or the static collision mesh.
export function chips(scene: Scene, env: Environment) {
  const mesh = new Mesh('Rock chips', scene)
  const count = 64
  const particles = Array.from({ length: count }, () => ({
    x: 0,
    y: 0,
    z: 0,
    u: 0,
    v: 0,
    w: 0,
    r: 0,
    life: 0,
    angle: 0,
  }))
  const vertices = new Float32Array(18 * count),
    normals = new Float32Array(18 * count)
  const indices: number[] = []
  for (let i = 0; i < count; i++) {
    const a = i * 6
    for (let j = 0; j < 4; j++) {
      const b = a + 2 + j,
        c = a + 2 + ((j + 1) % 4)
      indices.push(a, b, c, a + 1, c, b)
    }
  }
  const data = new VertexData()
  data.positions = vertices
  data.normals = normals
  data.indices = indices
  data.applyToMesh(mesh, true)
  mesh.material = env.terrain
  mesh.isPickable = false
  mesh.alwaysSelectAsActiveMesh = true
  mesh.setEnabled(false)
  let next = 0
  function strike(eye: Target, hit: Target, r: number) {
    const rng = random(hash(Math.floor(hit.x * 10), Math.floor(hit.y * 10), Math.floor(hit.z * 10)))
    const dist = Math.hypot(eye.x - hit.x, eye.y - hit.y, eye.z - hit.z)
    if (dist < 1 || dist > 50) return
    for (let i = 0; i < 15; i++) {
      const a = particles[next++ % count]
      const speed = (0.6 + rng() * 2) / dist
      a.x = hit.x
      a.y = hit.y
      a.z = hit.z
      a.u = (eye.x - hit.x) * speed + (rng() - 0.5) * 4
      a.v = (eye.y - hit.y) * speed + rng() * 3.7
      a.w = (eye.z - hit.z) * speed + (rng() - 0.5) * 4
      a.r = (0.019 + 0.07 * rng() ** 2) * Math.min(1.55, r * 0.55)
      a.angle = rng() * 6.28
      a.life = 0.29 + rng() * 0.29
    }
    mesh.setEnabled(true)
  }
  function update(dt: number) {
    if (!mesh.isEnabled() || !dt) return
    let live = false
    for (let i = 0; i < count; i++) {
      const a = particles[i]
      if (a.life <= 0) continue
      a.v -= 16 * dt
      a.x += a.u * dt
      a.y += a.v * dt
      a.z += a.w * dt
      a.life -= dt
      a.angle += dt * 7
      if (a.life > 0) live = true
      const s = Math.sin(a.angle),
        c = Math.cos(a.angle),
        r = a.r * Math.min(1, Math.max(0, a.life * 5))
      for (let j = 0; j < 6; j++) {
        const k = i * 18 + j * 3
        const dx = [c, -c, -s, 0, s, 0][j],
          dy = [s, -s, c, 0, -c, 0][j],
          dz = j === 3 ? 1 : j === 5 ? -1 : 0
        const scale = j === 0 ? 1.5 : j === 1 ? 0.89 : 0.7
        vertices[k] = a.x + scale * r * dx
        vertices[k + 1] = a.y + scale * r * dy
        vertices[k + 2] = a.z + r * 0.5 * dz
        normals[k] = 2 * dx
        normals[k + 1] = 2 * dy
        normals[k + 2] = 2 * dz
      }
    }
    mesh.setEnabled(live)
    if (live) {
      mesh.updateVerticesData('position', vertices)
      mesh.updateVerticesData('normal', normals)
    }
  }
  return { strike, update }
}
