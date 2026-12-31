import { covers } from '../build/bounds.ts'
import type { Block, Part } from '../build/parts.ts'
import type { Structures } from '../build/structures.ts'
import type { Bounds } from './field.ts'
import { wouldBury, type Revision } from './mine.ts'

function nearby(site: Structures, b: Bounds) {
  const x = (b.x0 + b.x1) / 2,
    z = (b.z0 + b.z1) / 2
  return site.near(x, z, Math.max(b.x1 - x, b.z1 - z) + 1)
}

// One lattice point affects up to eight adjacent half-metre cells. Keep
// that band intact around the actual boxes, including angled pieces.
export function fillMask(site: Structures, b: Bounds, existing?: WeakSet<Part>) {
  const boxes: Block[] = []
  for (const e of nearby(site, b)) {
    if (existing?.has(e.part)) continue
    for (const box of e.boxes) {
      const w = box.w / 2 + 0.5,
        d = box.d / 2 + 0.5
      if (box.x + w >= b.x0 && box.x - w <= b.x1 && box.z + d >= b.z0 && box.z - d <= b.z1) boxes.push(box)
    }
  }
  if (!boxes.length) return
  let clipped = false
  return {
    get clipped() {
      return clipped
    },
    reserved(x: number, y: number, z: number) {
      for (const box of boxes) {
        if (
          Math.abs(y - box.y) > box.h / 2 + 0.5 ||
          Math.abs(x - box.x) > box.w / 2 + 0.5 ||
          Math.abs(z - box.z) > box.d / 2 + 0.5
        )
          continue
        const pad = box.axes ? (Math.abs(box.axes.c) + Math.abs(box.axes.s)) * 0.5 : 0.5
        if (covers(box, x, z, pad)) {
          clipped = true
          return true
        }
      }
      return false
    },
  }
}

// Both ends of a stroke were safe for the original pieces, including
// floors already inset in rock. Only new or moved pieces need a recheck.
const known = new WeakMap<Revision, WeakSet<Part>>()
export function rememberBuilds(site: Structures, edit: Revision) {
  const parts = new WeakSet<Part>()
  for (const e of nearby(site, edit.bounds)) parts.add(e.part)
  known.set(edit, parts)
}
export function blocksHistory(site: Structures, edit: Revision, redo: boolean) {
  const mask = fillMask(site, edit.bounds, known.get(edit))
  return !!mask && wouldBury(edit, redo, mask.reserved)
}
