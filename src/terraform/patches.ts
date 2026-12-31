import { Mesh } from '@babylonjs/core/Meshes/mesh'
import { VertexData } from '@babylonjs/core/Meshes/mesh.vertexData'
import type { Scene } from '@babylonjs/core/scene'
import type { Environment } from '../render/environment'
import type { terrain } from '../world/terrain'
import { empty, include, type Bounds } from './field'
import { column, origin, type Mine, type Section } from './mine'
import { meshSection } from './volume'
import { enclosures } from './enclosure'
type Job = [number, Section | undefined]
type Result = [number, ReturnType<typeof meshSection> | undefined]

// Keep each batch atomic across block borders. Coalesce newer edits while
// a worker is busy. A failed worker can finish the batch on the main thread.
export async function caveMeshes(
  scene: Scene,
  mine: Mine,
  land: ReturnType<typeof terrain>,
  env: Environment,
  collision: () => void,
) {
  let worker: Worker | undefined = new Worker(new URL('./rock.worker.ts', import.meta.url), {
    type: 'module',
  })
  const meshes = new Map<number, Mesh>(),
    queue = new Set<number>()
  let batch: Job[] = []
  const rooms = enclosures(mine)
  let initial: () => void
  const ready = new Promise<void>((resolve) => (initial = resolve))
  function install(results: Result[]) {
    rooms.invalidate()
    const bounds = empty()
    for (const [id, data] of results) {
      const previous = meshes.get(id)
      if (!data && !previous) continue
      if (
        !!mine.installed.get(id)?.surface !== !!data?.surface ||
        !!mine.installed.get(id)?.underside !== !!data?.underside
      ) {
        const { x, z } = origin(id)
        include(bounds, x, z)
        include(bounds, x + 8, z + 8)
      }
      if (!data) {
        previous?.dispose()
        mine.installed.delete(id)
        meshes.delete(id)
        continue
      }
      const mesh = previous ?? new Mesh('Excavation ' + id, scene)
      const vd = new VertexData()
      vd.positions = data.positions
      vd.normals = data.normals
      vd.indices = data.indices
      vd.applyToMesh(mesh)
      if (!previous) {
        mesh.material = env.terrain
        mesh.isPickable = false
        env.register(mesh, true)
        meshes.set(id, mesh)
      }
      mesh.freezeWorldMatrix()
      mine.installed.set(id, data)
    }
    if (bounds.x0 !== Infinity) land.invalidate(bounds, true)
    collision()
    batch = []
    flush()
  }
  function local() {
    worker?.terminate()
    worker = undefined
    install(batch.map(([id, s]) => [id, s ? meshSection(s) : undefined]))
  }
  function flush() {
    if (batch.length) return
    if (!queue.size) {
      initial()
      return
    }
    const ids = [...queue].slice(0, 32)
    batch = ids.map((id) => {
      queue.delete(id)
      return [id, mine.section(id)]
    })
    if (worker) worker.postMessage(batch)
    else local()
  }
  function update(b: Bounds) {
    if (!mine.columns.size && !mine.installed.size && !batch.length) return
    for (let x = Math.floor((b.x0 - 1) / 8) * 8; x <= b.x1 + 1; x += 8)
      for (let z = Math.floor((b.z0 - 1) / 8) * 8; z <= b.z1 + 1; z += 8) {
        const id = column(x, z)
        if (mine.columns.has(id) || mine.installed.has(id) || batch.some((a) => a[0] === id)) queue.add(id)
      }
    flush()
  }
  worker.onmessage = ({ data }: MessageEvent<Result[]>) => install(data)
  worker.onerror = (e) => {
    e.preventDefault()
    local()
  }
  scene.onDisposeObservable.addOnce(() => worker?.terminate())
  for (const id of mine.columns.keys()) queue.add(id)
  flush()
  await ready
  return {
    update,
    enclosure(p: { x: number; y: number; z: number }) {
      return batch.length || queue.size ? null : rooms.at(p.x, p.y, p.z)
    },
    get busy() {
      return !!batch.length
    },
    get remaining() {
      return queue.size + batch.length
    },
  }
}
