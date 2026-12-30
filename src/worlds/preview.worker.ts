import { selection, type Terrain } from './definition.ts'
import { generate } from '../world/generate.ts'
import { chart } from './chart.ts'
self.onmessage = async ({ data }: { data: Terrain }) => {
  try {
    const { seed, floating, recipe } = selection(data)
    const map = await chart(generate(seed, floating, recipe))
    self.postMessage({ map })
  } catch (e) {
    self.postMessage({ error: e instanceof Error ? e.message : 'Preview failed' })
  }
}
