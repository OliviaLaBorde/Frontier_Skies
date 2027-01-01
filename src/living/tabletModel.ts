import type { Geometry } from '../render/geometry'
import { plate } from '../build/plate'
import type { Tablet } from './tablets'

// The long edge faces the aisle on each greenhouse bench. The read point
// sits just above the lettering, clear of the supporting surface.
export function drawTablet(g: Geometry, note: Tablet) {
  const { a, c, y } = note
  const side = note.site === 'glasshouse' ? Math.sign(a) : 0
  const gold = 0xf3af51,
    dark = 0x24404a,
    pale = 0xf1d3a3
  function detail(x: number, h: number, z: number, w: number, height: number, d: number, color: number) {
    const u = side ? a + side * z : a + x
    const v = side ? c - side * x : c + z
    plate(g, u, y + h, v, side ? d : w, height, side ? w : d, color, color === pale ? 0.704 : 0.775)
  }
  if (note.id === 'PV-A') {
    detail(0, -0.022, 0, 0.46, 0.014, 0.57, pale)
    detail(0, -0.013, 0, 0.46, 0.004, 0.011, 0xca9c6d)
    for (let i = 0; i < 7; i++)
      detail(-0.021, -0.009, 0.19 - i * 0.06, i === 6 ? 0.14 : 0.29 - (i % 3) * 0.044, 0.006, 0.012, dark)
    detail(0.153, -0.008, -0.188, 0.074, 0.008, 0.076, 0xb3442e)
    return
  }
  if (note.id === 'PV-B') {
    detail(0, -0.023, 0, 0.93, 0.014, 0.45, pale)
    for (const x of [-0.294, 0, 0.294]) {
      detail(x, -0.014, 0, 0.272, 0.007, 0.36, dark)
      detail(x, -0.009, 0.03, 0.22, 0.005, 0.235, 0x739693)
      detail(x + 0.06, -0.005, 0, 0.044, 0.005, 0.058, pale)
      for (const z of [-0.15, 0.164])
        for (let i = -2; i < 3; i++) detail(x + i * 0.049, -0.004, z, 0.018, 0.006, 0.013, pale)
    }
    return
  }
  if (note.id === '02-C') {
    // Two unpunched paper tickets, offset so both inspection tabs remain visible.
    for (const sign of [-1, 1]) {
      const z = sign * 0.1,
        x = sign * 0.048
      detail(x, -0.022, z, 0.47, 0.012, 0.176, pale)
      detail(x - 0.185, -0.014, z, 0.09, 0.006, 0.176, sign > 0 ? 0xac4529 : 0x207471)
      for (let i = 0; i < 3; i++)
        detail(x - 0.012, -0.014, z - 0.045 + 0.04 * i, 0.19 - i * 0.03, 0.006, 0.014, dark)
      for (let i = 0; i < 5; i++) detail(x + 0.14, -0.014, z - 0.066 + 0.033 * i, 0.009, 0.006, 0.017, dark)
      detail(x + 0.19, -0.014, z, 0.044, 0.006, 0.053, 0xac4529)
    }
    return
  }
  detail(0, -0.09, 0, 0.64, 0.1, 0.46, gold)
  detail(0, -0.036, 0, 0.59, 0.018, 0.4, dark)
  for (let i = 0; i < 5; i++)
    detail(-0.03, -0.022, -0.11 + i * 0.054, i === 4 ? 0.25 : 0.41, 0.01, 0.019, i === 4 ? gold : pale)
  for (let i = 0; i < 3; i++)
    detail(-0.19 + 0.07 * i, -0.062, -0.232, 0.045, 0.018, 0.011, i === 1 ? dark : 0x377a73)
}
