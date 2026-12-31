// Live buttons drive immediate UI. Physics sees transitions at the end
// of each fixed interval, including the ticks recovered after a stall.
export class TickInput {
  readonly held = new Set<string>()
  private simulated = new Set<string>()
  private events: { code: string; down: boolean; time: number }[] = []
  private pressed = new Set<string>()
  jump = false
  private readonly movement: (time: number) => void
  constructor(movement: (time: number) => void) {
    this.movement = movement
  }
  clear(keepSurvey = false) {
    const survey = keepSurvey && this.held.has('KeyB')
    this.held.clear()
    this.simulated.clear()
    this.events.length = 0
    this.jump = false
    if (survey) this.held.add('KeyB')
  }
  change(code: string, down: boolean, time: number) {
    if (this.held.has(code) === down) return
    if (down) this.held.add(code)
    else this.held.delete(code)
    this.events.push({ code, down, time })
  }
  sample(end: number) {
    this.jump = false
    this.pressed.clear()
    let n = 0
    while (n < this.events.length) {
      const e = this.events[n]
      if (e.time > end) break
      if (e.down) {
        this.simulated.add(e.code)
        this.pressed.add(e.code)
        if (e.code === 'Space') this.jump = true
        if (/^Key[WASD]$/.test(e.code)) this.movement(e.time)
      } else {
        this.simulated.delete(e.code)
      }
      n++
    }
    if (n) this.events.splice(0, n)
    // A tap shorter than one tick still has one step of movement.
    for (const code of this.pressed)
      if (!this.simulated.has(code)) {
        const tap = new Set(this.simulated)
        for (const c of this.pressed) tap.add(c)
        return tap
      }
    return this.simulated
  }
}
