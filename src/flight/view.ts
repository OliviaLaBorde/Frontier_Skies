import type { Motion } from '../sim/motion'
import { CabinMotion } from './cabinMotion'
import { cameraReach } from './clearance'
import { canopy } from '../render/canopy'
import { TransformNode } from '@babylonjs/core/Meshes/transformNode'
import { Quaternion, Vector3 } from '@babylonjs/core/Maths/math.vector'
import type { FreeCamera } from '@babylonjs/core/Cameras/freeCamera'
import type { Scene } from '@babylonjs/core/scene'
import type { Environment } from '../render/environment'
import { Geometry } from '../render/geometry'
import { fuselage, duct, fan } from './airframe'
import { cabin, instruments } from './cockpit'
import type { Aircraft } from './aircraft'
import { ground } from '../world/field'
import { clamp, smooth } from '../world/noise'

export function flightView(
  scene: Scene,
  camera: FreeCamera,
  env: Environment,
  a: Aircraft,
  settings: Motion,
) {
  camera.noRotationConstraint = true
  const root = new TransformNode(a.config.name, scene)
  const panel = instruments(scene)
  panel.update(a, 0)
  const { mat, attach } = env.aircraftMaterial(panel.texture)
  const landingGear = new Geometry()
  const airframe = fuselage(a.config, landingGear).mesh('airframe', scene, mat)
  airframe.parent = root
  // Reserve independent layers for hull, interior and pods. The cockpit
  // can see the pods, while the downward camera excludes all three.
  airframe.layerMask = 0x10000000
  attach(airframe)
  const skids = landingGear.mesh('landing gear', scene, mat)
  skids.layerMask = airframe.layerMask
  skids.parent = airframe
  attach(skids)
  const interior = cabin().mesh('cockpit', scene, mat)
  const motion = new CabinMotion()
  const eye = new Vector3(0, 0.654, 1.411)
  interior.parent = root
  interior.position.copyFrom(eye)
  interior.layerMask = 0x20000000
  const pods: { housing: typeof airframe; rotor: typeof airframe; sign: number }[] = []
  for (const side of [-1, 1])
    for (const end of [-1, 1]) {
      const housing = duct(side).mesh('lift duct', scene, mat)
      housing.parent = root
      housing.position.set(a.config.span * side, 0.14, a.config.podZ * end)
      const rotor = fan().mesh('impeller', scene, mat)
      rotor.parent = housing
      housing.layerMask = rotor.layerMask = 0x40000000
      attach(housing)
      attach(rotor)
      pods.push({ housing, rotor, sign: side * end })
    }
  const prev = new Vector3(a.x, a.y, a.z),
    prevRot = new Vector3(a.pitch, a.yaw, a.roll)
  let boom = 1,
    wasSurvey = false
  let chaseYaw = a.yaw,
    active = false,
    cockpit = false
  const look = new Quaternion(),
    pilotRot = new Quaternion(),
    offset = new Vector3()
  function beforeStep() {
    prev.set(a.x, a.y, a.z)
    prevRot.set(a.pitch, a.yaw, a.roll)
  }
  function update(dt: number, t: number, time: number) {
    const was = active
    active = a.occupied
    const switchView = cockpit !== a.cockpit || was !== active || wasSurvey !== a.survey
    wasSurvey = a.survey
    const fov = (settings.fov * Math.PI) / 180
    const effect = settings.reduced ? 0 : 1
    cockpit = a.cockpit
    // Resets and rescues can relocate the craft between ticks. Never
    // interpolate that discontinuity across the world on a fast display.
    offset.set(a.x, a.y, a.z)
    const relocated = Vector3.DistanceSquared(prev, offset) > 36
    if (!active || switchView || relocated) beforeStep()
    Vector3.LerpToRef(prev, offset, t, root.position)
    Vector3.LerpToRef(prevRot, offset.set(a.pitch, a.yaw, a.roll), t, root.rotation)
    const inside = active && cockpit && !a.survey
    const seat = motion.update(inside, a, dt, root.position, root.rotation)
    const spd = a.speed
    const fold = smooth(5, 18, a.agl) * smooth(5, 24, spd)
    skids.position.y = fold * 0.673
    skids.scaling.x = 1 - fold * 0.37
    skids.position.y += 0.085 * a.impact
    mat.setFloat('drive', a.thrust)
    env.setWake(root.position, root.rotation.y, a.thrust)
    const forward = a.vx * Math.sin(a.yaw) + a.vz * Math.cos(a.yaw)
    const nacelle = Math.sign(forward) * smooth(7, a.config.topSpeed * 0.94, Math.abs(forward)) * 1.066
    for (const { housing, rotor, sign } of pods) {
      housing.rotation.x = nacelle
      rotor.rotation.y += dt * sign * (a.thrust * 109)
    }
    interior.setEnabled(inside)
    camera.layerMask = 0x0fffffff | (a.survey ? 0 : inside ? 0x60000000 : 0x50000000)
    if (inside || switchView) panel.update(a, time)
    if (!active) {
      camera.fov = 0.989 + fov
      return
    }
    if (switchView || relocated) chaseYaw = a.yaw
    const rot = root.rotation
    if (a.survey) {
      // Stabilized belly view. Pull the virtual eye back to keep the footprint visible.
      camera.fov = 1.2
      camera.position.copyFrom(root.position)
      camera.position.y += 9
      camera.position.y =
        root.position.y + 9 * cameraReach(a.contacts.structures, root.position, camera.position)
      camera.rotation.set(Math.PI / 2 - 0.00001, rot.y, 0)
      return
    }
    if (inside) {
      camera.fov = 1.065 + fov
      Quaternion.RotationYawPitchRollToRef(rot.y, rot.x, rot.z, pilotRot)
      offset.set(eye.x, eye.y + seat * effect, eye.z).rotateByQuaternionToRef(pilotRot, camera.position)
      camera.position.addInPlace(root.position)
      Quaternion.RotationYawPitchRollToRef(
        clamp(a.lookX, -1.27, 1.27),
        0.067 +
          (a.relaxed ? clamp(a.lookY - rot.x * motion.level, -0.45, 0.33) : clamp(a.lookY, -0.65, 0.55)),
        0,
        look,
      )
      pilotRot.multiplyInPlace(look).toEulerAnglesToRef(camera.rotation)
      return
    }
    if (a.relaxed) chaseYaw = rot.y
    else chaseYaw += (root.rotation.y - chaseYaw) * (1 - Math.exp(-6.8 * dt))
    const yaw = chaseYaw + a.lookX
    const pitch = clamp(0.243 + rot.x * (a.relaxed ? 0 : 0.34) + a.lookY, -0.36, 1.21)
    const distance = 12.9 + spd * 0.034 * effect
    const angle = pitch + 0.137
    const radius = Math.cos(angle) * distance
    camera.fov = 0.957 + fov + spd * 0.00105 * effect
    camera.position.set(
      root.position.x - Math.sin(yaw) * radius,
      root.position.y + Math.sin(angle) * distance + 0.05 * a.impact * effect,
      root.position.z - Math.cos(yaw) * radius,
    )
    camera.position.y = Math.max(
      camera.position.y,
      a.contacts.structures?.mine?.keel
        ? -900
        : a.contacts.structures?.mine?.columns.size
          ? 1
          : ground(a.heights, camera.position.x, camera.position.z) + 1.4,
    )
    const real = Math.atan2(camera.position.y - root.position.y, radius)
    const reach = cameraReach(a.contacts.structures, root.position, camera.position)
    // Retract immediately at a roof or rock, then ease back out of cover.
    boom = switchView || relocated || reach <= boom ? reach : boom + (reach - boom) * (1 - Math.exp(-6 * dt))
    Vector3.LerpToRef(root.position, camera.position, boom, camera.position)
    if (boom * distance < 3.65) camera.layerMask = 0x0fffffff
    camera.rotation.set(real - 0.137, yaw, rot.z * 0.16 * effect)
  }
  return { beforeStep, update, canopy: canopy(interior) }
}
