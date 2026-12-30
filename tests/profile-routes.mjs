import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { gunzipSync } from 'node:zlib'

export async function rift({ page, key, pose, wait, bench, shot }) {
  await pose(-675, 690, -240, Math.PI / 2, 0.61)
  await bench('crossing', 'cross')
  await pose(-417, 6, -324, -1.76, -0.02, 16, 'Rain')
  await bench('storm')
  await shot('storm')
  await pose(-236, 180, -2020, 0, 0.45)
  await bench('rim', 'under')
  await pose(-236, -244, -1350, 0, -Math.PI / 2)
  await wait(650)
  await key('b')
  await key('Tab')
  await page.locator('#piece-search').fill('Peregrine hangar')
  await page.locator('[data-piece="hangar"]').click()
  await page.waitForSelector('body.locked', { state: 'attached' })
  await wait(500)
  await key('Enter')
  await wait(500)
  const deck = await page.evaluate(() => window.project.parts.find((p) => p.kind === 'bayDeck'))
  assert.ok(deck?.suspended, 'Suspended hangar placement')
  await key('b')
  await pose(deck.x + 23, deck.y - 5, deck.z - 32, -0.64, -0.26)
  await bench('hangar')
  await shot('hangar')
  await pose(-479, 6.9, -351, -0.82, -0.26, 22)
  await key('f')
  assert.equal(await page.evaluate(() => window.sim.player.airborne), false)
  await bench('marsh', 'walk')
  await shot('marsh')
  await key('r')
  await key('e')
  await page.evaluate(() => {
    const a = window.sim.aircraft
    if (!a.occupied) throw Error('Boarding failed')
    Object.assign(a, {
      x: -490,
      y: 33,
      holdY: 33,
      z: -366,
      yaw: 0,
      aimYaw: 0,
      grounded: false,
      cockpit: true,
    })
    a.terrain()
  })
  await bench('cockpit', 'hover')
  await shot('cockpit')
}

export async function vault({ page, key, pose, wait, bench, shot }) {
  const file = new URL('./fixtures/seven-lights.frontier.json.gz', import.meta.url)
  const cave = await page.evaluate(
    async (source) => {
      const { store, region } = window.sim
      const { importFile } = await import('/src/worlds/archive.ts')
      const review = await importFile(new Blob([source]))
      store.landscape.load(review.changes.paint)
      return region.formation.portals[1]
    },
    gunzipSync(readFileSync(file)).toString('utf8'),
  )
  await pose(cave.x, cave.y + 2, cave.z - 44, 0, 0, 18.5)
  await bench('vault-entry', 'drift')
  await shot('vault-entry')
  await pose(cave.x, cave.y + 2, cave.z - 16, 0, -0.08, 22)
  await bench('seven')
  await shot('seven')
  await pose(cave.x, cave.y + 2, cave.z + 4, 0, 1.56, 22)
  await key('9')
  await key('Tab')
  await page.getByRole('button', { name: 'Star bloom', exact: true }).click()
  await page.locator('#tf-menu label').filter({ hasText: 'Strength' }).locator('input:visible').fill('2')
  await page.click('#tf-resume')
  await page.waitForSelector('body.locked', { state: 'attached' })
  await wait(350)
  await bench('paint-undo', 'paint')
  assert.equal(await page.evaluate(() => window.sim.store.landscape.redo.length), 1)
}

// Remove one pass or mesh group temporarily in this page only. Render targets
// retain their last content so only the cost of refreshing them is removed.
export async function isolate({ page, pose, bench }) {
  const reset = () => pose(-244, 82, -632, 0.24, 0.19, 15.75)
  await reset()
  await bench('grove')
  // The regular pan uses a cached shadow map. Aircraft refresh it every frame.
  await reset()
  await bench('refresh-shadows', 'refresh')
  for (const group of ['specular lake', 'terrain', 'trees', 'grass']) {
    const count = await page.evaluate((group) => {
      const { scene, env, land } = window.sim
      const i = scene.customRenderTargets.findIndex((t) => t.name === group)
      if (i !== -1) {
        const [target] = scene.customRenderTargets.splice(i, 1)
        window.restore = () => scene.customRenderTargets.splice(i, 0, target)
        return 1
      }
      const meshes = (
        group === 'terrain'
          ? land.tiles.map((t) => t.mesh)
          : scene.meshes.filter((m) =>
              group === 'trees'
                ? [env.trees, env.stands].includes(m.material)
                : [env.herbs, env.glassLeaves].filter(Boolean).includes(m.material),
            )
      ).filter((m) => m.isVisible)
      // Streaming can enable a new species batch during the measured pan.
      // Suppress its visibility independently of its active instance count.
      for (const m of meshes) m.isVisible = false
      window.restore = () => meshes.forEach((m) => (m.isVisible = true))
      return meshes.length
    }, group)
    assert.ok(count, group)
    await reset()
    await bench('skip-' + group.replace(' ', '-'))
    await page.evaluate(() => window.restore())
  }
  await reset()
  await bench('grove-repeat')
  await page.evaluate(() => window.sim.settings('ultra'))
  await reset()
  await bench('ultra')
  await page.evaluate(() => {
    window.sim.engine.setHardwareScalingLevel(1)
    window.sim.engine.resize()
  })
  await reset()
  await bench('ultra-native')
}
