export const DT = 1 / 90
const tick = DT * 1000
const maxSteps = 24
const maxDebt = 500
const suspension = 750

// Milliseconds share performance.now()'s time origin with DOM input.
// Keep the fraction of a tick separate from whole ticks still owed.
export class SimulationClock {
  private last = 0
  private running = false
  private initialized = false
  interval = 0
  private pending = 0
  steps = 0
  ms = 0
  dropped = 0

  suspend() {
    this.initialized = false
    this.interval = 0
    this.running = false
    this.pending = Math.min(this.pending, tick - 1e-6)
  }
  begin(now: number, paused = false) {
    const elapsed = Math.max(0, now - this.last)
    this.interval = this.initialized ? elapsed : 0
    this.initialized = true
    this.last = now
    this.steps = this.dropped = 0
    this.ms = this.running && !paused ? elapsed : 0
    this.running = !paused
    if (paused || this.interrupted) {
      // Tab suspension or a debugger break must never replay a long flight.
      this.dropped = this.ms + this.debt
      this.pending = Math.min(this.pending, tick - 1e-6)
      return
    }
    this.pending += this.ms
    this.dropped = Math.max(0, this.pending - maxDebt)
    this.pending -= this.dropped
  }
  // Give ordinary frames their ticks even on a busy CPU. Beyond that,
  // bound both the tick count and CPU time spent draining a backlog.
  next(now: () => number = performanceNow) {
    if (this.pending + 1e-7 < tick || this.steps >= maxSteps) return false
    if (this.steps >= 9 && now() - this.last >= 8) return false
    this.pending = Math.max(0, this.pending - tick)
    this.steps++
    return true
  }
  get time() {
    return this.last - this.pending
  }
  get debt() {
    return Math.floor((this.pending + 1e-7) / tick) * tick
  }
  get alpha() {
    return Math.min(1, this.pending / tick)
  }
  get interrupted() {
    return this.ms >= suspension
  }
  get effectSeconds() {
    return this.interrupted ? 0 : Math.min(0.1, this.ms / 1000)
  }
}
const performanceNow = () => performance.now()
