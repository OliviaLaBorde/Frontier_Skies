import { mines, origin } from '../terraform/mine'
import { Mesh } from '@babylonjs/core/Meshes/mesh'
import { VertexData } from '@babylonjs/core/Meshes/mesh.vertexData'
import type { Vector3 } from '@babylonjs/core/Maths/math.vector'
import type { Scene } from '@babylonjs/core/scene'
import type { Environment } from '../render/environment'
import { HALF, STEP, TILE, geography, ground, type Region } from './field'
import { noise, smooth } from './noise'
import { overlaps, type Bounds } from '../terraform/field'
import { refinements } from './field'
import { intersectsReef } from './reefs'
import { tileData, normalAt } from './mesh'
import { gridTile, priority } from './streaming'
import type { Geometry } from '@babylonjs/core/Meshes/geometry'

function skyline(region: Region) {
  const positions: number[] = [],
    indices: number[] = [],
    normals: number[] = []
  const n = noise(region.seed + 20),
    shape = geography(region.seed)
  const stride = (2 * HALF) / STEP
  for (let j = 0; j <= 42; j++) {
    const r = HALF + 17 * j + 2.82 * j * j
    for (let i = 0; i < stride * 4; i++) {
      const side = Math.floor(i / stride),
        t = (2 * (i % stride)) / stride - 1
      const x = [t, 1, -t, -1][side] * r,
        z = [-1, t, 1, -t][side] * r
      const hill = 622 + 365 * n(x / 850, z / 876) + 166 * n(x / 288, z / 207) + 79 * n(x / 112, z / 126)
      const h = j === 0 ? ground(region.heights, x, z) : j < 16 ? shape(x, z) : hill
      positions.push(x, h + (hill - h) * smooth(1, 16, j), z)
      if (j > 0) {
        const k = j * stride * 4 + i,
          l = j * stride * 4 + ((i + 1) % (stride * 4))
        indices.push(k - stride * 4, k, l, l, l - stride * 4, k - stride * 4)
      }
    }
  }
  VertexData.ComputeNormals(positions, indices, normals)
  return { positions, indices, normals }
}

export function terrain(scene: Scene, region: Region, env: Environment) {
  const mine = mines.get(region.heights)
  const tiles: {
    x: number
    z: number
    level: number
    mesh: Mesh
    detailed: boolean
    topology: number
    reef: boolean
  }[] = []
  function apply(
    mesh: Mesh,
    data: ReturnType<typeof tileData> | NonNullable<ReturnType<typeof gridTile>>,
    dynamic = false,
  ) {
    mesh.setEnabled(data.indices.length > 0)
    if (!data.indices.length) {
      mesh.releaseSubMeshes()
      mesh.geometry?.releaseForMesh(mesh, true)
      return
    }
    const vd = new VertexData()
    Object.assign(vd, data)
    vd.applyToMesh(mesh, dynamic)
    mesh.freezeWorldMatrix()
  }
  function create(name: string) {
    const mesh = new Mesh(name, scene)
    mesh.material = env.terrain
    env.outdoors.add(mesh)
    mesh.isPickable = false
    env.register(mesh, true)
    return mesh
  }
  if (!region.keel) apply(create('outer range'), skyline(region))
  for (let z = -HALF; z < HALF; z += TILE)
    for (let x = -HALF; x < HALF; x += TILE)
      tiles.push({
        x,
        z,
        reef: !!region.reefs?.some((a) => intersectsReef(a, x, z, TILE)),
        level: -1,
        topology: -1,
        detailed: false,
        mesh: create('terrain ' + x + ',' + z),
      })
  type Tile = (typeof tiles)[number]
  // Detached buffers are still owned by the scene. Retain only ordinary
  // terrain, with limits on both payload bytes and Babylon object count.
  const cache = new Map<number, { geometry: Geometry; bytes: number }>()
  const across = (2 * HALF) / TILE
  const key = (t: Tile, level: number) => ((t.x + HALF) / TILE + ((t.z + HALF) / TILE) * across) * 4 + level
  let bytes = 0,
    hits = 0
  function take(id: number) {
    const entry = cache.get(id)
    if (!entry) return
    cache.delete(id)
    bytes -= entry.bytes
    return entry.geometry
  }
  function park(t: Tile) {
    const geometry = t.mesh.geometry
    if (!geometry || t.level < 0 || !t.mesh.isEnabled()) return
    const size = geometry.getTotalVertices() * 24 + geometry.getTotalIndices() * 2
    // Babylon retains a submesh whose old range fits inside a larger
    // buffer. Drop it so a restored finer tile draws its entire surface.
    t.mesh.releaseSubMeshes()
    geometry.releaseForMesh(t.mesh, false)
    cache.set(key(t, t.level), { geometry, bytes: size })
    bytes += size
    while (cache.size > 128 || bytes > 8 * 1024 * 1024) take(cache.keys().next().value!)!.dispose()
  }
  let hole: { x: number; z: number; size: number } | undefined
  function refresh(t: Tile) {
    for (let i = 0; i < 4; i++) take(key(t, i))?.dispose()
    const fine = refinements.get(region.heights)
    t.level = -1
    t.detailed = false
    if (mine)
      for (const [id, patch] of mine.installed) {
        if (!patch.surface && !patch.underside) continue
        const { x, z } = origin(id)
        if (x >= t.x && x < t.x + TILE && z >= t.z && z < t.z + TILE) {
          t.detailed = true
          return
        }
      }
    if (fine)
      for (let z = t.z - STEP; z <= t.z + TILE; z += STEP)
        for (let x = t.x - STEP; x <= t.x + TILE; x += STEP)
          if (fine.refined(x + 2, z + 2)) {
            t.detailed = true
            return
          }
  }
  // A held stroke usually moves the existing vertices. Rebuild index buffers
  // only when refinement cells appear/disappear or an aperture opens/closes.
  function invalidate(bounds?: Bounds, rebuild = false) {
    const h = region.heights,
      fine = refinements.get(h)
    for (const t of tiles) {
      if (bounds && !overlaps(bounds, t.x + 128, t.z + 128, 138)) continue
      if (
        region.keel ||
        rebuild ||
        !bounds ||
        !fine ||
        hole ||
        t.level !== 0 ||
        !t.detailed ||
        t.topology !== fine.topology
      ) {
        refresh(t)
        continue
      }
      const positions = t.mesh.getVerticesData('position')!,
        normals = t.mesh.getVerticesData('normal')!
      for (let i = 0; i < positions.length; i += 3) {
        const x = positions[i],
          z = positions[i + 2]
        if (!overlaps(bounds, x, z, STEP + 1)) continue
        positions[i + 1] = ground(h, x, z)
        normalAt(h, x, z, normals, i, fine)
      }
      t.mesh.updateVerticesData('position', positions, true)
      t.mesh.updateVerticesData('normal', normals)
    }
  }
  function aperture(area?: typeof hole) {
    const old = hole
    hole = area
    for (const a of [old, area])
      if (a) invalidate({ x0: a.x, z0: a.z, x1: a.x + a.size, z1: a.z + a.size }, true)
  }
  const queue: { tile: Tile; level: number; score: number; urgent: boolean; cut: boolean }[] = []
  let lastX = NaN,
    lastZ = NaN
  function update(p: Vector3, range: number, force: boolean, yaw = 0) {
    const dx = p.x - lastX,
      dz = p.z - lastZ
    lastX = p.x
    lastZ = p.z
    const travel = Math.hypot(dx, dz)
    const forwardX = travel > 0.04 ? dx / travel : Math.sin(yaw)
    const forwardZ = travel > 0.04 ? dz / travel : Math.cos(yaw)
    queue.length = 0
    for (const t of tiles) {
      const d = Math.hypot(
        Math.max(0, Math.abs(p.x - t.x - 128) - 128),
        Math.max(0, Math.abs(p.z - t.z - 128) - 128),
      )
      const cut =
        hole &&
        hole.x < t.x + TILE &&
        hole.z < t.z + TILE &&
        hole.x + hole.size > t.x &&
        hole.z + hole.size > t.z
      const level =
        t.reef || t.detailed || cut || d < 212 * range ? 0 : d < 580 * range ? 1 : d < 1280 * range ? 2 : 3
      if (t.level === level) continue
      const urgent = force || t.level < 0 || d <= 128
      const score = urgent
        ? -1
        : priority(t.x + 128 - p.x, t.z + 128 - p.z, d, forwardX, forwardZ, level < t.level)
      queue.push({ tile: t, level, score, urgent, cut: !!cut })
    }
    if (!queue.length) return 0
    queue.sort((a, b) => a.score - b.score)
    const start = performance.now()
    let built = 0
    for (const { tile: t, level, urgent, cut } of queue) {
      if (!urgent && built && (built >= 8 || performance.now() - start > 1.25)) break
      const old = take(key(t, level))
      park(t)
      if (old) {
        old.applyToMesh(t.mesh)
        t.mesh.setEnabled(true)
        hits++
      } else {
        const grid = !t.detailed && !cut && !t.reef ? gridTile(region.heights, t.x, t.z, level) : undefined
        apply(
          t.mesh,
          grid ??
            tileData(
              region.heights,
              t.x,
              t.z,
              level,
              TILE,
              cut ? hole : undefined,
              mine?.installed.size ? mine.skips : undefined,
              mine?.installed.size ? mine.skipsKeel : undefined,
            ),
          t.detailed,
        )
      }
      t.topology = refinements.get(region.heights)?.topology ?? -1
      t.level = level
      built++
    }
    return built
  }
  return {
    tiles,
    update,
    invalidate,
    aperture,
    get streaming() {
      return { hits, bytes, cached: cache.size }
    },
  }
}
