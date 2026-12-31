import type { Aircraft } from '../flight/aircraft.ts'
import { defaults, stepOffset } from './motion.ts'
import { clearAt, moveCamera } from './freeCamera.ts'
import { abyss, lakeBasin, rimStart } from '../world/island.ts'
import { mines } from '../terraform/mine.ts'
import { constrain, clearance } from '../terraform/contact.ts'
import { START, ground, HALF } from '../world/field.ts'
import { Structures } from '../build/structures.ts'
import { Contacts } from './contacts.ts'
import { clamp } from '../world/noise.ts'
import { DT } from './clock.ts'
export { DT }
export const EYE = 1.73
const SWIM_HEIGHT = 0.56
export class Explorer {
  x = START.x
  z = START.z
  y = 0
  yaw = START.yaw
  pitch = START.pitch
  study = false
  excavating = false
  airborne = false
  noClip = false
  motion = { ...defaults }
  slow = false
  private cushion = 0
  get eyeY() {
    return this.y + this.bob + this.cushion
  }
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
  get water() {
    return (
      !this.structures.mine?.keel ||
      (this.y > -65 && lakeBasin(this.x, this.z, this.heights) && ground(this.heights, this.x, this.z) < 0.1)
    )
  }
  get swimming() {
    return !this.airborne && this.water && this.y <= SWIM_HEIGHT
  }
  floor() {
    const m = mines.get(this.heights)
    const support =
      m?.columns.size || m?.keel
        ? m.span(this.x, this.y - 0.79, this.z).floor
        : ground(this.heights, this.x, this.z)
    return Math.max(support + EYE, this.water ? SWIM_HEIGHT : abyss)
  }
  reset() {
    Object.assign(this, this.structures.mine?.keel ? rimStart : START)
    // Choose the upper interval even when resetting from below the island.
    this.y = ground(this.heights, this.x, this.z) + EYE
    this.y = this.floor()
    this.noClip = false
    this.airborne = false
    this.grounded = true
    this.slow = false
    this.stride = 0
    this.stop()
  }
  stop() {
    this.climbing = false
    this.cushion = 0
    this.vx = this.vy = this.vz = this.bob = 0
  }
  toggle() {
    this.stop()
    if (this.airborne) {
      const m = mines.get(this.heights)
      const space = m?.columns.size || m?.keel ? clearance(m, this.x, this.y, this.z) : undefined
      const support = this.structures.surface(this.x, this.z, this.y, true)
      // Keep the inspection position and collision override intact if there
      // isn't a standing interval here. Never move to a different cave level.
      if (m?.keel && support <= abyss + 0.1) return 'Move above solid ground to stand'
      if (space?.solid) return 'Move clear of rock to stand'
      if (space && Number.isFinite(space.ceiling)) {
        const feet = Math.max(space.floor, support)
        if (feet + EYE + 0.1 > space.ceiling) return 'Move into a taller space to stand'
        this.y = feet + EYE
      } else this.y = Math.max(this.floor(), support + EYE)
    }
    this.airborne = !this.airborne
    this.slow = false
    this.noClip = false
    this.grounded = !this.airborne
  }
  step(keys: Set<string>, jump: boolean, craft?: Aircraft) {
    const axis = (a: string, b: string) => Number(keys.has(a)) - Number(keys.has(b))
    const forward = axis('KeyW', 'KeyS'),
      right = axis('KeyD', 'KeyA')
    const boost = keys.has('ShiftLeft') || keys.has('ShiftRight')
    const fine = this.airborne && this.slow && !this.study && !boost
    let speed = boost ? 8.7 : 4.45
    if (this.swimming) speed = boost ? 3.6 : 2.15
    if (this.airborne) speed = this.study || this.excavating ? (boost ? 13 : 4) : boost ? 176 : 42
    const lift = this.airborne
      ? Math.max(Number(keys.has('Space')), Number(keys.has('KeyE'))) -
        Math.max(Number(keys.has('KeyQ')), Number(keys.has('ControlLeft')))
      : 0
    const f = forward * (this.airborne ? Math.cos(this.pitch) : 1)
    const vertical = this.airborne ? lift - forward * Math.sin(this.pitch) : 0
    if (fine) {
      speed = this.motion.slowSpeed
      // Discard boost inertia immediately when returning to fine work.
      const limit = speed / Math.max(speed, Math.hypot(this.vx, this.vy, this.vz))
      this.vx *= limit
      this.vy *= limit
      this.vz *= limit
    }
    const rate = speed / Math.max(1, fine ? Math.hypot(f, right, vertical) : Math.hypot(forward, right))
    const accel = fine ? (forward || right || lift ? 0.19 : 0.38) : this.airborne ? 0.095 : 0.187
    this.vx += ((f * Math.sin(this.yaw) + right * Math.cos(this.yaw)) * rate - this.vx) * accel
    this.vz += ((f * Math.cos(this.yaw) - right * Math.sin(this.yaw)) * rate - this.vz) * accel
    const mine = mines.get(this.heights)
    const prior =
      (mine?.columns.size || (mine?.keel && this.y < -60)) && !this.airborne
        ? { x: this.x, y: this.y, z: this.z }
        : undefined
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
    if (this.airborne) {
      this.vy += (vertical * rate - this.vy) * accel
      if (fine && Math.hypot(this.vx, this.vy, this.vz) < 0.001) this.stop()
      moveCamera(this, DT, craft)
    } else {
      const fromX = this.x,
        fromZ = this.z,
        fromY = this.y,
        wasGrounded = this.grounded
      this.x += this.vx * DT
      this.z += this.vz * DT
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
        this.water ? SWIM_HEIGHT : abyss,
        support + EYE,
        deck + EYE,
      )
      this.grounded = this.y <= floor + (this.grounded ? 0.42 : 0)
      if (this.grounded) {
        this.y = floor
        this.vy = 0
      }
      craft?.walkContact(this)
      // Keep tangential momentum around furniture and door frames, but
      // don't store up speed into a wall while pushing against it.
      const nx = this.x - fromX - this.vx * DT,
        nz = this.z - fromZ - this.vz * DT
      const correction = nx * nx + nz * nz
      if (correction > 1e-12) {
        const inward = Math.min(0, (nx * this.vx + nz * this.vz) / correction)
        this.vx -= inward * nx
        this.vz -= inward * nz
      }
      this.cushion = stepOffset(this.cushion, this.y - fromY, wasGrounded && this.grounded && !this.swimming)
      if (this.cushion > 0.025 && !clearAt(this, { x: this.x, y: this.eyeY, z: this.z })) this.cushion = 0
      // Pushing against a wall should not play a walking cycle.
      const speed = Math.min(Math.hypot(this.vx, this.vz), Math.hypot(this.x - fromX, this.z - fromZ) / DT)
      this.stride += DT * (this.swimming ? 1.95 + speed * 0.45 : speed * 2.18)
      const sway = this.swimming ? 0.046 : this.grounded ? 0.032 * clamp(speed / 4) : 0
      const amplitude = this.motion.reduced ? 0 : this.motion.bob / 100
      this.bob += (Math.sin(this.stride) * sway * amplitude - this.bob) * 0.16
    }
    if (
      Math.max(Math.abs(this.x), Math.abs(this.z)) > HALF ||
      this.y < (mine?.keel ? abyss + 20 : -92) ||
      !Number.isFinite(this.y)
    )
      this.reset()
  }
}
