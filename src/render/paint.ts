import { RawTexture } from '@babylonjs/core/Materials/Textures/rawTexture'
import { Texture } from '@babylonjs/core/Materials/Textures/texture'
import type { Scene } from '@babylonjs/core/scene'
import type { ShaderMaterial } from '@babylonjs/core/Materials/shaderMaterial'
import type { ThinEngine } from '@babylonjs/core/Engines/thinEngine'
import { Vector4 } from '@babylonjs/core/Maths/math.vector'
import type { Bounds } from '../terraform/field'
import type { Landscape } from '../terraform/landscape'

// One indirection per fragment. Each 16 m page has its own overlapping
// border so bilinear filtering cannot sample an unrelated atlas slot.
export function paintAtlas(scene: Scene) {
  const engine = scene.getEngine() as ThinEngine
  const table = new Uint8Array(256 * 256 * 4)
  const lookup = RawTexture.CreateRGBATexture(
    table,
    256,
    256,
    scene,
    false,
    false,
    Texture.NEAREST_SAMPLINGMODE,
  )
  const layout = new Vector4()
  let side = 8,
    samples = 32
  function texture() {
    while ((samples + 1) * side * 2 > engine.getCaps().maxTextureSize) samples >>= 1
    const size = side * (samples + 1)
    layout.set(1 / (size * 2), 1 / size, samples, samples + 1)
    const map = RawTexture.CreateRGBATexture(
      new Uint8Array(size * size * 8),
      size * 2,
      size,
      scene,
      false,
      false,
      Texture.BILINEAR_SAMPLINGMODE,
    )
    map.anisotropicFilteringLevel = 1
    map.wrapU = map.wrapV = Texture.CLAMP_ADDRESSMODE
    return map
  }
  let pages = texture()
  const slots = new Map<number, number>(),
    free: number[] = []
  function update(mat: ShaderMaterial, world: Landscape, bounds?: Bounds) {
    const dirty = new Set<number>()
    function mark(id: number) {
      dirty.add(id)
      if (id % 256) dirty.add(id - 1)
      if (id >= 256) {
        dirty.add(id - 256)
        if (id % 256) dirty.add(id - 257)
      }
    }
    if (bounds) {
      for (let j = Math.floor(bounds.z0 / 16) + 128; j <= Math.floor(bounds.z1 / 16) + 128; j++)
        for (let i = Math.floor(bounds.x0 / 16) + 128; i <= Math.floor(bounds.x1 / 16) + 128; i++)
          if (i >= 0 && i < 256 && j >= 0 && j < 256) mark(i + 256 * j)
    } else for (const id of world.pages.keys()) mark(id)
    let changed = false
    const has = (id: number) =>
      world.pages.has(id) ||
      (id % 256 < 255 && world.pages.has(id + 1)) ||
      world.pages.has(id + 256) ||
      (id % 256 < 255 && world.pages.has(id + 257))
    for (const id of dirty) {
      if (has(id)) continue
      dirty.delete(id)
      const slot = slots.get(id)
      if (slot === undefined) continue
      slots.delete(id)
      free.push(slot)
      table[id * 4 + 2] = 0
      changed = true
    }
    for (const id of dirty)
      if (!slots.has(id)) {
        slots.set(id, free.pop() ?? slots.size)
        changed = true
      }
    if (slots.size > side * side) {
      while (slots.size > side * side) side *= 2
      pages.dispose()
      pages = texture()
      for (const id of slots.keys()) dirty.add(id)
    }
    const row = samples + 1,
      step = 32 / samples
    for (const id of dirty) {
      const slot = slots.get(id)!,
        x = slot % side,
        z = Math.floor(slot / side)
      table.set([x, z, 255, 0], id * 4)
      const tile = new Uint8Array(row * row * 8)
      for (let j = 0; j < row; j++)
        for (let i = 0; i < row; i++) {
          const u = (id % 256) * 32 + i * step,
            v = (id >> 8) * 32 + j * step
          const k = (j * row * 2 + i) * 4
          for (let c = 0; c < 4; c++) tile[k + c] = world.sample(u, v, c)
          tile[k + row * 4] = world.sample(u, v, 4)
        }
      engine.updateTextureData(pages.getInternalTexture()!, tile, x * row * 2, z * row, row * 2, row)
    }
    if (changed) lookup.update(table)
    mat.setTexture('paintTex', pages).setVector4('paintLayout', layout).setFloat('paintActive', +!!slots.size)
  }
  return { pages, lookup, layout, update }
}
