import test from 'node:test'
import assert from 'node:assert/strict'
import { frequency, notes, keys, Fingering } from '../src/audio/flute.ts'
import { PodClock } from '../src/audio/pods.ts'
import { random } from '../src/world/noise.ts'

test('diatonic flute and lower pod registers agree with A440', () => {
  assert.equal(keys, 'ASDFGHJK')
  assert.deepEqual(
    notes.map((_, i) => Math.round(frequency(i) * 100)),
    [52325, 58733, 65926, 69846, 78399, 88000, 98777, 104650],
  )
  assert.equal(frequency(-2), 440)
  assert.equal(frequency(-9), 220)
})
test('fingering ignores repeats, falls back to a held key and releases all inputs', () => {
  const held = new Fingering()
  held.press('KeyA', 0)
  held.press('KeyF', 3)
  held.press('KeyA', 0)
  assert.equal(held.note, 3)
  held.release('KeyF')
  assert.equal(held.note, 0)
  held.press('touch', 7)
  held.clear()
  assert.equal(held.note, undefined)
})
function listen(color, wind, night, rain, score, activity) {
  const clock = new PodClock(random(71403))
  const weights = Array.from({ length: 7 }, (_, i) => +(i === color))
  const events = []
  for (let i = 0; i < 18000; i++) {
    const now = i / 30
    const n = clock.tick(now, weights, 1, wind, night, rain, -0.5, false, score, activity)
    if (!n) continue
    assert.ok(events.filter((e) => e.end > now).length < 3)
    events.push({ ...n, end: now + n.attack + n.fade * 7 })
  }
  return events
}
test('habitat replies stay diatonic in wind, weather and creative modes', () => {
  const scale = Array.from({ length: 25 }, (_, i) => frequency(i - 14))
  for (let color = 0; color < 7; color++) {
    const calm = listen(color, 0, 1, 0, false)
    const gust = listen(color, 1, 1, 0, false)
    assert.ok(calm.length > 15)
    assert.ok(calm.every((n) => n.color === color && scale.includes(n.hz)))
    assert.equal(calm[0].hz, gust[0].hz)
    assert.ok(calm[0].brightness < gust[0].brightness)
  }
  for (const [mode, extra] of [
    ['build', 7],
    ['terrain', 8],
  ]) {
    const colors = listen(4, 0.3, 1, 0, false, mode).map((n) => n.color)
    assert.deepEqual(new Set(colors), new Set([4, extra]))
  }
  const marsh = listen(4, 0.3, 1, 0, false)
  assert.ok(marsh.length > listen(4, 0.3, 1, 0, true).length)
  assert.ok(marsh[0].peak > listen(4, 0.3, 0, 1, false)[0].peak)
})
test('marsh pods stay quiet in the background and join the flute throughout play mode', () => {
  for (const score of [false, true]) {
    const quiet = listen(4, 0.3, 1, 0, score)
    const together = listen(4, 0.3, 1, 0, score, 'flute')
    assert.ok(together.length > quiet.length * 1.8)
    assert.ok(together[0].peak > quiet[0].peak * 3)
    assert.ok(quiet.every((n, i) => !i || n.end - quiet[i - 1].end < 4))
  }
})
test('drawing the flute shortens a pending rest; pausing and distance never queue bursts', () => {
  const clock = new PodClock(() => 0.9)
  const tick = (t, active = false, paused = false, near = 1) =>
    clock.tick(t, [0, 0, 0, 0, 1, 0, 0], near, 1, 1, 0, 0, paused, false, active ? 'flute' : undefined)
  const ambient = tick(0)
  assert.equal(tick(0.1, true), undefined)
  assert.ok(tick(0.25, true).peak > ambient.peak)
  assert.equal(tick(1, true, true), undefined)
  assert.equal(tick(45, true, true), undefined)
  assert.equal(tick(46, false).peak, ambient.peak)
  assert.equal(tick(46, false), undefined)
  assert.equal(tick(59, false, false, 0), undefined)
  assert.ok(tick(60))
  assert.equal(tick(60), undefined)
})
