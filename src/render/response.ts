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
  get scale() {
    return levels[this.level]
  }
  reset() {
    this.level = this.pressure = this.stable = 0
    this.cooldown = 2
    this.recovery = 10
    this.probing = false
  }
  sample(seconds: number, frames: number, cap = 0) {
    if (seconds <= 0 || frames < 1) return
    if (this.cooldown > 0) {
      this.cooldown -= seconds
      return
    }
    const ms = (seconds * 1000) / frames
    // Intentional frame pacing at 30/45 fps isn't rendering pressure.
    const target = 1000 / (cap || 60)
    this.pressure = ms > Math.max(20.5, target * 1.18) ? this.pressure + seconds : 0
    this.stable = ms < Math.max(17.35, target * 1.06) ? this.stable + seconds : 0
    if (this.pressure >= 1.2 && this.level < levels.length - 1) {
      this.level++
      if (this.probing) this.recovery = Math.min(90, this.recovery * 2)
      this.probing = false
    } else if (this.stable >= this.recovery && this.level > 0) {
      this.level--
      this.probing = true
    } else return
    this.cooldown = 1
    this.pressure = this.stable = 0
    return this.scale
  }
}
