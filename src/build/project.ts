import { saving } from '../worlds/writes.ts'
import { openStorage } from '../worlds/database.ts'
import { validLight } from './lighting/kit.ts'
import { catalogue, fixture, type Part } from './parts.ts'
import { station } from './infrastructure/kit.ts'
import { isRoom } from './furniture/inventory.ts'
import { validStyle } from './materials.ts'
import type { Structures } from './structures.ts'

type Change = { before: Part[]; after: Part[]; finishOnly: boolean }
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
  // Returning a carried original to its dig retires its previous display.
  // An undo of that display's demolition can still restore a replica.
  releaseOriginal(id: string) {
    if (this.site.entries.has(id)) return
    const copy = crypto.randomUUID()
    for (const change of [...this.past, ...this.future]) {
      for (const parts of [change.before, change.after]) {
        for (const item of parts) {
          if (item.id === id) item.id = copy
          if (item.support === id) item.support = copy
        }
      }
    }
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
  edit(before: Part[], after: Part[], history: boolean | 'finish' = true) {
    const change = {
      finishOnly: history === 'finish',
      before,
      after: after.map((p) => (p.id ? p : { ...p, id: crypto.randomUUID() })),
    }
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
    // Reapplying finishes has no spatial effect. Keep the current state of
    // doors and lights even when the player has operated them since painting.
    if (change.finishOnly) {
      for (const item of add) {
        const live = this.site.entries.get(item.id)?.part
        if (live) {
          item.active = live.active
          if ('light' in live) item.light = live.light
          if ('blind' in live) item.blind = live.blind
        }
      }
    } else if (!allowed(drop, add)) return 'Move clear of this edit'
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
    (item.angle === undefined || (Number.isInteger(item.angle) && item.angle >= 0 && item.angle < 90)) &&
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
    db = await openStorage(seed, 'outposts')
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
    report('Saved')
    const project: Project = new Project(site, records, persist)
    function persist() {
      saving(seed, 'build', report, persist, () => {
        const tx = db!.transaction('outposts', 'readwrite')
        tx.objectStore('outposts').put(project.parts, key)
        return tx
      })
    }
    return project
  } catch {
    db?.close()
    report('Session only')
    return new Project(site)
  }
}
