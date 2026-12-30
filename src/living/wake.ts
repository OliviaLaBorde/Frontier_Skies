type Position = { x: number; y: number; z: number }

// Recent contacts stay transient. A discontinuity must not draw a line
// through a mountain after a reset, camera switch, or boarding transition.
export class Wake {
  readonly samples = Array<number>(32).fill(0)
  private clock = -1
  private flight = false
  step(t: number, p: Position, flight: boolean, active: boolean) {
    const a = this.samples
    if (
      !active ||
      flight !== this.flight ||
      Math.abs(t - this.clock) > 0.48 ||
      Math.hypot(p.x - a[0], p.y - a[1], p.z - a[2]) > (flight ? 32 : 7)
    ) {
      a.fill(0)
      this.clock = -1
    }
    this.flight = flight
    if (!active || (this.clock >= 0 && t - this.clock < 0.142)) return a
    this.clock = t
    a.copyWithin(4, 0, 28)
    a[0] = p.x
    a[1] = p.y
    a[2] = p.z
    a[3] = flight ? 6.3 : 1.16
    return a
  }
}
