// The order maps to outpost.frag, while persistent records use named finishes.
export const surfaces = [
  ['original', 'Factory', 0xd7dbd5],
  ['aluminium', 'Brushed alloy', 0xadbcc2],
  ['steel', 'Painted steel', 0x52687b],
  ['ribbed', 'Corrugated', 0x45525d],
  ['concrete', 'Reinforced', 0x92918a],
  ['cast', 'Fair-faced', 0xc8c3b7],
  ['cedar', 'Natural cedar', 0xc88650],
  ['walnut', 'Dark timber', 0x70432b],
  ['stone', 'Fieldstone', 0x918778],
  ['composite', 'Composite', 0xe2e4df],
  ['grate', 'Grating', 0x667581],
  ['rubber', 'Rubber', 0x394049],
  ['tile', 'Ceramic', 0xcad4cc],
] as const
export type Surface = (typeof surfaces)[number][0]
export const tints = [
  ['Natural', 0xffffff],
  ['Chalk', 0xfff0d8],
  ['Slate', 0x809aa9],
  ['Pine', 0x779681],
  ['Oxide', 0xd67a57],
  ['Carbon', 0x484952],
] as const
export type Style = { outer?: Surface; inner?: Surface; tint?: number; smoked?: boolean }
export function validStyle(s: Style) {
  return (
    [s.outer, s.inner].every((id) => id === undefined || surfaces.some(([key]) => key === id)) &&
    (s.tint === undefined || (Number.isInteger(s.tint) && s.tint >= 0 && s.tint < tints.length)) &&
    (s.smoked === undefined || typeof s.smoked === 'boolean')
  )
}
export function swatch(s: Style, inside = false, fallback: Surface = 'original') {
  const name = (inside ? s.inner : s.outer) ?? fallback
  const index = surfaces.findIndex(([k]) => k === name)
  const rgb = surfaces[index][2],
    tint = tints[s.tint ?? 0][1]
  const channel = (i: number) => Math.round((((rgb >> i) & 255) * ((tint >> i) & 255)) / 255)
  return { color: (channel(16) << 16) | (channel(8) << 8) | channel(0), code: index ? 2 + index : 0 }
}
export function styled<T extends object>(p: T, s: Style): T & Style {
  const { outer, inner, tint, smoked } = s
  return { ...p, outer, inner, tint, smoked }
}
