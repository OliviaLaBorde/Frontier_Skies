import { covers } from '../build/bounds.ts'
import { Landscape, featureId, type Feature } from '../terraform/landscape'
import { mines, column } from '../terraform/mine'
import type { Bounds } from '../terraform/field'
import type { Contacts } from '../sim/contacts'
import { Mesh } from '@babylonjs/core/Meshes/mesh'
import { crownProfiles, groveSpecies, species } from './botany'
import { outcrops } from './outcrops'
import { mineralModel } from '../render/minerals'
import { cellAt } from './habitats'
import { hangingSites } from './undergrowth'
import { colony } from '../render/colonies'
import { specimen } from '../render/specimens'
import { VertexData } from '@babylonjs/core/Meshes/mesh.vertexData'
import type { ShaderMaterial } from '@babylonjs/core/Materials/shaderMaterial'
import type { Scene } from '@babylonjs/core/scene'
import { Vector3 } from '@babylonjs/core/Maths/math.vector'
import { BoundingInfo } from '@babylonjs/core/Culling/boundingInfo'
import { boulder, cards, conifer } from '../render/models'
import { rimApron } from './island'
import { ground, slope, refinements, HALF, SIZE, STEP, START, APRON, type Region } from './field'
import { hash, random, noise, smooth } from './noise'
import type { Environment } from '../render/environment'
import { treeRadius } from '../render/graphics'
import { canopyReach, treeViews } from '../render/forest'
import type { Plane } from '@babylonjs/core/Maths/math.plane'
import {
  chance,
  fitsEdit,
  landform,
  limits,
  rootRadius,
  scrubWeight,
  siteGrade,
  stoneWeight,
  supported,
} from './ecology'

function transform(
  out: number[],
  x: number,
  y: number,
  z: number,
  w: number,
  h: number,
  d: number,
  angle: number,
  kind = 0,
) {
  const a = Math.cos(angle),
    b = Math.sin(angle)
  out.push(w * a, 0, w * b, 0, 0, h, 0, kind, -d * b, 0, d * a, 0, x, y, z, 1)
}
export function vegetation(
  scene: Scene,
  region: Region,
  env: Environment,
  contacts: Contacts,
  original = region.heights,
  landscape = new Landscape(),
) {
  function batch(
    name: string,
    geometry: VertexData,
    material: ShaderMaterial,
    reflect: boolean,
    cast = false,
    shadowOnly = false,
  ) {
    const mesh = new Mesh(name, scene)
    geometry.applyToMesh(mesh)
    mesh.material = material
    env.outdoors.add(mesh)
    mesh.isPickable = false
    if (shadowOnly) mesh.layerMask = 0x80000000
    mesh.doNotSyncBoundingInfo = true
    mesh.alwaysSelectAsActiveMesh = true
    mesh.setBoundingInfo(new BoundingInfo(new Vector3(-HALF, -100, -HALF), new Vector3(HALF, 1600, HALF)))
    env.register(mesh, reflect, cast)
    mesh.freezeWorldMatrix()
    let buffer: Float32Array | undefined
    return (data: number[] | Float32Array) => {
      mesh.setEnabled(data.length > 0)
      if (!data.length) return
      if (name === 'far forest' || name === 'ancient ironwoods') {
        mesh.thinInstanceSetBuffer(
          'matrix',
          data instanceof Float32Array ? data : new Float32Array(data),
          16,
          true,
        )
        return
      }
      // Keep dynamic vertex buffers across streaming cells. Only the used
      // prefix is drawn or uploaded. Never expose the spare identity slots.
      if (!buffer || data.length > buffer.length) {
        buffer = new Float32Array(Math.ceil((data.length * 1.25) / 16) * 16)
        buffer.set(data)
        mesh.thinInstanceSetBuffer('matrix', buffer, 16, false)
        mesh.thinInstanceCount = data.length / 16
      } else {
        buffer.set(data)
        mesh.thinInstanceCount = data.length / 16
        mesh.thinInstanceBufferUpdated('matrix')
      }
    }
  }
  const alien = !!region.keel
  const district = region.formation?.recipe.version === 3
  const glasshouse = contacts.structures?.digSites.find((s) => s.kind === 'glasshouse')
  const monitor = region.formation?.traces?.find((t) => t.kind === 'monitor')
  const variants =
    env.alienTrees?.map((model) => Object.assign(new VertexData(), model)) ??
    [0, 1, 2, 3].map((v) => conifer(v))
  const choose = groveSpecies(region.seed, region.habitats)
  const treeVariant = (x: number, z: number) =>
    alien ? choose(x, ground(original, x, z), z) : Math.floor(((x * 13.319 + z * 5.679) % 1) * 4 + 4) % 4
  const detailed = variants.map((model, v) =>
    batch(alien ? species[v] : 'spruce ' + v, model, env.trees, true, !alien),
  )
  // Separate the observer from the sun. Off-screen trees keep casting
  // shadows, with full geometry near the player and lighter distant crowns.
  const groves = alien
    ? variants.map((model, v) => {
        const mid = Object.assign(new VertexData(), specimen(v, false, undefined, true))
        return {
          view: treeViews(detailed[v], batch('canopy ' + species[v], mid, env.trees, true)),
          near: batch('shadow ' + species[v], model, env.trees, false, true, true),
          outer: batch('shadow canopy ' + species[v], mid, env.trees, false, true, true),
        }
      })
    : undefined
  if (region.formation) {
    // One draw for all ancient landmarks. Their few permanent meshes
    // bypass ordinary tree streaming, so the existing LOD budgets stay put.
    const giants: number[] = []
    for (const t of region.formation.ancients)
      transform(giants, t.x, t.y, t.z, t.height, t.height, t.height, 0, 4)
    batch('ancient ironwoods', variants[4], env.trees, true, true)(giants)
  }
  const canopy = batch('far forest', cards(false), env.stands, true)
  const stones = batch('glacial erratics', boulder(), env.rocks, true, true)
  const mineralBatches = (distant: boolean) =>
    alien
      ? [false, true].map((crystal) =>
          batch(
            (distant ? 'distant ' : '') + (crystal ? 'rift crystals' : 'basalt organ pipes'),
            Object.assign(new VertexData(), mineralModel(crystal, distant)),
            env.rocks,
            true,
            !distant,
          ),
        )
      : []
  const nearbyMinerals = mineralBatches(false),
    distantMinerals = mineralBatches(true)
  const deposits =
    region.keel && region.reefs
      ? outcrops(
          original,
          region.keel,
          [
            ...region.reefs,
            ...(region.formation?.gardens.map((p) => ({ ...p, height: p.y, radius: 62, pad: 9 })) ?? []),
          ],
          region.formation?.seeds.geology ?? region.seed,
        )
      : []
  if (district) {
    for (const f of deposits)
      if (f.mineral === 'crystal' && Math.hypot(f.x - rimApron.x, f.z - rimApron.z) < 50) {
        f.mineral = 'basalt'
        f.height *= 0.55
      }
  }
  const exposed: Feature[] = []
  const rosettes = alien
    ? batch('fan rosettes', Object.assign(new VertexData(), specimen(0, true)), env.herbs, false)
    : undefined
  const makeColony = (name: Parameters<typeof colony>[0]) =>
    batch(name, Object.assign(new VertexData(), colony(name)), env.herbs, false)
  const sedges = env.glassLeaves
    ? batch('glass sedge', Object.assign(new VertexData(), colony('glass')), env.glassLeaves, false)
    : undefined
  const glassAt = (x: number, z: number) =>
    (region.habitats?.data[cellAt(x, z) + 1] ?? 0) > 64 + chance(seed + 776, x, z) * 181
  const flowers = alien ? makeColony('flower') : undefined
  const curtains = alien ? makeColony('roots') : undefined
  const spores = alien ? makeColony('spore') : undefined
  const blossom = (x: number, z: number) =>
    hash(Math.round(x * 16), Math.round(z * 16), region.seed + 88) / 4294967296 < 0.38
  const undergrowth = batch('meadow', cards(true), env.herbs, false)
  const { heights, trees, cover, seed } = region
  const underside = region.keel ? hangingSites(seed, original, region.keel) : undefined
  // Keep scatter generation independent of edited canopy shade.
  const originalShade = new Uint8Array(SIZE * SIZE)
  for (let i = 0; i < originalShade.length; i++) originalShade[i] = cover[i * 4 + 2]
  const n = noise(seed + 163)
  const fine = refinements.get(heights),
    mine = mines.get(heights)
  function unsupported(x: number, z: number) {
    return !!mine?.columns.has(column(x, z)) && mine.value(x, ground(heights, x, z) - 0.22, z) > 0
  }
  const treeY = (x: number, z: number, h: number) => {
    if (landscape.removed.has(featureId('Trees', x, z))) return -5000
    const y = ground(heights, x, z)
    if (
      (fine?.topology || mine?.columns.size) &&
      (y < 2.4 || !fitsEdit(heights, 'Trees', x, z, y, rootRadius(h), unsupported))
    )
      return -5000
    return y
  }
  let hiddenTrees = 0
  const far = new Float32Array((trees.length / 5) * 16)
  const coverAt = (x: number, z: number) =>
    4 * (Math.round((x + HALF) / STEP) + Math.round((z + HALF) / STEP) * SIZE)
  const grove = new Map<number, number[]>()
  for (let i = 0, k = 0; i < trees.length; i += 5, k += 16) {
    const x = trees[i],
      z = trees[i + 2],
      h = trees[i + 3]
    const id = Math.floor(x / 64) + Math.floor(z / 64) * 128
    if (!grove.has(id)) grove.set(id, [])
    grove.get(id)!.push(i)
    far[k] = far[k + 5] = far[k + 10] = h
    if (alien) far[k + 3] = canopyReach(h)
    far[k + 7] = treeVariant(x, z)
    far[k + 12] = x
    far[k + 13] = trees[i + 1] = treeY(x, z, h)
    if (trees[i + 1] < -100) {
      far[k + 5] = 0
      hiddenTrees++
    }
    far[k + 14] = z
    far[k + 15] = 1
  }
  // Recompute only touched crown footprints. Ground cover uses the original
  // shade above so removal never shifts random samples downstream.
  function crowns(b: Bounds) {
    const x0 = Math.max(0, Math.floor((b.x0 + HALF) / 4) - 3),
      x1 = Math.min(SIZE - 1, Math.ceil((b.x1 + HALF) / 4) + 3)
    const z0 = Math.max(0, Math.floor((b.z0 + HALF) / 4) - 3),
      z1 = Math.min(SIZE - 1, Math.ceil((b.z1 + HALF) / 4) + 3)
    for (let j = z0; j <= z1; j++) for (let i = x0; i <= x1; i++) cover[(i + SIZE * j) * 4 + 2] = 0
    for (let j = Math.floor((b.z0 - 32) / 64); j <= (b.z1 + 32) / 64; j++)
      for (let l = Math.floor((b.x0 - 32) / 64); l <= (b.x1 + 32) / 64; l++)
        for (const n of grove.get(l + j * 128) ?? []) {
          if (trees[n + 1] < -100) continue
          const u = (trees[n] + HALF) / 4,
            v = (trees[n + 2] + HALF) / 4,
            h = trees[n + 3]
          for (let z = Math.max(z0, Math.floor(v) - 2); z <= Math.min(z1, Math.floor(v) + 2); z++)
            for (let x = Math.max(x0, Math.floor(u) - 2); x <= Math.min(x1, Math.floor(u) + 2); x++) {
              const k = (x + SIZE * z) * 4 + 2
              cover[k] = Math.max(cover[k], 230 * (1 - (((u - x) ** 2 + (v - z) ** 2) * 16.2) / (h * h)))
            }
        }
  }
  if (hiddenTrees) crowns({ x0: -HALF, x1: HALF, z0: -HALF, z1: HALF })
  canopy(far)
  let targets: Feature[] | undefined
  function features() {
    if (targets) return targets
    if (!Number.isFinite(lastX)) return []
    const result: Feature[] = [...exposed]
    const px = lastX * 16 + 8,
      pz = lastZ * 16 + 8
    for (let j = Math.floor((pz - 80) / 64); j <= (pz + 80) / 64; j++)
      for (let l = Math.floor((px - 80) / 64); l <= (px + 80) / 64; l++)
        for (const n of grove.get(l + j * 128) ?? []) {
          const x = trees[n],
            y = trees[n + 1],
            z = trees[n + 2],
            h = trees[n + 3]
          if (y > -100)
            result.push({ x, y, z, kind: 'Trees', radius: h * 0.017, height: h, angle: trees[n + 4] * 6.28 })
        }
    for (const { projected } of cells.values()) {
      if (!projected) continue
      for (const batch of [projected.rock, projected.herbs]) {
        const rock = batch === projected.rock
        for (let i = 0; i < batch.length; i += 16) {
          if (!rock && batch[i + 7] !== 4) continue
          result.push({
            x: batch[i + 12],
            y: batch[i + 13],
            z: batch[i + 14],
            kind: rock ? 'Rocks' : 'Shrubs',
            radius: Math.hypot(batch[i], batch[i + 2]) * (rock ? 1 : 0.5),
            height: batch[i + 5],
            angle: Math.atan2(batch[i + 2], batch[i]),
          })
        }
      }
    }
    return (targets = result)
  }
  function forest(p: Vector3, radius: number) {
    // From a 16 m cell corner with a possible 12 m vertical change,
    // the eye can travel 25.62 m before the next candidate rebuild.
    const search = Math.max(64, radius + (alien ? 86 : 0))
    env.stands.setVector3('detailOrigin', alien ? p : p.clone()).setFloat('detailRadius', radius)
    const detail: number[][] = variants.map(() => [])
    const near: number[][] = variants.map(() => []),
      outer: number[][] = variants.map(() => [])
    for (let j = Math.floor((p.z - search) / 64); j <= (p.z + search) / 64; j++) {
      for (let l = Math.floor((p.x - search) / 64); l <= (p.x + search) / 64; l++) {
        for (const i of grove.get(l + j * 128) ?? []) {
          const x = trees[i],
            y = trees[i + 1],
            z = trees[i + 2],
            h = trees[i + 3],
            v = trees[i + 4]
          if (y < -100) continue
          // Keep landing sensors independent of the visual tree LOD and camera altitude.
          const horizontal = (x - p.x) ** 2 + (z - p.z) ** 2
          if (horizontal < 64 * 64) contacts.add({ x, y, z, height: h, radius: 0.015 * h, trunk: true })
          const d2 = horizontal + (y - p.y) ** 2
          const extra = far[(i / 5) * 16 + 3]
          if (d2 >= (radius + extra + (alien ? 26 : 0)) ** 2) continue
          const variant = far[(i / 5) * 16 + 7]
          const row = detail[variant]
          transform(row, x, y, z, h, h, h, v * 6.28, variant)
          row[row.length - 13] = extra
          if (alien && d2 < radius * radius) {
            const into = d2 < 48 * 48 ? near[variant] : outer[variant]
            for (let k = row.length - 16; k < row.length; k++) into.push(row[k])
          }
        }
      }
    }
    if (groves)
      groves.forEach(({ view, near: a, outer: b }, i) => {
        view.stage(detail[i])
        a(near[i])
        b(outer[i])
      })
    else detailed.forEach((apply, i) => apply(detail[i]))
    return detail
  }

  // Preserve the original exclusion circles even where a stone is now
  // smaller or hidden, so shrubs don't appear on previously cleared sites.
  function intersectsStone(circles: number[], x: number, z: number, pad: number) {
    for (let i = 0; i < circles.length; i += 3) {
      if ((circles[i] - x) ** 2 + (circles[i + 1] - z) ** 2 < (circles[i + 2] + pad) ** 2) return true
    }
    return false
  }

  // Cache small cells of deterministic scatter as the observer crosses boundaries.
  type Scatter = { herbs: number[]; rock: number[] }
  type Cell = { base: Scatter; projected?: Scatter; blades?: Float32Array; shrubEnd?: number }
  const cells = new Map<string, Cell>()
  // A small fringe of deterministic, unprojected cells. Never expose
  // speculative cells to the brush, collision system or landing sensors.
  const fringe = new Map<string, Scatter>()
  const ahead: { x: number; z: number; rank: number }[] = []
  function prefetch(density: number) {
    const start = performance.now()
    while (ahead.length) {
      const { x, z } = ahead.pop()!
      const key = x + ',' + z
      if (!fringe.has(key)) fringe.set(key, scatter(x, z, density))
      if (fringe.size > 72) fringe.delete(fringe.keys().next().value!)
      if (performance.now() - start > 0.65) break
    }
  }
  function scatter(cx: number, cz: number, density: number) {
    const nearbyTraces = region.formation?.traces?.filter(
      (t) => t.kind !== 'monitor' && Math.abs(t.x - cx * 16 - 8) < 50 && Math.abs(t.z - cz * 16 - 8) < 50,
    )
    const herbs: number[] = [],
      circles: number[] = [],
      rock: number[] = []
    const rng = random(hash(cx, cz, seed))
    for (let i = 0; i < 80; i++) {
      const x = (cx + rng()) * 16,
        z = (cz + rng()) * 16
      const y = ground(original, x, z),
        grade = slope(original, x, z)
      if (y < -1 || y > 900 || (alien && cover[coverAt(x, z) + 1] === 255)) continue
      const patch = n(x / 32, z / 32) + 0.34 * n(x / 8, z / 8)
      if (i < 20 && (grade > 0.38 || y < 2.9 || patch > 0.06 || rng() < 0.24)) {
        const w =
          (0.075 + rng() ** 4 * (0.45 + Math.min(grade, 1.6) * 1.39 + Math.max(0, patch) * 1.65)) *
          smooth(0, 11, Math.hypot(x - START.x, z - START.z))
        // Consume the original three draws even on rejected cliff faces.
        const h = w * (0.62 + rng() * 0.7),
          d = w * (0.69 + rng() * 0.7),
          angle = rng() * 6.28
        if (w > 0.36) circles.push(x, z, w)
        if (grade >= limits.Rocks || w < 0.02) continue
        const g = siteGrade(original, x, z, grade)
        const form = landform(original, x, z, y)
        if (chance(seed, x, z) >= stoneWeight(g, form, y)) continue
        // Bury the downhill edge more deeply on steep ground. Keep the
        // exposed profile low except on sheltered debris fans.
        const incline = smooth(0.19, limits.Rocks, g)
        const size = 1 - 0.46 * incline * (1 - smooth(0.1, 0.65, -form))
        if (!supported(original, x, z, y, Math.max(w, d) * size * 0.75, limits.Rocks)) continue
        transform(rock, x, y - size * w * (0.18 + 0.19 * incline), z, w * size, h * size, d * size, angle)
      } else if (y > 1.8 && y < 376 && grade < 0.72 && patch > 0.24 && i < 40) {
        const h = 0.32 + 1.01 * rng()
        const angle = rng() * 6.28
        if (
          chance(seed, x, z) < scrubWeight(siteGrade(original, x, z, grade), y, true) &&
          supported(original, x, z, y, h * 0.45, limits.Shrubs) &&
          !intersectsStone(circles, x, z, h * 0.59)
        )
          transform(herbs, x, y - 0.075, z, h * 1.75, h, h * 1.75, angle, 4)
      }
    }
    // Collect loose scree in pockets on bare terraces. A separate stream
    // keeps the old island scatter stable even across mixed boundary cells.
    if (region.keel && cover[coverAt(cx * 16 + 8, cz * 16 + 8) + 1] === 255) {
      const rubble = random(hash(cx, cz, seed + 6228))
      for (let j = 0; j < 9; j++) {
        const u = (cx + rubble()) * 16,
          v = (cz + rubble()) * 16
        if (n(u / 21, v / 21) < -0.11) continue
        for (let k = 0; k < 7; k++) {
          const x = u + (rubble() - 0.5) * 5,
            z = v + (rubble() - 0.5) * 5
          if (Math.floor(x / 16) !== cx || Math.floor(z / 16) !== cz) continue
          const y = ground(original, x, z)
          if (y < 1 || cover[coverAt(x, z) + 1] !== 255 || y - ground(region.keel, x, z) < 1) continue
          const grade = siteGrade(original, x, z)
          if (grade >= limits.Rocks) continue
          const w = (0.049 + rubble() ** 3 * (0.27 + 0.42 * grade)) * (k === 0 ? 1.27 : 0.71)
          if (!supported(original, x, z, y, w, limits.Rocks)) continue
          transform(
            rock,
            x,
            y - w * 0.16,
            z,
            w,
            w * (0.47 + 0.45 * rubble()),
            w * (0.7 + 0.48 * rubble()),
            rubble() * 6.28,
          )
        }
      }
    }
    const grassRng = random(hash(cx, cz, seed + 7))
    const gradient = { slope2: 0 }
    for (let i = 0; i < 1024 * density; i++) {
      const x = (cx + grassRng()) * 16,
        z = (cz + grassRng()) * 16
      const y = ground(original, x, z, gradient)
      if (y < 1.67 || y > 420) continue
      if (alien && cover[coverAt(x, z) + 1] === 255) continue
      const mask = coverAt(x, z),
        shade = originalShade[mask / 4] / 255
      const patch = n(x / 12, z / 14) + 0.44 * n(x / 4, z / 4)
      if (grassRng() > 0.89 + patch * 0.33 - shade * 0.59 || slope(original, x, z) > 0.52) continue
      const flower = n(x / 6 + 132, z / 5)
      const kind = Math.abs(flower) > 0.43 && grassRng() < 0.21 ? (flower > 0 ? 2 : 3) : patch < -0.14 ? 1 : 0
      const height = (0.21 + grassRng() * 0.39 + patch * 0.11 + (kind >= 2 ? 0.21 : 0)) * smooth(1.6, 3.2, y)
      const angle = grassRng() * 6.28
      if (chance(seed, x, z) >= scrubWeight(Math.sqrt(gradient.slope2), y, false)) continue
      const k = cellAt(x, z)
      const bio = region.habitats?.data
      if (bio && bio[k + 1] > 0 && chance(seed + 256, x, z) < (0.71 * bio[k + 1]) / 255) continue
      const size = bio ? height * (1 - bio[k + 2] / 640 - bio[k + 1] / 980) : height
      if (kind < 2 || !intersectsStone(circles, x, z, 0.23))
        transform(herbs, x, y - 0.03, z, size * 2.09, size, size * 2.09, angle, kind)
    }
    // Keep the launch area and two natural landing clearings free of large obstacles.
    for (const batch of [herbs, rock]) {
      let write = 0
      for (let i = 0; i < batch.length; i += 16) {
        const x = batch[i + 12],
          z = batch[i + 14]
        const bay = glasshouse
        if (bay && batch === herbs && Math.abs(x - bay.x) < 9 && Math.abs(z - bay.z) < 9) {
          const { a, c } = bay.local(x, z)
          if (Math.abs(a) < 3.5 && c > -6.6 && c < -1.4) batch[i + 5] *= 0.48
        }
        // Leave the broken approach overgrown and keep intact paving clear.
        if (
          nearbyTraces?.length &&
          nearbyTraces.some((t) => {
            const a = (x - t.x) * t.dz - (z - t.z) * t.dx,
              c = (x - t.x) * t.dx + (z - t.z) * t.dz
            if (t.kind === 'road' || t.kind === 'across') {
              const side = t.kind === 'road' ? 1 : -1
              return (
                (Math.abs(a) < 3.42 && c >= -21 && c < 3) ||
                (Math.abs(a - 7.4 * side) < 3.6 && c >= -11 && c <= 2)
              )
            }
            if (t.kind === 'observatory') return Math.abs(a + 2) < 3.8 && Math.abs(c + 1) < 2.5
            if (t.kind === 'studio') return Math.abs(a + 2.04) < 1.15 && Math.abs(c + 4) < 0.79
            if (t.kind === 'rail')
              return (
                (Math.abs(a) < 1.9 && c > -18 && c < -10) || (Math.abs(a - 4.9) < 3 && Math.abs(c + 8) < 1)
              )
            return (
              Math.abs(a) < 2.3 &&
              Math.abs(c) < 1.9 &&
              ['shelter', 'vault', 'control', 'settlement', 'atlas'].includes(t.kind)
            )
          })
        )
          continue
        const apron = region.keel ? rimApron : APRON
        const near = Math.hypot(x - apron.x, z - apron.z)
        if (alien && near < 13) {
          if (batch === rock || near < 6.5) continue
          if (batch[i + 7] === 4 && near < 9) continue
          batch[i + 5] *= smooth(6.5, 9, near)
        }
        const meadow = region.formation
          ? Math.min(
              Math.hypot(x - region.formation.landing[0].x, z - region.formation.landing[0].z),
              Math.hypot(x - region.formation.landing[1].x, z - region.formation.landing[1].z),
            )
          : Math.min(Math.hypot(x - 771, z + 162), Math.hypot(x + 646, z + 815))
        if (batch === rock || batch[i + 7] === 4) {
          let hidden = !!region.formation?.portals.some((p) => Math.hypot(x - p.x, z - p.z) < 46)
          if (contacts.structures)
            for (const e of contacts.structures.scenery(x, z, 0)) {
              if (
                Math.hypot(x - e.x, z - e.z) < 21 ||
                (e.sample && Math.hypot(x - e.sample.x, z - e.sample.z) < 4.5)
              ) {
                hidden = true
                break
              }
            }
          if (hidden) continue
          if (near < 9 || meadow < 56) continue
        } else if (near < 6 || meadow < 56) {
          batch[i + 5] *= near < 6 ? 0.31 : 0.6
        }
        if (mask && Math.hypot(x - mask.x, z - mask.z) < mask.r) continue
        if (write !== i) batch.copyWithin(write, i, i + 16)
        write += 16
      }
      batch.length = write
    }
    return { herbs, rock }
  }
  // Retain the original scatter for each resident cell. A brush pass only
  // changes projection, never random placement, size or rotation.
  function project(base: Scatter, cx: number, cz: number) {
    const page = cx + 128 + (cz + 128) * 256
    let affected = landscape.cleared.has(page)
    const painted =
      landscape.pages.size > 0 &&
      [page, page + 1, page + 256, page + 257].some((id) => landscape.pages.has(id))
    affected ||= painted
    // The support ring can reach across a streaming cell boundary.
    for (let i = -4; i <= 16; i += 4)
      for (let j = -4; j <= 16; j += 4) if (fine?.refined(cx * 16 + i, cz * 16 + j)) affected = true
    if (mine?.columns.size)
      for (let i = -8; i <= 16; i += 8)
        for (let j = -8; j <= 16; j += 8)
          if (mine.columns.has(column(cx * 16 + i, cz * 16 + j))) affected = true
    if (!affected) return base
    const result: Scatter = { herbs: [], rock: [] },
      gradient = { slope2: 0 }
    for (const kind of ['herbs', 'rock'] as const) {
      const batch = base[kind],
        target = result[kind]
      for (let i = 0; i < batch.length; i += 16) {
        const x = batch[i + 12],
          z = batch[i + 14]
        const grass = kind === 'herbs' && batch[i + 7] !== 4
        if (
          grass &&
          painted &&
          landscape.cover(x, z) > hash(Math.floor(x * 512), Math.floor(z * 512), seed) / 4294967296
        )
          continue
        if (!grass && landscape.removed.has(featureId(kind === 'rock' ? 'Rocks' : 'Shrubs', x, z))) continue
        let delta = 0
        if (!grass) {
          const radius =
            kind === 'rock'
              ? 0.75 * Math.max(Math.hypot(batch[i], batch[i + 2]), Math.hypot(batch[i + 8], batch[i + 10]))
              : batch[i + 5] * 0.45
          const y = ground(heights, x, z)
          if (
            y < (kind === 'rock' ? -1 : 1.4) ||
            !fitsEdit(heights, kind === 'rock' ? 'Rocks' : 'Shrubs', x, z, y, radius, unsupported)
          )
            continue
          delta = y - ground(original, x, z)
        } else if (unsupported(x, z)) continue
        else if (fine?.refined(x, z)) {
          const y = fine.sample(x, z, gradient)
          if (y < 1.4 || gradient.slope2 >= limits.Grass ** 2) continue
          delta = y - ground(original, x, z)
        }
        for (let k = i; k < i + 16; k++) target.push(batch[k])
        target[target.length - 3] += delta
      }
    }
    return result
  }
  let meadow = new Float32Array(0)
  let used = 0
  function appendHerbs(
    target: number[],
    cell: Cell,
    cx: number,
    cz: number,
    shrubs: boolean,
    grass: boolean,
  ) {
    const herbs = cell.projected!.herbs
    // Grass dominates the matrix stream. Pack it once per projected
    // cell, keeping the low-count shrub prefix for species classification.
    if (!cell.blades) {
      let boundary = 0
      while (boundary < herbs.length && herbs[boundary + 7] === 4) boundary += 16
      cell.shrubEnd = boundary
      const packed = new Float32Array(herbs.length - boundary)
      for (let i = 0; i < packed.length; i++) packed[i] = herbs[boundary + i]
      cell.blades = packed
    }
    const end = cell.shrubEnd!
    const blades = cell.blades
    if (grass && meadow.length < used + blades.length) {
      const next = new Float32Array(Math.max(16384, meadow.length * 2, used + blades.length))
      next.set(meadow)
      meadow = next
    }
    if (contacts.structures?.entries.size) {
      const decks = [...contacts.structures.near(cx * 16 + 8, cz * 16 + 8, 9)].flatMap((e) =>
        e.boxes.filter((b) => (b.axes ?? b).w >= 1.9 && (b.axes ?? b).d >= 1.9),
      )
      if (decks.length) {
        for (let i = shrubs ? 0 : end; i < (grass ? herbs.length : end); i += 16) {
          const x = herbs[i + 12],
            y = herbs[i + 13],
            z = herbs[i + 14]
          if (decks.some((b) => Math.abs(y - b.y) < 1.45 && covers(b, x, z, 0.14))) continue
          if (i < end) for (let j = 0; j < 16; j++) target.push(herbs[i + j])
          else for (let j = 0; j < 16; j++) meadow[used++] = herbs[i + j]
        }
        return
      }
    }
    if (shrubs) for (let i = 0; i < end; i++) target.push(herbs[i])
    if (grass) {
      meadow.set(blades, used)
      used += blades.length
    }
  }
  function occupied({ x, z, height, radius }: Feature, y: number) {
    for (const e of contacts.structures!.near(x, z, radius + 1))
      for (const b of e.boxes)
        if (b.y + b.h / 2 > y - 0.25 && b.y - b.h / 2 < y + height && covers(b, x, z, radius)) return true
    return false
  }
  let lastRevision = -1
  let lastX = Infinity,
    lastZ = Infinity,
    lastY = Infinity,
    previousDensity = 0,
    previousRange = 0,
    previousRadius = 0,
    previousGrass = 0,
    count = 0,
    depositsDrawn = 0
  function update(
    p: Vector3,
    range: number,
    density: number,
    radius = treeRadius(alien, range * 100),
    grassRange = 53,
  ) {
    const cx = Math.floor(p.x / 16),
      cz = Math.floor(p.z / 16)
    const revision = contacts.structures?.coverRevision ?? 0
    const changed =
      density !== previousDensity ||
      lastRevision !== revision ||
      range !== previousRange ||
      radius !== previousRadius ||
      grassRange !== previousGrass
    lastRevision = revision
    if (cx === lastX && cz === lastZ && Math.abs(p.y - lastY) < 12 && !changed) {
      if (ahead.length) prefetch(density)
      return false
    }
    ahead.length = 0
    if (density !== previousDensity) {
      cells.clear()
      fringe.clear()
    }
    const vx = Number.isFinite(lastX) ? cx - lastX : 0,
      vz = Number.isFinite(lastZ) ? cz - lastZ : 0
    lastX = cx
    lastZ = cz
    lastY = p.y
    previousDensity = density
    previousRange = range
    previousRadius = radius
    previousGrass = grassRange
    targets = undefined
    contacts.clear()
    const detailedTrees = forest(p, radius)
    used = 0
    const herbs: number[] = [],
      rock: number[] = []
    const active = new Set<string>()
    if (Math.abs(p.y - ground(heights, p.x, p.z)) < 155) {
      for (let z = cz - 7; z <= cz + 7; z++)
        for (let x = cx - 7; x <= cx + 7; x++) {
          const d = Math.hypot(x - cx, z - cz)
          if (x < -128 || z < -128 || x >= 128 || z >= 128 || d > 7) continue
          const key = x + ',' + z
          if (d > 5.5) {
            ahead.push({ x, z, rank: (x - cx) * vx + (z - cz) * vz - d })
            continue
          }
          active.add(key)
          const cell: Cell = cells.get(key) ?? { base: fringe.get(key) ?? scatter(x, z, density) }
          fringe.delete(key)
          cells.set(key, cell)
          const data = (cell.projected ??= project(cell.base, x, z))
          rock.push(...data.rock)
          // Allow a diagonal cell of slack as the camera moves inside its cell.
          const grass = d <= grassRange / 16 + Math.SQRT2
          if (d < 4.45 || grass) appendHerbs(herbs, cell, x, z, d < 4.45, grass)
        }
    }
    ahead.sort((a, b) => a.rank - b.rank)
    for (const [key, cell] of cells)
      if (!active.has(key)) {
        fringe.set(key, cell.base)
        cells.delete(key)
      }
    while (fringe.size > 72) fringe.delete(fringe.keys().next().value!)
    for (let i = 0; i < rock.length; i += 16) {
      const radius = Math.hypot(rock[i], rock[i + 2])
      if (radius < 0.46) continue
      contacts.add({
        x: rock[i + 12],
        y: rock[i + 13],
        z: rock[i + 14],
        height: rock[i + 5] * 0.81,
        radius,
        trunk: false,
      })
    }
    exposed.length = 0
    if (alien) {
      // The shared crystal and basalt batches also carry weathered mineral
      // nodules in existing scatter. Preserve those rocks' contact envelopes.
      const columns: number[] = [],
        crystals: number[] = [],
        farColumns: number[] = [],
        farCrystals: number[] = []
      let write = 0
      for (let i = 0; i < rock.length; i += 16) {
        const w = Math.hypot(rock[i], rock[i + 2])
        const v = hash(Math.round(rock[i + 12] * 8), Math.round(rock[i + 14] * 8), seed + 175) / 4294967296
        if (w > 0.36 && v < 0.31) {
          const into = !district && v < 0.093 ? crystals : columns
          for (let j = i; j < i + 16; j++) into.push(rock[j])
        } else {
          if (write !== i) rock.copyWithin(write, i, i + 16)
          write += 16
        }
      }
      rock.length = write
      for (const f of deposits) {
        const { x, z, radius, height, angle } = f
        const d2 = (p.x - x) ** 2 + (p.z - z) ** 2
        if ((d2 > 1090 ** 2 && height < 8) || landscape.removed.has(featureId('Rocks', x, z))) continue
        const y = ground(heights, x, z)
        if (
          (fine?.topology || mine?.columns.size) &&
          !fitsEdit(heights, 'Rocks', x, z, y, radius * 0.86, unsupported)
        )
          continue
        if (mask && Math.hypot(x - mask.x, z - mask.z) < mask.r) continue
        // Never materialize a new cluster through a pre-existing outpost.
        if (contacts.structures?.entries.size && occupied(f, y)) continue
        const detailed = d2 + (p.y - y) ** 2 < (range * Math.max(124, height * 18)) ** 2
        const into =
          f.mineral === 'crystal' ? (detailed ? crystals : farCrystals) : detailed ? columns : farColumns
        transform(into, x, y, z, radius, height, radius, angle)
        if (d2 < 105 ** 2) {
          exposed.push({ ...f, y })
          contacts.add({ x, y, z, radius, height, trunk: false, mineral: true })
        }
      }
      nearbyMinerals[0](columns)
      nearbyMinerals[1](crystals)
      distantMinerals[0](farColumns)
      distantMinerals[1](farCrystals)
      depositsDrawn = (columns.length + crystals.length + farColumns.length + farCrystals.length) / 16
    }
    stones(rock)
    if (rosettes && flowers && curtains && spores && underside && sedges) {
      const fans: number[] = [],
        blades: number[] = [],
        cups: number[] = [],
        crowns: number[] = [],
        pollen: number[] = []
      const mote = (x: number, y: number, z: number, k: number) => {
        const rng = random(hash(Math.round(x * 32), Math.round(z * 32), seed + k))
        const w = 0.071 + 0.126 * rng()
        transform(pollen, x + 3 * rng() - 1.5, y + 3.1 * rng(), z + 3 * rng() - 1.5, w, w, w, 0, 7)
      }
      // Lantern crowns shed isolated pockets of airborne pollen.
      if (p.y > 0 && p.y < 55)
        for (const batch of detailedTrees) {
          for (let i = 0; i < batch.length; i += 16) {
            const x = batch[i + 12],
              y = batch[i + 13],
              z = batch[i + 14],
              h = batch[i + 5]
            if (batch[i + 7] !== 3 || (p.x - x) ** 2 + (p.z - z) ** 2 > 33 ** 2) continue
            for (let k = 1; k <= 4; k++) mote(x, y + h * k * 0.12, z, k)
          }
        }
      if (p.y < 0)
        for (const f of underside(Math.floor(p.x / 12), Math.floor(p.z / 12))) {
          const { x, y, z, height: h, radius: r, angle } = f
          const anchor = y + h
          if (
            (monitor && Math.hypot(x - monitor.x, z - monitor.z) < 6 + r) ||
            Math.hypot(x - p.x, y - p.y, z - p.z) > 113 ||
            landscape.removed.has(featureId('Shrubs', x, z, true))
          )
            continue
          if (mine?.columns.size && mine.value(x, anchor + 0.32, z) > 0) continue
          if (contacts.structures?.entries.size && occupied(f, y)) continue
          exposed.push(f)
          transform(crowns, x, anchor, z, r * 1.56, h, r * 1.56, angle, 5)
          for (let k = 0; k < 4; k++) mote(x, y + k, z, k)
        }
      let write = 0
      for (let i = 0; i < herbs.length; i += 16) {
        if (herbs[i + 7] === 4) {
          const x = herbs[i + 12],
            y = herbs[i + 13],
            z = herbs[i + 14]
          const glass = glassAt(x, z)
          const flower = !glass && blossom(x, z)
          const into = glass ? blades : flower ? cups : fans
          for (let j = i; j < i + 16; j++) into.push(herbs[j])
          if (glass) into[into.length - 9] = 8
          if (flower) {
            into[into.length - 9] = 6
            if ((x - p.x) ** 2 + (z - p.z) ** 2 < 44 ** 2) mote(x, y, z, 3)
          }
        } else {
          if (write !== i) herbs.copyWithin(write, i, i + 16)
          write += 16
        }
      }
      rosettes(fans)
      sedges(blades)
      flowers(cups)
      curtains(crowns)
      spores(pollen)
      herbs.length = write
      count = (fans.length + blades.length + cups.length + crowns.length + pollen.length) / 16
    } else count = 0
    // Legacy shrubs share the meadow material. Alien shrubs were moved
    // into their own batches above.
    if (used + herbs.length > meadow.length) {
      const next = new Float32Array(used + herbs.length)
      next.set(meadow)
      meadow = next
    }
    meadow.set(herbs, used)
    used += herbs.length
    undergrowth(meadow.subarray(0, used))
    count += depositsDrawn + (rock.length + used) / 16 + trees.length / 5 - hiddenTrees
    return true
  }
  let dirty = false,
    mask: { x: number; z: number; r: number } | undefined
  function invalidate(b: Bounds, commit: boolean, treesChanged = true) {
    if (treesChanged) {
      for (let j = Math.floor((b.z0 - 4) / 64); j <= (b.z1 + 4) / 64; j++)
        for (let l = Math.floor((b.x0 - 4) / 64); l <= (b.x1 + 4) / 64; l++)
          for (const i of grove.get(l + j * 128) ?? []) {
            const x = trees[i],
              z = trees[i + 2]
            if (x < b.x0 - 4 || x > b.x1 + 4 || z < b.z0 - 4 || z > b.z1 + 4) continue
            const wasHidden = trees[i + 1] < -100
            far[(i / 5) * 16 + 13] = trees[i + 1] = treeY(x, z, trees[i + 3])
            hiddenTrees += Number(trees[i + 1] < -100) - Number(wasHidden)
            far[(i / 5) * 16 + 5] = trees[i + 1] < -100 ? 0 : trees[i + 3]
            dirty = true
          }
      if (commit && dirty) {
        canopy(far)
        crowns(b)
        dirty = false
      }
    }
    for (let z = Math.floor((b.z0 - 4) / 16); z <= (b.z1 + 4) / 16; z++)
      for (let x = Math.floor((b.x0 - 4) / 16); x <= (b.x1 + 4) / 16; x++) {
        const cell = cells.get(x + ',' + z)
        if (cell) {
          cell.projected = undefined
          cell.blades = undefined
        }
      }
    lastX = Infinity
  }
  // Animate a bounded number of visual trunks independently of collision.
  const fallen = variants.map((model, i) =>
    batch('felled ' + (alien ? species[i] : 'spruce ' + i), model, env.trees, true, true),
  )
  const falling: { f: Feature; age: number; yaw: number; impact: number }[] = []
  function fall(f: Feature, yaw: number) {
    if (falling.length >= 18) falling.shift()
    const reach = f.height * 0.8
    const slope = ground(heights, f.x + Math.sin(yaw) * reach, f.z + Math.cos(yaw) * reach) - f.y
    const impact = 1.51 - Math.max(-0.55, Math.min(0.55, Math.atan2(slope, reach)))
    falling.push({ f, age: 0, yaw, impact })
  }
  function animate(dt: number) {
    if (!falling.length) return
    env.refreshShadows()
    const out: number[][] = variants.map(() => [])
    for (let i = falling.length - 1; i >= 0; i--) {
      const item = falling[i],
        { f, yaw } = item
      item.age += dt
      if (item.age >= 2.1 || !landscape.removed.has(featureId('Trees', f.x, f.z))) {
        falling.splice(i, 1)
        continue
      }
      const t = Math.min(1, item.age / 1.4)
      const tilt =
        item.impact * t * t -
        0.08 * Math.sin(Math.max(0, item.age - 1.4) * 16) * Math.exp(-Math.max(0, item.age - 1.4) * 6)
      const s = Math.sin(tilt),
        c = Math.cos(tilt),
        a = Math.sin(yaw),
        b = Math.cos(yaw),
        h = f.height
      const sink = smooth(1.48, 2.1, item.age)
      // Preserve the generated model and its original yaw as it pivots around its root.
      const u = Math.cos(yaw + f.angle),
        v = Math.sin(yaw + f.angle)
      out[treeVariant(f.x, f.z)].push(
        h * (b * u + a * c * v),
        -h * s * v,
        h * (b * c * v - a * u),
        0,
        h * a * s,
        h * c,
        h * b * s,
        treeVariant(f.x, f.z),
        h * (a * c * u - b * v),
        -h * s * u,
        h * (a * v + b * c * u),
        0,
        f.x,
        f.y - sink * h * 0.46,
        f.z,
        1,
      )
    }
    fallen.forEach((draw, i) => draw(out[i]))
  }
  fallen.forEach((draw) => draw([]))
  return {
    features,
    get streaming() {
      return { active: cells.size, fringe: fringe.size, meadowBytes: meadow.byteLength }
    },
    draw(p: Vector3, reflection?: Plane[]) {
      if (groves) for (const grove of groves) grove.view.draw(p, previousRadius, env.viewPlanes, reflection)
    },
    crown: alien ? (f: Feature) => crownProfiles[treeVariant(f.x, f.z)] : undefined,
    nameOf(f: Feature) {
      if (f.kind === 'Rocks')
        return f.mineral === 'crystal' ? 'crystal fan' : f.mineral === 'basalt' ? 'basalt columns' : 'rock'
      if (f.kind === 'Shrubs')
        return !alien
          ? 'shrub'
          : f.hanging
            ? 'hanging grove'
            : glassAt(f.x, f.z)
              ? 'glass sedge'
              : blossom(f.x, f.z)
                ? 'star bloom'
                : 'fan rosette'
      return alien ? species[treeVariant(f.x, f.z)] : 'spruce'
    },
    fall,
    animate,
    update,
    invalidate,
    clearBore(area?: typeof mask) {
      mask = area
      cells.clear()
      fringe.clear()
      ahead.length = 0
      lastX = Infinity
    },
    wooded(x: number, z: number, r: number) {
      for (let j = Math.floor((z - r) / 64); j <= (z + r) / 64; j++)
        for (let l = Math.floor((x - r) / 64); l <= (x + r) / 64; l++)
          for (const i of grove.get(l + j * 128) ?? [])
            if (trees[i + 1] > -100 && Math.hypot(trees[i] - x, trees[i + 2] - z) < r) return true
      return false
    },
    get count() {
      return count
    },
  }
}
