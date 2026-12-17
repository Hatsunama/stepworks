import { test } from 'node:test'
import assert from 'node:assert/strict'
import { PoseController } from '../src/games/wall/pose.ts'

test('motion cancels calibration, dip and lean scale with torso size, invalid frames stop input', () => {
  for (const size of [.35,.6]) {
    const p = new PoseController()
    function hold(x:number, lean:number, dip:number, from:number, to:number) {
      const y = 1 - dip * size
      const body = {id:'a', hip:[x,y,2], shoulder:[x + size * lean,y + size,2]}
      for (let t=from; t<=to; t+=50) p.feed({model:'v2',bodies:[body]},t)
      return p.read(to)
    }
    hold(0,0,0,0,900)
    assert.equal(hold(.4,0,0,950,1800).status,'calibrating')
    assert.equal(hold(.4,0,0,1850,2600).status,'ready')
    assert.equal(hold(.405,0,0,2650,2750).steer,0)
    const turn = hold(.4,-.3,.25,2800,3300)
    assert.ok(turn.steer < -.8 && turn.tuck > .8)
    p.feed({model:'v2',bodies:[]},3200)
    assert.equal(p.read(3300).status,'ready')
    p.feed({model:'v2',bodies:[]},3325)
    const gap = p.read(3325)
    assert.ok(gap.status === 'gap' && !gap.steer && !gap.tuck)
    const lost = hold(NaN,0,0,3350,3350)
    assert.ok(lost.status === 'lost' && !lost.steer && !lost.tuck)
  }
})

for (const model of ['v1','v2']) test(model+' calibration, timeout, rider lock and recovery', () => {
  const p = new PoseController()
  let t = 0
  function hold(id:string, x:number, n:number) {
    for(let i=0;i<n;i++) p.feed({model,bodies:[{id,hip:[x,1,2],shoulder:[x,1.5,2]}]}, t+=50)
    return p.read(t)
  }
  assert.equal(hold('a',0,35).status,'ready')
  assert.ok(hold('a',.2,10).steer>.8)
  assert.equal(p.read(t+=500).status,'lost')
  assert.equal(hold('b',0,35).status,'lost')
  assert.notEqual(hold('a',.2,35).status,'ready')
  assert.equal(hold('a',0,15).status,'ready')
  p.reset()
  assert.equal(p.read(t).status,'waiting')
})
function person(id = 'a', x = 0, lean = 0, y = 1, size = .5) {
  return {id, hip:[x,y,2], shoulder:[x+lean,y+size,2]}
}

test('select only one upright candidate, independent of packet order, and preserve ownership', () => {
  for (const reverse of [true,false]) {
    const p = new PoseController()
    const a = person(), b = person('b'), leaning = person('b',0,.2)
    let t = 0
    function hold(bodies: ReturnType<typeof person>[]) {
      for (let i=0;i<35;i++) p.feed({model:'v1', bodies:reverse ? bodies.toReversed() : bodies}, t+=50)
      return p.read(t)
    }
    assert.equal(hold([a,b]).status,'ambiguous')
    assert.equal(hold([a,leaning]).status,'ready')
    assert.ok(hold([b,person('a',.2)]).steer>.9)
    assert.equal(hold([b]).status,'lost')
  }
})

test('a single noisy sample anywhere in calibration leaves neutral inside the dead zone', () => {
  for (const size of [.35,.5,.6]) for (const hz of [20,30,60]) {
    const end = hz*1.5
    for (const noisy of [0,Math.floor(end/2),end]) {
      const p = new PoseController()
      for(let i=0;i<=2*hz;i++) {
        p.feed({model:'v2',bodies:[person('a',0,i===noisy ? size*.096 : 0,1,size)]},1000*i/hz)
      }
      assert.equal(p.read(2000).status,'ready')
      assert.equal(p.read(2000).steer,0)
      p.feed({model:'v2',bodies:[person('a',0,size*.3,1,size)]},2200)
      assert.ok(p.read(2200).steer>.7)
    }
  }
})

for (const returning of [person('a',0,0,.93),person('a',.07,.055)]) {
  test('recovery refuses held commands at '+returning.hip, () => {
    const p = new PoseController()
    for(let t=0;t<=1600;t+=50) p.feed({model:'v1',bodies:[person()]},t)
    for(let t=2100;t<=4000;t+=50) p.feed({model:'v1',bodies:[returning]},t)
    assert.equal(p.read(4000).status,'lost')
    for(let t=4050;t<=4600;t+=50) p.feed({model:'v1',bodies:[person()]},t)
    assert.equal(p.read(4600).status,'ready')
  })
}
