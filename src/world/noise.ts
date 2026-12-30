export const mix = (a: number, b: number, t: number) => a + (b - a) * t
export const clamp = (x: number, a = 0, b = 1) => Math.min(b, Math.max(a, x))
export function smooth(a: number, b: number, x: number) {
  const t = clamp((x - a) / (b - a))
  return t * t * (3 - 2 * t)
}
export function hash(x: number, z: number, seed: number) {
  let n = Math.imul(x, 1597334677) ^ Math.imul(z, 3812015801) ^ seed
  n = Math.imul(n ^ (n >>> 16), 0x7feb352d)
  n = Math.imul(n ^ (n >>> 15), 0x846ca68b)
  return (n ^ (n >>> 16)) >>> 0
}
export function random(seed: number) {
  let i = 0
  return () => hash(++i, 0, seed) / 4294967296
}

// Gradient noise with a seeded permutation table. No shared mutable random stream.
export function noise(seed: number) {
  const rng = random(seed)
  const p = new Uint8Array(512)
  const gx = new Float32Array(256),
    gz = new Float32Array(256)
  for (let i = 0; i < 256; i++) {
    p[i] = i
    const angle = rng() * 2 * Math.PI
    gx[i] = Math.cos(angle)
    gz[i] = Math.sin(angle)
  }
  for (let i = 255; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1))
    ;[p[i], p[j]] = [p[j], p[i]]
  }
  p.set(p.subarray(0, 256), 256)
  return (x: number, z: number) => {
    const ix = Math.floor(x),
      iz = Math.floor(z)
    const a = p[ix & 255] + (iz & 255),
      b = p[(ix + 1) & 255] + (iz & 255)
    const u = x - ix,
      v = z - iz,
      s = u * u * (3 - 2 * u),
      t = v * v * (3 - 2 * v)
    const l = p[a],
      r = p[b],
      h = p[a + 1],
      k = p[b + 1]
    return (
      1.68 *
      mix(
        mix(gx[l] * u + gz[l] * v, gx[r] * (u - 1) + gz[r] * v, s),
        mix(gx[h] * u + gz[h] * (v - 1), gx[k] * (u - 1) + gz[k] * (v - 1), s),
        t,
      )
    )
  }
}
