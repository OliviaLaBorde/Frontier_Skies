import type { Site } from './sites.ts'
import { HALF } from '../world/field.ts'
import type { XYZ } from '../build/parts.ts'
export type Pin = { x: number; z: number; label: string; altitude?: number }
export type Cargo = { id: string; name: string; box?: string }
export type RecordBook = {
  visited: string[]
  samples: string[]
  pin: Pin | null
  cargo?: Cargo[]
  restHour?: number
}
export function bearing(from: { x: number; z: number }, to: { x: number; z: number }) {
  const x = to.x - from.x,
    z = to.z - from.z
  const degrees = (360 + Math.round((Math.atan2(x, z) * 180) / Math.PI)) % 360
  return { degrees, distance: Math.hypot(x, z) }
}
export const distanceText = (n: number) => (n >= 1000 ? (n / 1000).toFixed(2) + ' km' : Math.round(n) + ' m')
export const degreesText = (n: number) => String(n).padStart(3, '0') + '°'
export class Journal {
  readonly visited = new Set<string>()
  readonly samples = new Set<string>()
  readonly sites: Site[]
  readonly cargo = new Map<string, Cargo>()
  restHour?: number
  pin: Pin | null = null
  storage = 'Saved locally'
  save: (value: RecordBook) => void
  constructor(sites: Site[], save: (s: RecordBook) => void = () => {}, data?: Partial<RecordBook>) {
    this.sites = sites
    this.save = save
    for (const site of sites) {
      if (Array.isArray(data?.visited) && data.visited.includes(site.id)) this.visited.add(site.id)
      if (Array.isArray(data?.samples) && data.samples.includes(site.id)) this.samples.add(site.id)
    }
    if (typeof data?.restHour === 'number' && data.restHour >= 0 && data.restHour < 24)
      this.restHour = data.restHour
    if (Array.isArray(data?.cargo))
      for (const bag of data.cargo) {
        if (
          !bag ||
          typeof bag.id !== 'string' ||
          typeof bag.name !== 'string' ||
          !bag.name.trim() ||
          bag.name.length > 48 ||
          (bag.box !== undefined && typeof bag.box !== 'string')
        )
          continue
        if (bag.id.startsWith('sample:') && !this.samples.has(bag.id.slice(7))) continue
        this.cargo.set(bag.id, { ...bag })
      }
    for (const site of sites) if (this.samples.has(site.id)) this.addSample(site)
    const p = data?.pin
    if (
      p &&
      typeof p.label === 'string' &&
      Number.isFinite(p.x) &&
      Number.isFinite(p.z) &&
      Math.max(Math.abs(p.x), Math.abs(p.z)) <= HALF
    )
      this.pin = p
  }
  private addSample(site: Site) {
    const id = 'sample:' + site.id
    if (!this.cargo.has(id)) this.cargo.set(id, { id, name: site.stone })
  }
  rest(hour: number) {
    this.restHour = hour
    this.record()
  }
  pack(label: string) {
    const name = label.trim().slice(0, 48)
    if (!name) return
    const id = crypto.randomUUID()
    this.cargo.set(id, { id, name })
    this.record()
    return id
  }
  transfer(id: string, box?: string) {
    const bag = this.cargo.get(id)
    if (!bag) return
    this.cargo.set(id, { ...bag, box })
    this.record()
  }
  unpack(id: string) {
    if (id.startsWith('sample:')) return
    if (this.cargo.delete(id)) this.record()
  }
  private record() {
    this.save({
      visited: [...this.visited],
      samples: [...this.samples],
      pin: this.pin,
      ...(this.cargo.size ? { cargo: [...this.cargo.values()] } : {}),
      ...(this.restHour !== undefined ? { restHour: this.restHour } : {}),
    })
  }
  mark(pin: Pin | null) {
    this.pin = pin
    this.record()
  }
  discover(p: XYZ) {
    for (const site of this.sites) {
      if (
        !this.visited.has(site.id) &&
        Math.hypot(p.x - site.x, p.z - site.z) < 79 &&
        Math.abs(p.y - site.y) < 112
      ) {
        this.visited.add(site.id)
        this.record()
        return site
      }
    }
  }
  nearby(p: XYZ) {
    return this.sites.find(
      (s) =>
        !this.samples.has(s.id) &&
        Math.hypot(s.sample.x - p.x, s.sample.z - p.z) < 5.2 &&
        Math.abs(p.y - s.sample.y) < 4.7,
    )
  }
  collect(p: XYZ) {
    const s = this.nearby(p)
    if (s) {
      this.visited.add(s.id)
      this.samples.add(s.id)
      this.addSample(s)
      this.record()
    }
    return s
  }
}
export async function openJournal(seed: number | string, sites: Site[]) {
  const key = 'kestrel:v1:' + seed
  let database: IDBDatabase | undefined
  try {
    const db = (database = await new Promise<IDBDatabase>((resolve, reject) => {
      const req = indexedDB.open('FrontierSurvey', 1)
      req.onupgradeneeded = () => req.result.createObjectStore('journal')
      req.onsuccess = () => resolve(req.result)
      req.onerror = req.onblocked = () => reject(new Error('Journal unavailable'))
    }))
    const value = await new Promise<RecordBook>((resolve, reject) => {
      const req = db.transaction('journal').objectStore('journal').get(key)
      req.onsuccess = () => resolve(req.result)
      req.onerror = () => reject(req.error)
    })
    window.addEventListener('pagehide', (e) => {
      if (!e.persisted) db.close()
    })
    db.onversionchange = () => db.close()
    let sequence = 0
    const book: Journal = new Journal(
      sites,
      (next) => {
        book.storage = 'Saving…'
        const seq = ++sequence
        try {
          const tx = db.transaction('journal', 'readwrite')
          tx.oncomplete = () => {
            if (seq === sequence) book.storage = 'Saved locally'
          }
          tx.onabort = () => {
            if (seq === sequence) book.storage = 'Save failed'
          }
          tx.objectStore('journal').put(next, key)
        } catch {
          book.storage = 'Save failed'
        }
      },
      value,
    )
    return book
  } catch {
    database?.close()
    const book = new Journal(sites)
    book.storage = 'Session only'
    return book
  }
}
