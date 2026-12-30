import { Effect } from '@babylonjs/core/Materials/effect'
import { Texture } from '@babylonjs/core/Materials/Textures/texture'
import { PostProcess } from '@babylonjs/core/PostProcesses/postProcess'
import type { FreeCamera } from '@babylonjs/core/Cameras/freeCamera'

// Keep the full film output intact while filtering only its brightest
// highlights. All intermediate glow buffers use 1/16 of the full area.
export function nightBloom(camera: FreeCamera) {
  const engine = camera.getEngine()
  const pass = (name: string, body: string, scale: number, source = false) => {
    Effect.ShadersStore[name + 'FragmentShader'] = `
    varying vec2 vUV;
    uniform sampler2D textureSampler;
    uniform vec2 strideUV;
    ${body}`
    return new PostProcess(
      name,
      name,
      ['strideUV'],
      source ? ['original'] : [],
      scale,
      null,
      Texture.BILINEAR_SAMPLINGMODE,
      engine,
    )
  }
  const extract = pass(
    'pollenBright',
    `
    vec3 highlight(vec2 p){
      vec3 c=texture2D(textureSampler,p).rgb;
      return c*smoothstep(.26,.76,max(c.r,max(c.g,c.b)));
    }
    void main(){
      vec2 d=strideUV*vec2(1.,-1.);
      gl_FragColor=vec4(.25*(highlight(vUV-strideUV)+highlight(vUV+strideUV)+highlight(vUV-d)+highlight(vUV+d)),1.);
    }`,
    1,
  )
  extract.onApply = (e) => e.setFloat2('strideUV', 1 / extract.width, 1 / extract.height)
  const blur = (axis: string, x: number, y: number) => {
    const p = pass(
      'pollen' + axis,
      `
      void main(){
        vec2 i=strideUV*1.385, j=strideUV*3.231;
        vec3 c=.227*texture2D(textureSampler,vUV).rgb
          +.316*(texture2D(textureSampler,vUV-i).rgb+texture2D(textureSampler,vUV+i).rgb)
          +.0705*(texture2D(textureSampler,vUV-j).rgb+texture2D(textureSampler,vUV+j).rgb);
        gl_FragColor=vec4(c,1.);
      }`,
      0.25,
    )
    p.onApply = (e) => e.setFloat2('strideUV', x / p.width, y / p.height)
    return p
  }
  let amount = 0,
    active = false
  const combine = pass(
    'pollenHalo',
    `
    uniform sampler2D original;
    void main(){
      vec3 film=texture2D(original,vUV).rgb;
      vec3 halo=texture2D(textureSampler,vUV).rgb;
      gl_FragColor=vec4(film+strideUV.x*halo*(1.-film),1.);
    }`,
    0.25,
    true,
  )
  combine.onApply = (e) => {
    e.setFloat2('strideUV', amount, 0)
    e.setTextureFromPostProcess('original', extract)
  }
  const passes = [extract, blur('Across', 1, 0), blur('Down', 0, 1), combine]
  camera.onDisposeObservable.addOnce(() => passes.forEach((p) => p.dispose()))
  return (night: number) => {
    amount = 0.77 * night
    const enabled = amount > 0.012
    if (enabled === active) return
    active = enabled
    for (const p of passes) {
      if (active) camera.attachPostProcess(p)
      else camera.detachPostProcess(p)
    }
  }
}
