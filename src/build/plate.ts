import type { Geometry, Point } from '../render/geometry'
const lid = [2, 3, 7, 6]
const facets = [[0, 1, 3, 2], [4, 6, 7, 5], [0, 4, 5, 1], lid, [1, 5, 7, 3], [0, 2, 6, 4]]
export function plate(
  g: Geometry,
  x: number,
  y: number,
  z: number,
  w: number,
  h: number,
  d: number,
  col: number,
  f = 0,
  top?: { accent: number; finish: number },
) {
  const corners: Point[] = []
  for (let i = 0; i < 8; i++)
    corners.push([x + (i & 1 ? 0.5 : -0.5) * w, y + (i & 2 ? 0.5 : -0.5) * h, z + (i & 4 ? 0.5 : -0.5) * d])
  for (const facet of facets) {
    const [a, b, c, e] = facet
    if (top && facet === lid)
      g.quad(corners[a], corners[b], corners[c], corners[e], top.accent, top.finish, [-w / 2, -d / 2, w, d])
    else g.quad(corners[a], corners[b], corners[c], corners[e], col, f)
  }
}
