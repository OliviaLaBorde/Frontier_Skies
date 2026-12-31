import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import Havok from '@babylonjs/havok'
import { generate } from '../src/world/generate.ts'
import { DEFAULT_SEED, APRON, SIZE } from '../src/world/field.ts'
import { Mine, mines, column } from '../src/terraform/mine.ts'
import { Explorer, DT } from '../src/sim/explorer.ts'
import { Aircraft, PEREGRINE } from '../src/flight/aircraft.ts'
import { CabinMotion } from '../src/flight/cabinMotion.ts'
import { flightBody } from '../src/flight/body.ts'
import { SimulationClock } from '../src/sim/clock.ts'
import { TickInput } from '../src/sim/tickInput.ts'

const hk = await Havok({
  wasmBinary: readFileSync('node_modules/@babylonjs/havok/lib/esm/HavokPhysics.wasm'),
})
const { heights } = generate(DEFAULT_SEED)
function vehicle(t) {
  const p = new Explorer(heights),
    body = flightBody(hk, heights, PEREGRINE)
  t.after(() => body.dispose())
  const a = new Aircraft(PEREGRINE, heights, body, p.contacts)
  const fly = (duration, ...codes) => {
    const keys = new Set(codes)
    for (let i = 0; i < Math.round(duration / DT); i++) a.step(keys)
  }
  a.interact(p)
  assert.ok(a.occupied)
  return { p, a, fly }
}

test('timed Peregrine inputs follow the same Havok trajectory through stalls and collider shifts', (t) => {
  let reference
  for (const fps of [60, 5, 30, 120, 144]) {
    const { a } = vehicle(t)
    Object.assign(a, { x: 0, y: 680, holdY: 680, z: 0, yaw: 0, grounded: false })
    a.setRelaxed(true)
    a.terrain()
    const c = new SimulationClock(),
      keys = new TickInput(() => {})
    const inputs = [
      [114, 'KeyW', true],
      [982, 'KeyD', true],
      [1051, 'Space', true],
      [1741, 'KeyD', false],
      [2201, 'Space', false],
      [3374, 'KeyW', false],
    ]
    const samples = []
    c.begin(0)
    for (let i = 1; i <= 5 * fps; i++) {
      const now = (i * 1000) / fps
      if (fps > 5 && now > 900 && now < 1150) continue
      while (inputs.length && inputs[0][0] <= now) {
        const [time, code, down] = inputs.shift()
        keys.change(code, down, time)
      }
      c.begin(now)
      while (c.next(() => now)) {
        a.step(keys.sample(c.time))
        samples.push([a.x, a.y, a.z, a.vz])
      }
    }
    assert.equal(samples.length, 450)
    assert.ok(a.z > 100)
    reference ??= samples
    assert.deepEqual(samples, reference)
  }
})

test('cabin isolates sustained vibration, eases touchdown and resets when changing views', () => {
  for (const fps of [30, 60, 120]) {
    const m = new CabinMotion()
    const a = { impact: 0, grounded: false, thrust: 1, agl: 7 }
    let peak = 0
    const pos = { y: 52 },
      rot = { x: 0.12, z: 0.1 }
    for (let i = 0; i < fps; i++) peak = Math.max(peak, Math.abs(m.update(true, a, 1 / fps, pos, rot)))
    assert.ok(peak > 0.001 && peak <= 0.0014)
    a.grounded = true
    a.impact = 1
    a.agl = 0
    const seat = m.update(true, a, 1 / fps, { ...pos }, rot)
    assert.ok(Math.abs(seat) < 0.005)
    for (let i = 1; i < fps; i++) {
      pos.y = 51.6
      rot.x = rot.z = 0
      m.update(true, a, 1 / fps, pos, rot)
      if (i === 1) assert.ok(pos.y > 51.85 && rot.x > 0.075 && rot.z > 0.06)
    }
    assert.ok(Math.abs(pos.y - 51.6) < 0.00001 && rot.x < 0.00001 && rot.z < 0.00001)
    m.update(false, a, 1 / fps, pos, rot)
    pos.y = 120
    assert.ok(Math.abs(m.update(true, a, 1 / fps, pos, rot)) <= 0.0014)
    assert.equal(pos.y, 120)
  }
})

test('inspection flight stops at the parked hull, lift ducts and nearby trunk', (t) => {
  const { a, p } = vehicle(t)
  a.interact(p)
  assert.ok(!a.occupied)
  p.toggle()
  const keys = new Set(['KeyW', 'ShiftLeft'])
  const approach = (lateral) => {
    p.stop()
    ;[p.x, p.z] = a.local(lateral, -18)
    p.y = a.y
    p.yaw = a.yaw
    p.pitch = 0
    for (let i = 0; i < 30; i++) p.step(keys, false, a)
    return (p.x - a.x) * Math.sin(a.yaw) + (p.z - a.z) * Math.cos(a.yaw)
  }
  for (const lane of [0, a.config.span]) {
    const stop = approach(lane)
    assert.ok(stop < -3 && stop > -4, String(stop))
  }
  const [x, z] = a.local(0, -9)
  p.contacts.add({ x, y: a.y - 1, z, radius: 0.24, height: 10, trunk: true })
  assert.ok(approach(0) < -9)
  p.noClip = true
  assert.ok(approach(0) > 10)
})

test('Havok resolves free fall onto full-resolution ground', (t) => {
  const { a } = vehicle(t)
  a.y += 9
  for (let i = 0; i < 320; i++) a.body.simulate(a, 0, 0, 0)
  console.log('Skid clearance after drop', a.y - a.groundY - a.config.gear)
  assert.ok(Math.abs(a.y - a.groundY - a.config.gear) < 0.08)
})
test('Havok follows shifted windows, negative cave columns and edits at the same position', (t) => {
  const h = new Float32Array(SIZE * SIZE)
  const mine = new Mine(h)
  mines.set(h, mine)
  const body = flightBody(hk, h, PEREGRINE)
  t.after(() => body.dispose())
  const drop = (x, surface) => {
    const motion = { x, y: 9, z: -4, vx: 0, vy: 0, vz: 0, yaw: 0, pitch: 0, roll: 0 }
    for (let i = 0; i < 300; i++) body.simulate(motion, 0, 0, 0)
    assert.ok(Math.abs(motion.y - PEREGRINE.gear - surface) < 0.08)
  }
  mine.installed.set(column(-36, -4), {
    positions: new Float32Array([-40, 4, -8, -32, 4, -8, -40, 4, 0, -32, 4, 0]),
    indices: new Uint32Array([0, 1, 2, 2, 1, 3]),
    surface: true,
  })
  drop(4, 0)
  drop(-36, 4)
  drop(-108, 0)
  drop(-36, 4)
  mine.installed.clear()
  body.invalidateTerrain()
  drop(-36, 0)
})

test('board, follow shore, brake, land, exit and reboard', (t) => {
  const { p, a, fly } = vehicle(t)
  fly(4, 'Space')
  fly(2)
  assert.ok(a.agl > 65 && !a.grounded)
  const hover = a.y
  fly(4)
  assert.ok(Math.abs(hover - a.y) < 0.1)
  a.interact(p)
  assert.ok(a.occupied)
  fly(7, 'KeyW')
  assert.ok(a.speed > 60)
  console.log('south shore', a.x, a.y, a.z, a.speed, a.hazard)
  // A bank that used to be rejected by the horizontal clearance test.
  assert.equal(a.hazard, '')
  for (let i = 0; i < 180 && Math.hypot(a.x - 771, a.z + 162) > 109; i++) fly(0.1, 'KeyW')
  fly(5, 'KeyX')
  console.log('approach', a.x, a.y, a.z, a.speed, a.hazard)
  assert.ok(a.speed < 0.1 && Math.hypot(a.x - 771, a.z + 162) < 50)
  a.toggleLanding()
  assert.ok(a.landing)
  fly(1, 'KeyX')
  assert.ok(a.landing && a.vy < 0)
  fly(19)
  console.log('landed', a.x, a.y, a.z, a.status, a.agl)
  assert.ok(a.grounded)
  a.interact(p)
  assert.ok(!a.occupied && p.grounded && p.y === p.floor())
  a.interact(p)
  assert.ok(a.occupied)
  fly(1, 'Space')
  assert.ok(a.agl > 4)
})
test('attitude, speed damping and assisted landing cancellation', (t) => {
  const { a, fly } = vehicle(t)
  fly(2, 'Space')
  fly(1.2, 'KeyD', 'KeyW', 'ArrowDown', 'ArrowRight')
  assert.ok(a.roll < -0.2 && a.pitch < -0.2 && a.yaw > APRON.yaw + 0.45)
  a.assist = 'Direct'
  const v = a.speed
  fly(1)
  assert.ok(a.speed > v * 0.55)
  fly(3, 'KeyX')
  a.reset()
  a.occupied = true
  fly(2, 'Space')
  a.toggleLanding()
  assert.ok(a.landing)
  fly(0.4, 'Space')
  assert.ok(!a.landing)
  fly(12, 'ShiftLeft')
  assert.ok(a.grounded)
})

test('water lockout, tree and rock interception, go-around and boundary recovery', (t) => {
  const { p, a, fly } = vehicle(t)
  const place = (x, y, z) => {
    Object.assign(a, { x, y, z, holdY: y, vx: 0, vy: 0, vz: 0, grounded: false })
    a.terrain()
  }
  place(0, 7, 0)
  assert.equal(a.hazard, 'Water')
  a.toggleLanding()
  assert.equal(a.landing, false)
  fly(6, 'ShiftLeft')
  assert.ok(a.y > PEREGRINE.gear && !a.grounded)
  place(APRON.x, 180, APRON.z)
  a.toggleLanding()
  assert.ok(a.landing)
  const tree = { x: a.x, z: a.z, y: 74.3, height: 14, radius: 0.25, trunk: true }
  p.contacts.add(tree)
  fly(0.2)
  assert.equal(a.hazard, 'Trees')
  assert.ok(!a.landing)
  place(tree.x - 5, 82, tree.z)
  a.vx = 22
  fly(0.22)
  assert.ok(a.x < tree.x - 3.8 && a.vx <= 0)
  p.contacts.clear()
  p.contacts.add({ ...tree, trunk: false, height: 2, radius: 1.5 })
  place(tree.x - 4, 76.9, tree.z)
  a.vx = 8
  fly(0.15)
  assert.ok(a.x < tree.x - 3.6 && a.vx <= 0 && a.hazard === 'Rocks')
  place(2039, 900, 0)
  a.vx = 50
  fly(0.1)
  assert.ok(a.x <= 2040 && a.vx === 0)
  a.reset()
  assert.ok(a.grounded && !a.occupied && a.x === APRON.x)
})

test('exit uses clear side, and refuses two blocked exits', (t) => {
  const { a, p } = vehicle(t)
  const block = (side) => {
    const [x, z] = a.local(side * 5.35, 0)
    p.contacts.add({ x, z, y: a.groundY, radius: 0.7, height: 2, trunk: false })
    return [x, z]
  }
  const [x, z] = block(1)
  block(-1)
  a.interact(p)
  assert.ok(a.occupied)
  p.contacts.clear()
  block(1)
  a.interact(p)
  assert.ok(!a.occupied && Math.hypot(p.x - x, p.z - z) > 9)
  p.x = a.x
  p.z = a.z
  a.walkContact(p)
  assert.ok(Math.hypot(p.x - a.x, p.z - a.z) > 1)
})

test('turn to the western meadow, land manually, then fly to the ceiling', (t) => {
  const { a, p, fly } = vehicle(t)
  a.assist = 'Sport'
  fly(3, 'Space')
  const bearing = Math.atan2(-646 - a.x, -815 - a.z)
  fly((a.yaw - bearing) / (a.config.turn * 1.3), 'KeyA')
  fly(1.3)
  assert.ok(Math.abs(a.yaw - bearing) < 0.02)
  for (let i = 0; i < 110 && Math.hypot(a.x + 646, a.z + 815) > 85; i++) fly(0.1, 'KeyW')
  fly(5, 'KeyX')
  console.log('west', a.x, a.z, a.hazard, a.heading)
  assert.ok(Math.hypot(a.x + 646, a.z + 815) < 37 && !a.hazard)
  fly(15, 'ShiftLeft')
  assert.ok(a.grounded)
  a.interact(p)
  assert.ok(!a.occupied && p.grounded)
  a.interact(p)
  fly(62, 'Space')
  console.log('ceiling', a.y, a.vy, a.occupied, a.grounded)
  assert.ok(a.y === 1350 && a.vy === 0)
  fly(2, 'ShiftLeft')
  assert.ok(a.y < 1335)
})

test('relaxed mouse heading, independent altitude, sideways motion and classic handoff', (t) => {
  const { a, fly } = vehicle(t)
  a.setRelaxed(true)
  fly(2, 'Space')
  fly(2)
  const altitude = a.y
  a.mouse((Math.PI / 2 - a.yaw) / 0.0021, 195)
  fly(2, 'KeyW')
  assert.ok(a.heading === 90 && a.lookY > 0.4 && a.pitch > 0.2 && a.vx > 40 && Math.abs(a.vz) < 0.1)
  fly(3)
  assert.ok(a.speed < 0.1 && Math.abs(a.y - altitude) < 0.25)
  fly(1, 'KeyD')
  assert.ok(a.vz < -20 && a.heading === 90)
  a.setRelaxed(false)
  fly(0.8, 'KeyD')
  assert.ok(a.heading > 100 && a.lookY === 0)
})

test('a flat approach flares near the skids before assisted and manual touchdown', (t) => {
  for (const assisted of [true, false]) {
    const { a, fly } = vehicle(t)
    a.grounded = false
    a.y = a.holdY = a.supportY + 6
    a.terrain()
    if (assisted) a.toggleLanding()
    let gap = a.agl,
      sink = 0
    for (let i = 0; i < 720 && !a.grounded; i++) {
      gap = a.y - a.supportY
      sink = -a.vy
      fly(DT, ...(assisted ? [] : ['ShiftLeft']))
    }
    assert.ok(a.grounded)
    assert.ok(gap < 0.28 && sink < 1.4, JSON.stringify({ assisted, gap, sink }))
    assert.match(a.notice, /Touchdown/)
  }
})

test('natural uneven slopes allow assisted and manual touchdown, exit and relaunch', (t) => {
  const { p, a, fly } = vehicle(t)
  let count = 0
  for (let x = -920; x < 920 && count < 32; x += 49)
    for (let z = -1000; z < 800 && count < 32; z += 51) {
      a.reset()
      a.occupied = true
      a.x = x
      a.z = z
      a.terrain()
      const grade = Math.hypot(a.groundPitch, a.groundRoll)
      if (a.groundY < 5 || grade < 0.265 || grade > 0.46) continue
      assert.notEqual(a.hazard, 'Steep terrain')
      if (a.hazard) continue
      a.grounded = false
      a.y = a.holdY = a.supportY + 7
      a.terrain()
      a.setRelaxed(count % 2 === 0)
      if (count % 2 === 0) a.toggleLanding()
      fly(6, ...(count % 2 ? ['ShiftLeft'] : []))
      assert.ok(a.grounded, 'failed at ' + [x, z, grade, a.agl, a.hazard])
      a.interact(p)
      assert.ok(!a.occupied && p.grounded)
      a.interact(p)
      fly(1, 'Space')
      assert.ok(
        a.occupied && a.agl > 4,
        'relaunch ' + [x, z, count, a.x, a.y, a.z, a.occupied, a.agl, a.vy, a.grounded],
      )
      count++
    }
  assert.equal(count, 32)
})

test('a low rock under a fan is acceptable, tall rocks and cliff faces are not', (t) => {
  const { a, p, fly } = vehicle(t)
  const [x, z] = a.local(a.config.span, a.config.podZ)
  const rock = { x, z, y: a.groundY, radius: 0.72, height: 0.72, trunk: false }
  p.contacts.add(rock)
  fly(1.25, 'Space')
  fly(1.3)
  assert.equal(a.hazard, '')
  a.toggleLanding()
  fly(8)
  assert.ok(a.grounded)
  rock.height = 1.7
  a.terrain()
  assert.equal(a.hazard, 'Rocks')
  p.contacts.clear()
  let cliffs = 0
  for (let i = -1900; i < 1900; i += 35) {
    a.x = i
    a.z = 1210
    a.terrain()
    if (Math.hypot(a.groundPitch, a.groundRoll) < 0.65) continue
    assert.equal(a.hazard, 'Steep terrain')
    cliffs++
  }
  assert.ok(cliffs > 0)
})
test('direct hover drifts with the wind, assisted hover compensates and parked craft remain still', (t) => {
  function drift(mode) {
    const { a, fly } = vehicle(t)
    if (mode === 'Relaxed') a.setRelaxed(true)
    else a.assist = mode
    const start = a.x
    a.windX = 12
    fly(1)
    assert.ok(Math.abs(a.x - start) < 0.05)
    fly(2.5, 'Space')
    fly(2)
    return a.x - start
  }
  const direct = drift('Direct'),
    guided = drift('Stabilized'),
    relaxed = drift('Relaxed')
  assert.ok(direct > 2)
  assert.ok(Math.abs(guided) < 1)
  assert.ok(Math.abs(relaxed) < 1)
})
