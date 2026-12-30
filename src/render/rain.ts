import type { Subsurface } from '../living/subsurface'
import type { Scene } from '@babylonjs/core/scene'
import { Mesh } from '@babylonjs/core/Meshes/mesh'
import { ShaderMaterial } from '@babylonjs/core/Materials/shaderMaterial'
import { RawTexture } from '@babylonjs/core/Materials/Textures/rawTexture'
import { Texture } from '@babylonjs/core/Materials/Textures/texture'
import { Vector3, Vector4 } from '@babylonjs/core/Maths/math.vector'
import type { Structures } from '../build/structures'
import type { Climate } from '../living/climate'
import { rainCover } from '../living/cover'
import { random } from '../world/noise'

// One batch of wind-advected ribbons in world space. Camera movement only
// changes which copy of the repeating rain volume is visible.
const vertexSource = `
attribute vec3 position;
attribute vec2 uv;
uniform mat4 viewProjection;
uniform vec3 origin;
uniform vec4 fall;
uniform vec3 drift;
varying vec3 point;
varying vec2 strip;
varying float opacity;
void main(){
  float speed=.82+.36*fract(position.x*13.47);
  vec3 v=vec3(fall.x,-16.,fall.y);
  vec3 q=mod(position+drift*speed-origin+16.,32.)-16.;
  float r=length(q);
  vec3 side=normalize(cross(v,q)+vec3(.001));
  point=origin+q+v*uv.y*.019*speed+side*uv.x*(.006+.00069*r);
  opacity=fall.z*(.18+.33*fract(position.y*13.4))*smoothstep(fall.w,fall.w+1.6,r)*(1.-smoothstep(9.,16.,r));
  strip=uv;
  gl_Position=viewProjection*vec4(point,1.);
}`
const fragmentSource = `
varying vec3 point;
varying vec2 strip;
varying float opacity;
uniform vec3 roofOrigin;
uniform sampler2D roofMap;
void main(){
  vec2 heights=texture2D(roofMap,(point.xz-roofOrigin.xz)/64.+.5).rg*255.;
  float height=heights.x*8.+heights.y/32.-128.;
  if(point.y<height)discard;
  float edge=(1.-abs(strip.x))*(1.-abs(strip.y));
  gl_FragColor=vec4(vec3(.77,.86,.93)*roofOrigin.y,edge*opacity);
}`
export function rainField(scene: Scene, site: Structures) {
  const mesh = new Mesh('rain curtain', scene)
  const rng = random(315),
    xyz: number[] = [],
    uv: number[] = [],
    indices: number[] = []
  for (let i = 0; i < 6100; i++) {
    const x = rng() * 32,
      y = rng() * 32,
      z = rng() * 32
    for (let j = 0; j < 4; j++) {
      xyz.push(x, y, z)
      uv.push(j % 2 ? 1 : -1, j < 2 ? -1 : 1)
    }
    const k = i * 4
    indices.push(k, k + 1, k + 2, k + 1, k + 3, k + 2)
  }
  mesh.setVerticesData('position', xyz)
  mesh.setVerticesData('uv', uv)
  mesh.setIndices(indices)
  const mat = new ShaderMaterial(
    'precipitation',
    scene,
    { vertexSource, fragmentSource },
    {
      attributes: ['position', 'uv'],
      uniforms: ['viewProjection', 'origin', 'fall', 'drift', 'roofOrigin'],
      samplers: ['roofMap'],
      needAlphaBlending: true,
    },
  )
  mesh.material = mat
  mesh.alwaysSelectAsActiveMesh = true
  mesh.isPickable = false
  mesh.alphaIndex = 2
  mat.backFaceCulling = false
  mat.disableDepthWrite = true
  const data = new Uint8Array(256 * 256 * 4)
  const texture = RawTexture.CreateRGBATexture(
    data,
    256,
    256,
    scene,
    false,
    false,
    Texture.NEAREST_SAMPLINGMODE,
  )
  mat.setTexture('roofMap', texture)
  const roof = new Vector3(),
    fall = new Vector4(),
    drift = new Vector3()
  let revision = -1,
    geology = -1
  function shelter(x: number, z: number, grid: Subsurface) {
    if (
      geology === grid.geometryRevision &&
      revision === site.revision &&
      Math.abs(roof.x - x) < 14 &&
      Math.abs(roof.z - z) < 14
    )
      return
    revision = site.revision
    geology = grid.geometryRevision
    rainCover(data, roof, x, z, grid, site)
    texture.update(data)
  }
  return (eye: Vector3, c: Climate, night: number, cockpit: boolean, grid: Subsurface) => {
    mesh.setEnabled(c.rain > 0.002)
    if (!mesh.isEnabled()) return
    shelter(eye.x, eye.z, grid)
    roof.y = 1 - 0.64 * night
    mat
      .setVector3('origin', eye)
      .setVector3('roofOrigin', roof)
      .setVector3('drift', drift.set(c.driftX * 0.62, -c.seconds * 16, c.driftZ * 0.62))
      .setVector4('fall', fall.set(c.windX * 0.62, c.windZ * 0.62, c.rain, cockpit ? 2.5 : 0.52))
  }
}
