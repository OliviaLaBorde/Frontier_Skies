import { mines } from '../terraform/mine.ts'
import { constrain, clearance } from '../terraform/contact.ts'
import { START, ground, HALF } from '../world/field.ts'
import { Structures } from '../build/structures.ts'
import { Contacts } from './contacts.ts'
import { clamp } from '../world/noise.ts'
export const DT = 1 / 90
const EYE = 1.73,
  SWIM_HEIGHT = 0.56
export class Explorer {
  x = START.x
  z = START.z
  y = 0
  yaw = START.yaw
  pitch = START.pitch
  study = false
  excavating = false
  airborne = false
  grounded = true
  climbing = false
  vx = 0
  vy = 0
  vz = 0
  stride = 0
  bob = 0
  contacts = new Contacts()
  structures: Structures
  heights: Float32Array
  constructor(heights: Float32Array) {
    this.heights = heights
    this.structures = this.contacts.structures = new Structures(heights)
    this.reset()
  }
  get swimming() {
    return !this.airborne && this.y <= SWIM_HEIGHT
  }
  floor() {
    const m = mines.get(this.heights)
    const support = m?.columns.size
      ? m.span(this.x, this.y - 0.79, this.z).floor
      : ground(this.heights, this.x, this.z)
    return Math.max(support + EYE, SWIM_HEIGHT)
  }
  reset() {
    Object.assign(this, START)
    this.y = this.floor()
    this.airborne = false
    this.grounded = true
    this.stride = 0
    this.stop()
  }
  stop() {
    this.climbing = false
    this.vx = this.vy = this.vz = this.bob = 0
  }
  toggle() {
    this.stop()
    this.airborne = !this.airborne
    if (!this.airborne) {
      const m = mines.get(this.heights)
      const space = m?.columns.size ? clearance(m, this.x, this.y, this.z) : undefined
      const support = this.structures.surface(this.x, this.z, this.y, true)
      if (m && space && Number.isFinite(space.ceiling)) {
        const feet = Math.max(space.floor, support)
        // An inspection camera fits through gaps a standing pilot cannot.
        // Recover on the upper surface when no walkable interval is available.
        this.y =
          !space.solid && feet + EYE + 0.1 <= space.ceiling
            ? feet + EYE
            : Math.max(
                clearance(m, this.x, Infinity, this.z).floor,
                this.structures.surface(this.x, this.z),
              ) + EYE
      } else this.y = Math.max(this.floor(), support + EYE)
    }
    this.grounded = !this.airborne
  }
  step(keys: Set<string>, jump: boolean) {
    const axis = (a: string, b: string) => Number(keys.has(a)) - Number(keys.has(b))
    const forward = axis('KeyW', 'KeyS'),
      right = axis('KeyD', 'KeyA')
    const boost = keys.has('ShiftLeft') || keys.has('ShiftRight')
    let speed = boost ? 8.7 : 4.45
    if (this.swimming) speed = boost ? 3.6 : 2.15
    if (this.airborne) speed = this.study || this.excavating ? (boost ? 13 : 4) : boost ? 176 : 42
    const rate = speed / Math.max(1, Math.hypot(forward, right))
    const accel = this.airborne ? 0.095 : 0.187
    const f = forward * (this.airborne ? Math.cos(this.pitch) : 1)
    this.vx += ((f * Math.sin(this.yaw) + right * Math.cos(this.yaw)) * rate - this.vx) * accel
    this.vz += ((f * Math.cos(this.yaw) - right * Math.sin(this.yaw)) * rate - this.vz) * accel
    const mine = mines.get(this.heights)
    const prior = mine?.columns.size && !this.airborne ? { x: this.x, y: this.y, z: this.z } : undefined
    if (!this.airborne && !jump && !right && (this.climbing || forward)) {
      const rung = this.structures.ladder(this, this.y - EYE, forward, this.climbing)
      if (rung) {
        this.stop()
        this.x = rung.x
        this.y = rung.y + EYE
        this.z = rung.z
        this.climbing = rung.grip
        this.grounded = true
        return
      }
    }
    this.climbing = false
    this.x += this.vx * DT
    this.z += this.vz * DT
    if (this.airborne) {
      const lift =
        Math.max(Number(keys.has('Space')), Number(keys.has('KeyE'))) -
        Math.max(Number(keys.has('KeyQ')), Number(keys.has('ControlLeft')))
      this.vy += ((lift - forward * Math.sin(this.pitch)) * rate - this.vy) * accel
      this.y += this.vy * DT
    } else {
      if (jump && this.grounded && !this.swimming) {
        this.vy = 5.8
        this.grounded = false
      }
      const previousFeet = this.y - EYE
      this.vy -= 16.2 * DT
      this.y += this.vy * DT
      const support = this.contacts.resolve(this, this.y - EYE)
      const deck = this.structures.walk(this, previousFeet, EYE)
      const rock = mine && prior ? constrain(mine, this, prior, EYE) : undefined
      const floor = Math.max(
        rock === undefined ? this.floor() : rock + EYE,
        SWIM_HEIGHT,
        support + EYE,
        deck + EYE,
      )
      this.grounded = this.y <= floor + (this.grounded ? 0.42 : 0)
      if (this.grounded) {
        this.y = floor
        this.vy = 0
      }
      const speed = Math.hypot(this.vx, this.vz)
      this.stride += DT * (this.swimming ? 1.95 + speed * 0.45 : speed * 2.18)
      const sway = this.swimming ? 0.046 : this.grounded ? 0.032 * clamp(speed / 4) : 0
      this.bob += (Math.sin(this.stride) * sway - this.bob) * 0.16
    }
    if (Math.max(Math.abs(this.x), Math.abs(this.z)) > HALF || this.y < -92 || !Number.isFinite(this.y))
      this.reset()
  }
}
