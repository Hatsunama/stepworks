import { test } from 'node:test'
import assert from 'node:assert/strict'
import { drawGear } from '../src/games/wall/gear.ts'
import { createRide, type Ride } from '../src/games/wall/ride.ts'

function render(ride: Ride, reduced = false, width = 960, height = 540) {
  const calls: unknown[][] = []
  let depth = 0
  const ctx = new Proxy({
    save() { depth++ },
    restore() { assert.ok(--depth >= 0) },
  }, {
    get(target, key) {
      return target[key] ?? ((...args) => {
        assert.ok(depth > 0)
        for (const arg of args) if (typeof arg === 'number') assert.ok(Number.isFinite(arg))
        calls.push([key, ...args])
        return { addColorStop() {} }
      })
    },
  })
  drawGear(ctx, width, height, Object.freeze(ride), reduced)
  assert.equal(depth, 0)
  assert.ok(calls.some(([method]) => method === 'fill'))
  return calls
}

for (const sport of ['bike', 'snow'] as const) {
  test(sport + ' gear responds to inputs and suppresses trail vibration in reduced motion', () => {
    const ride = createRide(sport)
    const neutral = render(ride)
    assert.notDeepEqual(neutral, render({ ...ride, steer: 1 }))
    assert.notDeepEqual(neutral, render({ ...ride, tuck: 1 }))
    assert.notDeepEqual(neutral, render({ ...ride, height: 1 }))
    const moved = { ...ride, distance: 17 }
    assert.notDeepEqual(neutral, render(moved))
    assert.deepEqual(render(ride, true), render(moved, true))
    render({ ...moved, height: 2, steer: -1, tuck: 1 }, false, 360, 780)
  })
}
