import {
  turn,
  blocks,
  degrees,
  footing,
  freeTurn,
  local,
  overlap,
  radius,
  slab,
  type Part,
  type XYZ,
} from './parts.ts'
import { circuit, defaults, fitting } from './lighting/kit.ts'
import { furnishing } from './furniture/inventory.ts'
import { proposal, terrainTop, type Aim, type Options } from './placement.ts'
import type { Structures } from './structures.ts'

// Walk the physical assembly, including legacy objects with no explicit parent.
// A small gap accommodates the recesses between wall faces, trim and fixtures.
export function connected(site: Structures, first: Part) {
  const group = new Set([first.id])
  for (const id of group) {
    const entry = site.entries.get(id)!
    const p = entry.part
    for (const next of site.near(p.x, p.z, radius(p.kind) + 1)) {
      const q = next.part
      if (group.has(q.id)) continue
      if (
        q.support === id ||
        p.support === q.id ||
        entry.boxes.some((a) => next.boxes.some((b) => overlap(a, b, -0.24)))
      )
        group.add(q.id)
    }
  }
  return group
}

export { turn }

function remap(parts: Part[], ids: Map<string, string>) {
  return parts.map((p) => ({
    ...p,
    id: ids.get(p.id)!,
    support: p.support ? ids.get(p.support) : undefined,
    light: p.light && { ...p.light },
  }))
}
const base = (p: Part) => footing(p.kind) || p.kind === 'bayDeck' || p.kind === 'apron'

// Keep the anchor on the lowest deck. A sloping access ramp mustn't lift
// the entire kit, or pull the pivot off the construction grid.
export function relative(parts: Part[]) {
  const roots = parts.filter(base)
  const bounds = roots.length ? roots : parts
  const mid = (k: 'x' | 'z') => {
    const coords = bounds.map((p) => p[k])
    return (Math.min(...coords) + Math.max(...coords)) / 2
  }
  const x = mid('x'),
    z = mid('z'),
    y = Math.min(...bounds.map((p) => p.y))
  const ids = new Set(parts.map((p) => p.id))
  return parts.map((p) => ({
    ...p,
    x: p.x - x,
    y: p.y - y,
    z: p.z - z,
    support: p.support && ids.has(p.support) ? p.support : undefined,
  }))
}
export function capture(parts: Part[]) {
  return remap(relative(parts), new Map(parts.map((p, i) => [p.id, String(i + 1)])))
}
export function instantiate(template: Part[], existing: Part[]) {
  const items = remap(template, new Map(template.map((p) => [p.id, crypto.randomUUID()])))
  // A single extra fixture belongs on the same circuit. An entire copied
  // assembly gets independent circuits, including switches with default group 1.
  if (items.length > 1) {
    const used = new Set(existing.map(circuit)),
      groups = new Map<number, number>()
    for (const p of items) {
      const old = circuit(p)
      if (!old) continue
      let slot = groups.get(old)
      if (!slot) {
        slot = used.has(old) ? 1 : old
        while (used.has(slot)) slot++
        if (slot > 12) return
        groups.set(old, slot)
        used.add(slot)
      }
      p.light = { ...(p.light ?? defaults(p.kind)), group: slot }
    }
  }
  return items
}

export function transform(parts: Part[], origin: XYZ, rotation: number) {
  const pivot = { ...origin, ...turn(rotation) }
  return parts.map((p) => ({ ...p, ...local(pivot, p.x, p.y, p.z), ...turn(degrees(p) + rotation) }))
}
export type Transfer = { items: Part[]; before: Part[]; label: string; ignore: Set<string> }
export function candidate(
  site: Structures,
  a: Aim,
  opt: Options,
  dx: number,
  dz: number,
  transfer?: Transfer,
) {
  if (transfer && transfer.items.length > 1) {
    const { items, label } = transfer
    const grid = (v: number) => (opt.snap === 'Free' ? Math.round(v * 100) / 100 : Math.round(v))
    const x = grid(a.x) + dx,
      z = grid(a.z) + dz
    const placed = transform(items, { x, y: 0, z }, degrees(opt))
    let y = a.y
    const decks = placed.filter(base)
    if (decks.length) {
      y = -Infinity
      for (const p of decks) {
        const top = terrainTop(
          site,
          p.x,
          p.z,
          radius(p.kind),
          a.y + 0.38,
          p.kind === 'triBase' ? p.rot : undefined,
          p.angle,
        )
        y = Math.max(y, top + 0.38 - p.y)
      }
    } else if (placed.some((p) => slab(p.kind))) y += 0.25
    y += opt.offset
    for (const p of placed) p.y += y
    return { x, y, z, items: placed, rot: opt.rot, label, issue: undefined }
  }
  const original = transfer?.items[0]
  // A single moved or copied wall should follow its new socket exactly.
  // On open terrain and in Free/Grid it keeps its original heading.
  const follow =
    original && opt.snap === 'Join' && a.hit && !furnishing(original.kind) && !fitting(original.kind)
  const options = original
    ? {
        ...opt,
        ...turn((follow ? 0 : degrees(original)) + degrees(opt)),
        tool: original.kind,
        ignoring: transfer?.ignore,
      }
    : opt
  // Nudge in the support's plane before clamping small pieces to a surface.
  const onSurface = (dx || dz) && (fitting(options.tool) || furnishing(options.tool))
  const result = onSurface
    ? proposal(site, { ...a, x: a.x + dx, z: a.z + dz }, { ...options, snap: 'Free' })
    : proposal(site, a, options)
  if (!onSurface && (dx || dz)) {
    result.x += dx
    result.z += dz
    for (const p of result.items) {
      p.x += dx
      p.z += dz
    }
  }
  if (original) {
    const { x, y, z, rot, angle, support } = result.items[0]
    result.items = [{ ...original, x, y, z, rot, angle, support }]
    result.label = transfer!.label
  }
  return result
}

export function canTurn(opt: Options, transfer?: Transfer) {
  return transfer ? transfer.items.length > 1 || freeTurn(transfer.items[0].kind) : freeTurn(opt.tool)
}

export function footprint(parts: Part[]) {
  const boxes = parts.flatMap((p) => blocks(p, () => 0))
  const left = Math.min(...boxes.map((b) => b.x - b.w / 2)),
    right = Math.max(...boxes.map((b) => b.x + b.w / 2))
  const back = Math.min(...boxes.map((b) => b.z - b.d / 2)),
    front = Math.max(...boxes.map((b) => b.z + b.d / 2))
  return { left, back, width: right - left, depth: front - back }
}
