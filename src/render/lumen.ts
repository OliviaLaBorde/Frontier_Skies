import { spillField } from './lumenSpill'
import type { Subsurface } from '../living/subsurface'
import type { Scene } from '@babylonjs/core/scene'
import type { ThinEngine } from '@babylonjs/core/Engines/thinEngine'
import type { ShaderMaterial } from '@babylonjs/core/Materials/shaderMaterial'
import { RawTexture } from '@babylonjs/core/Materials/Textures/rawTexture'
import { Texture } from '@babylonjs/core/Materials/Textures/texture'
import { lumenBytes, extendedBytes, styledBytes, type Bricks } from '../terraform/lumen'

// Aether terrain has one spare sampler. Store the sparse brick directory in
// the first 32 rows of the same RGBA8 texture as the 4 x 2 slice tiles.
export function lumenAtlas(scene: Scene) {
  const engine = scene.getEngine() as ThinEngine
  const slots = new Map<number, number>()
  const free: number[] = []
  const extended = new Set<number>()
  const styles = new Set<number>()
  const header = new Uint8Array(2048 * 32 * 4)
  const tile = new Uint8Array(32 * 16 * 4)
  let rows = 1,
    extraRows = 0,
    styleRows = 0,
    lit = false,
    revision = -1
  let diffuse: ReturnType<typeof spillField> | undefined
  let sources: Bricks | undefined
  function create() {
    const height = 32 + 16 * (rows + extraRows + styleRows) + 128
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
    // The second bank grows from the spill field upwards. Encode its
    // presence in the spare high bit of the tile column for each brick.
    let grow = slots.size > rows * 64
    for (const id of keys) {
      if (pages.get(id)?.length === styledBytes) {
        if (!styles.has(id)) rebuild = true
        styles.add(id)
        const row = slots.get(id)! >> 6
        while (row >= styleRows) {
          styleRows = Math.max(1, styleRows * 2)
          grow = true
        }
      } else if (styles.delete(id)) rebuild = true
      if (pages.get(id)?.length === lumenBytes || !pages.has(id)) {
        if (extended.delete(id)) rebuild = true
      } else {
        if (!extended.has(id)) rebuild = true
        extended.add(id)
        const row = slots.get(id)! >> 6
        if (row >= extraRows) {
          while (row >= extraRows) extraRows = Math.max(1, extraRows * 2)
          grow = true
        }
      }
    }
    if (grow) {
      while (slots.size > rows * 64) rows *= 2
      texture.dispose()
      texture = create()
      mat.setTexture('lumenTex', texture)
      mat.setFloat('styleShift', rows * 16)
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
          [
            x >> 8,
            x & 255,
            y >> 8,
            y & 255,
            z >> 8,
            z & 255,
            (slot % 64) + (extended.has(id) ? 64 : 0) + (styles.has(id) ? 128 : 0),
            1 + (slot >> 6),
          ],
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
      const x = (slot % 64) * 32
      engine.updateTextureData(internal, tile, x, 32 + (slot >> 6) * 16, 32, 16)
      if (extended.has(id)) {
        for (let i = 0; i < 512; i++) {
          const k = ((i >> 8) * 8 + ((i >> 3) & 7)) * 128 + ((i >> 6) & 3) * 32 + (i & 7) * 4
          tile[k] = src[lumenBytes + i * 3]
          tile[k + 1] = src[lumenBytes + i * 3 + 1]
          tile[k + 2] = src[lumenBytes + i * 3 + 2]
        }
        engine.updateTextureData(
          internal,
          tile,
          x,
          32 + (rows + styleRows + extraRows - 1 - (slot >> 6)) * 16,
          32,
          16,
        )
        if (styles.has(id)) {
          for (let i = 0; i < 512; i++) {
            const k = ((i >> 8) * 8 + ((i >> 3) & 7)) * 128 + ((i >> 6) & 3) * 32 + (i & 7) * 4
            // Mask empty samples, so a zero-density or unlit stroke
            // stays that way even along its feathered edges.
            const a = i * 4,
              b = lumenBytes + i * 3
            const painted =
              src[a] || src[a + 1] || src[a + 2] || src[a + 3] || src[b] || src[b + 1] || src[b + 2]
            for (let c = 0; c < 3; c++) tile[k + c] = painted ? src[extendedBytes + i * 3 + c] : 0
            tile[k + 3] = painted ? 255 : 0
          }
          engine.updateTextureData(internal, tile, x, 32 + (rows + (slot >> 6)) * 16, 32, 16)
        }
      }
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
        engine.updateTextureData(
          texture.getInternalTexture()!,
          field,
          0,
          32 + 16 * (rows + extraRows + styleRows),
          2048,
          128,
        )
        lit = true
      }
    }
    mat.setFloat('lumenSpill', +lit)
    return lit
  }
  return { texture, update, illuminate }
}
