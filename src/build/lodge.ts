import { local, part, STOREY, type Part, type Kind, type XYZ } from './parts.ts'
import type { Style, Surface } from './materials.ts'

// Centre at the middle of the 12 m footprint, including the south terrace.
// Each item is an ordinary part, so the player can alter either wing.
export function lodge(center: XYZ, rot: number, finish: number, style: Style) {
  const parts: Part[] = []
  const add = (
    kind: Kind,
    x: number,
    y: number,
    z: number,
    r = 0,
    outer: Surface = 'cedar',
    inner: Surface = 'walnut',
    rise = STOREY,
  ) => {
    const v = local({ ...center, rot }, x, y, z)
    const p = part(kind, v.x, v.y, v.z, (rot + r) % 4, finish, rise)
    parts.push({
      ...p,
      outer: style.outer ?? outer,
      inner: style.inner ?? inner,
      smoked: style.smoked,
      tint: style.tint,
    })
  }
  for (const x of [-4, 0, 4]) {
    for (const z of [-4, 0, 4]) add('foundation', x, 0, z, 0, 'cedar', 'cast')
    for (const z of [0, 4]) {
      if (x === 0) {
        add('alpine', x, STOREY, z, 0, 'ribbed', 'cedar')
        add('ridge', x, STOREY + 2, z, 0, 'steel')
      } else add(z === 0 ? 'roof' : 'skylight', x, STOREY, z, 0, 'ribbed', 'cedar')
    }
    add(x ? 'glazing' : 'slider', x, 0, -2)
    add(x ? 'wall' : 'strip', x, 0, 6, 2)
    if (x) {
      const s = Math.sign(x)
      add('glazing', s * 6, 0, 0, s === 1 ? 3 : 1)
      add('window', s * 6, 0, 4, s === 1 ? 3 : 1)
      add('balustrade', x, 0, -6)
      add('cable', s * 6, 0, -4, s === 1 ? 3 : 1)
      add('eave', x, STOREY, -2.38, 0, 'steel')
      add('lamp', x, 3, 0)
    }
  }
  add('gable', 0, 3, -2, 0, 'cedar', 'cedar', 2)
  add('gable', 0, 3, 6, 2, 'cedar', 'cedar', 2)
  add('truss', 0, 2.4, 2, 0, 'steel')
  add('bench', -4, 0, 5.3)
  for (const s of [-1, 1]) add('beacon', s * 1.8, 0, -5.74)
  return parts
}
