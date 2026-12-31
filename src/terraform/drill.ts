import {
  profile,
  orientation,
  along,
  dot,
  distance,
  delta,
  solidBrush,
  finishBrush,
  alignments,
  sweep,
  stampAt,
  refine,
  type Stamp,
  type Reference,
  type BrushName,
  type Alignment,
} from './refine'
import { constructionCut, recordCuts, cuts, dimensions, type Cut } from './infrastructure'
import { ground } from '../world/field'
import { column } from './mine'
import type { Explorer } from '../sim/explorer'
import type { Aircraft } from '../flight/aircraft'
import type { EarthStore } from './store'
import type { Environment } from '../render/environment'
import { empty, include, extent, type Target, type Bounds } from './field'
import { fits } from './contact'
import { protect } from './target'
import { uncover, spadeDepth, spadeRadius } from './glasshouse'
import { blocksHistory, fillMask, rememberBuilds } from './outpost'
import { clamp } from '../world/noise'
import type { caveMeshes } from './patches'

export function drill(
  store: EarthStore,
  p: Explorer,
  craft: Aircraft,
  env: Environment,
  patches: ReturnTypeOfPatches,
  changed: (bounds: Bounds, commit: boolean, volume: boolean) => void,
  say: (s: string, bad?: boolean) => void,
  effect: (hit: Target, r: number, fill: boolean) => void,
) {
  const { mine } = store
  const settings = profile()
  // Remember the last cutting and finishing setups independently. Never
  // carry a world-space point into a recalled brush or a different tool.
  let cuttingProfile = profile(),
    finishingProfile = { ...profile(), name: 'Smooth' as BrushName, radius: 1.5, strength: 0.45 }
  let frozen: Reference | undefined
  function restore(next: ReturnType<typeof profile>) {
    const { name, align, radius, depth, level, fill, strength, length, height, offset, yaw, tilt } = next
    finish()
    releaseLevel()
    Object.assign(settings, {
      name,
      align,
      radius,
      depth,
      level,
      fill,
      strength,
      length,
      height,
      offset,
      yaw,
      tilt,
    })
    samples = quantity = 0
  }
  function swap() {
    if (finishBrush(settings.name)) {
      finishingProfile = { ...settings }
      restore(cuttingProfile)
    } else {
      cuttingProfile = { ...settings }
      restore(finishingProfile)
    }
    say(settings.name + ' · X to switch back')
  }
  function lock() {
    finish()
    if (frozen) {
      frozen = undefined
      return say('Aim released')
    }
    if (preset) return say('G for manual cuts before pinning', true)
    const hit = mine.ray(p, p.yaw, p.pitch, 0)?.hit
    if (!hit) return say('Aim at rock to pin', true)
    frozen = { point: hit, frame: orientation(mine, hit, p.yaw, p.pitch, settings) }
    say('Aim pinned · Z to release')
  }
  let handDig = false
  let cutting = false,
    backfill = false,
    delay = 0,
    previous: Target | undefined,
    quantity = 0
  let height: number | undefined
  function depth(v: number) {
    settings.depth = clamp(v, 0, Math.floor(settings.radius * 3) * 0.25)
  }
  let preset: Cut | undefined
  let follow = false
  let guides: Stamp[] = []
  function presetCut(toggle = false) {
    finish()
    frozen = undefined
    if (toggle) {
      follow = !follow
      if (preset) {
        say(follow ? 'Cut along view heading' : 'Cut along compass axes')
        return
      }
    }
    const next = cuts[preset ? (cuts.indexOf(preset) + 1) % cuts.length : 0]
    releaseLevel()
    preset = next
    Object.assign(settings, dimensions(next))
    say(next + ' · Cut from feet · Face into rock')
  }
  function resize(v: number) {
    preset = undefined
    settings.radius = clamp(v, 1, 8)
    depth(settings.depth)
  }
  const bedrock = mine.keel ? -840 : 0.6
  function problem(a: Target, b = a, fill = backfill) {
    const r = settings.radius
    if (Math.min(a.y, b.y) < bedrock) return 'Bedrock　·　Aim above lake level'
    const reason = protect(p, craft, extent(a, b, r + 0.5), 'excavate')
    if (reason) return reason
    if (fill && !p.airborne) {
      const dx = b.x - a.x,
        dz = b.z - a.z
      const t = clamp(((p.x - a.x) * dx + (p.z - a.z) * dz) / Math.max(0.001, dx * dx + dz * dz))
      const dy = Math.max(0, p.y - 1.75 - Math.max(a.y, b.y), Math.min(a.y, b.y) - p.y - 0.1)
      if (Math.hypot(a.x + t * dx - p.x, a.z + t * dz - p.z, dy) < r + 0.65) return 'Step back before filling'
    }
    return ''
  }
  // Level mode keeps a flat walking surface under the rounded cut.
  const bed = (y: number) =>
    settings.level ? Math.max(bedrock, y - Math.min(1.73, settings.radius * 0.9)) : -Infinity
  function target() {
    const fill = cutting ? backfill : settings.fill
    const level = settings.level && height !== undefined
    const depth = fill ? -Math.min(settings.depth, settings.radius * 0.4) : settings.depth
    const ray = frozen
      ? {
          point: along(frozen.point, frozen.frame.axis, depth),
          hit: frozen.point,
          distance: distance(p, frozen.point),
        }
      : mine.ray(level ? { x: p.x, y: height!, z: p.z } : p, p.yaw, level ? 0 : p.pitch, depth)
    if (!ray) return
    const site = p.structures.glasshouse
    if (site?.contains(ray.hit)) {
      const contact = ray.hit
      const radius = Math.min(spadeRadius, settings.radius)
      const issue = fill
        ? 'Use Ctrl Z to restore soil here'
        : ray.distance > 96
          ? 'Move closer'
          : protect(p, craft, extent(contact, contact, radius + 1), 'spade')
      return { point: contact, contact, fill, issue, distance: ray.distance, site, radius }
    }
    const point = ray.point
    const jump = previous ? Math.hypot(point.x - previous.x, point.y - previous.y, point.z - previous.z) : 0
    const issue =
      ray.distance > 96
        ? 'Pin out of reach · Z to release'
        : jump > settings.radius * 2.4
          ? 'Release and aim again'
          : problem(previous ?? point, point, fill)
    return {
      point,
      issue,
      fill,
      distance: ray.distance,
      contact: ray.hit,
      site: undefined,
      radius: settings.radius,
    }
  }
  let pin: Reference | undefined, strokePlane: Reference | undefined, lastShape: Stamp | undefined
  let samples = 0
  let lastFinish: Stamp | undefined
  function choose(name: BrushName) {
    finish()
    frozen = undefined
    preset = undefined
    if (name !== settings.name) {
      if (finishBrush(name) !== finishBrush(settings.name)) {
        if (finishBrush(name)) cuttingProfile = { ...settings }
        else finishingProfile = { ...settings }
      }
      settings.name = name
      settings.align = name === 'Box' ? 'Level' : name === 'Flatten' ? 'Surface' : 'Aim'
      settings.fill = false
      releaseLevel()
    }
    quantity = samples = 0
  }
  function align(to?: Alignment) {
    finish()
    frozen = undefined
    preset = undefined
    settings.align = to ?? alignments[(alignments.indexOf(settings.align) + 1) % alignments.length]
    pin = undefined
    settings.offset = 0
  }
  function reference() {
    finish()
    if (pin) {
      pin = undefined
      settings.offset = 0
      return say('Plane released')
    }
    const hit = mine.ray(p, p.yaw, p.pitch, 0)?.hit
    if (!hit || ground(mine.h, hit.x, hit.z) - hit.y < 0.035)
      return say('Aim at an excavated wall, floor or ceiling', true)
    pin = { point: hit, frame: orientation(mine, hit, p.yaw, p.pitch, settings) }
    settings.offset = 0
    say('Plane pinned　·　C to release')
  }
  function adjust(v: number, shift = false, alt = false) {
    preset = undefined
    // Shape dimensions and reference planes stay fixed during a held stroke.
    if (cutting && settings.name !== 'Drill') finish()
    if (alt && settings.name === 'Box') settings.height = clamp(settings.height + v * 0.5, 1, 12)
    else if (alt && settings.name === 'Flatten')
      settings.offset = clamp(Math.round(settings.offset * 10 + v) / 10, -1, 1)
    else if (!shift) resize(settings.radius + v * 0.25)
    else if (finishBrush(settings.name))
      settings.strength = clamp(Math.round(settings.strength * 20 + v) / 20, 0.1, 1)
    else if (solidBrush(settings.name)) settings.length = clamp(settings.length + v * 0.5, 1, 16)
    else depth(settings.depth + v * 0.25)
  }
  function formTarget() {
    const fill = solidBrush(settings.name) && (cutting ? backfill : settings.fill)
    const ref = pin ?? strokePlane
    let stamp: Stamp,
      contact: Target,
      issue = ''
    if (lastShape && !fill && !frozen) {
      // A held cut advances down the original axis. Stop at a breakthrough
      // instead of jumping across open air to a distant hillside.
      const { point, frame, halfLength: l } = lastShape
      contact = along(point, frame.axis, l)
      const probe = along(contact, frame.axis, 0.32)
      if (mine.value(probe.x, probe.y, probe.z) >= 0) return
      stamp = { ...lastShape, point: along(point, frame.axis, 2 * l - 0.5) }
    } else if (preset) {
      stamp = constructionCut(p, preset, fill, follow)
      contact = stamp.point
    } else {
      const hit = frozen?.point ?? mine.ray(p, p.yaw, p.pitch, 0)?.hit
      if (!hit) return
      contact = hit
      const f = frozen?.frame ?? orientation(mine, contact, p.yaw, p.pitch, settings)
      stamp = stampAt(contact, settings, f, fill, ref)
      if (
        settings.name === 'Flatten' &&
        Math.abs(dot(delta(contact, stamp.point), stamp.frame.axis)) > stamp.halfLength - 0.2
      )
        issue = 'Aim closer to the reference plane'
      if (
        finishBrush(settings.name) &&
        (!mine.columns.has(column(contact.x, contact.z)) ||
          ground(mine.h, contact.x, contact.z) - contact.y < 0.035)
      )
        issue = 'Aim at excavated rock'
      if (solidBrush(settings.name) && dot(stamp.frame.axis, delta(contact, p)) <= 0.02)
        issue = 'Turn the cut into the rock'
    }
    const { center: o, half: t } = sweep(stamp, lastFinish)
    if (distance(p, contact) > 96) issue = 'Move closer to continue'
    if (o.y < bedrock || (solidBrush(settings.name) && o.y - t.y + 1 < bedrock))
      issue = 'Bedrock　·　Aim higher'
    if (previous && finishBrush(settings.name) && distance(previous, contact) > settings.radius * 2.4)
      issue = 'Release and aim again'
    const bounds = { x0: o.x - t.x, x1: o.x + t.x, z0: o.z - t.z, z1: o.z + t.z }
    if (!issue) issue = protect(p, craft, bounds, 'excavate')
    if (!issue && fill && !p.airborne) {
      // Reject even partial overlap with the explorer's standing capsule.
      const { axis, right, up } = stamp.frame
      for (let dy = -1.65; dy <= 0.16; dy += 0.15) {
        const q = delta({ x: p.x, y: p.y + dy, z: p.z }, o)
        const x = dot(q, right),
          y = dot(q, up)
        if (
          Math.abs(dot(q, axis)) <= stamp.halfLength + 0.42 &&
          (stamp.name === 'Cylinder'
            ? Math.hypot(x, y) <= stamp.radius + 0.42
            : Math.abs(x) <= stamp.radius + 0.42 && Math.abs(y) <= stamp.halfHeight + 0.42)
        ) {
          issue = 'Step back before filling'
          break
        }
      }
    }
    return { stamp, contact, issue, bounds }
  }
  function formPass() {
    const hit = formTarget()
    if (!hit || hit.issue) {
      if (hit?.issue) say(hit.issue, true)
      finish()
      return
    }
    const { stamp, contact } = hit
    if (stamp.name === 'Flatten' && !pin && !strokePlane) strokePlane = { point: contact, frame: stamp.frame }
    let blocked = false
    const mask = stamp.fill || finishBrush(stamp.name) ? fillMask(p.structures, hit.bounds) : undefined
    const edit = refine(
      mine,
      stamp,
      () => {
        blocked = !fits(mine, p)
        return !blocked
      },
      lastFinish,
      mask?.reserved,
    )
    if (mask?.clipped && !blocked) say('Kept rock clear of your build')
    if (!edit) {
      if (blocked) say('Step clear of the brush', true)
      else if (!samples && !mask?.clipped)
        say(
          stamp.fill
            ? 'No excavation to fill'
            : finishBrush(stamp.name)
              ? 'No change　·　Aim at uneven excavated rock'
              : 'Aim at solid rock',
        )
      // Keep a held smoothing brush live as it moves over a flat stretch.
      if (blocked || solidBrush(stamp.name)) finish()
      return
    }
    samples += edit.samples
    quantity += edit.count * 0.125
    previous = contact
    if (preset && !stamp.fill) guides.push(stamp)
    if (solidBrush(stamp.name)) lastShape = stamp
    else lastFinish = stamp
    changed(edit.bounds, false, true)
    effect(contact, Math.min(settings.radius, 3), stamp.fill || finishBrush(stamp.name))
    if (stamp.fill) finish()
  }
  function formPreview() {
    const hit = formTarget()
    const fill = cutting ? backfill : settings.fill
    if (hit) env.refinement(hit.stamp, !!hit.issue)
    else env.brush()
    const text = hit
      ? hit.issue ||
        (preset
          ? preset +
            ' · ' +
            ((Math.round((Math.atan2(hit.stamp.frame.axis.x, hit.stamp.frame.axis.z) * 180) / Math.PI) +
              360) %
              360) +
            '° · Centre X ' +
            Math.round(hit.stamp.point.x) +
            ' Z ' +
            Math.round(hit.stamp.point.z)
          : distance(p, hit.contact).toFixed(1) +
            ' m away　·　' +
            hit.stamp.point.y.toFixed(1) +
            ' m elevation')
      : 'Aim at rock within 96 m'
    return {
      text,
      spade: undefined,
      bad: !!hit?.issue,
      mode: fill,
      work: patches.busy
        ? 'Meshing…'
        : (cutting ? 'Stroke' : 'Last') +
          '　' +
          (finishBrush(settings.name) ? samples + ' samples' : quantity.toFixed(1) + ' m³') +
          '　·　' +
          mine.blocks.size +
          ' blocks',
    }
  }
  function advance() {
    if (settings.name !== 'Drill') return formPass()
    const hit = target()
    if (!hit || hit.issue) {
      if (hit?.issue) say(hit.issue, true)
      finish()
      return
    }
    // A stroke that breaks through into open air must never switch back
    // to the full-sized drill on the far wall.
    if (handDig && !hit.site) return finish()
    if (hit.site) {
      handDig = true
      const edit = uncover(mine, hit.site, hit.contact, hit.radius)
      previous = undefined
      if (!edit) {
        say('Firm ground · Move along the edge')
        finish()
        return
      }
      delay = 0.36
      quantity += edit.count * 0.125
      changed(edit.bounds, false, true)
      effect(hit.contact, hit.radius, false)
      return
    }
    const { point: b } = hit,
      a = previous ?? b,
      r = settings.radius
    const length = Math.hypot(b.x - a.x, b.y - a.y, b.z - a.z)
    const n = Math.max(1, Math.ceil(length / (r * 0.38)))
    const bounds = empty()
    const mask = backfill ? fillMask(p.structures, extent(a, b, r + 1)) : undefined
    // Overlap the samples on a held stroke to leave a walkable floor.
    for (let i = 1; i <= n; i++) {
      const t = i / n
      const edit = mine.stamp(
        { x: a.x + t * (b.x - a.x), y: a.y + t * (b.y - a.y), z: a.z + t * (b.z - a.z) },
        r,
        backfill,
        bed(b.y),
        mask?.reserved,
      )
      if (!edit) continue
      quantity += edit.count * 0.125
      include(bounds, edit.bounds.x0, edit.bounds.z0)
      include(bounds, edit.bounds.x1, edit.bounds.z1)
    }
    if (mask?.clipped) say('Kept rock clear of your build')
    if (!Number.isFinite(bounds.x0)) {
      if (!mask?.clipped) say(backfill ? 'No excavation to fill' : 'Aim at solid ground')
      finish()
      return
    }
    effect(hit.contact, r, backfill)
    if (settings.level) height = b.y
    previous = b
    changed(bounds, false, true)
  }
  function begin(secondary: boolean) {
    if (secondary && finishBrush(settings.name)) {
      if (settings.name === 'Flatten') reference()
      else choose(settings.name === 'Smooth' ? 'Polish' : 'Smooth')
      return
    }
    guides = []
    samples = 0
    cutting = true
    backfill = settings.fill !== secondary
    previous = undefined
    quantity = 0
    delay = solidBrush(settings.name) ? Math.max(0.39, settings.length / 16) : 0.29
    advance()
  }
  function finish(cancel = false) {
    handDig = false
    strokePlane = lastShape = lastFinish = undefined
    cutting = false
    previous = undefined
    const b = mine.finish(cancel, () => {
      if (fits(mine, p)) return true
      cancel = false
      say('Move clear of the tunnel to undo', true)
      return false
    })
    if (!b) return
    changed(b, true, true)
    if (!cancel) rememberBuilds(p.structures, mine.undo.at(-1)!)
    if (!cancel && preset) recordCuts(mine, preset, guides)
    if (!cancel) store.save(true)
    else quantity = 0
  }
  function reverse(redo: boolean) {
    finish()
    const edit = (redo ? mine.redo : mine.undo).at(-1)
    if (!edit) return say(redo ? 'Nothing to redo' : 'Nothing to undo')
    const why = protect(p, craft, edit.bounds, 'history')
    if (why) return say(why, true)
    if (blocksHistory(p.structures, edit, redo))
      return say('Move the newer build before restoring rock', true)
    const b = mine.reverse(redo, () => fits(mine, p))
    if (!b) return say('Move clear of the rock first', true)
    changed(b, true, true)
    store.save(true)
    samples = quantity = 0
    say(
      (redo ? 'Excavation redone' : 'Excavation undone') +
        ' · ' +
        (redo ? mine.redo : mine.undo).length +
        ' left',
    )
  }
  function update(dt: number) {
    if (cutting && (delay -= dt) <= 0 && !patches.busy) {
      delay = solidBrush(settings.name) ? Math.max(0.2, settings.length / 16) : 0.16
      advance()
    }
    if (settings.name !== 'Drill') return formPreview()
    const hit = target()
    if (hit) {
      const { x, y, z } = hit.point
      env.brush(
        x,
        z,
        hit.radius,
        hit.issue ? -1 : 1,
        x,
        z,
        0.55,
        false,
        y,
        hit.site ? y - spadeDepth : hit.fill ? -100 : bed(y),
        false,
        hit.fill ? -1 : 1,
      )
    } else env.brush()
    const text = hit
      ? hit.issue ||
        (hit.site
          ? 'Clear soil around the ribs · Floor protected'
          : hit.distance.toFixed(1) + ' m away　·　' + hit.point.y.toFixed(1) + ' m elevation')
      : 'Aim at rock within 96 m'
    return {
      spade: hit?.site ? hit.radius : undefined,
      text,
      bad: !!hit?.issue,
      work:
        (patches.busy ? 'Meshing…' : (cutting ? 'Stroke' : 'Last') + '　' + quantity.toFixed(1) + ' m³') +
        '　·　' +
        mine.blocks.size +
        ' blocks',
      mode: cutting ? backfill : settings.fill,
    }
  }
  function level() {
    finish()
    frozen = undefined
    settings.level = !settings.level
    height = undefined
    say(settings.level ? 'Aim level for a flat floor' : 'Free drilling')
  }
  function releaseLevel() {
    frozen = undefined
    preset = undefined
    pin = undefined
    settings.offset = 0
    height = undefined
    settings.level = false
  }
  return {
    settings,
    swap,
    lock,
    restore,
    get locked() {
      return !!frozen
    },
    presetCut,
    get follow() {
      return follow
    },
    get preset() {
      return preset
    },
    choose,
    align,
    adjust,
    reference,
    get pinned() {
      return !!pin
    },
    update,
    finish,
    begin,
    reverse,
    resize,
    depth,
    level,
    releaseLevel,
    get cutting() {
      return cutting
    },
    get height() {
      return height === undefined ? undefined : bed(height)
    },
  }
}
type ReturnTypeOfPatches = Awaited<ReturnType<typeof caveMeshes>>
