import { abyss } from '../../world/island.ts'
import { cutSocket } from '../../terraform/infrastructure.ts'
import { turn, rotateLayout, part, local, slab, radius, type XYZ, type Part, type Kind } from '../parts.ts'
import type { Structures } from '../structures.ts'
import { styled, type Style } from '../materials.ts'
import type { Aim, Options } from '../placement.ts'
import {
  bayHeight,
  liner,
  runner,
  overhead,
  station,
  marking,
  boreRadius,
  boreCentre,
  foundationLift,
  type Station,
  type Facility,
} from './kit.ts'

export function stationLayout(k: Station, origin: XYZ, rot: number, trim: number, style: Style) {
  const items: Part[] = []
  function add(id: Kind, x: number, z: number, y = 0, r = 0) {
    const pt = local({ ...origin, rot }, x, y, z)
    const item = styled(part(id, pt.x, pt.y, pt.z, (rot + r) % 4, trim), style)
    if (id === 'bayGate') item.active = true
    if (id === 'column') item.rise = 3
    items.push(item)
  }
  if (k === 'hangar') {
    add('bayDeck', 0, 0)
    add('apron', 0, -13)
    add('bayGate', 0, -6.7)
    add('bayBack', 0, 6.7)
    add('bayRoof', 0, 0, bayHeight + 0.46)
    add('blast', 0, 6.7)
    for (const i of [-1, 1]) {
      add('baySide', i * 6.8, 0, 0, i === 1 ? 3 : 1)
      add('flood', i * 5.38, -8.04)
      for (const j of [-1, 1]) add('lamp', i * 3.45, j * 3.18, 7.17)
      add('warning', i * 5.71, -18.66)
    }
    add('sock', 5.56, -15.386)
    add('fuel', 5.719, 4.41)
    add('serviceStand', -5.86, 2.748)
    add('locker', -4.12, 5.97)
    add('trolley', 3.647, 5.93)
    add('number', 0, -16.944)
  } else {
    add('grateDeck', 0, 0)
    if (k === 'shaftKit') {
      add('hatch', 0, 0, 3.2)
      add('ladder', 0, 0.52)
      for (const i of [-1, 1]) for (const j of [-1, 1]) add('column', i * 1.75, j * 1.75, 0)
    } else {
      add(k === 'tube' ? 'tubeLiner' : 'boxLiner', 0, 0)
      add('duct', 0, 0, 3.4)
      for (const i of [-1, 1]) add(i === 1 ? 'pipesOver' : 'conduit', 0.61 * i, 0, 3.25)
      add('evac', -1.54, -0.92)
    }
  }
  return items
}

export function sitePlan(site: Structures, a: Aim, opt: Options, k: Station | Facility) {
  const step =
    opt.snap === 'Free'
      ? 0.05
      : station(k) || k === 'bayDeck' || k === 'apron'
        ? 1
        : opt.snap === 'Grid'
          ? 0.5
          : 0.1
  const snap = (v: number) => Math.round(v / step) * step
  let x = snap(a.x),
    z = snap(a.z),
    y = site.sample(x, z, a.y + 0.4),
    rot = opt.rot,
    angle = opt.angle ?? 0,
    label = opt.snap === 'Free' ? 'Free placement' : 'Site grid',
    issue: string | undefined
  const base = a.hit,
    join = opt.snap === 'Join' && base
  const guide = opt.snap === 'Join' && !base ? cutSocket(site.mine, a, k) : undefined
  const portal = k === 'blast' || k === 'bulkhead' || k === 'arch'
  const shell = k === 'baySide' || k === 'bayGate' || k === 'bayBack' || k === 'bayRoof'
  const at = (p: Part, u: number, v: number, lift: number, r = p.rot) => {
    const pos = local(p, u, lift, v)
    x = pos.x
    y = pos.y
    z = pos.z
    rot = (r + opt.rot) % 4
    angle = (p.angle ?? 0) + (opt.angle ?? 0)
    label = 'Connection'
  }
  const side = (p: Part) => {
    const t = local(p, 0, 0, 1)
    return (a.x - p.x) * (t.x - p.x) + (a.z - p.z) * (t.z - p.z) < 0 ? -1 : 1
  }
  // Join the roof to the lower surface, leaving the flight deck level.
  // Both the roof and the approach must clear any lower rock spires.
  if (
    k === 'hangar' &&
    site.mine?.keel &&
    a.rockCeiling !== undefined &&
    opt.snap === 'Join' &&
    a.y < -70 &&
    Math.abs(site.mine.span(a.x, abyss, a.z).ceiling - a.rockCeiling) < 0.5
  ) {
    const mine = site.mine
    let low = a.rockCeiling
    for (let u = -7; u <= 7; u += 1)
      for (let v = -19; v <= 7; v += 1) {
        const pt = local({ x, y: 0, z, rot, angle }, u, 0, v)
        const roof = mine.span(pt.x, abyss, pt.z).ceiling
        if (Number.isFinite(roof)) low = Math.min(low, roof)
      }
    y = low - bayHeight - 3.5 + opt.offset
    const items = rotateLayout(stationLayout(k, { x, y, z }, rot, opt.finish, opt), { x, y, z }, angle)
    for (const p of items) if (p.kind === 'bayDeck' || p.kind === 'apron') p.suspended = true
    const top = y + bayHeight + 0.46
    for (const u of [-6, 6])
      for (const v of [-6, 6]) {
        const pt = local({ x, y: top, z, rot, angle }, u, 0, v)
        let ceiling = Infinity
        for (const dx of [-0.16, 0.16])
          for (const dz of [-0.16, 0.16])
            ceiling = Math.min(ceiling, mine.span(pt.x + dx, abyss, pt.z + dz).ceiling)
        const rise = ceiling - top
        if (!Number.isFinite(rise) || rise < 0.6 || rise > 36) issue = 'Aim at a broader, flatter overhang'
        else
          items.push({ ...part('column', pt.x, top, pt.z, rot, opt.finish, rise), ...turn(rot * 90 + angle) })
      }
    return { x, y, z, rot, label: 'Suspended hangar · Roof anchors', items, issue }
  }
  if (guide) {
    x = guide.x
    y = guide.y
    z = guide.z
    rot = (guide.rot + opt.rot) % 4
    angle += guide.angle ?? 0
    label = 'Excavation centre'
  } else if (
    join &&
    runner(k) &&
    (base.kind === 'bayBack' ||
      base.kind === 'bayDeck' ||
      base.kind === 'blast' ||
      base.kind === 'grateDeck' ||
      base.kind === 'hatch' ||
      liner(base.kind))
  ) {
    const s = side(base)
    // The fixed rear port centres on the axis of the hangar.
    const door = base.kind === 'blast'
    const inBay =
      door &&
      [...site.near(base.x, base.z, 1)].some(
        (e) => e.part.kind === 'bayBack' && Math.hypot(e.part.x - base.x, e.part.z - base.z) < 0.01,
      )
    at(
      base,
      0,
      base.kind === 'bayDeck' ? 9 : base.kind === 'bayBack' || inBay ? 2.3 : door ? 2.18 : 4 * s,
      0,
      base.rot,
    )
  } else if (
    join &&
    k === 'apron' &&
    (base.kind === 'bayGate' || base.kind === 'bayDeck' || base.kind === 'apron' || base.kind === 'pad')
  ) {
    if (base.kind === 'bayGate' || base.kind === 'bayDeck')
      at(base, 0, base.kind === 'bayDeck' ? -13 : -6.3, 0)
    else at(base, 0, 12 * side(base), 0)
  } else if (join && k === 'hangar' && (base.kind === 'apron' || base.kind === 'pad')) {
    const s = side(base)
    at(base, 0, 25 * s, 0, (base.rot + (s < 0 ? 2 : 0)) % 4)
  } else if (join && base.kind === 'bayDeck' && shell) {
    if (k === 'baySide') {
      const right = local(base, 1, 0, 0)
      const s = (right.x - base.x) * (a.x - base.x) + (right.z - base.z) * (a.z - base.z) < 0 ? -1 : 1
      at(base, 6.8 * s, 0, 0, (base.rot + (s === 1 ? 3 : 1)) % 4)
    } else
      at(base, 0, k === 'bayRoof' ? 0 : k === 'bayGate' ? -6.7 : 6.7, k === 'bayRoof' ? bayHeight + 0.46 : 0)
  } else if (join && portal && (base.kind === 'bayBack' || base.kind === 'bayDeck')) {
    at(base, 0, base.kind === 'bayBack' ? 0 : 6.7, 0)
  } else if (join && (liner(k) || portal || overhead(k)) && (base.kind === 'grateDeck' || liner(base.kind))) {
    const s = side(base)
    const u = k === 'pipesOver' ? 0.61 : k === 'conduit' ? -0.61 : 0
    at(
      base,
      u,
      portal ? s * 1.82 : 0,
      overhead(k) ? (k === 'duct' ? 3.4 : 3.25) : 0,
      (base.rot + (portal && s < 0 ? 2 : 0)) % 4,
    )
  } else if (join && k === 'grateDeck' && slab(base.kind)) {
    const s = side(base)
    at(base, 0, s * (radius(base.kind) + 2), 0, base.rot)
  } else if (base && slab(base.kind)) {
    y = base.y
    label = 'Deck surface'
    if (join) angle += base.angle ?? 0
    if (k === 'bayRoof') y += bayHeight + 0.46
    if (overhead(k)) y += k === 'duct' ? 3.4 : 3.25
  } else {
    if (marking(k)) issue = 'Aim at a deck or pad'
    if (k === 'hangar' || k === 'apron' || k === 'bayDeck' || runner(k)) {
      const inCut = site.mine?.columns.size && site.mine.top(x, z) > y + 0.6
      if (!inCut) {
        // Lift the entire strip, including the approach, on uneven ground.
        const size = k === 'hangar' || k === 'bayDeck' ? 7 : k === 'apron' ? 6 : 2
        for (let i = -size; i <= size; i += 2)
          for (let j = k === 'hangar' ? -19 : -size; j <= size; j += 2) {
            const pt = local({ x, y, z, rot, angle }, i, 0, j)
            y = Math.max(y, site.sample(pt.x, pt.z, a.y + 0.45))
          }
      }
      y += k === 'tube' ? boreRadius - boreCentre : foundationLift
    }
    if (k === 'bayRoof') y += bayHeight + 0.46
  }
  y += opt.offset
  const items = station(k)
    ? stationLayout(k, { x, y, z }, rot, opt.finish, opt)
    : [styled(part(k, x, y, z, rot, opt.finish), opt)]
  rotateLayout(items, { x, y, z }, angle)
  if (k === 'number') {
    items[0].digit = opt.digit ?? 1
    label = 'Numeral ' + items[0].digit
  }
  if (k === 'hangar') label = guide ? 'Bay centred in cut' : 'Peregrine · 12 m opening'
  return { x, y, z, ...turn(rot * 90 + angle), label, items, issue }
}
