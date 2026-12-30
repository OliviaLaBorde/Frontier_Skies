import type { FreeCamera } from '@babylonjs/core/Cameras/freeCamera'
import type { Scene } from '@babylonjs/core/scene'
import { Mesh } from '@babylonjs/core/Meshes/mesh'
import { ShaderMaterial } from '@babylonjs/core/Materials/shaderMaterial'
import type { Structures } from '../build/structures'
import { fixture } from '../build/parts'
import type { Subsurface } from '../living/subsurface'
import { random, hash, smooth } from '../world/noise'

const vertexSource = `
attribute vec3 position;
attribute vec4 color;
uniform mat4 viewProjection;
uniform float aspect;
varying vec2 coord;
varying float opacity;
varying float water;
void main(){
  gl_Position=viewProjection*vec4(position,1.);
  gl_Position.xy+=color.xy*vec2(aspect,1.);
  coord=sign(color.xy);
  opacity=color.z;
  water=color.w;
}`
const fragmentSource = `
varying vec2 coord;
varying float opacity;
varying float water;
void main(){
  float a=max(0.,1.-dot(coord,coord));
  gl_FragColor=vec4(mix(vec3(1.,.875,.69),vec3(.66,.88,1.),water),opacity*a*a);
}`
type Drip = {
  x: number
  z: number
  floor: number
  roof: number
  phase: number
  period: number
  pitch: number
}
type Strike = (pan: number, level: number, pitch: number) => void
// One depth-tested batch. Dust drifts in a repeating 12 m cube around the
// eye, while seep points stay fixed to the excavated ceiling.
export function caveAir(scene: Scene, site: Structures, grid: Subsurface, seed: number, strike: Strike) {
  const mesh = new Mesh('cavern air', scene)
  const mat = new ShaderMaterial(
    'suspended dust',
    scene,
    { vertexSource, fragmentSource },
    {
      attributes: ['position', 'color'],
      uniforms: ['viewProjection', 'aspect'],
      needAlphaBlending: true,
    },
  )
  mesh.material = mat
  mesh.alwaysSelectAsActiveMesh = true
  mesh.isPickable = false
  mat.backFaceCulling = false
  mat.disableDepthWrite = true
  const capacity = 384,
    xyz = new Float32Array(12 * capacity),
    sizes = new Float32Array(16 * capacity),
    indices: number[] = []
  for (let k = 0; k < capacity * 4; k += 4) indices.push(k, k + 1, k + 2, k + 1, k + 3, k + 2)
  mesh.setVerticesData('position', xyz, true)
  mesh.setVerticesData('color', sizes, true)
  mesh.setIndices(indices)
  const rng = random(seed ^ 520)
  const dust = Array.from({ length: 275 }, () => [12 * rng(), 12 * rng(), 12 * rng(), rng()])
  let used = 0,
    time = 0
  function draw(x: number, y: number, z: number, w: number, h: number, alpha: number, wet: number) {
    if (alpha < 0.009 || used >= capacity) return
    for (let k = 0; k < 4; k++) {
      const i = 4 * used + k
      xyz[3 * i] = x
      xyz[3 * i + 1] = y
      xyz[3 * i + 2] = z
      sizes[4 * i] = k % 2 ? w : -w
      sizes[4 * i + 1] = k < 2 ? h : -h
      sizes[4 * i + 2] = alpha
      sizes[4 * i + 3] = wet
    }
    used++
  }
  const drops: Drip[] = []
  let version = -1,
    builds = -1,
    lastX = 0,
    lastY = 0,
    lastZ = 0
  function find(x: number, y: number, z: number) {
    if (
      version === grid.geometryRevision &&
      builds === site.revision &&
      Math.hypot(lastX - x, lastY - y, lastZ - z) < 2
    )
      return
    version = grid.geometryRevision
    builds = site.revision
    lastX = x
    lastY = y
    lastZ = z
    drops.length = 0
    // One candidate per four metres. A deck can catch a drop and a
    // constructed roof keeps the space beneath it dry.
    for (let i = Math.floor(x / 4) - 2; i <= Math.floor(x / 4) + 2; i++)
      for (let j = Math.floor(z / 4) - 2; j <= Math.floor(z / 4) + 2; j++) {
        const r = random(hash(i, j, seed))
        const u = (i + r()) * 4,
          v = (j + r()) * 4
        const span = grid.mine.span(u, y, v)
        if (span.solid || !Number.isFinite(span.ceiling) || site.sheltered(u, y, v)) continue
        const floor = site.surface(u, v, y)
        if (span.ceiling - floor < 1.8) continue
        drops.push({
          x: u,
          z: v,
          floor,
          roof: span.ceiling,
          phase: r() * 10,
          period: 3.8 + r() * 6,
          pitch: 570 + r() * 390,
        })
      }
  }
  const repeat = (x: number) => x - 12 * Math.round(x / 12)
  return (camera: FreeCamera, torch: boolean, night: number, dt: number) => {
    const { shelter, sky } = grid.listener
    mesh.setEnabled(grid.active && shelter > 0.03)
    if (!mesh.isEnabled()) return
    const { x, y, z } = camera.position,
      { x: pitch, y: yaw } = camera.rotation
    const sin = Math.sin(yaw),
      cos = Math.cos(yaw),
      look = Math.cos(pitch)
    time += dt
    used = 0
    find(x, y, z)
    let lamp = 0
    for (const { part: p } of site.near(x, z, 9)) {
      if (!p.active || !fixture(p.kind)) continue
      lamp = Math.max(lamp, 1 - smooth(1.5, 8, Math.hypot(p.x - x, p.y - y, p.z - z)))
    }
    const ambient = lamp * 0.56 + sky * (1 - night * 0.88)
    for (const [a, b, c, q] of dust) {
      const dx = repeat(a - x + 0.26 * Math.sin(time * 0.33 + c)),
        dy = repeat(b - y - time * (0.019 + q * 0.05)),
        dz = repeat(c - z + 0.32 * Math.sin(time * 0.24 + a))
      const d = Math.hypot(dx, dy, dz)
      if (d < 0.35 || d > 5.9) continue
      const aim = ((dx * sin + dz * cos) * look - dy * Math.sin(pitch)) / d
      if (aim < 0.58) continue
      const lit = ambient + (torch ? smooth(0.77, 0.996, aim) : 0)
      const w = (0.003 + 0.0027 * d) * (0.73 + q)
      draw(
        x + dx,
        y + dy,
        z + dz,
        w,
        w,
        0.21 * lit * q * shelter * smooth(0.35, 0.9, d) * (1 - smooth(3.8, 5.9, d)),
        0,
      )
    }
    for (const drop of drops) {
      const dx = drop.x - x,
        dz = drop.z - z
      const d = Math.hypot(dx, dz, drop.floor - y)
      const visibility = (1 - smooth(4, 8, d)) * shelter
      if (!visibility) continue
      const t = (time + drop.phase) % drop.period
      const brightness = (ambient + (torch ? 0.66 : 0)) * visibility
      if (t < dt) strike((cos * dx - sin * dz) / Math.max(0.001, d), visibility / (1 + 0.19 * d), drop.pitch)
      if (t < 0.24) {
        for (let j = 0; j < 5; j++) {
          const a = j * 2.51 + drop.phase
          draw(
            drop.x + Math.cos(a) * t * 0.58,
            drop.floor + 0.026 + Math.max(0, t * (1.05 - 4.9 * t)),
            drop.z + Math.sin(a) * t * 0.58,
            0.014,
            0.009,
            (1 - t / 0.24) * brightness * 0.85,
            1,
          )
        }
      }
      const fall = Math.sqrt((drop.roof - drop.floor) / 4.905) - (drop.period - t)
      if (fall > 0)
        draw(
          drop.x,
          drop.roof - 4.905 * fall * fall,
          drop.z,
          0.012,
          0.018 + 0.079 * fall,
          0.64 * brightness,
          1,
        )
    }
    sizes.fill(0, used * 16)
    mat.setFloat('aspect', 1 / scene.getEngine().getAspectRatio(camera))
    mesh.updateVerticesData('position', xyz)
    mesh.updateVerticesData('color', sizes)
  }
}
