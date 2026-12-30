import assert from 'node:assert/strict'

export async function reflections({ page, pose, wait, shot }) {
  await pose(-244, 82, -632, 0.23, 0.19)
  await wait(900)
  const frames = await page.evaluate(async () => {
    const { scene, player, land, plants } = window.sim
    const water = scene.getMeshByName('alpine water')
    const mirror = scene.customRenderTargets.find((m) => m.name === 'specular lake')
    let renders = 0
    const observer = mirror?.onBeforeRenderObservable.add(() => renders++)
    const samples = []
    for (const direction of [0.24, 0.25, 0.26, Math.PI, Math.PI + 0.01, Math.PI + 0.02, 0.24, 0.25, 0.26]) {
      player.yaw = direction
      const previous = renders
      await new Promise(requestAnimationFrame)
      samples.push([water.isEnabled(), renders - previous])
    }
    mirror?.onBeforeRenderObservable.remove(observer)
    return { samples, planar: !!mirror, terrain: land.streaming, plants: plants.streaming }
  })
  await shot('turned-back')
  assert.ok(frames.terrain.cached <= 128 && frames.terrain.bytes <= 8388608 && frames.terrain.hits > 0)
  assert.ok(frames.plants.fringe <= 72)
  for (const [i, [visible, renders]] of frames.samples.entries()) {
    assert.equal(visible, i < 3 || i >= 6)
    assert.equal(renders, Number(visible && frames.planar))
  }
  return frames
}

// Exercise the real brush, edited cover worker and geometry invalidation
// after a crossing has warmed the cache. The fixture never saves the edit.
export async function shorelineEdit(page) {
  return page.evaluate(async () => {
    const { scene, land, region, store, env } = window.sim
    const { ground } = await import('/src/world/field.ts')
    const { refreshRelief } = await import('/src/world/relief.ts')
    const water = scene.getMeshByName('alpine water')
    const original = water.getTotalIndices()
    const wet = new Set()
    const v = water.getVerticesData('position')
    for (let i = 0; i < v.length; i += 12) wet.add(v[i] + 32 + ',' + (v[i + 2] + 32))
    let site
    for (let z = -800; z < 800; z += 64)
      for (let x = -800; x < 800; x += 64) {
        if (wet.has(x + ',' + z) || Math.hypot(x, z) > 820) continue
        const y = ground(region.heights, x, z)
        if (y > 1 && (!site || y < site.y)) site = { x, y, z }
      }
    if (!site || site.y > 110) throw Error('No test bank')
    const { x, y, z } = site
    const tile = land.tiles.find(
      (t) => t.x === Math.floor(x / 256) * 256 && t.z === Math.floor(z / 256) * 256,
    )
    async function check(bounds, expected, delta) {
      land.invalidate(bounds)
      refreshRelief(region, bounds)
      env.surfaceChanged()
      for (let i = 0; i < 240; i++) {
        await new Promise(requestAnimationFrame)
        if (water.getTotalIndices() !== original + delta) continue
        const data = tile.mesh.getVerticesData('position')
        for (let j = 0; j < data.length; j += 3)
          if (data[j] === x && data[j + 2] === z && Math.abs(data[j + 1] - expected) < 0.001) return
        throw Error('Stale terrain after waterline edit')
      }
      throw Error('Water mesh failed to follow brush')
    }
    store.earth.dab({ tool: 'Flatten', radius: 9, strength: 1, hardness: 0.7, level: -2 }, site)
    await check(store.earth.finish(), -2, 6)
    await check(store.earth.reverse(false), y, 0)
    return { site, original, restored: water.getTotalIndices() }
  })
}

// Compare the same intact upper surface with a hypothetical 64 m LOD.
// Centroids sample interior interpolation error without changing gameplay.
export async function study(page) {
  return page.evaluate(async () => {
    const { region } = window.sim
    const { ground } = await import('/src/world/field.ts')
    const { gridTile } = await import('/src/world/streaming.ts')
    const result = []
    for (const level of [3, 4]) {
      const errors = []
      let tiles = 0
      for (let z = -2048; z < 2048; z += 256)
        for (let x = -2048; x < 2048; x += 256) {
          if (!gridTile(region.heights, x, z, 3)) continue
          const { positions: p, indices: t } = gridTile(region.heights, x, z, level)
          tiles++
          for (let i = 0; i < t.length / 2; i += 3) {
            const centroid = (k) => (p[3 * t[i] + k] + p[3 * t[i + 1] + k] + p[3 * t[i + 2] + k]) / 3
            errors.push(Math.abs(ground(region.heights, centroid(0), centroid(2)) - centroid(1)))
          }
        }
      errors.sort((a, b) => a - b)
      result.push({
        level,
        tiles,
        triangles: errors.length,
        p95: errors[Math.floor(errors.length * 0.95)],
        max: errors.at(-1),
      })
    }
    return result
  })
}
