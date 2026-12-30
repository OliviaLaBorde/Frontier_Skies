// Stations are tools only. Each expands into ordinary parts for history, saves and editing.
export const stations = [
  [
    'hangar',
    'Peregrine hangar',
    'Assembly',
    '14 m bay + 12 m approach • South at 0° • Dig K for a cut • Join under an island to suspend',
  ],
  [
    'passage',
    'Service passage',
    'Assembly',
    '4 m module • 5 × 5 m Box cut • Join to the rear hatch or walkway',
  ],
  ['tube', 'Bore passage', 'Assembly', '4 m module • Cylinder radius 3.25 m • Join end to end'],
  [
    'shaftKit',
    'Access shaft',
    'Assembly',
    '4 × 4 m footprint • 3.2 m rise • Hatch, ladder and corner columns',
  ],
] as const
export const infrastructure = [
  ['bayDeck', 'Hangar deck', 'Airfield', '14 × 14 m • Reinforced hardstand with skid guides'],
  [
    'bayGate',
    'Retracting hangar door',
    'Airfield',
    '12 × 6 m clear opening • Aim at deck edge • E at a jamb',
  ],
  ['baySide', 'Hangar sidewall', 'Airfield', '12.8 × 7.2 m reinforced wall • Join to left or right edge'],
  ['bayBack', 'Hangar bulkhead', 'Airfield', 'Rear wall with a 3.6 m access port • Join to rear edge'],
  ['bayRoof', 'Hangar canopy', 'Airfield', '14 m clear span • Join above a hangar deck'],
  ['apron', 'Approach lane', 'Airfield', '12 × 12 m • Aim at the hangar door or a deck edge to extend'],
  ['guide', 'Guidance strip', 'Airfield', '4 m inset centreline • Place on a deck'],
  ['edgeLights', 'Runway edge', 'Airfield', '4 m row of edge lights • Place on a deck'],
  ['chevrons', 'Approach arrows', 'Airfield', 'Illuminated direction marking • R turns'],
  ['touchdown', 'Touchdown cross', 'Airfield', '4 m landing target • Place on a deck'],
  ['number', 'Pad number', 'Airfield', '2 m numeral • [ and ] select 0–9 • X updates'],
  ['sock', 'Windsock', 'Airfield', 'Weather-driven fabric cone • Allow 3 m to swing'],
  ['serviceStand', 'Maintenance stand', 'Airfield', '1.1 m platform with steps • Walk up from front'],
  ['fuel', 'Refuelling skid', 'Airfield', 'Bundled hose, pump and twin tanks'],
  ['flood', 'Apron floodlight', 'Airfield', 'Elevated work light • E to switch'],
  ['tower', 'Signal tower', 'Airfield', '10 m lattice mast with flashing obstruction lights'],
  ['warning', 'Warning beacon', 'Airfield', 'Pulsing red flasher • E to switch'],
  ['grateDeck', 'Grated walkway', 'Tunnels', '4 × 4 m • Aim at end to extend'],
  ['boxLiner', 'Concrete liner', 'Tunnels', '4 m shell for Box cuts • Join over grating'],
  ['tubeLiner', 'Cylinder liner', 'Tunnels', 'Segmented vault • Join over grating in a 3.25 m bore'],
  ['arch', 'Reinforced arch', 'Tunnels', 'Steel portal • Snaps inside the end of a lined passage'],
  ['blast', 'Blast door', 'Tunnels', 'Twin sliding leaves • E to operate • Fits rear port or passage'],
  ['bulkhead', 'Sealed bulkhead', 'Tunnels', 'Closes the end of a liner or rear port'],
  ['strut', 'Rock support', 'Tunnels', 'Hydraulic prop • 3.5 m'],
  ['duct', 'Ventilation duct', 'Tunnels', '4 m overhead section • Join to a walkway'],
  ['pipesOver', 'Overhead pipes', 'Tunnels', 'Paired coolant lines • Join to a walkway'],
  ['conduit', 'Power conduit', 'Tunnels', '4 m armoured cable tray • Join to a walkway'],
  ['evac', 'Emergency light', 'Tunnels', 'Low guide lantern • E to switch'],
  ['sign', 'Direction sign', 'Tunnels', 'Illuminated direction post • R turns • C changes destination'],
] as const
export type Station = (typeof stations)[number][0]
export type Facility = (typeof infrastructure)[number][0]
const assemblies = new Set<string>(stations.map((v) => v[0]))
const ids = new Set<string>(infrastructure.map((v) => v[0]))
export const station = (k: string): k is Station => assemblies.has(k)
export const facility = (k: string): k is Facility => ids.has(k)
export const marking = (k: string) => ['number', 'touchdown', 'chevrons', 'edgeLights', 'guide'].includes(k)
export const runner = (k: string) => ['passage', 'tube', 'grateDeck', 'shaftKit'].includes(k)
export const liner = (k: string) => k === 'boxLiner' || k === 'tubeLiner'
export const overhead = (k: string) => ['pipesOver', 'duct', 'conduit'].includes(k)
export const gate = (k: string) => k === 'bayGate' || k === 'blast'
export const baySpan = 12
export const bayClear = 6
export const bayHeight = 7.2
export const boreRadius = 3.25
export const boreCentre = 1.8
export const foundationLift = 0.32
export const props: Partial<Record<Facility, [number, number, number]>> = {
  sock: [0.52, 4.85, 0.52],
  fuel: [1.36, 1.94, 2.48],
  tower: [2.2, 10.3, 2.2],
  warning: [0.38, 1.16, 0.38],
  flood: [1.05, 5.55, 0.74],
  evac: [0.26, 0.86, 0.26],
  sign: [1.36, 2.12, 0.24],
  strut: [0.4, 3.5, 0.4],
  number: [1.32, 0.024, 2.06],
  guide: [0.18, 0.024, 3.98],
  edgeLights: [0.31, 0.058, 3.98],
  chevrons: [1.85, 0.024, 2],
  touchdown: [4, 0.024, 4],
}
export function extent(k: Facility) {
  if (k.startsWith('bay')) return 7
  if (k === 'apron') return 6
  const size = props[k]
  return size ? Math.max(size[0], size[2]) / 2 : k === 'tubeLiner' ? 3 : 2
}
// Profile in local metres. The deck is Y=0. Vault bounds follow the arch
// in short segments, leaving air at head height and under the ceiling.
export function facilityBounds(
  k: Facility,
  active: boolean,
  box: (x: number, y: number, z: number, w: number, h: number, d: number) => void,
) {
  const dims = props[k]
  const sides = [-1, 1]
  if (dims) box(0, dims[1] / 2, 0, ...dims)
  else if (k === 'bayDeck' || k === 'apron' || k === 'bayRoof' || k === 'grateDeck') {
    const s = extent(k) * 2,
      t = k === 'grateDeck' ? 0.18 : k === 'bayRoof' ? 0.46 : 0.24
    box(0, -t / 2, 0, s, t, s)
  } else if (k === 'bayGate' || k === 'bayBack') {
    const gate = k === 'bayGate',
      w = gate ? baySpan : 3.6,
      h = gate ? bayClear : 3.2
    for (const i of sides) box((i * (7 + w / 2)) / 2, bayHeight / 2, 0, 7 - w / 2, bayHeight, 0.6)
    box(0, (bayHeight + h) / 2, 0, w, bayHeight - h, 0.6)
    if (gate && !active) box(0, h / 2, 0, w, h, 0.16)
  } else if (k === 'baySide') box(0, 3.6, 0, 12.8, 7.2, 0.4)
  else if (k === 'blast' || k === 'bulkhead' || k === 'arch') {
    // Rebated lintel fits below both the flat soffit and the arched shell.
    const w = k === 'blast' ? 2.12 : 3.12
    for (const i of sides) box((i * (1.8 + w / 2)) / 2, 1.25, 0, 1.8 - w / 2, 2.5, 0.32)
    box(0, 2.58, 0, 3.6, 0.16, 0.32)
    box(0, 2.805, 0, 3.24, 0.29, 0.32)
    box(0, 3.075, 0, 2.8, 0.25, 0.32)
    if (k === 'bulkhead' || (k === 'blast' && !active)) box(0, 1.25, 0, w, 2.5, k === 'blast' ? 0.154 : 0.28)
  } else if (k === 'boxLiner') {
    for (const i of sides) box(i * 2, 1.99, 0, 0.32, 3.98, 4)
    box(0, 4.08, 0, 4.32, 0.2, 4)
  } else if (k === 'tubeLiner') {
    for (const i of sides) {
      box(i * 2.14, 0.9, 0, 0.26, 1.8, 4)
      for (let j = 0; j < 10; j++) {
        const a = ((j + 0.5) * Math.PI) / 20
        box(
          i * 2.14 * Math.cos(a),
          boreCentre + 2.14 * Math.sin(a),
          0,
          0.21 + 0.34 * Math.sin(a),
          0.21 + 0.34 * Math.cos(a),
          4,
        )
      }
    }
  } else if (k === 'serviceStand') {
    box(0, 0.55, 0.61, 1.2, 1.1, 2.5)
    for (let j = 0; j < 5; j++) box(0, 0.095 * (j + 1), -1.765 + j * 0.25, 1.2, 0.19 * (j + 1), 0.25)
    box(0.565, 1.58, 0.61, 0.07, 0.96, 2.5)
  } else if (overhead(k)) box(0, 0.16, 0, 0.48, 0.32, 3.98)
}
