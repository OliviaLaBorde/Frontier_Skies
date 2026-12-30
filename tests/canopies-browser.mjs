import assert from 'node:assert/strict'

// A single specimen of each species at a known elevation. Keep the actual
// streaming, wind, materials, sky lighting and camera paths in the loop.
export async function canopies({ page, key, pose, shot, wait }) {
  await pose(0, 612, -85, 0, 0)
  await wait(750)
  await key('p')
  await page.evaluate(() => {
    const { scene, env } = window.sim
    for (const m of scene.meshes) m.isVisible = m.material === env.trees || m.name === 'far forest'
  })
  for (const hour of [15.75, 22]) {
    for (const [name, d] of [
      ['near', 85],
      ['mid', 111],
      ['far', 154],
    ]) {
      await pose(0, 612, -d, 0, 0, hour)
      await wait(440)
      await shot('row-' + hour + '-' + name)
    }
  }
  const samples = await page.evaluate(async () => {
    const { player, scene, engine } = window.sim
    const source = engine.getRenderingCanvas()
    const c = document.createElement('canvas')
    c.width = 200
    c.height = 264
    const ctx = c.getContext('2d', { willReadFrequently: true })
    const readings = []
    const active = (name) => Number(scene.getMeshByName(name).isEnabled())
    for (const d of [85, ...Array.from({ length: 77 }, (_, i) => 85 + i)]) {
      player.z = -d
      await new Promise(requestAnimationFrame)
      ctx.drawImage(source, (200 - source.width) / 2, (264 - source.height) / 2)
      const pixels = ctx.getImageData(0, 0, 200, 264).data
      let amber = 0
      for (let k = 0; k < pixels.length; k += 4) amber += Math.max(0, pixels[k] - pixels[k + 2] - 15)
      readings.push({ d, amber, lod: active('Lantern Tree') + active('canopy Lantern Tree') * 2 })
    }
    return readings.slice(1)
  })
  console.log(
    samples.filter(
      (s, i) => !i || i % 10 === 0 || samples[i - 1]?.lod !== s.lod || samples[i + 1]?.lod !== s.lod,
    ),
  )
  assert.deepEqual([...new Set(samples.map((s) => s.lod))], [1, 2, 0])
  assert.ok(
    samples.every((s) => s.amber > 0),
    'Lantern light lost during handoff',
  )
  for (const [i, s] of samples.entries()) {
    if (!i || s.lod === samples[i - 1].lod) continue
    const ratio = s.amber / samples[i - 1].amber
    assert.ok(ratio > 0.65 && ratio < 1.45, 'Abrupt brightness change at ' + s.d + ' m')
  }
}
