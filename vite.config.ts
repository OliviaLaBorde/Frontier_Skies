import { defineConfig } from 'vite'
import { mkdirSync, copyFileSync } from 'node:fs'

// These must run as classic scripts. Keep them paired with the installed engine.
mkdirSync('public/compiler', { recursive: true })
copyFileSync('node_modules/@babylonjs/core/license.md', 'public/compiler/Babylon-LICENSE.md')
copyFileSync('node_modules/@babylonjs/havok/LICENSE', 'public/compiler/Havok-LICENSE.txt')
for (const name of ['glslang', 'twgsl']) {
  for (const ext of ['js', 'wasm']) {
    copyFileSync(
      'node_modules/@babylonjs/core/assets/' + name + '/' + name + '.' + ext,
      'public/compiler/' + name + '.' + ext,
    )
  }
}
export default defineConfig({
  optimizeDeps: {
    include: [
      '@babylonjs/core/Meshes/Builders/linesBuilder',
      '@babylonjs/core/Maths/math.frustum',
      '@babylonjs/core/Engines/constants',
      '@babylonjs/core/Engines/AbstractEngine/abstractEngine.timeQuery',
      '@babylonjs/core/Engines/Extensions/engine.query',
      '@babylonjs/core/Materials/Textures/rawTexture3D',
    ],
  },
  server: { host: '127.0.0.1', port: 5173, strictPort: true },
  build: { target: 'es2022', chunkSizeWarningLimit: 3000 },
})
