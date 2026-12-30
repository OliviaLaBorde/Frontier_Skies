import { shade } from './generate.ts'
import type { Region } from './field.ts'

// Keep one private copy of the static inputs. Transfer only the finished mask.
let region: Region
self.onmessage = ({ data }: { data: { region?: Region; sun: [number, number, number] } }) => {
  if (data.region) region = data.region
  shade(region, ...data.sun)
  const result = region.cover.slice()
  self.postMessage(result, { transfer: [result.buffer] })
}
