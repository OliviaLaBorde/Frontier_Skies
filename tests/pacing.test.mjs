import { test } from 'node:test'
import assert from 'node:assert/strict'
import { SimulationClock, DT } from '../src/sim/clock.ts'
import { TickInput } from '../src/sim/tickInput.ts'
import { Explorer } from '../src/sim/explorer.ts'
import { ResolutionBudget } from '../src/render/response.ts'

const close = (a, b) => assert.ok(Math.abs(a - b) < 1e-5, a + ' vs ' + b)

test('fixed travel and monotonic interpolated camera through 5 to 240 Hz and a stall', () => {
  for (const fps of [5, 30, 60, 90, 120, 144, 240]) {
    const p = new Explorer(new Float32Array())
    Object.assign(p, { x: 0, y: 600, z: 0, yaw: 0, pitch: 0, airborne: true, noClip: true })
    const clock = new SimulationClock()
    const probes = []
    const keys = new TickInput((time) => probes.push(time))
    const events = [
      [127.5, true],
      [2127.5, false],
    ]
    let ticks = 0,
      prev = 0,
      rendered = 0
    clock.begin(0)
    for (let i = 1; i <= 3 * fps; i++) {
      const now = (i * 1000) / fps
      if (fps !== 5 && now > 700 && now < 950) continue
      while (events.length && events[0][0] <= now) {
        const [time, down] = events.shift()
        keys.change('KeyW', down, time)
      }
      clock.begin(now)
      while (clock.next(() => now)) {
        prev = p.z
        p.step(keys.sample(clock.time), keys.jump)
        ticks++
      }
      assert.equal(clock.dropped, 0)
      const next = prev + (p.z - prev) * clock.alpha
      assert.ok(next >= rendered && next <= p.z)
      rendered = next
    }
    assert.deepEqual(probes, [127.5])
    assert.equal(ticks, 270)
    assert.ok(Math.abs(p.z - 84) < 0.005)
    close(clock.debt, 0)
    close(clock.alpha, 0)
  }
})

test('CPU limit preserves debt and tick cap bounds catch-up without extrapolating', () => {
  const c = new SimulationClock()
  c.begin(0)
  const advance = (now, cost) => {
    c.begin(now)
    while (c.next(() => now + cost)) {}
    return c.steps
  }
  assert.equal(advance(400, 9), 9)
  close(c.debt, 300)
  assert.equal(c.alpha, 1)
  assert.equal(advance(410, 0), 24)
  close(c.debt, 3 * DT * 1000)
  assert.equal(advance(450, 0), 7)
  close(c.time, 40 * DT * 1000)
  assert.equal(advance(1050, 9), 9)
  close(c.dropped, 100 + DT * 500)
  close(c.debt, 400)
  assert.equal(advance(2150, 0), 0)
  close(c.dropped, 1500)
  close(c.debt, 0)
  assert.equal(c.effectSeconds, 0)
  c.suspend()
  assert.equal(advance(6500, 0), 0)
  c.begin(6800, true)
  assert.equal(
    c.next(() => 6800),
    false,
  )
  assert.equal(advance(8000, 0), 0)
  assert.equal(advance(8100, 0), 9)
})

test('input applies only to eligible ticks, keeps short taps, and clears queued jumps on focus loss', () => {
  const probes = []
  const keys = new TickInput((time) => probes.push(time))
  keys.change('KeyA', true, 197)
  keys.change('KeyA', true, 198)
  keys.change('Space', true, 201)
  keys.change('Space', false, 202)
  keys.change('KeyA', false, 222)
  assert.equal(keys.sample(190).size, 0)
  assert.deepEqual([...keys.sample(200)], ['KeyA'])
  assert.deepEqual([...keys.sample(211)], ['KeyA', 'Space'])
  assert.equal(keys.jump, true)
  assert.equal(keys.sample(222).size, 0)
  assert.equal(keys.jump, false)
  assert.deepEqual(probes, [197])
  keys.change('Space', true, 300)
  keys.clear()
  assert.equal(keys.sample(320).size, 0)
  assert.equal(keys.jump, false)
})

test('a steady view delays recovery probes but can still recover without camera movement', () => {
  for (const moved of [true, false]) {
    const b = new ResolutionBudget()
    for (let i = 0; i < 180; i++) b.frame(25, 0, true, false)
    assert.equal(b.scale, 0.87)
    for (let i = 0; i < 1200; i++) b.frame(1000 / 60, 0, true, false)
    assert.equal(b.scale, 0.87)
    for (let i = 0; i < 60; i++) b.frame(1000 / 60, 0, true, moved)
    assert.equal(b.scale, moved ? 1 : 0.87)
    for (let i = 0; i < 1500; i++) b.frame(1000 / 60, 0, true, false)
    assert.equal(b.scale, 1)
  }
})

test('adaptive scale rejects single stalls, pauses and caps, then backs off after an unsuccessful recovery', () => {
  const b = new ResolutionBudget()
  const feed = (frames, ms, cap = 0, active = true) => {
    for (let i = 0; i < frames; i++) b.frame(ms, cap, active)
  }
  for (const cap of [30, 45, 60, 120]) feed(330, 1000 / cap, cap)
  for (let i = 0; i < 15; i++) {
    feed(35, 1000 / 60)
    feed(1, 250)
  }
  for (let i = 0; i < 8; i++) {
    feed(30, 25)
    feed(1, 20, 0, false)
  }
  assert.equal(b.scale, 1)
  feed(90, 20)
  assert.equal(b.scale, 0.87)
  feed(750, 1000 / 60)
  assert.equal(b.scale, 1)
  feed(120, 25)
  assert.equal(b.scale, 0.87)
  feed(800, 1000 / 60)
  assert.equal(b.scale, 0.87)
  feed(740, 1000 / 60)
  assert.equal(b.scale, 1)
})
