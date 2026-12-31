import {
  identity,
  link,
  recipe,
  resolveWorld,
  streams,
  type Recipe,
  type WorldLink,
} from '../world/recipe.ts'
export type Terrain = Recipe | { version: 1; world: 'aether' | 'kestrel'; seed: number }
export type Card = {
  photo?: Blob
  rolling?: boolean
  automaticFor?: string
  checksum?: string
  stop?: import('./places.ts').Stop
  id: string
  name: string
  terrain: Terrain
  played: number
  created: number
  preview?: Blob
  backup?: number
  archived?: boolean
}
export const terrainName = (t: Terrain) =>
  t.version !== 1 ? t.type : t.world === 'aether' ? 'Aether Rift' : 'Kestrel Basin'
export function definition(selection: WorldLink): Terrain {
  return (
    selection.recipe ?? { version: 1, world: selection.floating ? 'aether' : 'kestrel', seed: selection.seed }
  )
}
export function validateTerrain(t: Terrain): Terrain {
  if (
    t?.version === 1 &&
    (t.world === 'aether' || t.world === 'kestrel') &&
    typeof t.seed === 'number' &&
    (t.seed | 0) === t.seed
  )
    return { version: 1, world: t.world, seed: t.seed }
  if ((t?.version === 2 || t?.version === 3) && typeof t.seed === 'string' && typeof t.type === 'string') {
    const r = recipe(t.type, t.seed, t.tuning)
    if (r.version === t.version && r.seed === t.seed && r.type === t.type) return r
  }
  throw Error('Unsupported world generator or seed.')
}
export function selection(t: Terrain): WorldLink {
  if (t.version !== 1) return { recipe: t, seed: streams(t).ecology, floating: true, saveKey: identity(t) }
  return resolveWorld(new URLSearchParams({ world: t.world, seed: String(t.seed) }))
}
export function direct(t: Terrain): Card {
  return { id: 'direct:' + selection(t).saveKey, terrain: t, name: terrainName(t), played: 0, created: 0 }
}
export function legacy(key: string): Card | undefined {
  if (/^-?\d+$/.test(key)) return direct({ version: 1, world: 'kestrel', seed: Number(key) })
  if (/^aether:-?\d+$/.test(key)) return direct({ version: 1, world: 'aether', seed: Number(key.slice(7)) })
  const m = /^aether:v[23](t:([\d,]+))?:([a-z]+):([\s\S]+)$/i.exec(key)
  if (m) {
    try {
      const r = recipe(m[3], m[4], m[2]?.split(',').map(Number))
      if (identity(r) === key) return direct(r)
    } catch {
      /* Ignore keys from an unsupported generator. */
    }
  }
}
export function terrainURL(t: Terrain, base: URL) {
  const url = new URL(base.pathname, base.origin)
  if (t.version !== 1) return link(url, t)
  url.searchParams.set('world', t.world)
  url.searchParams.set('seed', String(t.seed))
  return url
}
export const managed = (card: Card) => card.id.startsWith('slot:')
export const dataKey = (c: Card) => (managed(c) ? c.id : selection(c.terrain).saveKey)
export function address(card: Card, base: URL) {
  const dest = terrainURL(card.terrain, base)
  if (managed(card)) dest.search = '?slot=' + card.id.slice(5)
  if (base.searchParams.get('renderer') === 'webgl') dest.searchParams.set('renderer', 'webgl')
  return dest
}
// A cabin can contain hundreds of parts. Count connected occupied map
// cells instead, including adjacent cells on either side of a boundary.
export function countOutposts(parts: { x: number; z: number }[]) {
  const cells = new Set(parts.map((p) => Math.floor(p.x / 32) + 256 * Math.floor(p.z / 32)))
  let groups = 0
  for (const cell of cells) {
    groups++
    const queue = [cell]
    cells.delete(cell)
    while (queue.length) {
      const p = queue.pop()!
      for (const d of [-257, -256, -255, -1, 1, 255, 256, 257]) if (cells.delete(p + d)) queue.push(p + d)
    }
  }
  return groups
}
