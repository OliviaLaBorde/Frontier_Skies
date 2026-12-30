import { ground } from './field.ts'
import { Mine } from '../terraform/mine.ts'
import type { Bench } from './formation.ts'
import { clamp, noise } from './noise.ts'

// Generate the stone voids against a pristine height field. The save contains
// only changed bricks and explicit zero bricks where a player filled a void.
export function vaults(h: Float32Array, portals: Bench[], seed: number) {
  const base = new Mine(h),
    n = noise(seed + 470)
  for (const [index, p] of portals.entries()) {
    const cave = index === 1
    let lastX = Infinity,
      lastZ = Infinity,
      surface = 0,
      scale = 1
    const gradient = { slope2: 0 }
    base.modify(p, { x: 15, y: 16, z: 45 }, (i, j, k) => {
      const z = k * 0.5 - p.z,
        x = i * 0.5 - p.x,
        y = j * 0.5 - p.y
      const f = n(x / 4, z / 6) * 0.72 + n(y / 3 + 2, z / 4) * 0.43
      const width = cave ? 6 + 3 * Math.sin((z + 14) * 0.13) : 9
      const lateral = x + (cave ? 2.8 : 1.1) * Math.sin(z * 0.17)
      const arc =
        width -
        Math.hypot(lateral, (y - (cave ? 1.4 : 3.8) + x * 0.23) * 0.85) +
        f +
        0.54 * n(y / 2.6, z / 3) +
        0.7 * n(y / 8, x / 5)
      // Keep a walkable core even when the narrowest bend coincides with rough stone.
      const passage = Math.max(arc, 2.7 - Math.hypot(x, y - 1.5))
      const cut = cave
        ? Math.min(passage, 17 - z + 2 * f, y + 2 + f * 0.28)
        : Math.min(arc, y + 0.23, 22 - Math.abs(z) + f)
      // Round the steep transition from the outer cliff to the cut.
      // Only the contact band is softened. Keep the walking surface flat.
      if (cut <= -1 || cut >= 1 || y < 1) return Math.round(clamp(127.5 * (1 + cut), 0, 255))
      if (i !== lastX || k !== lastZ) {
        lastX = i
        lastZ = k
        surface = ground(h, i * 0.5, k * 0.5, gradient)
        scale = 1 / Math.sqrt(1 + gradient.slope2)
      }
      const wall = (j * 0.5 - surface) * scale
      const lip = Math.max(0, 1 - Math.abs(wall - cut) / 1.6)
      const density = Math.max(wall, cut) + 0.4 * lip * lip
      return Math.round(clamp(127.5 * (1 + density), 0, 255))
    })
  }
  base.finish()
  return base.snapshot()
}
export function differential(mine: Mine, base: Map<number, Uint8Array>) {
  const edits = mine.snapshot()
  for (const [id, block] of base) {
    const active = edits.get(id)
    if (!active) edits.set(id, new Uint8Array(block.length))
    else if (active.every((v, i) => v === block[i])) edits.delete(id)
  }
  return edits
}
export function compose(base: Map<number, Uint8Array>, edits: unknown) {
  if (!(edits instanceof Map)) throw Error('Invalid rock changes')
  const combined = structuredClone(base)
  for (const [id, brick] of edits) {
    if (base.has(id) && brick instanceof Uint8Array && brick.length === 4096 && !brick.some(Boolean))
      combined.delete(id)
    else combined.set(id, brick)
  }
  return combined
}
