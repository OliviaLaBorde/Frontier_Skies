import { mines, column, width } from '../terraform/mine.ts'
import type {
  HavokPhysicsWithBindings as HK,
  HP_BodyId,
  HP_ShapeId,
  Vector3,
  Quaternion,
} from '@babylonjs/havok'
import { marking } from '../build/infrastructure/kit.ts'
import type { Structures } from '../build/structures.ts'
import { tileData } from '../world/mesh.ts'
import { HALF } from '../world/field.ts'
import { DT } from '../sim/explorer.ts'

export type Chassis = {
  mass: number
  gear: number
  track: number
  wheelbase: number
  span: number
  podZ: number
}
export type Motion = {
  x: number
  y: number
  z: number
  vx: number
  vy: number
  vz: number
  yaw: number
  pitch: number
  roll: number
}

function attitude(s: Motion, out: Quaternion) {
  const a = s.yaw * 0.5,
    b = s.pitch * 0.5,
    c = s.roll * 0.5
  const sy = Math.sin(a),
    cy = Math.cos(a),
    sp = Math.sin(b),
    cp = Math.cos(b),
    sr = Math.sin(c),
    cr = Math.cos(c)
  out[0] = cy * sp * cr + sy * cp * sr
  out[1] = sy * cp * cr - cy * sp * sr
  out[2] = cy * cp * sr - sy * sp * cr
  out[3] = cy * cp * cr + sy * sp * sr
}

export function flightBody(hk: HK, heights: Float32Array, config: Chassis) {
  const world = hk.HP_World_Create()[1]
  hk.HP_World_SetGravity(world, [0, -9.81, 0])
  hk.HP_World_SetIdealStepTime(world, DT)
  hk.HP_World_SetSpeedLimit(world, 130, 8)
  const craft = hk.HP_Body_Create()[1],
    hull = hk.HP_Shape_CreateContainer()[1],
    parts: HP_ShapeId[] = []
  const ident: Quaternion = [0, 0, 0, 1]
  function attach(shape: HP_ShapeId, center: Vector3) {
    parts.push(shape)
    hk.HP_Shape_AddChild(hull, shape, [center, ident, [1, 1, 1]])
  }
  attach(hk.HP_Shape_CreateCapsule([0, 0, -2.32], [0, 0, 2.52], 0.89)[1], [0, 0, 0])
  for (const side of [-1, 1]) {
    attach(hk.HP_Shape_CreateCapsule([0, 0, -config.wheelbase], [0, 0, config.wheelbase], 0.11)[1], [
      side * config.track,
      0.11 - config.gear,
      0,
    ])
    for (const end of [-1, 1])
      attach(hk.HP_Shape_CreateCylinder([0, -0.27, 0], [0, 0.27, 0], 1.24)[1], [
        side * config.span,
        0.14,
        end * config.podZ,
      ])
  }
  hk.HP_Body_SetShape(craft, hull)
  hk.HP_Body_SetMotionType(craft, hk.MotionType.DYNAMIC)
  hk.HP_Body_SetMassProperties(craft, [[0, 0, 0], config.mass, [4800, 7700, 5200], ident])
  hk.HP_Body_SetActivationControl(craft, hk.ActivationControl.ALWAYS_ACTIVE)
  hk.HP_World_AddBody(world, craft, false)
  // One continuous mesh under the skids. A 32 m stride and 25 m
  // hysteresis leave >=23 m to the nearest internal edge, even on a
  // diagonal. Speed is capped at 130 m/s (<1.45 m per physics step).
  const span = 96
  let tile: HP_BodyId | undefined,
    shape: HP_ShapeId | undefined,
    ox = Infinity,
    oz = Infinity
  function clearTile() {
    if (tile) {
      hk.HP_World_RemoveBody(world, tile)
      hk.HP_Body_Release(tile)
      tile = undefined
    }
    if (shape) {
      hk.HP_Shape_Release(shape)
      shape = undefined
    }
  }
  const start = (c: number) => Math.max(-HALF, Math.min(HALF - span, c - span / 2))
  function terrain(px: number, pz: number) {
    if (Math.abs(px - ox) < 25 && Math.abs(pz - oz) < 25) return
    ox = Math.round(px / 32) * 32
    oz = Math.round(pz / 32) * 32
    const x = start(ox),
      z = start(oz)
    const mine = mines.get(heights)
    const { positions, indices } = tileData(
      heights,
      x,
      z,
      0,
      span,
      undefined,
      mine?.installed.size ? mine.skips : undefined,
      mine?.installed.size ? mine.skipsKeel : undefined,
      false, // no shading normals in collision data
    )
    if (mine?.installed.size)
      for (let u = x; u < x + span; u += width)
        for (let v = z; v < z + span; v += width) {
          const patch = mine.installed.get(column(u, v))
          if (!patch) continue
          const offset = positions.length / 3
          for (const value of patch.positions) positions.push(value)
          for (const i of patch.indices) indices.push(i + offset)
        }
    clearTile()
    if (!indices.length) return
    const v = hk._malloc(positions.length * 4),
      t = hk._malloc(indices.length * 4)
    hk.HEAPF32.set(positions, v >> 2)
    // Havok uses the reverse triangle winding from the Babylon land mesh.
    for (let i = 0; i < indices.length; i += 3) {
      const j = (t >> 2) + i
      hk.HEAPU32[j] = indices[i]
      hk.HEAPU32[j + 1] = indices[i + 2]
      hk.HEAPU32[j + 2] = indices[i + 1]
    }
    shape = hk.HP_Shape_CreateMesh(v, positions.length / 3, t, indices.length / 3)[1]
    hk._free(v)
    hk._free(t)
    tile = hk.HP_Body_Create()[1]
    hk.HP_Body_SetMotionType(tile, hk.MotionType.STATIC)
    hk.HP_Body_SetShape(tile, shape)
    hk.HP_World_AddBody(world, tile, false)
  }
  // Static proxies share their world bounds with the walk and siting queries.
  const fixed = new Map<string, { source: object; body: HP_BodyId; shape: HP_ShapeId }[]>()
  function sync(site?: Structures) {
    for (const [id, items] of fixed)
      if ((site?.entries.get(id)?.part ?? site?.features.get(id)) !== items[0].source) {
        for (const item of items) {
          hk.HP_World_RemoveBody(world, item.body)
          hk.HP_Body_Release(item.body)
          hk.HP_Shape_Release(item.shape)
        }
        fixed.delete(id)
      }
    if (!site) return
    for (const [id, entry] of [...site.entries, ...site.features])
      if (!fixed.has(id) && !('part' in entry && marking(entry.part.kind))) {
        const items = entry.boxes.map((b) => {
          const size = b.axes ?? b
          const orientation: Quaternion = b.axes
            ? [0, Math.sin(b.axes.rad / 2), 0, Math.cos(b.axes.rad / 2)]
            : ident
          const shape = hk.HP_Shape_CreateBox([0, 0, 0], orientation, [size.w, b.h, size.d])[1]
          const body = hk.HP_Body_Create()[1]
          hk.HP_Body_SetMotionType(body, hk.MotionType.STATIC)
          hk.HP_Body_SetShape(body, shape)
          hk.HP_Body_SetQTransform(body, [[b.x, b.y, b.z], ident])
          hk.HP_World_AddBody(world, body, false)
          return { source: 'part' in entry ? entry.part : entry, body, shape }
        })
        fixed.set(id, items)
      }
  }
  const pose: [Vector3, Quaternion] = [
    [0, 0, 0],
    [0, 0, 0, 1],
  ]
  const zero: Vector3 = [0, 0, 0],
    speed: Vector3 = [0, 0, 0],
    impulse: Vector3 = [0, 0, 0]
  function simulate(s: Motion, ax: number, lift: number, az: number) {
    terrain(s.x, s.z)
    // Attitude is servo controlled. Havok integrates impulses, gravity and terrain contact.
    const center = pose[0]
    center[0] = s.x
    center[1] = s.y
    center[2] = s.z
    attitude(s, pose[1])
    hk.HP_Body_SetQTransform(craft, pose)
    hk.HP_Body_SetAngularVelocity(craft, zero)
    speed[0] = s.vx
    speed[1] = s.vy
    speed[2] = s.vz
    hk.HP_Body_SetLinearVelocity(craft, speed)
    const f = config.mass * DT
    impulse[0] = ax * f
    impulse[1] = lift * f
    impulse[2] = az * f
    hk.HP_Body_ApplyImpulse(craft, center, impulse)
    hk.HP_World_Step(world, DT)
    ;[s.x, s.y, s.z] = hk.HP_Body_GetPosition(craft)[1]
    ;[s.vx, s.vy, s.vz] = hk.HP_Body_GetLinearVelocity(craft)[1]
  }
  function dispose() {
    sync()
    clearTile()
    hk.HP_World_RemoveBody(world, craft)
    hk.HP_Body_Release(craft)
    hk.HP_Shape_Release(hull)
    parts.forEach((p) => hk.HP_Shape_Release(p))
    hk.HP_World_Release(world)
  }
  return {
    simulate,
    dispose,
    sync,
    invalidateTerrain() {
      ox = oz = Infinity
    },
  }
}
export type FlightBody = ReturnType<typeof flightBody>
