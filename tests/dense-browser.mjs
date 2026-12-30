import assert from 'node:assert/strict'
import { createServer } from 'vite'
import { chromium } from 'playwright'
import { mkdirSync } from 'node:fs'
mkdirSync('tests/output', { recursive: true })
const vite = await createServer({
  cacheDir: 'tests/output/vite-dense',
  server: { host: '127.0.0.1', port: 4365, hmr: false, watch: null },
  plugins: [
    {
      name: 'crowded-check',
      enforce: 'pre',
      transform(source, id) {
        if (id.endsWith('/src/main.ts'))
          return source.replace(
            'engine.runRenderLoop(frame)',
            'window.sim={player,store,patches,aircraft,camera,scene,engine,climate,build,book,region};engine.runRenderLoop(frame)',
          )
        if (id.endsWith('/src/build/builder.ts'))
          return source.replace('const canvas =', 'window.project=project;const canvas =')
      },
    },
  ],
})
await vite.listen()
const browser = await chromium.launch({ channel: 'chrome', headless: true })
console.log('Chrome', browser.version())
async function run(gl) {
  const page = await browser.newPage({ viewport: { width: 2560, height: 1440 } })
  const prefix = 'tests/output/crowded-' + (gl ? 'gl' : 'gpu') + '-'
  const errors = []
  page.on('pageerror', (e) => {
    console.log(e.message.slice(0, 240))
    errors.push(e.message)
  })
  page.on('console', (m) => {
    const msg = m.text()
    if (m.type() === 'error' || /GPUValidationError|GL_INVALID|compilation failed/.test(msg)) {
      if (errors.length < 4) console.log(msg.slice(0, 240))
      errors.push(msg.slice(0, 190))
    }
    if (msg.startsWith('Frontier Skies')) console.log(msg)
  })
  const key = (k) => page.keyboard.press(k),
    wait = (t) => page.waitForTimeout(t)
  const photos = async (name) => {
    await wait(350)
    await page.screenshot({ path: prefix + name + '.jpg', quality: 97 })
  }
  const lock = () => page.waitForSelector('body.locked', { state: 'attached', timeout: 5000 })
  const pose = async (x, y, z, yaw, pitch) => {
    await page.evaluate(
      (a) => {
        const { player } = window.sim
        player.stop()
        Object.assign(player, a)
      },
      { x, y, z, yaw, pitch },
    )
    await frame()
    await wait(300)
  }

  const url = vite.resolvedUrls.local[0] + '?world=kestrel&seed=71403&day=0&weather=Clear' + (gl ? '&renderer=webgl' : '')
  async function enter(location = url) {
    if (process.argv.includes('native'))
      await page.addInitScript(() => localStorage.setItem('frontier.resolution', 'native'))
    await page.goto(location)
    await page.waitForSelector('body.ready', { state: 'attached', timeout: 60000 })
    await page.click('#play')
    await lock()
    assert.equal(await page.evaluate(() => window.sim.engine.isWebGPU), !gl)
  }

  const frame = () =>
    page.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))))

  page.setDefaultTimeout(7000)
  try {
    await enter()
    console.log('seed trees', await page.evaluate(() => window.sim.region.trees.length / 5))

    await key('f')
    await pose(180, 6, 769, 0, 0.13)
    async function bench(label, moving = false) {
      await wait(1700)
      const results = await page.evaluate(async (moving) => {
        const frame = () => new Promise(requestAnimationFrame)
        let t = await frame(),
          d = []
        for (let i = 0; i < 150; i++) {
          if (moving) window.sim.player.yaw += 0.002
          const next = await frame()
          d.push(next - t)
          t = next
        }
        const diag = document.querySelector('#diagnostics').textContent
        return [
          150000 / d.reduce((x, y) => x + y),
          d.sort((a, b) => a - b)[142],
          diag.split('\n').filter((s) => /WebGPU|WebGL|Cave|Draws|Lights|Structures/.test(s)),
        ]
      }, moving)
      console.log(label, results)
      if (label === 'pan') assert.match(results[2].join(' '), /700.*105 powered/)
      if (label.startsWith('cave')) assert.match(results[2].join(' '), /Cave.*100% shelter.*735.*140 powered/)
      if (process.argv.includes('native')) assert.match(results[2][0], /2560 × 1440/)
      await photos(label)
    }
    await bench('empty')
    await page.evaluate(async () => {
      const { furnished } = await import('/src/build/furniture/rooms.ts')
      const list = []
      for (let k = -2; k <= 2; k++)
        for (let j = 0; j < 2; j++)
          list.push(
            ...furnished(
              j ? 'observatory' : 'retreat',
              { x: 180 + k * 20, y: 3 + j * 4, z: 791 + j * 20 },
              0,
              1,
              {},
            ),
          )
      window.project.edit([], list)
    })
    await bench('prefabs')
    await page.evaluate(async () => {
      const { part } = await import('/src/build/parts.ts')
      const list = []
      for (let k = -6; k <= 6; k++)
        for (let j = 0; j < 5; j++)
          list.push({ ...part('floorLamp', 180 + k * 3, 3, 774 + j * 3), active: true })
      window.project.edit([], list)
    })
    await bench('lamps')
    await pose(180, 4.73, 791, Math.PI, 0.1)
    await bench('inside')
    await bench('pan', true)
    await page.evaluate(async () => {
      const { store, patches } = window.sim
      const bounds = store.mine.stamp({ x: -646, y: 42, z: -815 }, 10, false, 38)
      store.mine.finish()
      patches.update(bounds.bounds)
      const { part } = await import('/src/build/parts.ts')
      const lamps = []
      for (let k = -3; k <= 3; k++)
        for (let j = -2; j <= 2; j++)
          lamps.push({ ...part('floorLamp', -646 + k * 2, 38, -815 + j * 2), active: true })
      window.project.edit([], lamps)
    })
    await page.waitForFunction(() => !window.sim.patches.busy)
    await pose(-646, 39.73, -821, 0, 0)
    await bench('cave')
    await bench('cave-pan', true)
    await bench('cave-settled', true)

    assert.deepEqual(errors, [])
    console.log('passed')
  } catch (e) {
    console.log(
      await page
        .locator('#operate')
        .textContent()
        .catch(() => ''),
      errors.slice(0, 2),
    )
    await photos('failure').catch(() => {})
    throw e
  } finally {
    await page.close()
  }
}
try {
  for (const gl of [false, true]) {
    if (process.argv.includes(gl ? 'gpu' : 'gl')) continue
    await run(gl)
  }
} finally {
  await browser.close()
  await vite.close()
}
