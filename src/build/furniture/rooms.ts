import { lodge } from '../lodge.ts'
import { part, local, type XYZ, type Kind, type Part } from '../parts.ts'
import type { Style, Surface } from '../materials.ts'
import { furnishing, type Room } from './inventory.ts'

// Layout coordinates are local metres. The open aisle from the entrance
// is deliberately shared by all three fit-outs. Nothing is baked together.
export function furnished(room: Room, center: XYZ, rot: number, trim: number, style: Style) {
  const retreat = room === 'retreat',
    lab = room === 'observatory'
  const items: Part[] = retreat ? lodge(center, rot, trim, style).filter((p) => p.kind !== 'bench') : []
  function add(kind: Kind, x: number, z: number, r = 0, y = 0, outer?: Surface, inner?: Surface) {
    const pt = local({ ...center, rot }, x, y, z)
    const p = part(kind, pt.x, pt.y, pt.z, (r + rot) % 4, trim)
    const skin = furnishing(kind)
      ? { outer, inner }
      : { outer: style.outer ?? outer, inner: style.inner ?? inner, tint: style.tint, smoked: style.smoked }
    if (lab && kind === 'foundation' && !style.outer && !style.tint) skin.tint = 2
    items.push({ ...p, ...skin })
  }
  if (retreat) {
    // West lounge faces the water. Leave the bedroom accessible from the aisle.
    add('rug', -3.25, -0.12)
    add('sofa', -3.19, 1.03)
    add('lounge', -5.18, -0.03, 3)
    add('pouf', -1.48, -0.42)
    add('coffee', -3.18, -0.247)
    add('volumes', -3.55, -0.177, 0, 0.39)
    add('mug', -2.818, -0.343, 1, 0.39)
    add('book', -3.09, -0.247, 0, 0.39)
    add('palm', -5.282, -1.298)
    add('sideTable', -1.566, 0.931)
    add('succulent', -1.566, 0.931, 0, 0.54)
    add('bed', -4, 4.577)
    add('nightstand', -5.24, 5.461)
    add('photo', -5.282, 5.48, 0, 0.56)
    add('landscape', -4, 5.856, 0, 1.24)
    add('nightstand', -2.708, 5.461)
    add('flask', -2.799, 5.399, 0, 0.56)
    add('wardrobe', -1.445, 5.415)
    add('runner', -4, 2.767, 1)
    add('curtains', -5.69, 4, 3, 0.162)
    // East galley, dining nook and outside coffee spot.
    add('fridge', 5.234, 5.356)
    add('counter', 4.14, 5.444)
    add('sink', 2.94, 5.444)
    add('range', 1.94, 5.444)
    add('brewer', 4.402, 5.433, 0, 0.92)
    add('mug', 3.872, 5.372, 0, 0.92)
    add('cupboards', 4.146, 5.685, 0, 1.487)
    add('cupboards', 2.94, 5.685, 0, 1.487)
    add('island', 3.706, 3.381)
    add('stool', 3.077, 2.511)
    add('stool', 4.187, 2.511)
    add('bottle', 4.32, 3.48, 0, 0.94)
    add('tablet', 3.247, 3.252, 0, 0.94)
    add('dining', 3.43, 0.117)
    for (const x of [2.912, 3.947]) {
      add('chair', x, -0.721, 2)
      add('chair', x, 0.955)
    }
    add('succulent', 3.412, 0.144, 0, 0.76)
    add('atlas', 2.89, 0.105, 0, 0.76)
    add('palm', 5.289, -1.302)
    add('roundTable', 3.902, -4.24)
    add('chair', 3.134, -4.24, 3)
    add('chair', 4.67, -4.24, 1)
    add('camera', 3.9, -4.24, 0, 0.74)
    return items
  }
  const floor = lab ? 'composite' : 'concrete',
    facade = lab ? 'steel' : 'ribbed',
    inside = lab ? 'composite' : 'cast'
  for (const i of [-1, 1]) {
    for (const j of [-1, 1]) {
      add('foundation', 2 * i, 2 * j, 0, 0, floor, 'steel')
      add(lab && j < 0 ? 'glassRoof' : j > 0 ? 'skylight' : 'roof', 2 * i, 2 * j, 0, 3.2, 'ribbed', 'steel')
      add(j > 0 ? 'wall' : lab ? 'glazing' : 'strip', 4 * i, 2 * j, i > 0 ? 3 : 1, 0, facade, inside)
      add('lamp', 2 * i, 2 * j, 0, 3)
    }
    add('wall', 2 * i, 4, 2, 0, facade, inside)
    add(i < 0 ? (lab ? 'slider' : 'roller') : lab ? 'glazing' : 'strip', 2 * i, -4, 0, 0, facade, inside)
    add('eave', 2 * i, -4.38, 0, 3.2, 'steel')
  }
  if (lab) {
    add('telescope', 2.617, -2.666, 2)
    add('terrainTable', 0.71, -0.354)
    add('workstation', 0.145, 3.237)
    add('swivel', 0.19, 2.293, 2)
    add('wallScreen', 0, 3.834, 0, 1.619)
    add('server', -3.217, 3.276)
    add('server', -2.399, 3.276)
    add('radar', -3.237, 0.953, 3)
    add('control', -3.81, 2.137, 3, 1.13)
    add('book', -0.574, 3.024, 0, 0.78)
    add('flask', 0.896, 3.076, 0, 0.78)
    add('labTable', 2.526, 3.27)
    add('microscope', 1.861, 3.153, 0, 0.91)
    add('samples', 2.261, 3.328, 0, 0.91)
    add('printer', 3.071, 3.227, 0, 0.91)
    add('map', 2.529, 3.849, 0, 1.749)
    add('receiver', 2.35, 3.04, 0, 0.91)
    add('weather', 2, -2, 0, 3.2)
    add('dish', 2, 2, 0, 3.2)
    add('aerial', -2, 2, 0, 3.2)
  } else {
    add('workbench', 0.084, 3.312)
    add('pegboard', 0.084, 3.807, 0, 1.291)
    add('vise', -0.593, 3.137, 0, 0.92)
    add('powerDrill', 0.323, 3.153, 0, 0.92)
    add('wrench', 0.677, 3.312, 0, 0.92)
    add('toolbox', 0.031, 3.531, 0, 0.92)
    add('locker', -2.957, 3.422)
    add('drillPress', -1.599, 3.215)
    add('trolley', 1.827, 3.29)
    add('helmet', 1.747, 3.239, 0, 0.96)
    add('fan', 1.999, 3.765, 0, 1.551)
    add('rack', 3.299, 1.398, 1)
    for (const j of [0.78, 1.401, 2.026]) add('bin', 3.297, j, 1, 0.82)
    add('case', 3.322, 1.402, 1, 1.5)
    add('medkit', 3.287, 0.721, 1, 1.5)
    add('generator', 2.735, -2.27, 1)
    add('barrel', 1.516, -3.29)
    add('compressor', -3.34, 1.308, 3)
    add('pipes', -3.714, 1.302, 3, 1.442)
    add('cableTray', -3.72, 1.302, 3, 2.38)
    add('crate', 0.765, -0.053, 0)
    add('case', 0.768, -0.05, 0, 0.77)
    add('reel', 1.699, 0.197, 1)
    add('battery', -3.391, -1.477, 3)
    add('runner', -0.959, 1.868, 1)
  }
  return items
}
