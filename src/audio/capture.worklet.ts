// The audio thread receives only the game's stereo master. Preallocate
// one bounded take, then transfer the complete buffer off the audio thread.
declare const sampleRate: number
declare class AudioWorkletProcessor {
  readonly port: MessagePort
}
declare function registerProcessor(name: string, processor: typeof AudioWorkletProcessor): void

class MixerTake extends AudioWorkletProcessor {
  private samples = new Float32Array(sampleRate * 2 * 10)
  private cursor = 0
  process(inputs: Float32Array[][]) {
    const [left, right = left] = inputs[0]
    if (!left) return true
    for (let i = 0; i < left.length && this.cursor < this.samples.length; i++) {
      this.samples[this.cursor++] = left[i]
      this.samples[this.cursor++] = right[i]
    }
    if (this.cursor < this.samples.length) return true
    this.port.postMessage(this.samples, [this.samples.buffer])
    return false
  }
}
registerProcessor('mixer-take', MixerTake)
export {}
