import type { Part } from '../parts.ts'
export const fittings = [
  ['downlight', 'Recessed spot', 'Lighting', 'Aim at a ceiling • Focused warm pool'],
  ['led', 'Linear LED', 'Lighting', '2 m ceiling strip • R turns'],
  ['pendant', 'Copper pendant', 'Lighting', 'Suspended opal diffuser • Aim at a ceiling'],
  ['fluorescent', 'Twin fluorescent', 'Lighting', 'Caged workshop tubes • R turns'],
  ['sconce', 'Wall sconce', 'Lighting', 'Brass and frosted glass • Aim at either wall face'],
  ['cove', 'Indirect wall wash', 'Lighting', 'Grazing uplight • Aim below the ceiling'],
  ['deskLamp', 'Task lamp', 'Lighting', 'Aim at a table or shelf • R turns'],
  ['floorLamp', 'Tripod floor lamp', 'Lighting', 'Linen shade and timber legs'],
  ['yardSpot', 'Exterior spotlight', 'Lighting', 'Aim at a wall • Lights the approach below'],
  ['inset', 'Ground light', 'Lighting', 'Low profile uplight • Aim at ground or deck'],
  ['emergency', 'Emergency red', 'Lighting', 'Caged red light • Aim at a wall'],
  ['switchPanel', 'Wall switch', 'Lighting', 'Aim at a wall • I links fixtures • E toggles circuit'],
] as const
export type Fitting = (typeof fittings)[number][0]
const kinds = new Set<string>(fittings.map((a) => a[0]))
export const fitting = (k: string): k is Fitting => kinds.has(k)
export const ceiling = (k: string) => ['lamp', 'led', 'downlight', 'pendant', 'fluorescent'].includes(k)
export const mounted = (k: string) => ['switchPanel', 'emergency', 'sconce', 'cove', 'yardSpot'].includes(k)
export const size: Record<Fitting, [number, number, number]> = {
  downlight: [0.31, 0.066, 0.31],
  led: [2, 0.077, 0.103],
  pendant: [0.56, 0.946, 0.56],
  fluorescent: [1.68, 0.21, 0.4],
  sconce: [0.22, 0.54, 0.2],
  cove: [1.78, 0.145, 0.19],
  deskLamp: [0.34, 0.53, 0.38],
  floorLamp: [0.61, 1.77, 0.61],
  yardSpot: [0.51, 0.45, 0.55],
  inset: [0.32, 0.065, 0.32],
  emergency: [0.25, 0.46, 0.23],
  switchPanel: [0.19, 0.275, 0.062],
}
export type Settings = {
  kelvin: number
  color: string
  intensity: number
  range: number
  dusk: boolean
  group: number
}
// Origin relative to the part pivot, beam axis in local Y/Z and cosine
// of the outer angle. Long diffusers also have a half span on local X.
const down = { aimY: -1, cone: -0.28 }
const source = (
  height: number,
  kelvin: number,
  range: number,
  options: Partial<{
    color: string
    power: number
    offset: number
    aimY: number
    aimZ: number
    cone: number
    halfSpan: number
    fill: number
  }> = {},
) => ({
  height,
  kelvin,
  range,
  color: '',
  power: 2.58,
  offset: 0,
  aimY: 0,
  aimZ: 0,
  cone: -2,
  halfSpan: 0,
  fill: 0,
  ...options,
})
const profiles = {
  lamp: source(-0.26, 3400, 12, { ...down, halfSpan: 0.6, power: 2.18 }),
  beacon: source(0.96, 5600, 7, { color: '#7ddfff' }),
  flood: source(5.12, 4800, 14, { power: 4.2 }),
  warning: source(1.04, 4000, 6, { color: '#ff3215', power: 1.6 }),
  evac: source(0.68, 5000, 7, { color: '#80f4ff' }),
  downlight: source(-0.103, 3100, 7, { ...down, cone: 0.67, power: 3.8 }),
  led: source(-0.135, 5200, 7, { ...down, halfSpan: 0.97 }),
  pendant: source(-0.93, 2550, 7, { ...down, cone: -1, fill: 0.12 }),
  fluorescent: source(-0.225, 4900, 10, { ...down, halfSpan: 0.765 }),
  sconce: source(0.27, 2550, 5, { offset: -0.06 }),
  cove: source(0.2, 2850, 5, {
    aimY: 0.98,
    aimZ: -0.19,
    offset: -0.06,
    cone: 0.02,
    power: 2.4,
    halfSpan: 0.84,
    fill: 0.16,
  }),
  deskLamp: source(0.37, 3200, 3, { ...down, offset: -0.08, cone: 0.28, power: 1.85 }),
  floorLamp: source(1.49, 2400, 6, { power: 1.85 }),
  yardSpot: source(0.17, 4250, 13, { offset: -0.26, aimY: -0.54, aimZ: -0.842, cone: 0.61, power: 3.8 }),
  inset: source(0.105, 3900, 5, { aimY: 1, cone: 0.55 }),
  emergency: source(0.24, 4000, 6, { color: '#ff2815', power: 1.9 }),
}
const fallback = source(0, 3400, 6)
export const emits = (k: string) => Object.hasOwn(profiles, k)
export const profile = (k: string) => profiles[k as keyof typeof profiles] ?? fallback
export function defaults(k: string): Settings {
  const { kelvin, range, color } = profile(k)
  return { kelvin, range, color, intensity: 1, dusk: false, group: k === 'switchPanel' ? 1 : 0 }
}
export function validLight(p: Part) {
  const v = p.light
  if (v === undefined) return true
  return (
    !!v &&
    (Object.hasOwn(profiles, p.kind) || p.kind === 'switchPanel') &&
    Number.isInteger(v.group) &&
    v.group >= (p.kind === 'switchPanel' ? 1 : 0) &&
    v.group <= 12 &&
    Number.isInteger(v.kelvin) &&
    v.kelvin >= 1800 &&
    v.kelvin <= 8000 &&
    typeof v.color === 'string' &&
    (!v.color || /^#[0-9a-f]{6}$/i.test(v.color)) &&
    typeof v.dusk === 'boolean' &&
    Number.isFinite(v.intensity) &&
    v.intensity >= 0.1 &&
    v.intensity <= 3 &&
    Number.isFinite(v.range) &&
    v.range >= 2 &&
    v.range <= 20
  )
}
// Interpolate white points in the game's display-referred palette.
const whites = [
  [1800, 255, 121, 43],
  [2400, 255, 152, 74],
  [3200, 255, 183, 117],
  [4000, 255, 207, 159],
  [5000, 255, 229, 206],
  [6500, 249, 249, 255],
  [8000, 191, 218, 255],
]
export function rgb(v: Settings) {
  if (v.color) return [1, 3, 5].map((i) => parseInt(v.color.slice(i, i + 2), 16) / 255)
  const j = whites.findIndex((w, i) => i > 0 && w[0] >= v.kelvin)
  const a = whites[j - 1],
    b = whites[j],
    t = (v.kelvin - a[0]) / (b[0] - a[0])
  return [1, 2, 3].map((i) => (a[i] + (b[i] - a[i]) * t) / 255)
}
export const circuit = (p: Part) => p.light?.group ?? (p.kind === 'switchPanel' ? 1 : 0)
export function powerGrid(parts: Part[]) {
  const disabled = new Set(parts.filter((p) => p.kind === 'switchPanel' && !p.active).map(circuit))
  return (p: Part) => p.active && !disabled.has(circuit(p))
}
export function toggleLights(parts: Part[], p: Part) {
  const list =
    p.kind === 'switchPanel'
      ? parts.filter((v) => v.kind === 'switchPanel' && circuit(v) === circuit(p))
      : [p]
  const active = p.kind === 'switchPanel' ? !powerGrid(list)(p) : !p.active
  return list.map((v) => ({ ...v, active }))
}
export function dusk(night: number) {
  const a = Math.min(1, Math.max(0, (night - 0.14) / 0.56))
  return a * a * (3 - 2 * a)
}
