import type { Aircraft } from './aircraft.ts'
import { smooth } from '../world/noise.ts'

// The interpolated hull carries the seat, panel and pods together. Only
// cushion its final step onto the skids. Airborne controls stay direct.
export class CabinMotion {
  private phase = 0
  private bump = 0
  private seated = false
  private height = 0
  private pitch = 0
  private roll = 0
  level = 0
  update(
    inside: boolean,
    a: Aircraft,
    dt: number,
    position: { y: number },
    rotation: { x: number; z: number },
  ) {
    if (!inside) {
      this.seated = false
      return 0
    }
    const follow = 1 - Math.exp(-12 * dt)
    const settle = this.seated && a.grounded ? follow : 1
    this.height += (position.y - this.height) * settle
    this.pitch += (rotation.x - this.pitch) * settle
    this.roll += (rotation.z - this.roll) * settle
    position.y = this.height
    rotation.x = this.pitch
    rotation.z = this.roll
    // Nearby changes of ground height should not jerk the relaxed horizon.
    this.level += (smooth(0.45, 4.5, a.agl) - this.level) * (this.seated ? follow : 1)
    this.bump = this.seated ? this.bump + (a.impact - this.bump) * follow : 0
    this.seated = true
    this.phase = (this.phase + dt * 12) % (2 * Math.PI)
    return 0.0014 * Math.sin(this.phase) * a.thrust + 0.009 * this.bump
  }
}
