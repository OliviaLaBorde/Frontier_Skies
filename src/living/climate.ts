import { clamp, hash, mix, smooth } from '../world/noise.ts'

export const skies = ['Clear', 'Clouds', 'Rain', 'Mist'] as const
export type Weather = (typeof skies)[number]
export type Mode = Weather | 'Auto'
// Fraction of overcast, rain intensity, valley fog, wind speed in m/s.
const profiles: Record<Weather, number[]> = {
  Clear: [0, 0, 0, 2.4],
  Clouds: [0.66, 0, 0.09, 6.4],
  Rain: [1, 1, 0.24, 11.8],
  Mist: [0.58, 0, 1, 1.6],
}
export function forecast(seed: number, front: number): Weather {
  if (front === 0) return 'Clear'
  const odd = front % 2 === 1
  const index = hash(Math.floor(front / 2), 12, seed) % 10
  if (odd) return index < 7 ? 'Clouds' : 'Mist'
  return hash(front, 8, seed) % 10 < 5 ? 'Rain' : 'Clear'
}
export class Climate {
  seed: number
  hour: number
  dayMinutes = 48
  mode: Mode = 'Auto'
  weather: Weather = 'Clear'
  seconds = 0
  cloud = 0
  rain = 0
  fog = 0
  wet = 0
  windX = 0
  windZ = 0
  driftX = 0
  driftZ = 0
  private speed = 0
  private from: number[] = []
  private transition = 0
  private duration = 1
  private front = 0
  private due = 0
  constructor(seed: number, hour: number) {
    this.seed = seed
    this.hour = hour % 24
    this.due = 112 + (hash(0, 7, seed) % 56)
    this.set('Auto', true)
  }
  set(mode: Mode, immediate = false) {
    this.mode = mode
    this.change(mode === 'Auto' ? forecast(this.seed, this.front) : mode, immediate ? 0 : 6)
    if (immediate) {
      this.tick(0)
      this.wet = this.rain
    }
  }
  private change(weather: Weather, seconds: number) {
    this.weather = weather
    this.from = [this.cloud, this.rain, this.fog, this.speed]
    this.duration = seconds
    this.transition = 0
  }
  tick(dt: number) {
    this.seconds += dt
    if (this.dayMinutes > 0) this.hour = (this.hour + (dt * 0.4) / this.dayMinutes) % 24
    if (this.seconds >= this.due) {
      this.front++
      this.due += 95 + (hash(this.front, 7, this.seed) % 100)
      if (this.mode === 'Auto') this.change(forecast(this.seed, this.front), 35)
    }
    this.transition += dt
    const t = this.duration ? smooth(0, 1, this.transition / this.duration) : 1
    const target = profiles[this.weather]
    this.cloud = mix(this.from[0], target[0], t)
    this.rain = mix(this.from[1], target[1], t)
    this.fog = mix(this.from[2], target[2], t)
    this.speed = mix(this.from[3], target[3], t)
    this.wet += (this.rain - this.wet) * (1 - Math.exp(-dt / (this.rain > this.wet ? 4 : 65)))
    const a = this.seconds,
      b = a + (this.seed % 374)
    const theta = 1.1 + Math.sin(b * 0.021) * 0.86 + Math.sin(b * 0.197) * 0.19
    const gust =
      this.speed * (1 + 0.21 * Math.sin(b * 1.351) + 0.095 * Math.cos(a * 2.3) + 0.1 * Math.sin(b * 0.441))
    this.windX = gust * Math.sin(theta)
    this.windZ = gust * Math.cos(theta)
    this.driftX += this.windX * dt
    this.driftZ += this.windZ * dt
  }
  // Rest advances the weather timeline too. A paused clock uses the
  // standard 48 minute cycle for this explicit skip, then stays paused.
  rest(hours: number) {
    const wake = (this.hour + hours) % 24
    let left = (hours * (this.dayMinutes || 48)) / 0.4
    while (left > 0) {
      const step = Math.min(1, left)
      this.tick(step)
      left -= step
    }
    this.hour = wake
  }
  get outlook() {
    return this.mode === 'Auto' ? forecast(this.seed, this.front + 1) : this.mode
  }
  get wind() {
    return Math.hypot(this.windX, this.windZ)
  }
  get bearing() {
    return (Math.round((Math.atan2(this.windX, this.windZ) * 180) / Math.PI) + 360) % 360
  }
  get reading() {
    return this.weather + '  ·  ' + Math.round(this.wind) + ' m/s'
  }
}
export function celestial(hour: number) {
  const a = ((hour - 6) * Math.PI) / 12
  const elevation = Math.sin(a)
  const night = 1 - smooth(-0.145, 0.125, elevation)
  const phase = (hour * Math.PI) / 12
  const daylight = [Math.cos(a), Math.max(0.033, elevation * 0.86), -0.12 + Math.cos(a) * 0.04] as const
  const lunar = [-Math.sin(phase), Math.max(0.032, 0.46 * Math.cos(phase)), 0.88] as const
  return { night, daylight, lunar, isMoon: elevation < -0.145, twilight: clamp(1 - Math.abs(elevation) * 4) }
}
