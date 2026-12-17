import { test } from 'node:test'
import assert from 'node:assert/strict'
import { createScenery, projection } from '../src/games/wall/scenery.ts'

const start = { distance: 0, x: 0, height: 0, tuck: 0 }

test('gates grow on approach and steering right moves both posts left by the rider offset', () => {
  const view = projection(960, 540, start)
  const far = view(40)
  const near = view(8)
  assert.ok(far.scale < near.scale && far.y < near.y)
  const right = projection(960, 540, { ...start, x: 1.4 })(8)
  assert.ok(Math.abs(right.x + right.scale * 1.4 - near.x) < 1e-6)
  assert.equal(right.y, near.y)
  const jump = projection(960, 540, { ...start, height: 1 })(8)
  assert.ok(Math.abs(jump.y - near.y - near.scale) < 1e-6)
})

test('both trails draw through the finish without offscreen canvas or invalid coordinates', () => {
  const draw = createScenery()
  let fills = 0, depth = 0
  const ctx = new Proxy({
    save() { depth++ }, restore() { depth-- }, fill() { fills++ },
  }, {
    get(target, key) {
      return target[key] ?? ((...args) => {
        for (const arg of args) if (typeof arg === 'number') assert.ok(Number.isFinite(arg))
        return { addColorStop() {} }
      })
    },
  })
  for (const sport of ['bike', 'snow']) {
    for (const distance of [0, 10, 69.99, 70]) {
      fills = 0
      const markers = ['gate', 'ramp', 'rock'].map((kind, i) => ({kind, z: 10 * (i + 1), halfWidth: 1, x: i}))
      draw(ctx, 400, 700, { ...start, distance, sport, markers, length: 70, halfWidth: 4 }, true)
      assert.ok(fills > 0)
      assert.equal(depth, 0)
    }
  }
})
