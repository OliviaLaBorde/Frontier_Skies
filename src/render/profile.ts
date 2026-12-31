import type { AbstractEngine } from '@babylonjs/core/Engines/abstractEngine'

export type Frame = {
  ms: number
  cpu: number
  sim: number
  tools: number
  terrain: number
  plants: number
  build: number
  air: number
  render: number
  hudAudio: number
  gpu: number | null
  input: number | null
  ticks: number
  debt: number
  dropped: number
  tiles: number
  vegetation: boolean
  meshing: boolean
  draws: number
  meshes: number
  triangles: number
  width: number
  height: number
}

export function pacing(intervals: number[]) {
  const times = intervals.filter((t) => Number.isFinite(t) && t > 0).sort((a, b) => a - b)
  const n = times.length
  if (!n) return
  const mean = times.reduce((a, b) => a + b, 0) / n
  const tail = times.slice(-Math.ceil(n / 100))
  return {
    n,
    mean,
    fps: 1000 / mean,
    low: (1000 * tail.length) / tail.reduce((a, b) => a + b, 0),
    p95: times[Math.ceil(n * 0.95) - 1],
    worst: times[n - 1],
    hitches: times.filter((t) => t > 50).length,
  }
}

// Only collect while requested. Query results arrive asynchronously and can
// span multiple frames. Never count a stale value as another measurement.
export class FrameProfile {
  private engine: AbstractEngine
  private rows: Frame[] = []
  private cursor = 0
  private start = 0
  private last = 0
  private pending = 0
  private steps = 0
  private gpuCount = 0
  private timer = false
  private costs = { sim: 0, tools: 0, terrain: 0, plants: 0, build: 0, air: 0, render: 0, hudAudio: 0 }
  active = false
  constructor(engine: AbstractEngine) {
    this.engine = engine
  }

  enable(on: boolean) {
    if (this.active === on) return
    this.active = on
    this.clear()
    if (this.engine.getCaps().timerQuery) {
      this.engine.captureGPUFrameTime(on)
      this.timer = on
      this.gpuCount = this.engine.getGPUFrameTimeCounter().count
    }
  }
  clear() {
    this.rows.length = this.cursor = this.pending = 0
  }
  history() {
    return this.rows.slice(this.cursor).concat(this.rows.slice(0, this.cursor))
  }
  input(time: number) {
    if (this.active && !this.pending) this.pending = time
  }
  begin(now: number) {
    this.start = this.last = now
    this.steps = 0
  }
  step() {
    this.steps++
  }
  mark(part: keyof typeof this.costs, accumulate = false) {
    const now = performance.now()
    this.costs[part] = (accumulate ? this.costs[part] : 0) + now - this.last
    this.last = now
  }
  end(
    ms: number,
    tiles: number,
    vegetation: boolean,
    meshing: boolean,
    draws: number,
    meshes: number,
    triangles: number,
    debt = 0,
    dropped = 0,
  ) {
    let gpu = null
    if (this.timer) {
      const query = this.engine.getGPUFrameTimeCounter()
      if (query.count > this.gpuCount && query.current > 0) gpu = query.current / 1e6
      this.gpuCount = query.count
    }
    // Earliest movement keydown to end of the render call after a physics tick.
    // This excludes the compositor, presentation queue and display.
    const input =
      this.pending && this.steps ? Math.max(0, this.last - this.costs.hudAudio - this.pending) : null
    if (input !== null) this.pending = 0
    this.rows[this.cursor] = {
      ms,
      ...this.costs,
      cpu: this.last - this.start,
      gpu,
      input,
      ticks: this.steps,
      debt,
      dropped,
      tiles,
      vegetation,
      meshing,
      draws,
      meshes,
      triangles,
      width: this.engine.getRenderWidth(),
      height: this.engine.getRenderHeight(),
    }
    this.cursor = (this.cursor + 1) % 240
  }
}
