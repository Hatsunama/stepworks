import { test } from 'node:test'
import assert from 'node:assert/strict'
import { createRide, advance } from '../src/games/wall/ride.ts'

test('snow turns more slowly, steering recenters and held dips only boost once', () => {
  const bike = createRide('bike'), snow = createRide('snow')
  for (const r of [bike, snow]) advance(r, {steer:1, tuck:0}, .2)
  assert.ok(bike.x > snow.x && snow.x > 0)
  for (const r of [bike, snow]) {
    const speed = r.speed
    r.markers = [{kind:'ramp', z:r.distance + .1, x:r.x, halfWidth:1}]
    advance(r, {steer:0, tuck:1}, .4)
    assert.ok(r.height > .5 && r.score > 0 && r.speed > speed)
    advance(r, {steer:0, tuck:1}, 5)
    assert.equal(r.height, 0)
    assert.ok(Math.abs(r.x) < .01 && Math.abs(r.speed - speed) < .1)
  }
})

for (const sport of ['bike','snow'] as const) {
  test(sport+' is reachable, with clean runs of about 70 seconds and no updates after finish', () => {
    const r = createRide(sport)
    const gates = r.markers.filter(m => m.kind === 'gate')
    assert.ok(gates.length >= 20)
    for(let i=0; i<90*60 && !r.finished; i++) {
      const m = gates.find(m=>m.z>r.distance)
      advance(r, {steer:m ? m.x / (.85*r.halfWidth) : 0, tuck:0},1/60)
    }
    assert.equal(r.combo,gates.length)
    assert.ok(r.finished && r.elapsed>60 && r.elapsed<80)
    const end = structuredClone(r)
    advance(r,{steer:1,tuck:1},.1)
    assert.deepEqual(r,end)
  })

  test(sport+' rock costs speed and breaks a chain', () => {
    const r = createRide(sport)
    const speed = r.speed
    r.markers = [{kind:'gate', z:.1,x:0,halfWidth:1},{kind:'rock',z:.5,x:0,halfWidth:.7}]
    advance(r,{steer:0,tuck:0},.02)
    assert.equal(r.combo,1)
    advance(r,{steer:0,tuck:0},.05)
    assert.equal(r.combo,0)
    assert.ok(r.speed<speed)
  })
}
test('only a sustained recent snow turn earns a carve, including a turn just completed', () => {
  function score(turn: number, coast: number, x: number) {
    const r = createRide('snow')
    r.markers = [{kind:'gate', z:16*(turn+coast-.001), x, halfWidth:1.4}]
    advance(r,{steer:.6,tuck:0},turn)
    advance(r,{steer:r.steer,tuck:0},coast)
    return r.score
  }
  assert.equal(score(5,0,2.55),100)
  assert.equal(score(.04,0,0),100)
  assert.equal(score(.5,0,2),125)
  assert.equal(score(.5,.2,2),125)
  assert.equal(score(.5,0,-2),0)
})
