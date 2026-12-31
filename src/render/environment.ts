import { atlasWidth, atlasHeight } from '../build/lighting/shadow'
import type { LightFrame } from '../build/lighting/rig'
import { ShaderMaterial } from '@babylonjs/core/Materials/shaderMaterial'
import { lumenAtlas } from './lumen'
import lumenFragment from './lumen.glsl?raw'
import { paintAtlas } from './paint'
import { Texture } from '@babylonjs/core/Materials/Textures/texture'
import { RawTexture3D } from '@babylonjs/core/Materials/Textures/rawTexture3D'
import { Constants } from '@babylonjs/core/Engines/constants'
import { width, height, type Subsurface } from '../living/subsurface'
import { RawTexture } from '@babylonjs/core/Materials/Textures/rawTexture'
import { RenderTargetTexture } from '@babylonjs/core/Materials/Textures/renderTargetTexture'
import { FreeCamera } from '@babylonjs/core/Cameras/freeCamera'
import { Frustum } from '@babylonjs/core/Maths/math.frustum'
import { Vector3, Vector4 } from '@babylonjs/core/Maths/math.vector'
import { Color4 } from '@babylonjs/core/Maths/math.color'
import { CreateBox } from '@babylonjs/core/Meshes/Builders/boxBuilder'
import { CreateGround } from '@babylonjs/core/Meshes/Builders/groundBuilder'
import { VertexData } from '@babylonjs/core/Meshes/mesh.vertexData'
import { lakeCoverage } from './lakeCoverage'
import { hiddenExterior, type Room } from '../terraform/enclosure'
import type { AbstractMesh } from '@babylonjs/core/Meshes/abstractMesh'
import { PostProcess } from '@babylonjs/core/PostProcesses/postProcess'
import { Effect } from '@babylonjs/core/Materials/effect'
import '@babylonjs/core/Shaders/postprocess.vertex'
import type { Scene } from '@babylonjs/core/scene'
import { Mesh } from '@babylonjs/core/Meshes/mesh'
import type { BaseTexture } from '@babylonjs/core/Materials/Textures/baseTexture'
import { HALF, SIZE, type Region } from '../world/field'
import { shade } from '../world/generate'
import { random } from '../world/noise'
import { celestial, type Climate } from '../living/climate'
import { specimen } from './specimens'
import { species } from '../world/botany'
import { foliageAtlas } from './atlas'
import { nightBloom } from './bloom'
import life from './life.glsl?raw'
import { Wake } from '../living/wake'
import { span } from '../world/habitats'
import geology from './geology.glsl?raw'
import lighting from './lighting.glsl?raw'
import landVert from './land.vert?raw'
import type { Stamp } from '../terraform/refine'
import { cutGuide } from './cutGuide'
import brushFragment from './brush.glsl?raw'
import landFrag from './land.frag?raw'
import floraVert from './flora.vert?raw'
import floraFrag from './flora.frag?raw'
import skyVert from './sky.vert?raw'
import skyFrag from './sky.frag?raw'
import waterFrag from './lake.frag?raw'
import depthFrag from './depth.frag?raw'
import vehicleVert from './airframe.vert?raw'
import vehicleFrag from './airframe.frag?raw'
import structureFrag from './outpost.frag?raw'
import grade from './grade.frag?raw'

import type { Graphics } from './graphics'
export type Environment = ReturnType<typeof environment>

export function environment(scene: Scene, camera: FreeCamera, region: Region) {
  const sun = new Vector3(),
    center = new Vector3()
  const light = new FreeCamera('shadow view', new Vector3(), scene)
  light.mode = FreeCamera.ORTHOGRAPHIC_CAMERA
  light.orthoLeft = light.orthoBottom = -88
  light.orthoTop = light.orthoRight = 88
  light.minZ = 0.5
  light.maxZ = 512
  const reflected = new FreeCamera('mirrored view', new Vector3(), scene)
  reflected.updateUpVectorFromRotation = true
  reflected.fov = camera.fov
  reflected.minZ = 0.1
  reflected.maxZ = camera.maxZ
  scene.activeCamera = camera
  const shadow = new RenderTargetTexture('canopy shadows', 1536, scene, false, true)
  shadow.clearColor = new Color4(1, 1, 1, 1)
  shadow.activeCamera = light
  reflected.layerMask = 0x5fffffff
  light.layerMask = reflected.layerMask | 0x80000000
  shadow.refreshRate = 0
  const mirror = new RenderTargetTexture('specular lake', { width: 896, height: 504 }, scene, false, true)
  mirror.activeCamera = reflected
  scene.customRenderTargets.push(shadow, mirror)
  const field = RawTexture.CreateRGBATexture(
    region.cover,
    SIZE,
    SIZE,
    scene,
    false,
    false,
    Texture.BILINEAR_SAMPLINGMODE,
  )
  field.wrapU = field.wrapV = Texture.CLAMP_ADDRESSMODE
  let shadowField = RawTexture.CreateRGBATexture(
    region.cover.slice(),
    SIZE,
    SIZE,
    scene,
    false,
    false,
    Texture.BILINEAR_SAMPLINGMODE,
  )
  shadowField.wrapU = shadowField.wrapV = Texture.CLAMP_ADDRESSMODE
  let activeField = field
  const reliefTex = RawTexture.CreateRGBATexture(
    region.relief,
    SIZE,
    SIZE,
    scene,
    false,
    false,
    Texture.BILINEAR_SAMPLINGMODE,
  )
  reliefTex.wrapU = reliefTex.wrapV = Texture.CLAMP_ADDRESSMODE
  const fieldLife = region.habitats
    ? RawTexture.CreateRGBATexture(
        region.habitats.data,
        span,
        span,
        scene,
        false,
        false,
        Texture.BILINEAR_SAMPLINGMODE,
      )
    : undefined
  if (fieldLife) fieldLife.wrapU = fieldLife.wrapV = Texture.CLAMP_ADDRESSMODE
  const trace = new Wake()
  const rng = random(1331)
  const grain = RawTexture.CreateRGBATexture(
    Uint8Array.from({ length: 256 * 256 * 4 }, () => rng() * 256),
    256,
    256,
    scene,
    true,
    false,
  )
  grain.wrapU = grain.wrapV = Texture.WRAP_ADDRESSMODE
  const load = (name: string) => {
    const t = new Texture(import.meta.env.BASE_URL + 'textures/' + name + '.jpg', scene)
    t.anisotropicFilteringLevel = 8
    return t
  }
  const alienTrees = region.keel ? species.map((_, i) => specimen(i)) : undefined
  const atlas = foliageAtlas(scene, alienTrees),
    cliffTex = load('rock_face_03'),
    bark = load('bark_willow_02')
  const caveMap = new RawTexture3D(
    new Uint8Array(width * width * height * 4),
    width,
    width,
    height,
    Constants.TEXTUREFORMAT_RGBA,
    scene,
    false,
    false,
    Texture.BILINEAR_SAMPLINGMODE,
  )
  caveMap.wrapU = caveMap.wrapV = caveMap.wrapR = Texture.CLAMP_ADDRESSMODE
  const caveMin = new Vector4(),
    caveEye = new Vector4()
  let version = -1,
    glowingCave = false
  function subsurface(grid: Subsurface) {
    if (version !== grid.revision) {
      version = grid.revision
      if (grid.active) caveMap.update(grid.pixels)
    }
    glowingCave = lumen.illuminate(terrain, grid)
    const o = grid.origin,
      l = grid.listener
    caveMin.set(o.x, o.y, o.z, +grid.active)
    caveEye.set(l.shelter, l.sky, l.openness, l.cover)
    for (const mat of all) {
      mat.setVector4('caveOrigin', caveMin).setVector4('caveEye', caveEye)
    }
  }
  const all: ShaderMaterial[] = []
  const lookup = (w: number, h: number) =>
    RawTexture.CreateRGBATexture(
      new Uint8Array(w * h * 4),
      w,
      h,
      scene,
      false,
      false,
      Texture.NEAREST_SAMPLINGMODE,
    )
  const lampDepth = lookup(atlasWidth, atlasHeight)
  const lensMap = lookup(256, 256)
  function shader(
    name: string,
    vertexSource: string,
    fragment: string,
    textures: Record<string, BaseTexture>,
    defines: string[] = [],
  ) {
    if (region.formation) defines = [...defines, 'SURVEY']
    if (region.keel) defines = [...defines, 'AETHER']
    const depth = fragment === depthFrag
    const cave = fragment === structureFrag || (vertexSource === landVert && fragment.endsWith(landFrag))
    if (cave) textures = { ...textures, caveMap }
    const living =
      fieldLife &&
      !depth &&
      (fragment.endsWith(landFrag) || fragment.endsWith(waterFrag) || fragment === floraFrag)
    if (living) textures = { ...textures, habitatTex: fieldLife! }
    const samplers = depth
      ? textures
      : { field, priorField: shadowField, grain, lampDepth, shadowMap: shadow, ...textures }
    const mat = new ShaderMaterial(
      name,
      scene,
      {
        vertexSource,
        fragmentSource: depth
          ? fragment
          : lighting +
            (living ? life : '') +
            (region.keel && (fragment.endsWith(landFrag) || fragment === floraFrag) ? geology : '') +
            fragment,
      },
      {
        needAlphaBlending:
          defines.includes('VITREOUS') ||
          defines.includes('LAKE') ||
          defines.includes('PREVIEW') ||
          defines.includes('GLASS'),
        attributes:
          vertexSource === vehicleVert
            ? ['position', 'normal', 'uv', 'skin']
            : vertexSource === skyVert
              ? ['position']
              : vertexSource === floraVert
                ? ['position', 'normal', 'uv']
                : ['position', 'normal'],
        uniforms: [
          'world',
          'viewProjection',
          ...(vertexSource === vehicleVert ? ['view', 'projection'] : []),
          'eye',
          'beacon',
          'sweep',
          'tracks',
          'worldTint',
          'lakeZones',
          'portalMouths',
          'clockTime',
          'skyState',
          'breeze',
          'sunDisk',
          'maskFade',
          'twilight',
          'sun',
          'mirrorPass',
          'lightVP',
          'lightCenter',
          'shadowRadius',
          'shadowOffset',
          'planar',
          'canopyRange',
          'grassRange',
          'reflectionVP',
          'detailOrigin',
          'detailRadius',
          'ship',
          'rotorState',
          'drive',
          'darkness',
          'unfolding',
          'moon',
          'lampOrigin',
          'lampAxis',
          'lampReach',
          'guide',
          'workLights',
          'workColors',
          'workAxes',
          'workSpans',
          'workBounds',
          'hazeSlots',
          'litSite',
          'downlight',
          'paintLayout',
          'paintActive',
          'lumenProbes',
          'lumenSpill',
          'lumenFace',
          'styleShift',
          'mixA',
          'mixB',
          'mixStyle',
          'selection',
          'caveOrigin',
          'caveEye',
          'brushStart',
          'brushEnd',
          'brushLevels',
          'cutAxis',
          'cutRight',
        ],
        samplers: Object.keys(samplers),
        defines: (cave ? [...defines, 'CAVERN'] : defines).map((x) => '#define ' + x),
      },
    )
    for (const [key, val] of Object.entries(samplers)) mat.setTexture(key, val)
    if (region.formation) {
      const zones = Array<number>(16).fill(0)
      region.formation.lakes.forEach(({ x, z, radius }, i) => {
        zones[4 * i] = x
        zones[4 * i + 1] = z
        zones[4 * i + 2] = (radius + 62) ** 2
      })
      mat.setArray4(
        'portalMouths',
        region.formation.portals.flatMap((p) => [p.x, p.y, p.z, 0]),
      )
      mat.setArray4('lakeZones', zones).setFloat('worldTint', region.formation.tint)
    }
    mat.backFaceCulling = false
    mat.setVector3('sun', sun).setVector3('eye', camera.position).setVector3('lightCenter', center)
    mat.setVector4('caveOrigin', caveMin).setVector4('caveEye', caveEye)
    mat.setFloat('clockTime', 0).setFloat('mirrorPass', 0)
    mat.setFloat('litSite', 0).setFloat('maskFade', 1)
    all.push(mat)
    return mat
  }
  const lumen = lumenAtlas(scene)
  const face = new Vector4()
  const mixA = new Vector4(),
    mixB = new Vector4(),
    mixStyle = new Vector3()
  const paint = paintAtlas(scene)
  const sandTex = load('sandy_gravel')
  const terrain = shader(
    'granite and turf',
    landVert,
    brushFragment + '\n' + lumenFragment + '\n' + landFrag,
    {
      lumenTex: lumen.texture,
      reliefTex,
      paintTex: paint.pages,
      paintIndex: paint.lookup,
      grassTex: load('grass_path_2'),
      dirtTex: load('forest_ground_04'),
      sandTex,
      alpineTex: load('aerial_grass_rock'),
      cliffTex,
    },
  )
  terrain.setFloat('lumenProbes', 0).setVector4('lumenFace', face)
  terrain.setVector4('paintLayout', paint.layout).setFloat('paintActive', 0)
  const start = new Vector4(),
    end = new Vector4(),
    levels = new Vector4()
  const outline = cutGuide(camera),
    cutAxis = new Vector3(),
    cutRight = new Vector3()
  function refinement(stamp: Stamp, invalid: boolean) {
    const {
      point: p,
      frame: { right, axis },
      name,
      radius: r,
      halfHeight: h,
      halfLength: l,
      fill,
    } = stamp
    const mode =
      name === 'Flatten' ? 3 : name === 'Box' ? 4 : name === 'Cylinder' ? 5 : name === 'Polish' ? 6 : 2
    brush(p.x, p.z, r, invalid ? -1 : 1, h, l, 0.66, false, p.y, 0, false, (fill ? -1 : 1) * mode)
    terrain.setVector3('cutAxis', cutAxis.copyFromFloats(axis.x, axis.y, axis.z))
    terrain.setVector3('cutRight', cutRight.copyFromFloats(right.x, right.y, right.z))
    outline.draw(stamp, invalid)
  }
  function brush(
    x = 0,
    z = 0,
    r = 0,
    valid = 0,
    bx = x,
    bz = z,
    hard = 0.5,
    square = false,
    y = 0,
    by = y,
    grade = false,
    sphere = 0,
  ) {
    if (Math.abs(sphere) < 2) outline.clear()
    for (const surface of [terrain, lake])
      surface
        .setVector4('brushStart', start.set(x, z, r, valid))
        .setVector4('brushEnd', end.set(bx, bz, hard, +square))
        .setVector4('brushLevels', levels.set(y, by, +grade, sphere))
  }
  const sky = CreateBox('troposphere', { size: 5000 }, scene)
  sky.alwaysSelectAsActiveMesh = true
  // Draw solids first so occupied pixels can reject costly terrain and
  // sky fragments on the depth test. Transparent ordering stays unchanged.
  scene.setRenderingOrder(0, (a, b) => {
    const rank = (m: ReturnType<typeof a.getMesh>) =>
      m === sky ? 3 : !outdoors.has(m) ? 0 : m.material === terrain ? 1 : m.hasThinInstances ? 2 : 0
    return rank(a.getMesh()) - rank(b.getMesh()) || a._distanceToCamera - b._distanceToCamera
  })
  sky.material = shader('clouds', skyVert, skyFrag, {})
  const water = region.keel
    ? new Mesh('alpine water', scene)
    : CreateGround('alpine water', { width: HALF * 2, height: HALF * 2 }, scene)
  let lakeDirty = false
  let coverage: ReturnType<typeof lakeCoverage> | undefined
  function shoreline(data: Uint8Array) {
    if (!region.keel) return
    coverage = lakeCoverage(data, region.formation?.lakes)
    const { positions, normals, indices } = coverage
    if (indices.length) Object.assign(new VertexData(), { positions, normals, indices }).applyToMesh(water)
    lakeDirty = false
  }
  shoreline(region.cover)
  const lake = shader('lake', landVert, brushFragment + '\n' + waterFrag, { reflection: mirror, sandTex }, [
    'LAKE',
  ])
  lake.forceDepthWrite = true
  water.alphaIndex = -1
  water.material = lake
  brush()
  const vegetation = (name: string, depth = false) =>
    shader(name, floraVert, depth ? depthFrag : floraFrag, depth ? { atlas } : { atlas, bark, cliffTex }, [
      name,
    ])
  const trees = vegetation('TREE'),
    stands = vegetation('STAND'),
    herbs = vegetation('HERBS'),
    rocks = vegetation('STONE')
  const glassLeaves = fieldLife
    ? shader('glass sedge', floraVert, floraFrag, { atlas, bark, cliffTex }, ['HERBS', 'VITREOUS'])
    : undefined
  const target = new Vector4()
  function highlight(x = 0, z = 0, r = 0, kind = 0) {
    for (const mat of [trees, stands, herbs, rocks, glassLeaves])
      mat?.setVector4('selection', target.set(x, z, r, kind))
  }
  highlight()
  const depthTree = vegetation('TREE', true),
    depthStone = vegetation('STONE', true)
  const receivers = [lake, terrain, herbs, trees, depthTree]
  if (glassLeaves) receivers.push(glassLeaves)
  function respond(t: number, p: { x: number; y: number; z: number }, flight: boolean, active: boolean) {
    if (!fieldLife) return
    const memory = trace.step(t, p, flight, active)
    for (const m of [terrain, lake, herbs, glassLeaves]) m?.setArray4('tracks', memory)
  }
  function structureMaterials(labels: BaseTexture) {
    const workshopMap = new Texture(import.meta.env.BASE_URL + 'textures/workshop.webp', scene, false, false)
    workshopMap.gammaSpace = false
    const solid = shader(
      'field alloy',
      vehicleVert,
      structureFrag,
      { labels, cliffTex, lensMap, workshopMap },
      ['WORKSHOP'],
    )
    receivers.push(solid)
    const glass = shader('solar glazing', vehicleVert, structureFrag, { labels, cliffTex, lensMap }, [
      'GLASS',
    ])
    const ghost = shader('assembly guide', vehicleVert, structureFrag, { labels, cliffTex, lensMap }, [
      'PREVIEW',
    ])
    const depth = shader('outpost depth', vehicleVert, depthFrag, { atlas })
    ghost.disableDepthWrite = glass.disableDepthWrite = true
    function attach(mesh: Mesh) {
      mirror.renderList!.push(mesh)
      if (mesh.material === solid) {
        shadow.renderList!.push(mesh)
        shadow.setMaterialForRendering(mesh, depth)
      }
      mesh.onDisposeObservable.addOnce(() => {
        for (const target of [mirror, shadow]) {
          const list = target.renderList!
          const i = list.indexOf(mesh)
          if (i >= 0) list.splice(i, 1)
        }
      })
    }
    function fixtures(frame: LightFrame, depth?: Uint8Array, palette?: Uint8Array) {
      if (depth) lampDepth.update(depth)
      if (palette) lensMap.update(palette)
      for (const mat of all)
        mat
          .setArray4('workLights', frame.positions)
          .setArray4('workColors', frame.colors)
          .setArray4('workAxes', frame.axes)
          .setArray4('workSpans', frame.spans)
          .setArray4('workBounds', frame.bounds)
          .setArray4('hazeSlots', frame.hazeSlots)
          .setFloat('litSite', frame.end)
    }
    return { solid, glass, ghost, attach, fixtures }
  }
  function aircraftMaterial(panel: BaseTexture) {
    const mat = shader('aircraft paint', vehicleVert, vehicleFrag, { panel })
    const depth = shader('aircraft depth', vehicleVert, depthFrag, { atlas })
    function attach(mesh: Mesh) {
      mirror.renderList!.push(mesh)
      shadow.renderList!.push(mesh)
      shadow.setMaterialForRendering(mesh, depth)
    }
    return { mat, attach }
  }
  mirror.renderList = [sky]
  shadow.renderList = []
  const outdoors = new WeakSet<AbstractMesh>([sky, water])
  function register(mesh: Mesh, reflect: boolean, cast = false) {
    if (reflect) {
      mirror.renderList!.push(mesh)
      mesh.onDisposeObservable.addOnce(() => {
        const list = mirror.renderList
        const i = list?.indexOf(mesh) ?? -1
        if (list && i >= 0) list.splice(i, 1)
      })
    }
    if (cast) {
      shadow.renderList!.push(mesh)
      shadow.setMaterialForRendering(mesh, mesh.material === trees ? depthTree : depthStone)
    }
  }
  const skyState = new Vector4(),
    breeze = new Vector4(),
    sunDisk = new Vector3(),
    moon = new Vector3()
  const castWorker = new Worker(new URL('../world/sun.worker.ts', import.meta.url), { type: 'module' })
  let firstTime = true,
    busy = false,
    initialized = false,
    fade = 1,
    lastHour = -1,
    maskHour = -10,
    stale = false
  let pending: Uint8Array | undefined
  castWorker.onmessage = ({ data }) => {
    busy = false
    if (!stale) pending = data
    else {
      stale = false
      maskHour = -10
    }
  }
  scene.onDisposeObservable.addOnce(() => castWorker.terminate())
  function setTime(hours: number) {
    const { night, daylight, lunar, isMoon, twilight } = celestial(hours)
    sunDisk.set(...daylight).normalize()
    moon.set(...lunar).normalize()
    sun.copyFrom(isMoon ? moon : sunDisk)
    for (const mat of all)
      mat
        .setFloat('darkness', night)
        .setVector3('moon', moon)
        .setVector3('sunDisk', sunDisk)
        .setFloat('twilight', twilight)
    center.setAll(1e5)
    if (firstTime) {
      shade(region, sun.x, sun.y, sun.z)
      field.update(region.cover)
      firstTime = false
      maskHour = hours
    }
    if (Math.abs(hours - lastHour) > 0.25) {
      if (busy) stale = true
      pending = undefined
      fade = 1
    }
    lastHour = hours
    return night
  }
  const lantern = new Vector4(),
    sweep = new Vector3()
  let hasLight = false
  function beacon(p?: { x: number; y: number; z: number }) {
    hasLight = !!p
    if (p) lantern.set(p.x, p.y, p.z, 0)
  }
  let economical = false
  let night = 0
  let unfolding: number | undefined
  function weather(c: Climate, dt: number) {
    if (Math.abs(c.hour - lastHour) > 0.004 || lastHour < 0) night = setTime(c.hour)
    // Preserve a short petal animation even when the clock jumps across dusk.
    if (fieldLife) {
      unfolding ??= night
      unfolding += Math.sign(night - unfolding) * Math.min(dt * 0.86, Math.abs(night - unfolding))
      herbs.setFloat('unfolding', unfolding)
    }
    if (pending && fade >= 1) {
      if (lakeDirty) shoreline(pending)
      shadowField.update(pending)
      pending = undefined
      ;[activeField, shadowField] = [shadowField, activeField]
      for (const mat of all)
        if (mat.options.samplers.includes('field'))
          mat.setTexture('field', activeField).setTexture('priorField', shadowField)
      fade = 0
    }
    const distance = Math.abs(c.hour - maskHour)
    if (!busy && !pending && distance >= 0.09) {
      maskHour = c.hour
      busy = true
      castWorker.postMessage({ sun: sun.asArray(), region: initialized ? undefined : region })
      initialized = true
    }
    fade = Math.min(1, fade + dt * (c.dayMinutes === 0 ? 4 : 1.3))
    skyState.set(c.cloud, c.rain, c.fog, c.wet)
    breeze.set(c.windX, c.windZ, c.driftX, c.driftZ)
    if (hasLight) {
      const range = Math.hypot(camera.position.x - lantern.x, camera.position.z - lantern.z)
      lantern.w = Math.max(night, c.fog * 0.7, c.rain * 0.48) * Math.min(1, Math.max(0, (930 - range) / 290))
      const angle = c.seconds * 0.41
      sweep.set(Math.sin(angle), -0.073, Math.cos(angle)).normalize()
    }
    for (const mat of all)
      mat
        .setVector4('beacon', lantern)
        .setVector3('sweep', sweep)
        .setVector4('skyState', skyState)
        .setVector4('breeze', breeze)
        .setFloat('maskFade', fade)
    bloom?.(economical ? 0 : Math.max(night, glowingCave ? caveEye.x * 0.68 : 0))
    return night
  }
  function surfaceChanged() {
    lakeDirty = true
    reliefTex.update(region.relief)
    pending = undefined
    initialized = false
    if (busy) stale = true
    maskHour = -10
    shadow.resetRefreshCounter()
  }
  let planar = true
  function setQuality(setting: Graphics) {
    economical = !setting.atmosphere
    // Retain the render list and sampler when switching to sky reflection.
    // Removing the target skips the second scene pass entirely.
    planar = setting.water > 0
    const index = scene.customRenderTargets.indexOf(mirror)
    if (!planar && index >= 0) scene.customRenderTargets.splice(index, 1)
    if (planar && index < 0) scene.customRenderTargets.push(mirror)
    if (planar && mirror.getSize().width !== setting.water)
      mirror.resize({ width: setting.water, height: (setting.water * 9) / 16 })
    if (planar) mirror.resetRefreshCounter()
    lake.setFloat('planar', +planar)
    stands.setFloat('canopyRange', setting.canopy)
    for (const mat of [herbs, glassLeaves]) mat?.setFloat('grassRange', setting.grassRange)
    if (shadow.getSize().width !== setting.shadow) shadow.resize(setting.shadow)
    // The shadow camera can trail the eye by 12 m between refreshes.
    const extent = setting.shadowRange + 12
    light.orthoLeft = light.orthoBottom = -extent
    light.orthoTop = light.orthoRight = extent
    for (const mat of all)
      mat.setFloat('shadowRadius', setting.shadowRange).setFloat('shadowOffset', 0.5 / setting.shadow)
    center.setAll(1e5)
  }
  function viewpoint(isMirror: boolean) {
    for (const mat of all)
      mat
        .setVector3('eye', isMirror ? reflected.position : camera.position)
        .setFloat('mirrorPass', isMirror ? 1 : 0)
  }
  // An explicit render list normally submits even distant, off-camera
  // buildings. Cull in the mirror camera, never the main camera.
  const planes = Frustum.GetPlanes(reflected.getTransformationMatrix())
  const viewPlanes = Frustum.GetPlanes(camera.getTransformationMatrix())
  // With all possible exits outside the frustum, restrict only the main
  // camera. Keep tools, effects, animated objects and all shadow casters.
  let room: Room | null = null
  const candidates = scene.getActiveMeshCandidates.bind(scene)
  const interior = { data: [] as AbstractMesh[], length: 0 }
  scene.getActiveMeshCandidates = () => {
    const list = candidates()
    if (!room || scene.activeCamera !== camera) return list
    const out = interior.data
    out.length = 0
    for (let i = 0; i < list.length; i++) {
      const m = list.data[i]
      if (outdoors.has(m)) continue
      if (m.isWorldMatrixFrozen) {
        const { minimumWorld: a, maximumWorld: b } = m.getBoundingInfo().boundingBox
        if (b.x < room.x0 - 1 || a.x > room.x1 + 1 || b.z < room.z0 - 1 || a.z > room.z1 + 1) continue
      }
      out.push(m)
    }
    interior.length = out.length
    return interior
  }
  mirror.getCustomRenderList = (_, meshes) => {
    if (!meshes) return null
    return meshes.filter(
      (m) =>
        m === sky ||
        (m.hasThinInstances && outdoors.has(m)) ||
        (m.isEnabled() &&
          m.isVisible &&
          m.getBoundingInfo().boundingBox.maximumWorld.y >= 0 &&
          m.isInFrustum(planes)),
    )
  }
  let lastMirror = -Infinity
  // The explicit caster list bypasses Babylon's camera culling. Respect
  // the orthographic light projection, including casters behind the eye.
  const sunPlanes = Frustum.GetPlanes(light.getTransformationMatrix())
  shadow.getCustomRenderList = (_, meshes) =>
    meshes?.filter((m) => m.isEnabled() && m.isVisible && (outdoors.has(m) || m.isInFrustum(sunPlanes))) ??
    null
  const lastEye = new Vector3(),
    lastRotation = new Vector3()
  mirror.refreshRate = 0
  mirror.onBeforeRenderObservable.add(() => viewpoint(true))
  mirror.onAfterRenderObservable.add(() => viewpoint(false))
  function update(seconds: number, changed: boolean, enclosed = false, candidate: Room | null = null) {
    camera.getViewMatrix()
    camera.getProjectionMatrix()
    Frustum.GetPlanesToRef(camera.getTransformationMatrix(), viewPlanes)
    room = candidate && hiddenExterior(candidate, viewPlanes) ? candidate : null
    if (!room && interior.length) interior.data.length = interior.length = 0
    // Reflections are still reprojected every moving frame. Cache the
    // expensive geometry when stationary. Below the island no lake is visible.
    if (coverage) water.setEnabled(camera.position.y >= -64 && coverage.visible(viewPlanes))
    const reflect = planar && !(candidate ? room : enclosed) && water.isEnabled()
    if (!reflect) lastMirror = -Infinity
    const now = performance.now()
    if (
      reflect &&
      (now - lastMirror >= 48 ||
        !camera.position.equals(lastEye) ||
        !camera.rotation.equals(lastRotation) ||
        reflected.fov !== camera.fov)
    ) {
      lastMirror = now
      lastEye.copyFrom(camera.position)
      lastRotation.copyFrom(camera.rotation)
      mirror.resetRefreshCounter()
    }
    reflected.position.copyFrom(camera.position)
    reflected.position.y *= -1
    reflected.rotation.copyFrom(camera.rotation)
    reflected.rotation.x *= -1
    reflected.rotation.z *= -1
    reflected.fov = camera.fov
    const reflectionVP = reflected.getViewMatrix().multiply(reflected.getProjectionMatrix())
    Frustum.GetPlanesToRef(reflectionVP, planes)
    lake.setMatrix('reflectionVP', reflectionVP)
    if (changed || Vector3.DistanceSquared(center, camera.position) > 144) {
      center.copyFrom(camera.position)
      light.position.copyFrom(center).addInPlace(sun.scale(256))
      light.setTarget(center)
      const matrix = light.getViewMatrix(true).multiply(light.getProjectionMatrix(true))
      Frustum.GetPlanesToRef(matrix, sunPlanes)
      for (const mat of all) mat.setMatrix('lightVP', matrix)
      shadow.resetRefreshCounter()
    }
    for (const mat of all) mat.setFloat('clockTime', seconds)
    return reflect ? planes : undefined
  }
  Effect.ShadersStore.frontierFragmentShader = grade
  const post = new PostProcess(
    'film',
    'frontier',
    ['pixelSize'],
    [],
    1,
    camera,
    Texture.BILINEAR_SAMPLINGMODE,
  )
  post.onApply = (effect) => effect.setFloat2('pixelSize', 1 / post.width, 1 / post.height)
  const bloom = fieldLife ? nightBloom(camera) : undefined
  const lampOrigin = new Vector3(),
    lampAxis = new Vector3(),
    ship = new Vector3()
  function setLamp(enabled: boolean, piloting: boolean, survey: boolean, landing: boolean) {
    const reach = enabled ? (piloting ? 435 : 54) : 0
    const yaw = camera.rotation.y
    const pitch = piloting ? Math.max(0.264, camera.rotation.x + 0.142) : camera.rotation.x
    lampAxis.set(Math.cos(pitch) * Math.sin(yaw), -Math.sin(pitch), Math.cos(pitch) * Math.cos(yaw))
    lampOrigin.copyFrom(piloting ? ship : camera.position)
    if (piloting) lampOrigin.y -= 0.66
    if (survey) lampAxis.set(0, -1, 0)
    const downlight = piloting ? (survey ? 0 : landing ? 0.98 : 0.61) : 0
    for (const mat of all)
      mat
        .setVector3('lampOrigin', lampOrigin)
        .setVector3('lampAxis', lampAxis)
        .setFloat('lampReach', reach)
        .setFloat('downlight', downlight)
  }
  const wake = new Vector3()
  function setWake(p: Vector3, heading: number, thrust: number) {
    ship.copyFrom(p)
    for (const mat of receivers) {
      mat.setVector3('ship', p)
      mat.setVector3('rotorState', wake.set(Math.sin(heading), Math.cos(heading), thrust))
    }
  }
  return {
    terrain,
    outdoors,
    viewPlanes,
    alienTrees,
    trees,
    stands,
    herbs,
    glassLeaves,
    rocks,
    register,
    surfaceChanged,
    subsurface,
    get night() {
      return night
    },
    sun,
    refreshShadows: () => shadow.resetRefreshCounter(),
    paint: paint.update.bind(null, terrain),
    luminous: lumen.update.bind(null, terrain),
    paintFace(x: number, y: number, z: number, strength: number, mix?: number[], style?: number[]) {
      terrain.setVector4('lumenFace', face.set(x, y, z, strength))
      if (mix?.length) terrain.setVector4('mixA', mixA.set(mix[0], mix[1], mix[2], mix[3]))
      terrain.setVector4('mixB', mixB.set(mix?.[4] ?? 0, mix?.[5] ?? 0, mix?.[6] ?? 0, mix?.length ? 1 : 0))
      if (style) terrain.setVector3('mixStyle', mixStyle.set(style[0] / 100, style[1] / 100, style[2] / 100))
    },
    highlight,
    brush,
    refinement,
    weather,
    beacon,
    setLamp,
    setQuality,
    update,
    aircraftMaterial,
    structureMaterials,
    setWake,
    respond,
  }
}
