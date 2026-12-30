import { black, charcoal, wood, ivory, linen, umber, silver, sides, type Studio } from './studio'

export function home(s: Studio) {
  const { k, w, h, d, a, box, rod, can, pad, timber, lining, fabric, legs, feet, drawer, finish } = s
  if (k === 'sofa' || k === 'loveseat' || k === 'lounge') {
    const n = k === 'sofa' ? 3 : k === 'loveseat' ? 2 : 1
    const width = (w - 0.316) / n
    feet(w / 2 - 0.15, 0.35, 0.18, 0.031, umber, 0.025)
    box(0, 0.18, 0, w - 0.06, 0.125, 0.87, timber)
    pad(0, 0.286, 0, w - 0.03, 0.16, 0.926, fabric)
    pad(0, 0.583, 0.365, w - 0.055, 0.63, 0.2, fabric, 0.025)
    for (const b of sides) pad(b * (w / 2 - 0.082), 0.447, 0, 0.164, 0.431, 0.951, fabric, 0.018)
    for (let i = 0; i < n; i++) {
      const x = (i - (n - 1) / 2) * width
      pad(x, 0.399, -0.092, width - 0.012, 0.186, 0.777, lining)
      pad(x, 0.671, 0.225, width - 0.018, 0.47, 0.189, lining, 0.051)
      rod([x - width * 0.34, 0.392, -0.479], [x + width * 0.34, 0.392, -0.479], 0.003, ivory)
      for (const j of sides) can(x + j * width * 0.21, 0.491, -0.15, 0.012, 0.006, linen)
    }
    if (n > 1) {
      const x = 0.35 - w / 2
      pad(x, 0.627, 0.001, 0.36, 0.35, 0.165, finish(0xb96434, 0.56, true), 0.045)
      for (const q of sides) {
        const z = -0.087 + q * 0.007
        rod([x - 0.119, 0.607 + q * 0.028, z], [x + 0.119, 0.607 + q * 0.028, z], 0.005, a)
      }
    }
  } else if (k === 'pouf') {
    pad(0, 0.185, 0, w - 0.01, 0.35, d - 0.01, fabric)
    pad(0, 0.343, 0, w, 0.115, d, lining)
    for (const b of sides) box(b * 0.214, 0.243, -0.3, 0.034, 0.153, 0.014, umber)
  } else if (k === 'bed' || k === 'single' || k === 'bunk') {
    const bunk = k === 'bunk'
    legs(w / 2 - 0.066, d / 2 - 0.064, bunk ? h : 0.24, bunk ? charcoal : timber)
    if (!bunk) {
      box(0, h * 0.5, d / 2 - 0.052, w, h, 0.102, timber)
      pad(0, h - 0.32, d / 2 - 0.122, w - 0.09, 0.51, 0.106, fabric)
    }
    for (const y of bunk ? [0.225, 1.39] : [0.242]) {
      box(0, y, 0, w, 0.126, d - 0.04, bunk ? charcoal : timber)
      pad(0, y + 0.157, -0.035, w - 0.048, 0.22, d - 0.154, ivory)
      pad(0, y + 0.252, -0.297, w - 0.012, 0.186, d - 0.66, finish(0x738486, 0.56))
      pad(0, y + 0.299, -0.733, w, 0.148, 0.54, finish(0xb3603e, 0.56, true))
      for (const j of [-1, 0, 1])
        box(0, y + 0.374, -0.745 + j * 0.06, w - 0.105, 0.006, 0.018, j === 0 ? a : ivory)
      for (const b of k === 'bed' ? sides : [0])
        pad(b * 0.426, y + 0.337, 0.657, w * 0.43 + (k === 'bed' ? 0 : 0.3), 0.17, 0.43, lining, 0.025)
    }
    if (bunk) {
      for (const i of sides) {
        for (const t of [1.84, 2]) rod([i * 0.475, t, -0.43], [i * 0.475, t, 1.032], 0.02, silver)
        rod([i * 0.475, 1.38, -0.43], [i * 0.475, 2, -0.43], 0.022, charcoal)
        box(i * 0.201, 1, -1.067, 0.041, 2, 0.047, charcoal)
      }
      for (let j = 1; j <= 7; j++) box(0, j * 0.248, -1.067, 0.404, 0.04, 0.05, j === 6 ? a : silver)
    }
  } else if (k === 'chair' || k === 'stool') {
    const y = k === 'chair' ? 0.45 : h
    feet(0.147, 0.149, y - 0.04, 0.019, timber, 0.033)
    pad(0, y - 0.038, -0.019, w, 0.076, d - 0.045, fabric)
    for (const b of sides) {
      rod([b * 0.15, 0.171, 0.15], [b * 0.15, 0.171, -0.15], 0.011, black)
      if (k === 'chair') rod([b * 0.165, 0.34, 0.184], [b * 0.19, h - 0.02, 0.249], 0.022, timber)
    }
    if (k === 'chair') pad(0, 0.753, 0.21, w, 0.234, 0.086, lining, 0.016)
    else rod([-0.15, 0.171, -0.15], [0.15, 0.171, -0.15], 0.014, silver)
  } else if (k === 'roundTable' || k === 'sideTable') {
    const r = w / 2
    can(0, 0.018, 0, r * 0.66, 0.036, black, r * 0.55, 28)
    can(0, h * 0.5, 0, 0.057, h - 0.03, umber, 0.04)
    can(0, h - 0.044, 0, r * 0.96, 0.034, black, r * 0.985, 32)
    can(0, h - 0.019, 0, r, 0.038, timber, r, 36)
  } else if (k === 'bookshelf' || k === 'shoeRack') {
    const shelves = k === 'bookshelf' ? [0.09, 0.47, 0.85, 1.23, 1.61, 2] : [0.07, 0.29, 0.52]
    for (const y of shelves) box(0, y - 0.022, 0, w, 0.044, d, timber)
    for (const i of sides) box(i * (w / 2 - 0.023), h / 2, 0, 0.046, h, d, timber)
    if (k === 'bookshelf') box(0, h * 0.5, d / 2 - 0.013, w - 0.096, h - 0.05, 0.026, finish(umber, 9, true))
  } else if (k === 'wardrobe' || k === 'credenza' || k === 'nightstand') {
    legs(w / 2 - 0.071, d / 2 - 0.067, 0.14, black)
    box(0, h / 2 + 0.024, 0, w - 0.025, h - 0.094, d - 0.052, black)
    box(0, h - 0.019, 0, w, 0.038, d, timber)
    for (const i of sides) box(i * (w / 2 - 0.016), h / 2 + 0.025, 0, 0.032, h - 0.106, d, timber)
    if (k === 'nightstand')
      for (let i = 0; i < 2; i++) drawer(0, 0.204 + i * 0.21, -d / 2 + 0.016, w - 0.075, 0.21, timber)
    else {
      const n = k === 'wardrobe' ? 2 : 4
      const W = (w - 0.074) / n
      for (let i = 0; i < n; i++) {
        const x = (i - (n - 1) / 2) * W
        box(x, h / 2 + 0.021, -d / 2 + 0.02, W - 0.01, h - 0.136, 0.04, timber)
        box(x + (i % 2 ? -1 : 1) * (W / 2 - 0.065), h * 0.56, -d / 2 - 0.009, 0.022, h * 0.215, 0.025, black)
        if (n === 4)
          for (let j = 0; j < 9; j++)
            box(x - 0.18 + j * 0.044, 0.36, -d / 2 - 0.002, 0.012, 0.56, 0.013, umber)
      }
    }
  } else {
    const low = k === 'coffee' || k === 'settle'
    if (k === 'settle') {
      legs(0.65, 0.15, 0.39, timber)
      pad(0, 0.422, 0, w, 0.116, d, fabric)
    } else {
      box(0, h - 0.027, 0, w, 0.054, d, timber)
      if (k === 'writingDesk') {
        box(0.498, 0.388, 0, 0.455, 0.702, 0.668, black)
        for (let j = 0; j < 3; j++) drawer(0.498, 0.17 + j * 0.22, -0.34, 0.422, 0.217, timber)
      }
    }
    if (k === 'coffee') box(0, 0.137, 0, w - 0.206, 0.027, d - 0.18, finish(umber, 9, true))
    for (const b of sides) {
      const x = b * (w / 2 - 0.125)
      for (const j of sides) box(x, h / 2 - 0.017, j * (d / 2 - 0.071), 0.049, h - 0.058, 0.051, charcoal)
      box(x, 0.038, 0, 0.051, 0.051, d - 0.1, charcoal)
      if (!low) box(0, h - 0.087, b * (d / 2 - 0.071), w - 0.228, 0.068, 0.048, wood, 8)
    }
  }
}
