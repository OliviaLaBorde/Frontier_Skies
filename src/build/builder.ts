import { isDesign, locationOf, originalId } from '../living/discoveries'
import {
  candidate,
  canTurn,
  capture,
  connected,
  contents,
  refinish,
  channels,
  type Channel,
  instantiate,
  relative,
  turn,
  type Transfer,
} from './creative'
import { linkRange, gateBlocked, nearestGate, role, prompts, seatPose } from './facilities'
import { facilityPanel } from './facilityPanel'
import type { Journal } from '../living/journal'
import type { Climate } from '../living/climate'
import type { navigation } from '../living/navigation'
import { inspectLight } from './lighting/panel'
import { addressable } from './lighting/rig'
import { toggleLights } from './lighting/kit'
import type { ConstructionCue } from '../audio/sound'
import type { Scene } from '@babylonjs/core/scene'
import type { FreeCamera } from '@babylonjs/core/Cameras/freeCamera'
import type { Aircraft } from '../flight/aircraft'
import type { Explorer } from '../sim/explorer'
import type { Environment } from '../render/environment'
import type { controls } from '../sim/input'
import {
  blocks,
  openness,
  degrees,
  catalogue,
  deckTile,
  squareTile,
  distanceTo,
  operable,
  type Part,
} from './parts'
import { aim, type Aim, replacement, validate, validateToggle, type Options } from './placement'
import { constructionMenu } from './menu'
import { constructionView } from './view'
import { openProject, type SaveStatus } from './project'
import { clamp } from '../world/noise'
import { gate, marking } from './infrastructure/kit'
import { attached } from './furniture/fit'
import { furnishing, stock } from './furniture/inventory'

export async function builder(
  scene: Scene,
  camera: FreeCamera,
  env: Environment,
  p: Explorer,
  craft: Aircraft,
  seed: number | string,
  cue: (action: ConstructionCue) => void,
) {
  const site = p.structures
  const view = constructionView(scene, env, site)
  let input: ReturnType<typeof controls>
  let active = false,
    palette = false,
    selected = 0,
    status: SaveStatus = 'Saved',
    until = 0,
    feedback = '',
    lastRevision = -1
  const opts: Options = { tool: 'foundation', rot: 0, offset: 0, finish: 0, snap: 'Join' }
  const marked = new Set<string>()
  let transfer: Transfer | undefined,
    pin: Aim | undefined,
    dx = 0,
    dz = 0
  const current = () => Array.from(marked, (id) => site.entries.get(id)!.part)
  let journal: Journal | undefined
  const available = (kind: string) => !isDesign(kind) || !!journal?.discoveries.has(kind)
  const ui = constructionMenu(
    select,
    paint,
    () => browse(false),
    opts,
    current,
    (plan) => {
      browse(false)
      start(plan.items, 'Blueprint', plan.name)
    },
    (parts, keys) => {
      browse(false)
      if (keys) repaint(parts, keys)
      else {
        marked.clear()
        for (const item of parts) marked.add(item.id)
        view.highlight(marked)
        until = 0
      }
    },
    available,
  )
  const project = await openProject(site, seed, (value) => {
    status = value
  })
  const canvas = scene.getEngine().getRenderingCanvas()!
  const classes = document.body.classList
  let tuning = false
  const paused = () => tuning || classes.contains('settings') || classes.contains('mapping')
  function sync() {
    if (lastRevision === site.revision) return
    lastRevision = site.revision
    craft.body.sync(site)
  }
  sync()
  function resetFine() {
    dx = dz = 0
    pin = undefined
    opts.rot = opts.offset = 0
    opts.angle = undefined
  }
  function cancel() {
    ui.editing('normal')
    marked.clear()
    transfer = undefined
    resetFine()
    view.highlight(marked)
    until = 0
  }
  function select(index: number) {
    const direction = index < selected ? -1 : 1
    while (!available(catalogue[(index + catalogue.length) % catalogue.length][0])) index += direction
    cancel()
    selected = (index + catalogue.length) % catalogue.length
    opts.tool = catalogue[selected][0]
    ui.selection(selected, opts.finish)
    if (palette) browse(false)
  }
  function paint(index: number) {
    opts.finish = index % 4
    ui.selection(selected, opts.finish)
  }
  select(0)
  function browse(open: boolean, blue = false) {
    palette = open
    input.clear()
    classes.toggle('palette', open)
    if (open) ui.open(blue)
    else if (document.activeElement instanceof HTMLInputElement) document.activeElement.blur()
    if (open && document.pointerLockElement) document.exitPointerLock()
    if (!open) input.capture()
  }
  function toggle() {
    active = !active
    classes.toggle('building', active)
    classes.remove('clean')
    input.clear()
    until = 0
    if (!active) {
      cancel()
      view.preview([], '')
    }
    if (active && !document.pointerLockElement) input.capture()
  }
  const target = () => aim(site, camera.position, p.yaw, p.pitch, transfer?.ignore)
  function mark(all: boolean, children = false) {
    const hit = target().hit
    if (!hit) return say('Aim at an existing piece')
    if (transfer) cancel()
    if (all || children) for (const id of (children ? contents : connected)(site, hit)) marked.add(id)
    else if (!marked.delete(hit.id)) marked.add(hit.id)
    resetFine()
    until = 0
    view.highlight(marked)
    ui.editing(marked.size ? 'select' : 'normal')
  }
  function picked() {
    if (marked.size) return current()
    const hit = target().hit
    return hit ? [hit] : []
  }
  function start(parts: Part[], mode: 'Move' | 'Duplicate' | 'Blueprint', label: string = mode) {
    if (parts.some((p) => !available(p.kind))) return say('Discover these designs in this world first')
    const move = mode === 'Move'
    if (!parts.length) return say('Aim at a piece or select with V')
    const items = move
      ? relative(parts)
      : instantiate(mode === 'Blueprint' ? parts : capture(parts), project.parts)
    if (!items) return say('No free circuits · Unlink a light group')
    cancel()
    transfer = {
      items,
      before: move ? parts : [],
      label,
      ignore: new Set(move ? parts.map((p) => p.id) : []),
    }
    ui.editing('transfer')
    if (move) view.highlight(transfer.ignore)
  }
  function sample() {
    const hit = target().hit
    if (!hit) return say('Aim at an existing piece')
    const { inner, outer, tint, smoked, finish, digit } = hit
    Object.assign(opts, { inner, outer, tint, smoked, finish, digit })
    select(catalogue.findIndex(([k]) => k === hit.kind))
    // In Join, structural sockets already contribute the host heading.
    if (opts.snap !== 'Join' || furnishing(hit.kind) || addressable(hit)) {
      opts.rot = hit.rot
      opts.angle = hit.angle
    }
    ui.redraw()
    say('Sampled ' + catalogue[selected][1])
  }
  const preview = () => candidate(site, pin ?? target(), opts, dx, dz, transfer)
  function supports(drop: Part[], add: Part[]) {
    if (!drop.length) return false
    const ids = new Set(drop.map((p) => p.id)),
      next = new Map(add.map((p) => [p.id, p]))
    return drop.some((p) => attached(site, p, ids, next.get(p.id)))
  }
  function say(text: string) {
    if (!active) {
      craft.signal(text)
      return
    }
    feedback = text
    until = performance.now() + 990
  }
  function check(before: Part[], after: Part[]) {
    for (const item of after) {
      if (!available(item.kind)) return 'Discover this design in this world first'
      if (
        item.id.startsWith('original:') &&
        (!isDesign(item.kind) || item.id !== originalId(item.kind) || !journal?.discoveries.get(item.kind))
      )
        return 'Original returned to site'
    }
    if (supports(before, after)) return 'Include supported objects first'
    for (const item of before) {
      for (const b of blocks(item, site.sample))
        if (distanceTo(b, craft.x, craft.z) < 5 && Math.abs(b.y + b.h / 2 - craft.groundY) < 0.24)
          return 'Move aircraft clear of this edit'
    }
    return validate(after, p, craft, new Set(before.map((item) => item.id)))
  }
  function edit(before: Part[], after: Part[], action: string) {
    const reason = check(before, after)
    if (reason) {
      say(reason)
      return
    }
    project.edit(before, after)
    sync()
    cue(after.length ? 'fit' : 'remove')
    if (marked.size || transfer) cancel()
    else if (pin) {
      pin = undefined
      dx = dz = 0
    }
    // A placed deck is the next datum. Repeating the initial lift would
    // build a staircase, and repeating the angle would rotate every tile.
    if (!before.length && after.length && opts.snap === 'Join' && deckTile(opts.tool)) {
      opts.offset = 0
      if (squareTile(opts.tool)) opts.rot = 0
    }
    if (
      !before.length &&
      after.length &&
      opts.snap === 'Join' &&
      opts.angle &&
      !furnishing(opts.tool) &&
      !addressable(after[0])
    ) {
      opts.rot = 0
      opts.angle = undefined
    }
    say(action)
    return true
  }
  function repaint(parts = picked(), keys: Channel[] = [...channels]) {
    if (!parts.length) return say('Aim at a piece or select with V')
    const painted = refinish(parts, opts, keys)
    // A finish-only edit cannot move a support or change a collider.
    project.edit(parts, painted, 'finish')
    sync()
    cue('fit')
    cancel()
    say('Repainted · ' + parts.length)
  }
  function execute(command: 'place' | 'remove' | 'replace', repeat = false) {
    if (transfer && command !== 'place') {
      cancel()
      return
    }
    if (marked.size) {
      if (command === 'remove') edit(current(), [], 'Removed · ' + marked.size)
      else if (command === 'place') mark(false)
      else say('Clear selection before replacing')
      return
    }
    if (command === 'place') {
      const c = preview()
      if (c.issue) return say(c.issue)
      const batch = transfer,
        angle = degrees(opts),
        lift = opts.offset
      const item = c.items[0]
      if (
        !batch &&
        item &&
        isDesign(item.kind) &&
        journal &&
        locationOf(item.kind, journal, site) === 'carried'
      )
        item.id = originalId(item.kind)
      const done = edit(batch?.before ?? [], c.items, (batch?.label ?? catalogue[selected][1]) + ' placed')
      if (done && repeat && batch && !batch.before.length) {
        const items = instantiate(batch.items, project.parts)
        if (!items) return say('Placed · No free circuits for another copy')
        transfer = { ...batch, items }
        Object.assign(opts, turn(angle), { offset: lift })
        ui.editing('transfer')
        until = 0
      }
      return
    }
    const hit = target().hit
    if (!hit) {
      say('Aim at an existing piece')
      return
    }
    if (command === 'remove') {
      edit([hit], [], 'Removed ' + hit.kind)
      return
    }
    const next = replacement(hit, opts)
    if (!next) {
      say('Choose a compatible piece')
      return
    }
    edit([hit], [next], 'Replaced ' + hit.kind)
  }
  let panel: ReturnType<typeof facilityPanel>
  let seat: ReturnType<typeof seatPose> | undefined
  function connect(book: Journal, c: Climate, atlas: ReturnType<typeof navigation>) {
    journal = book
    book.onReturn = (kind) => project.releaseOriginal(originalId(kind))
    ui.selection(selected, opts.finish)
    panel = facilityPanel(
      p,
      craft,
      book,
      c,
      atlas,
      (item) => remote(item),
      (resume) => {
        tuning = false
        classes.remove('tuning')
        input.clear()
        if (resume) input.capture()
      },
    )
    function use(item: Part) {
      const task = role(item)
      if (task === 'seat') {
        if (!p.grounded || p.swimming || p.climbing) return say('Stand on solid ground to sit')
        const pose = seatPose(item, p)
        // Seats can be placed under overhangs or have objects on top.
        for (const entry of site.near(pose.x, pose.z, 0.2)) {
          if (entry.part === item) continue
          if (
            entry.boxes.some(
              (b) => distanceTo(b, pose.x, pose.z) < 0.18 && Math.abs(b.y - pose.y) < b.h / 2 + 0.21,
            )
          )
            return say('Seat obstructed')
        }
        if (site.mine?.columns.size && site.mine.value(pose.x, pose.y, pose.z) <= 0)
          return say('Seat obstructed')
        p.stop()
        input.clear()
        seat = pose
        p.yaw = pose.yaw
        p.pitch = 0.08
        classes.add('seated')
      } else if (task === 'atlas') atlas.open()
      else {
        input.clear()
        if (document.pointerLockElement) document.exitPointerLock()
        tuning = true
        classes.add('tuning')
        panel.show(item)
      }
      cue('switch')
    }
    useFacility = use
  }
  let useFacility: (p: Part) => void
  function seatKey(e: KeyboardEvent) {
    if (!seat) return false
    if (['KeyE', 'Escape', 'Space', 'KeyW', 'KeyA', 'KeyS', 'KeyD', 'KeyR'].includes(e.code) && !e.repeat) {
      seat = undefined
      input.clear()
      classes.remove('seated')
      if (e.code === 'KeyR') return false
    }
    return !['KeyL', 'KeyN', 'KeyP', 'F3'].includes(e.code)
  }
  function changeDoor(d: Part, next: Part) {
    project.edit([d], [next], false)
    cue('door')
    sync()
  }
  function remote(origin: Part | Aircraft) {
    const door = nearestGate(site, origin)
    if (!door) return 'No hangar gate within ' + linkRange + ' m'
    if (gateBlocked(door, p, craft)) return 'Hangar blocked · Clear the doorway'
    changeDoor(door, { ...door, active: !door.active })
    return (
      'Hangar ' +
      (door.active ? 'closing' : 'opening') +
      ' · ' +
      Math.round(Math.hypot(origin.x - door.x, origin.z - door.z)) +
      ' m'
    )
  }
  function interaction() {
    if (
      craft.occupied ||
      active ||
      seat ||
      p.airborne ||
      !project.parts.length ||
      classes.contains('terraform')
    )
      return
    const a = target()
    if (a.hit && role(a.hit) && a.distance < (role(a.hit) === 'seat' ? 2.6 : 3.4)) return a.hit
    if (a.hit && a.distance < (addressable(a.hit) ? 10 : 4.8) && (operable(a.hit.kind) || addressable(a.hit)))
      return a.hit
    // An open door has no collider down its centre. Check the opening
    // within arm's reach when looking through the frame.
    let closest: Part | undefined,
      best = 3.35
    for (const { part: d } of site.near(p.x, p.z, 4)) {
      if (!operable(d.kind)) continue
      if (d.kind === 'hatch') {
        if (Math.abs(p.y - d.y) > 3.35 || Math.hypot(p.x - d.x, p.z - d.z) > 2.2) continue
        if ((p.y - d.y) * Math.sin(p.pitch) > 0.35) return d
        continue
      }
      if (Math.abs(p.y - d.y - 1.45) > 1.64) continue
      const dx = d.x - p.x,
        dz = d.z - p.z,
        len = Math.hypot(dx, dz)
      if (
        len < best &&
        len < a.distance + 0.6 &&
        (len < 1.1 || dx * Math.sin(p.yaw) + dz * Math.cos(p.yaw) > len * 0.52)
      ) {
        best = len
        closest = d
      }
    }
    return closest
  }
  function saveLights(edits: Part[]) {
    project.setLights(edits)
    view.rig.preview()
    cue('switch')
  }
  function operate(d: Part) {
    if (addressable(d)) return saveLights(toggleLights(project.parts, d))
    if (role(d)) return useFacility(d)
    const next = { ...d, active: !d.active }
    if (d.kind === 'shutters') delete next.blind
    if (d.kind === 'bayGate' ? gateBlocked(d, p, craft) : validateToggle(next, p, craft)) {
      say(d.kind === 'hatch' ? 'Hatch blocked' : 'Opening blocked')
      return
    }
    changeDoor(d, next)
  }
  function key(e: KeyboardEvent) {
    if (paused()) return false
    const code = e.code
    if (craft.occupied) {
      if (code !== 'KeyK') return false
      if (!e.repeat) craft.signal(remote(craft))
      return true
    }
    if (!active && (code === 'BracketLeft' || code === 'BracketRight')) {
      const hit = interaction()
      if (hit?.kind === 'shutters') {
        const level = clamp(openness(hit) + (code === 'BracketLeft' ? -0.25 : 0.25))
        if (level !== openness(hit))
          changeDoor(hit, { ...hit, active: level === 1, blind: level > 0 && level < 1 ? level : undefined })
        return true
      }
    }
    if (palette) {
      if (!e.repeat && /^Digit[1-9]$/.test(code)) ui.assign(Number(code.slice(-1)) - 1)
      if (!e.repeat && (code === 'Tab' || code === 'Escape' || code === 'KeyB')) browse(false)
      return true
    }
    if (code === 'KeyI' && !classes.contains('terraform')) {
      if (e.repeat) return true
      const hit = target().hit
      if (!hit || !addressable(hit)) {
        say('Aim at a light or wall switch')
        return true
      }
      input.clear()
      if (document.pointerLockElement) document.exitPointerLock()
      tuning = true
      classes.add('tuning')
      inspectLight(hit, project.parts, view.rig, (edits) => {
        tuning = false
        classes.remove('tuning')
        if (edits.length) saveLights(edits)
        input.clear()
        input.capture()
      })
      return true
    }
    if (code === 'KeyB') {
      if (!e.repeat) toggle()
      return true
    }
    if (code === 'KeyE' && !p.airborne) {
      if (active) return true
      const d = interaction()
      if (!d) return false
      if (!e.repeat) operate(d)
      return true
    }
    if (!active) return false
    if (e.ctrlKey || e.metaKey) {
      if (code === 'KeyD' || code === 'KeyS') {
        if (!e.repeat && !transfer) {
          if (code === 'KeyD') start(picked(), 'Duplicate')
          else {
            if (!marked.size) mark(false)
            if (marked.size) browse(true, true)
          }
        }
        return true
      }
      if (code !== 'KeyZ' && code !== 'KeyY') return false
      if (!e.repeat) {
        cancel()
        // A removed foundation may have been sculpted over since its removal.
        say(project.reverse(code === 'KeyY' || e.shiftKey, (drop, add) => !check(drop, add)))
        sync()
      }
      return true
    }
    if (/^Digit[1-9]$/.test(code)) {
      if (!e.repeat) select(ui.slots()[Number(code.slice(-1)) - 1])
      return true
    }
    const up = ['Equal', 'NumpadAdd', 'PageUp'].includes(code)
    if (up || ['Minus', 'NumpadSubtract', 'PageDown'].includes(code)) {
      opts.offset = clamp(opts.offset + (up ? 1 : -1) * (e.shiftKey ? 0.01 : 0.2), -12, 24)
      until = 0
      return true
    }
    if (code.startsWith('Arrow')) {
      if (!pin) pin = target()
      const n = e.shiftKey ? 0.01 : 0.05
      const x = code === 'ArrowRight' ? n : code === 'ArrowLeft' ? -n : 0,
        z = code === 'ArrowUp' ? n : code === 'ArrowDown' ? -n : 0
      dx = clamp(dx + x * Math.cos(p.yaw) + z * Math.sin(p.yaw), -3, 3)
      dz = clamp(dz + z * Math.cos(p.yaw) - x * Math.sin(p.yaw), -3, 3)
      until = 0
      return true
    }
    if ((code === 'BracketLeft' || code === 'BracketRight') && canTurn(opts, transfer)) {
      Object.assign(opts, turn(degrees(opts) + (code === 'BracketLeft' ? -1 : 1) * (e.shiftKey ? 1 : 15)))
      until = 0
      return true
    }
    if (!transfer && opts.tool === 'number' && (code === 'BracketLeft' || code === 'BracketRight')) {
      if (!e.repeat) opts.digit = ((opts.digit ?? 1) + (code === 'BracketLeft' ? 9 : 1)) % 10
      until = 0
      return true
    }
    const handled = [
      'KeyV',
      'KeyM',
      'KeyY',
      'KeyZ',
      'Escape',
      'Tab',
      'KeyR',
      'KeyG',
      'KeyC',
      'KeyX',
      'Delete',
      'Enter',
      'Digit0',
      'KeyP',
    ]
    if (!handled.includes(code)) return false
    if (e.repeat) return true
    until = 0
    switch (code) {
      case 'KeyV':
        mark(e.shiftKey, e.altKey)
        break
      case 'KeyM':
        if (!transfer) start(picked(), 'Move')
        break
      case 'KeyY':
        sample()
        break
      case 'KeyP':
        if (!transfer) repaint()
        break
      case 'KeyZ':
        pin = pin ? undefined : target()
        dx = dz = 0
        break
      case 'Escape':
        if (marked.size || transfer || pin) cancel()
        else toggle()
        break
      case 'Tab':
        browse(true)
        break
      case 'KeyR':
        if (e.shiftKey && canTurn(opts, transfer)) {
          if (opts.snap === 'Join') say('G · Choose Free or Grid to match view')
          else {
            const original = transfer?.items.length === 1 ? degrees(transfer.items[0]) : 0
            Object.assign(opts, turn((p.yaw * 180) / Math.PI - original))
          }
        } else opts.rot = (opts.rot + 1) % 4
        break
      case 'Digit0':
        dx = dz = opts.offset = 0
        pin = undefined
        opts.angle = undefined
        break
      case 'KeyG':
        opts.snap = opts.snap === 'Join' ? 'Grid' : opts.snap === 'Grid' ? 'Free' : 'Join'
        // Free uses world heading and height. Join takes these from the
        // tile under the reticle, even when the tool hasn't changed.
        if (opts.snap === 'Join' && !transfer && deckTile(opts.tool)) resetFine()
        break
      case 'KeyC':
        paint(opts.finish + 1)
        break
      case 'KeyX':
        if (transfer) {
          const hit = (pin ?? target()).hit
          if (!hit) {
            say('Aim at the heading to copy')
            break
          }
          if (!canTurn(opts, transfer)) {
            say('Use a quarter turn for this piece')
            break
          }
          const first = transfer.items[0]
          const follows =
            transfer.items.length === 1 &&
            opts.snap === 'Join' &&
            !furnishing(first.kind) &&
            !addressable(first)
          Object.assign(opts, turn(follows ? 0 : degrees(hit) - degrees(first)))
          until = 0
        } else execute('replace')
        break
      case 'Delete':
        execute('remove')
        break
      case 'Enter':
        execute('place', e.shiftKey)
        break
    }
    return true
  }
  canvas.addEventListener('mousedown', (e) => {
    if (!active || palette || paused() || document.pointerLockElement !== canvas) return
    if (e.button === 1) {
      e.preventDefault()
      sample()
      return
    }
    if (e.button === 2 && (marked.size || pin)) {
      cancel()
      return
    }
    if (e.button === 0 || e.button === 2) execute(e.button === 0 ? 'place' : 'remove', e.shiftKey)
  })
  canvas.addEventListener('contextmenu', (e) => {
    if (active) e.preventDefault()
  })
  canvas.addEventListener(
    'wheel',
    (e) => {
      if (!active || palette || paused()) return
      e.preventDefault()
      if (e.shiftKey) opts.offset = clamp(opts.offset - Math.sign(e.deltaY) * 0.2, -12, 24)
      else if (!transfer && !marked.size) select(selected + Math.sign(e.deltaY))
    },
    { passive: false },
  )
  function update(dt: number) {
    const d = interaction()
    panel.update()
    ui.operate.hidden = !d && !seat
    classes.toggle('operating', !!d || !!seat)
    if (seat) ui.operate.textContent = 'E　Stand up　 /　Space'
    else if (d && role(d)) ui.operate.textContent = 'E　' + prompts[role(d)!]
    else if (d?.kind === 'shutters')
      ui.operate.textContent =
        'E　' + (d.active ? 'Lower' : 'Raise') + ' blinds　 /　[ ]　' + Math.round(openness(d) * 100) + '%'
    else if (d)
      ui.operate.textContent =
        'E　' +
        (operable(d.kind)
          ? (d.active ? 'Close ' : 'Open ') +
            (d.kind === 'hatch'
              ? 'hatch'
              : gate(d.kind)
                ? d.kind === 'blast'
                  ? 'blast door'
                  : 'hangar'
                : 'door')
          : (d.active ? 'Switch off' : 'Switch on') +
            (d.kind === 'switchPanel' ? ' circuit' : '') +
            '　 /　I　Adjust')
    const txt = project.parts.length + (project.parts.length === 1 ? ' piece' : ' pieces') + '  ·  ' + status
    if (ui.save.textContent !== txt) ui.save.textContent = txt
    ui.save.classList.toggle('error', status === 'Session only' || status === 'Save failed')
    if (
      pin &&
      Math.hypot(pin.x - camera.position.x, pin.y - camera.position.y, pin.z - camera.position.z) > 30
    ) {
      pin = undefined
      dx = dz = 0
      say('Pin out of reach')
    }
    if (active && !palette && !paused() && marked.size) {
      view.preview([], '')
      ui.fit(
        performance.now() < until ? feedback : marked.size + ' selected',
        false,
        'Alt V  ·  Contents     /     Shift V  ·  Connected',
        'Tab  ·  Filter selection or replace finishes     /     Esc  ·  Clear',
      )
    } else if (active && !palette && !paused()) {
      const a = pin ?? target()
      const c = candidate(site, a, opts, dx, dz, transfer)
      const reason = c.issue || (transfer ? check(transfer.before, c.items) : validate(c.items, p, craft))
      view.preview(c.items, reason)
      const focus = a.hit ? '   /   ' + catalogue.find((d) => d[0] === a.hit!.kind)![1] : ''
      const tips: Partial<Record<Options['tool'], string>> = {
        cabin: 'Aim at a pad to add a walkway',
        column: 'R  ·  Above or below the deck',
        ramp: 'Aim at a deck edge to fit the ground',
        stairs: 'Add a floor by aiming at the stairs',
        foundation: 'Aim down at a clearing or try F for an aerial view',
        ladder: 'Join to a hatch or the edge of an upper deck',
        hatch: 'Aim at a wall to cap a room, then add a ladder',
        curve: 'Aim at a radius deck to follow its edge',
        roundFloor: 'Join to a curved facade for a matching roof',
        triFloor: 'Join to a diagonal wall for a matching roof',
        diagonal: 'Aim at a triangular deck to follow the cut',
        clad: 'Aim at a wall · R twice for the opposite face',
        trim: 'Aim at a wall · R twice for the opposite face',
        gable: 'Aim at either end of a pitched roof',
        ridge: 'Aim at a pitched roof',
        hangar: 'Aim at level ground · R turns the approach · K in Dig for a bay cut',
        number: '[ / ]  ·  Select numeral     X  ·  Update',
        passage: 'Aim at the rear blast door or end of a walkway',
        tube: 'Join a walkway or aim at the centre from the Bore entrance',
        shaftKit: 'Walk toward ladder · E opens upper hatch',
        bayGate: 'Join a hangar deck · E operates on foot',
        lodge: 'Face the front terrace toward the view with R',
      }
      const tip = marking(opts.tool)
        ? (tips[opts.tool] ?? 'Aim at a deck · R turns')
        : furnishing(opts.tool)
          ? stock[opts.tool].fit === 'wall'
            ? 'Aim at either face of a wall'
            : stock[opts.tool].fit === 'small'
              ? 'Aim down onto a surface · R rotates'
              : 'Aim at a floor · R rotates'
          : opts.snap !== 'Join'
            ? deckTile(opts.tool)
              ? (opts.snap === 'Free' ? 'G' : 'G twice') + ' · Join floor edges'
              : ''
            : deckTile(opts.tool) && c.label === 'Extend deck'
              ? 'Following deck edge · G for Grid'
              : a.hit && replacement(a.hit, opts)
                ? 'X  ·  Replace target'
                : opts.tool === 'cabin' && a.hit?.kind === 'pad'
                  ? opts.offset
                    ? '0  ·  Reset height for a walkway'
                    : ''
                  : (tips[opts.tool] ?? '')
      ui.fit(
        performance.now() < until
          ? feedback
          : reason ||
              (!transfer && isDesign(opts.tool) && journal
                ? (locationOf(opts.tool, journal, site) === 'carried' ? 'Original' : 'Replica') + '  ·  Ready'
                : c.label + '  ·  Ready'),
        !!reason,
        opts.snap +
          '   /   ' +
          degrees(c.items[0] ?? opts) +
          '°   /   ' +
          (opts.offset >= 0 ? '+' : '') +
          opts.offset.toFixed(2) +
          ' m' +
          (transfer ? ' / Y ' + c.y.toFixed(2) + ' m' : '') +
          (pin ? '   /   Pinned ' + dx.toFixed(2) + ' , ' + dz.toFixed(2) : focus),
        transfer
          ? c.items.length +
              ' pcs   /   Enter to place' +
              (!transfer.before.length ? '  ·  Shift Enter repeat' : '') +
              (canTurn(opts, transfer) ? '  ·  X Align' : '')
          : a.hit && addressable(a.hit)
            ? 'I  ·  Adjust light or circuit'
            : tip +
              (canTurn(opts, transfer)
                ? '   [ ]  15° · Shift 1°   ·   Z Pin' +
                  (opts.snap === 'Join' ? '' : '   ·   Shift R Face view')
                : ''),
      )
    } else view.preview([], '')
    return view.update(camera.position, dt, craft.windX, craft.windZ, {
      x: Math.sin(camera.rotation.y) * Math.cos(camera.rotation.x),
      y: -Math.sin(camera.rotation.x),
      z: Math.cos(camera.rotation.y) * Math.cos(camera.rotation.x),
    })
  }
  return {
    bind: (v: typeof input) => {
      input = v
    },
    update,
    connect,
    seatKey,
    get seat() {
      return seat
    },
    materials: view.materials,
    key,
    get paused() {
      return palette || tuning
    },
    glow: () => view.rig.ambient(camera.position),
    setLightLimit: (limit: number) => view.rig.setLimit(limit),
    get lights() {
      return view.rig.count + ' / ' + view.rig.total + ' powered'
    },
    get saveStatus() {
      return status
    },
    get count() {
      return project.parts.length
    },
  }
}
export type Builder = Awaited<ReturnType<typeof builder>>
