import processorUrl from './capture.worklet.ts?worker&url'

// A 32-bit float WAV preserves quiet channels without normalizing the mix.
export function stereoFile(samples: Float32Array, rate: number) {
  const header = new DataView(new ArrayBuffer(44))
  const tag = (at: number, s: string) => {
    for (let i = 0; i < s.length; i++) header.setUint8(at + i, s.charCodeAt(i))
  }
  tag(0, 'RIFF')
  header.setUint32(4, 36 + samples.byteLength, true)
  tag(8, 'WAVEfmt ')
  header.setUint32(16, 16, true)
  header.setUint16(20, 3, true) // IEEE float
  header.setUint16(22, 2, true)
  header.setUint32(24, rate, true)
  header.setUint32(28, rate * 8, true)
  header.setUint16(32, 8, true)
  header.setUint16(34, 32, true)
  tag(36, 'data')
  header.setUint32(40, samples.byteLength, true)
  return new Blob([header, samples as Float32Array<ArrayBuffer>], { type: 'audio/wav' })
}

let ready: Promise<void> | undefined
export async function capture(master: AudioNode) {
  const ctx = master.context
  ready ??= ctx.audioWorklet.addModule(processorUrl).catch((error) => {
    ready = undefined
    throw error
  })
  await ready
  const tap = new AudioWorkletNode(ctx, 'mixer-take', {
    numberOfOutputs: 0,
    channelCount: 2,
    channelCountMode: 'explicit',
  })
  try {
    const samples = await new Promise<Float32Array>((resolve, reject) => {
      tap.port.onmessage = (e) => resolve(e.data)
      tap.onprocessorerror = () => reject(new Error('Audio capture failed'))
      master.connect(tap)
    })
    return stereoFile(samples, ctx.sampleRate)
  } finally {
    master.disconnect(tap)
    tap.port.close()
  }
}
