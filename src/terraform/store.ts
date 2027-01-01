import { saving } from '../worlds/writes.ts'
import { openStorage } from '../worlds/database.ts'
import { vaults, differential, compose } from '../world/vaults'
import type { Formation } from '../world/formation'
import { Landscape, type Snapshot as LandscapeData } from './landscape.ts'
import { Mine, mines } from './mine.ts'
import { Earth, type Snapshot } from './field.ts'
import { pocket, type DigSite } from './digSite.ts'

export async function openEarth(heights: Float32Array, seed: number | string, formation?: Formation) {
  const earth = new Earth(heights)
  const landscape = new Landscape()
  const mine = new Mine(heights)
  const base = formation ? vaults(heights, formation.portals, formation.seeds.geology) : undefined
  if (base) mine.load(structuredClone(base))
  mines.set(heights, mine)
  const key = 'kestrel:v1:' + seed
  const store = 'surfaces'
  let db: IDBDatabase | undefined
  let status = 'Saved locally'
  try {
    db = await openStorage(seed, 'surfaces')
    const connection = db
    const data = await new Promise<Snapshot | undefined>((resolve, reject) => {
      const req = connection.transaction(store).objectStore(store).get(key)
      req.onsuccess = () => resolve(req.result)
      req.onerror = () => reject(req.error)
    })
    if (data !== undefined) earth.load(data)
    const blocks = await new Promise<unknown>((resolve, reject) => {
      const req = connection
        .transaction(store)
        .objectStore(store)
        .get('rock:v1:' + seed)
      req.onsuccess = () => resolve(req.result)
      req.onerror = () => reject(req.error)
    })
    if (blocks !== undefined) {
      const data = base ? compose(base, blocks) : blocks
      if (base) {
        // Validate the overlay before replacing any of the live generated blocks.
        const trial = new Mine(heights)
        trial.load(data)
        mine.blocks.clear()
      }
      mine.load(data)
    }
    const surface = await new Promise<LandscapeData | undefined>((resolve, reject) => {
      const req = connection
        .transaction(store)
        .objectStore(store)
        .get('landscape:v1:' + seed)
      req.onsuccess = () => resolve(req.result)
      req.onerror = () => reject(req.error)
    })
    if (surface !== undefined) landscape.load(surface)
    connection.onversionchange = () => {
      connection.close()
      db = undefined
      status = 'Session only'
    }
    window.addEventListener('pagehide', (e) => {
      if (!e.persisted) connection.close()
    })
  } catch {
    db?.close()
    db = undefined
    status = 'Session only'
  }
  // Only open the room once the landmark has passed the old-save checks.
  // The generated air is baseline, and a saved cut can only enlarge it.
  function openPocket(site: DigSite) {
    if (!base) return
    const bay = pocket(earth.original, site)
    for (const [id, block] of bay) {
      base.set(id, block)
      const saved = mine.blocks.get(id)
      if (saved)
        bay.set(
          id,
          block.map((v, i) => Math.max(v, saved[i])),
        )
    }
    mine.load(bay)
  }
  function save(volume: boolean | 'landscape' = false) {
    if (!db) return
    saving(
      seed,
      'terrain.' + volume,
      (s) => {
        status = s === 'Saved' ? 'Saved locally' : s
      },
      () => save(volume),
      () => {
        const tx = db!.transaction(store, 'readwrite')
        if (volume === 'landscape') {
          const name = 'landscape:v1:' + seed
          if (landscape.pages.size || landscape.removed.size || landscape.lumen.size)
            tx.objectStore(store).put(landscape.snapshot(), name)
          else tx.objectStore(store).delete(name)
        } else if (volume) {
          const changes = base ? differential(mine, base) : mine.snapshot()
          if (changes.size) tx.objectStore(store).put(changes, 'rock:v1:' + seed)
          else tx.objectStore(store).delete('rock:v1:' + seed)
        } else if (earth.offsets.size) tx.objectStore(store).put(earth.snapshot(), key)
        else tx.objectStore(store).delete(key)
        return tx
      },
    )
  }
  return {
    earth,
    openPocket,
    mine,
    landscape,
    save,
    get status() {
      return status
    },
  }
}
export type EarthStore = Awaited<ReturnType<typeof openEarth>>
