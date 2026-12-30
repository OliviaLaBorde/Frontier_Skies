// Shared profiles keep the upper silhouette and bare trunk length consistent
// when the forest transitions from individual branches to distant cards.
export const crowns = [
  { depth: 0.81, width: 1, droop: 0.48 }, // Full spruce
  { depth: 0.46, width: 1.05, droop: 0.13 }, // High, open pine
  { depth: 0.89, width: 0.68, droop: 0.68 }, // Narrow weeping fir
  { depth: 0.68, width: 0.98, droop: 0.26 }, // Broad, tiered crown
]
export function branchReach(kind: number, t: number) {
  if (kind === 1) return 0.018 + 0.207 * Math.pow(Math.sin(t * 2.96), 0.56)
  const tiers = kind === 3 ? 0.81 + 0.19 * Math.cos(33 * t) : 1
  return (0.021 + 0.187 * Math.pow(t, kind === 3 ? 0.42 : 0.69)) * crowns[kind].width * tiers
}
