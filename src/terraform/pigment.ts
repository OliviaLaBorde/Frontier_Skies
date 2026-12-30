import { clamp } from '../world/noise.ts'

// At half a percent even a single dab can register in an 8-bit channel.
export const paintStep = 0.5
export const paintPercent = (strength: number) => Math.round((strength * 100) / paintStep) * paintStep

export function wheelStrength(strength: number, direction: number) {
  const percent = paintPercent(strength)
  if (percent > 10 && direction < 0) return Math.max(10, percent - 5) / 100
  const step = percent >= 10 && direction > 0 ? 5 : paintStep
  return clamp(percent + direction * step, paintStep, 100) / 100
}

export function pigmentByte(old: number, alpha: number, selected: boolean, erase: boolean) {
  // A light eraser on faint paint would otherwise round back to the same
  // value forever. Allow a one-byte cut where the brush can deposit a byte.
  const next = Math.round(old + ((selected && !erase ? 255 : 0) - old) * alpha)
  return erase && old > 0 && next === old && alpha * 255 >= 0.5 ? old - 1 : next
}
