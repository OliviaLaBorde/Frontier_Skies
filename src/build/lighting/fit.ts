import { coordinates } from '../bounds.ts'
import { turn, degrees, span, local, part, slab, wall, doorway, blocks, type Part } from '../parts.ts'
import { styled } from '../materials.ts'
import type { Structures } from '../structures.ts'
import type { Aim, Options } from '../placement.ts'
import { clamp } from '../../world/noise.ts'
import { size, ceiling, mounted, type Fitting, circuit } from './kit.ts'
import { stock, furnishing } from '../furniture/inventory.ts'
export function fitLight(site: Structures, a: Aim, opt: Options, k: Fitting) {
  let angle = mounted(k) ? undefined : opt.angle
  const [w, h, d] = size[k],
    host = a.hit,
    b = a.box ?? (host ? blocks(host, site.sample)[0] : undefined)
  const step = opt.snap === 'Free' ? 0.01 : opt.snap === 'Grid' ? 0.25 : 0.05
  const snap = (n: number) => Math.round(n / step) * step
  let x = snap(a.x),
    z = snap(a.z),
    y = site.sample(x, z, a.y + 0.17),
    rot = opt.rot,
    issue: string | undefined,
    label = 'Ground',
    support: Part | undefined
  if (mounted(k)) {
    if (
      !host ||
      !b ||
      (!(wall(host.kind) && !doorway(host.kind) && host.kind !== 'frame') &&
        !['baySide', 'bayBack', 'boxLiner', 'tubeLiner', 'bulkhead'].includes(host.kind))
    ) {
      issue = 'Aim at a vertical wall face'
      y = Math.max(y, a.y - h / 2)
    } else {
      const size = b.axes ?? b,
        hit = coordinates(b, a.x, a.z)
      const across = size.w > size.d
      const faceRot = across ? (hit.z < 0 ? 0 : 2) : hit.x < 0 ? 1 : 3
      const heading = turn((b.axes ? degrees(host) : 0) + faceRot * 90)
      rot = heading.rot
      angle = heading.angle
      const end = ((across ? size.w : size.d) - w) / 2 - 0.02
      const face = (across ? size.d : size.w) / 2
      const gap =
        host.kind === 'baySide' ? 0.01 : host.kind === 'wall' ? 0.04 : host.kind === 'window' ? 0.07 : 0.015
      const t = local({ ...b, rot, angle }, 1, 0, 0)
      const along = (a.x - b.x) * (t.x - b.x) + (a.z - b.z) * (t.z - b.z)
      const pt = local({ ...b, rot, angle }, clamp(snap(along), -end, end), 0, -face - gap - d * 0.5)
      x = pt.x
      z = pt.z
      y = clamp(snap(a.y - h * 0.5), b.y - b.h * 0.5 + 0.035, b.y + b.h * 0.5 - h - 0.035)
      if (end < 0 || face > 0.36 || y + opt.offset < b.y - b.h * 0.5 || y + h + opt.offset > b.y + b.h * 0.5)
        issue = 'Choose a larger wall face'
      support = host
      label = 'Wall face'
    }
  } else if (ceiling(k)) {
    y += 3
    label = 'Overhead'
    if (b && host && (slab(host.kind) || host.kind === 'boxLiner') && a.y <= b.y + 0.002) {
      y = b.y - b.h / 2
      support = host
      label = 'Underside'
    } else if (site.mine && a.rockCeiling !== undefined) {
      y = a.rockCeiling
      for (const u of [-w / 2, 0, w / 2])
        for (const v of [-d / 2, 0, d / 2]) {
          const q = local({ x, y, z, rot, angle }, u, 0, v)
          const span = site.mine.span(q.x, a.rockCeiling - 1, q.z)
          if (span.solid || Math.abs(span.ceiling - a.rockCeiling) > 1) issue = 'Aim at a broader ceiling'
          else y = Math.min(y, span.ceiling)
        }
      y -= 0.02
      label = 'Rock ceiling'
    } else if (host && slab(host.kind)) y = host.y + 3
  } else if (host && b) {
    if (slab(host.kind)) {
      y = host.y
      label = 'Deck'
      support = host
    } else if (
      k === 'deskLamp' &&
      (host.kind === 'bench' || (furnishing(host.kind) && stock[host.kind].levels.length))
    ) {
      y = b.y + b.h / 2
      const extent = span(w, d, degrees({ rot, angle }) - degrees(host))
      const W = furnishing(host.kind) ? stock[host.kind].w : (b.axes?.w ?? (host.rot % 2 ? b.d : b.w))
      const D = furnishing(host.kind) ? stock[host.kind].d : (b.axes?.d ?? (host.rot % 2 ? b.w : b.d))
      const dx = (W - extent.w) / 2,
        dz = (D - extent.d) / 2
      if (dx < 0 || dz < 0 || Math.abs(y - a.y) > 0.016) issue = 'Aim down at a larger worktop'
      const u = local(host, 1, 0, 0),
        v = local(host, 0, 0, 1)
      const along = (q: { x: number; z: number }) =>
        (x - host.x) * (q.x - host.x) + (z - host.z) * (q.z - host.z)
      const pt = local(host, clamp(along(u), -dx, dx), 0, clamp(along(v), -dz, dz))
      x = pt.x
      z = pt.z
      support = host
      label = 'Worktop'
    } else issue = 'Aim at a supporting surface'
  }
  y += opt.offset
  const item = styled({ ...part(k, x, y, z, rot, opt.finish), angle }, opt)
  if (support?.id && !opt.offset) item.support = support.id
  if (k === 'switchPanel') {
    for (const { part: q } of site.entries.values())
      if (q.kind === k && circuit(q) === 1) {
        item.active = q.active
        break
      }
  }
  return { x, y, z, rot, label, issue, items: [item] }
}
