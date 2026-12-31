import { intersects, rectangle } from '../bounds.ts'
import { marking } from '../infrastructure/kit.ts'
import { clamp } from '../../world/noise.ts'
import {
  blocks,
  span,
  degrees,
  local,
  part,
  slab,
  wall,
  heightOf,
  doorway,
  type Part,
  type Block,
  type Tool,
  type XYZ,
} from '../parts.ts'
import { styled } from '../materials.ts'
import type { Structures } from '../structures.ts'
import type { Aim, Options } from '../placement.ts'
import { furnishing, stock, type ObjectId } from './inventory.ts'

export const mat = (k: Tool) => furnishing(k) && stock[k].fit === 'mat'
export const shelves = (k: Tool) => k === 'rack' || k === 'bookshelf' || k === 'shoeRack'
export function furnitureBounds(
  k: ObjectId,
  box: (x: number, y: number, z: number, w: number, h: number, d: number) => void,
) {
  const { w, h, d, levels } = stock[k]
  if (shelves(k)) {
    for (const level of levels) box(0, level - 0.022, 0, w, 0.044, d)
    for (const side of [-1, 1]) box(side * (w / 2 - 0.023), h / 2, 0, 0.046, h, d)
    if (k === 'bookshelf') box(0, h / 2, d / 2 - 0.013, w, 0.99 * h, 0.026)
  } else if (k === 'workstation') {
    box(0, 0.39, 0, w, 0.78, d)
    box(0, 1.13, 0.213, w - 0.09, 0.7, 0.35)
  } else box(0, h / 2, 0, w, h, d)
}

function supported(site: Structures, p: XYZ & { rot: number; angle?: number }, w: number, d: number) {
  for (const i of [-0.43, 0, 0.43])
    for (const j of [-0.43, 0, 0.43]) {
      const at = local(p, i * w, 0, j * d)
      const h = site.surface(at.x, at.z, p.y + 0.06)
      if (h < p.y - 0.14 || h > p.y + 0.04) return false
    }
  return true
}
export function worktops(p: Part) {
  if (p.kind === 'bench') return [0.95]
  if (furnishing(p.kind)) return stock[p.kind].levels
  return []
}
function top(p: Part, hit?: Block) {
  const height = hit ? hit.y + hit.h / 2 - p.y : Infinity
  return worktops(p).find((level) => Math.abs(level - height) < 0.008)
}
export function arrange(site: Structures, a: Aim, opt: Options, k: ObjectId) {
  const { w, h, d, fit } = stock[k]
  let angle = fit === 'wall' ? undefined : opt.angle
  const small = fit === 'small',
    base = a.hit
  const step = opt.snap === 'Grid' ? 0.25 : small || opt.snap === 'Free' ? 0.01 : 0.05
  const snap = (u: number) => Math.round(u / step) * step
  let x = snap(a.x),
    z = snap(a.z),
    y = site.sample(x, z, a.y + 0.16),
    rot = opt.rot
  let issue: string | undefined,
    label = step === 0.25 ? '25 cm grid' : step === 0.01 ? '1 cm detail' : '5 cm spacing'
  if (fit === 'wall') {
    if (!base || !wall(base.kind) || doorway(base.kind) || base.kind === 'frame') {
      y = Math.max(y, a.y - h / 2)
      issue = 'Aim at a straight wall or window'
    } else {
      const normal = local(base, 0, 0, 1)
      const back = (normal.x - base.x) * (a.x - base.x) + (normal.z - base.z) * (a.z - base.z) > 0
      rot = (base.rot + (back ? 2 : 0)) % 4
      angle = base.angle
      const u = local({ ...base, rot }, 1, 0, 0)
      const along = (a.x - base.x) * (u.x - base.x) + (a.z - base.z) * (u.z - base.z)
      const depth =
        base.kind === 'retaining'
          ? 0.23
          : base.kind === 'window' || base.kind === 'strip'
            ? 0.2
            : base.kind === 'wall' && !base.outer && !back
              ? 0.158
              : 0.121
      const end = 2 - w / 2 - 0.04
      const pt = local({ ...base, rot }, clamp(snap(along), -end, end), 0, -depth - d / 2)
      x = pt.x
      z = pt.z
      y = base.y + clamp(snap(a.y - base.y - h / 2), 0.03, Math.max(0.03, heightOf(base.kind) - h - 0.03))
      if (y + opt.offset < base.y || y + h + opt.offset > base.y + heightOf(base.kind))
        issue = 'Choose a taller wall'
      label = back ? 'Inside face' : 'Outside face'
    }
  } else if (base && small && worktops(base).length) {
    const layer = top(base, a.box)
    if (!layer || Math.abs(a.y - (base.y + layer)) > 0.015) issue = 'Aim down onto a shelf or worktop'
    y = base.y + (layer ?? worktops(base)[0])
    const axis = local(base, 1, 0, 0),
      normal = local(base, 0, 0, 1)
    const box = a.box
    if (box) {
      const W = furnishing(base.kind) ? stock[base.kind].w : (box.axes?.w ?? (base.rot % 2 ? box.d : box.w)),
        D = furnishing(base.kind) ? stock[base.kind].d : (box.axes?.d ?? (base.rot % 2 ? box.w : box.d))
      const u = (a.x - base.x) * (axis.x - base.x) + (a.z - base.z) * (axis.z - base.z)
      const v = (a.x - base.x) * (normal.x - base.x) + (a.z - base.z) * (normal.z - base.z)
      const extent = span(w, d, degrees({ rot, angle }) - degrees(base))
      const dx = (W - extent.w) / 2 - (shelves(base.kind) ? 0.05 : 0.005)
      const dz = (D - extent.d) / 2
      if (dx < 0 || dz < 0) issue = 'Object too large for surface'
      const pt = local(
        base,
        clamp(snap(u), -dx, dx),
        0,
        clamp(snap(v), -dz, dz - (base.kind === 'bookshelf' ? 0.03 : 0)),
      )
      x = pt.x
      z = pt.z
      if (
        (base.kind === 'roundTable' || base.kind === 'sideTable' || base.kind === 'barrel') &&
        [-1, 1].some((i) =>
          [-1, 1].some((j) => {
            const corner = local({ x, y, z, rot, angle }, (i * w) / 2, 0, (j * d) / 2)
            return Math.hypot(corner.x - base.x, corner.z - base.z) > W / 2
          }),
        )
      )
        issue = 'Keep inside round top'
    }
    label = shelves(base.kind) ? 'Shelf' : 'Worktop'
  } else {
    if (base && (slab(base.kind) || mat(base.kind))) {
      y = base.y
      if (!supported(site, { x, y, z, rot, angle }, w, d)) issue = 'Support the whole base'
    } else if (base) issue = small ? 'Aim at a shelf, worktop or floor' : 'Aim at the floor'
    else {
      let high = y
      for (const i of [-0.45, 0.45])
        for (const j of [-0.45, 0.45]) {
          const p = local({ x, y, z, rot, angle }, w * i, 0, d * j)
          high = Math.max(high, site.sample(p.x, p.z, a.y + 0.16))
        }
      y = high
      if (!supported(site, { x, y, z, rot, angle }, w, d)) issue = 'Find level ground or use a deck'
    }
  }
  y += opt.offset
  return { x, y, z, rot, issue, label, items: [styled({ ...part(k, x, y, z, rot, opt.finish), angle }, opt)] }
}

// Detect attachments geometrically so legacy records and history need no
// new parent IDs. A restyle preserves the support.
function restsOn(p: Part, b: Block) {
  if (Math.abs(p.y - b.y - b.h / 2) > 0.003) return false
  if (marking(p.kind)) return intersects(blocks(p, () => 0)[0], b)
  if (!furnishing(p.kind)) return false
  const { w, d, h } = stock[p.kind]
  return intersects({ ...p, h, ...rectangle(w, d, degrees(p)) }, b)
}

export function coveredHatch(site: Structures, host: Part) {
  const lid = { x: host.x, y: host.y - 0.1, z: host.z, h: 0.2, ...rectangle(1.44, 1.44, degrees(host)) }
  for (const { part } of site.near(host.x, host.z, 2)) if (restsOn(part, lid)) return true
  return false
}
export function attached(site: Structures, host: Part, drop: Set<string>, next?: Part) {
  return !dependents(site, host, drop, next).next().done
}

// Selection and support protection use the same geometric rules for old saves.
export function* dependents(site: Structures, host: Part, drop: Set<string>, next?: Part) {
  const samePlace = next && host.x === next.x && host.y === next.y && host.z === next.z
  if (samePlace && host.kind === next.kind && degrees(host) === degrees(next)) return
  for (const { part } of site.near(host.x, host.z, 9))
    if (part.support === host.id && !drop.has(part.id)) yield part
  const tops = worktops(host)
  const panel = wall(host.kind)
  if (!panel && !tops.length && !slab(host.kind)) return
  for (const { part: p } of site.near(host.x, host.z, 8)) {
    if (drop.has(p.id)) continue
    if (
      marking(p.kind) &&
      slab(host.kind) &&
      Math.abs(host.y - p.y) < 0.002 &&
      site.entries.get(host.id)?.boxes.some((b) => restsOn(p, b))
    )
      yield p
    if (!furnishing(p.kind)) continue
    const { fit, d } = stock[p.kind]
    if (panel && fit === 'wall' && degrees(p) % 180 === degrees(host) % 180) {
      const v = local(p, 0, 0, d / 2)
      const normal = local(host, 0, 0, 1)
      const depth = Math.abs((v.x - host.x) * (normal.x - host.x) + (v.z - host.z) * (normal.z - host.z))
      if (
        depth <= 0.235 &&
        Math.hypot(v.x - host.x, v.z - host.z) < 2 &&
        p.y >= host.y &&
        p.y < host.y + heightOf(host.kind)
      )
        yield p
    }
    if (fit === 'wall' || mat(host.kind)) continue
    if (!slab(host.kind) && fit !== 'small') continue
    if (
      slab(host.kind) &&
      samePlace &&
      host.angle === next.angle &&
      slab(next.kind) &&
      next.kind !== 'hatch' &&
      !['roundFloor', 'triBase', 'triFloor'].includes(next.kind)
    )
      continue
    for (const b of site.entries.get(host.id)?.boxes ?? []) {
      if (slab(host.kind) && Math.abs(b.y + b.h / 2 - host.y) > 0.001) continue
      if (restsOn(p, b)) {
        yield p
        break
      }
    }
  }
}
