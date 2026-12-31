import { DEFAULT_SEED } from './field.ts'
import { hash } from './noise.ts'

export const types = [
  'Continental',
  'Archipelago',
  'Fractured',
  'Caldera',
  'Highlands',
  'Verdant',
  'Mineral',
] as const
export type WorldType = (typeof types)[number]
export const controls = [
  'Fragmentation',
  'Ruggedness',
  'Vegetation',
  'Biome diversity',
  'Water coverage',
] as const
export type Tuning = [number, number, number, number, number]
export const defaults: Tuning = [50, 50, 50, 50, 50]
export const district = 'Veyra'
export type Recipe = ({ version: 2; type: WorldType } | { version: 3; type: typeof district }) & {
  seed: string
  tuning?: Tuning
}
export function readTuning(value: unknown): Tuning | undefined {
  if (value === undefined) return
  if (
    !Array.isArray(value) ||
    value.length !== 5 ||
    !value.every((n) => Number.isInteger(n) && n >= 0 && n <= 100)
  )
    throw Error('Invalid terrain controls')
  if (value.some((n) => n !== 50)) return value.slice() as Tuning
}
function parseTuning(raw: string | null) {
  if (raw === null) return
  if (!/^\d{1,3}(,\d{1,3}){4}$/.test(raw)) throw Error('Invalid terrain controls')
  return readTuning(raw.split(',').map(Number))
}
export type WorldLink = { seed: number; floating: boolean; recipe?: Recipe; saveKey: number | string }

// The full canonical string identifies a save. The 32-bit hash is only
// used for procedural choices, so a hash collision cannot merge two saves.
export const seedLimit = 64
export const seedCharacters = (source: string) =>
  Array.from(source.normalize('NFC').trim().replace(/\s+/gu, ' '))
export function normalizeSeed(source: string) {
  const s = seedCharacters(source).slice(0, seedLimit).join('').trim()
  if (!s) return String(DEFAULT_SEED)
  return /^[+-]?\d+$/.test(s) ? BigInt(s).toString() : s
}
export function recipe(type: string, seed: string, values?: unknown): Recipe {
  const tuning = readTuning(values)
  const options = { seed: normalizeSeed(seed), ...(tuning ? { tuning } : {}) }
  if (type.toLowerCase() === district.toLowerCase()) return { version: 3, type: district, ...options }
  const chosen = types.find((t) => t.toLowerCase() === type.toLowerCase())
  if (!chosen) throw Error('Unknown Aether terrain type')
  return { version: 2, type: chosen, ...options }
}
export function identity(r: Recipe) {
  return 'aether:v' + r.version + (r.tuning ? 't:' + r.tuning.join(',') : '') + ':' + r.type + ':' + r.seed
}
export function streams(r: Recipe) {
  let id = 2166136261
  // A single slider should change its own feature without rerolling the whole map.
  for (const c of identity({ ...r, tuning: undefined })) id = Math.imul(id ^ c.codePointAt(0)!, 16777619)
  return {
    geography: hash(1, 0, id),
    geology: hash(2, 0, id),
    ecology: hash(3, 0, id),
    climate: hash(4, 0, id),
    landmarks: hash(5, 0, id),
  }
}
export function resolveWorld(p: URLSearchParams): WorldLink {
  const world = p.get('world')
  if (world === 'aether-v2' || world === 'aether-v3') {
    const fallback = world === 'aether-v3' ? district : types[0]
    const choice = recipe(p.get('type') ?? fallback, p.get('seed') ?? '', parseTuning(p.get('tune')))
    if (world !== 'aether-v' + choice.version) throw Error('Terrain type does not match generator version')
    return { recipe: choice, floating: true, seed: streams(choice).ecology, saveKey: identity(choice) }
  }
  if (world?.startsWith('aether-v')) throw Error('Unsupported Aether generator version')
  const seed = Number(p.get('seed') ?? DEFAULT_SEED) | 0
  const floating = world !== 'kestrel'
  return { seed, floating, saveKey: floating ? 'aether:' + seed : seed }
}
export function link(url: URL, r: Recipe) {
  const params = url.searchParams
  params.delete('slot')
  if (r.tuning) params.set('tune', r.tuning.join(','))
  else params.delete('tune')
  params.set('world', 'aether-v' + r.version)
  params.set('type', r.type.toLowerCase())
  params.set('seed', r.seed)
  return url
}
