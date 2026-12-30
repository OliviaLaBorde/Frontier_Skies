import { Engine } from '@babylonjs/core/Engines/engine'
import { WebGPUEngine } from '@babylonjs/core/Engines/webgpuEngine'
import '@babylonjs/core/Engines/Extensions/engine.rawTexture'
import '@babylonjs/core/Engines/Extensions/engine.dynamicTexture'
import '@babylonjs/core/Engines/Extensions/engine.renderTarget'
import '@babylonjs/core/Engines/Extensions/engine.readTexture'
import '@babylonjs/core/Engines/Extensions/engine.alpha'
import '@babylonjs/core/Engines/AbstractEngine/abstractEngine.timeQuery'
import '@babylonjs/core/Engines/Extensions/engine.query'
import '@babylonjs/core/Meshes/thinInstanceMesh'
import '@babylonjs/core/Rendering/renderingManager'

export async function graphics(canvas: HTMLCanvasElement, forceGL: boolean) {
  if (!forceGL && navigator.gpu) {
    try {
      // Babylon filters unsupported features against the selected adapter.
      const gpu = new WebGPUEngine(canvas, {
        antialias: true,
        powerPreference: 'high-performance',
        deviceDescriptor: { requiredFeatures: ['timestamp-query'] },
      })
      // Babylon also loads these from workers, which need absolute URLs.
      const compiler = new URL(import.meta.env.BASE_URL + 'compiler/', document.baseURI)
      const local = (name: string) => ({
        jsPath: new URL(name + '.js', compiler).href,
        wasmPath: new URL(name + '.wasm', compiler).href,
      })
      await gpu.initAsync(local('glslang'), local('twgsl'))
      await gpu.prepareGlslangAndTintAsync()
      return gpu
    } catch (e) {
      console.warn('WebGPU initialization failed. Switching to WebGL 2.', e)
      const replacement = canvas.cloneNode() as HTMLCanvasElement
      canvas.replaceWith(replacement)
      canvas = replacement
    }
  }
  const gl = new Engine(canvas, true, { powerPreference: 'high-performance', preserveDrawingBuffer: false })
  if (gl.webGLVersion < 2) throw new Error('This region requires WebGPU or WebGL 2.')
  return gl
}
