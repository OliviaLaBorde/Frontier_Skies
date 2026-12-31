import { brushes, solidBrush } from './refine'
import { grounds } from './grounds'
import { chips } from './chips'
import { drill } from './drill'
import type { caveMeshes } from './patches'
import { underground } from './contact'
import { origin } from './mine'
import { overlaps } from './field'
import type { Scene } from '@babylonjs/core/scene'
import type { Aircraft } from '../flight/aircraft'
import type { Environment } from '../render/environment'
import type { Explorer } from '../sim/explorer'
import type { controls } from '../sim/input'
import type { terrain } from '../world/terrain'
import type { vegetation } from '../world/vegetation'
import { ground } from '../world/field'
import { clamp, mix } from '../world/noise'
import { extent, tools, type Bounds, type Brush, type Target, type Tool } from './field'
import type { EarthStore } from './store'
import { aim, protect } from './target'
import { panel } from './menu'
import { study } from './study'

export function terraform(
  scene: Scene,
  p: Explorer,
  craft: Aircraft,
  store: EarthStore,
  env: Environment,
  land: ReturnType<typeof terrain>,
  plants: ReturnType<typeof vegetation>,
  patches: Awaited<ReturnType<typeof caveMeshes>>,
  sound: (action: 'drill' | 'pack' | 'fell' | 'break') => void,
  refreshAtlas: () => void,
  changed: (bounds: Bounds, commit: boolean, volume?: boolean) => void,
) {
  const { earth } = store
  const classes = document.body.classList,
    canvas = scene.getEngine().getRenderingCanvas()!
  let input: ReturnType<typeof controls>
  let active = false,
    menu = false,
    grid = false,
    levelSet = false
  let anchor: Target | undefined,
    stroke: Tool | undefined,
    last: Target | undefined,
    delay = 0
  let until = 0,
    message = '',
    error = false,
    aimX = 0,
    aimZ = 0,
    yaw = 0,
    pitch = 0
  const brush: Brush = {
    tool: 'Raise',
    radius: 8,
    strength: 1,
    hardness: 0.6,
    level: 0,
    interval: 3,
    square: false,
  }
  const debris = chips(scene, env)
  const rock = drill(store, p, craft, env, patches, changed, say, (hit, r, fill) => {
    if (!fill) debris.strike(p, hit, r)
    sound(fill ? 'pack' : 'drill')
  })
  const mining = () => brush.tool === 'Excavate'
  const site = grounds(store, p, craft, env, plants, brush, refreshAtlas, say, (f, hit) => {
    if (f.kind === 'Trees') plants.fall(f, Math.atan2(f.x - p.x, f.z - p.z))
    else if (f.kind === 'Rocks') debris.strike(p, hit, Math.max(1.5, f.radius * 3))
    sound(f.kind === 'Trees' ? 'fell' : f.kind === 'Rocks' ? 'break' : 'pack')
  })
  const ui = panel(brush, select, () => browse(false), demo, rock, site)
  const bore = study(
    scene,
    p,
    env,
    land,
    plants,
    (b) => {
      for (const id of store.mine.columns.keys()) {
        const o = origin(id)
        if (overlaps(b, o.x + 4, o.z + 4, 4)) return 'Study overlaps an excavation　·　Try V elsewhere'
      }
      return protect(p, craft, b)
    },
    (s) => say(s, true),
  )
  const paused = () => classes.contains('settings') || classes.contains('mapping')
  const clean = () => classes.contains('clean')
  function say(s: string, bad = false) {
    message = s
    until = performance.now() + 1800
    error = bad
  }
  function browse(open: boolean) {
    finish()
    menu = open
    ui.menu(open)
    input.clear()
    if (open && document.pointerLockElement) document.exitPointerLock()
    if (!open) input.capture()
  }
  function toggle() {
    finish()
    site.reset()
    if (bore.active) bore.close()
    classes.remove('clean')
    active = !active
    rock.releaseLevel()
    if (active && underground(store.mine, p)) brush.tool = 'Excavate'
    anchor = undefined
    until = 0
    classes.toggle('terraform', active)
    if (active && !document.pointerLockElement) input.capture()
    input.clear()
    env.brush()
  }
  function demo(meadow: boolean) {
    if (menu) browse(false)
    finish()
    site.reset()
    anchor = undefined
    until = 0
    if (bore.active) bore.close()
    else if (meadow) bore.open({ x: -646, z: -815, y: 62 }, 0)
    else bore.open(aim(p, grid))
    input.clear()
    env.brush()
  }
  function select(tool: Tool) {
    finish()
    site.reset()
    anchor = undefined
    until = 0
    rock.releaseLevel()
    if ((tool === 'Flatten' || tool === 'Smooth') && underground(store.mine, p)) {
      brush.tool = 'Excavate'
      rock.choose(tool)
      return
    }
    if (tool === 'Excavate') {
      rock.choose('Drill')
      rock.settings.fill = false
    }
    brush.tool = tool
    if (tool === 'Paint') site.preparePaint()
  }
  function finish(cancel = false) {
    if (site.active()) site.finish(cancel)
    if (rock.cutting) rock.finish(cancel)
    stroke = last = undefined
    const b = earth.finish(cancel)
    if (b) {
      changed(b, true)
      if (!cancel) store.save()
    }
  }
  function reverse(redo: boolean) {
    finish()
    anchor = undefined
    if (site.active()) return site.reverse(redo)
    if (mining()) return rock.reverse(redo)
    if (underground(store.mine, p)) return say('Switch to 8 for excavation history', true)
    const edit = (redo ? earth.redo : earth.undo).at(-1)
    if (!edit) return say(redo ? 'Nothing to redo' : 'Nothing to undo')
    const reason = protect(p, craft, edit.bounds, edit)
    if (reason) return say(reason, true)
    const b = earth.reverse(redo)!
    changed(b, true)
    store.save()
    say(redo ? 'Stroke restored' : 'Stroke undone')
  }
  function sample() {
    const hit = aim(p, grid)
    if (!hit) return say('Aim at nearby ground', true)
    brush.level = hit.y
    levelSet = true
    say('Reference   ' + hit.y.toFixed(2) + ' m')
  }
  function alternate(): Tool {
    return brush.tool === 'Raise'
      ? 'Lower'
      : brush.tool === 'Lower'
        ? 'Raise'
        : brush.tool === 'Smooth'
          ? 'Restore'
          : 'Smooth'
  }
  function problem(a: Target, b: Target) {
    if (underground(store.mine, p)) return 'Use 8 to excavate underground'
    if (Math.hypot(a.x - b.x, a.z - b.z) > 120) return 'Grade limit   /   120 m'
    return protect(p, craft, extent(a, b, brush.radius))
  }
  function begin(secondary = false) {
    if (stroke || rock.cutting || menu || bore.active || paused() || clean()) return
    until = 0
    if (site.active()) return site.begin(secondary)
    if (mining()) return rock.begin(secondary)
    if (anchor && secondary) {
      anchor = undefined
      return
    }
    const tool = secondary ? alternate() : brush.tool
    const hit = aim(p, grid)
    if (!hit) return say('Aim at ground within 160 m　·　F free camera', true)
    const from = anchor ?? hit
    const issue = problem(from, hit)
    if (issue) return say(issue, true)
    if (tool === 'Grade') {
      if (!anchor) {
        anchor = hit
        return
      }
      earth.dab({ ...brush, tool }, anchor, hit)
      anchor = undefined
      finish()
      return
    }
    if ((tool === 'Flatten' || tool === 'Terrace') && !levelSet) {
      brush.level = hit.y
      levelSet = true
    }
    stroke = tool
    dab(hit, 1)
    delay = 0.17
  }
  function dab(hit: Target, amount: number) {
    if (!stroke) return
    const prior = last ?? hit
    const distance = Math.hypot(hit.x - prior.x, hit.z - prior.z)
    const steps = grid || distance > 32 ? 1 : Math.max(1, Math.ceil(distance / (brush.radius * 0.45)))
    let bounds: Bounds | undefined
    for (let i = 1; i <= steps; i++) {
      const target = { x: mix(prior.x, hit.x, i / steps), z: mix(prior.z, hit.z, i / steps), y: hit.y }
      if (problem(target, target)) continue
      const b = earth.dab({ ...brush, tool: stroke }, target, target, amount)
      if (!b) continue
      if (!bounds) bounds = b
      else {
        bounds.x0 = Math.min(bounds.x0, b.x0)
        bounds.z0 = Math.min(bounds.z0, b.z0)
        bounds.x1 = Math.max(bounds.x1, b.x1)
        bounds.z1 = Math.max(bounds.z1, b.z1)
      }
    }
    if (bounds) changed(bounds, false)
    last = hit
    aimX = p.x
    aimZ = p.z
    yaw = p.yaw
    pitch = p.pitch
  }
  function key(e: KeyboardEvent) {
    const c = e.code
    if (craft.occupied || classes.contains('building') || paused()) return false
    if (menu) {
      if (!e.repeat && ['Escape', 'Tab', 'KeyT'].includes(c)) browse(false)
      return !c.startsWith('Arrow')
    }
    if (c === 'KeyT' && !e.ctrlKey && !e.altKey) {
      if (!e.repeat) toggle()
      return true
    }
    if (
      !active &&
      (/^Digit[890]$/.test(c) || (/^Digit[34]$/.test(c) && underground(store.mine, p))) &&
      !e.ctrlKey &&
      !e.altKey &&
      !e.metaKey
    ) {
      if (!e.repeat) {
        toggle()
        select(tools[(Number(c.at(-1)) + 9) % 10])
      }
      return true
    }
    if (!active) return false
    if (bore.active) {
      if (['Escape', 'KeyV', 'KeyF', 'KeyI', 'KeyB', 'KeyR', 'Tab', 'KeyU'].includes(c)) {
        if (!e.repeat) {
          if (c === 'KeyI') bore.inspect()
          else if (['Escape', 'KeyV', 'KeyF'].includes(c)) {
            bore.close()
            classes.remove('clean')
            input.clear()
          }
        }
        return true
      }
      return false
    }
    // Ctrl is a history modifier in the excavation tool. Leave vertical
    // movement to E/Q so an undo chord cannot nudge the next brush target.
    if ((mining() || site.active()) && c === 'ControlLeft') return true
    if (c === 'KeyF' || c === 'KeyH' || c === 'KeyU' || c === 'KeyP') {
      finish()
      anchor = undefined
      return false
    }
    if (c === 'KeyB' || (!p.airborne && (c === 'KeyE' || c === 'KeyQ'))) {
      if (!e.repeat) say('T to leave terrain tools')
      return true
    }
    if ((e.ctrlKey || e.metaKey) && ['KeyY', 'KeyZ'].includes(c)) {
      if (!e.repeat) reverse(c === 'KeyY' || e.shiftKey)
      return true
    }
    if (/^Digit[0-9]$/.test(c)) {
      if (!e.repeat) select(tools[(Number(c.at(-1)) + 9) % 10])
      return true
    }
    if (brush.tool === 'Paint' && c === 'KeyY') {
      if (!e.repeat) site.sample()
      return true
    }
    if (mining() && (c === 'KeyX' || c === 'KeyZ')) {
      if (!e.repeat) {
        if (c === 'KeyX') rock.swap()
        else rock.lock()
      }
      return true
    }
    if (
      site.active() &&
      ['KeyC', 'KeyR', 'KeyG', 'Equal', 'NumpadAdd', 'NumpadSubtract', 'Minus'].includes(c)
    ) {
      if (!e.repeat) {
        if (c === 'KeyC') site.cycle(e.shiftKey)
        if (c === 'KeyG') site.mode()
        if (c === 'KeyR' && brush.tool === 'Paint') site.paint.square = !site.paint.square
        if (['Equal', 'Minus', 'NumpadAdd', 'NumpadSubtract'].includes(c))
          site.wheel(c === 'Equal' || c === 'NumpadAdd' ? 1 : -1, false, false)
      }
      return true
    }
    if (mining() && c === 'KeyK') {
      if (!e.repeat) rock.presetCut(e.shiftKey)
      return true
    }
    if (mining() && (c === 'BracketLeft' || c === 'BracketRight')) {
      if (!e.repeat) cycle(c === 'BracketLeft' ? -1 : 1)
      return true
    }
    const up = c === 'Equal' || c === 'NumpadAdd'
    if (up || c === 'Minus' || c === 'NumpadSubtract') {
      if (mining()) rock.adjust(up ? 1 : -1, true, rock.settings.name === 'Flatten')
      else if (brush.tool === 'Terrace') brush.interval = clamp(brush.interval + (up ? 0.5 : -0.5), 0.5, 12)
      else {
        if (!levelSet) sample()
        if (levelSet) {
          brush.level = clamp(brush.level + (up ? 0.5 : -0.5), -70, 1180)
          say('Reference   ' + brush.level.toFixed(2) + ' m')
        }
      }
      return true
    }
    if (!['Escape', 'KeyR', 'KeyG', 'KeyC', 'KeyV', 'Tab', 'Enter'].includes(c)) return false
    if (e.repeat) return true
    switch (c) {
      case 'Escape':
        if (stroke || anchor || rock.cutting || site.busy) {
          anchor = undefined
          say('Stroke cancelled')
          finish(true)
        } else toggle()
        break
      case 'Tab':
        classes.remove('clean')
        browse(true)
        break
      case 'KeyV':
        demo(false)
        break
      case 'KeyR':
        if (mining()) {
          finish()
          if (rock.settings.name === 'Drill' || solidBrush(rock.settings.name))
            rock.settings.fill = !rock.settings.fill
          else if (rock.settings.name === 'Flatten') rock.reference()
          else rock.choose(rock.settings.name === 'Smooth' ? 'Polish' : 'Smooth')
        } else brush.square = !brush.square
        break
      case 'KeyG':
        if (mining() && rock.settings.name !== 'Drill') {
          if (solidBrush(rock.settings.name) || rock.settings.name === 'Flatten') rock.align()
          else say('The brush follows the rock')
        } else if (mining()) rock.level()
        else grid = !grid
        break
      case 'KeyC':
        if (mining() && rock.settings.name === 'Flatten') rock.reference()
        else if (mining() && rock.settings.name !== 'Drill') cycle(1)
        else if (mining()) {
          rock.releaseLevel()
          rock.level()
        } else sample()
        break
      case 'Enter':
        begin()
        finish()
    }
    return true
  }
  function cycle(step: number) {
    const i = (brushes.indexOf(rock.settings.name) + step + brushes.length) % brushes.length
    rock.choose(brushes[i])
    until = 0
  }
  canvas.addEventListener('mousedown', (e) => {
    if (!active || document.pointerLockElement !== canvas || menu || bore.active || paused()) return
    if (e.button === 1 && site.active()) site.cycle()
    else if (e.button === 1 && mining()) cycle(1)
    else if (e.button === 1 && !mining()) sample()
    else if (e.button === 0 || e.button === 2) begin(e.button === 2)
  })
  canvas.addEventListener('contextmenu', (e) => {
    if (active) e.preventDefault()
  })
  document.addEventListener('mouseup', () => finish())
  document.addEventListener('pointerlockchange', () => {
    if (!document.pointerLockElement && (stroke || rock.cutting || site.busy)) {
      say('Stroke cancelled')
      finish(true)
    }
  })
  window.addEventListener('blur', () => finish())
  canvas.addEventListener(
    'wheel',
    (e) => {
      if (!active || menu || bore.active || paused()) return
      e.preventDefault()
      const v = -Math.sign(e.deltaY || e.deltaX)
      if (site.active()) site.wheel(v, e.shiftKey, e.altKey)
      else if (mining()) rock.adjust(v, e.shiftKey, e.altKey)
      else if (e.shiftKey) brush.strength = clamp(brush.strength + v * 0.05, 0.1, 1)
      else if (e.altKey) brush.hardness = clamp(brush.hardness + v * 0.05, 0, 0.95)
      else brush.radius = clamp(brush.radius + v, 2, 32)
    },
    { passive: false },
  )
  function update(dt: number) {
    debris.update(dt)
    plants.animate(dt)
    p.excavating = active && (mining() || site.busy)
    if (!active) return
    if (bore.active) {
      if (!p.airborne) bore.close()
      else {
        ui.render(brush.tool, grid, '', '', '', false, bore.reading)
        return
      }
    }
    if (menu || paused() || clean()) {
      env.highlight()
      env.brush()
      return
    }
    if (site.active()) {
      const data = site.update(dt)
      const flash = performance.now() < until
      ui.render(
        brush.tool,
        false,
        data.guide,
        flash ? message : data.reading,
        data.history,
        flash ? error : data.bad,
        '',
        data.last,
        false,
        data,
      )
      return
    }
    if (mining()) {
      const { text, bad, work, mode, spade } = rock.update(dt)
      const flash = performance.now() < until
      ui.render(
        'Excavate',
        false,
        'Wheel radius · Shift depth · G Floor\nX Smooth · Z Pin aim · K Build cuts',
        flash ? message : text,
        store.status + '　·　↶ ' + store.mine.undo.length + '　↷ ' + store.mine.redo.length,
        flash ? error : bad,
        '',
        patches.remaining ? 'Meshing · ' + patches.remaining + ' sections pending' : work,
        mode,
        undefined,
        spade,
      )
      return
    }
    const tool = stroke ?? brush.tool
    // Hold the original horizontal contact while the terrain rises under a stationary pointer.
    const lock = last && p.x === aimX && p.z === aimZ && yaw === p.yaw && pitch === p.pitch
    const hit = last && lock ? { ...last, y: ground(p.heights, last.x, last.z) } : aim(p, grid)
    const from = anchor ?? hit
    const issue = hit && from ? problem(from, hit) : 'Aim at ground within 160 m　·　F free camera'
    let value = issue
    if (hit && from) {
      if (stroke && (delay -= dt) <= 0 && !issue) {
        dab(hit, 0.45)
        delay += 0.09
      }
      const level = tool === 'Flatten' || tool === 'Terrace'
      const y = level && levelSet ? brush.level : from.y
      const grade = tool === 'Grade'
      env.brush(
        from.x,
        from.z,
        brush.radius,
        issue ? -1 : grade || tool === 'Flatten' ? 2 : 1,
        hit.x,
        hit.z,
        brush.hardness,
        brush.square && !grade,
        y,
        grade ? hit.y : y,
        grade,
      )
      if (!issue) {
        value = hit.y.toFixed(2) + ' m'
        if (tool === 'Flatten') value += '　→　' + y.toFixed(2) + ' m'
        if (grade)
          value = anchor
            ? 'End grade　·　' +
              Math.hypot(from.x - hit.x, from.z - hit.z).toFixed(1) +
              ' m　/　' +
              Math.abs(hit.y - from.y).toFixed(1) +
              (hit.y < from.y ? ' m fall' : ' m rise')
            : 'Set start　·　' + value
      }
    } else env.brush()
    const hint =
      tool === 'Grade'
        ? 'Click both ends　·　RMB cancel'
        : tool === 'Terrace'
          ? '±　' + brush.interval + ' m steps　·　C level'
          : tool === 'Flatten'
            ? 'C　Sample level　·　± adjust'
            : tool === 'Lower'
              ? 'Surface only　·　8 for tunnels'
              : 'R　Shape　·　G　Snap'
    const flash = performance.now() < until
    const q = earth.quantities
    const volume = q
      ? (stroke ? 'Stroke' : 'Last') +
        '　·　' +
        Math.round(q.cut) +
        ' m³ cut　/　' +
        Math.round(q.fill) +
        ' m³ fill'
      : ''
    ui.render(
      tool,
      grid,
      hint + '\nWheel size　·　Shift power　·　Alt core',
      flash ? message : value,
      store.status + '　·　↶ ' + earth.undo.length + '　↷ ' + earth.redo.length,
      flash ? error : !!issue,
      '',
      volume,
    )
  }
  return {
    key,
    update,
    bind(i: typeof input) {
      input = i
    },
    get paused() {
      return menu
    },
  }
}
