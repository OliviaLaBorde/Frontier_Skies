import { blockPoint } from './bounds.ts'
import { abyss, bottomAt, rimApron, rimStart, rimLevel } from '../world/island.ts'
import { fitting, ceiling, mounted } from './lighting/kit.ts'
import { fitLight } from './lighting/fit.ts'
import { column, type Mine } from '../terraform/mine.ts'
import { APRON, START, HALF, ground } from '../world/field.ts'
import type { Explorer } from '../sim/explorer.ts'
import type { Aircraft } from '../flight/aircraft.ts'
import { clamp } from '../world/noise.ts'
import type { Structures } from './structures.ts'
import { styled, type Style } from './materials.ts'
import { lodge } from './lodge.ts'
import {
  STOREY,
  degrees,
  turn,
  rotateLayout,
  cover,
  deckTile,
  squareTile,
  pitched,
  pitchRise,
  triangle,
  heightOf,
  blocks,
  cabin,
  distanceTo,
  edge,
  family,
  fixture,
  footing,
  incline,
  local,
  overlap,
  part,
  radius,
  rayBox,
  slab,
  wall,
  type Block,
  type XYZ,
  type Part,
  type Tool,
} from './parts.ts'

import { furnishing, isRoom, roomTools, stock } from './furniture/inventory.ts'
import { arrange, coveredHatch, mat } from './furniture/fit.ts'
import { facility, station, marking } from './infrastructure/kit.ts'
import { sitePlan } from './infrastructure/layout.ts'
import { furnished } from './furniture/rooms.ts'
export type Aim = XYZ & {
  hit?: Part
  box?: Block
  distance: number
  rockCeiling?: number
  wood?: { boxes: Block[]; axis: 'x' | 'z'; side: number }
}
export type Options = Style & {
  tool: Tool
  digit?: number
  rot: number
  angle?: number
  ignoring?: ReadonlySet<string>
  offset: number
  finish: number
  snap: 'Join' | 'Grid' | 'Free'
}
export function aim(
  site: Structures,
  p: XYZ,
  yaw: number,
  pitch: number,
  ignoring?: ReadonlySet<string>,
): Aim {
  const dir = { x: Math.sin(yaw) * Math.cos(pitch), z: Math.cos(yaw) * Math.cos(pitch), y: -Math.sin(pitch) }
  let wood: Aim['wood']
  let distance = 26,
    hit: Part | undefined,
    box: Block | undefined
  for (const entry of site.near(p.x, p.z, 26))
    for (const b of entry.boxes) {
      if (ignoring?.has(entry.part.id)) continue
      const t = rayBox(p, dir, b)
      if (t < distance) {
        distance = t
        hit = entry.part
        box = b
      }
    }
  for (const e of site.scenery(p.x, p.z, 26))
    for (const b of e.boxes) {
      const t = rayBox(p, dir, b)
      if (t < distance) {
        distance = t
        hit = undefined
        const axis = Math.abs(dir.x) > Math.abs(dir.z) ? 'x' : 'z'
        wood = e.ancient ? { boxes: e.boxes, axis, side: dir[axis] > 0 ? -1 : 1 } : undefined
      }
    }
  const at = (t: number) => ({ x: p.x + dir.x * t, y: p.y + dir.y * t, z: p.z + dir.z * t, distance: t })
  for (let t = 0.08; t < distance; t += 0.16) {
    const a = at(t)
    if (site.mine?.keel || (site.mine?.columns.has(column(a.x, a.z)) && a.y > 0)) {
      if (site.mine.value(a.x, a.y, a.z) > 0) continue
      if (dir.y > 0.1) {
        const prev = at(Math.max(0, t - 0.16))
        const span = site.mine.span(prev.x, prev.y, prev.z)
        if (!span.solid && Math.abs(span.ceiling - a.y) < 0.35)
          return { ...prev, y: span.ceiling, rockCeiling: span.ceiling }
      }
      const floor = site.sample(a.x, a.z, a.y + 0.18)
      return { ...a, y: floor > a.y + 0.6 ? a.y : floor }
    }
    const y = Math.max(0, site.sample(a.x, a.z))
    if (a.y <= y) return { ...a, y }
  }
  if (hit || distance < 26) return { ...at(distance), hit, box: hit ? box : undefined, wood }
  // A horizontal aim still gives a usable preview above falling terrain.
  const fallback = at(10)
  const support = site.sample(fallback.x, fallback.z, fallback.y)
  fallback.y = site.mine?.keel ? (support <= abyss ? fallback.y : support) : Math.max(0, support)
  return fallback
}

export function terrainTop(
  site: Structures,
  x: number,
  z: number,
  r: number,
  level: number,
  triangleRot?: number,
  angle?: number,
) {
  let high = site.mine?.keel ? abyss : 0
  for (let i = -r; i <= r; i++)
    for (let j = -r; j <= r; j++) {
      if (triangleRot !== undefined && j < i) continue
      const at = local({ x, y: level, z, rot: triangleRot ?? 0, angle }, i, 0, j)
      high = Math.max(high, site.sample(at.x, at.z, level))
    }
  return high
}
// Preserve the legacy compass edge numbers within a rotated deck grid.
function gridDelta(base: Part, target: XYZ) {
  const dx = target.x - base.x,
    dz = target.z - base.z
  if (!base.angle) return { dx, dz }
  const a = (base.angle * Math.PI) / 180,
    c = Math.cos(a),
    s = Math.sin(a)
  return { dx: dx * c - dz * s, dz: dx * s + dz * c }
}
function nearestEdge(base: Part, target: XYZ) {
  const { dx, dz } = gridDelta(base, target)
  return Math.abs(dx) > Math.abs(dz) ? (dx > 0 ? 3 : 1) : dz > 0 ? 2 : 0
}
function attachedRamp(site: Structures, top: XYZ, rot: number, finish: number, angle = 0) {
  const start = local({ ...top, ...turn(rot * 90 + angle) }, 0, 0, -4)
  const p = local({ ...top, ...turn(rot * 90 + angle) }, 0, 0, -2)
  const rise = clamp(top.y - site.sample(start.x, start.z, top.y) + 0.08, 0.1, 4)
  return { ...part('ramp', p.x, top.y - rise, p.z, rot, finish, rise), ...turn(rot * 90 + angle) }
}
function needsRamp(site: Structures, ramp: Part) {
  // A rise at the far end can conceal a hollow right at the threshold.
  if (ramp.rise > 0.22) return true
  for (const z of [0, 1, 1.8]) {
    const at = local(ramp, 0, ramp.rise, z)
    if (at.y - site.sample(at.x, at.z, at.y) > 0.28) return true
  }
  return false
}
export function proposal(
  site: Structures,
  a: Aim,
  options: Options,
): XYZ & { items: Part[]; rot: number; label: string; issue?: string } {
  const { tool: k, rot, finish, offset, snap } = options
  const grid = (x: number) => (snap === 'Free' ? Math.round(x * 20) / 20 : Math.round(x))
  let x = grid(a.x),
    z = grid(a.z),
    q = rot
  let y = site.sample(x, z, a.y + 0.25),
    rise = STOREY
  let label = snap === 'Free' ? 'Free placement' : '1 m grid'
  const anchor = snap === 'Join' ? a.hit : undefined
  if (fitting(k)) return fitLight(site, a, options, k)
  if (station(k) || facility(k)) return sitePlan(site, a, options, k)
  if (furnishing(k)) return arrange(site, a, options, k)
  const base = k === 'cabin' || k === 'lodge' ? undefined : anchor
  const angle = (base?.angle ?? 0) + (options.angle ?? 0)
  if (isRoom(k)) {
    y = terrainTop(site, x, z, radius(k), a.y + 0.38, undefined, options.angle) + 0.38 + offset
    const items = rotateLayout(
      furnished(k, { x, y, z }, rot, finish, options),
      { x, y, z },
      options.angle ?? 0,
    )
    const landing = local({ x, y, z, rot, angle: options.angle }, k === 'retreat' ? 0 : -2, 0, -radius(k))
    const ramp = attachedRamp(site, landing, rot, finish, options.angle)
    if (needsRamp(site, ramp)) items.push(styled(ramp, options))
    return { items, x, y, z, rot, label: roomTools.find(([tool]) => tool === k)![1] }
  }
  const half = radius(k)
  if (footing(k) || k === 'cabin' || k === 'lodge')
    y = terrainTop(site, x, z, half, a.y + 0.38, k === 'triBase' ? q : undefined, angle) + 0.38
  else if (k === 'raised') y += 0.32
  else if (slab(k) || cover(k)) y += 0.25
  else if (k === 'lamp') y += 3
  else if (incline(k)) {
    y -= 0.05
    rise = k === 'stairs' ? STOREY : 1.6
  }
  // At a chamber wall, keep the invalid preview near the target instead
  // of teleporting it through the roof.
  if (site.mine?.columns.size && y > a.y + 4 && site.mine.span(a.x, a.y + 0.1, a.z).ceiling < Infinity)
    y = a.y
  if (k === 'gable') rise = 1
  if (
    !base &&
    a.hit &&
    snap !== 'Join' &&
    slab(a.hit.kind) &&
    !footing(k) &&
    k !== 'cabin' &&
    k !== 'lodge'
  ) {
    y = a.hit.y + (cover(k) ? STOREY : k === 'raised' ? 0.32 : k === 'lamp' ? 3 : 0)
  }
  if (base) {
    const b = base.kind
    label = 'Connection'
    y = base.y
    if (pitched(b)) {
      q = (base.rot + rot) % 4
      const dir = local(base, 0, 0, 1)
      const side = (a.x - base.x) * (dir.x - base.x) + (a.z - base.z) * (dir.z - base.z) > 0 ? 1 : -1
      if (k === 'lamp') {
        x = base.x
        z = base.z
        // Across the ridge the mounting height is limited by the bar's ends.
        const extent = rot % 2 ? 0.225 : 0.64
        y += pitchRise(b) * (1 - (Math.floor(extent * 5) + 0.5) * 0.1) - 0.2
        label = 'Ridge light'
      } else if (k === 'ceiling') {
        x = base.x
        z = base.z
        y -= 0.2
        label = 'Below roof'
      } else if (k === 'ridge') {
        x = base.x
        z = base.z
        y += pitchRise(b)
        label = 'Roof peak'
      } else if (k === 'gable') {
        const end = local(base, 0, 0, side * 2)
        x = end.x
        z = end.z
        y -= 0.2
        rise = pitchRise(b)
        q = (q + (side > 0 ? 2 : 0)) % 4
        label = 'Gable end'
      } else if (k === 'eave') {
        const right = local(base, 1, 0, 0)
        const s = (a.x - base.x) * (right.x - base.x) + (a.z - base.z) * (right.z - base.z) > 0 ? 1 : -1
        const pos = local(base, s * 2.38, 0, 0)
        x = pos.x
        z = pos.z
        q = (q + (s > 0 ? 3 : 1)) % 4
        label = 'Roof edge'
      } else {
        const end = local(base, 0, 0, side * 4)
        x = end.x
        z = end.z
        label = 'Extend roof'
      }
    } else if (slab(b)) {
      const side = nearestEdge(base, a),
        r = radius(b)
      const { dx, dz } = gridDelta(base, a)
      const along = (side % 2 ? dz : dx) * (side === 1 || side === 2 ? -1 : 1)
      const u = r === 6 ? clamp(Math.round(along / 4) * 4, -4, 4) : 0
      const socket = { ...base, rot: side }
      const point = local(socket, u, 0, -r)
      if (
        k === 'curve' ||
        k === 'diagonal' ||
        k === 'corner' ||
        k === 'partition' ||
        k === 'raised' ||
        k === 'ceiling' ||
        (triangle(k) && triangle(b))
      ) {
        x = base.x
        z = base.z
        if (k === 'corner') {
          const east = dx >= 0,
            north = dz >= 0
          q = (rot + (east ? (north ? 3 : 0) : north ? 2 : 1)) % 4
        } else if (triangle(k) && triangle(b)) q = (base.rot + rot + 2) % 4
        else if (k === 'diagonal' || k === 'curve') q = (base.rot + rot) % 4
        if (k === 'raised') y += 0.32
        if (k === 'ceiling') y -= footing(b) ? 0.32 : 0.2
        label = 'Tile profile'
      } else if (k === 'ladder') {
        if (b === 'hatch') {
          q = (base.rot + rot) % 4
          const pos = local({ ...base, rot: q }, 0, 0, 0.52)
          x = pos.x
          z = pos.z
        } else {
          const pos = local(socket, u, 0, -r - 0.1)
          x = pos.x
          z = pos.z
          q = (side + rot) % 4
        }
        const below = site.surface(x, z, base.y - 0.38)
        rise = Math.max(0.1, base.y - below)
        y = below
        label = 'Down to landing'
      } else if (k === 'eave') {
        const pos = local(socket, u, 0, -r - 0.38)
        x = pos.x
        z = pos.z
        q = (side + rot) % 4
        label = 'Roof edge'
      } else if (edge(k)) {
        x = point.x
        z = point.z
        q = (side + rot) % 4
        label = 'Deck edge'
        if (k === 'beam' || k === 'truss') y += 3 - (k === 'beam' ? 0.24 : 0.6)
        if (k === 'gable') y += 3
      } else if (incline(k)) {
        q = (side + rot) % 4
        const center = local(socket, u, 0, -r - 2)
        x = center.x
        z = center.z
        if (k === 'ramp' && rot === 0) {
          const ramp = attachedRamp(site, point, side, finish, angle)
          y = ramp.y
          rise = ramp.rise
          label = 'Access ramp'
        } else {
          rise = k === 'stairs' ? STOREY : 1.6
          q = (q + 2) % 4
          label = 'Ascent'
        }
      } else if (k === 'bench') {
        const desk = local(socket, u, 0, -r + 0.68)
        x = desk.x
        z = desk.z
        q = (side + 2 + rot) % 4
        label = 'Inside edge'
      } else if (k === 'column' || k === 'beacon') {
        const corner = local(
          { ...base, rot: 0 },
          Math.sign(dx || 1) * (r - 0.24),
          0,
          Math.sign(dz || 1) * (r - 0.24),
        )
        x = corner.x
        z = corner.z
        rise = 3
        label = 'Corner'
        if (k === 'column' && (rot % 2 || a.y < base.y - 0.13)) {
          const bottom = base.y - (footing(b) ? 0.32 : 0.2)
          y = site.surface(x, z, bottom - 0.02)
          rise = bottom - y
          label = 'Below deck'
        }
      } else if (k === 'lamp') {
        x = base.x
        z = base.z
        y += b === 'ceiling' ? -0.09 : a.y < base.y - 0.1 ? (footing(b) || b === 'raised' ? -0.32 : -0.2) : 3
        label = 'Ceiling'
      } else if (cover(k)) {
        const cell = local(
          { ...base, rot: 0 },
          clamp(Math.round(dx / 4) * 4, 2 - r, r - 2),
          0,
          clamp(Math.round(dz / 4) * 4, 2 - r, r - 2),
        )
        x = cell.x
        z = cell.z
        y += STOREY
        label = 'Above deck'
      } else {
        const next = local(socket, u, 0, -r - half)
        if (triangle(k) || k === 'roundFloor') q = (side + rot) % 4
        else if (squareTile(k)) q = (base.rot + rot) % 4
        x = next.x
        z = next.z
        label = 'Extend deck'
      }
    } else if (shaped(b) && (slab(k) || cover(k))) {
      x = base.x
      z = base.z
      q = (base.rot + rot) % 4
      y += k === 'ceiling' ? 3 : STOREY
      label = 'Facade cap'
    } else if (edge(b)) {
      if (k === 'clad' || k === 'trim' || k === 'ladder') {
        q = (base.rot + rot) % 4
        const depth = b === 'retaining' ? 0.19 : 0.1
        const at = local(
          { ...base, rot: q },
          0,
          0,
          k === 'ladder' ? -0.32 : -depth - (k === 'trim' ? 0.108 : 0.035),
        )
        x = at.x
        z = at.z
        y += k === 'trim' ? heightOf(b) - 0.165 : k === 'clad' ? 0.04 : 0
        if (k === 'ladder') rise = 3
        label = 'Wall face'
      } else if (
        ((b === 'half' || b === 'quarter') && (k === 'half' || k === 'quarter')) ||
        (k === 'gable' && wall(b))
      ) {
        x = base.x
        z = base.z
        y += heightOf(b)
        q = (base.rot + rot) % 4
        label = 'Stack panel'
      } else if (edge(k)) {
        const u = local(base, 1, 0, 0)
        const side = Math.sign((a.x - base.x) * (u.x - base.x) + (a.z - base.z) * (u.z - base.z) || 1)
        q = (base.rot + rot) % 4
        const pivot = local(base, 2 * side, 0, 0)
        const next = local({ ...pivot, ...turn(q * 90 + angle) }, 2 * side, 0, 0)
        x = next.x
        z = next.z
        label = rot % 2 ? 'Corner joint' : 'Extend wall'
      } else if (k === 'bench') {
        const desk = local(base, 0, 0, 0.68)
        x = desk.x
        z = desk.z
        q = (base.rot + 2 + rot) % 4
        label = 'Inside edge'
      } else if (k === 'lamp') {
        const next = local(base, 0, 3, 1.8)
        x = next.x
        z = next.z
        y = next.y
        q = (base.rot + rot) % 4
      } else if (slab(k) || cover(k)) {
        const next = local(base, 0, (b === 'gable' ? 0 : heightOf(b)) + 0.2, half)
        if (pitched(k)) q = (base.rot + rot) % 4
        x = next.x
        z = next.z
        y = next.y
        label = 'Wall cap'
      }
    } else if (b === 'column' || incline(b)) {
      const next = local(base, 0, base.rise, incline(b) ? radius(k) + 2 : 0)
      x = next.x
      y = next.y + (b === 'column' && slab(k) ? 0.2 : 0)
      z = next.z
      label = 'Top joint'
    }
  } else if (snap === 'Join' && a.wood && (k === 'floor' || k === 'platform')) {
    // Start a walkway directly on a trunk or limb. Use only the contiguous
    // wood at the aimed face so a separate branch cannot pull the deck away.
    const { axis, side, boxes } = a.wood
    const cross = axis === 'x' ? 'z' : 'x'
    const along = axis === 'x' ? 'w' : 'd',
      across = axis === 'x' ? 'd' : 'w'
    y = Math.round(a.y * 4) / 4
    const height = y + offset
    let face = side * a[axis] - 0.06
    for (let i = 0; i < boxes.length; i++) {
      const prior = face
      for (const b of boxes) {
        if (
          Math.abs(b.y - height + 0.1) >= b.h * 0.5 + 0.1 ||
          Math.abs(b[cross] - (cross === 'x' ? x : z)) >= b[across] * 0.5 + half
        )
          continue
        const edge = side * b[axis] + b[along] * 0.5
        if (edge >= face && edge - b[along] <= face + 0.35) face = edge
      }
      if (prior === face) break
    }
    if (axis === 'x') x = side * (face + half)
    else z = side * (face + half)
    label = 'Elder bough'
  } else if (snap === 'Join' && (slab(k) || cover(k) || incline(k) || edge(k))) {
    // Reach the centre of the next 4 m tile when aiming at bare ground.
    // Keep the shorter capture distance for walls and other edge details.
    let closest: Part | undefined,
      dist = squareTile(k) ? 2.35 : 1.3
    for (const e of site.near(a.x, a.z, dist)) {
      if (options.ignoring?.has(e.part.id) || !slab(e.part.kind) || Math.abs(e.part.y - a.y) > 4) continue
      const d = Math.min(...e.boxes.map((b) => distanceTo(b, a.x, a.z)))
      if (d >= 1.3 && !deckTile(e.part.kind)) continue
      if (d < dist) {
        dist = d
        closest = e.part
      }
    }
    if (closest) return proposal(site, { ...a, hit: closest }, options)
  }
  let issue: string | undefined
  if (base?.kind === 'gable' && pitched(k) && base.rise !== pitchRise(k)) issue = 'Match the gable pitch'
  if (k === 'lamp' && snap === 'Join' && !base && site.mine && a.rockCeiling !== undefined) {
    // Fit the bar under the lowest point of the excavated roof. Use the
    // targeted layer even when two tunnels cross at different heights.
    let low = Infinity
    for (const u of [-0.64, 0, 0.64])
      for (const v of [-0.225, 0, 0.225]) {
        const pt = local({ x, y, z, ...turn(q * 90 + angle) }, u, 0, v)
        const span = site.mine.span(pt.x, a.rockCeiling - 1, pt.z)
        if (span.solid || Math.abs(span.ceiling - a.rockCeiling) > 1) low = -Infinity
        else low = Math.min(low, span.ceiling)
      }
    if (!Number.isFinite(low)) issue = 'Aim at a broader section of ceiling'
    y = Number.isFinite(low) ? low - 0.015 : a.rockCeiling
    label = 'Rock ceiling'
  }
  y += offset
  if (k === 'lodge') {
    const items = rotateLayout(lodge({ x, y, z }, q, finish, options), { x, y, z }, angle)
    const approach = attachedRamp(
      site,
      local({ x, y, z, ...turn(q * 90 + angle) }, 0, 0, -6),
      q,
      finish,
      angle,
    )
    if (needsRamp(site, approach)) items.push(styled(approach, options))
    return { items, label: 'Lake house', x, y, z, rot: q }
  }
  if (k === 'cabin') {
    // A pad edge supplies an optional level walkway and matching access door.
    // Each element remains an ordinary part after this one history entry.
    if (anchor?.kind === 'pad' && offset === 0 && !options.angle) {
      const side = nearestEdge(anchor, a)
      const socket = { ...anchor, rot: side }
      const center = local(socket, 0, 0, -14)
      const items = rotateLayout(cabin(center, q, finish), center, anchor.angle ?? 0)
      const toward = (side + 2) % 4
      if (q !== toward) {
        const ramp = attachedRamp(
          site,
          local({ ...center, rot: q, angle: anchor.angle }, -2, 0, -4),
          q,
          finish,
          anchor.angle,
        )
        if (needsRamp(site, ramp)) items.push(ramp)
        const access = items.find((p) => wall(p.kind) && p.rot === toward && p.kind !== 'door')!
        access.kind = 'door'
      }
      for (const s of [-1, 1]) {
        const deck = local(socket, s * 2, 0, -8)
        items.push({ ...part('platform', deck.x, deck.y, deck.z, side, finish), angle: anchor.angle })
        const rail = local(socket, s * 4, 0, -8)
        items.push({ ...part('rail', rail.x, rail.y, rail.z, (side + 1) % 4, finish), angle: anchor.angle })
      }
      return { ...center, items: items.map((p) => styled(p, options)), label: 'Pad walkway', rot: q }
    }
    const center = { x, y, z }
    const items = rotateLayout(cabin(center, q, finish), center, angle)
    const opening = local({ ...center, rot: q, angle }, -2, 0, -4)
    const approach = attachedRamp(site, opening, q, finish, angle)
    if (needsRamp(site, approach)) items.push(approach)
    return { items: items.map((p) => styled(p, options)), label: 'Survey cabin', x, y, z, rot: q }
  }
  const heading = turn(q * 90 + angle)
  return {
    items: [styled({ ...part(k, x, y, z, q, finish, rise), ...heading }, options)],
    label,
    x,
    y,
    z,
    ...heading,
    issue,
  }
}

function shaped(k: Tool) {
  return k === 'diagonal' || k === 'curve' || k === 'corner'
}
function joint(p: Part, q: Part) {
  // Straight panels have end points on their centre line. Bent panels
  // and diagonals use opposite corners, even across a cell boundary.
  for (const i of [-2, 2]) {
    const a = local(p, i, 0, i)
    for (const j of [-2, 2]) {
      const b = local(q, j, 0, shaped(q.kind) ? j : 0)
      if (Math.hypot(a.x - b.x, a.z - b.z) < 0.02) return true
    }
  }
  return false
}
function conflict(p: Part, a: Block, q: Part, b: Block) {
  if (furnishing(p.kind) && furnishing(q.kind) && mat(p.kind) !== mat(q.kind)) return false
  if (!overlap(a, b, furnishing(p.kind) || furnishing(q.kind) ? 0.001 : 0.009)) return false
  if (furnishing(p.kind) || furnishing(q.kind)) return true
  for (const [detail, host] of [
    [p, q],
    [q, p],
  ]) {
    if (
      detail.kind === 'gable' &&
      pitched(host.kind) &&
      degrees(detail) % 180 === degrees(host) % 180 &&
      detail.rise === pitchRise(host.kind) &&
      Math.abs(detail.y - host.y + 0.2) < 0.01
    )
      return false
    if (
      detail.kind === 'ridge' &&
      pitched(host.kind) &&
      Math.abs(detail.y - host.y - pitchRise(host.kind)) < 0.01
    )
      return false
    if (
      (detail.kind === 'gable' || detail.kind === 'ceiling') &&
      (edge(host.kind) || shaped(host.kind)) &&
      Math.abs(detail.y - host.y - heightOf(host.kind)) < 0.01
    )
      return false
    if (
      shaped(detail.kind) &&
      (edge(host.kind) || shaped(host.kind)) &&
      Math.hypot(detail.x - host.x, detail.z - host.z) >= 1.95 &&
      joint(detail, host)
    ) {
      // Two L-shaped panels can also share an entire wall.
      if (
        detail.kind === 'corner' &&
        Math.abs(a.x - b.x) < 0.2 &&
        Math.abs(a.z - b.z) < 0.2 &&
        (Math.min(a.w, b.w) > 1 || Math.min(a.d, b.d) > 1)
      )
        return true
      return false
    }
  }
  if (edge(p.kind) && edge(q.kind) && degrees(p) % 180 !== degrees(q) % 180) {
    // A corner is shared, but crossing the middle of another panel isn't.
    for (const i of [-2, 2])
      for (const j of [-2, 2]) {
        const u = local(p, i, 0, 0),
          v = local(q, j, 0, 0)
        if (Math.hypot(u.x - v.x, u.z - v.z) < 0.25) return false
      }
    return true
  }
  if (
    edge(p.kind) !== edge(q.kind) &&
    Math.min(a.y + a.h / 2, b.y + b.h / 2) - Math.max(a.y - a.h / 2, b.y - b.h / 2) < 0.065
  )
    return false
  return true
}
export function protectedArea(b: Block, player: Explorer, craft: Aircraft) {
  if (
    !craft.occupied &&
    overlap(b, { x: player.x, y: player.y - 0.81, z: player.z, w: 0.6, h: 1.84, d: 0.6 })
  )
    return 'Move clear of the site'
  if (
    distanceTo(b, craft.x, craft.z) < 5.15 &&
    b.y + b.h / 2 > craft.y - 1.58 &&
    b.y - b.h / 2 < craft.y + 2.06
  )
    return 'Aircraft clearance'
  const island = player.structures?.mine?.keel
  const apron = island ? rimApron : APRON,
    spawn = island ? rimStart : START,
    level = island ? rimLevel : 74
  if (distanceTo(b, apron.x, apron.z) < 5.1 && b.y + b.h / 2 > level - 0.1 && b.y - b.h / 2 < level + 4)
    return 'Keep launch site clear'
  if (distanceTo(b, spawn.x, spawn.z) < 1.1 && b.y + b.h / 2 > level - 0.1 && b.y - b.h / 2 < level + 7)
    return 'Keep spawn clear'
  return ''
}
// A pilot standing flush with the jamb can operate a door. Only the
// newly occupied space (leaf, lid or swing) has to be clear.
export function validateToggle(next: Part, player: Explorer, craft: Aircraft) {
  if (next.kind === 'hatch' && next.active && coveredHatch(player.structures, next)) return 'Clear the hatch'
  return validate([next], player, craft, next.id, player.structures.entries.get(next.id)?.boxes)
}
// A floor may end inside a curved excavation. Test the top face itself,
// including narrow strips just inside the edges. Air above a hillside or
// under a floating island doesn't count as an excavated opening.
function floorExposure(mine: Mine, p: Part, bounds: Block[]) {
  if (p.kind !== 'floor' && p.kind !== 'triFloor' && p.kind !== 'roundFloor' && p.kind !== 'raised') return
  // Even a rotated 4 m tile fits in a 6 m square, narrower than a mine
  // column. Its four corners cover every column that could reach the tile.
  const near = (x: number, z: number) => {
    const range = mine.columns.get(column(x, z))
    return range && p.y >= range.min && p.y <= range.max
  }
  if (
    !near(p.x - 3, p.z - 3) &&
    !near(p.x + 3, p.z - 3) &&
    !near(p.x - 3, p.z + 3) &&
    !near(p.x + 3, p.z + 3)
  )
    return
  let exterior = false
  const open = (x: number, z: number) => {
    if (mine.value(x, p.y, z) <= 0) return false
    if (p.y < ground(mine.h, x, z) && (!mine.keel || p.y > bottomAt(mine.keel, x, z))) return true
    exterior = true
    return false
  }
  // Use the same oriented strips as collision for triangular and radius tiles.
  for (const b of bounds) {
    if (open(b.x, b.z)) return 'exposed'
    const size = b.axes ?? b
    const nx = Math.ceil(size.w * 4),
      nz = Math.ceil(size.d * 4)
    for (let i = 0; i <= nx; i++)
      for (let j = 0; j <= nz; j++) {
        const { x, z } = blockPoint(b, (size.w - 0.04) * (i / nx - 0.5), (size.d - 0.04) * (j / nz - 0.5))
        if (open(x, z)) return 'exposed'
      }
  }
  if (!exterior) return 'buried'
}

export function validate(
  items: Part[],
  player: Explorer,
  craft: Aircraft,
  ignore?: string | ReadonlySet<string>,
  stationary?: Block[],
) {
  const site = player.structures
  const ignored = (id: string) => (typeof ignore === 'string' ? ignore === id : ignore?.has(id))
  for (const p of items) {
    if ((p.kind === 'column' || p.kind === 'ladder') && (p.rise < 0.24 || p.rise > 36))
      return 'No room for support'
    const bounds = blocks(p, site.sample).filter(
      (b) =>
        !stationary?.some(
          (a) => a.x === b.x && a.y === b.y && a.z === b.z && a.w === b.w && a.h === b.h && a.d === b.d,
        ),
    )
    if (!bounds.length) continue
    if (Math.max(Math.abs(p.x), Math.abs(p.z)) + radius(p.kind) > HALF) return 'Beyond region'
    const terrain = site.sample(p.x, p.z, p.y + (ceiling(p.kind) ? -0.04 : 0.22))
    const inset = site.mine?.columns.size && floorExposure(site.mine, p, bounds)
    if (inset === 'buried') return 'Floor hidden in rock'
    const height = p.y + (incline(p.kind) ? p.rise / 2 : 0)
    if (height < (site.mine?.keel ? abyss + 42 : 0) - 0.18 || (!inset && height < terrain - 0.18))
      return 'Below surface'
    if (footing(p.kind)) {
      if (bounds.some((b) => b.h > 36)) return 'Footings too deep'
      if (
        terrainTop(
          site,
          p.x,
          p.z,
          radius(p.kind),
          p.y + 0.1,
          p.kind === 'triBase' ? p.rot : undefined,
          p.angle,
        ) >
        p.y + 0.04
      )
        return 'Raise above the terrain'
      if (p.y - terrain > 36) return 'Footings too deep'
    }
    if (p.kind === 'apron' || p.kind === 'bayDeck') {
      if (bounds.some((b) => b.h > 36)) return 'Footings too deep'
      const r = radius(p.kind)
      for (let i = -r; i <= r; i++)
        for (let j = -r; j <= r; j++) {
          const pt = local(p, i, 0, j)
          if (site.sample(pt.x, pt.z, p.y + 0.1) > p.y - 0.025) return 'Clear or raise the deck'
        }
    }
    if (marking(p.kind)) {
      const b = bounds[0]
      for (const dx of [-0.499, 0, 0.499])
        for (const dz of [-0.499, 0, 0.499]) {
          const size = b.axes ?? b,
            { x, z } = blockPoint(b, dx * size.w, dz * size.d)
          if (
            !items.some(
              (v) =>
                slab(v.kind) &&
                Math.abs(v.y - p.y) < 0.002 &&
                blocks(v, site.sample).some((a) => distanceTo(a, x, z) < 0.001),
            ) &&
            ![...site.near(x, z, 0)].some(
              (e) =>
                !ignored(e.part.id) &&
                slab(e.part.kind) &&
                Math.abs(e.part.y - p.y) < 0.002 &&
                e.boxes.some((v) => distanceTo(v, x, z) < 0.001),
            )
          )
            return 'Keep the marking on a deck'
        }
    }
    // A diagonal bay deck can span nearly 20 m across the cell grid.
    let reach = 8
    for (const b of bounds) {
      const radius = Math.max(Math.abs(b.x - p.x) + b.w / 2, Math.abs(b.z - p.z) + b.d / 2)
      if (Math.abs(b.x) + b.w / 2 > HALF || Math.abs(b.z) + b.d / 2 > HALF) return 'Beyond region'
      reach = Math.max(reach, radius)
    }
    const nearby = site.near(p.x, p.z, reach)
    for (const b of bounds) {
      for (const f of site.scenery(p.x, p.z, 8))
        if (f.boxes.some((other) => overlap(b, other))) return 'Landmark in footprint'
      if (!inset && (site.mine?.columns.size || site.mine?.keel)) {
        const size = b.axes ?? b,
          nx = Math.ceil(size.w),
          nz = Math.ceil(size.d)
        for (let i = 0; i <= nx; i++)
          for (let j = 0; j <= nz; j++) {
            const { x, z } = blockPoint(b, size.w * (i / nx - 0.5), size.d * (j / nz - 0.5))
            const low = b.y - b.h * 0.5
            if (!site.mine.keel && !site.mine.columns.has(column(x, z))) continue
            const space = site.mine.span(x, low + (ceiling(p.kind) ? 0.035 : 0.24), z)
            if (space.ceiling < b.y + b.h * 0.5 - 0.025 || (space.solid && site.mine.top(x, z) > b.y + 1))
              return 'Rock in footprint'
          }
      }
      const reason = protectedArea(b, player, craft)
      if (reason) return reason
      for (const other of nearby) {
        if (ignored(other.part.id)) continue
        for (const existing of other.boxes)
          if (conflict(p, b, other.part, existing)) return 'Overlaps ' + other.part.kind
      }
      let blocker = ''
      // Cover large pads crossing multiple 8 m obstacle buckets.
      for (const dx of b.w > 8 ? [-4, 4] : [0])
        for (const dz of b.d > 8 ? [-4, 4] : [0])
          player.contacts.nearby(b.x + dx, b.z + dz, (o) => {
            if (distanceTo(b, o.x, o.z) > o.radius + 0.05) return
            if (b.y + b.h / 2 <= o.y + 0.13 || b.y - b.h / 2 >= o.y + o.height) return
            if (o.trunk) blocker = 'Tree in footprint'
            else if (o.y + o.height > b.y + b.h / 2 + 0.09 && o.height > 0.42)
              blocker = 'Boulder in footprint'
          })
      if (blocker) return blocker
    }
  }
  return ''
}
export function replacement(old: Part, options: Options): Part | undefined {
  const k = options.tool
  if (station(k) || isRoom(k) || k === 'cabin' || k === 'lodge' || family(k) !== family(old.kind)) return
  return {
    ...styled(old, options),
    kind: k,
    ...(old.suspended && k !== old.kind ? { suspended: undefined } : {}),
    ...(old.blind && k !== old.kind ? { blind: undefined } : {}),
    ...(k === 'number' ? { digit: options.digit ?? 1 } : {}),
    ...(mounted(k) || (furnishing(k) && stock[k].fit === 'wall')
      ? {}
      : options.angle
        ? turn(degrees(old) + degrees(options))
        : { rot: (old.rot + options.rot) % 4 }),
    finish: options.finish,
    rise: k === 'stairs' && k !== old.kind ? STOREY : old.rise,
    active: k === old.kind ? old.active : fixture(k),
  }
}
