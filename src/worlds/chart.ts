import { type Region, SIZE, HALF, APRON } from '../world/field.ts'
import { rimApron } from '../world/island.ts'
import { smooth } from '../world/noise.ts'

// Render a north-up shaded relief chart from the exact generator grids.
// No second scene, GPU render target or player changes are needed.
export async function chart(r: Region) {
  const side = SIZE - 1
  const canvas = new OffscreenCanvas(side, side),
    ctx = canvas.getContext('2d')!
  const image = ctx.createImageData(side, side),
    pixels = image.data
  const { heights: h, keel: b, cover, habitats } = r
  const colors = [
    [67, 147, 128],
    [208, 117, 68],
    [131, 191, 191],
    [158, 111, 185],
    [69, 199, 171],
  ]
  for (let z = 0; z < side; z++)
    for (let x = 0; x < side; x++) {
      const i = z * SIZE + x,
        k = 4 * ((side - z - 1) * side + x),
        y = h[i]
      const empty = b && y <= b[i]
      if (empty) continue
      const dx = h[i + 1] - h[i - 1] || 0,
        dz = h[i + SIZE] - h[i - SIZE] || 0
      let red = 90,
        green = 155,
        blue = 126
      if (y <= 0) {
        const v = smooth(-45, 0, y)
        red = 9 + 19 * v
        green = 57 + 90 * v
        blue = 95 + 93 * v
      } else if (habitats) {
        const cell = ((z >> 2) * 257 + (x >> 2)) * 4
        red = colors[0][0]
        green = colors[0][1]
        blue = colors[0][2]
        for (let j = 1; j < 5; j++) {
          const weight = habitats.data[cell + j - 1] / 255
          red += (colors[j][0] - colors[0][0]) * weight
          green += (colors[j][1] - colors[0][1]) * weight
          blue += (colors[j][2] - colors[0][2]) * weight
        }
      }
      const snow = smooth(240, 448, y)
      const sun = (6 + dx * 0.56 - dz * 0.44) / Math.sqrt(64 + dx * dx + dz * dz)
      const shade =
        y <= 0
          ? 1
          : (0.59 + 0.59 * sun) * (1 - (0.3 * cover[i * 4 + 1]) / 255) * (y > 18 && y % 40 < 1.55 ? 0.77 : 1)
      const coast = y > 0 && y < 3.2 ? 45 : 0
      pixels[k] = (red + (229 - red) * snow) * shade + coast
      pixels[k + 1] = (green + (235 - green) * snow) * shade + coast
      pixels[k + 2] = (blue + (246 - blue) * snow) * shade + coast
      pixels[k + 3] = 255
    }
  ctx.putImageData(image, 0, 0)
  const start = b ? rimApron : APRON
  const a = (start.x + HALF) / 4,
    d = (HALF - start.z) / 4
  ctx.fillStyle = '#ffcd79'
  ctx.strokeStyle = '#102534'
  ctx.lineWidth = 5
  ctx.beginPath()
  ctx.moveTo(a, d - 17)
  ctx.lineTo(a + 13, d + 12)
  ctx.lineTo(a, d + 6)
  ctx.lineTo(a - 13, d + 12)
  ctx.closePath()
  ctx.stroke()
  ctx.fill()
  const scaled = new OffscreenCanvas(640, 640)
  const brush = scaled.getContext('2d')!
  brush.imageSmoothingQuality = 'high'
  brush.drawImage(canvas, 0, 0, 640, 640)
  return scaled.convertToBlob({ type: 'image/webp', quality: 0.89 })
}
