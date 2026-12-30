import { ceiling } from './lighting/kit'
import { Geometry } from '../render/geometry'
import { model } from './models'
import { cabin, part, type Part, type Tool } from './parts'
import { lodge } from './lodge'
import { furnished } from './furniture/rooms'
import { station } from './infrastructure/kit'
import { stationLayout } from './infrastructure/layout'
import { isRoom } from './furniture/inventory'
import { styled, type Style } from './materials'

// Orthographic catalogue renders from the real mesh, with a small CPU
// depth buffer. No extra scene cameras, GPU readbacks or network assets.
export function thumbnail(tool: Tool, finish: number, style: Style) {
  const at = { x: 0, y: 0, z: 0 }
  const items = station(tool)
    ? stationLayout(tool, at, 0, finish, style).filter(
        (p) => !['bayRoof', 'lamp', 'duct', 'pipesOver', 'conduit'].includes(p.kind),
      )
    : isRoom(tool)
      ? furnished(tool, at, 0, finish, style).filter(
          (p) => !['alpine', 'ridge', 'roof', 'skylight', 'glassRoof', 'lamp', 'gable'].includes(p.kind),
        )
      : tool === 'lodge'
        ? lodge(at, 0, finish, style)
        : tool === 'cabin'
          ? cabin(at, 0, finish).map((p) => styled(p, style))
          : [styled(part(tool, 0, 0, 0, 0, finish, tool === 'gable' ? 2 : 3.2), style)]
  if (tool === 'number') items[0].digit = 8
  return renderKit(items, tool)
}
export function renderKit(items: Part[], tool: Tool = items[0].kind) {
  const solid = new Geometry(),
    glass = new Geometry()
  for (const item of items) {
    model(solid, glass, item, () => -1.15, item.kind === 'door')
  }
  const canvas = document.createElement('canvas')
  const w = (canvas.width = 244),
    h = (canvas.height = 146)
  const ctx = canvas.getContext('2d')!
  const img = ctx.createImageData(w, h),
    depth = new Float32Array(w * h).fill(-Infinity)
  const az = tool === 'diagonal' ? -0.41 : 0.49,
    el = ceiling(tool) ? -0.41 : 0.41
  const s = Math.sin(az),
    c = Math.cos(az),
    sin = Math.sin(el),
    cos = Math.cos(el)
  let x0 = Infinity,
    x1 = -Infinity,
    y0 = Infinity,
    y1 = -Infinity
  const layers = [solid, glass].map((g) => {
    const v = g.positions.slice()
    for (let i = 0; i < v.length; i += 3) {
      const x = v[i],
        y = v[i + 1],
        z = v[i + 2],
        r = s * x - c * z
      v[i] = x * c + z * s
      v[i + 1] = r * sin - y * cos
      v[i + 2] = r * cos + y * sin
      x0 = Math.min(x0, v[i])
      x1 = Math.max(x1, v[i])
      y0 = Math.min(y0, v[i + 1])
      y1 = Math.max(y1, v[i + 1])
    }
    return { g, v }
  })
  const scale = Math.min((w - 20) / (x1 - x0), (h - 12) / (y1 - y0))
  for (const { g, v } of layers) {
    for (let i = 0; i < v.length; i += 3) {
      v[i] = (v[i] - (x0 + x1) / 2) * scale + w / 2
      v[i + 1] = (v[i + 1] - (y0 + y1) / 2) * scale + h / 2
      v[i + 2] *= scale
    }
    for (let i = 0; i < g.indices.length; i += 3) {
      const a = g.indices[i] * 3,
        b = g.indices[i + 1] * 3,
        d = g.indices[i + 2] * 3
      const x = v[a],
        y = v[a + 1],
        z = v[a + 2],
        u = v[b] - x,
        l = v[b + 1] - y,
        q = v[b + 2] - z,
        r = v[d] - x,
        m = v[d + 1] - y,
        t = v[d + 2] - z
      const det = u * m - r * l
      if (Math.abs(det) < 0.00001) continue
      const nx = (l * t - q * m) / det,
        ny = (q * r - u * t) / det
      const shade = 0.68 + 0.55 * Math.max(0, (-0.56 * nx - 0.73 * ny + 0.42) / Math.hypot(nx, ny, 1))
      const k = (a / 3) * 4,
        id = g.colors[k + 3],
        deck = id > 1 && id < 2
      const rgb = [g.colors[k], g.colors[k + 1], g.colors[k + 2]]
      if (deck) for (let j = 0; j < 3; j++) rgb[j] = [0.52, 0.61, 0.65][j] * (id >= 1.04 ? 1 : rgb[j])
      const endX = Math.ceil(Math.max(x, x + u, x + r)),
        endY = Math.ceil(Math.max(y, y + l, y + m))
      for (let py = Math.floor(Math.min(y, y + l, y + m)); py <= endY; py++)
        for (let px = Math.floor(Math.min(x, x + u, x + r)); px <= endX; px++) {
          const j = py * w + px
          const f = ((px - x) * m - (py - y) * r) / det,
            e = ((py - y) * u - (px - x) * l) / det
          if (f < 0 || e < 0 || f + e > 1) continue
          const level = z + q * f + t * e
          if (level <= depth[j]) continue
          depth[j] = level
          let light = shade
          if (id === 8 || id === 9 || id === 5) light *= 0.92 + 0.11 * Math.sin((px + py * 0.2) * 0.98)
          if (g === glass) light = 0.66 + 0.44 * (1 - py / h) + 0.12 * Math.sin((px + py) * 0.062)
          if ((id === 1.05 || id === 1.06) && g === solid) {
            const u = (a / 3) * 2,
              v = (b / 3) * 2,
              z = (d / 3) * 2
            const q = Math.abs((1 - f - e) * g.uvs[u] + f * g.uvs[v] + e * g.uvs[z])
            const r = (1 - f - e) * g.uvs[u + 1] + f * g.uvs[v + 1] + e * g.uvs[z + 1]
            if (Math.abs(q - 4.84) < 0.17) light *= 1.95
            if (id === 1.05 && Math.abs(Math.hypot(q, r) - 3.81) < 0.14) light *= 1.72
            if (
              id === 1.06 &&
              q < 3.4 &&
              q > 1.28 &&
              Math.abs(Math.sin((r + 0.67 * q) * Math.PI * 0.5)) < 0.28
            )
              light *= 2.2
          }
          if (id === 1.04 && Math.abs(Math.hypot(px - w / 2, (py - h / 2 + 6) / sin) - scale * 4.8) < 1.5)
            light *= 1.72
          for (let a = 0; a < 3; a++) img.data[j * 4 + a] = (rgb[a] * light + 0.036) * 255
          img.data[j * 4 + 3] = 255
        }
    }
  }
  ctx.putImageData(img, 0, 0)
  return canvas.toDataURL()
}
