export type Sport = 'bike' | 'snow'
export interface Marker {
  kind: 'gate' | 'rock' | 'ramp'
  x: number
  z: number
  halfWidth: number
}

export interface Ride {
  sport: Sport
  distance: number
  length: number
  x: number
  speed: number
  steer: number
  tuck: number
  height: number
  markers: Marker[]
  score: number
  gates: number
  totalGates: number
  combo: number
  elapsed: number
  finished: boolean
  feedback: string
  feedbackTime: number
  halfWidth: number
  nextBoost: number
  armed: boolean
  lift: number
  turnTime: number
  carveUntil: number
}

function cruise(sport: Sport) {
  return sport === 'bike' ? 14 : 16
}

export function createRide(sport: Sport): Ride {
  const bike = sport === 'bike'
  const halfWidth = bike ? 4 : 5
  const speed = cruise(sport)
  const line = bike
    ? [0, -.4, .3, .6, -.2, -.6, .45, 0, -.5, .5, .25, -.65, 0, .6, -.35, .35]
    : [0, .4, .65, 0, -.6, -.35, .5, .65, -.3, -.7, 0, .5, -.5, -.65, .4, 0]
  const markers: Marker[] = []
  const totalGates = 32
  for (let i = 0; i < totalGates; i++) {
    const x = line[i % line.length] * halfWidth * (i >= line.length ? -1 : 1)
    const z = (4 + i * 2.1) * speed
    if (i % 5 === 3) {
      markers.push({ kind: 'ramp', x, z: z - .65 * speed, halfWidth: 1.2 })
    } else if (i > 1 && i % 2 === 0) {
      markers.push({ kind: 'rock', x: x > 0 ? -1.3 : 1.3, z: z - .75 * speed, halfWidth: .7 })
    }
    markers.push({ kind: 'gate', x, z, halfWidth: bike ? 1.15 : 1.4 })
  }
  return {
    sport, halfWidth, speed, length: speed * 72, markers, totalGates,
    distance: 0, x: 0, steer: 0, tuck: 0, height: 0, score: 0, gates: 0,
    combo: 0, elapsed: 0, finished: false, feedback: '', feedbackTime: 0,
    nextBoost: 0, armed: true, lift: 0, turnTime: 0, carveUntil: 0,
  }
}

function cross(r: Ride, m: Marker) {
  const hit = Math.abs(r.x - m.x) <= m.halfWidth
  let points = 0
  if (m.kind === 'gate') {
    if (hit) {
      r.gates++
      r.combo++
      const carve = r.sport === 'snow' && r.elapsed <= r.carveUntil
      points = 100 + 10 * Math.min(10, r.combo - 1) + (carve ? 25 : 0)
      r.feedback = carve ? 'Carve' : 'Gate'
    } else {
      r.combo = 0
      r.feedback = 'Missed gate'
    }
  } else if (!hit || r.height > .4) {
    return
  } else if (m.kind === 'rock') {
    r.combo = 0
    r.speed *= .55
    r.feedback = 'Rock!'
  } else {
    const tucked = r.tuck > .4
    r.lift = tucked ? 5.7 : 4.6
    points = tucked ? 250 : 150
    r.feedback = tucked ? 'Big air' : 'Air'
  }
  r.score += points
  if (points) r.feedback += ' +' + points
  r.feedbackTime = .9
}

function bounded(value: number, low: number) {
  return Number.isFinite(value) ? Math.min(1, Math.max(low, value)) : 0
}

export function advance(r: Ride, input: {steer: number, tuck: number}, dt: number): void {
  if (r.finished || !Number.isFinite(dt) || dt <= 0) return
  const steer = bounded(input.steer, -1)
  r.tuck = bounded(input.tuck, 0)
  if (r.tuck < .2) r.armed = true
  if (r.tuck > .45 && r.armed) {
    r.armed = false
    if (r.elapsed >= r.nextBoost) {
      r.speed += 4
      r.nextBoost = r.elapsed + 3
      r.feedback = 'Boost'
      r.feedbackTime = .65
    }
  }
  // Subdivide long frames so turns, landings and marker crossings stay in sync.
  while (dt > 0 && !r.finished) {
    const step = Math.min(dt, 1/120)
    dt -= step
    r.elapsed += step
    r.feedbackTime = Math.max(0, r.feedbackTime - step)
    if (r.sport === 'snow') {
      // Require 250 ms moving in one direction. Allow a short glide through the gate.
      const delta = steer - r.steer
      if (Math.abs(delta) < .1 || delta * r.turnTime < 0) r.turnTime = 0
      if (Math.abs(delta) >= .1) r.turnTime += Math.sign(delta) * step
      if (Math.abs(r.turnTime) >= .25) r.carveUntil = r.elapsed + .35
    }
    r.steer += (steer - r.steer) * (1 - Math.exp(-step * (r.sport === 'bike' ? 7 : 3.2)))
    r.x = r.steer * r.halfWidth * .85
    r.speed += (cruise(r.sport) - r.speed) * (1 - Math.exp(-step))
    r.height = Math.max(0, r.height + r.lift * step - 4.9 * step * step)
    r.lift = r.height > 0 ? r.lift - 9.8 * step : 0
    const previous = r.distance
    r.distance = Math.min(r.length, previous + r.speed * step)
    for (const m of r.markers) {
      if (m.z > r.distance) break
      if (m.z > previous) cross(r, m)
    }
    r.finished = r.distance >= r.length
  }
}
