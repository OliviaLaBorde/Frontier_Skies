import type { Scene } from '@babylonjs/core/scene'
import type { FreeCamera } from '@babylonjs/core/Cameras/freeCamera'
import { Mesh } from '@babylonjs/core/Meshes/mesh'
import { ShaderMaterial } from '@babylonjs/core/Materials/shaderMaterial'
import type { Aircraft } from '../flight/aircraft'
import { downwash, gustAt, type LocalAir } from '../living/air'
import type { Climate } from '../living/climate'
import { ground, type Region } from '../world/field'
import { lakeBasin } from '../world/island'
import { mix, random, smooth } from '../world/noise'

const vertexSource = `
attribute vec3 position;
attribute vec4 color;
attribute vec2 uv;
uniform mat4 viewProjection;
uniform float aspect;
uniform float clockTime;
varying vec4 tint;
varying vec2 point;
varying float phase;
void main(){
  gl_Position=viewProjection*vec4(position,1.);
  gl_Position.xy+=uv*vec2(aspect,1.);
  tint=vec4(color.rgb,abs(color.a));
  point=sign(uv);
  // Signed opacity distinguishes wisps even after screen-area scaling.
  phase=color.a<0.?220.+clockTime*.53+position.x*.07:-1.;
  if(color.a>0. && abs(uv.x)>.212){
    float a=clockTime*2.+position.x*.91+position.y;
    point=mat2(cos(a),sin(a),-sin(a),cos(a))*point;
    phase=-2.;
  }
}`
const fragmentSource = `
varying vec4 tint;
varying vec2 point;
varying float phase;
void main(){
  vec2 p=point;
  float a;
  if(phase>0.){
    float billow=sin(6.*p.x+phase)+.46*sin(16.*p.x-phase*.67)+.26*sin(29.*p.x+phase);
    p.y+=.16*billow;
    float d=max(0.,1.-dot(p,p));
    a=d*d*(.75+.15*billow+.10*sin(8.*p.y+phase));
  }else{
    float d=dot(p,p);
    float haze=max(0.,1.-d);
    float core=max(0.,1.-d*8.);
    a=.29*haze*haze+.71*core*core;
    if(phase< -1.5){
      float arc=p.y-.42*abs(p.x);
      float wing=max(0.,1.-1.4*p.x*p.x-28.*arc*arc);
      a=max(a,.69*wing*wing);
    }
  }
  gl_FragColor=vec4(tint.rgb,a*tint.a);
}`

// A camera-centred window into a repeating world-space volume. Only the
// outer, faded copies wrap. Integrate the local current instead of moving
// the whole cloud with the pilot. Mist hugs the upper or lower rock face.
const wrap = (v: number, center: number, size: number) => v - size * Math.round((v - center) / size)
export function driftField(scene: Scene, region: Region) {
  const mesh = new Mesh('pollen and mist', scene)
  const mat = new ShaderMaterial(
    'aerial drift',
    scene,
    { vertexSource, fragmentSource },
    {
      attributes: ['position', 'color', 'uv'],
      uniforms: ['viewProjection', 'clockTime', 'aspect'],
      needAlphaBlending: true,
    },
  )
  mesh.material = mat
  mesh.alwaysSelectAsActiveMesh = true
  mesh.isPickable = false
  mesh.alphaIndex = 1
  mat.backFaceCulling = false
  mat.disableDepthWrite = true
  const max = 768,
    wisps = 64,
    capacity = max + wisps + 40
  const xyz = new Float32Array(12 * capacity),
    rgba = new Float32Array(16 * capacity),
    sizes = new Float32Array(8 * capacity)
  const indices: number[] = []
  for (let i = 0; i < 4 * capacity; i += 4) indices.push(i, i + 1, i + 2, i + 1, i + 3, i + 2)
  mesh.setVerticesData('position', xyz, true)
  mesh.setVerticesData('color', rgba, true)
  mesh.setVerticesData('uv', sizes, true)
  mesh.setIndices(indices)
  const rng = random(region.seed ^ 50993)
  const points = Array.from({ length: max + wisps }, (_, i) => ({
    x: rng() * (i < wisps ? 144 : 40),
    y: rng() * 20,
    z: rng() * (i < wisps ? 144 : 40),
    size: rng(),
    phase: rng() * 6.283,
  }))
  const stats = { pollen: 0, mist: 0, spray: 0, wash: 0, coverage: 0 }
  let count = 0
  function add(
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    r: number,
    g: number,
    b: number,
    a: number,
    haze = false,
  ) {
    for (let k = 0; k < 4; k++) {
      const i = count * 4 + k
      xyz[i * 3] = x
      xyz[i * 3 + 1] = y
      xyz[i * 3 + 2] = z
      sizes[i * 2] = k % 2 ? w : -w
      sizes[i * 2 + 1] = k < 2 ? h : -h
      rgba[i * 4] = r
      rgba[i * 4 + 1] = g
      rgba[i * 4 + 2] = b
      rgba[i * 4 + 3] = haze ? -a : a
    }
    count++
  }
  const tint = new Float32Array(3)
  let opacity = 0,
    last = -1
  function update(
    camera: FreeCamera,
    air: LocalAir,
    c: Climate,
    a: Aircraft,
    night: number,
    shelter: number,
    economy: boolean,
    dt: number,
  ) {
    const p = camera.position,
      m = camera.getViewMatrix().m,
      aspect = scene.getEngine().getAspectRatio(camera)
    const pilot = a.occupied && a.cockpit && !a.survey
    const t = c.seconds,
      advance = last < 0 || t - last > 1 ? 1 : 1 - Math.exp(-dt * 4)
    last = t
    const [v, e, g, h, l, s, u] = air.weights
    const glow = region.keel ? Math.max(night, u * 0.91) : 0
    // Pigments follow the same seven habitats as ground contact light.
    tint[0] = mix(1.22, 0.19 * v + 1.48 * e + 0.43 * g + 0.93 * h + 0.19 * l + 0.75 * s + 0.36 * u, glow)
    tint[1] = mix(
      0.91 - 0.34 * e - 0.18 * h,
      1.24 * v + 0.5 * e + 0.92 * g + 0.51 * h + 1.29 * l + 0.93 * s + 1.03 * u,
      glow,
    )
    tint[2] = mix(
      0.48 + 0.49 * (s + g) + 0.31 * h,
      1.17 * v + 0.16 * e + 1.42 * g + 1.47 * h + 0.84 * l + 1.14 * s + 1.56 * u,
      glow,
    )
    const exposed = smooth(0.83, 0.12, shelter) * (air.cabin ? 0 : 1)
    opacity += advance * (exposed * Math.max(air.near, air.rim) - opacity)
    stats.pollen = stats.mist = stats.spray = stats.wash = stats.coverage = count = 0
    if (opacity < 0.006 || shelter > 0.93) {
      mesh.setEnabled(false)
      return
    }
    const alpha = opacity * (1 - 0.95 * c.rain) * (region.keel ? 1 : 0.6 * (1 - night))
    const morning = smooth(2, 0, Math.abs(c.hour - 6.35))
    const fog = 0.25 + 0.49 * morning + 0.58 * c.fog + 0.32 * c.wet + 0.24 * night
    // Replenish a low skirt of spray or lifted soil beneath active fans.
    // Trace each expanding ring back along the aircraft's recent velocity.
    // Skip the void and reject terrain far from the landing plane.
    const force = opacity * smooth(0.15, 0.52, a.thrust) * smooth(13, 3, a.agl) * smooth(41, 15, a.speed)
    if (force > 0.01 && a.hazard !== 'Open sky' && !a.grounded) {
      const limit = economy ? 20 : 40
      for (let i = 0; i < limit; i++) {
        const q = points[i]
        const age = (t * (0.75 + q.size * 0.38) + q.phase) % 1
        const r = 3.4 + age * (6.4 + 2.6 * q.size)
        const x = a.x + r * Math.cos(q.phase) + (c.windX * 0.35 - a.vx) * age * 0.65
        const z = a.z + r * Math.sin(q.phase) + (c.windZ * 0.35 - a.vz) * age * 0.65
        const top = ground(region.heights, x, z)
        const wet = top < 0 && (!region.keel || lakeBasin(x, z, region.heights))
        const floor = wet ? 0 : top
        if (Math.abs(floor - (a.supportY - a.config.gear)) > 1.25) continue
        const y = floor + 0.14 + (1.36 + q.size) * age * age
        const depth = (x - p.x) * m[2] + (y - p.y) * m[6] + (z - p.z) * m[10]
        if (
          depth < 3 ||
          Math.abs((x - p.x) * m[0] + (y - p.y) * m[4] + (z - p.z) * m[8]) > depth * aspect * 0.55 + 2.6 ||
          Math.abs((x - p.x) * m[1] + (y - p.y) * m[5] + (z - p.z) * m[9]) > depth * 0.59 + 1
        )
          continue
        const w = Math.min(depth * 0.41, 1.9 + age * 2.8),
          height = Math.min(depth * 0.16, 0.46 + age * 1.43)
        const light = wet ? 1 - night * 0.5 : 1 - night * 0.82
        const alpha = force * smooth(3, 5, depth) * Math.sin(age * Math.PI) * (wet ? 0.72 : 0.55)
        if (alpha < 0.01) continue
        stats.coverage += (w * height) / (depth * depth * aspect)
        add(
          x,
          y,
          z,
          w,
          height,
          (wet ? 1.04 : 1.08) * light,
          (wet ? 1.32 : 0.87) * light,
          (wet ? 1.42 : 0.69) * light,
          alpha,
          true,
        )
        stats.spray++
      }
    }
    const skip = pilot ? 3.8 : 1.05
    const limit = economy ? max / 2 : max
    for (let i = 0; i < wisps + limit; i++) {
      const mist = i < wisps
      if (mist && economy && i >= wisps / 2) continue
      const q = points[i],
        span = mist ? 144 : 40
      let x = wrap(q.x, p.x, span),
        z = wrap(q.z, p.z, span)
      const wave = gustAt(x, z, c),
        phase = q.phase + t * (mist ? 0.36 : 1.36)
      const fall = mist ? 0.15 : 0.26 + 0.26 * q.size
      const lift = air.lift * wave * smooth(0, 3.5, c.wind)
      let y = wrap(q.y, p.y, 20)
      const wash = a.thrust > 0.01 && !mist ? downwash(x, y, z, a) : 0
      const radial = (wash * 23) / Math.max(1, Math.hypot(x - a.x, z - a.z))
      if (wash > 0.05) stats.wash++
      x += dt * (c.windX * wave * fall + 0.31 * Math.cos(phase) + radial * (x - a.x))
      z += dt * (c.windZ * wave * fall + 0.31 * Math.sin(phase) + radial * (z - a.z))
      q.x = x
      q.z = z
      if (mist) {
        const top = ground(region.heights, x, z)
        const base = region.keel ? ground(region.keel, x, z) : -Infinity
        if (base >= top - 0.01) continue
        const below = p.y < base + 6
        const lake = !below && top < 0 && (!region.keel || lakeBasin(x, z, region.heights))
        const altitude = below ? base : lake ? 0 : top
        const target =
          altitude + (below ? -1 : 1) * (0.49 + q.size * 1.85 + 0.46 * Math.sin(phase) + lift * 4)
        if (Math.abs(q.y - target) > 12) q.y = target
        q.y += (target - q.y) * advance * 0.35
        y = q.y
      } else {
        y +=
          dt *
          (0.15 +
            0.21 * glow +
            0.29 * Math.sin(phase) +
            lift * 2.7 +
            wash * (Math.hypot(x - a.x, z - a.z) - 4))
        q.y = y
      }
      const dx = x - p.x,
        dy = y - p.y,
        dz = z - p.z
      const depth = dx * m[2] + dy * m[6] + dz * m[10]
      if (depth < (mist ? 10 : skip * 0.8)) continue
      const d = Math.hypot(dx, dy, dz)
      const across = Math.abs(dx * m[0] + dy * m[4] + dz * m[8]),
        up = Math.abs(dx * m[1] + dy * m[5] + dz * m[9])
      if (across > depth * aspect * 0.55 + (mist ? 14 : 0.15) || up > depth * 0.55 + (mist ? 4 : 0.15))
        continue
      if (mist) {
        const haze =
          opacity *
          fog *
          smooth(10, 24, depth) *
          smooth(72, 49, d) *
          (0.054 + 0.215 * Math.max(l, air.water.strength, u, air.rim, c.fog, lift))
        if (haze < 0.007) continue
        const w = Math.min(depth * 0.7, 12 + 13 * q.size),
          height = Math.min(depth * 0.13, 1.8 + 1.48 * q.size + lift * 1.9)
        const area = (w * height) / (depth * depth * aspect)
        stats.coverage += area
        const light = 1 - 0.73 * night - 0.26 * u
        add(x, y, z, w, height, 0.87 * light, 0.94 * light, 1.07 * light + 0.13 * u, haze, true)
        stats.mist++
      } else {
        const fade = smooth(skip, skip + 1, d) * smooth(20, 12, d) * smooth(10, 6, Math.abs(dy))
        const intensity =
          alpha *
          fade *
          (0.72 + 0.23 * Math.sin(phase * 1.49)) *
          (0.37 + 0.67 * q.size) *
          (0.76 + 0.24 * glow)
        if (intensity < 0.018) continue
        const w = (0.047 + 0.146 * q.size * q.size) * (1.04 + glow * 0.22) + (q.size > 0.93 ? 0.092 : 0)
        const amber = q.phase < 1.08
        add(
          x,
          y,
          z,
          w,
          w * (0.84 + 0.22 * Math.sin(phase)),
          amber ? 1.52 : tint[0],
          amber ? 0.88 : tint[1],
          amber ? 0.37 : tint[2],
          intensity,
        )
        stats.pollen++
      }
    }
    mesh.setEnabled(count > 0)
    if (!count) return
    // Scale all visible haze together so a small camera movement cannot
    // switch individual strips on and off at the fill budget.
    const budget = economy ? 0.14 : 0.28
    if (stats.coverage > budget) {
      const scale = Math.sqrt(budget / stats.coverage)
      for (let j = 0; j < (stats.mist + stats.spray) * 8; j++) sizes[j] *= scale
      stats.coverage = budget
    }
    mesh.subMeshes[0].indexCount = count * 6
    mat.setFloat('aspect', 1 / aspect).setFloat('clockTime', t)
    mesh.updateVerticesData('position', xyz)
    mesh.updateVerticesData('color', rgba)
    mesh.updateVerticesData('uv', sizes)
  }
  return { update, stats }
}
