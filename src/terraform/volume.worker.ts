import { excavate, type Bore } from './volume'
self.onmessage = ({ data }: MessageEvent<Bore>) => {
  const start = performance.now()
  try {
    const result = excavate(data)
    self.postMessage(
      { ...result, ms: performance.now() - start },
      { transfer: [result.indices.buffer, result.positions.buffer, result.normals.buffer] },
    )
  } catch (err) {
    self.postMessage({ error: String(err) })
  }
}
