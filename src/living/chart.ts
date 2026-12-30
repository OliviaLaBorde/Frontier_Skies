import { cellAt } from '../world/habitats'
import { HALF, SIZE, STEP, ground, type Region } from '../world/field'
import { clamp, mix, hash } from '../world/noise'
import { bearing, degreesText, distanceText, type Journal, type Pin } from './journal'
import type { Aircraft } from '../flight/aircraft'
import type { Explorer } from '../sim/explorer'

// An orthographic shaded relief chart from the actual simulation heights.
// The Y axis of the canvas runs south. Only the annotation layer is redrawn.
function baseMap(region: Region) {
  const map = document.createElement('canvas')
  map.width = map.height = SIZE
  const ctx = map.getContext('2d')!
  const pixels = ctx.createImageData(SIZE, SIZE)
  const { heights, cover, relief } = region
  const palette = [
    [-60, 13, 53, 71],
    [-16, 25, 81, 97],
    [0, 61, 138, 150],
    [1, 219, 199, 148],
    [12, 165, 177, 125],
    [85, 120, 158, 113],
    [170, 107, 146, 115],
    [245, 144, 156, 123],
    [327, 165, 150, 120],
    [405, 187, 177, 158],
    [525, 198, 198, 186],
    [636, 222, 226, 223],
    [860, 250, 248, 242],
    [2000, 250, 248, 242],
  ]
  for (let j = 0; j < SIZE; j++)
    for (let i = 0; i < SIZE; i++) {
      const k = (SIZE - 1 - j) * SIZE + i,
        h = heights[k],
        dst = (j * SIZE + i) * 4
      if (region.keel && region.keel[k] >= h) {
        const cloud = 6 * Math.sin(i * 0.026 + j * 0.019) + 4 * Math.sin(i * 0.017 - j * 0.054)
        pixels.data.set([32 + cloud, 44 + cloud, 69 + cloud, 255], dst)
        continue
      }
      const u = relief[k * 4] / 127.5 - 1,
        v = relief[k * 4 + 1] / 127.5 - 1
      const mineral = !!region.keel && cover[k * 4 + 1] === 255
      const forest = (cover[k * 4 + 1] / 255) * 0.52 + (cover[k * 4 + 2] / 255) * 0.2
      const t = Math.max(
        1,
        palette.findIndex((p) => p[0] >= h),
      )
      const a = palette[t - 1],
        b = palette[t]
      const ratio = clamp((h - a[0]) / (b[0] - a[0]))
      const reliefLight = 1 + clamp((v - u) * 0.66, -0.57, 0.48)
      const contour = Math.floor(h / 25)
      const line =
        h > 1 &&
        ((i > 0 && Math.floor(heights[k - 1] / 25) !== contour) ||
          (j > 0 && Math.floor(heights[k + SIZE] / 25) !== contour))
      const edge = h >= 0 && h < 0.82
      const brightness = h < 0 ? 1 : edge ? 1.16 : reliefLight * (line ? (contour % 4 === 0 ? 0.61 : 0.8) : 1)
      const grain = (hash(i, j, region.seed) % 10) - 5
      const life = region.habitats?.data
      const idx = life ? cellAt(i * STEP - HALF, HALF - j * STEP) : 0
      for (let ch = 0; ch < 3; ch++) {
        let rgb = mix(a[ch + 1], b[ch + 1], ratio)
        if (life && h > 1) {
          const blend = clamp((327 - h) / 44)
          const habitat =
            ([202, 121, 65][ch] * life[idx] +
              [181, 215, 224][ch] * life[idx + 1] +
              [151, 112, 179][ch] * life[idx + 2] +
              [88, 177, 120][ch] * life[idx + 3] +
              [76, 148, 144][ch] * (255 - life[idx] - life[idx + 1] - life[idx + 2] - life[idx + 3])) /
            255
          rgb = mix(rgb, habitat, 0.83 * blend)
        }
        pixels.data[dst + ch] =
          (h > 1 ? (mineral ? [133, 185, 194][ch] : mix(rgb, [26, 70, 58][ch], forest)) : rgb) * brightness +
          grain
      }
      pixels.data[dst + 3] = 255
    }
  ctx.putImageData(pixels, 0, 0)
  return map
}

export function chart(
  canvas: HTMLCanvasElement,
  region: Region,
  book: Journal,
  p: Explorer,
  ship: Aircraft,
  changed: () => void,
) {
  const ink = canvas.getContext('2d')!
  let background: HTMLCanvasElement | undefined
  let scale = 1,
    cx = 0,
    cz = 0
  let signals = true
  const position = () => (ship.occupied ? ship : p)
  const span = () => (HALF * 2) / scale
  const mapToWorld = (u: number, v: number) => ({
    x: Math.round(cx + (u - 0.5) * span()),
    z: Math.round(cz - (v - 0.5) * span()),
  })
  const toPixel = (x: number, z: number) =>
    [600 + ((x - cx) * 1200) / span(), 600 - ((z - cz) * 1200) / span()] as const
  const coord = (e: MouseEvent) => {
    const r = canvas.getBoundingClientRect()
    return mapToWorld(clamp((e.clientX - r.left) / r.width), clamp((e.clientY - r.top) / r.height))
  }
  const focus = (x: number, z: number) => {
    const edge = HALF - span() / 2
    cx = clamp(x, -edge, edge)
    cz = clamp(z, -edge, edge)
  }
  function zoom(factor: number, anchor: { x: number; z: number } = position()) {
    const old = scale
    scale = clamp(scale * factor, 1, 8)
    focus(anchor.x + ((cx - anchor.x) * old) / scale, anchor.z + ((cz - anchor.z) * old) / scale)
    draw()
  }
  const ruler = document.querySelector<HTMLElement>('#ruler')!
  const cursor = document.querySelector<HTMLElement>('#cursor')!
  function elevation(x: number, z: number) {
    const h = ground(region.heights, x, z)
    if (region.keel) {
      const base = ground(region.keel, x, z)
      return base >= h ? 'Open sky' : '↑ ' + Math.round(h) + ' m   ↓ ' + Math.round(base) + ' m'
    }
    return '↑ ' + Math.max(0, Math.round(h)) + ' m'
  }
  const padList = () =>
    [...p.structures.entries.values()]
      .filter((e) => e.part.kind === 'pad' || e.part.kind === 'bayDeck')
      .map((e) => e.part)
  function draw() {
    background ??= baseMap(region)
    const ctx = ink
    ctx.save()
    ctx.drawImage(
      background,
      (cx + HALF - span() / 2) / 4,
      (HALF - cz - span() / 2) / 4,
      1024 / scale,
      1024 / scale,
      0,
      0,
      1200,
      1200,
    )
    const me = position()
    ctx.font = '600 18px Consolas,monospace'
    ctx.fillStyle = '#eff7d6ba'
    const stride = 512 / Math.pow(2, Math.floor(Math.log2(scale)))
    for (let i = -HALF; i <= HALF; i += stride) {
      const [x, y] = toPixel(i, i)
      ctx.strokeStyle = '#f3fff339'
      ctx.lineWidth = 1.3
      ctx.beginPath()
      ctx.moveTo(x, 0)
      ctx.lineTo(x, 1200)
      ctx.moveTo(0, y)
      ctx.lineTo(1200, y)
      ctx.stroke()
      if (x > 26 && x < 1130) ctx.fillText(String(i), x + 6, 28)
      if (y > 54 && y < 1154) ctx.fillText(String(i), 9, y - 6)
    }
    function line(x: number, y: number, u: number, v: number, color: string, w: number) {
      ctx.strokeStyle = color
      ctx.lineWidth = w
      ctx.beginPath()
      ctx.moveTo(x, y)
      ctx.lineTo(u, v)
      ctx.stroke()
    }
    function dot(x: number, y: number, r: number, fill: string, stroke = '#f1f3db', width = 3) {
      ctx.fillStyle = fill
      ctx.strokeStyle = stroke
      ctx.lineWidth = width
      ctx.beginPath()
      ctx.arc(x, y, r, 0, Math.PI * 2)
      ctx.fill()
      ctx.stroke()
    }
    function label(x: number, y: number, name: string, dy = -53) {
      ctx.font = '600 22px "Segoe UI",sans-serif'
      const width = ctx.measureText(name).width + 25
      const left = clamp(x - width * 0.5, 7, 1193 - width)
      ctx.fillStyle = '#0b242ceb'
      ctx.beginPath()
      ctx.roundRect(left, y + dy, width, 36, 6)
      ctx.fill()
      ctx.fillStyle = '#f3f4e7'
      ctx.fillText(name, left + 12, y + dy + 25)
    }
    const [px, py] = toPixel(me.x, me.z)
    if (book.pin) {
      const [x, y] = toPixel(book.pin.x, book.pin.z)
      ctx.setLineDash([14, 10])
      line(px, py, x, y, '#20241ed1', 7)
      line(px, py, x, y, '#ffcd70', 3.6)
      ctx.setLineDash([])
    }
    for (const { part } of p.structures.entries.values()) {
      const [x, y] = toPixel(part.x, part.z)
      const pad = part.kind === 'pad' || part.kind === 'bayDeck'
      if (pad || part.kind === 'foundation' || part.kind === 'floor' || part.kind === 'platform') {
        const r = Math.max(pad ? 8 : 3, ((pad ? 6 : 2) * 1200) / span())
        ctx.fillStyle = '#351f15'
        ctx.fillRect(x - r - 2, y - r - 2, r * 2 + 4, r * 2 + 4)
        ctx.fillStyle = '#ffbc65'
        ctx.fillRect(x - r, y - r, r * 2, r * 2)
      }
    }
    for (const s of book.sites) {
      const [x, y] = toPixel(s.x, s.z)
      if (book.visited.has(s.id)) {
        dot(x, y, 13, '#102d39', '#c8ffe7', 3)
        dot(x, y, 4, '#b8ffdb', '#b8ffdb')
        if (x >= 0 && x < 1200 && y >= 0 && y < 1200) label(x, y, s.name, -62)
        if (scale >= 2 && !book.samples.has(s.id)) {
          const [u, v] = toPixel(s.sample.x, s.sample.z)
          dot(u, v, 7, '#' + s.color.toString(16).padStart(6, '0'), '#101e25')
        }
      } else if (signals) {
        const radius = clamp((78 * 1200) / span(), 24, 90)
        ctx.setLineDash([7, 6])
        dot(x, y, radius, '#ffce6233', '#fff0bf', 2.5)
        ctx.setLineDash([])
        dot(x, y, 13, '#26302c', '#ffdb86', 2)
        ctx.font = 'bold 19px Consolas,monospace'
        ctx.fillStyle = '#ffe0a4'
        ctx.fillText('?', x - 5, y + 6)
      }
    }
    if (!ship.occupied && bearing(me, ship).distance > span() * 0.028) {
      const [x, y] = toPixel(ship.x, ship.z)
      dot(x, y, 16, '#1d3039', '#ffcb81')
      ctx.save()
      ctx.translate(x, y)
      ctx.rotate(ship.yaw)
      ctx.fillStyle = '#ffd388'
      ctx.fillRect(-3, -11, 6, 22)
      ctx.fillRect(-11, -6, 22, 5)
      ctx.fillRect(-8, 6, 16, 4)
      ctx.restore()
    }
    if (book.pin) {
      const [x, y] = toPixel(book.pin.x, book.pin.z)
      dot(x, y, 20, '#d7802366', '#192a2b', 6)
      dot(x, y, 19, '#f0a32f6b', '#ffcf65', 4)
      line(x - 9, y, x + 9, y, '#fff4cd', 4)
      line(x, y - 9, x, y + 9, '#fff4cd', 4)
    }
    ctx.save()
    ctx.translate(px, py)
    ctx.rotate(me.yaw)
    dot(0, 0, 24, '#10303bdc', '#bbfcff', 2)
    ctx.fillStyle = '#a2f6ff'
    ctx.beginPath()
    ctx.moveTo(0, -18)
    ctx.lineTo(13, 13)
    ctx.lineTo(0, 7)
    ctx.lineTo(-13, 13)
    ctx.closePath()
    ctx.fill()
    ctx.restore()
    const metres = scale > 4 ? 100 : scale > 2 ? 250 : 500
    const length = (metres * 1200) / span()
    ctx.fillStyle = '#0a202bcf'
    ctx.fillRect(16, 1131, length + 32, 54)
    line(32, 1171, 32 + length, 1171, '#fff6df', 4)
    ctx.font = 'bold 19px Consolas'
    ctx.fillStyle = '#fff6df'
    ctx.fillText(metres + ' m', 32, 1160)
    dot(1147, 62, 35, '#0b232ecc', '#ecf5df70', 2)
    ctx.font = 'bold 20px Segoe UI'
    ctx.fillStyle = '#ffcb78'
    ctx.fillText('N', 1139, 55)
    ctx.beginPath()
    ctx.moveTo(1147, 58)
    ctx.lineTo(1158, 83)
    ctx.lineTo(1147, 77)
    ctx.lineTo(1136, 83)
    ctx.fill()
    ctx.restore()
    ruler.textContent = scale.toFixed(1) + '×'
  }
  let drag: { x: number; y: number; cx: number; cz: number; moved: boolean } | undefined
  canvas.onpointerdown = (e) => {
    if (e.button !== 0) return
    canvas.setPointerCapture(e.pointerId)
    drag = { x: e.clientX, y: e.clientY, cx, cz, moved: false }
  }
  canvas.onpointermove = (e) => {
    if (drag) {
      const dx = e.clientX - drag.x,
        dy = e.clientY - drag.y
      if (Math.hypot(dx, dy) > 4) drag.moved = true
      if (drag.moved) {
        focus(drag.cx - (dx * span()) / canvas.clientWidth, drag.cz + (dy * span()) / canvas.clientHeight)
        draw()
      }
    }
    const { x, z } = coord(e)
    cursor.textContent = 'E ' + x + '   N ' + z + '   ' + elevation(x, z)
  }
  canvas.onpointercancel = () => (drag = undefined)
  canvas.onpointerup = (e) => {
    if (!drag) return
    const click = !drag.moved
    drag = undefined
    if (!click) return
    const { x, z } = coord(e)
    let mark: Pin = { x, z, label: 'Waypoint' }
    const range = span() * 0.019
    const nearest = [
      ...book.sites.map((s) => ({
        x: s.x,
        z: s.z,
        label: book.visited.has(s.id) ? s.name : 'Unknown signal',
      })),
      ...book.sites
        .filter((s) => scale >= 2 && book.visited.has(s.id) && !book.samples.has(s.id))
        .map((s) => ({ x: s.sample.x, z: s.sample.z, label: s.stone })),
      ...padList().map((s) => ({
        x: s.x,
        z: s.z,
        label: s.kind === 'bayDeck' ? 'Hangar' : 'Landing pad',
        altitude: s.y,
      })),
      ...(!ship.occupied && bearing(position(), ship).distance > span() * 0.028
        ? [{ x: ship.x, z: ship.z, label: 'Peregrine' }]
        : []),
    ]
      .filter((v) => signals || v.label !== 'Unknown signal')
      .sort((a, b) => bearing(mark, a).distance - bearing(mark, b).distance)[0]
    if (nearest && bearing(mark, nearest).distance < range) mark = nearest
    book.mark(mark)
    changed()
  }
  canvas.onwheel = (e) => {
    e.preventDefault()
    zoom(e.deltaY < 0 ? 1.28 : 1 / 1.28, coord(e))
  }
  canvas.oncontextmenu = (e) => {
    e.preventDefault()
    book.mark(null)
    changed()
  }
  function route() {
    const here = position(),
      to = book.pin
    if (!to) return 'Click the map to set a waypoint'
    const b = bearing(here, to)
    return (
      degreesText(b.degrees) +
      '  /  ' +
      distanceText(b.distance) +
      '  /  ' +
      (to.altitude !== undefined
        ? Math.round(to.altitude) + ' m ASL'
        : region.keel
          ? elevation(to.x, to.z)
          : Math.max(0, Math.round(ground(region.heights, to.x, to.z))) + ' m ASL')
    )
  }
  return {
    draw,
    invalidate() {
      background = undefined
    },
    route,
    zoom,
    locate(x: number, z: number) {
      scale = Math.max(scale, 4)
      focus(x, z)
    },
    center() {
      focus(position().x, position().z)
      draw()
    },
    reset() {
      scale = 1
      focus(0, 0)
      draw()
    },
    toggle() {
      signals = !signals
      draw()
      return signals
    },
  }
}
