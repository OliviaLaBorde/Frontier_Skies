import type { Aircraft } from './aircraft.ts'
import { DT } from '../sim/explorer.ts'
import { clamp, smooth } from '../world/noise.ts'

export const approach = (a: number, b: number, speed: number) => a + (b - a) * (1 - Math.exp(-speed * DT))

export function drive(s: Aircraft, keys: Set<string>) {
  const axis = (a: string, b: string) => Number(keys.has(a)) - Number(keys.has(b))
  const relaxed = s.relaxed
  s.precision = keys.has('KeyQ') && s.occupied && !s.landing
  const forward = axis('KeyW', 'KeyS'),
    turn = relaxed ? 0 : axis('KeyD', 'KeyA'),
    side = relaxed ? axis('KeyD', 'KeyA') : axis('KeyC', 'KeyZ')
  const vertical = Number(keys.has('Space')) - Number(keys.has('ShiftLeft') || keys.has('ShiftRight'))
  const pitch = relaxed ? 0 : axis('ArrowUp', 'ArrowDown'),
    roll = relaxed ? 0 : axis('ArrowLeft', 'ArrowRight')
  const brake = keys.has('KeyX') || (vertical < 0 && s.agl < 7 && !forward && !side && !roll),
    spec = s.config,
    direct = !relaxed && s.assist === 'Direct',
    sport = !relaxed && s.assist === 'Sport'
  if (s.grounded) {
    s.thrust = approach(s.thrust, s.occupied ? 0.25 : 0, 2)
    if (!s.occupied || vertical <= 0) return
    if (relaxed) {
      s.aimYaw = s.yaw + s.lookX
      s.lookX = 0
    }
    s.grounded = false
    s.holdY = s.y
  }
  if (s.landing && (vertical || forward || side || pitch || roll || s.hazard)) {
    s.landing = false
    s.holdY = s.y
    if (s.hazard) s.signal('Go around · ' + s.hazard)
  }
  const speed = s.speed
  const damping = brake || s.landing ? 2.7 : direct ? 0.042 : sport ? 0.28 : 0.85
  const blend = smooth(0.2, 4.5, s.agl)
  if (relaxed) {
    const delta = s.aimYaw - s.yaw
    s.yawRate = clamp(delta * 14, -3.8, 3.8)
  } else s.yawRate = approach(s.yawRate, (turn * spec.turn * (sport ? 1.3 : 1)) / (1 + speed * 0.019), 5.4)
  s.yaw += s.yawRate * DT
  const sin = Math.sin(s.yaw),
    cos = Math.cos(s.yaw)
  const along = s.vx * sin + s.vz * cos,
    lateral = s.vx * cos - s.vz * sin
  const bank = relaxed
    ? -side * 0.12 - clamp(s.yawRate, -1.5, 1.5) * 0.065
    : -spec.bank * clamp(turn * (0.26 + 0.012 * speed) + side * 0.66 - roll, -1, 1)
  const tilt = relaxed
    ? forward * 0.042 + clamp(s.lookY * 0.78, -0.31, 0.49)
    : clamp(pitch * 0.52 + 0.115 * forward - (brake ? 0.17 : 0) * clamp(along / 19, -1, 1), -0.62, 0.62)
  const targetP = blend * tilt + (1 - blend) * clamp(s.groundPitch, -0.27, 0.27)
  const targetR = blend * bank + (1 - blend) * clamp(s.groundRoll, -0.27, 0.27)
  s.rollRate = approach(s.rollRate, (targetR - s.roll) * 5.2, 8)
  s.pitchRate = approach(s.pitchRate, (targetP - s.pitch) * 4.8, 9)
  s.roll += s.rollRate * DT
  s.pitch += s.pitchRate * DT

  const throttle = brake ? 0 : forward
  const accel = spec.acceleration * (sport ? 1.25 : 1)
  const drag = (accel * along * Math.abs(along)) / spec.topSpeed ** 2
  const limit = brake || s.landing ? 28 : 15
  const longitudinal = throttle
    ? (throttle > 0 ? accel : along > 0 ? -accel * 1.45 : -accel * 0.48) - drag
    : -clamp(along * damping, -limit, limit) - drag
  const strafe =
    (brake ? 0 : side * 11 - roll * 8) - clamp(lateral * (direct && !brake && !s.landing ? 0.36 : 2), -29, 29)
  let ax = sin * longitudinal + cos * strafe,
    az = cos * longitudinal - sin * strafe
  if (relaxed || s.precision) {
    // Match the walker's horizontal look-relative axes. Maintain limited
    // acceleration and stop promptly on release, even after a fast turn.
    const heading = relaxed ? s.aimYaw : s.yaw,
      x = Math.sin(heading),
      z = Math.cos(heading)
    const target = brake
      ? 0
      : Math.min(s.precision ? 4 : 60, spec.topSpeed) / Math.max(1, Math.hypot(side, forward))
    const dx = target * (forward * x + side * z) - s.vx,
      dz = target * (forward * z - side * x) - s.vz
    const rate = Math.min(3.8, (brake ? 52 : forward || side ? 25 : 38) / Math.max(0.01, Math.hypot(dx, dz)))
    ax = dx * rate
    az = dz * rate
  }
  let climb = vertical > 0 ? spec.climb : vertical < 0 ? -Math.min(16, 1.45 + s.agl * 0.84) : 0
  if (s.precision) climb = vertical * 1.4
  else if (pitch) climb -= pitch * Math.min(24, speed * 0.42)
  // Bleed off horizontal speed before descending. Flare over the last
  // two metres, including a deliberate manual descent with Shift.
  if (s.landing) climb = speed > 1 ? 0 : -Math.min(13, 0.48 + s.agl * 0.79)
  else if (vertical < 0 && speed < 4.5 && !s.hazard) climb = Math.max(climb, -0.7 - s.agl * 0.92)
  if (climb || s.landing || brake || direct || Math.abs(s.vy) > 0.25) s.holdY = s.y
  else climb = clamp((s.holdY - s.y) * 1.35, -6, 6)
  if (brake && !s.landing && !vertical) climb = 0
  if (s.y >= 1350) climb = Math.min(climb, 0)
  const lift =
    9.81 + clamp((climb - s.vy) * (direct && !brake && !vertical && !s.landing ? 1.2 : 4.25), -14, 18)
  s.thrust = approach(
    s.thrust,
    clamp(0.46 + (lift - 9.81) * 0.018 + 0.24 * Math.abs(throttle) + speed * 0.0024, 0.18, 1),
    3,
  )
  // Assistance cancels crosswind near hover and through the final approach.
  // Direct leaves a stronger drift. The pilot always retains height control.
  const exposure = s.precision
    ? 0
    : blend * (brake || s.landing ? 0 : direct ? 0.29 : sport ? 0.13 : relaxed ? 0.043 : 0.075)
  const gust = exposure * (direct ? 1 : smooth(0, 14, speed) + 0.06)
  ax += s.windX * gust
  az += s.windZ * gust
  const before = s.vy
  s.body.simulate(s, ax, lift, az)
  s.terrain()
  s.resolve(before, vertical > 0, vertical < 0)
}
