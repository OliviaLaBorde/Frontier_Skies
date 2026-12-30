import { Geometry, paint as c } from '../render/geometry'
import { DynamicTexture } from '@babylonjs/core/Materials/Textures/dynamicTexture'
import type { Scene } from '@babylonjs/core/scene'
import type { Aircraft } from './aircraft'

// Interior coordinates are relative to the pilot's eye, in metres.
export function cabin() {
  const g = new Geometry()
  for (const s of [-1, 1]) {
    g.tube([s * 0.89, -0.43, 0.71], [s * 0.637, 0.44, 0.878], 0.052, c.dark)
    g.tube([s * 0.857, -0.37, 0.694], [s * 0.609, 0.453, 0.86], 0.016, c.silver)
    g.tube([s * 0.637, 0.44, 0.878], [s * 0.396, 0.531, 0.885], 0.052, c.dark)
    g.tube([s * 0.643, 0.4, 0.896], [s * 0.48, 0.483, 0.9], 0.019, c.orange)
    g.tube([s * 0.85, -0.353, -0.435], [s * 0.81, -0.29, 0.98], 0.086, c.lining)
    g.box([s * 0.799, -0.56, 0.297], [0.21, 0.48, 1.624], c.black)
    g.box([s * 0.638, -0.475, 0.707], [0.272, 0.409, 0.479], c.dark)
    g.box([s * 0.63, -0.281, 0.704], [0.267, 0.029, 0.377], c.lining)
    for (let i = 0; i < 7; i++) {
      const z = 0.559 + i * 0.044
      g.box([s * 0.64, -0.252, z], [0.084, 0.035, 0.028], i === 2 ? c.red : c.black)
      g.box([s * 0.703, -0.262, z], [0.025, 0.014, 0.021], i % 3 === 1 ? c.orange : c.light, 0.8)
    }
    g.box([s * 0.488, -0.318, 0.94], [0.15, 0.169, 0.118], c.lining)
    for (let i = 0; i < 3; i++) {
      g.tube([s * 0.489, -0.268 - i * 0.047, 0.883], [s * 0.489, -0.268 - i * 0.047, 0.847], 0.021, c.black)
      g.box([s * 0.489, -0.268 - i * 0.047, 0.846], [0.004, 0.018, 0.004], i === 0 ? c.orange : c.silver, 0.8)
    }
  }
  g.tube([-0.413, 0.527, 0.88], [0.413, 0.527, 0.88], 0.061, c.dark)
  // Footwell and lower console remain in view when looking down at a landing site.
  g.box([0, -0.849, 0.225], [1.68, 0.15, 1.53], c.lining)
  g.box([0, -0.687, 0.935], [1.45, 0.346, 0.12], c.dark)
  for (const side of [-1, 1]) {
    g.box([side * 0.307, -0.621, 0.854], [0.316, 0.171, 0.052], c.black)
    for (let i = 0; i < 5; i++)
      g.box([side * 0.307, -0.566 - i * 0.026, 0.825], [0.292, 0.009, 0.02], c.lining)
    g.box([side * 0.105, -0.602, 0.859], [0.086, 0.035, 0.022], c.red)
    g.box([side * 0.104, -0.562, 0.85], [0.045, 0.007, 0.006], c.light, 0.8)
  }
  g.box([0, -0.535, 1.12], [1.53, 0.537, 0.344], c.black)
  g.box([0, -0.254, 1.051], [1.149, 0.05, 0.344], c.lining)
  g.box([0, -0.241, 1.155], [0.929, 0.055, 0.27], c.black)
  g.box([0, -0.372, 0.955], [0.839, 0.259, 0.096], c.dark)
  for (let j = -1; j <= 1; j++) {
    const x = 0.265 * j
    g.box([x, -0.373, 0.896], [0.263, 0.226, 0.048], c.black)
    g.quad(
      [x - 0.12, -0.276, 0.869],
      [x + 0.12, -0.276, 0.869],
      [x + 0.12, -0.458, 0.869],
      [x - 0.12, -0.458, 0.869],
      0xffffff,
      1,
      [(j + 1) / 3 + 0.001, 0.25, 0.331, 0.746],
    )
    for (let i = 0; i < 7; i++)
      g.box([x - 0.106 + i * 0.0355, -0.473, 0.865], [0.025, 0.013, 0.027], i === 2 ? c.orange : c.metal)
    for (const s of [-1, 1])
      g.tube([x + s * 0.124, -0.268, 0.872], [x + s * 0.124, -0.268, 0.866], 0.004, c.silver)
  }
  g.box([0, -0.221, 0.952], [0.297, 0.033, 0.075], c.dark)
  g.box([0, -0.219, 0.913], [0.152, 0.005, 0.004], c.light, 0.8)
  return g
}

export function instruments(scene: Scene) {
  const texture = new DynamicTexture('Peregrine avionics', { width: 1536, height: 512 }, scene, false)
  const ctx = texture.getContext() as CanvasRenderingContext2D
  const white = '#e3faff',
    cyan = '#68e3ef',
    amber = '#ffbd55',
    dim = '#779aa9'
  function text(value: string, x: number, y: number, size: number, color = white) {
    ctx.fillStyle = color
    ctx.textAlign = 'center'
    ctx.font = 'bold ' + size + 'px Consolas,monospace'
    ctx.fillText(value, x, y)
  }
  function line(x: number, y: number, w: number, h: number, col = dim) {
    ctx.fillStyle = col
    ctx.fillRect(x, y, w, h)
  }
  line(0, 0, 770, 70, '#ee591b')
  text('PEREGRINE', 385, 53, 59, '#161c20')
  line(806, 0, 270, 75, '#e5e5dd')
  text('XV-7', 940, 53, 56, '#273742')
  let next = 0
  function update(a: Aircraft, seconds: number) {
    if (seconds < next) return
    next = seconds + 0.08
    line(0, 128, 1536, 384, '#07141d')
    for (let i = 0; i < 3; i++) {
      const x = 256 + i * 512
      text(['PROPULSION', 'ATTITUDE', 'RADAR ALT'][i], x, 173, 31, cyan)
      line(x - 226, 190, 452, 2)
    }
    for (let j = 0; j < 4; j++) {
      const x = 91 + j * 108
      line(x - 17, 242, 34, 139, '#183642')
      line(x - 17, 381 - 139 * a.thrust, 34, 139 * a.thrust, cyan)
      text('M' + (j + 1), x, 228, 24)
    }
    text(Math.round(a.thrust * 100) + '%  LIFT', 256, 430, 39)
    text(a.relaxed ? 'RELAXED' : a.assist.toUpperCase(), 256, 480, 29, amber)
    ctx.save()
    ctx.beginPath()
    ctx.rect(550, 205, 436, 208)
    ctx.clip()
    ctx.translate(768, 309)
    ctx.rotate(a.roll)
    ctx.translate(0, -a.pitch * 260)
    line(-340, -460, 680, 460, '#235477')
    line(-340, 0, 680, 460, '#735037')
    line(-340, -2, 680, 4, white)
    for (let i = -6; i <= 6; i++) if (i) line(-42, i * 34, 84, 2, white)
    ctx.restore()
    line(665, 309, 83, 7, amber)
    line(787, 309, 83, 7, amber)
    line(763, 305, 10, 10, amber)
    text(String(a.heading).padStart(3, '0') + '°   ' + Math.round(a.speed * 3.6) + ' KM/H', 768, 474, 38)
    text(a.hazard === 'Open sky' ? '—' : Math.round(a.agl) + ' M', 1280, 287, 80)
    text(
      (a.vy > 0 ? '+' : '') + (Math.abs(a.vy) < 0.05 ? '0.0' : a.vy.toFixed(1)) + ' M/S',
      1280,
      348,
      38,
      cyan,
    )
    text(a.status.toUpperCase(), 1280, 409, 36)
    text(
      a.site.toUpperCase(),
      1280,
      472,
      a.agl > 110 ? 26 : 30,
      a.hazard ? amber : a.agl > 110 ? dim : '#75efb6',
    )
    texture.update(false)
  }
  return { texture, update }
}
