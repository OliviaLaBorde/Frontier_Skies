import assert from 'node:assert/strict'
import { createServer } from 'vite'
import { chromium } from 'playwright'
import { mkdirSync } from 'node:fs'
mkdirSync('tests/output', { recursive: true })
const vite = await createServer({
  cacheDir: 'tests/output/vite-air',
  server: { host: '127.0.0.1', port: 4403, hmr: false, watch: null },
  plugins: [
    {
      name: 'immersion-check',
      enforce: 'pre',
      transform(source, id) {
        if (id.endsWith('/src/main.ts'))
          return source.replace(
            'engine.runRenderLoop(frame)',
            'window.sim={player,store,patches,aircraft,plants,engine,climate,book,region,settings:controls.settings,camera,scene,build,cavern,air,drift,ui,worlds};engine.runRenderLoop(frame)',
          )
        if (id.endsWith('/src/audio/sound.ts'))
          return source.replace(
            'const nature = gain(roof)',
            `
          const nature=gain(roof)
          const meter=ctx.createAnalyser()
          meter.fftSize=4096
          master.connect(meter)
          window.mix={ctx,master,nature,meter,roof,filter,room}
        `,
          )
        if (id.endsWith('/src/audio/habitats.ts'))
          return source.replace(
            'src.start(0, offset)',
            'src.start(0, offset);(window.voices??=[]).push({src,stereo,gain,band})',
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
  const page = await browser.newPage({
    viewport: { width: 1600, height: 900 },
  })
  await page.addInitScript(() => {
    localStorage.setItem('frontier.resolution', 'native')
  })
  const prefix = 'tests/output/air-' + (gl ? 'gl' : 'gpu') + '-'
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

  const url =
    vite.resolvedUrls.local[0] +
    '?seed=71403&world=aether&day=0&weather=Clear' +
    (gl ? '&renderer=webgl' : '')
  async function enter(location = url) {
    await page.goto(location)
    await page.waitForSelector('body.ready', { state: 'attached', timeout: 60000 })
    await page.click('#play')
    await lock()
    assert.equal(await page.evaluate(() => window.sim.engine.isWebGPU), !gl)
  }

  const frame = () =>
    page.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))))

  page.setDefaultTimeout(7000)
  const hour = async (h) => {
    await page.evaluate((v) => (window.sim.climate.hour = v), h)
    await wait(850)
  }
  try {
    const show = async (name, ...args) => {
      await pose(...args)
      await photos(name)
    }
    const pacing = async (name, move = 0) => {
      const m = await page.evaluate(async (move) => {
        const { player: p, engine } = window.sim
        const frame = () => new Promise(requestAnimationFrame)
        await frame()
        let t = performance.now()
        const intervals = []
        for (let i = 0; i < 120; i++) {
          p.x += move
          await frame()
          const next = performance.now()
          intervals.push(next - t)
          t = next
        }
        return {
          fps: +(120000 / intervals.reduce((a, b) => a + b)).toFixed(1),
          p95: +intervals.sort((a, b) => a - b)[113].toFixed(2),
          worst: +intervals[119].toFixed(2),
          width: engine.getRenderWidth(),
          load: document
            .querySelector('#diagnostics')
            .textContent.split('\n')
            .find((s) => s.includes('Draws')),
        }
      }, move)
      console.log(name, m)
    }

    const read = async (label) => {
      const report = await page.evaluate(async () => {
        const { air, drift, cavern, engine } = window.sim
        const { meter, ctx, nature, roof, filter, room } = window.mix
        const samples = new Float32Array(meter.fftSize)
        let sum = 0,
          peak = 0
        for (let i = 0; i < 12; i++) {
          await new Promise(requestAnimationFrame)
          meter.getFloatTimeDomainData(samples)
          for (const n of samples) {
            sum += n * n
            peak = Math.max(peak, Math.abs(n))
          }
        }
        const round = (n) => +n.toFixed(4)
        return {
          out: round(Math.sqrt(sum / (12 * samples.length))),
          peak: round(peak),
          state: ctx.state,
          renderer: engine.isWebGPU ? 'gpu' : 'gl',
          nature: round(nature.gain.value),
          outside: round(room.outside.gain.value),
          cabin: air.cabin,
          roof: Math.round(roof.frequency.value),
          filter: Math.round(filter.frequency.value),
          ...drift.stats,
          coverage: round(drift.stats.coverage),
          air: [
            air.near,
            air.under,
            air.rim,
            air.lift,
            air.water.strength,
            air.canopy.strength,
            cavern.listener.shelter,
          ].map(round),
          shorePan: round(window.voices[4].stereo.pan.value),
          voices: window.voices.map(({ gain }) => round(gain.gain.value)),
        }
      })
      console.log(label, JSON.stringify(report))
      assert.equal(report.state, 'running')
      assert.ok(report.peak < 1)
      assert.equal(report.voices.length, 6)
      assert.ok(report.coverage <= 0.28)
      return report
    }

    await enter()
    await wait(1200)
    const start = await read('on foot')
    assert.ok(start.out > 0 && start.pollen > 0 && !start.cabin)
    await page.keyboard.down('w')
    await wait(680)
    await page.keyboard.up('w')
    await key('h')
    await page.locator('#ambience').scrollIntoViewIfNeeded()
    await photos('settings')
    await page.locator('#ambience').fill('0')
    await page.click('#resume')
    await lock()
    await wait(1300)
    const silent = await read('ambience off')
    assert.ok(silent.nature < 0.002 && silent.out < 0.0001)
    await key('h')
    await page.locator('#ambience').fill('72')
    await page.click('#resume')
    await lock()
    await key('f')
    await key('p')
    await hour(6.45)
    await show('marsh', -417, 6, -324, -1.76, -0.02)
    await pose(-417, 6, -324, 0, 0)
    const shore = await read('marsh')
    assert.ok(shore.voices[4] > 0.01 && shore.mist > 0)
    await pose(-417, 6, -324, Math.PI, 0)
    const reverse = await read('reverse')
    assert.ok(shore.shorePan * reverse.shorePan < 0)
    await show('dawn', -418, 1.9, -324, 1.43, -0.04)
    await show('ember', -656, 64, -816, -0.7, 0.056)
    const dry = await read('ember')
    assert.ok(dry.air[4] === 0 && dry.voices[4] < 0.01)
    await hour(12)
    await show('forest', -589, 186, 484, -1.55, -0.2)
    const wood = await read('forest')
    assert.ok(wood.air[5] > 0.3 && wood.voices[0] > 0.05)
    await pacing('violet grove')
    await show('glass', 768, 49, -160, 1.3, 0.04)
    const glass = await read('glass')
    assert.ok(glass.voices[2] > 0.05)
    await pose(-623, 218, -1441, 3.14, 0.2)
    await read('edge')
    await show('rim', -616, 110, -1452, 0, -0.35)
    const rim = await read('rim')
    assert.ok(rim.air[2] > 0.4 && rim.voices[3] > 0.08)
    await pose(-616, -230, -1660, 0, 0)
    await wait(1400)
    const voidAir = await read('void')
    assert.equal(voidAir.pollen + voidAir.mist, 0)
    await hour(22)
    await show('roots', -481, -276, -1277, 0.62, -0.48)
    const roots = await read('roots')
    assert.ok(roots.air[1] > 0.45 && roots.voices[3] > 0.05 && roots.air[4] === 0)
    await pacing('underside')
    await show('meadow', -239, 79, -632, 0.065, 0.13)
    await show('pools', -417, 6, -324, -1.76, -0.02)
    await show('lantern', -490, 9, -366, 0, -0.38)
    const tree = await read('lantern')
    assert.ok(tree.voices[1] > 0.02 && tree.pollen > 0)
    await pacing('lantern grove')
    await page.evaluate(() => window.sim.settings('economy'))
    await wait(500)
    const low = await read('economy')
    assert.ok(low.coverage <= 0.14)
    await page.evaluate(() => window.sim.settings('balanced'))
    await hour(8.3)
    await page.evaluate(() => window.sim.climate.set('Mist', true))
    await show('bank', -420, 2.9, -324, -1.67, -0.08)
    await show('mist', -432, 3.2, -298, -2.7, -0.01)
    await page.evaluate(() => window.sim.climate.set('Rain', true))
    await wait(1400)
    const rain = await read('rain')
    assert.ok(rain.out > 0.001 && rain.pollen < tree.pollen)
    await page.evaluate(async () => {
      const { lodge } = await import('/src/build/lodge.ts')
      window.project.edit([], lodge({ x: -417, y: 3, z: -324 }, 1, 0, {}))
    })
    await pose(-417, 4.65, -321, Math.PI / 2, 0.025)
    await wait(1650)
    await photos('cabin')
    const room = await read('cabin')
    assert.ok(room.cabin && room.roof < 1800 && room.nature < 0.3 && room.out < rain.out * 0.7)
    assert.equal(room.pollen + room.mist, 0)
    await page.evaluate(() => window.sim.climate.set('Clear', true))
    await key('p')
    await key('r')
    await wait(550)
    await key('e')
    await page.waitForFunction(() => window.sim.aircraft.occupied)
    if (await page.evaluate(() => window.sim.aircraft.cockpit)) await key('v')
    await page.keyboard.down('Space')
    await page.waitForFunction(() => window.sim.aircraft.agl > 2)
    await page.keyboard.up('Space')
    await wait(380)
    await photos('wash')
    const wash = await read('hover')
    assert.ok(wash.wash > 0 && wash.spray > 0)
    await key('v')
    await wait(1150)
    const cockpit = await read('cockpit')
    assert.ok(cockpit.filter < 900 && cockpit.nature < 0.42)
    await photos('pilot')
    await pacing('cockpit')
    await key('v')
    await page.evaluate(() => {
      const a = window.sim.aircraft
      a.setRelaxed(true)
      Object.assign(a, {
        x: -265,
        y: 5,
        holdY: 5,
        z: -213,
        grounded: false,
        yaw: 0,
        aimYaw: 0,
        aimPitch: 0.35,
        vx: 0,
        vy: 0,
        vz: 0,
      })
      a.terrain()
    })
    await page.evaluate(() => (window.sim.aircraft.lookY = 0.27))
    await wait(800)
    await photos('spray')
    const water = await read('spray')
    assert.ok(water.spray > 0)
    await enter(url.replace('aether', 'aether-v2&type=archipelago'))
    assert.equal(await page.locator('#ambience').inputValue(), '72')
    await key('f')
    const cave = await page.evaluate(() => window.sim.region.formation.portals[1])
    await pose(cave.x, cave.y + 2, cave.z, Math.PI, 0.02)
    await wait(1200)
    await photos('cave')
    const tunnel = await read('cave')
    assert.ok(tunnel.air[6] > 0.55 && tunnel.outside < 0.5)
    await pose(cave.x, cave.y + 2, cave.z - 52, 0, 0)
    await wait(1150)
    const sky = await read('outside')
    assert.ok(sky.air[6] < 0.35 && sky.outside > 0.6)

    await key('h')
    await page.click('#manage-worlds')
    await page.waitForSelector('#wm-image:visible')
    await wait(700)
    assert.ok(await page.evaluate(() => window.mix.master.gain.value < 0.0001))
    await page.click('#wm-close')
    await page.click('#resume')
    await lock()
    await wait(600)
    assert.ok(await page.evaluate(() => window.mix.master.gain.value > 0.6))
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
