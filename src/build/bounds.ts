import type { Block, XYZ } from './parts.ts'

// w/d stay world aligned for the cell index. Only non-cardinal boxes need
// a second, local rectangle for precise contact and support queries.
export function rectangle(w: number, d: number, yaw: number) {
  const rad = (yaw * Math.PI) / 180
  if (yaw % 90 === 0) return yaw % 180 === 0 ? { w, d } : { w: d, d: w }
  const c = Math.cos(rad),
    s = Math.sin(rad)
  return {
    w: Math.abs(c) * w + Math.abs(s) * d,
    d: Math.abs(s) * w + Math.abs(c) * d,
    axes: { c, s, w, d, rad },
  }
}
export function blockPoint(b: Block, u: number, v: number) {
  const r = b.axes
  return r ? { x: b.x + r.c * u + r.s * v, z: b.z - r.s * u + r.c * v } : { x: b.x + u, z: b.z + v }
}
export function coordinates(b: Block, x: number, z: number) {
  const dx = x - b.x,
    dz = z - b.z,
    r = b.axes
  return r ? { x: dx * r.c - dz * r.s, z: dx * r.s + dz * r.c } : { x: dx, z: dz }
}
export function covers(b: Block, x: number, z: number, r = 0) {
  if (!b.axes) return Math.abs(x - b.x) <= b.w / 2 + r + 1e-7 && Math.abs(z - b.z) <= b.d / 2 + r + 1e-7
  const p = coordinates(b, x, z)
  return Math.abs(p.x) <= b.axes.w / 2 + r + 1e-7 && Math.abs(p.z) <= b.axes.d / 2 + r + 1e-7
}
export function distanceTo(b: Block, x: number, z: number) {
  const p = coordinates(b, x, z),
    size = b.axes ?? b
  return Math.hypot(Math.max(0, Math.abs(p.x) - size.w / 2), Math.max(0, Math.abs(p.z) - size.d / 2))
}
// Separating axes of the two footprints. The vertical interval is tested
// separately so attachment checks can reuse the same planar test.
export function intersects(a: Block, b: Block, eps = 0.001) {
  const dx = a.x - b.x,
    dz = a.z - b.z
  if (!a.axes && !b.axes) return Math.abs(dx) < (a.w + b.w) / 2 - eps && Math.abs(dz) < (a.d + b.d) / 2 - eps
  const A = a.axes ?? a,
    B = b.axes ?? b
  const ac = a.axes?.c ?? 1,
    as = a.axes?.s ?? 0,
    bc = b.axes?.c ?? 1,
    bs = b.axes?.s ?? 0
  const c = Math.abs(ac * bc + as * bs),
    s = Math.abs(as * bc - ac * bs)
  return (
    Math.abs(dx * ac - dz * as) < (A.w + c * B.w + s * B.d) / 2 - eps &&
    Math.abs(dx * as + dz * ac) < (A.d + s * B.w + c * B.d) / 2 - eps &&
    Math.abs(dx * bc - dz * bs) < (B.w + c * A.w + s * A.d) / 2 - eps &&
    Math.abs(dx * bs + dz * bc) < (B.d + s * A.w + c * A.d) / 2 - eps
  )
}
export function overlap(a: Block, b: Block, eps = 0.001) {
  return Math.abs(a.y - b.y) < (a.h + b.h) / 2 - eps && intersects(a, b, eps)
}
export function rayBox(p: XYZ, d: XYZ, b: Block) {
  const r = b.axes
  if (r) {
    const q = coordinates(b, p.x, p.z)
    return rayBox(
      { ...q, y: p.y },
      { x: d.x * r.c - d.z * r.s, y: d.y, z: d.x * r.s + d.z * r.c },
      { x: 0, y: b.y, z: 0, w: r.w, h: b.h, d: r.d },
    )
  }
  let near = 0,
    far = 26
  for (const axis of ['x', 'y', 'z'] as const) {
    const a = b[axis] - p[axis],
      half = (axis === 'x' ? b.w : axis === 'y' ? b.h : b.d) / 2
    if (Math.abs(d[axis]) < 1e-7) {
      if (Math.abs(a) > half) return Infinity
      continue
    }
    const t = (a - half) / d[axis],
      u = (a + half) / d[axis]
    near = Math.max(near, Math.min(t, u))
    far = Math.min(far, Math.max(t, u))
    if (near > far) return Infinity
  }
  return near
}
