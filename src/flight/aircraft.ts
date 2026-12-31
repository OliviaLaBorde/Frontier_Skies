import { abyss, lakeBasin, rimApron } from '../world/island.ts'
import { APRON, HALF, ground } from '../world/field.ts'
import { clamp } from '../world/noise.ts'
import { DT, type Explorer } from '../sim/explorer.ts'
import type { Contacts } from '../sim/contacts.ts'
import type { FlightBody, Chassis, Motion } from './body.ts'
import { drive, approach } from './controller.ts'

export type AircraftSpec = Chassis & {
  name: string
  topSpeed: number
  climb: number
  acceleration: number
  bank: number
  turn: number
}
export const PEREGRINE: AircraftSpec = {
  name: 'Peregrine XV-7',
  mass: 1620,
  gear: 1.46,
  track: 1.02,
  wheelbase: 1.55,
  span: 3.18,
  podZ: 2.02,
  topSpeed: 82,
  climb: 22,
  acceleration: 16,
  bank: 0.64,
  turn: 1.22,
}
export const ASSISTS = ['Stabilized', 'Sport', 'Direct'] as const
export type Assist = (typeof ASSISTS)[number]
export class Aircraft implements Motion {
  x = 0
  y = 0
  z = 0
  vx = 0
  vy = 0
  vz = 0
  yaw = 0
  pitch = 0
  roll = 0
  windX = 0
  windZ = 0
  yawRate = 0
  pitchRate = 0
  rollRate = 0
  agl = 0
  grounded = true
  occupied = false
  cockpit = false
  survey = false
  landing = false
  precision = false
  relaxed = false
  aimYaw = 0
  setRelaxed(enabled: boolean) {
    this.relaxed = enabled
    this.aimYaw = this.yaw
    this.lookX = this.lookY = this.yawRate = 0
    this.holdY = this.y
  }
  mouse(dx: number, dy: number) {
    if (this.survey) return
    if (this.relaxed) {
      if (this.grounded) this.lookX = clamp(this.lookX + dx * 0.0021, -1.2, 1.2)
      else if (!this.landing) this.aimYaw += dx * 0.0021
      this.lookY = clamp(this.lookY + dy * 0.0021, -0.65, 0.85)
    } else {
      this.lookX = clamp(this.lookX + dx * 0.003, -3.14, 3.14)
      this.lookY = clamp(this.lookY + dy * 0.003, -0.68, 1.02)
      this.lookAge = 0
    }
  }
  assist: Assist = 'Stabilized'
  thrust = 0
  impact = 0
  notice = ''
  messageTime = 0
  hazard = ''
  deck = false
  groundY = 0
  supportY = 0
  groundPitch = 0
  groundRoll = 0
  holdY = 0
  lookX = 0
  lookY = 0
  lookAge = 0
  config: AircraftSpec
  heights: Float32Array
  body: FlightBody
  contacts: Contacts
  constructor(config: AircraftSpec, heights: Float32Array, body: FlightBody, contacts: Contacts) {
    this.config = config
    this.heights = heights
    this.body = body
    this.contacts = contacts
    this.reset()
  }
  get speed() {
    return Math.hypot(this.vx, this.vz)
  }
  get heading() {
    return ((Math.round((this.yaw * 180) / Math.PI) % 360) + 360) % 360
  }
  get site() {
    return this.hazard || (this.agl > 110 ? 'Check below 110 m' : this.deck ? 'Deck clear' : 'Site clear')
  }
  get status() {
    return this.grounded
      ? 'Grounded'
      : this.landing
        ? 'Landing'
        : this.speed < 1.1
          ? Math.abs(this.vy) < 0.45
            ? 'Hover'
            : this.vy > 0
              ? 'Climb'
              : 'Descent'
          : 'Flight'
  }
  reset() {
    Object.assign(this, this.contacts.structures?.mine?.keel ? rimApron : APRON)
    this.aimYaw = this.yaw
    this.vx = this.vy = this.vz = this.pitch = this.roll = this.pitchRate = this.rollRate = this.yawRate = 0
    this.lookX = this.lookY = this.messageTime = this.impact = this.thrust = 0
    this.landing = this.occupied = this.cockpit = this.survey = false
    this.grounded = true
    this.y = this.holdY = ground(this.heights, this.x, this.z) + this.config.gear
    this.terrain()
  }
  signal(text: string) {
    this.notice = text
    this.messageTime = 2.2
  }
  canBoard(p: Explorer) {
    return !p.airborne && !p.swimming && Math.hypot(p.x - this.x, p.z - this.z, p.y - this.y) < 11.6
  }
  interact(p: Explorer) {
    if (!this.occupied) {
      if (!this.canBoard(p)) {
        this.signal('Move closer to the Peregrine')
        return
      }
      p.stop()
      this.occupied = true
      this.messageTime = 0
      this.lookX = this.lookY = 0
      return
    }
    if (!this.grounded) {
      this.signal('Touch down before exiting')
      return
    }
    // Prefer the same deck as the skids when parked close to its edge.
    const onDeck = this.groundY > p.structures.sample(this.x, this.z, this.groundY + 0.4) + 0.2
    for (const levelOnly of onDeck ? [true, false] : [false])
      for (const side of [1, -1])
        for (const dz of [0, 0.4, -0.4]) {
          const [x, z] = this.local(5.35 * side, dz)
          const y = p.structures.surface(x, z, this.groundY + 1.5)
          if (levelOnly && Math.abs(y - this.groundY) > 0.2) continue
          if (p.structures.occupied(x, y, z)) continue
          const space = p.structures.mine?.span(x, y + 0.25, z)
          if (space && (space.solid || space.ceiling < y + 1.94)) continue
          let clear =
            (y > 0 || (!!p.structures.mine?.keel && y > abyss + 1)) &&
            Math.abs(y - this.groundY) < 3.9 &&
            Math.max(Math.abs(x), Math.abs(z)) < HALF
          this.contacts.nearby(x, z, (o) => {
            if (o.y < y + 2 && o.y + o.height > y + 0.14 && Math.hypot(o.x - x, o.z - z) < o.radius + 0.52)
              clear = false
          })
          if (!clear) continue
          p.stop()
          p.x = x
          p.z = z
          p.y = y + 1.73
          p.grounded = true
          p.yaw = Math.atan2(this.x - x, this.z - z)
          p.pitch = 0.06
          this.occupied = false
          this.messageTime = 0
          return
        }
    this.signal('Exit obstructed · reposition aircraft')
  }
  walkContact(p: Explorer) {
    if (p.airborne || Math.abs(p.y - this.y) > 2.6 || Math.hypot(p.x - this.x, p.z - this.z) > 6) return
    // A single rounded volume also recovers a pilot who exits free camera
    // inside the fuselage. Chained overlapping spheres could trap the pilot.
    const s = Math.sin(this.yaw),
      c = Math.cos(this.yaw)
    const dx = p.x - this.x,
      dz = p.z - this.z
    let lateral = c * dx - s * dz,
      along = s * dx + c * dz
    function push(x: number, z: number, r: number) {
      const u = lateral - x,
        v = along - z,
        d = Math.hypot(u, v)
      if (d >= r) return
      lateral = x + r * (d > 0.0001 ? u / d : 1)
      along = z + r * (d > 0.0001 ? v / d : 0)
    }
    for (const side of [-1, 1])
      for (const end of [-1, 1]) push(side * this.config.span, end * this.config.podZ, 1.56)
    push(0, clamp(along, -2.15, 2.21), 1.55)
    ;[p.x, p.z] = this.local(lateral, along)
  }
  local(right: number, forward: number) {
    const s = Math.sin(this.yaw),
      c = Math.cos(this.yaw)
    return [this.x + right * c + forward * s, this.z - right * s + forward * c]
  }
  terrain() {
    const { track, wheelbase, gear } = this.config
    const island = this.contacts.structures?.mine?.keel
    const water =
      !island ||
      (this.y > -65 && lakeBasin(this.x, this.z, this.heights) && ground(this.heights, this.x, this.z) < 0.1)
    const sin = Math.sin(this.yaw),
      cos = Math.cos(this.yaw)
    const sample = (a: number, b: number) => {
      const x = this.x + a * cos + b * sin,
        z = this.z - a * sin + b * cos
      const support = this.contacts.structures?.surface(x, z, this.y + 0.6) ?? ground(this.heights, x, z)
      // A skid grazing a cliff from beneath must not snap to the mountaintop.
      return island && support > this.y + 3 && this.y < -60 ? abyss : support
    }
    const fl = sample(-track, wheelbase),
      fr = sample(track, wheelbase),
      bl = sample(-track, -wheelbase),
      br = sample(track, -wheelbase)
    // Fit the support plane to the skids. Evaluate roughness above that
    // plane, so an uphill fan doesn't veto a perfectly continuous slope.
    const rise = (fl + fr - bl - br) / (4 * wheelbase),
      bank = (fr + br - fl - bl) / (4 * track)
    const grade = Math.hypot(rise, bank)
    this.groundPitch = -Math.atan(rise)
    this.groundRoll = Math.atan(bank * Math.cos(this.groundPitch))
    this.groundY = (fl + fr + bl + br) * 0.25
    const plane = (r: number, f: number) => this.groundY + bank * r + rise * f
    const bump = (r: number, f: number) => sample(r, f) - plane(r, f)
    const twist = Math.abs(fl + br - fr - bl) * 0.25
    const lift = Math.max(twist, bump(track, 0), bump(-track, 0), bump(0, 0) - 0.34)
    this.supportY =
      Math.max(water ? 0 : abyss, this.groundY) +
      gear * Math.hypot(1, Math.min(0.58, grade)) +
      Math.min(0.55, lift)
    this.agl = Math.max(0, this.y - this.supportY)
    this.hazard =
      island && Math.min(fl, fr, bl, br) <= abyss + 0.1
        ? 'Open sky'
        : water && Math.min(fl, fr, bl, br) < 0.08
          ? 'Water'
          : grade > 0.58
            ? 'Steep terrain'
            : lift > 0.55
              ? 'Uneven terrain'
              : ''
    if (!this.hazard) {
      for (const side of [-1, 1])
        for (const end of [-1, 1]) {
          const x = side * this.config.span,
            z = end * this.config.podZ
          if (Math.max(bump(x, z), bump(x + side * 1.2, z), bump(x, z + end * 1.2)) > 1.12 + lift)
            this.hazard = 'Uneven terrain'
        }
    }
    const site = this.contacts.structures
    this.deck =
      !!site &&
      !this.hazard &&
      site.entries.size > 0 &&
      this.groundY > site.sample(this.x, this.z, this.groundY + 0.4) + 0.12 &&
      Math.abs(site.surface(this.x, this.z, this.groundY + 0.4) - this.groundY) < 0.12
    if (!this.hazard && this.contacts.structures?.obstruction(this.x, this.groundY, this.z))
      this.hazard = 'Structure'
    if (!this.hazard)
      this.contacts.nearby(this.x, this.z, (o) => {
        const dx = o.x - this.x,
          dz = o.z - this.z
        if (o.y > this.groundY + 4 || Math.hypot(dx, dz) > 5.1 + o.radius) return
        const sin = Math.sin(this.yaw),
          cos = Math.cos(this.yaw)
        const r = dx * cos - dz * sin,
          f = dx * sin + dz * cos
        const above = o.y + o.height - plane(r, f) - lift
        if (o.trunk) this.hazard = 'Trees'
        else if (above > (Math.abs(r) < 1.55 + o.radius ? 0.39 : 1.07)) this.hazard = 'Rocks'
      })
  }
  toggleLanding() {
    if (this.grounded) return
    if (this.landing) {
      this.landing = false
      this.holdY = this.y
      this.signal('Landing cancelled')
      return
    }
    if (this.hazard) {
      this.signal('Landing blocked · ' + this.hazard)
      return
    }
    this.aimYaw = this.yaw
    this.landing = true
  }
  step(keys: Set<string>) {
    this.messageTime -= DT
    this.impact = approach(this.impact, 0, 5)
    this.lookAge += DT
    if (!this.relaxed && this.lookAge > 1.3) {
      this.lookX = approach(this.lookX, 0, 3.9)
      this.lookY = approach(this.lookY, 0, 3.9)
    }
    if (this.grounded && this.occupied) this.terrain()
    drive(this, keys)
  }
  resolve(before: number, rising: boolean, descending: boolean) {
    if (this.y >= 1350) {
      this.y = this.holdY = 1350
      this.vy = rising ? 0 : Math.min(0, this.vy)
      if (rising) this.signal('Flight ceiling · 1,350 m')
    }
    if (this.y < abyss + 44 && this.contacts.structures?.mine?.keel) {
      this.y = this.holdY = abyss + 44
      this.vy = Math.max(0, this.vy)
      this.signal('Cloud deck · Climb')
    }
    const margin = HALF - 8
    if (Math.abs(this.x) > margin || Math.abs(this.z) > margin) {
      this.x = clamp(this.x, -margin, margin)
      this.z = clamp(this.z, -margin, margin)
      this.vx = this.vz = 0
      this.signal('Region boundary · turn back')
    }
    if (this.agl < 40)
      this.contacts.nearby(this.x, this.z, (o) => {
        const dx = this.x - o.x,
          dz = this.z - o.z,
          d = Math.hypot(dx, dz)
        const radius = o.radius + (o.trunk ? 3.82 : 2.25)
        if (d >= radius || this.y - this.config.gear > o.y + o.height || this.y + 1.2 < o.y - o.radius) return
        // A small stone or the high end of the slope can lie above
        // the downhill skid without touching the airframe.
        if (!o.trunk && !this.hazard && this.agl < 2) return
        if (this.y - this.config.gear > o.y + o.height - 0.6) {
          this.y = o.y + o.height + this.config.gear + 0.02
          this.vy = Math.max(1, this.vy)
        } else {
          this.x = o.x + (d ? dx / d : 1) * radius
          this.z = o.z + (d ? dz / d : 0) * radius
          const into = (this.vx * dx + this.vz * dz) / Math.max(0.01, d)
          if (into < 0) {
            this.vx -= (1.16 * into * dx) / d
            this.vz -= (1.16 * into * dz) / d
          }
        }
        this.impact = Math.max(this.impact, clamp(this.speed / 28))
      })
    const bottom = this.supportY
    const settle = (this.landing || descending) && this.speed < 4.5 && before >= -5.2
    // On uneven slopes a skid can touch before the fitted plane. Retain
    // the generous catch there while bringing flat landings closer to contact.
    const banked = Math.hypot(this.groundPitch, this.groundRoll) > 0.12
    const catchHeight = !settle
      ? 0.14
      : banked || (this.vy > -0.28 && before < -0.28)
        ? 0.44
        : this.landing
          ? 0.16
          : 0.23
    if (this.hazard && this.y < bottom + 0.66) {
      this.vy = Math.max(1.5, this.vy)
      this.y = Math.max(bottom + 0.42, this.y)
      this.holdY = bottom + 2
      this.landing = false
    } else if (!this.hazard && this.y <= bottom + catchHeight && !rising) {
      if (settle || (this.speed < 3.5 && before >= -4.2)) {
        this.signal(this.deck ? 'On deck · E to exit' : 'Touchdown · E to exit')
        this.grounded = true
        this.aimYaw = this.yaw
        this.landing = false
        this.pitch = this.groundPitch
        this.roll = this.groundRoll
        this.vx = this.vy = this.vz = this.yawRate = this.pitchRate = this.rollRate = 0
        this.impact = clamp(-before / 6, 0.12, 1)
        this.y = this.holdY = bottom
        this.agl = 0
      } else {
        this.vx *= 0.83
        this.vz *= 0.83
        this.vy = Math.max(1.3, -before * 0.24)
        this.impact = 0.9
        this.holdY = bottom + 0.72
      }
    }
  }
}
