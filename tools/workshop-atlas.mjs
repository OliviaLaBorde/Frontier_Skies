// Bake from scratch with the existing test browser. No runtime Canvas work.
// Run node tools/workshop-atlas.mjs from the project root.
import { chromium } from 'playwright'
import { writeFileSync } from 'node:fs'
const browser = await chromium.launch({ channel: 'chrome' })
try {
  const page = await browser.newPage()
  const webp = await page.evaluate(() => {
    const size = 1024
    const canvas = document.createElement('canvas')
    canvas.width = canvas.height = size
    const c = canvas.getContext('2d', { willReadFrequently: true })
    let seed = 91271
    const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647
    const table = Float32Array.from({ length: 65536 }, () => random() * 2 - 1)
    const sample = (x, y) => table[(x & 255) + ((y & 255) << 8)]
    const lerp = (a, b, f) => a + (b - a) * f
    function noise(x, y) {
      const i = Math.floor(x),
        j = Math.floor(y)
      return lerp(
        lerp(sample(i, j), sample(i + 1, j), x - i),
        lerp(sample(i, j + 1), sample(i + 1, j + 1), x - i),
        y - j,
      )
    }
    const sat = (x) => Math.min(1, Math.max(0, x))
    const square = (x) => x * x
    // A grayscale mask for etched marks, cuts and short-range occlusion.
    c.fillStyle = '#fff'
    c.fillRect(0, 0, size, size)
    const rect = (x, y, w, h, r, color) => {
      c.fillStyle = color
      c.beginPath()
      c.roundRect(x, y, w, h, r)
      c.fill()
    }
    function scratches(x, y, w, h, count) {
      for (let i = 0; i < count; i++) {
        const a = x + w * random(),
          b = y + h * random(),
          angle = random() * Math.PI
        const length = 3 + random() ** 4 * 34
        c.lineWidth = 0.4 + random() * 0.8
        c.strokeStyle = 'rgba(0,0,0,' + (0.1 + random() * 0.46) + ')'
        c.beginPath()
        c.moveTo(a, b)
        c.lineTo(a + length * Math.cos(angle), b + length * Math.sin(angle))
        c.stroke()
      }
    }
    scratches(35, 34, 950, 342, 440)
    scratches(24, 459, 974, 30, 75)
    scratches(680, 550, 302, 296, 170)
    scratches(668, 914, 321, 74, 130)
    scratches(29, 898, 284, 62, 14)
    // Fine etched rule on the leading edge, 10 mm per division.
    c.font = 'bold 11px monospace'
    c.textAlign = 'center'
    c.fillStyle = '#302920'
    for (let i = 0; i <= 180; i++) {
      const x = Math.round(512 + ((i - 90) * 1008) / 188)
      c.fillRect(x, 429, i % 10 === 0 ? 2 : 1, i % 10 === 0 ? -11 : i % 5 === 0 ? -7 : -4)
      if (i % 10 === 0) c.fillText(String(i), x, 415)
    }
    // Receiver shadows in board coordinates. Feathering avoids outline strokes.
    c.save()
    c.beginPath()
    c.rect(0, 512, 640, 352)
    c.clip()
    c.translate(320, 520 + (332 * 1.012) / 0.954)
    c.scale(624 / 1.79, -332 / 0.954)
    c.filter = 'blur(4px)'
    const shadow = (x, y, w, h, r = 0.006) => rect(x - w / 2 + 0.007, y - h / 2 - 0.014, w, h, r, '#000000a8')
    for (const y of [0.033, 0.52, 1.036]) shadow(0, y, 1.79, 0.064)
    for (const x of [-0.907, 0.907]) shadow(x, 0.535, 0.075, 1.06)
    shadow(-0.32, 0.825, 1.073, 0.05)
    shadow(0.562, 0.798, 0.563, 0.297, 0.02)
    for (let i = 0; i < 8; i++) {
      const x = -0.767 + 0.128 * i,
        r = 0.048 - i * 0.0026,
        end = 0.596 + i * 0.02
      shadow(x, 0.896, 1.91 * r, 1.94 * r, r)
      shadow(x, (end + 0.896) * 0.5, 0.84 * r, 0.896 - end)
      shadow(x, end, r * 1.6, r * 1.6, r)
    }
    for (let i = 0; i < 6; i++) {
      shadow(-0.81 + 0.12 * i, 0.16, 0.052, 0.157, 0.016)
      shadow(-0.81 + 0.12 * i, 0.35, 0.018, 0.201)
    }
    shadow(-0.506, 0.247, 0.72, 0.07)
    shadow(0.046, 0.383, 0.287, 0.085)
    shadow(0.046, 0.235, 0.05, 0.29)
    shadow(0.34, 0.36, 0.181, 0.052)
    for (const i of [-1, 1]) shadow(0.34 + 0.054 * i, 0.187, 0.047, 0.192, 0.019)
    shadow(0.34, 0.335, 0.087, 0.21, 0.039)
    shadow(0.669, 0.149, 0.39, 0.124)
    for (let i = 0; i < 5; i++) shadow(0.531 + 0.071 * i, 0.269 + 0.009 * i, 0.06, 0.188 + 0.018 * i)
    c.restore()
    c.filter = 'blur(4px)'
    rect(37, 879, 270, 42, 7, '#282828')
    c.filter = 'none'
    const pixels = c.getImageData(0, 0, size, size)
    const rgba = pixels.data
    const heights = new Float32Array(size * size)
    const quantize = (v) => Math.round(sat(v) * 63) * 4
    for (let y = 0; y < size; y++)
      for (let x = 0; x < size; x++) {
        const i = y * size + x,
          cut = 1 - rgba[i * 4] / 255
        const fine = random() - 0.5,
          pores = noise(x * 0.54, y * 0.54),
          cloud = noise(x / 38, y / 38),
          smudge = noise(x / 9, y / 9)
        let tone = 0.72,
          rough = 0.6,
          height = 0
        if (y < 512) {
          // Saw through a warped bundle of growth rings. Alternate heartwood
          // and sapwood, with staggered joints between the glued-up lamellas.
          const row = Math.floor((y - 5) / 27)
          const offset = sample(row, 13)
          const u = x + offset * 246
          const v = y - 5 - row * 27
          const end = Math.floor(u / 591)
          const plank = sample(row + 17, end + 29)
          const bend = 3.2 * noise(x / 141, row) + 1.6 * Math.sin(x * 0.014 + row)
          const knot = Math.exp(-square((x - 510 - offset * 428) / 39) - square((v - 11 - plank * 14) / 8))
          const t = v + bend + plank * 46 + 4 * knot + noise(x / 29, y / 11) * 0.44
          const rings = Math.sin(t * 0.91 + noise(x / 114, t * 0.18) * 2.4 + plank * 7)
          const late = square(sat(0.48 + 0.52 * rings))
          const fibre = noise(x / 23, t * 1.4)
          const seam = sat(1 - Math.min(v, Math.abs(u - Math.round(u / 591) * 591)) * 0.8)
          const edge = Math.min(x - 8, 1016 - x, y < 447 ? 436 - y : 500 - y)
          const wear = sat(1 - edge / 8)
          tone =
            0.71 +
            0.094 * plank +
            0.058 * offset +
            0.071 * fibre +
            0.033 * cloud +
            0.046 * fine -
            0.117 * late -
            0.22 * knot -
            0.185 * seam -
            0.58 * cut +
            0.072 * wear
          height = 0.064 * fibre - 0.053 * late + 0.035 * fine - 0.16 * seam - 0.54 * cut + 0.27 * wear
          rough = 0.58 + 0.095 * fibre + 0.073 * smudge + 0.047 * cloud + 0.3 * cut - 0.16 * wear
        } else if (x < 640 && y < 864) {
          // Rounded punched slots with a pressed bevel around each opening.
          const dx = Math.abs(((x - 8 + 19.5) % 19.5) - 9.75) - 1.45
          const dy = Math.abs(((y - 520 + 20.75) % 20.75) - 10.375) - 3.6
          const d = Math.hypot(Math.max(0, dx), Math.max(0, dy)) + Math.min(0, Math.max(dx, dy)) - 1.45
          const hole = sat(0.65 - d),
            lip = sat(1 - Math.abs(d - 1.1) / 1.35)
          tone =
            (0.69 + 0.055 * pores + 0.06 * fine + 0.041 * cloud - 0.59 * hole + 0.085 * lip) *
            (1 - 0.79 * cut)
          height = 0.063 * pores + 0.058 * fine - 0.92 * hole + 0.18 * lip
          rough = 0.58 + 0.085 * pores + 0.04 * smudge - 0.22 * lip + 0.38 * hole
        } else if (x >= 640 && y < 896) {
          // Hammer finish enamel over a sand casting.
          const pits = sat((-pores - 0.49) * 3)
          tone =
            0.71 + 0.095 * pores + 0.082 * fine + 0.04 * smudge + 0.044 * cloud - 0.099 * pits - 0.3 * cut
          height = 0.21 * pores + 0.216 * fine + 0.135 * smudge - 0.16 * pits - 0.54 * cut
          rough = 0.56 + 0.121 * pores + 0.085 * cloud + 0.11 * smudge + 0.11 * pits - 0.27 * cut
        } else if (x >= 640) {
          const brush = noise(x / 67, y) + 0.6 * noise(x / 15, y)
          tone =
            0.68 + 0.078 * brush + 0.055 * cloud + 0.068 * fine + 0.054 * noise(x / 32, y / 3) - 0.32 * cut
          height = 0.09 * brush + 0.055 * fine - 0.5 * cut
          rough = 0.325 + 0.12 * brush + 0.06 * smudge + 0.072 * cloud + 0.32 * cut
        } else if (x < 344 && y >= 982) {
          const ridge = Math.min(Math.cos((x + y * 1.56) * 0.92), Math.cos((x - y * 1.56) * 0.92))
          tone = 0.7 + 0.29 * ridge + 0.045 * fine
          height = 0.35 * ridge
          rough = 0.5 - 0.19 * ridge
        } else {
          const drawer = x < 344
          const border = Math.min(x - 8, 336 - x, y - 872, 976 - y)
          const wear = drawer ? sat(1 - border / 4) * sat(0.72 + pores + cloud) : 0
          tone =
            (0.705 + 0.052 * pores + 0.049 * fine + 0.046 * cloud + 0.033 * smudge + 0.25 * wear) *
            (1 - 0.68 * cut)
          if (drawer) tone *= 0.78 + 0.22 * sat((y - 872) / 23)
          height = 0.079 * pores + 0.087 * fine - 0.25 * wear
          rough = 0.65 + 0.071 * pores + 0.077 * cloud + 0.062 * smudge - 0.32 * wear
        }
        heights[i] = height
        // Preserve fine grain in green (highest luma weight). Keep roughness
        // in alpha, which WebP encodes losslessly even at reduced quality.
        rgba[i * 4 + 1] = quantize(tone)
        rgba[i * 4 + 3] = Math.round(Math.max(0.16, rough) * 16) * 16
      }
    for (let i = 0; i < heights.length; i++) {
      const slope = (step) => quantize(0.5 + 0.66 * ((heights[i - step] ?? 0) - (heights[i + step] ?? 0)))
      rgba[i * 4] = slope(1)
      rgba[i * 4 + 2] = slope(size)
    }
    c.putImageData(pixels, 0, 0)
    return canvas.toDataURL('image/webp', 0.94).split(',')[1]
  })
  writeFileSync('public/textures/workshop.webp', Buffer.from(webp, 'base64'))
} finally {
  await browser.close()
}
