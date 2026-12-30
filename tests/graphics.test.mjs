import assert from 'node:assert/strict'
import test from 'node:test'
import {
  activeGraphics,
  defaults,
  graphicsKey,
  presets,
  treeRadius,
  readGraphics,
  saveGraphics,
} from '../src/render/graphics.ts'
import { ResolutionBudget } from '../src/render/response.ts'

test('preset radii and render scales retain the stock geometry and pixel budgets', () => {
  assert.deepEqual(
    Object.values(presets).map((g) => Math.round(treeRadius(true, g.trees))),
    [71, 99, 134],
  )
  assert.deepEqual(
    Object.values(presets).map((g) => Math.round(treeRadius(false, g.trees))),
    [60, 83, 112],
  )
  assert.deepEqual(
    Object.values(presets).map((g) => Math.round(100 / g.scale ** 2)),
    [55, 100, 138],
  )
  const p = defaults(false)
  p.custom.terrain = 135
  assert.equal(activeGraphics(p).adaptive, 0)
  assert.equal(activeGraphics(p).terrain, 100)
  assert.equal(activeGraphics({ ...p, quality: 'custom' }).terrain, 135)
  assert.deepEqual(activeGraphics(defaults()), presets.balanced)
})

test('legacy native preference migrates, saved custom fields are independently validated', () => {
  const values = new Map([['frontier.resolution', 'native']])
  Object.defineProperty(globalThis, 'localStorage', {
    configurable: true,
    value: {
      getItem: (key) => values.get(key) ?? null,
      setItem: (key, value) => values.set(key, value),
    },
  })
  assert.deepEqual(readGraphics(), defaults(false))
  const p = defaults()
  p.quality = 'custom'
  Object.assign(p.custom, {
    scale: 0.85,
    cap: 45,
    lights: 12,
    water: 0,
    canopy: 400,
    density: 0,
    terrain: 147,
  })
  assert.ok(saveGraphics(p))
  assert.deepEqual(readGraphics(), p)
  values.set(
    graphicsKey,
    JSON.stringify({
      quality: '__proto__',
      custom: {
        cap: 1,
        scale: -1,
        water: 50000,
        density: 37,
        trees: '100',
        terrain: 181,
        shadowRange: 122,
        shadow: 0,
        lights: null,
      },
    }),
  )
  const expected = defaults(false)
  expected.custom.shadowRange = 122
  assert.deepEqual(readGraphics(), expected)
  values.set(graphicsKey, '{')
  assert.deepEqual(readGraphics(), defaults())
  Object.defineProperty(globalThis, 'localStorage', {
    get: () => {
      throw Error('Storage disabled')
    },
  })
  assert.deepEqual(readGraphics(), defaults())
  assert.equal(saveGraphics(p), false)
})

test('capped rendering preserves resolution at target and recovers after genuine overload', () => {
  for (const cap of [30, 45, 60, 90, 120, 144]) {
    const budget = new ResolutionBudget()
    for (let i = 0; i < 60; i++) budget.sample(1, cap, cap)
    assert.equal(budget.scale, 1)
    for (let i = 0; i < 12; i++) budget.sample(1, 18, cap)
    assert.equal(budget.scale, 0.68)
    for (let i = 0; i < 60; i++) budget.sample(1, cap, cap)
    assert.equal(budget.scale, 1)
  }
})
