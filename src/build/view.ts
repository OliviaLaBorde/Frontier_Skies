import { blockPoint, coordinates } from './bounds'
import { CreateLineSystem } from '@babylonjs/core/Meshes/Builders/linesBuilder'
import { Color3 } from '@babylonjs/core/Maths/math.color'
import { Vector3 } from '@babylonjs/core/Maths/math.vector'
import { DynamicTexture } from '@babylonjs/core/Materials/Textures/dynamicTexture'
import type { Mesh } from '@babylonjs/core/Meshes/mesh'
import type { Scene } from '@babylonjs/core/scene'
import type { Environment } from '../render/environment'
import { Geometry } from '../render/geometry'
import {
  degrees,
  span,
  covers,
  type XYZ,
  footing,
  incline,
  local,
  openness,
  operable,
  slab,
  type Part,
} from './parts'
import type { Motion } from './architecture'
import { model, leaf } from './models'
import type { Structures } from './structures'

import { LightRig, addressable } from './lighting/rig'
import { infrastructurePrints } from './infrastructure/paint'
import { prints } from './furniture/prints'
import { workshopPrints } from './furniture/workshopPrints'
import { furnishing, stock } from './furniture/inventory'
import { repeats } from './repeats'
import { panels, type MovePanel } from './panels'

// Soft occlusion where a furnishing touches a flat support. Bake one quad
// into the cell's transparent stream. Skip free-height and natural terrain.
function contact(g: Geometry, site: Structures, p: Part) {
  if (!furnishing(p.kind)) return
  const { fit, w, d } = stock[p.kind]
  if (fit !== 'floor' && fit !== 'small') return
  for (const { part, boxes } of site.near(p.x, p.z, 0)) {
    if (part === p || (!slab(part.kind) && !furnishing(part.kind) && part.kind !== 'bench')) continue
    const support = boxes.find((b) => covers(b, p.x, p.z) && Math.abs(b.y + b.h * 0.5 - p.y) < 0.002)
    if (!support) continue
    // Use a small offset above rug fibres on decks. Keep tabletop shading
    // within the bounds of the receiving board.
    const floor = slab(part.kind),
      y = p.y + (floor ? 0.016 : 0.0015)
    const size = support.axes ?? support
    const center = floor ? { x: 0, z: 0 } : coordinates(support, p.x, p.z)
    const ext = floor ? { w, d } : span(w, d, degrees(p) - (support.axes ? degrees(part) : 0))
    const W = ext.w * 0.5,
      D = ext.d * 0.5
    const pad = Math.min(floor ? 0.34 : 0.078, 0.56 * Math.min(W, D))
    const limit = (u: number, c: number, r: number) => (floor ? u : Math.min(c + r, Math.max(c - r, u)))
    const a = limit(center.x - W - pad, 0, size.w / 2),
      b = limit(center.x + W + pad, 0, size.w / 2)
    const l = limit(center.z - D - pad, 0, size.d / 2),
      r = limit(center.z + D + pad, 0, size.d / 2)
    function point(u: number, v: number): [number, number, number] {
      const pt = floor ? local(p, u, 0, v) : blockPoint(support!, u, v)
      return [pt.x, y, pt.z]
    }
    const airy = [
      'chair',
      'swivel',
      'stool',
      'writingDesk',
      'coffee',
      'dining',
      'labTable',
      'workbench',
      'telescope',
      'roundTable',
    ].includes(p.kind)
    const color =
      (Math.round((255 * (W - pad * 0.8)) / (W + pad)) << 16) |
      (Math.round((255 * (D - pad * 0.8)) / (D + pad)) << 8)
    g.quad(point(a, l), point(b, l), point(b, r), point(a, r), color, airy ? -0.32 : -0.52, [
      (a - center.x) / (W + pad),
      (l - center.z) / (D + pad),
      (b - a) / (W + pad),
      (r - l) / (D + pad),
    ])
    return
  }
}
function signs(scene: Scene) {
  const t = new DynamicTexture('site labels', { width: 2048, height: 1280 }, scene, true)
  const ctx = t.getContext() as CanvasRenderingContext2D
  infrastructurePrints(ctx)
  prints(ctx)
  ctx.scale(2, 1)
  for (let i = 0; i < 4; i++) {
    ctx.fillStyle = '#1d2933'
    ctx.fillRect(0, i * 128, 512, 128)
    ctx.fillStyle = i === 3 ? '#ffb244' : '#e4eae9'
    ctx.textAlign = 'center'
    ctx.font = 'bold 54px Consolas,monospace'
    ctx.fillText(['//  ACCESS  //', 'FS  |  04', '//  OPEN  //', 'VTOL   12 M'][i], 256, i * 128 + 83)
    for (const x of [10, 491]) {
      ctx.fillStyle = '#efb458'
      ctx.fillRect(x, i * 128 + 18, 9, 92)
    }
  }
  ctx.translate(0, 512)
  ctx.fillStyle = '#082330'
  ctx.fillRect(0, 0, 512, 512)
  ctx.fillStyle = '#95fbef'
  ctx.textAlign = 'left'
  ctx.font = 'bold 16px Consolas,monospace'
  ctx.fillText('▲  FRONTIER   /   FIELD TERMINAL', 21, 32)
  ctx.fillStyle = '#e3b066'
  ctx.fillText('FS–04', 439, 32)
  ctx.strokeStyle = '#366674'
  ctx.lineWidth = 1.5
  for (let i = 0; i <= 10; i++) {
    ctx.beginPath()
    ctx.moveTo(18, 54 + i * 20)
    ctx.lineTo(323, 54 + i * 20)
    ctx.stroke()
    ctx.beginPath()
    ctx.moveTo(18 + i * 30, 54)
    ctx.lineTo(18 + i * 30, 254)
    ctx.stroke()
  }
  ctx.strokeStyle = '#65c3bf'
  ctx.lineWidth = 2
  for (let i = 0; i < 9; i++) {
    ctx.beginPath()
    for (let j = 0; j <= 300; j += 3)
      ctx.lineTo(18 + j, 217 - i * 12 + Math.sin(j * 0.039 + i * 0.295) * 21 + Math.sin(j * 0.091) * 7)
    ctx.stroke()
  }
  ctx.fillStyle = '#9eadb4'
  for (let i = 0; i < 4; i++) {
    const y = 76 + i * 49
    ctx.fillText(['LINK', 'SIGNAL', 'STORAGE', 'POWER'][i], 349, y)
    for (let j = 0; j < 11; j++) {
      ctx.fillStyle = j > 9 - i ? '#335064' : i === 2 ? '#efa766' : '#85eadd'
      ctx.fillRect(349 + j * 13, y + 9, 10, 8)
    }
    ctx.fillStyle = '#adc5c9'
  }
  workshopPrints(ctx)
  t.update(false)
  return t
}
export function constructionView(scene: Scene, env: Environment, site: Structures) {
  const materials = env.structureMaterials(signs(scene))
  let revision = -1,
    ghost: Mesh | undefined,
    ghostKey = '',
    rigidGhost: Mesh | undefined,
    rigidKey = ''
  const groupCache = new Map<string, { pieces: Part[]; meshes: Mesh[] }>()
  const doors = new Map<
    string,
    {
      leaves: { move: MovePanel; pose: Motion }[]
      socks: Mesh[]
      open: number
      part: Part
      initialized: boolean
    }
  >()
  const pending = new Set<() => void>()
  const rig = new LightRig(site, materials.fixtures)
  const instance = repeats(scene, materials, rig)
  let repeated = new Set<Part>()
  const valid = new Vector3(0.25, 1, 0.8),
    invalid = new Vector3(1, 0.23, 0.13)
  let outline: ReturnType<typeof CreateLineSystem> | undefined
  function highlight(ids: Set<string>) {
    outline?.dispose()
    outline = undefined
    const lines: Vector3[][] = []
    for (const id of ids)
      for (const b of site.entries.get(id)?.boxes ?? []) {
        for (const i of [-1, 1])
          for (const j of [-1, 1])
            for (const k of [-1, 1]) {
              const size = b.axes ?? b
              const u = i * (size.w / 2 + 0.015),
                v = k * (size.d / 2 + 0.015)
              const point = (x: number, z: number) => {
                const q = blockPoint(b, x, z)
                return new Vector3(q.x, b.y + j * (b.h / 2 + 0.015), q.z)
              }
              const pt = point(u, v)
              lines.push(
                [pt, point(u - i * Math.min(0.31, size.w * 0.44), v)],
                [pt, pt.add(new Vector3(0, -j * Math.min(0.31, b.h * 0.44), 0))],
                [pt, point(u, v - k * Math.min(0.31, size.d * 0.44))],
              )
            }
      }
    if (!lines.length) return
    outline = CreateLineSystem('Selected pieces', { lines, useVertexAlpha: false }, scene)
    outline.color = new Color3(0.28, 1, 0.92)
    outline.isPickable = false
  }
  function preview(items: Part[], reason: string) {
    const key = JSON.stringify(items)
    materials.ghost.setVector3('guide', reason ? invalid : valid)
    if (key === ghostKey) return
    ghostKey = key
    ghost?.dispose()
    ghost = undefined
    // Only the foundation piers and approach change shape over terrain.
    // Move the rest of a furnished preview as one mesh while aiming.
    const rigid: Part[] = [],
      fitted: Part[] = []
    const furnished = items.some((p) => furnishing(p.kind))
    for (const p of items) {
      if (furnished && p.kind !== 'bayDeck' && p.kind !== 'apron' && !footing(p.kind) && !incline(p.kind))
        rigid.push(p)
      else fitted.push(p)
    }
    const origin = rigid[0]
    const shape = rigid
      .map((p) =>
        [
          p.kind,
          p.rot,
          p.angle,
          p.digit,
          p.active,
          p.rise,
          (p.x - origin.x).toFixed(4),
          (p.y - origin.y).toFixed(4),
          (p.z - origin.z).toFixed(4),
        ].join(','),
      )
      .join('|')
    if (shape !== rigidKey) {
      rigidKey = shape
      rigidGhost?.dispose()
      rigidGhost = undefined
      if (origin) {
        const mesh = new Geometry()
        for (const p of rigid)
          model(
            mesh,
            mesh,
            { ...p, x: p.x - origin.x, y: p.y - origin.y, z: p.z - origin.z },
            site.sample,
            true,
          )
        rigidGhost = mesh.mesh('furnishings preview', scene, materials.ghost)
        rigidGhost.alphaIndex = 5
      }
    }
    if (rigidGhost) rigidGhost.position.set(origin.x, origin.y, origin.z)
    if (!fitted.length) return
    const g = new Geometry()
    for (const p of fitted) model(g, g, p, site.sample, true)
    ghost = g.mesh('placement', scene, materials.ghost)
    ghost.alphaIndex = 5
  }
  function sync() {
    revision = site.revision
    const groups = new Map<string, Part[]>()
    const lights: Part[] = []
    for (const { part: p } of site.entries.values()) {
      // Door state changes replace the part (including its indicator), but
      // never require regenerating the rest of a furnished building.
      const key = [Math.floor(p.x / 32), Math.floor(p.y / 16), Math.floor(p.z / 32), +operable(p.kind)].join(
        ',',
      )
      if (!groups.has(key)) groups.set(key, [])
      groups.get(key)!.push(p)
      if (addressable(p)) lights.push(p)
    }
    rig.sync(lights)
    const prior = repeated
    repeated = instance([...site.entries.values()].map((e) => e.part))
    const previous = new Map([...doors].map(([id, d]) => [id, d.open]))
    for (const [key, old] of groupCache) {
      const parts = groups.get(key)
      if (
        parts &&
        parts.length === old.pieces.length &&
        parts.every((p, i) => p === old.pieces[i] && prior.has(p) === repeated.has(p))
      )
        continue
      old.meshes.forEach((m) => m.dispose())
      for (const part of old.pieces) doors.delete(part.id)
      groupCache.delete(key)
    }
    for (const [key, pieces] of groups)
      if (!groupCache.has(key)) {
        const g = new Geometry(),
          glass = new Geometry()
        const moving: Mesh[] = []
        const solidPanels = panels(g, pending),
          glassPanels = panels(glass, pending)
        for (const part of pieces) {
          if (repeated.has(part)) {
            contact(glass, site, part)
            continue
          }
          if (!operable(part.kind) && part.kind !== 'sock') {
            const first = g.colors.length
            model(g, glass, addressable(part) ? { ...part, active: true } : part, site.sample)
            if (addressable(part)) rig.tag(g, part, first)
            contact(glass, site, part)
            continue
          }
          const tracks: { solid: Geometry; pane: Geometry; pose: Motion }[] = []
          model(g, glass, part, site.sample, false, (pose) => {
            const solid = new Geometry(),
              pane = new Geometry()
            tracks.push({ solid, pane, pose })
            return [solid, pane]
          })
          if (part.kind === 'door')
            for (const side of [-1, 1])
              tracks.push({
                solid: leaf(side, part),
                pane: new Geometry(),
                pose: (t) => ({ x: side * (0.451 + 0.915 * t) }),
              })
          const leaves: { move: MovePanel; pose: Motion }[] = []
          const socks: Mesh[] = []
          for (const { solid, pane, pose } of tracks)
            for (const geo of [solid, pane]) {
              if (!geo.indices.length) continue
              if (part.kind !== 'sock') {
                leaves.push({ move: (geo === solid ? solidPanels : glassPanels).add(geo), pose })
                continue
              }
              const mesh = geo.mesh(
                part.kind + ' leaf',
                scene,
                geo === solid ? materials.solid : materials.glass,
              )
              materials.attach(mesh)
              moving.push(mesh)
              socks.push(mesh)
            }
          doors.set(part.id, {
            part,
            leaves,
            socks,
            open: previous.get(part.id) ?? openness(part),
            initialized: false,
          })
        }
        const meshes: Mesh[] = []
        if (operable(pieces[0].kind)) {
          const solid = solidPanels.create('panels ' + key, scene, materials.solid)
          const panes = glassPanels.create('moving glass ' + key, scene, materials.glass)
          if (solid) meshes.push(solid)
          if (panes) meshes.push(panes)
        } else {
          if (g.indices.length) meshes.push(g.mesh('outpost ' + key, scene, materials.solid))
          if (glass.indices.length) meshes.push(glass.mesh('glazing ' + key, scene, materials.glass))
        }
        meshes.forEach((m) => {
          materials.attach(m)
          m.freezeWorldMatrix()
        })
        groupCache.set(key, { pieces, meshes: meshes.concat(moving) })
      }
  }
  let clock = 0
  function update(eye: Vector3, dt: number, windX = 0, windZ = 0, look: XYZ) {
    clock += dt
    let dirty = revision !== site.revision
    if (dirty) sync()
    for (const d of doors.values()) {
      const p = d.part,
        target = openness(p)
      if (p.kind === 'sock') {
        const speed = Math.hypot(windX, windZ)
        for (const mesh of d.socks) {
          mesh.position.set(p.x, p.y + 4.5, p.z)
          mesh.rotation.y = Math.atan2(windX, windZ) + 0.079 * Math.sin(clock * 3 + p.x)
          mesh.rotation.x = 0.07 + 1.1 * Math.exp(-speed * 0.38) + 0.041 * Math.sin(clock * 7 + p.z)
        }
        continue
      }
      if (d.initialized && target === d.open) continue
      d.initialized = true
      if (target !== d.open) {
        d.open +=
          Math.sign(target - d.open) *
          Math.min(dt * (p.kind === 'bayGate' ? 0.8 : 2.7), Math.abs(target - d.open))
        dirty = true
      }
      const t = p.kind === 'shutters' ? d.open : d.open * d.open * (3 - 2 * d.open)
      for (const { move, pose } of d.leaves) {
        const { x = 0, y = 0, z = 0, angle = 0, sx = 1, sy = 1 } = pose(t)
        const v = local(p, x, y, z)
        move(v, (degrees(p) * Math.PI) / 180 + angle, sx, sy)
      }
    }
    for (const flush of pending) flush()
    pending.clear()
    rig.update(eye, look, env.night, dt)
    return dirty
  }
  return { highlight, preview, update, materials, rig }
}
