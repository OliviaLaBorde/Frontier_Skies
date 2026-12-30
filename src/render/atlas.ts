import { botanicalAtlas } from './botanicalAtlas'
import type { Specimen } from './specimens'
import { crowns, branchReach } from './crowns'
import { DynamicTexture } from '@babylonjs/core/Materials/Textures/dynamicTexture'
import type { Scene } from '@babylonjs/core/scene'
import { random } from '../world/noise'

// Draw the silhouettes once. The atlas shares seeds and proportions with the
// nearby 3D canopy. Canvas y increases downwards, so upload without flipping.
export function foliageAtlas(scene: Scene, specimens?: Specimen[]) {
  const tex = new DynamicTexture('botanical atlas', 2048, scene, true)
  const c = tex.getContext() as CanvasRenderingContext2D
  if (specimens) {
    botanicalAtlas(c, specimens)
    tex.update(false)
    return tex
  }
  const rng = random(856334)
  function stroke(x: number, y: number, u: number, v: number, w: number, color: string) {
    c.lineWidth = w
    c.strokeStyle = color
    c.beginPath()
    c.moveTo(x, y)
    c.lineTo(u, v)
    c.stroke()
  }
  function leaf(x: number, y: number, r: number, angle: number, color: string) {
    c.beginPath()
    c.ellipse(x, y, r * 0.37, r, angle, 0, Math.PI * 2)
    c.fillStyle = color
    c.fill()
  }
  const fir = (k: number) =>
    'rgb(' + Math.floor(k * 0.75) + ',' + Math.floor(k * 1.06) + ',' + Math.floor(k * 0.73) + ')'
  for (let tree = 0; tree < 4; tree++) {
    const cx = 256 + 512 * tree
    stroke(cx, 1023, cx, 466, 15, '#594131')
    stroke(cx - 4, 1023, cx, 185, 6, '#8a7054')
    stroke(cx, 620, cx, 15, 5, '#544b35')
    const count = tree === 1 ? 270 : 365
    for (let j = count; j >= 0; j--) {
      const y = j / count,
        a = j * 2.399
      const height = 17 + y * (951 * crowns[tree].depth)
      const len = 1024 * branchReach(tree, y) * (0.52 + rng() * 0.46)
      const dx = Math.sin(a) * len
      const dy = len * (crowns[tree].droop + 0.35 * (rng() - 0.5) + 0.15 * Math.cos(a) - 0.53 * (1 - y))
      const light = (63 + rng() * 31 - 17 * y) * (1 + Math.sin(a) * 0.18)
      stroke(cx, height, cx + dx, height + dy, 2 + y * 3, '#554d36')
      for (let l = 0; l < 31; l++) {
        const t = l / 31
        const x = cx + dx * t + (rng() - 0.5) * len * 0.19
        const v = height + dy * t + Math.sin(t * Math.PI) * len * 0.12
        const r = (5 + rng() * 16) * (1.5 - t * 0.76) * (0.52 + 0.56 * y)
        const col = fir(light * (0.56 + rng() * 0.77 + 0.29 * t))
        const ang = -Math.sign(dx) * (0.6 + rng() * 1.27)
        leaf(x, v, r, ang, col)
        for (let k = 0; k < 4; k++)
          stroke(x, v, x + Math.sin(ang) * r * rng(), v - r * (rng() - 0.24), 1.9, col)
      }
    }
  }
  // A spray of smaller branchlets, with a dark central stem and sunlit tips.
  stroke(1, 1280, 995, 1280, 12, '#5a4633')
  for (let i = 0; i < 96; i++) {
    const s = i % 2 ? 1 : -1,
      x = 14 + 9.7 * i
    const dy = (0.46 + rng() * 0.51) * 226 * Math.pow(1 - i / 100, 0.6) * s
    const dx = 58 + rng() * (1 - i / 100) * 184
    stroke(x, 1280, x + dx, 1280 + dy, 4, '#544931')
    const l = 50 + rng() * 56
    for (let j = 0; j < 32; j++) {
      const t = j / 32
      const u = x + dx * t,
        v = 1280 + dy * t
      const a = Math.atan2(dy, dx) + (rng() - 0.5) * 2.39
      const len = 12 + rng() * 43
      const color = fir(l * (0.8 + t * 0.42 + rng() * 0.27))
      leaf(u, v, len * 0.28, a + Math.PI * 0.5, color)
      for (let k = 0; k < 14; k++) {
        const q = k / 14
        stroke(
          u + len * q * Math.cos(a),
          v + len * q * Math.sin(a),
          u + len * q * Math.cos(a) + 17 * rng(),
          v + len * q * Math.sin(a) + 30 * (rng() - 0.5),
          1.9,
          color,
        )
      }
    }
  }
  // Willow scrub
  for (let i = 0; i < 103; i++) {
    const angle = (rng() - 0.5) * 2.64,
      r = 135 + rng() * 303
    const x = 1536 + Math.sin(angle) * r,
      y = 1522 - Math.cos(angle) * r
    stroke(1536, 1534, x, y, 4 + rng() * 5, '#624633')
    for (let j = 0; j < 100; j++) {
      const t = 0.25 + 0.75 * rng()
      const k = (0.56 + rng() * 0.67) * (0.6 + 0.65 * t)
      leaf(
        1536 + (x - 1536) * t + (rng() - 0.5) * 75,
        1526 + (y - 1526) * t + (rng() - 0.5) * 64,
        6 + rng() * 17,
        (rng() - 0.5) * 2.88,
        'rgb(' + Math.floor(95 * k) + ',' + Math.floor(114 * k) + ',' + Math.floor(52 * k) + ')',
      )
    }
  }
  for (let kind = 0; kind < 4; kind++) {
    const center = 256 + kind * 512
    for (let i = 0; i < (kind < 2 ? 132 : 49); i++) {
      const x = center + (rng() - 0.5) * 342
      const u = x + 0.26 * (x - center) + (rng() - 0.5) * 64
      const y = 2046 - (1 - Math.abs(u - center) / 485) * (0.18 + 0.81 * rng()) * (kind < 2 ? 490 : 307)
      const k = 0.64 + rng() * 0.58
      const color = kind === 1 ? [165, 147, 75] : [117, 133, 63]
      const grad = c.createLinearGradient(x, 2048, u, y)
      grad.addColorStop(0, '#403f19')
      grad.addColorStop(1, 'rgb(' + color.map((v) => v * k).join(',') + ')')
      c.fillStyle = grad
      c.beginPath()
      c.moveTo(x - 2, 2048)
      c.quadraticCurveTo(x - 1.5, y + 80, u, y)
      c.quadraticCurveTo(x + 3, y + 140, x + 2, 2048)
      c.fill()
      if (kind === 1 && i % 15 === 0) {
        stroke(u, y, u, y - 18, 1.3, '#b59961')
        for (let j = 0; j < 8; j++)
          leaf(u + (j % 2 ? 2 : -2), y - j * 2.5, 5, j % 2 ? 0.34 : -0.34, '#c4ac71')
      }
    }
    if (kind >= 2)
      for (let j = 0; j < 7; j++) {
        const x = center + (rng() - 0.5) * 386,
          y = 1587 + 175 * rng()
        stroke(center + (x - center) * 0.59, 2046, x, y, 4, '#67752b')
        if (kind === 2) {
          for (let k = 0; k < 8; k++)
            leaf(x + 12 * Math.sin(k * 0.785), y + 9 * Math.cos(k * 0.785), 11, -k * 0.785, '#fffae4')
          leaf(x, y, 7, 1.57, '#e9b234')
        } else {
          for (let k = 0; k < 30; k++)
            leaf(
              x + Math.sin(k * 3.4) * k * 0.49,
              y + k * 3,
              5 + 0.22 * k,
              -1.06,
              ['#7768ac', '#bfa1f7', '#967ad0'][k % 3],
            )
        }
      }
  }
  tex.update(false)
  return tex
}
