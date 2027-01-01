import { openStorage, stores, result, commit, type Domain } from './database.ts'
import { type Archive, type Changes, checksum, validate } from './archive.ts'
import { direct, legacy, dataKey, managed, type Card, type Terrain } from './definition.ts'
import { DEFAULT_SEED } from '../world/field.ts'
import type { Part } from '../build/parts.ts'

async function opened<T>(fn: (db: IDBDatabase) => Promise<T>, key: number | string = '', domain?: Domain) {
  const db = await openStorage(key, domain)
  try {
    return await fn(db)
  } finally {
    db.close()
  }
}
// Back up and verify the saved layers before touching the active world. Direct
// terrain links still keep each layer in a different historical database.
export async function restartWorld(c: Card) {
  if (c.archived || c.backup) throw Error('Only playable worlds can be reset.')
  const backup = await duplicate(c, true)
  await snapshot(backup)
  const key = dataKey(c),
    k = records(key)
  const clear = (tx: IDBTransaction, domain: Domain) => {
    const store = tx.objectStore(domain)
    if (domain === 'surfaces') for (const id of Object.values(k)) store.delete(id)
    else store.delete(k.main)
  }
  const layers = ['outposts', 'journal', 'surfaces'] as const
  try {
    if (managed(c)) {
      await opened((db) => {
        const tx = db.transaction(stores, 'readwrite')
        return commit(tx, () => {
          for (const domain of layers) clear(tx, domain)
          tx.objectStore('worlds').put({ ...c, stop: undefined, photo: undefined }, c.id)
        })
      })
    } else {
      for (const domain of layers)
        await opened(
          (db) => {
            const tx = db.transaction(domain, 'readwrite')
            return commit(tx, () => clear(tx, domain))
          },
          key,
          domain,
        )
      await update(c, { stop: undefined, photo: undefined })
    }
  } catch {
    throw Error(
      'Reset interrupted. Your previous world is saved under Backups. Restore it before continuing.',
    )
  }
}
export function find(id: string): Promise<Card | undefined> {
  return opened((db) => result(db.transaction('worlds').objectStore('worlds').get(id)))
}
export async function selectedSlot(slot: string) {
  const card = await find('slot:' + slot)
  if (!card || card.backup || card.archived)
    throw Error(
      'This world is unavailable here. Open My Worlds or import an export from its original browser.',
    )
  return card
}
export function list(): Promise<Card[]> {
  return opened((db) => result(db.transaction('worlds').objectStore('worlds').getAll()))
}
export async function recent() {
  return (await list())
    .filter((c) => c.played && !c.backup && !c.archived)
    .sort((a, b) => b.played - a.played)[0]
}
// Direct links retain their old storage keys. Index them on demand without
// copying or altering the original saves, including terrain-only worlds.
export async function library(current: Card) {
  const cards = new Map<string, Card>()
  function add(c: Card) {
    cards.set(c.id, c)
  }
  for (const world of ['aether', 'kestrel'] as const) add(direct({ version: 1, world, seed: DEFAULT_SEED }))
  for (const table of ['outposts', 'journal', 'surfaces'] as const) {
    const keys = await opened(
      (db) => result(db.transaction(table).objectStore(table).getAllKeys()),
      '',
      table,
    )
    for (const key of keys) {
      if (typeof key !== 'string' || !/^(kestrel|rock|landscape):v1:/.test(key)) continue
      const card = legacy(key.slice(key.indexOf(':v1:') + 4))
      if (card) add(card)
    }
  }
  add(current)
  for (const c of await list()) add(c)
  return [...cards.values()].sort((a, b) => (b.played || b.created) - (a.played || a.created))
}
export function update(
  c: Card,
  patch: Partial<Pick<Card, 'name' | 'played' | 'preview' | 'archived' | 'photo' | 'rolling' | 'stop'>>,
) {
  return opened((db) => {
    const tx = db.transaction('worlds', 'readwrite')
    return commit(tx, () => {
      const store = tx.objectStore('worlds'),
        read = store.get(c.id)
      read.onsuccess = () => {
        if (!read.result && managed(c)) {
          tx.abort()
          return
        }
        store.put({ ...(read.result ?? c), ...patch }, c.id)
      }
    })
  })
}
const records = (key: number | string) => ({
  main: 'kestrel:v1:' + key,
  rock: 'rock:v1:' + key,
  paint: 'landscape:v1:' + key,
})
export function parts(c: Card): Promise<Part[]> {
  const key = dataKey(c)
  return opened(
    async (db) =>
      (await result(db.transaction('outposts').objectStore('outposts').get(records(key).main))) ?? [],
    key,
    'outposts',
  )
}
export async function snapshot(c: Card): Promise<Archive> {
  const key = dataKey(c),
    k = records(key)
  const take = (tx: IDBTransaction, t: Domain, id: string) => result(tx.objectStore(t).get(id))
  function surface(tx: IDBTransaction) {
    return Promise.all([
      take(tx, 'surfaces', k.main),
      take(tx, 'surfaces', k.rock),
      take(tx, 'surfaces', k.paint),
    ])
  }
  const [parts, book, [ground, rocks, paint]] = managed(c)
    ? await opened((db) => {
        const tx = db.transaction(stores)
        return Promise.all([take(tx, 'outposts', k.main), take(tx, 'journal', k.main), surface(tx)])
      })
    : await Promise.all([
        opened((db) => take(db.transaction('outposts'), 'outposts', k.main), key, 'outposts'),
        opened((db) => take(db.transaction('journal'), 'journal', k.main), key, 'journal'),
        opened((db) => surface(db.transaction('surfaces')), key, 'surfaces'),
      ])
  const a = { name: c.name, terrain: c.terrain, changes: { parts, book, ground, rocks, paint } }
  if (c.backup && c.checksum !== undefined && checksum(a) !== c.checksum)
    throw Error('Backup integrity check failed. Choose a different backup.')
  return a
}
// Published only if every record fits. add() also protects against any key collision.
export async function create(
  name: string,
  terrain: Terrain,
  preview?: Blob,
  changes: Changes = {},
  backup = false,
  photo?: Blob,
  automaticFor?: string,
) {
  name = name.trim()
  validate({ name, terrain, changes })
  const id = 'slot:' + crypto.randomUUID(),
    now = Date.now()
  const card: Card = {
    id,
    name,
    terrain,
    created: now,
    played: 0,
    preview,
    photo,
    ...(backup ? { backup: now, checksum: checksum({ name, terrain, changes }), automaticFor } : {}),
  }
  const k = records(id)
  await opened((db) => {
    const tx = db.transaction(stores, 'readwrite')
    return commit(tx, () => {
      const cards = tx.objectStore('worlds')
      // Rotate within the same write transaction. A quota failure rolls
      // back the entire replacement, including any evictions.
      if (automaticFor) {
        const read = cards.getAll()
        read.onsuccess = () => {
          const prior: Card[] = read.result.filter((c: Card) => c.backup && c.automaticFor === automaticFor)
          prior.sort((a, b) => b.created - a.created)
          for (const old of prior.slice(2)) erase(tx, old.id)
        }
      }
      cards.add(card, id)
      const { parts, book, ground, rocks, paint } = changes
      if (parts) tx.objectStore('outposts').add(parts, k.main)
      if (book) tx.objectStore('journal').add(book, k.main)
      const surfaces = tx.objectStore('surfaces')
      if (ground) surfaces.add(ground, k.main)
      if (rocks) surfaces.add(rocks, k.rock)
      if (paint) surfaces.add(paint, k.paint)
    })
  })
  return card
}
export async function duplicate(c: Card, backup: boolean, automatic = false) {
  const { changes } = await snapshot(c)
  return create(
    backup ? c.name : c.name.slice(0, 54) + ' · Copy',
    c.terrain,
    c.preview,
    changes,
    backup,
    c.photo,
    automatic && backup ? c.id : undefined,
  )
}
function erase(tx: IDBTransaction, id: string) {
  const k = records(id)
  tx.objectStore('worlds').delete(id)
  tx.objectStore('outposts').delete(k.main)
  tx.objectStore('journal').delete(k.main)
  for (const key of Object.values(k)) tx.objectStore('surfaces').delete(key)
}
export function remove(c: Card) {
  if (!managed(c) || !(c.backup || c.archived)) throw Error('Archive a world before removing it.')
  return opened((db) => {
    const tx = db.transaction(stores, 'readwrite')
    return commit(tx, () => {
      const store = tx.objectStore('worlds'),
        read = store.get(c.id)
      read.onsuccess = () => {
        if (!read.result?.archived && !read.result?.backup) {
          tx.abort()
          return
        }
        erase(tx, c.id)
      }
    })
  })
}
