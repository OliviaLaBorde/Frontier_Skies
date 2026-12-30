import { ShaderMaterial } from '@babylonjs/core/Materials/shaderMaterial'
import type { Mesh } from '@babylonjs/core/Meshes/mesh'
import { Vector4 } from '@babylonjs/core/Maths/math.vector'
import { Geometry } from './geometry'
import type { Climate } from '../living/climate'

// Transparent film fitted behind the cockpit uprights. Water beads stay
// attached to the glass while the pilot looks around. Fine droplets grow
// and fade independently, larger ones run down the pane in shallow arcs.
const vertexSource = `
attribute vec3 position;
uniform mat4 worldViewProjection;
varying vec2 glass;
void main(){
  glass=position.xy;
  gl_Position=worldViewProjection*vec4(position,1.);
}`
const fragmentSource = `
varying vec2 glass;
uniform vec4 water;
vec4 beads(vec2 uv,float slide){
  vec2 cell=floor(uv);
  vec3 h=fract(cell.xyx*vec3(.1031,.11369,.13787));
  h+=dot(h,h.yzx+19.19);
  h=fract((h.xxy+h.yzz)*h.zyx);
  float t=fract(water.x*(.21+.29*h.x+.12*water.w)+h.z);
  vec2 p=fract(uv)-.5;
  p-=(h.xy-.5)*vec2(.688,.55);
  p.y+=slide*(t*t-.25)*.27;
  p.x+=slide*.035*sin(t*5.8+h.y*4.);
  float r=(.032+h.y*.087)*(.7+.3*t);
  vec2 q=p*vec2(1.,1.-slide*.31)/r;
  float d=length(q);
  float alpha=(1.-smoothstep(.69,1.25,d))*smoothstep(.0,.13,t)*(1.-smoothstep(.75,1.,t));
  float shine=1.-smoothstep(.15,.67,length(q-vec2(.2,.41)));
  float sky=1.-smoothstep(-.45,.21,q.y);
  return vec4(mix(vec3(.026,.055,.079),vec3(.78,.9,.98),sky)+shine,alpha);
}
void main(){
  vec4 a=beads(glass*21.2,.98);
  vec4 b=beads(glass*49.9+5.8,0.);
  vec4 bead=mix(b,a,step(b.a*.7,a.a));
  float mask=.57+.34*smoothstep(.12,.57,abs(glass.x));
  gl_FragColor=vec4(bead.rgb*water.z,bead.a*mask*.60*water.y);
}`
export function canopy(interior: Mesh) {
  const scene = interior.getScene()
  const mat = new ShaderMaterial(
    'rain on canopy',
    scene,
    { vertexSource, fragmentSource },
    {
      attributes: ['position'],
      uniforms: ['worldViewProjection', 'water'],
      needAlphaBlending: true,
    },
  )
  mat.backFaceCulling = false
  mat.disableDepthWrite = true
  const g = new Geometry()
  g.quad([-1.17, -0.31, 1.25], [1.17, -0.31, 1.25], [0.638, 0.44, 0.92], [-0.638, 0.44, 0.92], 0xffffff)
  g.quad([-0.638, 0.44, 0.92], [0.638, 0.44, 0.92], [0.396, 0.53, 0.92], [-0.396, 0.53, 0.92], 0xffffff)
  const mesh = g.mesh('canopy', scene, mat),
    water = new Vector4()
  mesh.parent = interior
  mesh.layerMask = interior.layerMask
  mesh.alphaIndex = 3
  return (climate: Climate, night: number, speed: number, sheltered: boolean) => {
    mesh.setEnabled(climate.rain > 0.002 && !sheltered)
    if (mesh.isEnabled())
      mat.setVector4(
        'water',
        water.set(climate.seconds, climate.rain, 1 - 0.73 * night, Math.min(1, speed / 55)),
      )
  }
}
