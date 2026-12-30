import { generate } from './generate.ts'
self.onmessage = ({ data }: { data: number }) => {
  const region = generate(data)
  self.postMessage(region, {
    transfer: [region.relief.buffer, region.heights.buffer, region.cover.buffer, region.trees.buffer],
  })
}
