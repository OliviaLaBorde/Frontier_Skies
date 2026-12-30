import { Mesh } from '@babylonjs/core/Meshes/mesh'
import { VertexData } from '@babylonjs/core/Meshes/mesh.vertexData'
import type { Scene } from '@babylonjs/core/scene'
import type { Environment } from '../render/environment'
import type { Explorer } from '../sim/explorer'
import type { terrain } from '../world/terrain'
import type { vegetation } from '../world/vegetation'
import { ground } from '../world/field'
import { pitch, row, side, type excavate } from './volume'
import type { Target, Bounds } from './field'
export function study(
  scene: Scene,
  p: Explorer,
  env: Environment,
  land: ReturnType<typeof terrain>,
  plants: ReturnType<typeof vegetation>,
  blocked: (b: Bounds) => string,
  report: (s: string) => void,
) {
  let worker: Worker | undefined, mesh: Mesh | undefined
  let saved: (Target & { yaw: number; pitch: number; airborne: boolean }) | undefined
  let views: Array<Target & { yaw: number; pitch: number }> = []
  let current = 0,
    reading = ''
  function close() {
    worker?.terminate()
    worker = undefined
    if (mesh) {
      land.aperture()
      plants.clearBore()
      mesh.dispose()
      mesh = undefined
    }
    if (saved) {
      Object.assign(p, saved)
      p.grounded = !p.airborne
      p.stop()
      p.study = false
      saved = undefined
    }
    views = []
    reading = ''
  }
  scene.onDisposeObservable.addOnce(() => worker?.terminate())
  function inspect() {
    if (!views.length) return
    Object.assign(p, views[current])
    p.stop()
    current = (current + 1) % views.length
  }
  function open(at?: Target, yaw = p.yaw) {
    if (!at) return report('Aim at open ground within 160 m')
    const cx = Math.round(at.x / 4) * 4,
      cz = Math.round(at.z / 4) * 4
    const x = cx - side / 2,
      z = cz - side / 2
    const reason = blocked({ x0: x, z0: z, x1: x + side, z1: z + side })
    if (reason) return report(reason)
    const angle = (Math.round(yaw / (Math.PI / 2)) * Math.PI) / 2
    const dx = Math.round(Math.sin(angle)),
      dz = Math.round(Math.cos(angle))
    if (plants.wooded(cx - 7 * dx, cz - 7 * dz, 9))
      return report('Find a clearing or use the meadow study in Tab')
    const heights = Float32Array.from({ length: row * row }, (_, i) =>
      ground(p.heights, x + (i % row) * pitch, z + Math.floor(i / row) * pitch),
    )
    const highest = Math.max(...heights)
    if (Math.min(...heights) < 21 || highest - Math.min(...heights) > 24)
      return report('Use gentler ground above 21 m or try Tab')
    saved = { x: p.x, y: p.y, z: p.z, yaw: p.yaw, pitch: p.pitch, airborne: p.airborne }
    if (!p.airborne) p.toggle()
    p.stop()
    p.study = true
    reading = 'Sampling rock…'
    worker = new Worker(new URL('./volume.worker.ts', import.meta.url), { type: 'module' })
    worker.onerror = (e) => {
      e.preventDefault()
      close()
      report('Unable to load the study')
    }
    worker.onmessage = ({ data }: { data: ReturnType<typeof excavate> & { ms: number; error?: string } }) => {
      worker?.terminate()
      worker = undefined
      if (data.error) {
        close()
        report(data.error)
        return
      }
      const { positions, normals, indices, bricks, ms, start, end } = data
      mesh = new Mesh('Bore study', scene)
      const vd = new VertexData()
      Object.assign(vd, { positions, normals, indices })
      vd.applyToMesh(mesh)
      mesh.material = env.terrain
      mesh.isPickable = false
      mesh.freezeWorldMatrix()
      env.register(mesh, true)
      land.aperture({ x, z, size: side })
      plants.clearBore({ x: cx - 7 * dx, z: cz - 7 * dz, r: 8 })
      reading =
        bricks.length +
        ' bricks   ·   ' +
        indices.length / 3 +
        ' triangles   ·   ' +
        Math.round(ms) +
        ' ms worker   ·   ' +
        ((positions.byteLength + normals.byteLength + indices.byteLength + data.bytes) / 1048576).toFixed(1) +
        ' MiB grid + mesh'
      const pose = (t: number, y: number, pitch: number, yaw = angle) => ({
        x: cx + t * dx,
        z: cz + t * dz,
        y,
        yaw,
        pitch,
      })
      views = [
        pose(-19, Math.max(start + 8, highest + 4), 0.69),
        pose(-8, start - 0.35, Math.atan2(start - end, 16)),
        pose(10, end + 0.5, -Math.atan2(start - end, 20), angle + Math.PI),
      ]
      current = 0
      inspect()
    }
    worker.postMessage({ x, z, heights, dx, dz }, [heights.buffer])
  }
  return {
    open,
    close,
    inspect,
    get active() {
      return !!saved
    },
    get reading() {
      return reading
    },
  }
}
