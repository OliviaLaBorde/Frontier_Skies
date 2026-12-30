import { ground, slope, type Region } from '../world/field.ts'
import { hash } from '../world/noise.ts'
import type { XYZ, Block } from '../build/parts.ts'

const locations = [
  [
    'arches',
    'Greywater Arches',
    'Ruins',
    -115,
    -440,
    'Azurite',
    0x46c4fc,
    'The missing span once carried water to a settlement on the south bank. A capped iron pipe still follows the crest.',
  ],
  [
    'array',
    'Horizon Array',
    'Relay station',
    825,
    -106,
    'Amber calcite',
    0xffbc4b,
    'The dish points beyond the western ridge. The receiver is silent, but the mast still has power.',
  ],
  [
    'kiln',
    'Bracken Works',
    'Refinery',
    -713,
    -849,
    'Malachite',
    0x50e49b,
    'Fern roots split the old retort foundations. The tanks and furnace mark the last shift of the survey crews.',
  ],
  [
    'gate',
    'The Needle’s Eye',
    'Rock bridge',
    -830,
    32,
    'Amethyst',
    0xc087ff,
    'An ancient band of softer rock weathered out between two columns. Wind resonates beneath the remaining span.',
  ],
  [
    'spire',
    'Glass Crown',
    'High crags',
    224,
    1436,
    'Smoky quartz',
    0xddeaff,
    'Ice wedges have opened long fractures through this basalt ridge. Clear quartz lines the youngest seams.',
  ],
  [
    'light',
    'Skerry Light',
    'Navigation tower',
    965,
    -704,
    'Rose quartz',
    0xff8c99,
    'A lattice tower still marks the crossing above the eastern tarn. Its signal once guided pilots home through cloud.',
  ],
] as const
export type Site = XYZ & {
  id: (typeof locations)[number][0]
  name: string
  type: string
  note: string
  lamp?: XYZ
  sample: XYZ
  stone: string
  color: number
  boxes: Block[]
  radius: number
}
export function locate(region: Region): Site[] {
  const { heights } = region
  const seed = region.formation?.seeds.landmarks ?? region.seed
  const sites: Site[] = []
  for (const [index, [id, name, type, cx, cz, stone, color, note]] of locations.entries()) {
    const high = id === 'spire',
      shore = id === 'arches' || id === 'light'
    const bridge = id === 'gate'
    const scan = bridge ? [-24, -16, -8, 0, 8, 16, 24] : [-14, 0, 14]
    const radius = id === 'arches' ? 34 : high || id === 'gate' ? 27 : 22
    let best = Infinity,
      found: XYZ | undefined = region.formation?.sites[index]
    // Favour a dry, accessible bench near the authored biome anchor. Use a fixed search order for deterministic ties.
    if (!region.formation)
      for (let i = -26; i <= 26; i++)
        for (let j = -26; j <= 26; j++) {
          const x = cx + i * 6,
            z = cz + j * 6,
            y = ground(heights, x, z)
          if (
            y < 4 ||
            Math.hypot(x + 236, z + 628) < 142 ||
            Math.hypot(x - 771, z + 162) < 64 ||
            Math.hypot(x + 646, z + 815) < 64
          )
            continue
          const grade = slope(heights, x, z)
          let score =
            0.39 * Math.hypot(i, j) + grade * (high ? 7 : 29) + (hash(x, z, seed) / 4294967296) * 1.9
          if (bridge) score = Math.hypot(i, j) * 0.2 + Math.abs(y - 148) * 0.06 + grade * 8
          if (high) score -= y * 0.021
          if (shore) score += Math.abs(y - 9) * 0.29
          if (score >= best) continue
          let uneven = 0
          for (const dx of scan)
            for (const dz of bridge ? scan : [-12, 0, 12]) {
              const h = ground(heights, x + dx, z + dz)
              uneven = Math.max(uneven, Math.abs(h - y) + (h < 1 ? 35 : 0))
            }
          score += uneven * (high ? 0.05 : bridge ? 1 : 0.29)
          if (score >= best) continue
          best = score
          found = { x, y, z }
        }
    if (!found) continue
    const { x, z } = found
    let sample = { x, y: 0, z: z - 15 },
      rank = Infinity
    // Search a wider apron at the steep sites. Check the entire rock bed,
    // not only its centre, and keep an approach lane clear of the main masses.
    const alpine = high || id === 'gate'
    for (const r of alpine ? [20, 24, 28, 32, 36] : [17, 19]) {
      for (let turn = -12; turn < 12; turn++) {
        const a = (turn * Math.PI) / 12,
          dx = Math.sin(a) * r,
          dz = -Math.cos(a) * r
        if (Math.abs(dz) < (alpine ? 16 : 11)) continue
        const u = x + dx,
          v = z + dz
        const y = ground(heights, u, v)
        let rough = 0
        for (const i of [-2, 2])
          for (const j of [-2, 2]) rough = Math.max(rough, Math.abs(ground(heights, u + i, v + j) - y))
        const cost =
          (y < 1 ? 1000 : 0) +
          rough * 6 +
          slope(heights, u, v) * 7 +
          Math.abs(turn) * 0.08 +
          Math.abs(y - found.y) * 0.05 +
          r * 0.036
        if (cost < rank) {
          sample = { x: u, y, z: v }
          rank = cost
        }
      }
    }
    sites.push({ ...found, id, name, type, note, sample, stone, color, radius, boxes: [] })
  }
  return sites
}
export function clearSites(region: Region, sites: Site[]) {
  const trees = region.trees
  let count = 0
  for (let i = 0; i < trees.length; i += 5) {
    const x = trees[i],
      z = trees[i + 2]
    if (
      sites.some(
        (s) =>
          (Math.abs(x - s.x) < s.radius && Math.hypot(x - s.x, z - s.z) < s.radius) ||
          Math.hypot(x - s.sample.x, z - s.sample.z) < 4.5,
      )
    )
      continue
    if (count !== i) trees.copyWithin(count, i, i + 5)
    count += 5
  }
  region.trees = trees.slice(0, count)
}
