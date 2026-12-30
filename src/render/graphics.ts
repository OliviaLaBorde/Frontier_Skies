// Browser preferences, independent of each world's recipe and saved edits.
// Ranges are integer UI units. Keep exact scale divisors for the original presets.
export const sliders = {
  terrain: [60, 180, 1],
  trees: [55, 180, 1],
  grassRange: [20, 65, 1],
  density: [0, 150, 5],
  shadowRange: [36, 140, 1],
} as const
export const choices = {
  canopy: [400, 800, 1200, 2000, 3200, 0],
  shadow: [512, 1024, 1536, 2048, 3072],
  water: [0, 512, 896, 1280],
  lights: [12, 20, 28],
  atmosphere: [0, 1],
  scale: [1.5, 1.35, 1 / 0.85, 1, 0.85, 0.8],
  adaptive: [0, 1, 2],
  cap: [0, 30, 45, 60, 90, 120, 144],
} as const
export type Field = keyof typeof sliders | keyof typeof choices
export type Graphics = Record<Field, number>
const balanced: Graphics = {
  terrain: 100,
  trees: 100,
  canopy: 0,
  grassRange: 53,
  density: 100,
  shadowRange: 76,
  shadow: 1536,
  water: 896,
  lights: 28,
  atmosphere: 1,
  scale: 1,
  adaptive: 1,
  cap: 0,
}
export const presets = {
  economy: {
    ...balanced,
    scale: 1.35,
    water: 512,
    shadow: 1024,
    terrain: 72,
    trees: 72,
    density: 50,
    atmosphere: 0,
    adaptive: 0,
  },
  balanced,
  ultra: {
    ...balanced,
    scale: 0.85,
    water: 1280,
    shadow: 2048,
    terrain: 135,
    trees: 135,
    density: 140,
    adaptive: 0,
  },
}
export type Quality = keyof typeof presets | 'custom'
export interface Preferences {
  quality: Quality
  balancedAuto: boolean
  custom: Graphics
}
export const graphicsKey = 'frontier.graphics.v1'

export function defaults(balancedAuto = true): Preferences {
  return { quality: 'balanced', balancedAuto, custom: { ...balanced, adaptive: balancedAuto ? 1 : 0 } }
}

export function activeGraphics(p: Preferences): Graphics {
  if (p.quality === 'custom') return p.custom
  if (p.quality === 'balanced' && !p.balancedAuto) return { ...balanced, adaptive: 0 }
  return presets[p.quality]
}

export function readGraphics(): Preferences {
  try {
    const p = defaults(localStorage.getItem('frontier.resolution') !== 'native')
    const saved = JSON.parse(localStorage.getItem(graphicsKey) ?? 'null')
    if (
      typeof saved?.quality === 'string' &&
      (saved.quality === 'custom' || Object.hasOwn(presets, saved.quality))
    )
      p.quality = saved.quality
    if (typeof saved?.balancedAuto === 'boolean') p.balancedAuto = saved.balancedAuto
    for (const field of Object.keys(sliders) as (keyof typeof sliders)[]) {
      const value = saved?.custom?.[field]
      const [min, max, step] = sliders[field]
      if (Number.isInteger(value) && value >= min && value <= max && (value - min) % step === 0)
        p.custom[field] = value
    }
    for (const field of Object.keys(choices) as (keyof typeof choices)[]) {
      const value = saved?.custom?.[field]
      if ((choices[field] as readonly number[]).includes(value)) p.custom[field] = value
    }
    return p
  } catch {
    return defaults()
  }
}
export function saveGraphics(p: Preferences) {
  try {
    localStorage.setItem(graphicsKey, JSON.stringify(p))
    return true
  } catch {
    return false
  }
}
export function treeRadius(alien: boolean, percent: number) {
  return ((alien ? 99 : 83) * percent) / 100
}
