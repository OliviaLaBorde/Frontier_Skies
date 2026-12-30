import { filters, finishes, type Feature, type Revision } from './landscape'
import { pickFeature, insideStroke } from './clearing'
import { ground, HALF } from '../world/field'
import { clamp } from '../world/noise'
import { underground } from './contact'
import { extent, type Bounds, type Target, type Brush } from './field'
import type { EarthStore } from './store'
import type { Explorer } from '../sim/explorer'
import type { Aircraft } from '../flight/aircraft'
import type { Environment } from '../render/environment'
import type { vegetation } from '../world/vegetation'

export function grounds(
  store: EarthStore,
  p: Explorer,
  craft: Aircraft,
  env: Environment,
  plants: ReturnType<typeof vegetation>,
  brush: Brush,
  atlas: () => void,
  say: (s: string, bad?: boolean) => void,
  impact: (f: Feature, hit: Target) => void,
) {
  const world = store.landscape
  env.paint(world)
  const paint = { radius: 3, strength: 1, hardness: 0.62, square: false, line: false, material: 1 }
  const clear = { area: false, radius: 6, filter: 0 }
  const painting = () => brush.tool === 'Paint'
  const active = () => painting() || brush.tool === 'Clear'
  let held = false,
    erase = false,
    delay = 0,
    previous: Target | undefined,
    start: Target | undefined
  let last = ''
  function changed(b: Bounds, tiles: boolean, trees: boolean, commit: boolean) {
    if (tiles) env.paint(world, b)
    plants.invalidate(b, commit, trees)
    if (trees && commit) {
      env.surfaceChanged()
      atlas()
    }
  }
  function commit(edit: Revision, cancel = false) {
    changed(edit.bounds, !!edit.before.size, edit.trees, true)
    if (!cancel) store.save('landscape')
  }
  function safe(f: Feature) {
    const { x, z, radius: r } = f
    if (f.kind === 'Shrubs') return true
    const y = ground(p.heights, x, z)
    const w = f.kind === 'Trees' ? Math.max(0.6, f.height * 0.12) : r
    if (!p.airborne && Math.hypot(p.x - x, p.z - z) < r + 0.42 && p.y > y - 0.2 && p.y < y + f.height + 2)
      return false
    if (Math.hypot(craft.x - x, craft.z - z) < w + 6) return false
    for (const e of p.structures.near(x, z, w + 1))
      for (const b of e.boxes)
        if (
          b.y + b.h / 2 >= y - 0.25 &&
          b.y - b.h / 2 <= y + f.height &&
          Math.abs(b.x - x) < b.w / 2 + w &&
          Math.abs(b.z - z) < b.d / 2 + w
        )
          return false
    return true
  }
  function finish(cancel = false) {
    held = false
    previous = undefined
    if (cancel) start = undefined
    if (cancel && world.current && [...world.current.removed.values()].some((f) => !safe(f))) {
      say('Move clear before undoing', true)
      cancel = false
    }
    const edit = world.finish(cancel)
    if (edit) commit(edit, cancel)
  }
  function reset() {
    finish()
    last = ''
    start = undefined
    env.highlight()
    env.brush()
  }
  function reverse(redo: boolean) {
    reset()
    const stack = redo ? world.redo : world.undo
    if (!stack.length) return say(redo ? 'Nothing to redo' : 'Nothing to undo')
    const edit = world.reverse(redo, safe)
    if (!edit) return say('Restoration blocked by pilot, aircraft or build', true)
    commit(edit)
    last = ''
    say(redo ? 'Landscape redone' : 'Landscape undone')
  }
  function cycle() {
    reset()
    if (painting()) paint.material = (paint.material + 1) % finishes.length
    else {
      clear.filter = (clear.filter + 1) % filters.length
      if (filters[clear.filter] === 'Grass') clear.area = true
    }
  }
  function mode() {
    reset()
    if (painting()) paint.line = !paint.line
    else {
      clear.area = !clear.area
      if (!clear.area && filters[clear.filter] === 'Grass') clear.filter = 0
    }
  }
  function wheel(v: number, shift: boolean, alt: boolean) {
    if (painting()) {
      if (shift) paint.strength = clamp(paint.strength + v * 0.05, 0.05, 1)
      else if (alt) paint.hardness = clamp(paint.hardness + v * 0.05, 0, 0.95)
      else paint.radius = clamp(paint.radius + v * 0.5, 1, 24)
    } else {
      clear.area = true
      clear.radius = clamp(clear.radius + v, 1, 20)
    }
  }
  // A 2D brush must never erase, restore, or paint through the island.
  function underside(at: Target) {
    const base = store.mine.keel
    return !!base && at.y < -100 && Math.abs(at.y - ground(base, at.x, at.z)) < 0.35
  }
  function aim() {
    const ray = store.mine.ray(p, p.yaw, p.pitch, 0)
    const at = ray?.hit
    const below = store.mine.keel && p.y < ground(store.mine.keel, p.x, p.z)
    const free = (below || !underground(store.mine, p)) && store.mine.value(p.x, p.y, p.z) >= 0
    const pick =
      free && !painting() && !clear.area
        ? pickFeature(
            plants.features(),
            p,
            filters[clear.filter],
            Math.min(96, (ray?.distance ?? 96) + 0.12),
            plants.crown,
          )
        : undefined
    let reason = ''
    if (!free) reason = 'Surface tool　·　8 to excavate'
    else if (pick && Math.hypot(pick.item.x - p.x, pick.item.z - p.z) > 40)
      reason = 'Move within 40 m horizontally'
    else if (!pick) {
      if (!at) reason = 'Aim at terrain within 96 m'
      else if (!painting() && Math.hypot(at.x - p.x, at.z - p.z) > 40)
        reason = 'Move within 40 m horizontally'
      else if (start && Math.hypot(at.x - start.x, at.z - start.z) > 200) reason = 'Path limit　·　200 m'
      else if (Math.max(Math.abs(at.x), Math.abs(at.z)) >= HALF - 1) reason = 'Outside the region'
      else if (!painting() && underside(at)) {
        if (clear.area && ![0, 3].includes(clear.filter)) reason = 'Choose All or Shrubs for hanging groves'
      } else if (at.y < ground(p.heights, at.x, at.z) - 0.17) reason = 'Exposed rock　·　8 to excavate'
    }
    return { pick, at, reason }
  }
  function nearest(at: Target) {
    let best: Feature | undefined,
      d = 2
    for (const f of world.removed.values()) {
      if (!!f.hanging !== underside(at)) continue
      if (clear.filter && filters[clear.filter] !== f.kind) continue
      const r = Math.hypot(at.x - f.x, at.z - f.z)
      if (r < d) {
        d = r
        best = f
      }
    }
    return best
  }
  function stamp(target: ReturnType<typeof aim>) {
    const { pick, at, reason } = target
    if (reason) {
      say(reason, true)
      return
    }
    if (!painting() && !clear.area && !erase) {
      if (!pick) return say('Aim directly at a tree, rock or shrub', true)
      const f = pick.item
      if (world.change(f, false)) {
        impact(f, pick.hit)
        last = f.kind === 'Trees' ? 'Tree felled' : f.kind === 'Rocks' ? 'Rock broken' : 'Shrub removed'
      }
      return
    }
    if (!at || (!painting() && Math.hypot(at.x - p.x, at.z - p.z) > 40))
      return say('Aim at the ground to restore', true)
    const a = start ?? previous ?? at
    if (
      !start &&
      previous &&
      Math.hypot(at.x - a.x, at.z - a.z) > Math.max(6, (painting() ? paint.radius : clear.radius) * 2)
    ) {
      finish()
      say('Release and aim again', true)
      return
    }
    if (painting()) {
      const b = world.paint(a, at, paint, paint.material, erase)
      if (b) changed(b, true, false, false)
      last = erase
        ? 'Natural surface'
        : paint.line
          ? 'Path　·　' + Math.hypot(at.x - a.x, at.z - a.z).toFixed(1) + ' m'
          : 'Surface painted'
    } else {
      const r = clear.area ? clear.radius : 2
      const filter = filters[clear.filter]
      const lower = underside(at)
      const single = erase && !clear.area ? nearest(at) : undefined
      const list = erase ? (clear.area ? world.removed.values() : single ? [single] : []) : plants.features()
      let blocked = 0,
        count = 0
      for (const f of list) {
        if (!!f.hanging !== lower) continue
        if ((filter !== 'All' && filter !== f.kind) || !insideStroke(f, a, at, r)) continue
        if (erase && !safe(f)) {
          blocked++
          continue
        }
        if (!world.change(f, erase)) continue
        if (!erase && count < 12) impact(f, { x: f.x, y: f.y + 0.35, z: f.z })
        count++
      }
      const grass = !lower && clear.area && (filter === 'All' || filter === 'Grass')
      const tiles =
        grass && world.paint(a, at, { radius: r, strength: 1, hardness: 0.96, square: false }, 5, erase)
      if (count || tiles) changed(extent(a, at, r), false, !!world.current?.trees, false)
      const total = erase ? world.current?.restored.size : world.current?.removed.size
      last = (erase ? 'Restored　' : 'Cleared　') + (total ?? 0) + ' objects' + (grass ? ' + grass' : '')
      if (blocked) say(blocked + ' protected　·　Move clear to restore', true)
      else if (!count && !grass && !held) say('No cleared objects here', true)
    }
    previous = at
  }
  function begin(right: boolean) {
    const target = aim()
    if (painting() && paint.line && !right && !start) {
      if (!target.at || target.reason) return say(target.reason, true)
      start = target.at
      return
    }
    if (start && target.reason && !right) return say(target.reason, true)
    if (start && right) {
      start = undefined
      return
    }
    held = painting() ? !paint.line : clear.area
    erase = right
    delay = 0.055
    stamp(target)
    start = undefined
    if (!held) finish()
  }
  function update(dt: number) {
    const target = aim()
    if (held && (delay -= dt) <= 0) {
      if (target.reason || !target.at) finish()
      else if (!previous || Math.hypot(target.at.x - previous.x, target.at.z - previous.z) > 0.13)
        stamp(target)
      delay = 0.045
    }
    const { at, reason, pick } = target
    const filter = filters[clear.filter]
    let reading = reason
    env.highlight()
    if (painting()) {
      const a = start ?? at
      if (a && at)
        env.brush(
          a.x,
          a.z,
          paint.radius,
          reason ? -1 : held && erase ? 8 : 3 + paint.material,
          at.x,
          at.z,
          paint.hardness,
          paint.square,
        )
      else env.brush()
      if (!reading && at)
        reading = start
          ? 'End path　·　' + Math.hypot(at.x - start.x, at.z - start.z).toFixed(1) + ' m'
          : paint.line
            ? 'Set path start'
            : finishes[paint.material] + '　·　' + paint.radius.toFixed(1) + ' m'
    } else if (clear.area) {
      if (!reason && at) {
        env.brush(at.x, at.z, clear.radius, 8, at.x, at.z, 0.96)
        env.highlight(at.x, at.z, clear.radius, clear.filter)
        let count = 0
        for (const f of plants.features())
          if (
            !!f.hanging === underside(at) &&
            (filter === 'All' || filter === f.kind) &&
            insideStroke(f, at, at, clear.radius)
          )
            count++
        reading =
          (filter === 'Grass'
            ? 'Grass'
            : count + ' objects' + (filter === 'All' && !underside(at) ? ' + grass' : '')) +
          '　·　' +
          clear.radius +
          ' m'
      } else env.brush()
    } else {
      env.brush()
      if (pick && !reason) {
        const f = pick.item
        env.highlight(f.x, f.z, 0.008, filters.indexOf(f.kind))
        reading =
          f.kind === 'Trees'
            ? 'Fell ' + plants.nameOf(f) + '　·　' + f.height.toFixed(1) + ' m'
            : f.kind === 'Rocks'
              ? 'Break ' + plants.nameOf(f) + '　·　' + (f.radius * 2).toFixed(1) + ' m'
              : 'Remove ' + plants.nameOf(f)
      } else if (!reason && at) {
        const old = nearest(at)
        if (old) {
          env.brush(old.x, old.z, Math.max(0.68, old.radius), safe(old) ? 1 : -1)
          reading = safe(old) ? 'Right click to restore ' + plants.nameOf(old) : 'Move clear to restore'
        } else reading = 'Aim at an object　·　G area'
      }
    }
    return {
      reading,
      bad: !!reason,
      last,
      title: painting() ? finishes[paint.material] : filter === 'All' ? 'Clear' : filter,
      mode: painting()
        ? paint.line
          ? 'Path'
          : paint.square
            ? 'Square'
            : 'Round'
        : clear.area
          ? 'Area'
          : 'Single',
      scale: painting()
        ? paint.radius.toFixed(1) +
          ' m　/　' +
          Math.round(paint.strength * 100) +
          '% strength　/　' +
          Math.round(paint.hardness * 100) +
          '% core'
        : clear.area
          ? clear.radius + ' m radius　·　' + filter
          : 'Direct aim　·　' + filter,
      guide: painting()
        ? 'C　Material　·　G　Path　·　R　Shape\nWheel size · Shift power · Alt core'
        : 'C　Filter　·　G　Single / area\nWheel radius　·　Right click restore',
      tips: painting()
        ? paint.line
          ? 'Click start and end　 ·　 Right click cancel / erase'
          : 'Drag to paint　 ·　 Right click erase'
        : 'Left click clear　 ·　 Right click restore',
      history: store.status + '　·　↶ ' + world.undo.length + '　↷ ' + world.redo.length,
    }
  }
  return {
    active,
    paint,
    clear,
    update,
    begin,
    finish,
    reset,
    reverse,
    cycle,
    mode,
    wheel,
    get busy() {
      return !!start || held
    },
  }
}
export type Grounds = ReturnType<typeof grounds>
