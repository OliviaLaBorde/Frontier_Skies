// Footprint in local metres, origin on the support, front toward -Z.
// Level heights are usable horizontal surfaces, measured from that origin.
type Fit = 'floor' | 'wall' | 'small' | 'mat'
type Group = 'Home' | 'Galley & bath' | 'Research' | 'Industrial' | 'Personal' | 'Decor' | 'Discoveries'
function collection(group: Group) {
  return (name: string, w: number, h: number, d: number, fit: Fit = 'floor', levels: number[] = []) => ({
    name,
    group,
    w,
    h,
    d,
    fit,
    levels,
  })
}
const home = collection('Home'),
  galley = collection('Galley & bath'),
  lab = collection('Research'),
  shop = collection('Industrial'),
  kit = collection('Personal'),
  decor = collection('Decor'),
  discovery = collection('Discoveries')
export const stock = {
  sofa: home('Valley sofa', 2.42, 0.91, 0.98),
  loveseat: home('Loveseat', 1.68, 0.91, 0.98),
  lounge: home('Lounge chair', 0.98, 0.91, 0.98),
  pouf: home('Ottoman', 0.73, 0.4, 0.61),
  coffee: home('Coffee table', 1.34, 0.39, 0.68, 'floor', [0.39]),
  sideTable: home('Side table', 0.52, 0.54, 0.52, 'floor', [0.54]),
  bed: home('Double bed', 1.86, 1.03, 2.18),
  single: home('Single bed', 1.04, 0.89, 2.15),
  bunk: home('Bunk beds', 1.08, 2.04, 2.2),
  nightstand: home('Bedside drawers', 0.55, 0.56, 0.47, 'floor', [0.56]),
  wardrobe: home('Wardrobe', 1.34, 2.2, 0.62),
  credenza: home('Sideboard', 1.94, 0.72, 0.49, 'floor', [0.72]),
  bookshelf: home('Bookcase', 1.12, 2, 0.36, 'floor', [0.09, 0.47, 0.85, 1.23, 1.61, 2]),
  writingDesk: home('Writing desk', 1.5, 0.76, 0.72, 'floor', [0.76]),
  dining: home('Dining table', 1.92, 0.76, 0.96, 'floor', [0.76]),
  chair: home('Dining chair', 0.52, 0.87, 0.56),
  stool: home('Bar stool', 0.42, 0.69, 0.42),
  roundTable: home('Bistro table', 0.88, 0.74, 0.88, 'floor', [0.74]),
  settle: home('Entry bench', 1.5, 0.48, 0.44, 'floor', [0.48]),
  shoeRack: home('Boot rack', 1.12, 0.52, 0.42, 'floor', [0.07, 0.29, 0.52]),

  counter: galley('Kitchen counter', 1.2, 0.92, 0.67, 'floor', [0.92]),
  sink: galley('Kitchen sink', 1.2, 1.28, 0.67),
  island: galley('Kitchen island', 2.18, 0.94, 1.05, 'floor', [0.94]),
  cupboards: galley('Wall cabinets', 1.2, 0.78, 0.36, 'wall'),
  fridge: galley('Refrigerator', 0.86, 1.97, 0.8),
  range: galley('Oven & hob', 0.8, 0.92, 0.67),
  brewer: galley('Coffee machine', 0.34, 0.44, 0.38, 'small'),
  microwave: galley('Microwave', 0.56, 0.34, 0.39, 'small'),
  vanity: galley('Washbasin', 1.06, 1.08, 0.58),
  shower: galley('Shower stall', 1.05, 2.12, 1.05),
  toilet: galley('Toilet', 0.48, 0.83, 0.74),
  towel: galley('Towel rail', 0.78, 0.65, 0.15, 'wall'),

  workstation: lab('Flight workstation', 1.92, 1.48, 0.87, 'floor', [0.78]),
  swivel: lab('Task chair', 0.68, 1.16, 0.68),
  monitor: lab('Desktop monitor', 0.68, 0.52, 0.21, 'small'),
  wallScreen: lab('Telemetry screen', 1.86, 1, 0.09, 'wall'),
  radar: lab('Weather console', 1.33, 1.28, 0.81),
  terrainTable: lab('Terrain table', 2.1, 1.12, 1.38),
  server: lab('Server rack', 0.74, 2.08, 0.91),
  receiver: lab('Radio receiver', 0.54, 0.53, 0.32, 'small'),
  aerial: lab('Antenna mast', 0.85, 3.9, 0.85),
  dish: lab('Relay dish', 1.7, 2.25, 1.62),
  weather: lab('Weather station', 1.18, 2.67, 0.92),
  telescope: lab('Telescope', 1.25, 1.63, 1.45),
  microscope: lab('Microscope', 0.26, 0.42, 0.34, 'small'),
  centrifuge: lab('Centrifuge', 0.55, 0.34, 0.53, 'small'),
  samples: lab('Sample vials', 0.38, 0.22, 0.17, 'small'),
  control: lab('Control panel', 0.65, 0.92, 0.13, 'wall'),
  labTable: lab('Lab bench', 2.05, 0.91, 0.85, 'floor', [0.91]),
  printer: lab('3D printer', 0.69, 0.72, 0.64, 'small'),

  workbench: shop('Tool bench', 2.06, 0.92, 0.82, 'floor', [0.92]),
  pegboard: shop('Tool board', 1.9, 1.07, 0.14, 'wall'),
  vise: shop('Bench vise', 0.37, 0.27, 0.28, 'small'),
  drillPress: shop('Drill press', 0.7, 1.86, 0.84),
  trolley: shop('Rolling tool chest', 0.99, 0.96, 0.54, 'floor', [0.96]),
  locker: shop('Gear lockers', 1.24, 2, 0.55),
  rack: shop('Storage rack', 2.08, 2.2, 0.74, 'floor', [0.14, 0.82, 1.5, 2.2]),
  crate: shop('Freight crate', 0.91, 0.77, 0.74, 'floor', [0.77]),
  bin: shop('Parts bin', 0.54, 0.32, 0.44, 'small', [0.32]),
  freight: shop('Cargo container', 3.3, 2.18, 1.9, 'floor', [2.18]),
  barrel: shop('Steel drum', 0.64, 0.91, 0.64, 'floor', [0.91]),
  tank: shop('Storage tank', 1.4, 2.43, 1.4),
  generator: shop('Generator', 1.89, 1.35, 0.93),
  compressor: shop('Air compressor', 1.55, 1.06, 0.68),
  fan: shop('Extractor fan', 1.05, 1.05, 0.22, 'wall'),
  vent: shop('Vent grille', 1.25, 0.46, 0.09, 'wall'),
  pipes: shop('Service pipes', 2, 0.55, 0.32, 'wall'),
  cableTray: shop('Cable tray', 2, 0.27, 0.31, 'wall'),
  battery: shop('Battery bank', 1.24, 1.16, 0.67),
  reel: shop('Cable reel', 0.72, 0.72, 0.51),

  mug: kit('Enamel mug', 0.145, 0.112, 0.11, 'small'),
  flask: kit('Vacuum flask', 0.105, 0.34, 0.105, 'small'),
  bottle: kit('Water bottle', 0.09, 0.26, 0.09, 'small'),
  book: kit('Field journal', 0.18, 0.036, 0.25, 'small'),
  volumes: kit('Reference books', 0.38, 0.31, 0.22, 'small'),
  atlas: kit('Folded map', 0.62, 0.018, 0.36, 'small'),
  pack: kit('Trail pack', 0.44, 0.63, 0.34, 'small'),
  helmet: kit('Pilot helmet', 0.34, 0.33, 0.36, 'small'),
  toolbox: kit('Toolbox', 0.49, 0.28, 0.25, 'small'),
  case: kit('Equipment case', 0.71, 0.28, 0.46, 'small', [0.28]),
  wrench: kit('Spanner', 0.079, 0.023, 0.3, 'small'),
  hammer: kit('Claw hammer', 0.17, 0.047, 0.33, 'small'),
  powerDrill: kit('Cordless drill', 0.24, 0.24, 0.084, 'small'),
  binoculars: kit('Binoculars', 0.18, 0.085, 0.2, 'small'),
  camera: kit('Field camera', 0.18, 0.12, 0.16, 'small'),
  tablet: kit('Survey tablet', 0.34, 0.028, 0.21, 'small'),
  medkit: kit('Medical kit', 0.41, 0.29, 0.16, 'small'),
  headphones: kit('Headset', 0.23, 0.265, 0.13, 'small'),

  rug: decor('Ridge rug', 3.15, 0.014, 2.16, 'mat'),
  runner: decor('Woven runner', 0.94, 0.014, 2.8, 'mat'),
  curtains: decor('Linen curtains', 3.67, 2.64, 0.22, 'wall'),
  blinds: decor('Slatted blinds', 3.4, 1.18, 0.135, 'wall'),
  landscape: decor('Alpine print', 1.7, 0.92, 0.046, 'wall'),
  poster: decor('Night sky print', 0.8, 1.12, 0.046, 'wall'),
  photo: decor('Framed photo', 0.24, 0.175, 0.095, 'small'),
  map: decor('Basin chart', 1.33, 0.85, 0.057, 'wall'),
  clock: decor('Wall clock', 0.41, 0.41, 0.068, 'wall'),
  palm: decor('Parlour palm', 0.88, 1.64, 0.88),
  succulent: decor('Succulent', 0.21, 0.24, 0.21, 'small'),
  planter: decor('Fern planter', 1.28, 0.82, 0.49),
  stationClock: discovery('Enamel platform clock', 0.78, 0.78, 0.16, 'wall'),
  signalLantern: discovery('Railway lantern', 0.32, 0.57, 0.32, 'small'),
  routeMap: discovery('Regional railway map', 1.94, 1.2, 0.095, 'wall'),
  fieldCamera: discovery('Folding field camera', 0.54, 0.44, 0.48, 'small'),
  toyEngine: discovery('Lina’s toy engine', 0.44, 0.31, 0.226, 'small'),
  moonveil: discovery('Moonveil planter', 0.55, 0.44, 0.55, 'small'),
  gardenRack: discovery('Garden tool rack', 1.08, 0.72, 0.16, 'wall'),
}
export type ObjectId = keyof typeof stock
export const furnishing = (kind: string): kind is ObjectId => Object.hasOwn(stock, kind)
export const props = (Object.keys(stock) as ObjectId[]).map((k) => {
  const { name, group, fit, w, d, h, levels } = stock[k]
  const tip =
    fit === 'wall'
      ? 'Aim at a wall or window'
      : fit === 'small'
        ? 'Aim at a worktop, shelf or floor'
        : fit === 'mat'
          ? 'Lay on a floor or level ground'
          : levels.length
            ? 'Supports tabletop objects'
            : 'Place on a floor or level ground'
  return [k, name, group, tip + ' • ' + [w, d, h].join(' × ') + ' m'] as const
})
export const roomTools = [
  [
    'retreat',
    'Furnished retreat',
    'Assembly',
    '12 × 12 m • Lake house with living, dining and sleeping areas',
  ],
  ['observatory', 'Observatory', 'Assembly', '8 × 8 m • Glazed field laboratory and observation station'],
  ['workshop', 'Workshop', 'Assembly', '8 × 8 m • Machinery, storage and tool benches'],
] as const
export type Room = (typeof roomTools)[number][0]
export const isRoom = (k: string): k is Room => roomTools.some(([name]) => name === k)
