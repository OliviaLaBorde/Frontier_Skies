import { spillField } from './lumenSpill'
import type { Subsurface } from '../living/subsurface'
import type { Scene } from '@babylonjs/core/scene'
import type { ThinEngine } from '@babylonjs/core/Engines/thinEngine'
import type { ShaderMaterial } from '@babylonjs/core/Materials/shaderMaterial'
import { RawTexture } from '@babylonjs/core/Materials/Textures/rawTexture'
import { Texture } from '@babylonjs/core/Materials/Textures/texture'
import type { Bricks } from '../terraform/lumen'

// Aether terrain has one spare sampler. Store the sparse brick directory in
// the first 32 rows of the same RGBA8 texture as the 4 x 2 slice tiles.
export function lumenAtlas(scene: Scene) {
  const engine = scene.getEngine() as ThinEngine
  const slots = new Map<number, number>()
  const free: number[] = []
  const header = new Uint8Array(2048 * 32 * 4)
  const tile = new Uint8Array(32 * 16 * 4)
  let rows = 1,
    lit = false,
    revision = -1
  let diffuse: ReturnType<typeof spillField> | undefined
  let sources: Bricks | undefined
  function create() {
    const height = 32 + 16 * rows + 128
    const atlas = RawTexture.CreateRGBATexture(
      new Uint8Array(2048 * height * 4),
      2048,
      height,
      scene,
      false,
      false,
      Texture.BILINEAR_SAMPLINGMODE,
    )
    atlas.wrapU = atlas.wrapV = Texture.CLAMP_ADDRESSMODE
    return atlas
  }
  let texture = create()
  function update(mat: ShaderMaterial, pages: Bricks, dirty: Iterable<number> = pages.keys()) {
    sources = pages
    revision = -1
    const keys = [...dirty]
    let rebuild = false
    for (const id of keys) {
      const slot = slots.get(id)
      if (slot !== undefined && !pages.has(id)) {
        slots.delete(id)
        free.push(slot)
        rebuild = true
      }
    }
    for (const id of keys)
      if (!slots.has(id) && pages.has(id)) {
        slots.set(id, free.pop() ?? slots.size)
        rebuild = true
      }
    const grow = slots.size > rows * 64
    if (grow) {
      while (slots.size > rows * 64) rows *= 2
      texture.dispose()
      texture = create()
      mat.setTexture('lumenTex', texture)
    }
    const internal = texture.getInternalTexture()!
    if (rebuild) {
      header.fill(0)
      let probes = 0
      for (const [id, slot] of slots) {
        const x = id % 2048,
          z = Math.floor(id / 2048) % 2048,
          y = Math.floor(id / 4194304)
        const hash = ((x * 7381) ^ (y * 19391) ^ (z * 8347)) & 32767
        let count = 0
        while (header[((hash + count) & 32767) * 8 + 7]) count++
        header.set(
          [x >> 8, x & 255, y >> 8, y & 255, z >> 8, z & 255, slot % 64, 1 + (slot >> 6)],
          ((hash + count) & 32767) * 8,
        )
        probes = Math.max(probes, count + 1)
      }
      engine.updateTextureData(internal, header, 0, 0, 2048, 32)
      mat.setFloat('lumenProbes', probes)
    }
    for (const id of grow ? pages.keys() : keys) {
      const slot = slots.get(id)
      if (slot === undefined) continue
      const src = pages.get(id)!
      for (let y = 0; y < 8; y++)
        for (let z = 0; z < 8; z++) {
          const i = (y * 8 + z) * 32
          tile.set(src.subarray(i, i + 32), ((y >> 2) * 8 + z) * 128 + (y & 3) * 32)
        }
      engine.updateTextureData(internal, tile, (slot % 64) * 32, 32 + (slot >> 6) * 16, 32, 16)
    }
  }
  function illuminate(mat: ShaderMaterial, grid: Subsurface) {
    if (revision === grid.geometryRevision) return lit
    revision = grid.geometryRevision
    lit = false
    if (grid.active && sources?.size) {
      diffuse ??= spillField()
      const field = diffuse(grid, sources)
      if (field) {
        engine.updateTextureData(texture.getInternalTexture()!, field, 0, 32 + 16 * rows, 2048, 128)
        lit = true
      }
    }
    mat.setFloat('lumenSpill', +lit)
    return lit
  }
  return { texture, update, illuminate }
}
