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
  squareTile,
  type Part,
  type XYZ,
} from './parts.ts'
import { circuit, defaults, fitting } from './lighting/kit.ts'
import { furnishing, stock } from './furniture/inventory.ts'
import { arrange, dependents, worktops } from './furniture/fit.ts'
import { abyss } from '../world/island.ts'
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

export function contents(site: Structures, first: Part) {
  const group = new Set([first.id])
  for (const id of group) {
    const host = site.entries.get(id)!.part
    for (const item of dependents(site, host, group)) group.add(item.id)
  }
  return group
}

export const channels = ['outer', 'inner', 'tint', 'smoked', 'finish'] as const
export type Channel = (typeof channels)[number]
export function refinish(parts: Part[], source: Pick<Part, Channel>, keys: Channel[]) {
  return parts.map((p) => {
    const edited = { ...p }
    for (const key of keys) Object.assign(edited, { [key]: source[key] })
    return edited
  })
}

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

// Dock the leading tile of a copied floor to the indicated side of a
// rotated host. Resolve ties towards the centre of the selected edge.
function joinTiles(parts: Part[], a: Aim) {
  const host = a.hit
  if (!host || !squareTile(host.kind)) return
  const cells = parts.filter((p) => squareTile(p.kind) && Math.abs(p.y) < 0.001)
  if (!cells.length || cells.some((p) => (degrees(p) - degrees(host)) % 90 !== 0)) return
  const localAxis = local(host, 1, 0, 0)
  const c = localAxis.x - host.x,
    s = host.z - localAxis.z
  const x = a.x - host.x,
    z = a.z - host.z,
    u = x * c - z * s,
    v = x * s + z * c
  if (Math.max(Math.abs(u), Math.abs(v)) < 0.65) return
  const edge = local(
    host,
    Math.abs(u) > Math.abs(v) ? 4 * Math.sign(u) : 0,
    0,
    Math.abs(v) >= Math.abs(u) ? 4 * Math.sign(v) : 0,
  )
  const dx = edge.x - host.x,
    dz = edge.z - host.z
  const score = (p: Part) => Math.round((p.x * dx + p.z * dz) * 1000) + Math.abs(p.x * dz - p.z * dx) * 0.01
  const lead = cells.reduce((best, p) => (score(p) < score(best) ? p : best))
  return { x: edge.x - lead.x, y: edge.y, z: edge.z - lead.z }
}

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
    const placed = transform(items, { x: 0, y: 0, z: 0 }, degrees(opt))
    const dock = opt.snap === 'Join' ? joinTiles(placed, a) : undefined
    const objects = placed.filter(
      (p) => furnishing(p.kind) && Math.abs(p.y) < 0.001 && stock[p.kind].fit !== 'wall',
    )
    const table =
      objects.length &&
      a.hit &&
      worktops(a.hit).length &&
      objects.every((p) => furnishing(p.kind) && stock[p.kind].fit === 'small')
    const hasFloor = placed.some((p) => slab(p.kind))
    const step =
      opt.snap === 'Free'
        ? 0.01
        : objects.length && !hasFloor
          ? opt.snap === 'Grid'
            ? 0.25
            : table
              ? 0.01
              : 0.05
          : 1
    const grid = (v: number) => Math.round(v / step) * step
    const x = (dock?.x ?? grid(a.x)) + dx,
      z = (dock?.z ?? grid(a.z)) + dz
    for (const p of placed) {
      p.x += x
      p.z += z
    }
    let y = dock?.y ?? a.y,
      issue: string | undefined
    const decks = placed.filter(base)
    if (!dock && decks.length) {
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
    } else if (!dock && hasFloor) y += 0.25
    else if (!dock && table) {
      // Check every item against the same worktop. The single-piece fit
      // clamps at the edges, which would deform a rigid arrangement.
      for (const p of objects) {
        if (!furnishing(p.kind)) continue
        const target = arrange(
          site,
          { ...a, x: p.x, z: p.z },
          { ...opt, snap: 'Free', rot: p.rot, angle: p.angle, offset: 0 },
          p.kind,
        )
        y = target.y
        if (target.issue || Math.hypot(target.x - p.x, target.z - p.z) > 0.008) {
          issue = target.issue || 'Keep the group inside the worktop'
          break
        }
      }
    } else if (!dock && objects.length) {
      // Lift the rigid assembly together. Reject a hanging corner rather
      // than scattering the contents across different ground heights.
      let high = -Infinity,
        low = Infinity
      for (const p of objects) {
        if (!furnishing(p.kind)) continue
        const { w, d } = stock[p.kind]
        for (const i of [-0.43, 0, 0.43])
          for (const j of [-0.43, 0, 0.43]) {
            const pt = local(p, i * w, 0, j * d)
            const top = site.surface(pt.x, pt.z, a.y + 0.14)
            high = Math.max(high, top)
            low = Math.min(low, top)
          }
      }
      if (!Number.isFinite(high - low) || high <= abyss) issue = 'Aim at a floor or stable ground'
      else if (high - low > 0.14) issue = 'Uneven support · ' + (high - low).toFixed(2) + ' m · use a deck'
      else y = high
    }
    y += opt.offset
    for (const p of placed) p.y += y
    return {
      x,
      y,
      z,
      items: placed,
      rot: opt.rot,
      label: dock
        ? label + (dx || dz || opt.offset ? ' · Edge offset' : ' · Edge joined')
        : table
          ? label + ' · Worktop'
          : label,
      issue,
    }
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
