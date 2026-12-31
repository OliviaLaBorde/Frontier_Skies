import { mines, origin } from '../terraform/mine.ts'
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

function attitude(s: Motion): Quaternion {
  const a = s.yaw * 0.5,
    b = s.pitch * 0.5,
    c = s.roll * 0.5
  const sy = Math.sin(a),
    cy = Math.cos(a),
    sp = Math.sin(b),
    cp = Math.cos(b),
    sr = Math.sin(c),
    cr = Math.cos(c)
  return [
    cy * sp * cr + sy * cp * sr,
    sy * cp * cr - cy * sp * sr,
    cy * cp * sr - sy * sp * cr,
    cy * cp * cr + sy * sp * sr,
  ]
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
  let tile: HP_BodyId | undefined,
    shape: HP_ShapeId | undefined,
    ox = Infinity,
    oz = Infinity
  function clearTile() {
    if (tile) {
      hk.HP_World_RemoveBody(world, tile)
      hk.HP_Body_Release(tile)
    }
    if (shape) hk.HP_Shape_Release(shape)
  }
  // Retain 192 m of terrain at full resolution independently of visual LOD.
  function terrain(x: number, z: number) {
    if (Math.abs(x - ox) < 57 && Math.abs(z - oz) < 57) return
    ox = Math.round(x / 64) * 64
    oz = Math.round(z / 64) * 64
    const start = (c: number) => Math.max(-HALF, Math.min(HALF - 192, c - 96))
    const mine = mines.get(heights)
    const { positions, indices } = tileData(
      heights,
      start(ox),
      start(oz),
      0,
      192,
      undefined,
      mine?.installed.size ? mine.skips : undefined,
      mine?.installed.size ? mine.skipsKeel : undefined,
    )
    if (mine)
      for (const [id, patch] of mine.installed) {
        const { x, z } = origin(id)
        if (x < start(ox) || x >= start(ox) + 192 || z < start(oz) || z >= start(oz) + 192) continue
        const offset = positions.length / 3
        for (const v of patch.positions) positions.push(v)
        for (const i of patch.indices) indices.push(i + offset)
      }
    if (!indices.length) {
      clearTile()
      tile = shape = undefined
      return
    }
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
    clearTile()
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
  function simulate(s: Motion, ax: number, lift: number, az: number) {
    terrain(s.x, s.z)
    // Attitude is servo controlled. Havok integrates impulses, gravity and terrain contact.
    hk.HP_Body_SetQTransform(craft, [[s.x, s.y, s.z], attitude(s)])
    hk.HP_Body_SetAngularVelocity(craft, [0, 0, 0])
    hk.HP_Body_SetLinearVelocity(craft, [s.vx, s.vy, s.vz])
    const f = config.mass * DT
    hk.HP_Body_ApplyImpulse(craft, [s.x, s.y, s.z], [ax * f, lift * f, az * f])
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
