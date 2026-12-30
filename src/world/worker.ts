import { generate } from './generate.ts'
self.onmessage = ({ data }: { data: { seed: number; floating: boolean } }) => {
  const region = generate(data.seed, data.floating)
  self.postMessage(region, {
    transfer: [
      ...(region.keel ? [region.keel.buffer] : []),
      ...(region.habitats ? [region.habitats.data.buffer] : []),
      region.relief.buffer,
      region.heights.buffer,
      region.cover.buffer,
      region.trees.buffer,
    ],
  })
}
