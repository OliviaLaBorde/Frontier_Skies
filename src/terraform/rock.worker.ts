import type { Section } from './mine'
import { meshSection } from './volume'
self.onmessage = ({ data }: MessageEvent<Array<[number, Section | undefined]>>) => {
  const buffers: ArrayBuffer[] = []
  const result = data.map(([id, section]) => {
    const mesh = section ? meshSection(section) : undefined
    if (mesh) buffers.push(mesh.positions.buffer, mesh.indices.buffer, mesh.normals.buffer)
    return [id, mesh]
  })
  self.postMessage(result, { transfer: buffers })
}
