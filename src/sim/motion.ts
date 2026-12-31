import { clamp } from '../world/noise.ts'

export const defaults = {
  slowSpeed: 1.5,
  look: 100,
  flightLook: 100,
  bob: 75,
  fov: 0,
  reduced: false,
}
export type Motion = typeof defaults
export const ranges = {
  slowSpeed: [0.25, 4, 0.25],
  look: [25, 200, 5],
  flightLook: [25, 200, 5],
  bob: [0, 100, 5],
  fov: [-8, 14, 1],
} as const

export function motionSettings(value: unknown): Motion {
  const settings = { ...defaults }
  if (!value || typeof value !== 'object') return settings
  const data = value as Partial<Motion>
  settings.reduced = data.reduced === true
  for (const id of Object.keys(ranges) as (keyof typeof ranges)[]) {
    const v = data[id],
      [min, max, step] = ranges[id]
    if (typeof v === 'number' && Number.isFinite(v))
      settings[id] = clamp(Math.round(v / step) * step, min, max)
  }
  return settings
}

// Keep collision and jumping on the true walking surface. Absorb abrupt
// changes at the eye only, in fixed ticks, with a bounded settling distance.
export function stepOffset(offset: number, rise: number, supported: boolean) {
  if (!supported || Math.abs(rise) > 0.45) return 0
  const next = clamp(offset - rise, -0.32, 0.22) * 0.8
  return Math.abs(next) < 0.0005 ? 0 : next
}
