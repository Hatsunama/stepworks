import { test } from 'node:test'
import assert from 'node:assert/strict'
import { createGame } from '../src/games/registry.ts'
import { MotionField } from '../src/engine/motion.ts'
import { Synth } from '../src/engine/audio.ts'

function setup(id = 'ridge-run', hz = 60) {
  const game = createGame(id)
  assert.ok(game && 'wall' in game, 'Expected the wall session to own the rider')
  const wall = game.wall
  game.init(960, 540)
  const motion = new MotionField()
  const audio = new Synth()
  function tick(seconds: number, x?: number) {
    for (let i = 0; i < Math.round(seconds * hz); i++) {
      motion.begin(x === undefined ? [] : [{id: 1, x, y: 280, down: true}], [])
      motion.step(1/hz, 960, 540)
      game.update({w: 960, h: 540, time: motion.time, motion, dt: 1/hz, audio})
    }
  }
  return {wall, tick, game}
}

test('no passive starts, hold to steer, resize and pause preserve the run, restart clears it', () => {
  const {wall, tick, game} = setup()
  tick(3)
  assert.equal(wall.ride.distance, 0)
  tick(4, 800)
  assert.ok(wall.ride.distance > 0)
  assert.ok(wall.ride.x > 0)
  const before = wall.ride.distance
  game.resize(540, 960)
  wall.pause()
  tick(1, 20)
  assert.equal(wall.ride.distance, before)
  wall.start()
  tick(4)
  assert.ok(wall.ride.distance > before)
  wall.restart()
  assert.equal(wall.ride.distance, 0)
  assert.equal(wall.ride.score, 0)
})

test('a full keyboard run ends, stays finished and restarts with fresh timing', () => {
  const {wall, tick} = setup()
  wall.start()
  tick(4)
  wall.keys.add('ArrowLeft')
  tick(1)
  assert.ok(wall.ride.x < 0)
  wall.keys.clear()
  tick(180)
  assert.equal(wall.ride.finished, true)
  const end = wall.ride.elapsed
  tick(2)
  assert.equal(wall.ride.elapsed, end)
  wall.restart()
  assert.equal(wall.ride.elapsed, 0)
  assert.equal(wall.ride.finished, false)
})

test('menu, cancellation and unmount leave no stale Kinect callback or active controls', t => {
  const {wall, tick} = setup()
  const streams = []
  class FakeStream {
    closed = false
    constructor() { streams.push(this) }
    close() { this.closed = true }
  }
  const original = Object.getOwnPropertyDescriptor(globalThis, 'EventSource')
  Object.defineProperty(globalThis, 'EventSource', {value: FakeStream, configurable: true})
  t.after(() => {
    if (original) Object.defineProperty(globalThis, 'EventSource', original)
    else Reflect.deleteProperty(globalThis, 'EventSource')
  })
  const stop = wall.subscribe(() => {})
  wall.start()
  tick(4)
  const at = wall.ride.distance
  wall.openSetup()
  wall.connect('auto')
  tick(1, 830)
  assert.equal(wall.ride.distance, at)
  wall.cancelSetup()
  assert.equal(streams[0].closed, true)
  wall.openSetup()
  wall.connect('v1')
  streams[0].onerror()
  assert.equal(wall.connecting, true)
  streams[1].onmessage({data:'invalid'})
  assert.equal(streams[1].closed, true)
  assert.ok(wall.error)
  wall.connect('v2')
  stop()
  wall.disconnect()
  assert.equal(streams[2].closed, true)
})

for (const id of ['ridge-run','powder-line']) for (const hz of [30,60]) {
  test(id+' held keyboard lanes reach all gates at '+hz+' Hz', () => {
    const {wall,tick} = setup(id,hz)
    wall.start()
    tick(4)
    wall.pause()
    wall.start()
    tick(2)
    const ride = wall.ride
    const gates = ride.markers.filter(m=>m.kind==='gate')
    for(let i=0;i<hz*90 && !ride.finished;i++) {
      const gate = gates.find(m=>m.z>ride.distance)
      wall.keys.clear()
      if (gate && Math.abs(gate.x) > ride.halfWidth*.25) wall.keys.add(gate.x>0?'KeyD':'ArrowLeft')
      if (i<hz/3) wall.keys.add('ArrowDown')
      tick(1/hz)
    }
    assert.ok(ride.finished && ride.nextBoost>0)
    assert.equal(ride.gates,ride.totalGates)
  })
}

test('stationary countdown is cached, including after restart, resize and preference change', () => {
  const {wall,game,tick} = setup()
  let fills = 0
  const ctx = new Proxy({fill(){fills++}}, {get(target,key){return target[key] ?? (()=>({addColorStop(){}}))}})
  function paint() {
    fills = 0
    tick(.1)
    game.draw(ctx,{w:960,h:540})
    return fills>0
  }
  assert.ok(paint())
  wall.start()
  paint()
  assert.ok(!paint())
  wall.setReducedMotion(true)
  assert.ok(paint())
  game.resize(960,540)
  assert.ok(paint())
  tick(120)
  assert.ok(paint())
  wall.restart()
  assert.ok(paint())
  assert.ok(!paint())
  tick(4)
  assert.ok(paint())
  wall.pause()
  wall.start()
  tick(2)
  assert.ok(paint())
})

function sensorSetup(t,model='v2') {
  const {wall,tick} = setup(model==='v2'?'powder-line':'ridge-run')
  const streams = []
  let now = 0
  class Source {
    constructor(){ streams.push(this) }
    close(){}
  }
  const doc = {hidden:false}
  for (const [key,value] of Object.entries({document:doc,EventSource:Source})) {
    const original = Object.getOwnPropertyDescriptor(globalThis,key)
    Object.defineProperty(globalThis,key,{value,configurable:true})
    t.after(()=> original ? Object.defineProperty(globalThis,key,original) : Reflect.deleteProperty(globalThis,key))
  }
  t.mock.method(performance,'now',()=>now)
  wall.openSetup()
  wall.connect(model)
  function frames(count:number,id='a',y=1,x=0) {
    const bodies = id ? [{id,hip:[x,y,2],shoulder:[x,y+.5,2]}] : []
    for(let i=0;i<count;i++) {
      now+=1000/30
      streams.at(-1).onmessage({data:JSON.stringify({model,bodies})})
      tick(1/30)
    }
  }
  function finish() {
    frames(150)
    wall.ride.length = wall.ride.distance+.1
    frames(10)
    assert.equal(wall.phase,'finished')
  }
  return {wall,frames,finish,doc}
}

for (const model of ['v1','v2']) test(model+' periodic missing packets freeze only missing frames, prolonged loss requires center and countdown', t=>{
  const {wall,frames} = sensorSetup(t,model)
  frames(160)
  frames(10,'a',.85,.2)
  const at = wall.ride.distance
  for(let i=0;i<6;i++) {
    const before = wall.ride.distance
    frames(1,'')
    assert.equal(wall.ride.distance,before)
    assert.equal(wall.calibration.steer,0)
    assert.equal(wall.calibration.tuck,0)
    frames(59)
  }
  assert.ok(wall.ride.distance-at>150)
  frames(15,'')
  const stopped = wall.ride.distance
  frames(60,'b')
  frames(60,'a',.93)
  assert.equal(wall.ride.distance,stopped)
  frames(20)
  assert.equal(wall.phase,'countdown')
  frames(60)
  assert.ok(wall.ride.distance>stopped)
})

test('a dip held through countdown must release before boosting',t=>{
  const {wall,frames} = sensorSetup(t)
  frames(50)
  frames(120,'a',.85)
  assert.equal(wall.phase,'running')
  assert.equal(wall.ride.nextBoost,0)
  frames(20)
  frames(20,'a',.85)
  assert.ok(wall.ride.nextBoost>0)
})

for (const action of ['blur','hidden']) test(action+' interrupts setup auto-start',t=>{
  const {wall,frames,doc} = sensorSetup(t)
  frames(20)
  if (action==='hidden') doc.hidden=true
  else wall.pause()
  frames(60)
  doc.hidden=false
  frames(120)
  assert.ok(wall.dialog && !wall.connecting && !wall.sensor)
  assert.equal(wall.ride.distance,0)
})

for(const action of ['setup','blur']) test(action+' discards pending replay',t=>{
  const {wall,frames,finish} = sensorSetup(t)
  finish()
  frames(15,'a',.85)
  if(action==='setup') {wall.openSetup(); wall.cancelSetup()}
  else wall.pause()
  frames(25)
  assert.equal(wall.phase,'finished')
  frames(15,'a',.85)
  frames(25)
  assert.equal(wall.phase,'countdown')
})

test('finish updates on lost rider and recovery, only the original rider can replay',t=>{
  const {wall,frames,finish} = sensorSetup(t)
  finish()
  let updates = 0
  wall.subscribe(()=>updates++)
  frames(20,'b')
  assert.ok(updates>0)
  assert.equal(wall.phase,'finished')
  updates=0
  frames(25)
  assert.ok(updates>0)
  frames(15,'a',.85)
  frames(25)
  assert.equal(wall.phase,'countdown')
})
for (const phase of ['paused','finished']) test('disconnect refreshes '+phase+' immediately',t=>{
  const {wall,frames,finish} = sensorSetup(t)
  if (phase==='finished') finish()
  else {
    frames(160)
    wall.pause()
  }
  let updates = 0
  wall.subscribe(()=>updates++)
  wall.disconnect()
  assert.ok(updates>0)
  assert.equal(wall.sensor,undefined)
})
test('finish ignores a whole replay gesture while the window is unfocused',t=>{
  const {wall,frames,finish,doc} = sensorSetup(t)
  finish()
  doc.hasFocus = () => false
  wall.pause()
  frames(10)
  frames(15,'a',.85)
  frames(25)
  assert.equal(wall.phase,'finished')
  doc.hasFocus = () => true
  frames(10)
  frames(15,'a',.85)
  frames(25)
  assert.equal(wall.phase,'countdown')
})
