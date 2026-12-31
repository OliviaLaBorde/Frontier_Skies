import type { FillMask, Mine } from './mine.ts'
import type { Target } from './field.ts'
import { clamp, mix, smooth } from '../world/noise.ts'

export const brushes = ['Drill', 'Smooth', 'Flatten', 'Polish', 'Box', 'Cylinder'] as const
export type BrushName = (typeof brushes)[number]
export const alignments = ['Aim', 'Surface', 'Level', 'Vertical', 'Custom'] as const
export type Alignment = (typeof alignments)[number]
export type Frame = { axis: Target; right: Target; up: Target }
export type Reference = { point: Target; frame: Frame }
export function profile() {
  return {
    name: 'Drill' as BrushName,
    align: 'Aim' as Alignment,
    radius: 2.5,
    depth: 0.5,
    level: false,
    fill: false,
    strength: 1,
    length: 6,
    height: 4,
    offset: 0,
    yaw: 0,
    tilt: 0,
  }
}
export type Profile = ReturnType<typeof profile>
export const solidBrush = (name: BrushName) => name === 'Cylinder' || name === 'Box'
export const finishBrush = (name: BrushName) => name !== 'Drill' && !solidBrush(name)
export function dot(a: Target, b: Target) {
  return a.x * b.x + a.y * b.y + a.z * b.z
}
export function delta(a: Target, b: Target) {
  return { x: a.x - b.x, y: a.y - b.y, z: a.z - b.z }
}
export function along(p: Target, v: Target, t: number) {
  return { x: p.x + v.x * t, y: p.y + v.y * t, z: p.z + v.z * t }
}
export const distance = (a: Target, b: Target) => Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z)
export function frame(yaw: number, tilt: number): Frame {
  const s = Math.sin(yaw),
    c = Math.cos(yaw),
    t = Math.sin(tilt),
    u = Math.cos(tilt)
  return {
    axis: { x: s * u, y: t, z: c * u },
    right: { x: c, y: 0, z: -s },
    up: { x: -s * t, y: u, z: -c * t },
  }
}
export function orientation(m: Mine, p: Target, yaw: number, pitch: number, b: Profile): Frame {
  const look = frame(yaw, -pitch)
  if (b.name === 'Smooth' || b.name === 'Polish' || b.align === 'Surface') {
    // Average over a voxel either side to avoid chasing individual facets.
    const { x, y, z } = p
    const dx = m.value(x - 0.5, y, z) - m.value(x + 0.5, y, z)
    const dy = m.value(x, y - 0.5, z) - m.value(x, y + 0.5, z)
    const dz = m.value(x, y, z - 0.5) - m.value(x, y, z + 0.5)
    const horizontal = Math.hypot(dx, dz)
    if (Math.hypot(horizontal, dy) > 0.1) {
      const n = frame(horizontal > 0.025 ? Math.atan2(dx, dz) : yaw, Math.atan2(dy, horizontal))
      if (dot(n.axis, look.axis) > 0) return n
    }
    return look
  }
  if (b.align === 'Level') return frame(yaw, 0)
  if (b.align === 'Vertical') return frame(0, pitch > 0 ? -Math.PI / 2 : Math.PI / 2)
  if (b.align === 'Custom') return frame((b.yaw * Math.PI) / 180, (b.tilt * Math.PI) / 180)
  return look
}

export type Stamp = Reference & {
  span: Target
  radius: number
  halfHeight: number
  halfLength: number
  name: BrushName
  strength: number
  fill: boolean
}
export function stampAt(hit: Target, b: Profile, basis: Frame, fill = false, plane?: Reference): Stamp {
  const { name, radius: r, strength } = b
  const f = plane?.frame ?? basis,
    { axis, right, up } = f
  const shaped = solidBrush(name)
  const h = name === 'Box' ? b.height * 0.5 : r
  const l = shaped ? b.length * 0.5 : name === 'Flatten' ? clamp(0.72 * r, 1.25, 2.5) : r
  let point = hit
  if (shaped) {
    // Overlap the face by half a metre so consecutive cuts share air.
    point = along(hit, axis, (l - 0.5) * (fill ? -1 : 1))
    if (name === 'Box' && b.align === 'Level') point = along(point, up, h - 1.73)
  } else if (name === 'Flatten') {
    const shift = plane ? dot(delta(plane.point, hit), axis) : 0
    point = along(hit, axis, shift + b.offset)
  }
  function extent(k: keyof Target) {
    if (!shaped && name !== 'Flatten') return r
    const radial =
      name === 'Box' ? Math.abs(right[k]) * r + Math.abs(up[k]) * h : Math.hypot(right[k], up[k]) * r
    return radial + Math.abs(axis[k]) * l + (shaped ? 1 : 0)
  }
  return {
    point,
    frame: f,
    span: { x: extent('x'), y: extent('y'), z: extent('z') },
    name,
    radius: r,
    halfHeight: h,
    halfLength: l,
    strength,
    fill,
  }
}

// Curvature relaxation in the sampled distance field. Opposite faces have
// opposing gradients. Reject them even when a broad brush spans a narrow bore.
function relax(
  m: Mine,
  i: number,
  j: number,
  k: number,
  old: number,
  axis: Target,
  polish: boolean,
  power: number,
) {
  const xm = m.read(i - 1, j, k),
    xp = m.read(i + 1, j, k),
    ym = m.read(i, j - 1, k),
    yp = m.read(i, j + 1, k),
    zm = m.read(i, j, k - 1),
    zp = m.read(i, j, k + 1)
  const dx = xm - xp,
    dy = ym - yp,
    dz = zm - zp
  const n2 = dx * dx + dy * dy + dz * dz
  if (n2 < 1) return old
  const facing = (dx * axis.x + dy * axis.y + dz * axis.z) / Math.sqrt(n2)
  if (facing <= 0.12) return old
  // Suppress diffusion along the normal. A planar wall should stay where
  // it was, even where the one-metre distance band saturates.
  const wx = 1 - (dx * dx) / n2,
    wy = 1 - (dy * dy) / n2,
    wz = 1 - (dz * dz) / n2
  const near = ((xm + xp) * wx + (ym + yp) * wy + (zm + zp) * wz) * 0.25
  let goal = near
  if (!polish) {
    const wide =
      ((m.read(i - 2, j, k) + m.read(i + 2, j, k)) * wx +
        (m.read(i, j - 2, k) + m.read(i, j + 2, k)) * wy +
        (m.read(i, j, k - 2) + m.read(i, j, k + 2)) * wz) *
      0.25
    goal = mix(near, wide, 0.53)
  }
  const amount = clamp(goal - old, polish ? -10 : -37, polish ? 10 : 37)
  return Math.round(old + amount * power * smooth(0.12, 0.58, facing) * (polish ? 0.6 : 1))
}

// A moving finish brush sweeps a capsule. Each voxel gets one dose per
// pass even where successive cursor positions are close together.
export function sweep(s: Stamp, previous?: Stamp) {
  const from =
    previous &&
    finishBrush(s.name) &&
    previous.name === s.name &&
    dot(previous.frame.axis, s.frame.axis) > 0.72
      ? previous.point
      : s.point
  const path = delta(from, s.point)
  const center = along(s.point, path, 0.5)
  const half = {
    x: s.span.x + Math.abs(path.x) * 0.5,
    y: s.span.y + Math.abs(path.y) * 0.5,
    z: s.span.z + Math.abs(path.z) * 0.5,
  }
  return { path, center, half }
}

export function refine(m: Mine, s: Stamp, allowed?: () => boolean, previous?: Stamp, protectedAt?: FillMask) {
  const {
    frame: { axis: a, right: u, up: v },
    point: p,
    radius: r,
    halfHeight: h,
    halfLength: l,
    name,
    fill,
  } = s
  const shaped = solidBrush(name)
  const { path, center, half } = sweep(s, previous)
  const length2 = dot(path, path)
  return m.modify(
    center,
    half,
    (i, j, k, old) => {
      let x = i * 0.5 - p.x,
        y = j * 0.5 - p.y,
        z = k * 0.5 - p.z
      if (length2 > 1e-6) {
        const t = clamp((x * path.x + y * path.y + z * path.z) / length2)
        x -= t * path.x
        y -= t * path.y
        z -= t * path.z
      }
      const w = x * a.x + y * a.y + z * a.z
      const d2 = x * x + y * y + z * z
      if (shaped) {
        const dx = Math.abs(x * u.x + y * u.y + z * u.z) - r,
          dy = Math.abs(x * v.x + y * v.y + z * v.z) - h
        const end = Math.abs(w) - l
        const side = name === 'Cylinder' ? Math.sqrt(Math.max(0, d2 - w * w)) - r : Math.max(dx, dy)
        const sdf = -Math.max(side, end)
        if (sdf <= -1) return old
        return fill
          ? Math.min(old, Math.max(0, Math.floor(127.5 * (1 - sdf))))
          : Math.max(old, Math.min(255, Math.round(127.5 * (1 + sdf))))
      }
      if (name === 'Flatten') {
        const edge = d2 - w * w
        if (edge >= r * r || Math.abs(w) >= l) return old
        // Require an excavated front and intact back at the edges of the
        // fitting interval. Avoid spanning empty space or another chamber.
        const sample = (t: number) =>
          m.read(i + Math.round(a.x * t * 2), j + Math.round(a.y * t * 2), k + Math.round(a.z * t * 2))
        if (sample(-l - w) < 128 || sample(l - w) >= 128) return old
        const weight = (1 - smooth(0.66, 1, Math.sqrt(Math.max(0, edge)) / r)) * s.strength
        return Math.round(mix(old, clamp(127.5 * (1 - w), 0, 255), weight))
      }
      if (d2 >= r * r) return old
      return relax(
        m,
        i,
        j,
        k,
        old,
        a,
        name === 'Polish',
        s.strength * (1 - smooth(0.3, 1, Math.sqrt(d2) / r)),
      )
    },
    allowed,
    protectedAt,
  )
}
