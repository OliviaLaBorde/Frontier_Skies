import type { FreeCamera } from '@babylonjs/core/Cameras/freeCamera'
import { solidBrush, type Stamp } from '../terraform/refine'

// Project the full volume through the rock. The terrain shader separately
// shows its actual intersection, including the two sides of a fitted plane.
export function cutGuide(camera: FreeCamera) {
  const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg')
  svg.id = 'cut-guide'
  svg.setAttribute('viewBox', '0 0 1600 900')
  svg.setAttribute('preserveAspectRatio', 'none')
  svg.setAttribute('aria-hidden', 'true')
  svg.innerHTML = '<path opacity=".58" stroke-dasharray="6 5"/><path/>'
  const [back, front] = svg.querySelectorAll('path')
  function clear() {
    if (svg.style.display !== 'none') svg.style.display = 'none'
  }
  function draw(stamp: Stamp, invalid: boolean) {
    if (!solidBrush(stamp.name) && stamp.name !== 'Flatten') return clear()
    if (!svg.isConnected) document.getElementById('terraform')?.prepend(svg)
    svg.style.display = 'block'
    svg.style.color = invalid ? '#ff684b' : stamp.fill ? '#ffc372' : '#92ffdf'
    const {
      point: p,
      frame: { axis: a, up: v, right: u },
      halfHeight: h,
      halfLength: l,
      radius: r,
      name,
    } = stamp
    const m = camera.getTransformationMatrix().m
    function project(x: number, y: number, z: number) {
      const i = p.x + x * u.x + y * v.x + z * a.x,
        j = p.y + x * u.y + y * v.y + z * a.y,
        k = p.z + x * u.z + y * v.z + z * a.z
      const w = i * m[3] + j * m[7] + k * m[11] + m[15]
      if (w < 0.12) return ''
      return (
        (800 + (800 * (i * m[0] + j * m[4] + k * m[8] + m[12])) / w).toFixed(1) +
        ' ' +
        (450 - (450 * (i * m[1] + j * m[5] + k * m[9] + m[13])) / w).toFixed(1)
      )
    }
    const line = (a: string, b: string) => (a && b ? 'M' + a + 'L' + b : '')
    const segments = name === 'Box' ? 4 : 48
    const edge = (i: number, z: number) =>
      name === 'Box'
        ? project(i % 4 < 2 ? r : -r, (i + 1) % 4 < 2 ? h : -h, z)
        : project(r * Math.cos((i * Math.PI) / 24), r * Math.sin((i * Math.PI) / 24), z)
    let solid = '',
      dash = ''
    if (name === 'Flatten') {
      for (let j = -2; j <= 2; j++) {
        const x = (r * j) / 3,
          y = Math.sqrt(r * r - x * x)
        dash += line(project(x, -y, 0), project(x, y, 0)) + line(project(-y, x, 0), project(y, x, 0))
      }
      for (let i = 0; i < segments; i++) solid += line(edge(i, 0), edge(i + 1, 0))
    } else {
      const z = stamp.fill ? l : -l
      for (let i = 0; i < segments; i++) {
        solid += line(edge(i, z), edge(i + 1, z))
        dash += line(edge(i, -z), edge(i + 1, -z))
        if (i % (segments / 4) === 0) dash += line(edge(i, z), edge(i, -z))
      }
    }
    if (front.getAttribute('d') !== solid) front.setAttribute('d', solid)
    if (back.getAttribute('d') !== dash) back.setAttribute('d', dash)
  }
  return { draw, clear }
}
