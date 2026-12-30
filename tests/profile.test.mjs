import assert from 'node:assert/strict'
import test from 'node:test'
import { FrameProfile, pacing } from '../src/render/profile.ts'

test('pacing uses mean frame time and the slowest one percent including stalls', () => {
  assert.equal(pacing([NaN, -1, 0]), undefined)
  const data = [...Array(198).fill(10), 50, 150]
  const stats = pacing(data)
  assert.equal(stats.low, 10)
  assert.equal(stats.mean, 10.9)
  assert.equal(stats.p95, 10)
  assert.equal(stats.hitches, 1)
  assert.equal(stats.worst, 150)
  assert.equal(stats.fps, 1000 / 10.9)
  assert.equal(pacing([10, 50]).low, 20)
})

test('profile drops stale GPU readbacks and bounds history across toggles', () => {
  const query = { count: 1, current: 99999 }
  const calls = []
  const p = new FrameProfile({
    getCaps: () => ({ timerQuery: true }),
    captureGPUFrameTime: (v) => calls.push(v),
    getGPUFrameTimeCounter: () => query,
    getRenderWidth: () => 800,
    getRenderHeight: () => 450,
  })
  const frame = (n, ticks) => {
    p.begin(performance.now())
    if (ticks) p.step()
    p.mark('render')
    p.mark('hudAudio')
    p.end(n, 0, false, false, 8, 4, 200)
    return p.history().at(-1)
  }
  p.enable(true)
  p.input(performance.now() - 20)
  assert.equal(frame(1, false).input, null)
  assert.ok(frame(2, true).input >= 19)
  query.count++
  query.current = 7500000
  assert.equal(frame(3, true).gpu, 7.5)
  assert.equal(frame(4, true).gpu, null)
  for (let i = 5; i <= 255; i++) frame(i, true)
  const rows = p.history()
  assert.equal(rows.length, 240)
  assert.equal(rows[0].ms, 16)
  assert.equal(rows[239].ms, 255)
  p.enable(false)
  assert.deepEqual(p.history(), [])
  assert.deepEqual(calls, [true, false])
})
