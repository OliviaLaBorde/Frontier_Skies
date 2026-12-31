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

export function pigmentByte(old: number, alpha: number, selected: boolean, erase: boolean, weight?: number) {
  // A light eraser on faint paint would otherwise round back to the same
  // value forever. Allow a one-byte cut where the brush can deposit a byte.
  const next = Math.round(old + ((erase ? 0 : 255 * (weight ?? Number(selected))) - old) * alpha)
  return erase && old > 0 && next === old && alpha * 255 >= 0.5 ? old - 1 : next
}

// Relative parts, independent of coverage. An empty array uses the selected swatch.
export function ratios(parts: number[]) {
  const sum = parts.reduce((a, b) => a + b, 0)
  return sum ? parts.map((v) => v / sum) : []
}

// Split the few available bytes of faint mixes across samples. Stable world
// coordinates give shared brick faces identical results. A seven-way dab at
// half a percent must not disappear because every component rounded to zero.
export function faintMix(weights: number[], alpha: number, x: number, z: number, y = 0) {
  const dose = Math.round(255 * alpha)
  let tally = ((x * 743 + z * 431 + y * 269) & 1023) / 1024
  return weights.map((w) => {
    const before = Math.floor(tally)
    tally += dose * w
    return Math.floor(tally) - before
  })
}
