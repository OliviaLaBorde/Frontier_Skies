import { random } from '../world/noise'
import type { Specimen } from './specimens'

// One atlas, 2048 square. Six tree columns and four 512 px frond columns. Side and overhead silhouettes
// occupy 768 + 512 px, fronds 256 px, ground cover 512 px.
type Canvas = CanvasRenderingContext2D
const colors = [
  ['#173d49', '#267778', '#75c8ab', '#d0edab'],
  ['#183243', '#26748a', '#59b3b6', '#abe7d8'],
  ['#4b2036', '#9a3937', '#df7845', '#ffdc85'],
  ['#262540', '#584178', '#9f75ad', '#f3b7be'],
]
function stroke(c: Canvas, x: number, y: number, u: number, v: number, w: number, color: string) {
  c.strokeStyle = color
  c.lineWidth = w
  c.beginPath()
  c.moveTo(x, y)
  c.lineTo(u, v)
  c.stroke()
}
function blade(
  c: Canvas,
  x: number,
  y: number,
  u: number,
  v: number,
  w: number,
  bend: number,
  palette: string[],
  light: number,
) {
  c.save()
  c.translate(x, y)
  c.rotate(Math.atan2(v - y, u - x))
  const len = Math.hypot(u - x, v - y)
  const paint = c.createLinearGradient(0, 0, len, 0)
  paint.addColorStop(0, palette[0])
  paint.addColorStop(0.43, palette[1])
  paint.addColorStop(0.88, palette[2])
  paint.addColorStop(1, palette[3])
  c.fillStyle = paint
  c.beginPath()
  c.moveTo(0, 0)
  c.bezierCurveTo(0.36 * len, bend - w, 0.74 * len, bend - w * 0.51, len, 0)
  c.bezierCurveTo(0.74 * len, bend + w, 0.31 * len, bend + w * 0.64, 0, 0)
  c.fill()
  c.globalAlpha = light * 0.55
  c.fillStyle = palette[3]
  c.beginPath()
  c.moveTo(0, 0)
  c.bezierCurveTo(0.36 * len, bend - w, 0.74 * len, bend - w * 0.51, len, 0)
  c.bezierCurveTo(0.74 * len, bend, 0.31 * len, bend, 0, 0)
  c.fill()
  c.globalAlpha = 0.5
  c.strokeStyle = palette[3]
  c.lineWidth = Math.max(0.7, w * 0.055)
  c.stroke()
  c.restore()
}
function fronds(c: Canvas) {
  const rng = random(6512)
  for (let k = 0; k < 4; k++) {
    c.save()
    c.translate(k * 512 + 5, 1408)
    c.beginPath()
    c.rect(0, -122, 502, 244)
    c.clip()
    const palette = colors[k]
    const count = [39, 28, 22, 14][k]
    for (const side of [1, -1]) {
      for (let i = count - 1; i >= 0; i--) {
        const t = i / count,
          x = 405 * t
        const length = (0.65 + 0.35 * Math.sin(t * 3)) * (1 - 0.48 * t)
        const u = Math.min(498, x + (112 + 70 * rng()) * length),
          v = side * (86 + 42 * rng()) * length
        blade(
          c,
          x,
          0,
          u,
          v,
          ((8 + 5 * rng()) * 39) / count,
          (rng() - 0.25) * 36 * side,
          palette,
          0.84 * rng(),
        )
        if (k === 1 || k === 3) blade(c, x, 0, u + 27, v * 0.78, 5, -12 * side, palette, 0.52)
      }
    }
    blade(c, 291, 0, 500, 0, 29, 4, palette, 0.68)
    stroke(c, 0, 0, 460, 0, 4, palette[1])
    stroke(c, 4, -1, 460, -1, 1.45, palette[3])
    c.restore()
  }
}
function meadow(c: Canvas) {
  const rng = random(611)
  for (let k = 0; k < 4; k++) {
    c.save()
    c.translate(256 + k * 512, 2045)
    c.beginPath()
    c.rect(-246, -500, 492, 502)
    c.clip()
    const grass =
      k === 1 ? ['#402744', '#985541', '#e69b5c', '#ffe2aa'] : ['#162f3f', '#266561', '#88b99d', '#deefcc']
    for (let j = 0; j < (k < 2 ? 85 : 30); j++) {
      const x = (rng() - 0.5) * 298,
        u = x * 1.41 + (rng() - 0.5) * 80
      const y = -(k < 2 ? 451 : 244) * (0.29 + 0.71 * rng()) * (1 - 0.27 * Math.abs(x / 149))
      blade(c, x, 4, u, y, 4 + rng() * 9, (rng() - 0.5) * 72, grass, rng() * 0.87)
      if (k <= 1 && j % 12 === 1) {
        for (let i = 0; i < 12; i++) {
          const t = i / 12,
            side = i % 2 ? 1 : -1
          blade(c, u, y - 46 * t, u + side * (13 - 9 * t), y - 46 * t - 25, 3, side * 2, grass, 0.77)
        }
      }
    }
    if (k === 2) {
      for (let j = 0; j < 6; j++) {
        const x = (rng() - 0.5) * 386,
          y = -261 - rng() * 136
        stroke(c, x * 0.37, 0, x, y, 4, '#427e73')
        for (let i = 0; i < 7; i++) {
          const dx = Math.sin(i * 2.39) * 29
          blade(c, x, y + 27, x + dx, y - 26 - rng() * 34, 12, dx * 0.52, colors[2], rng())
        }
        for (let i = 0; i < 4; i++)
          stroke(c, x, y - 18, x + 10 * Math.sin(i * 4), y - 74 + rng() * 14, 3, '#ffe4a1')
      }
    } else if (k === 3) {
      for (let j = 0; j < 4; j++) {
        const side = j % 2 ? 1 : -1,
          x = (j - 1.5) * 85,
          h = 255 + 116 * rng()
        c.lineWidth = 6
        c.strokeStyle = '#829f93'
        c.beginPath()
        c.moveTo(x * 0.67, 0)
        c.quadraticCurveTo(x, -h * 0.46, x, -h)
        for (let i = 0; i <= 80; i++) {
          const a = i * 0.121,
            r = 52 - i * 0.59
          c.lineTo(x + side * (52 - r * Math.cos(a)), -h - r * Math.sin(a))
        }
        c.stroke()
        for (let i = 0; i < 16; i++) {
          const a = i * 0.243,
            r = 52 - i * 1.15
          const u = x + side * (52 - r * Math.cos(a)),
            y = -h - r * Math.sin(a)
          blade(c, u, y, u - side * Math.cos(a) * 29, y - Math.sin(a) * 24 - 14, 8, 3, colors[3], 0.96)
        }
      }
    }
    c.restore()
  }
}

// Bake the actual ribbons into two views with a small software depth buffer.
// Runs once at load, without a GPU readback or external texture files.
function project(c: Canvas, model: Specimen, kind: number, overhead: boolean, leaves: Uint8ClampedArray) {
  const { positions: p, normals: n, indices: idx, uvs } = model
  const width = 256,
    height = overhead ? 256 : 384
  const depth = new Float32Array(width * height).fill(-Infinity)
  const image = c.createImageData(width, height)
  const pixels = image.data
  const x: number[] = [],
    y: number[] = [],
    z: number[] = []
  for (let i = 0; i < p.length; i += 3) {
    x.push((p[i] + 0.5) * width)
    y.push((overhead ? p[i + 2] + 0.5 : (1.08 - p[i + 1]) / 1.12) * height)
    z.push(overhead ? p[i + 1] : -p[i + 2])
  }
  for (let j = 0; j < idx.length; j += 3) {
    const a = idx[j],
      b = idx[j + 1],
      d = idx[j + 2]
    const bx = x[b] - x[a],
      by = y[b] - y[a],
      dx = x[d] - x[a],
      dy = y[d] - y[a]
    const det = bx * dy - by * dx
    if (Math.abs(det) < 0.001) continue
    const left = Math.max(0, Math.floor(Math.min(x[a], x[b], x[d]))),
      right = Math.min(width, Math.ceil(Math.max(x[a], x[b], x[d])))
    const start = Math.max(0, Math.floor(Math.min(y[a], y[b], y[d]))),
      end = Math.min(height, Math.ceil(Math.max(y[a], y[b], y[d])))
    const shade = 0.82 + 0.17 * n[a * 3 + 1] - 0.11 * n[a * 3] + 0.17 * p[a * 3 + 1]
    const bark = uvs[2 * a + 1] < 0,
      pod = uvs[2 * a + 1] > 1
    for (let v = start; v < end; v++)
      for (let u = left; u < right; u++) {
        const X = u + 0.5 - x[a],
          Y = v + 0.5 - y[a]
        const B = (dy * X - dx * Y) / det,
          D = (bx * Y - by * X) / det,
          A = 1 - B - D
        if (A < 0 || B < 0 || D < 0) continue
        const i = u + v * width,
          dist = z[a] * A + z[b] * B + z[d] * D
        if (dist < depth[i]) continue
        const s = Math.floor((uvs[2 * a] * A + uvs[2 * b] * B + uvs[2 * d] * D) * 2048)
        const t = Math.floor((uvs[2 * a + 1] * A + uvs[2 * b + 1] * B + uvs[2 * d + 1] * D) * 2048) - 1280
        const k = 4 * (t * 2048 + s)
        if (!bark && !pod && leaves[k + 3] < 90) continue
        depth[i] = dist
        pixels[4 * i] = (bark ? 83 : pod ? 255 : leaves[k]) * shade
        pixels[4 * i + 1] = (bark ? 65 : pod ? 145 : leaves[k + 1]) * shade
        pixels[4 * i + 2] = (bark ? 75 : pod ? 53 : leaves[k + 2]) * shade
        pixels[4 * i + 3] = 255
      }
  }
  const sheet = document.createElement('canvas')
  sheet.width = width
  sheet.height = height
  sheet.getContext('2d')!.putImageData(image, 0, 0)
  c.drawImage(sheet, (kind * 2048) / 6, overhead ? 768 : 0, 2048 / 6, height * 2)
}
export function botanicalAtlas(c: Canvas, models: Specimen[]) {
  fronds(c)
  const leaves = c.getImageData(0, 1280, 2048, 256).data
  models.forEach((model, k) => {
    project(c, model, k, false, leaves)
    project(c, model, k, true, leaves)
  })
  meadow(c)
}
