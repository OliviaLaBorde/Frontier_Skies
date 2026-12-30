import { validLight } from './lighting/kit.ts'
import { catalogue, freeTurn, fixture, type Part } from './parts.ts'
import { station } from './infrastructure/kit.ts'
import { isRoom } from './furniture/inventory.ts'
import { validStyle } from './materials.ts'
import type { Structures } from './structures.ts'

type Change = { before: Part[]; after: Part[] }
export type SaveStatus = 'Saved' | 'Saving…' | 'Session only' | 'Save failed'
export class Project {
  parts: Part[]
  site: Structures
  past: Change[] = []
  future: Change[] = []
  save: (parts: Part[]) => void
  constructor(site: Structures, parts: Part[] = [], save: (parts: Part[]) => void = () => {}) {
    this.parts = parts
    this.site = site
    this.save = save
    site.set(parts)
  }
  private apply(drop: Part[], add: Part[]) {
    const ids = new Set(drop.map((p) => p.id))
    this.parts = this.parts.filter((p) => !ids.has(p.id)).concat(add)
    this.site.set(this.parts)
    this.save(this.parts)
  }
  // These properties never affect collision or vertex buffers. Keep the
  // part shared with the spatial index and undo record, so redo retains
  // the most recent settings and Havok can keep the existing body.
  setLights(edits: Part[]) {
    for (const edit of edits) {
      const p = this.site.entries.get(edit.id)?.part
      if (!p || p.kind !== edit.kind || (!fixture(p.kind) && p.kind !== 'switchPanel')) continue
      p.active = edit.active
      if (edit.light) p.light = { ...edit.light }
    }
    this.save(this.parts)
  }
  edit(before: Part[], after: Part[], history = true) {
    const change = { before, after: after.map((p) => (p.id ? p : { ...p, id: crypto.randomUUID() })) }
    if (history) {
      this.past.push(change)
      if (this.past.length > 100) this.past.shift()
      this.future.length = 0
    }
    this.apply(before, change.after)
  }
  reverse(redo: boolean, allowed: (drop: Part[], add: Part[]) => boolean) {
    const src = redo ? this.future : this.past,
      dst = redo ? this.past : this.future
    const change = src.at(-1)
    if (!change) return redo ? 'Nothing to redo' : 'Nothing to undo'
    const drop = redo ? change.before : change.after,
      add = redo ? change.after : change.before
    if (!allowed(drop, add)) return 'Move clear of this edit'
    this.apply(drop, add)
    dst.push(src.pop()!)
    return redo ? 'Redone' : 'Undone'
  }
}

export function valid(item: Part) {
  return (
    item &&
    typeof item.id === 'string' &&
    item.id.length > 0 &&
    typeof item.active === 'boolean' &&
    item.rise > 0 &&
    item.rise <= 36 &&
    (item.angle === undefined ||
      (freeTurn(item.kind) && Number.isInteger(item.angle) && item.angle >= 0 && item.angle < 90)) &&
    (item.suspended === undefined ||
      (item.suspended === true && (item.kind === 'bayDeck' || item.kind === 'apron'))) &&
    (item.blind === undefined || (item.kind === 'shutters' && [0.25, 0.5, 0.75].includes(item.blind))) &&
    validStyle(item) &&
    validLight(item) &&
    (item.support === undefined || typeof item.support === 'string') &&
    !isRoom(item.kind) &&
    !station(item.kind) &&
    (item.digit === undefined || (Number.isInteger(item.digit) && item.digit >= 0 && item.digit <= 9)) &&
    catalogue.some(([k]) => k !== 'lodge' && k !== 'cabin' && k === item.kind) &&
    [item.x, item.y, item.z, item.rise].every(Number.isFinite) &&
    [item.rot, item.finish].every((n) => Number.isInteger(n) && n >= 0 && n < 4)
  )
}
// One atomic snapshot per generation version, region and seed. Ground,
// flora, generated geometry, physics and the undo stack are never serialized.
export async function openProject(site: Structures, seed: number | string, report: (s: SaveStatus) => void) {
  const key = 'kestrel:v1:' + seed
  let db: IDBDatabase | undefined
  try {
    db = await new Promise<IDBDatabase>((resolve, reject) => {
      const request = indexedDB.open('FrontierSkies', 1)
      request.onupgradeneeded = () => request.result.createObjectStore('outposts')
      request.onsuccess = () => resolve(request.result)
      request.onerror = request.onblocked = () => reject(new Error('Storage unavailable'))
    })
    const records = await new Promise<Part[]>((resolve, reject) => {
      const read = db!.transaction('outposts').objectStore('outposts').get(key)
      read.onsuccess = () => resolve(read.result ?? [])
      read.onerror = () => reject(read.error)
    })
    if (
      !Array.isArray(records) ||
      !records.every(valid) ||
      new Set(records.map((p) => p.id)).size !== records.length
    )
      throw new Error('Unsupported save')
    db.onversionchange = () => db?.close()
    window.addEventListener('pagehide', (e) => {
      if (!e.persisted) db?.close()
    })
    let revision = 0
    report('Saved')
    return new Project(site, records, (parts) => {
      report('Saving…')
      const token = ++revision
      try {
        const tx = db!.transaction('outposts', 'readwrite')
        tx.oncomplete = () => {
          if (token === revision) report('Saved')
        }
        tx.onabort = () => {
          if (token === revision) report('Save failed')
        }
        tx.objectStore('outposts').put(parts, key)
      } catch {
        report('Save failed')
      }
    })
  } catch {
    db?.close()
    report('Session only')
    return new Project(site)
  }
}
