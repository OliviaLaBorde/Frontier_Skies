import assert from 'node:assert/strict'
import { mkdirSync, writeFileSync } from 'node:fs'
import { cpus } from 'node:os'
import { execFileSync } from 'node:child_process'
import { chromium } from 'playwright'
import { createServer } from 'vite'
import { pacing } from '../src/render/profile.ts'
import { outpost, lamps, litCave } from './dense-fixture.mjs'
import { rift, vault, isolate } from './profile-routes.mjs'
import { graphics, views, lightLevels } from './graphics-browser.mjs'
import { canopies } from './canopies-browser.mjs'
import { sites, paintCost } from './sites-browser.mjs'
import { reflections, study, shorelineEdit } from './stream-browser.mjs'
import { timing, flightPass } from './timing-browser.mjs'

const args = process.argv.slice(2)
const gl = args.includes('gl')
const mode = args.includes('ultra') ? 'ultra' : args.includes('adaptive') ? 'adaptive' : 'native'
const fast = args.includes('fast')
const height = fast ? 720 : args.includes('1800') ? 1800 : args.includes('1440') ? 1440 : 1080
const viewport = { width: (height * 16) / 9, height }
const selected = [
  'timing',
  'flightPass',
  'dense',
  'rift',
  'vault',
  'isolate',
  'graphics',
  'views',
  'lightLevels',
  'stream',
  'canopies',
  'sites',
  'paintCost',
].filter((name) => args.includes(name))
if (!selected.length) selected.push('dense', 'rift', 'vault')
if (selected.includes('canopies'))
  assert.equal(selected.length, 1, 'Use a separate server for the isolated tree row')
const samples = args.includes('quick') ? 45 : 150
const dir =
  (selected.includes('timing') || selected.includes('flightPass')
    ? 'tests/output/5e-' + (args.includes('before') ? 'before-' : 'after-')
    : selected.includes('sites') || selected.includes('paintCost')
      ? 'tests/output/5d-' + (args.includes('before') ? 'before-' : 'after-')
      : selected.includes('stream') || selected.includes('canopies')
        ? 'tests/output/5c-' + (args.includes('before') ? 'before-' : 'after-')
        : selected.some((s) => ['views', 'graphics', 'lightLevels'].includes(s))
          ? 'tests/output/5b-'
          : 'tests/output/5a-') +
  [gl ? 'gl' : 'gpu', mode, height, ...selected, samples].join('-') +
  (args.includes('host') ? '-host' : '')
mkdirSync(dir, { recursive: true })
const report = {
  time: new Date().toISOString(),
  cpu: cpus()[0].model,
  viewport,
  mode,
  options: args,
  samples,
  worlds: [],
  runs: [],
}
function gpuLoad() {
  try {
    return execFileSync(
      'nvidia-smi',
      ['--query-gpu=name,utilization.gpu,memory.used', '--format=csv,noheader'],
      { encoding: 'utf8', windowsHide: true, timeout: 4000 },
    ).trim()
  } catch {
    return null
  }
}
report.before = gpuLoad()
console.log('Before Chrome:', report.before)
// Only the isolated Vite test server exposes game state. No hooks in the shipped build.
const vite = await createServer({
  cacheDir: 'tests/output/vite-profile',
  server: { host: '127.0.0.1', port: 4385, strictPort: false, hmr: false, watch: null },
  plugins: [
    {
      name: 'profile-routes',
      enforce: 'pre',
      transform(source, id) {
        if (selected.includes('flightPass') && id.endsWith('/src/flight/body.ts'))
          return source.replace(
            'terrain(s.x, s.z)',
            'const start=performance.now();terrain(s.x, s.z); const cost=performance.now()-start; if(cost>.25)window.colliders?.push(cost)',
          )
        if (selected.includes('canopies') && id.endsWith('/src/world/vegetation.ts'))
          return source
            .replace(
              'const choose = groveSpecies(region.seed, region.habitats)',
              'const choose = x=>3+Math.round(x/24)',
            )
            .replace(
              'const { heights, trees, cover, seed } = region',
              'const { heights, cover, seed } = region; const trees=new Float32Array(Array.from({length:6},(_,i)=>[24*(i-3),600,0,20,.35]).flat())',
            )
            .replace('const y = ground(heights, x, z)', 'const y = 600')
        if (id.endsWith('/src/main.ts'))
          return source.replace(
            'engine.runRenderLoop(frame)',
            'window.sim={profile,player,store,aircraft,patches,build,scene,engine,region,env,camera,climate,settings:controls.settings,ui,land,cavern,plants};' +
              (selected.includes('timing')
                ? 'engine.runRenderLoop(()=>{if(performance.now()>=(window.sim.deferUntil||0))frame()})'
                : 'engine.runRenderLoop(frame)'),
          )
        if (id.endsWith('/src/build/builder.ts'))
          return source
            .replace('const canvas =', 'window.project=project;const canvas =')
            .replace(
              'const view = constructionView(scene, env, site)',
              'const view = constructionView(scene, env, site);window.siteView=view',
            )
      },
    },
  ],
})
await vite.listen()
const browser = await chromium.launch({
  channel: 'chrome',
  headless: true,
  args: fast ? ['--disable-frame-rate-limit'] : [],
})
report.browser = browser.version()
console.log(dir, report.browser, report.cpu)
const save = () => writeFileSync(dir + '/report.json', JSON.stringify(report, null, 2))
const mean = (a) => (a.length ? a.reduce((s, x) => s + x, 0) / a.length : null)
const rounded = (x) => (x == null ? null : +x.toFixed(2))
async function run(route) {
  const page = await browser.newPage({ viewport })
  const errors = []
  page.on('pageerror', (e) => errors.push(e.message))
  page.on('console', (m) => {
    if (m.type() === 'error' || /GPUValidationError|GL_INVALID|compilation failed/.test(m.text())) {
      if (errors.length < 3) console.log(m.text().slice(0, 300))
      errors.push(m.text().slice(0, 300))
    }
  })
  const key = (k) => page.keyboard.press(k)
  const wait = (n) => page.waitForTimeout(n)
  const pose = (x, y, z, yaw, pitch, hour = 15.75, weather = 'Clear') =>
    page.evaluate(
      (p) => {
        const { player, climate } = window.sim
        player.stop()
        Object.assign(player, p.position)
        climate.hour = p.hour
        climate.set(p.weather, true)
      },
      { position: { x, y, z, yaw, pitch }, hour, weather },
    )
  const shot = async (name) => {
    if (args.includes('photos')) await page.screenshot({ path: dir + '/' + name + '.jpg', quality: 94 })
  }
  async function bench(name, motion = 'pan', capture = true) {
    // Teleports can consume many frames of the terrain update budget. A
    // wall-clock wait alone can leave a slow adapter streaming at sample 1.
    if (capture) {
      await page.evaluate(() => window.sim.profile.clear())
      await page.waitForFunction(
        () => {
          const recent = window.sim.profile.history().slice(-12)
          return recent.length === 12 && recent.every((f) => !f.tiles && !f.meshing)
        },
        null,
        { timeout: 60000 },
      )
    }
    await wait(mode === 'adaptive' ? 4700 : 650)
    const data = await page.evaluate(
      async ({ samples, motion, capture }) => {
        const { profile, player: p, scene, engine, climate, build, camera, cavern, ui } = window.sim
        const raf = () => new Promise(requestAnimationFrame)
        assertState()
        function assertState() {
          if (document.hidden || ui.paused || profile.active !== capture)
            throw Error('Invalid measurement state')
        }
        const pos = () => [...camera.position.asArray(), ...camera.rotation.asArray()]
        const start = pos(),
          seconds = climate.seconds
        let t = await raf()
        const intervals = []
        profile.clear()
        for (let i = 0; i < samples; i++) {
          if (motion === 'pan' || motion === 'refresh') p.yaw += 0.002
          if (motion === 'refresh') window.sim.env.refreshShadows()
          if (motion === 'reverse' || motion === 'low') {
            const t = (i + 1) / samples
            const leg = t <= 0.5 ? t * 2 : (1 - t) * 2
            p.x = motion === 'reverse' ? -675 + 1350 * leg : -440 - 280 * leg
            p.yaw = ((motion === 'reverse' ? 1 : -1) * (t <= 0.5 ? 1 : -1) * Math.PI) / 2
            if (motion === 'low') window.sim.env.refreshShadows()
          }
          if (motion === 'cross') {
            p.x += 1350 / samples
            p.yaw = Math.PI / 2 + 1.45 * Math.sin((i * 4 * Math.PI) / samples)
          }
          if (motion === 'approach') p.z += 180 / samples
          if (motion === 'drift') p.z += 48 / samples
          if (motion === 'under') {
            p.z += 760 / samples
            p.y -= 520 / samples
          }
          if (motion === 'walk' && i === 0)
            document.dispatchEvent(new KeyboardEvent('keydown', { code: 'KeyW' }))
          if (motion === 'paint' && (i === 8 || i === Math.floor(samples / 2))) {
            const undo = i !== 8
            const code = undo ? 'KeyZ' : 'Enter'
            for (const event of ['keydown', 'keyup'])
              document.dispatchEvent(
                new KeyboardEvent(event, {
                  code,
                  key: undo ? 'z' : 'Enter',
                  ctrlKey: undo,
                  bubbles: true,
                  cancelable: true,
                }),
              )
          }
          const next = await raf()
          if (motion === 'reverse' || motion === 'cross' || motion === 'low') {
            for (const t of window.sim.land.tiles) {
              const m = t.mesh
              if (
                m.isEnabled() &&
                (m.subMeshes.length !== 1 ||
                  m.subMeshes[0].indexCount !== m.getTotalIndices() ||
                  !m.getTotalIndices())
              )
                throw Error('Incomplete tile ' + m.name + ' at frame ' + i)
            }
          }
          intervals.push(next - t)
          t = next
        }
        if (motion === 'walk') document.dispatchEvent(new KeyboardEvent('keyup', { code: 'KeyW' }))
        assertState()
        return {
          frames: profile.history(),
          intervals,
          start,
          end: pos(),
          seconds: climate.seconds - seconds,
          weather: climate.weather,
          hour: climate.hour,
          lights: build.lights,
          graphics: document.querySelector('#quality').value,
          options: Object.fromEntries(
            [...document.querySelectorAll('#graphics [id^="gfx-"]')]
              .filter((e) => e instanceof HTMLInputElement || e instanceof HTMLSelectElement)
              .map((e) => [e.id.slice(4), +e.value]),
          ),
          detail: landCounts(),
          streaming: window.sim.land.streaming,
          vegetation: window.sim.plants.streaming,
          build: build.count,
          shelter: cavern.listener.shelter,
          buffer: [engine.getRenderWidth(), engine.getRenderHeight()],
          heap: performance.memory?.usedJSHeapSize,
          meshes: scene.meshes.length,
          site: window.siteView?.rig.stats,
        }
        function landCounts() {
          const { land, env } = window.sim
          const count = (material, prefix = '') =>
            scene.meshes
              .filter(
                (m) =>
                  m.material === material &&
                  m.isEnabled() &&
                  (prefix
                    ? m.name.startsWith(prefix)
                    : !m.name.startsWith('shadow ') && !m.name.startsWith('canopy ')),
              )
              .reduce((n, m) => n + m.thinInstanceCount, 0)
          return {
            tiles: land.tiles.filter((t) => t.level === 0).length,
            trees: count(env.trees),
            middle: count(env.trees, 'canopy '),
            casters: count(env.trees, 'shadow '),
            herbs: count(env.herbs),
          }
        }
      },
      { samples, motion, capture },
    )
    const rows = data.frames
    assert.equal(rows.length, capture ? samples : 0)
    const summary = Object.fromEntries(
      Object.entries(pacing(data.intervals)).map(([k, v]) => [k, rounded(v)]),
    )
    for (const k of [
      'cpu',
      'sim',
      'tools',
      'terrain',
      'plants',
      'build',
      'air',
      'render',
      'hudAudio',
      'gpu',
      'draws',
      'meshes',
      'triangles',
    ])
      summary[k] = rounded(mean(rows.map((r) => r[k]).filter((v) => v != null)))
    summary.gpuSamples = rows.filter((r) => r.gpu != null).length
    const streamTimes = rows.map((r) => r.terrain + r.plants).sort((a, b) => a - b)
    summary.streamP95 = rounded(streamTimes[Math.ceil(0.95 * rows.length) - 1])
    summary.streamMax = rounded(streamTimes.at(-1))
    summary.cpuMax = rounded(Math.max(...rows.map((r) => r.cpu)))
    summary.tiles = rows.reduce((s, f) => s + f.tiles, 0)
    summary.foliage = rows.filter((r) => r.vegetation).length
    summary.buffers = [...new Set(rows.map((r) => r.width + 'x' + r.height))]
    console.log(
      name,
      data.buffer.join('x'),
      summary.fps,
      'fps',
      summary.low,
      'low',
      summary.p95,
      'p95',
      summary.cpu,
      'cpu',
      summary.gpu,
      'gpu',
      summary.gpuSamples,
      'samples',
    )
    writeFileSync(dir + '/' + name + '.json', JSON.stringify({ intervals: data.intervals, frames: rows }))
    delete data.intervals
    delete data.frames
    report.runs.push({ name, motion, ...data, summary })
    save()
    assert.deepEqual(errors, [])
    return data
  }
  try {
    const world =
      route === 'dense' || route === 'lightLevels' || route === 'sites' || route === 'timing'
        ? 'kestrel'
        : route === 'vault' || route === 'paintCost'
          ? 'aether-v2&type=archipelago'
          : 'aether'
    const url = '?seed=71403&hour=15.75&day=0&weather=Clear&world=' + world + (gl ? '&renderer=webgl' : '')
    await page.addInitScript(
      (mode) => localStorage.setItem('frontier.resolution', mode === 'adaptive' ? 'auto' : 'native'),
      mode,
    )
    await page.goto(vite.resolvedUrls.local[0] + url, { waitUntil: 'domcontentloaded', timeout: 90000 })
    await page.waitForSelector('body.ready', { state: 'attached', timeout: 90000 })
    const info = await page.evaluate(() => {
      const { engine, profile } = window.sim
      const { vendor, renderer, version } = engine.getInfo()
      profile.enable(true)
      return {
        ready: performance.now(),
        vendor,
        renderer,
        version,
        gpu: engine.isWebGPU,
        timer: !!engine.getCaps().timerQuery,
      }
    })
    console.log(route, info)
    report.worlds.push({ route, url, ...info })
    assert.equal(info.gpu, !gl)
    await page.click('#play')
    await page.waitForSelector('body.locked', { state: 'attached' })
    await key('f')
    if (mode === 'ultra') await page.evaluate(() => window.sim.settings('ultra'))
    const api = { page, pose, key, wait, bench, shot, audit: args.includes('audit') }
    if (route === 'flightPass') {
      report.flights = await flightPass(api, args)
      save()
    } else if (route === 'timing') {
      report.timing = await timing(api, args)
      save()
    } else if (route === 'dense') {
      await pose(180, 6, 590, 0, 0.03)
      await page.evaluate(outpost)
      await page.evaluate(lamps)
      assert.equal((await bench('approach', 'approach')).build, 700)
      await pose(180, 4.73, 791, Math.PI, 0.1)
      await bench('interior')
      await shot('interior')
      await page.evaluate(litCave)
      await page.waitForFunction(() => !window.sim.patches.busy)
      const cave = () => pose(-646, 39.73, -821, 0, 0)
      await cave()
      const pan = await bench('cave')
      assert.equal(pan.build, 735)
      assert.match(pan.lights, /140 powered/)
      assert.ok(pan.shelter > 0.99)
      await shot('cave')
      const inputs = []
      for (const key of ['a', 'd', 'a', 'd', 'a', 'd']) {
        await page.evaluate(() => window.sim.profile.clear())
        await page.keyboard.down(key)
        const result = await page.waitForFunction(
          () => window.sim.profile.history().find((f) => f.input !== null),
          null,
          { timeout: 5000 },
        )
        await page.keyboard.up(key)
        inputs.push(rounded((await result.jsonValue()).input))
        await result.dispose()
      }
      report.keyToRender = inputs
      console.log('WASD to CPU render end', inputs)
      save()
      if (args.includes('control')) {
        await page.evaluate(() => window.sim.profile.enable(false))
        await cave()
        await bench('cave-off', 'pan', false)
        await page.evaluate(() => window.sim.profile.enable(true))
        await cave()
        await bench('cave-repeat')
      }
    } else if (route === 'stream') {
      for (const [name, motion, ...camera] of [
        ['grove', 'pan', -244, 82, -632, 0.24, 0.19],
        ['shadows', 'refresh', -244, 82, -632, 0.24, 0.19],
        ['crossing', 'cross', -675, 690, -240, Math.PI / 2, 0.61],
        ['return', 'reverse', -675, 690, -240, Math.PI / 2, 0.61],
        ['repeat', 'reverse', -675, 690, -240, Math.PI / 2, 0.61],
        ['low', 'low', -440, 55, -366, -Math.PI / 2, 0.27],
        ['lanterns', 'pan', -417, 12, -324, -1.94, -0.055, 22],
        ['turn', 'low', -440, 55, -366, -Math.PI / 2, 0.27, 22],
      ]) {
        await pose(...camera)
        await bench(name, motion)
        await shot(name)
      }
      if (!args.includes('before')) {
        report.reflections = await reflections(api)
        if (args.includes('study')) report.terrainStudy = await study(page)
        if (args.includes('edits')) report.shore = await shorelineEdit(page)
        console.log('Water and terrain', report.reflections, report.terrainStudy, report.shore)
      }
    } else
      await { rift, vault, isolate, graphics, views, lightLevels, canopies, sites, paintCost }[route](api)
    assert.deepEqual(errors, [])
  } finally {
    await page.close()
  }
}
try {
  for (const route of selected) await run(route)
  console.log('Passed')
} finally {
  await browser.close()
  await vite.close()
  await new Promise((resolve) => setTimeout(resolve, 1400))
  report.after = gpuLoad()
  console.log('After Chrome:', report.after)
  save()
}
