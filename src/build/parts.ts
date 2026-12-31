import { rectangle } from './bounds.ts'
export { covers, distanceTo, overlap, rayBox } from './bounds.ts'
import { fittings, fitting, emits, ceiling, size, mounted, type Settings } from './lighting/kit.ts'
import type { Style } from './materials.ts'
import { profile } from './profiles.ts'
import { props, roomTools, furnishing, stock, type Room } from './furniture/inventory.ts'
import { furnitureBounds } from './furniture/fit.ts'
import {
  bayHeight,
  extent,
  facility,
  facilityBounds,
  infrastructure,
  stations,
  type Station,
} from './infrastructure/kit.ts'
export const catalogue = [
  ['foundation', 'Foundation', 'Ground', '4 × 4 m • Aim at open ground and adjust height with + or −'],
  ['floor', 'Floor', 'Ground', '4 × 4 m • Aim at a deck edge to extend it'],
  ['platform', 'Platform', 'Ground', 'Open steel deck • 4 × 4 m'],
  ['column', 'Support column', 'Ground', 'Aim at a deck corner • R fits to ground'],
  ['wall', 'Wall', 'Envelope', '4 m • Aim at a deck edge or either end of a wall'],
  ['window', 'Panorama window', 'Envelope', 'Tinted glazing • 4 m'],
  ['frame', 'Doorway', 'Envelope', 'Open passage • 1.8 m'],
  ['door', 'Sliding door', 'Envelope', '4 m • Exit build mode and press E to open or close'],
  ['roof', 'Flat roof', 'Envelope', 'Walkable cap • 4 × 4 m'],
  ['slope', 'Sloped roof', 'Envelope', 'Raised edge • 1.6 m rise'],
  ['stairs', 'Stairs', 'Access', '2 × 4 m • Aim at stairs with a floor for the upper landing'],
  ['ramp', 'Ramp', 'Access', 'Adapts to entry height • 2 × 4 m'],
  ['rail', 'Railing', 'Access', 'Safety barrier • 4 m'],
  ['pad', 'Landing pad', 'Access', 'Illuminated deck • 12 × 12 m'],
  ['lamp', 'Ceiling light', 'Lighting', 'Warm downlight • Join to a rock ceiling • E'],
  ['beacon', 'Path light', 'Lighting', 'Outdoor bollard • E'],
  ['bench', 'Survey desk', 'Interior', 'Worktop and instruments • 2.4 m'],
  ['cabin', 'Survey cabin', 'Assembly', '8 × 8 m • Aim at a pad for a connecting walkway'],
  ['lodge', 'Lake house', 'Assembly', '12 × 12 m • Glazed cedar lodge with terrace • Front faces local −Z'],
  ['triBase', 'Triangular base', 'Ground', '4 m legs • Rotate to fit the corner'],
  ['triFloor', 'Triangular floor', 'Ground', 'Aim at a triangular deck to complete its square'],
  ['roundFloor', 'Radius deck', 'Ground', '4 m radius • Pair with a curved facade'],
  ['raised', 'Raised floor', 'Ground', '32 cm service void • Aim at the host deck'],
  ['half', 'Half wall', 'Envelope', '1.5 m high • Aim at a low wall to stack'],
  ['quarter', 'Quarter wall', 'Envelope', '75 cm high • Stack on another low wall'],
  ['retaining', 'Retaining wall', 'Envelope', '2 m • Soil-facing buttresses'],
  ['diagonal', 'Diagonal wall', 'Envelope', '45° • Join the diagonal of a triangular tile'],
  ['curve', 'Curved facade', 'Envelope', 'Quarter circle • Join the rim of a radius deck'],
  ['gable', 'Gable end', 'Envelope', 'Match a pitched roof • Aim at its front or rear end'],
  ['strip', 'Ribbon window', 'Glazing', 'Continuous high window with projecting sill'],
  ['corner', 'Corner window', 'Glazing', 'Glazed corner • Aim at the chosen deck corner'],
  ['glazing', 'Glass wall', 'Glazing', 'Full-height glazing • 4 m'],
  ['partition', 'Glass partition', 'Glazing', 'Slim frame • Join to the centre of a floor'],
  ['shutters', 'Shutter window', 'Glazing', 'Louvred screen • E to raise or lower'],
  ['hinge', 'Hinged door', 'Access', '1.2 m opening • Swings inward • E'],
  ['slider', 'Double slider', 'Access', 'Twin glazed leaves • E to open'],
  ['glassDoor', 'Glass door', 'Access', 'Pivoting glass leaf • E to open'],
  ['roller', 'Roller shutter', 'Access', '3.4 m clear width • E to raise'],
  ['hatch', 'Floor hatch', 'Access', '4 m tile • E toggles the centre opening • Add a ladder below'],
  ['ladder', 'Ladder', 'Access', 'Join to an open hatch or deck edge • Face rungs and use W / S'],
  ['pitch', 'Pitched roof', 'Roofing', '4 m span • 1 m rise • Add gables and a ridge cap'],
  ['alpine', 'Alpine roof', 'Roofing', '4 m span • 2 m rise • Add gables and a ridge cap'],
  ['glassRoof', 'Glass roof', 'Roofing', 'Glazed roof grid • 4 × 4 m'],
  ['skylight', 'Skylight', 'Roofing', 'Insulated roof • Recessed central glazing'],
  ['ridge', 'Ridge cap', 'Roofing', 'Join to the peak of a pitched roof'],
  ['eave', 'Eaves', 'Roofing', 'Aim at a roof edge to add a canopy and gutter'],
  ['ceiling', 'Suspended ceiling', 'Roofing', 'Fit below a roof or upper floor'],
  ['beam', 'I-beam', 'Structure', '4 m span • Join above a deck edge'],
  ['brace', 'Diagonal brace', 'Structure', '4 m braced bay • Join along a deck edge'],
  ['truss', 'Open truss', 'Structure', '4 m span • Exposed lattice above a deck edge'],
  ['cable', 'Cable rail', 'Structure', 'Stainless tension cables • 4 m'],
  ['balustrade', 'Glass rail', 'Structure', 'Glass balustrade • 4 m'],
  ['clad', 'Cladding', 'Structure', 'Join over a solid wall • R twice flips the face'],
  ['trim', 'Fascia trim', 'Structure', 'Join along the top of a wall • R twice flips the face'],
  ...roomTools,
  ...props,
  ...stations,
  ...infrastructure,
  ...fittings,
] as const
export type Tool = (typeof catalogue)[number][0]
export type Kind = Exclude<Tool, 'cabin' | 'lodge' | Room | Station>
export type XYZ = { x: number; y: number; z: number }
export type Part = XYZ &
  Style & {
    id: string
    kind: Kind
    rot: number
    angle?: number
    blind?: number
    suspended?: boolean
    finish: number
    rise: number
    active: boolean
    light?: Settings
    support?: string
    digit?: number
  }
export type Block = XYZ & {
  w: number
  h: number
  d: number
  axes?: { c: number; s: number; w: number; d: number; rad: number }
}
export const STOREY = 3.2
export const finishes = ['Ember', 'Glacier', 'Ochre', 'Juniper']
export const colors = [0xeb5824, 0x56bfda, 0xffb62c, 0x52b096]
export const doorway = (k: Tool) => ['door', 'slider', 'hinge', 'glassDoor', 'roller'].includes(k)
export const openness = (p: Part) =>
  p.kind === 'shutters' && p.blind !== undefined ? p.blind : Number(p.active)
export const operable = (k: Tool) =>
  doorway(k) || k === 'shutters' || k === 'hatch' || k === 'bayGate' || k === 'blast'
export const wall = (k: Tool) =>
  doorway(k) ||
  [
    'wall',
    'window',
    'frame',
    'half',
    'quarter',
    'retaining',
    'strip',
    'glazing',
    'partition',
    'shutters',
  ].includes(k)
export const rail = (k: Tool) => ['rail', 'cable', 'balustrade'].includes(k)
export const edge = (k: Tool) => wall(k) || rail(k) || ['brace', 'beam', 'truss', 'gable'].includes(k)
export const heightOf = (k: Tool) =>
  k === 'bayGate' || k === 'bayBack'
    ? bayHeight
    : k === 'beam'
      ? 0.24
      : k === 'truss'
        ? 0.6
        : k === 'half'
          ? 1.5
          : k === 'quarter'
            ? 0.75
            : k === 'retaining'
              ? 2
              : rail(k)
                ? 1.13
                : 3
export const pitched = (k: Tool) => k === 'pitch' || k === 'alpine'
export const pitchRise = (k: Tool) => (k === 'alpine' ? 2 : 1)
export const roof = (k: Tool) => ['roof', 'glassRoof', 'skylight'].includes(k)
export const cover = (k: Tool) => roof(k) || pitched(k) || k === 'slope'
export const triangle = (k: Tool) => k === 'triBase' || k === 'triFloor'
// Horizontal tiles which extend edge to edge, unlike caps and raised inserts.
export const squareTile = (k: Tool) => k === 'floor' || k === 'platform' || k === 'foundation'
export const deckTile = (k: Tool) =>
  squareTile(k) || k === 'pad' || k === 'roundFloor' || triangle(k) || k === 'grateDeck' || k === 'hatch'
export const slab = (k: Tool) =>
  roof(k) ||
  triangle(k) ||
  [
    'foundation',
    'floor',
    'platform',
    'pad',
    'roundFloor',
    'hatch',
    'raised',
    'ceiling',
    'bayDeck',
    'apron',
    'grateDeck',
    'bayRoof',
  ].includes(k)
export const incline = (k: Tool) => k === 'stairs' || k === 'ramp'
export const fixture = emits
export const footing = (k: Tool) => k === 'foundation' || k === 'pad' || k === 'triBase'
export const radius = (k: Tool) =>
  fitting(k)
    ? Math.max(size[k][0], size[k][2]) / 2
    : facility(k)
      ? extent(k)
      : furnishing(k)
        ? Math.max(stock[k].w, stock[k].d) / 2
        : k === 'pad' || k === 'lodge' || k === 'retreat'
          ? 6
          : k === 'cabin' || k === 'observatory' || k === 'workshop'
            ? 4
            : 2
export const family = (k: Tool) =>
  facility(k)
    ? k
    : k === 'beam' || k === 'truss' || k === 'gable' || k === 'brace'
      ? k
      : edge(k)
        ? 'edge'
        : incline(k)
          ? 'incline'
          : slab(k) && !roof(k) && !['pad', 'ceiling', 'raised'].includes(k)
            ? 'deck'
            : cover(k)
              ? 'cover'
              : k
export const east = [1, 0, -1, 0],
  north = [0, 1, 0, -1]
export type Orientation = { rot: number; angle?: number }
export function turn(deg: number) {
  const n = ((Math.round(deg) % 360) + 360) % 360
  return { rot: Math.floor(n / 90), angle: n % 90 || undefined }
}
export function freeTurn(k: Tool) {
  return k !== 'number' && !mounted(k) && !(furnishing(k) && stock[k].fit === 'wall')
}
export function span(w: number, d: number, degrees: number) {
  const rad = (degrees * Math.PI) / 180
  const c = Math.abs(Math.cos(rad)),
    s = Math.abs(Math.sin(rad))
  return { w: c * w + s * d, d: s * w + c * d }
}
export function degrees(p: Orientation) {
  return p.rot * 90 + (p.angle ?? 0)
}
export function local(p: XYZ & Orientation, x: number, y: number, z: number) {
  const rad = p.angle ? (degrees(p) * Math.PI) / 180 : 0
  const c = rad ? Math.cos(rad) : east[p.rot],
    s = rad ? Math.sin(rad) : north[p.rot]
  return { x: p.x + c * x + s * z, y: p.y + y, z: p.z - s * x + c * z }
}
// Rotate a complete layout around its placement pivot. Its constituent
// parts remain ordinary, independently editable records in world space.
export function rotateLayout(items: Part[], origin: XYZ, angle: number) {
  if (!angle) return items
  const pivot = { ...origin, ...turn(angle) }
  for (const p of items) {
    const at = local(pivot, p.x - origin.x, p.y - origin.y, p.z - origin.z)
    Object.assign(p, at, turn(degrees(p) + angle))
  }
  return items
}
export function part(kind: Kind, x: number, y: number, z: number, rot = 0, finish = 0, rise = STOREY): Part {
  return { id: '', kind, x, y, z, rot, finish, rise, active: kind === 'switchPanel' || fixture(kind) }
}
export function cabin(center: XYZ, rot: number, finish: number) {
  const result: Part[] = []
  function add(k: Kind, x: number, y: number, z: number, r = 0) {
    const pos = local({ ...center, rot }, x, y, z)
    result.push(part(k, pos.x, pos.y, pos.z, (r + rot) % 4, finish))
  }
  for (const side of [-1, 1]) {
    for (const end of [-1, 1]) {
      add('foundation', side * 2, 0, end * 2)
      add('roof', side * 2, STOREY, end * 2)
      add(end === 1 ? 'window' : 'wall', side * 4, 0, end * 2, side === 1 ? 3 : 1)
    }
    add('window', side * 2, 0, 4, 2)
    add(side === 1 ? 'window' : 'door', side * 2, 0, -4)
    add('lamp', side * 2, STOREY - 0.2, 0)
    add('beacon', side * 3.72, 0, -4.45)
  }
  add('bench', 2, 0, 3.32)
  return result
}
// Keep cardinal placements exact, including at negative region coordinates.
export function blocks(p: Part, ground: (x: number, z: number, level?: number) => number) {
  const out: Block[] = []
  function box(x: number, y: number, z: number, w: number, h: number, d: number) {
    const size = rectangle(w, d, degrees(p))
    out.push({ ...local(p, x, y, z), ...size, h })
  }
  const k = p.kind,
    r = radius(k)
  if (fitting(k)) {
    const [w, h, d] = size[k]
    box(0, ((ceiling(k) ? -1 : 1) * h) / 2, 0, w, h, d)
    return out
  }
  if (facility(k)) {
    facilityBounds(k, p.active, box)
    if (!p.suspended && (k === 'bayDeck' || k === 'apron'))
      for (const i of [-1, 1])
        for (const j of [-1, 1]) {
          const at = local(p, i * (r - 0.48), 0, j * (r - 0.48)),
            h = p.y - ground(at.x, at.z, p.y) - 0.24
          if (h > 0.05) box(i * (r - 0.48), -0.24 - h / 2, j * (r - 0.48), 0.56, h, 0.56)
        }
    return out
  }
  if (furnishing(k)) {
    furnitureBounds(k, box)
    return out
  }
  if (profile(p, box, ground)) return out
  if (slab(k)) {
    const depth = footing(k) ? 0.32 : 0.2
    box(0, -depth / 2, 0, 2 * r, depth, 2 * r)
    if (footing(k))
      for (const a of [-1, 1])
        for (const b of [-1, 1]) {
          for (const offset of k === 'pad' ? [r - 0.38, 2.01] : [r - 0.38]) {
            const x = a * offset,
              z = b * offset,
              pos = local(p, x, 0, z)
            const h = Math.max(0.12, p.y - ground(pos.x, pos.z, p.y) - 0.18)
            box(x, -0.28 - h / 2, z, 0.38, h, 0.38)
          }
        }
  } else if (k === 'wall' || k === 'window') box(0, 1.52, 0, 3.96, 3.04, 0.18)
  else if (k === 'door' || k === 'frame') {
    for (const s of [-1, 1]) box(s * 1.44, 1.52, 0, 1.08, 3.04, 0.2)
    box(0, 2.74, 0, 1.8, 0.6, 0.2)
    if (k === 'door' && !p.active) box(0, 1.22, 0, 1.8, 2.44, 0.12)
  } else if (k === 'rail') box(0, 0.565, 0, 3.94, 1.13, 0.12)
  else if (k === 'column') box(0, p.rise / 2, 0, 0.32, p.rise, 0.32)
  else if (k === 'beacon') box(0, 0.54, 0, 0.25, 1.08, 0.25)
  else if (k === 'bench') {
    box(0, 0.475, 0, 2.4, 0.95, 0.82)
    box(0.25, 1.32, 0.17, 1.1, 0.74, 0.26)
  } else if (k === 'lamp') box(0, -0.07, 0, 1.28, 0.14, 0.45)
  else if (incline(k) || k === 'slope') {
    const roof = k === 'slope',
      count = roof ? 12 : 16
    for (let i = 0; i < count; i++) {
      const y = ((roof ? 1.6 : p.rise) * (i + 1)) / count
      box(0, y - 0.113, ((i + 0.5) * 4) / count - 2, roof ? 4 : 2, 0.226, 4 / count)
    }
    if (roof) {
      box(0, 0.6, 1.94, 3.96, 1.56, 0.08)
      for (const s of [-1, 1])
        for (let j = 0; j < 6; j++) {
          const h = ((j + 0.5) * 1.6) / 6
          box(s * 1.94, h / 2 - 0.2, ((j + 0.5) * 4) / 6 - 2, 0.08, h, 4 / 6)
        }
    }
  }
  return out
}
