import { moonveilModel } from './living/moonveilModel'
import { installDiscoveries } from './living/remains'
import { resolveWorld, type Recipe } from './world/recipe'
import { remember, resume } from './worlds/places'
import { photograph, session } from './worlds/session'
import { find, selectedSlot } from './worlds/catalog'
import { definition, direct, selection, type Card } from './worlds/definition'
import { manager } from './worlds/manager'
import { worldSettings } from './ui/worlds'
import { keels, waters } from './world/island'
import { Subsurface } from './living/subsurface'
import { caveMeshes } from './terraform/patches'
import './ui/style.css'
import { openEarth } from './terraform/store'
import { terraform } from './terraform/editor'
import { refreshRelief } from './world/relief'
import { openJournal } from './living/journal'
import { navigation } from './living/navigation'
import { installSites } from './living/landmarks'
import { Climate, skies, type Weather } from './living/climate'
import { caveAir } from './render/caveAir'
import { LocalAir, gustAt } from './living/air'
import { driftField } from './render/drift'
import { rainField } from './render/rain'
import { builder } from './build/builder'
import { sound } from './audio/sound'
import { Scene } from '@babylonjs/core/scene'
import { FreeCamera } from '@babylonjs/core/Cameras/freeCamera'
import { Vector3 } from '@babylonjs/core/Maths/math.vector'
import { SceneInstrumentation } from '@babylonjs/core/Instrumentation/sceneInstrumentation'
import { ResolutionBudget } from './render/response'
import { FrameProfile } from './render/profile'
import { graphics } from './render/engine'
import { environment } from './render/environment'
import { activeGraphics, readGraphics, treeRadius, type Graphics } from './render/graphics'
import { graphicsPanel } from './ui/graphics'
import { type Region } from './world/field'
import { clamp } from './world/noise'
import { terrain } from './world/terrain'
import { vegetation } from './world/vegetation'
import { SimulationClock } from './sim/clock'
import { Explorer, DT, EYE } from './sim/explorer'
import { hud, element } from './ui/hud'
import Havok from '@babylonjs/havok'
import wasmURL from '@babylonjs/havok/lib/esm/HavokPhysics.wasm?url'
import { flightBody } from './flight/body'
import { Aircraft, PEREGRINE } from './flight/aircraft'
import { flightView } from './flight/view'

function regionData(seed: number, floating: boolean, recipe?: Recipe): Promise<Region> {
  return new Promise((resolve, reject) => {
    const worker = new Worker(new URL('./world/worker.ts', import.meta.url), { type: 'module' })
    worker.onmessage = (e) => {
      worker.terminate()
      resolve(e.data)
    }
    worker.onerror = (e) => {
      worker.terminate()
      reject(new Error(e.message))
    }
    worker.postMessage({ seed, floating, recipe })
  })
}

function phase(step: number, label: string) {
  element('#progress').textContent = label
  element<HTMLProgressElement>('#journey').value = step
  performance.mark('frontier-' + step)
}

async function start() {
  phase(1, 'Opening local saves')
  let url = new URLSearchParams(location.search)
  let card: Card | undefined, warning: string | undefined
  if (url.has('slot')) {
    try {
      card = await selectedSlot(url.get('slot')!)
    } catch (e) {
      warning = e instanceof Error ? e.message : 'World unavailable on this device.'
      // Never interpret an unknown slot as the direct seed at the same URL.
      const home = new URL(location.pathname, location.origin)
      if (url.get('renderer') === 'webgl') home.searchParams.set('renderer', 'webgl')
      history.replaceState(null, '', home)
      url = home.searchParams
    }
  }
  const selected = card ? { ...selection(card.terrain), saveKey: card.id } : resolveWorld(url)
  const fallback = direct(definition(selected))
  const currentWorld = card ?? (await find(fallback.id).catch(() => undefined)) ?? fallback
  const { seed, floating, recipe, saveKey } = selected
  worldSettings(selected)
  const name = card
    ? card.name
    : recipe
      ? 'Aether Rift · ' + recipe.type
      : floating
        ? 'Aether Rift'
        : 'Kestrel Basin'
  document.title = 'Frontier Skies · ' + name
  element('#world-name').textContent = name
  phase(2, 'Surveying ' + name)
  element('#game').setAttribute('aria-label', 'Explore ' + name)
  const [engine, region, hk] = await Promise.all([
    graphics(element('#game'), url.get('renderer') === 'webgl'),
    regionData(seed, floating, recipe),
    Havok({ locateFile: () => wasmURL }),
  ])
  phase(3, 'Reading terrain edits')
  if (region.keel) keels.set(region.heights, region.keel)
  if (region.formation) waters.set(region.heights, region.formation.lakes)
  const store = await openEarth(region.heights, saveKey, region.formation)
  if (store.earth.offsets.size) refreshRelief(region)
  phase(4, 'Preparing terrain and light')
  const cavern = new Subsurface(store.mine)
  const scene = new Scene(engine)
  const stats = new SceneInstrumentation(scene)
  const player = new Explorer(region.heights)
  const camera = new FreeCamera('explorer', new Vector3(player.x, player.y, player.z), scene)
  camera.inputs.clear()
  // A level touchdown can end roll changes while the view is pitched.
  // Rebuild up on yaw and pitch too, including the handoff to the pilot.
  camera.updateUpVectorFromRotation = true
  camera.minZ = 0.12
  camera.maxZ = 12400
  camera.fov = 0.989
  const env = environment(scene, camera, region)
  const land = terrain(scene, region, env)
  if (store.earth.offsets.size) land.invalidate()
  const body = flightBody(hk, region.heights, PEREGRINE)
  phase(5, 'Opening caves and vaults')
  const patches = await caveMeshes(scene, store.mine, land, env, body.invalidateTerrain)
  const aircraft = new Aircraft(PEREGRINE, region.heights, body, player.contacts)
  const view = flightView(scene, camera, env, aircraft, player.motion)
  const audio = sound(aircraft, player, seed)
  phase(6, 'Assembling outposts')
  const build = await builder(scene, camera, env, player, aircraft, saveKey, audio.construction)
  const baseline = { ...region, heights: store.earth.original }
  const sites = installSites(scene, baseline, player.structures, build)
  for (const bay of player.structures.digSites) {
    store.openPocket(bay)
    const reach = Math.ceil(bay.width + 2)
    patches.update({ x0: bay.x - reach, x1: bay.x + reach, z0: bay.z - reach, z1: bay.z + reach })
  }
  region.trees = baseline.trees
  env.beacon(sites.find((s) => s.lamp)?.lamp)
  body.sync(player.structures)
  const book = await openJournal(saveKey, sites)
  installDiscoveries(scene, player.structures, build, book)
  const plants = vegetation(scene, region, env, player.contacts, store.earth.original, store.landscape)
  phase(7, 'Checking the arrival point')
  const stop = currentWorld.stop
  const available = () => ![book.storage, store.status, build.saveStatus].includes('Session only')
  const restored = stop && !warning && available() && resume(player, aircraft, stop)
  if (stop && !warning && available() && !restored)
    warning =
      'The saved view or parking spot is blocked. Starting at the launch site. Your return point is unchanged.'
  camera.position.set(player.x, player.y, player.z)
  const requested = Number(url.get('hour') ?? (restored ? stop.hour : book.restHour) ?? 15.75)
  const climate = new Climate(
    region.formation?.seeds.climate ?? seed,
    Number.isFinite(requested) ? clamp(requested, 0, 24) : 15.75,
  )
  const weather = url.get('weather') as Weather
  if (skies.includes(weather)) climate.set(weather, true)
  const rate = url.get('day')
  if (rate && ['0', '6', '24', '48'].includes(rate)) climate.dayMinutes = Number(rate)
  const dust = caveAir(scene, player.structures, cavern, seed, audio.drip)
  const air = new LocalAir()
  const drift = driftField(scene, region)
  const rain = rainField(scene, player.structures)
  const budget = new ResolutionBudget()
  const scalePosition = camera.position.clone()
  const scaleAngles = camera.rotation.clone()
  const preferences = readGraphics()
  let preset = activeGraphics(preferences)
  let pendingGraphics: Graphics | undefined = preset
  let pendingScale: number | undefined
  const controls = graphicsPanel(preferences, !!region.keel, (next) => {
    pendingGraphics = next
  })
  moonveilModel(scene, player.structures, build, book, climate)
  let gardenTime = climate.seconds
  const atlas = navigation(region, book, player, aircraft, climate, () => audio.construction('switch'))
  build.connect(book, climate, atlas)
  const earthworks = terraform(
    scene,
    player,
    aircraft,
    store,
    env,
    land,
    plants,
    patches,
    audio.construction,
    () => atlas.invalidate(),
    (bounds, commit, volume = false) => {
      if (!volume) land.invalidate(bounds)
      cavern.invalidate()
      patches.update(bounds)
      plants.invalidate(bounds, commit)
      if (commit) {
        refreshRelief(region, bounds)
        body.invalidateTerrain()
        env.surfaceChanged()
        atlas.invalidate()
      }
    },
  )
  const profile = new FrameProfile(engine)
  const ui = hud(
    engine.getRenderingCanvas()!,
    player,
    aircraft,
    build,
    controls,
    climate,
    atlas,
    earthworks,
    audio.desk,
    profile,
  )
  const saves = session(currentWorld, available, () =>
    build.seat || document.body.matches('.building,.terraform')
      ? undefined
      : remember(player, aircraft, climate.hour),
  )
  const worlds = manager(currentWorld, baseline, saves, warning)
  const renderer = engine.isWebGPU ? 'WebGPU' : 'WebGL 2'
  const previous = camera.position.clone()
  const current = previous.clone()
  const info = engine.getInfo()
  console.info('Frontier Skies', renderer, info.renderer, info.version)
  const clock = new SimulationClock()
  let focused = true
  let elapsed = 0,
    frames = 0,
    period = 0,
    first = true
  phase(8, 'Warming up shaders')
  function suspend() {
    clock.suspend()
    budget.interrupt()
    profile.clear()
    ui.input.clear()
    frames = period = 0
    audio.silence()
  }
  window.addEventListener('blur', () => {
    focused = false
    suspend()
  })
  window.addEventListener('focus', () => {
    focused = true
    clock.suspend()
  })
  document.addEventListener('visibilitychange', suspend)
  function frame() {
    if ((worlds.dialog.open || !focused || document.hidden) && document.body.classList.contains('ready')) {
      if (clock.interval) suspend()
      if (worlds.capture && focused && !document.hidden) {
        const done = worlds.photograph()
        scene.render()
        engine.onEndFrameObservable.addOnce(() => photograph(engine.getRenderingCanvas()!, done))
      }
      return
    }
    // A resize invalidates the WebGPU canvas texture. Wait until the
    // previous frame has been submitted, before acquiring the next one.
    if (pendingGraphics) {
      preset = pendingGraphics
      pendingGraphics = undefined
      budget.reset()
      pendingScale = 1
      engine.maxFPS = preset.cap || undefined
      env.setQuality(preset)
      build.setLightLimit(preset.lights)
    }
    if (pendingScale !== undefined) {
      const divisor = preset.scale / pendingScale
      if (engine.getHardwareScalingLevel() !== divisor) {
        engine.setHardwareScalingLevel(divisor)
        engine.resize()
      }
      pendingScale = undefined
    }
    const now = performance.now(),
      paused = ui.paused
    clock.begin(now, paused)
    if (paused || clock.interrupted) ui.input.timeline.clear()
    const ms = clock.interval,
      dt = clock.effectSeconds
    const trace = profile.active && !paused && !document.hidden ? profile : undefined
    if (profile.active && !trace) profile.clear()
    trace?.begin(now)
    elapsed += dt
    // Reset, free camera and disembarkation can teleport between fixed ticks.
    if (!current.equalsToFloats(player.x, player.eyeY, player.z)) {
      current.set(player.x, player.eyeY, player.z)
      previous.copyFrom(current)
    }
    while (clock.next()) {
      const keys = ui.input.timeline.sample(clock.time)
      trace?.step()
      previous.copyFrom(current)
      view.beforeStep()
      climate.tick(DT)
      const gust = gustAt(aircraft.x, aircraft.z, climate)
      aircraft.windX = climate.windX * gust
      aircraft.windZ = climate.windZ * gust
      aircraft.step(keys)
      if (!aircraft.occupied && !build.seat) {
        player.step(keys, ui.input.timeline.jump, aircraft)
      }
      current.set(player.x, player.eyeY, player.z)
      if (Vector3.DistanceSquared(previous, current) > 36) previous.copyFrom(current)
    }
    if (climate.seconds - gardenTime >= 0.5) {
      book.grow(player.structures, climate.hour, climate.seconds - gardenTime)
      gardenTime = climate.seconds
    }
    trace?.mark('sim')
    Vector3.LerpToRef(previous, current, clock.alpha, camera.position)
    if (build.seat) camera.position.set(build.seat.x, build.seat.y, build.seat.z)
    camera.rotation.set(player.pitch, player.yaw, 0)
    aircraft.survey = aircraft.occupied && ui.input.keys.has('KeyB')
    view.update(dt, clock.alpha, elapsed)
    earthworks.update(dt)
    trace?.mark('tools')
    const rebuilt = land.update(camera.position, preset.terrain / 100, first, camera.rotation.y)
    trace?.mark('terrain')
    const changed = plants.update(
      camera.position,
      preset.terrain / 100,
      preset.density / 100,
      treeRadius(!!region.keel, preset.trees),
      preset.grassRange,
    )
    trace?.mark('plants')
    env.setLamp(ui.lamp, aircraft.occupied, aircraft.survey, aircraft.landing)
    const edited = build.update(dt)
    trace?.mark('build')
    const night = env.weather(climate, Math.min(0.1, ms / 1000))
    cavern.update(camera.position, env.sun, dt)
    env.subsurface(cavern)
    air.update(region, player.contacts, camera.position, climate, changed || edited)
    drift.update(camera, air, climate, aircraft, night, cavern.listener.shelter, !preset.atmosphere, dt)
    dust(camera, ui.lamp && !aircraft.occupied, night, build.glow, dt)
    if (aircraft.occupied && aircraft.cockpit && !aircraft.survey) {
      const c = camera.position
      view.canopy(
        climate,
        night,
        aircraft.speed,
        climate.rain > 0.002 && (cavern.listener.roofed || player.structures.sheltered(c.x, c.y, c.z)),
      )
    }
    rain(camera.position, climate, night, aircraft.occupied && aircraft.cockpit && !aircraft.survey, cavern)
    const reflection = env.update(
      climate.seconds,
      changed || first || aircraft.occupied || edited,
      cavern.active && cavern.listener.roofed && cavern.listener.sky < 0.01 && cavern.listener.shelter > 0.99,
      patches.enclosure(camera.position),
    )
    if (region.habitats) {
      if (aircraft.occupied) env.respond(climate.seconds, aircraft, true, !aircraft.grounded)
      else
        env.respond(
          climate.seconds,
          { x: player.x, y: player.swimming ? 0 : player.y - EYE, z: player.z },
          false,
          !player.airborne && player.grounded,
        )
    }
    first = false
    trace?.mark('air')
    plants.draw(camera.position, reflection)
    trace?.mark('plants', true)
    scene.render()
    if (worlds.capture && document.body.classList.contains('ready')) {
      const done = worlds.photograph()
      engine.onEndFrameObservable.addOnce(() => photograph(engine.getRenderingCanvas()!, done))
    }
    trace?.mark('render')
    ui.update(cavern.listener.shelter > 0.65)
    atlas.update()
    audio.update(
      ui.volume,
      ui.footsteps,
      ui.paused,
      climate,
      sites,
      camera,
      cavern.listener,
      air,
      night,
      ui.ambience,
    )
    if (trace) {
      trace.mark('hudAudio')
      trace.end(
        ms,
        rebuilt,
        changed,
        patches.busy,
        stats.drawCallsCounter.current,
        scene.getActiveMeshes().length,
        scene.getActiveIndices() / 3,
        clock.debt,
        clock.dropped,
      )
    }
    const auto =
      preset.adaptive === 2 ||
      (preset.adaptive === 1 && (build.count >= 48 || cavern.active || budget.scale < 1))
    // A small head movement should not trigger a sharpness change during
    // a quiet view. Compare with the pose at the most recent scale change.
    const changedView =
      budget.scale === 1 ||
      Vector3.DistanceSquared(camera.position, scalePosition) >= 16 ||
      Vector3.DistanceSquared(camera.rotation, scaleAngles) >= 0.16
    const scale = budget.frame(ms, preset.cap, auto && !paused, changedView)
    if (scale) {
      pendingScale = scale
      scalePosition.copyFrom(camera.position)
      scaleAngles.copyFrom(camera.rotation)
    }
    if (!ms || clock.interrupted) {
      frames = period = 0
    } else {
      frames++
      period += ms
    }
    // Renderer and world data are available on the first draw. Do not
    // count startup and shader compilation as a frame-rate sample.
    if (period > 450 || !ui.panel.readings.hasChildNodes()) {
      if (period)
        controls.meter(renderer, engine.getRenderWidth(), engine.getRenderHeight(), (frames * 1000) / period)
      ui.panel.readings.textContent = [
        renderer +
          '   ' +
          engine.getRenderWidth() +
          ' × ' +
          engine.getRenderHeight() +
          (budget.scale < 1 ? ' · Auto ' + Math.round((100 * budget.scale) / preset.scale) + '%' : ''),
        period
          ? ((frames * 1000) / period).toFixed(1) + ' FPS   ' + (period / frames).toFixed(2) + ' ms'
          : 'Measuring frame time…',
        'XYZ    ' +
          (aircraft.occupied ? [aircraft.x, aircraft.y, aircraft.z] : [player.x, player.y, player.z])
            .map((n) => n.toFixed(1))
            .join('  '),
        'Tiles  ' +
          land.tiles.length +
          '   L0 ' +
          land.tiles.filter((t) => !t.level).length +
          '   Cache ' +
          land.streaming.cached +
          ' · ' +
          (land.streaming.bytes / 1048576).toFixed(1) +
          ' MiB',
        'Draws  ' +
          stats.drawCallsCounter.current +
          '   Tris ≈ ' +
          Math.round(scene.getActiveIndices() / 3000) +
          'k',
        'Plants + rocks  ' + plants.count.toLocaleString(),
        'Seed   ' + (recipe ? recipe.seed + ' · ' + recipe.type + ' v' + recipe.version : seed),
        'Earth  ' + store.earth.offsets.size + ' samples · ' + store.status,
        'Rock   ' +
          store.mine.blocks.size +
          ' blocks · ' +
          store.mine.installed.size +
          ' patches' +
          (patches.busy ? ' · Meshing' : ''),
        ...(cavern.active
          ? [
              'Cave   ' +
                (cavern.listener.roofed ? cavern.listener.cover.toFixed(1) + ' m cover' : 'Open') +
                ' · ' +
                Math.round(cavern.listener.sky * 100) +
                '% sky · ' +
                Math.round(cavern.listener.shelter * 100) +
                '% shelter',
            ]
          : []),
        'Paint  ' +
          store.landscape.pages.size +
          ' tiles · ' +
          store.landscape.lumen.size +
          ' glow · ' +
          store.landscape.removed.size +
          ' removed',
        'Structures   ' + build.count,
        'Lights       ' + build.lights,
        'Landmarks   ' + book.visited.size + ' / ' + sites.length + '  Samples ' + book.samples.size,
        'Air    ' +
          drift.stats.pollen +
          ' motes · ' +
          drift.stats.mist +
          ' wisps · ' +
          (air.cabin ? 'Roof' : Math.round(air.lift * 100) + '% lift'),
        climate.reading + ' to ' + climate.bearing + '°',
        aircraft.occupied
          ? 'XV-7   ' +
            aircraft.status +
            '  ' +
            (aircraft.hazard === 'Open sky' ? 'Open sky' : aircraft.agl.toFixed(1) + ' m AGL')
          : '',
      ].join('\n')
      if (!ui.diag.hidden) ui.panel.paint()
      frames = period = 0
    }
  }
  window.addEventListener('resize', () => engine.resize())
  engine.runRenderLoop(frame)
  scene.executeWhenReady(() => {
    // Render the cached shadow map once more with all cutout textures resident.
    first = true
    phase(9, 'Settling the light')
    scene.onAfterRenderObservable.addOnce(() => {
      phase(10, 'Ready')
      document.body.classList.add('ready')
      if (warning || saves.recovery || url.has('library')) worlds.show()
    })
  })
  window.addEventListener('pagehide', (e) => {
    if (!e.persisted) {
      engine.stopRenderLoop()
      profile.enable(false)
      audio.dispose()
      stats.dispose()
      body.dispose()
      scene.dispose()
      engine.dispose()
    }
  })
}
function failed(error: unknown) {
  if (document.body.classList.contains('ready')) return
  console.error(error)
  element('#progress').textContent =
    'Unable to start · ' + (error instanceof Error ? error.message : 'Check the connection and try again.')
  element('#journey').hidden = true
  element('#recovery').hidden = false
}
window.addEventListener('error', (e) => {
  if (e.error) failed(e.error)
})
start().catch(failed)
