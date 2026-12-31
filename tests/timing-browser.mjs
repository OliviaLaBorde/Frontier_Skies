import assert from 'node:assert/strict'
import { outpost, lamps } from './dense-fixture.mjs'

// Only this Vite route gates game callbacks. Browser time and fixed ticks
// run normally. The schedule never writes player coordinates during a run.
export async function timing({ page, pose, wait, shot, bench }, args) {
  const before = args.includes('before')
  const routes = []
  await pose(-240, 690, -300, 0, 0)
  await wait(2000)
  for (const mode of ['native', '30', 'stall', '5']) {
    await pose(-240, 690, -300, 0, 0)
    await wait(650)
    const sample = await page.evaluate(async (mode) => {
      const sim = window.sim
      const { profile, climate, player: p, camera } = sim
      const raf = () => new Promise(requestAnimationFrame)
      const key = (down) =>
        document.dispatchEvent(new KeyboardEvent(down ? 'keydown' : 'keyup', { code: 'KeyW', bubbles: true }))
      await raf()
      profile.clear()
      const start = performance.now(),
        initial = climate.seconds,
        z = p.z
      const period = mode === '5' ? 200 : mode === '30' ? 1000 / 30 : 0
      let deadline = start,
        firstMotion,
        firstLook,
        released,
        stall = false
      key(true)
      const rows = []
      let elapsed = 0,
        count = 0
      while (elapsed < 2900) {
        if (period && deadline <= performance.now() + 2) {
          deadline += period
          sim.deferUntil = deadline - 3
        }
        if (mode === 'stall' && !stall && elapsed >= 660) {
          sim.deferUntil = performance.now() + 245
          stall = true
        }
        await raf()
        if (++count % 120 === 0) {
          rows.push(...profile.history())
          profile.clear()
        }
        elapsed = performance.now() - start
        if (!firstMotion && camera.position.z > z + 0.0001) firstMotion = elapsed
        if (!released && elapsed >= 2000) {
          key(false)
          released = elapsed
          document.dispatchEvent(new MouseEvent('mousemove', { movementX: 60, bubbles: true }))
        }
        if (released && !firstLook && camera.rotation.y > 0.1) firstLook = elapsed - released
      }
      sim.deferUntil = 0
      await raf()
      const f = rows.concat(profile.history())
      const total = (k) => f.reduce((sum, r) => sum + (r[k] ?? 0), 0)
      return {
        mode,
        frames: f.length,
        ms: total('ms'),
        ticks: total('ticks'),
        simulation: (climate.seconds - initial) * 1000,
        worst: Math.max(...f.map((r) => r.ms)),
        peakTicks: Math.max(...f.map((r) => r.ticks)),
        dropped: total('dropped'),
        held: released,
        metres: p.z - z,
        firstMotion,
        firstLook,
        probe: f.find((r) => r.input !== null)?.input,
      }
    }, mode)
    console.log('Travel', JSON.stringify(sample))
    routes.push(sample)
  }
  const interruptions = await page.evaluate(async () => {
    const sim = window.sim
    const { climate } = sim
    const raf = () => new Promise(requestAnimationFrame)
    const press = (code) => document.dispatchEvent(new KeyboardEvent('keydown', { code, bubbles: true }))
    await raf()
    press('KeyH')
    const start = climate.seconds
    await new Promise((r) => setTimeout(r, 400))
    const pause = climate.seconds - start
    press('KeyH')
    await raf()
    press('KeyW')
    await raf()
    window.dispatchEvent(new Event('blur'))
    const lost = climate.seconds
    await new Promise((r) => setTimeout(r, 350))
    const blur = climate.seconds - lost
    window.dispatchEvent(new Event('focus'))
    await raf()
    const resume = climate.seconds - lost - blur
    const long = climate.seconds
    sim.deferUntil = performance.now() + 1100
    while (performance.now() < sim.deferUntil) await raf()
    await raf()
    return { pause, blur, resume, afterGap: climate.seconds - long, keys: sim.ui.input.keys.size }
  })
  console.log('Interruptions', interruptions)
  if (!before) {
    for (const r of routes) {
      assert.ok(Math.abs(r.ms - r.simulation) < 13, 'lost time ' + r.mode)
      assert.ok(Math.abs(r.metres - r.held * 0.042) < 1.3, 'travel ' + r.mode)
      assert.ok(r.probe != null && r.firstMotion && r.firstLook != null)
    }
    assert.equal(interruptions.pause, 0)
    assert.equal(interruptions.blur, 0)
    assert.ok(interruptions.resume < 0.06 && interruptions.afterGap < 0.09 && !interruptions.keys)
  }
  // Use browser key events for a second check between frames. Verify
  // direction against the camera itself as well as the CPU render probe.
  const buttons = {}
  for (const [code, axis, sign] of [
    ['w', 'z', 1],
    ['a', 'x', -1],
    ['s', 'z', -1],
    ['d', 'x', 1],
  ]) {
    await pose(-240, 690, -300, 0, 0)
    await wait(100)
    await page.evaluate(() => window.sim.profile.clear())
    await page.keyboard.down(code)
    try {
      const sample = await page.waitForFunction(
        ({ axis, sign }) => {
          const { camera, profile } = window.sim
          const delta = (camera.position[axis] + (axis === 'z' ? 300 : 240)) * sign
          const hit = profile.history().find((r) => r.input !== null)
          return delta > 0.0001 && hit && { ms: hit.input, delta }
        },
        { axis, sign },
        { timeout: 5000 },
      )
      buttons[code] = await sample.jsonValue()
      await sample.dispose()
    } finally {
      await page.keyboard.up(code)
    }
  }
  console.log('Buttons', JSON.stringify(buttons))
  await pose(180, 6, 590, 0, 0.03)
  await page.evaluate(outpost)
  await page.evaluate(lamps)
  await pose(180, 4.73, 791, Math.PI, 0.1)
  await bench('glass-cabin')
  await shot('glass-cabin')
  const scales = []
  if (args.includes('adaptive')) {
    // Hold the expensive view past the first recovery probe.
    const changes = await page.evaluate(async () => {
      const { engine } = window.sim,
        start = performance.now()
      const history = []
      while (performance.now() - start < 18000) {
        await new Promise(requestAnimationFrame)
        const width = engine.getRenderWidth()
        if (history.at(-1)?.width !== width)
          history.push({ ms: Math.round(performance.now() - start), width })
      }
      return history
    })
    scales.push(...changes)
    console.log('Scale hold', JSON.stringify(scales))
  }
  if (args.includes('photos')) {
    await page.keyboard.press('F3')
    await wait(1100)
    await shot('pacing')
    await page.keyboard.press('F3')
    await page.evaluate(() => window.sim.profile.enable(true))
  }
  await pose(161, 8, 745, 0.32, 0.08, 20, 'Rain')
  await bench('rain-coast')
  await shot('rain-coast')
  return { routes, interruptions, buttons, scales }
}

// Continuous powered runs over the same corridor. Turn using the relaxed
// pilot's heading target. Only the initial airborne setup changes position.
export async function flightPass({ page, wait, shot }, args) {
  const cdp = await page.context().newCDPSession(page)
  await page.evaluate(() => {
    const { aircraft: a, player } = window.sim
    player.airborne = false
    Object.assign(a, { x: -620, z: -410, y: 680, yaw: Math.PI / 2, occupied: true, grounded: false })
    a.setRelaxed(true)
    a.terrain()
  })
  await wait(2500)
  await shot('approach')
  const laps = []
  await page.keyboard.down('w')
  try {
    const count = args.includes('quick') ? 2 : 6
    for (let leg = 0; leg < count; leg++) {
      const result = await page.evaluate(async (leg) => {
        const { aircraft: a, climate, profile, scene, land } = window.sim
        const sign = leg % 2 === 0 ? 1 : -1
        a.aimYaw = (sign * Math.PI) / 2
        a.cockpit = leg % 2 !== 0
        const started = performance.now(),
          seconds = climate.seconds,
          x = a.x
        const rows = []
        window.colliders = []
        profile.clear()
        for (let i = 0; sign * (a.x + 320) < 300; i++) {
          if (performance.now() - started > 35000 || a.grounded) throw Error('Flight interrupted ' + a.x)
          await new Promise(requestAnimationFrame)
          if (i % 100 === 99) {
            rows.push(...profile.history())
            profile.clear()
          }
        }
        rows.push(...profile.history())
        const times = rows.map((f) => f.ms).sort((a, b) => a - b)
        const round = (v) => Math.round(v * 100) / 100
        return {
          leg,
          metres: round(Math.abs(a.x - x)),
          elapsed: round((performance.now() - started) * 0.001),
          seconds: round(climate.seconds - seconds),
          frames: rows.length,
          over50: times.filter((m) => m > 50).length,
          p95: round(times[Math.ceil(0.95 * times.length) - 1]),
          worst: round(times.at(-1)),
          simMax: round(Math.max(...rows.map((f) => f.sim))),
          colliders: window.colliders.map(round),
          cached: land.streaming.cached,
          cacheMiB: round(land.streaming.bytes / 1048576),
          meshes: scene.meshes.length,
        }
      }, leg)
      if (leg === 1) await shot('cockpit')
      // Explicit GC happens between samples. Heap numbers exclude GPU buffers.
      await cdp.send('HeapProfiler.collectGarbage')
      const memory = await cdp.send('Runtime.getHeapUsage')
      result.heapMiB = +(memory.usedSize / 1048576).toFixed(2)
      result.buffersMiB = +(memory.backingStorageSize / 1048576).toFixed(2)
      console.log('Leg', JSON.stringify(result))
      laps.push(result)
      assert.ok(result.cached <= 128 && result.cacheMiB <= 8)
    }
  } finally {
    await page.keyboard.up('w')
    await cdp.detach()
  }
  return laps
}
