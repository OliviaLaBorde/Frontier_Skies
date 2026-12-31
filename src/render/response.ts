// Use the same fixed-step simulation at every resolution. Only the scene
// buffer changes. Require sustained pressure and slow down repeated probes
// of a higher resolution to avoid oscillation at the display refresh rate.
const levels = [1, 0.87, 0.76, 0.68]
export class ResolutionBudget {
  private level = 0
  private pressure = 0
  private stable = 0
  private cooldown = 2
  private recovery = 10
  private probing = false
  private sum = 0
  private frames = 0
  private longest = 0
  get scale() {
    return levels[this.level]
  }
  reset() {
    this.interrupt()
    this.level = this.pressure = this.stable = 0
    this.cooldown = 2
    this.recovery = 10
    this.probing = false
  }
  interrupt() {
    this.sum = this.frames = this.longest = this.pressure = this.stable = 0
  }
  // Ignore one outlier per window. A mesh upload or a save should not
  // lower resolution, but sustained GPU pressure still fills the window.
  frame(ms: number, cap: number, active: boolean, changedView = true) {
    if (!active || ms <= 0 || ms >= 750) {
      this.interrupt()
      return
    }
    this.frames++
    this.sum += ms
    this.longest = Math.max(this.longest, ms)
    if (this.sum < 480 || this.frames < 3) return
    const next = this.sample((this.sum - this.longest) / 1000, this.frames - 1, cap, changedView)
    this.sum = this.frames = this.longest = 0
    return next
  }
  sample(seconds: number, frames: number, cap = 0, changedView = true) {
    if (seconds <= 0 || frames < 1) return
    if (this.cooldown > 0) {
      this.cooldown -= seconds
      return
    }
    const ms = (seconds * 1000) / frames
    // Intentional frame pacing at 30/45 fps isn't rendering pressure.
    const target = 1000 / (cap || 60)
    this.pressure = ms > Math.max(18.8, target * 1.13) ? this.pressure + seconds : 0
    this.stable = ms < Math.max(17.35, target * 1.06) ? this.stable + seconds : 0
    const wait = changedView ? this.recovery : Math.min(90, this.recovery * 4)
    if (this.pressure >= 1.2 && this.level < levels.length - 1) {
      this.level++
      if (this.probing) this.recovery = Math.min(90, this.recovery * 2)
      this.probing = false
    } else if (this.stable >= wait && this.level > 0) {
      this.level--
      this.probing = true
    } else return
    this.cooldown = 1
    this.pressure = this.stable = 0
    return this.scale
  }
}
