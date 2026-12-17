import type { Game, GameMeta } from '../types.ts'
import { createScenery } from './scenery.ts'
import { drawGear } from './gear.ts'
import { WallSession } from './session.ts'
import type { Sport } from './ride.ts'

export function wallSession(game: Game) {
  return 'wall' in game && game.wall instanceof WallSession ? game.wall : null
}

function make(sport: Sport, details: Pick<GameMeta, 'id' | 'title' | 'blurb'>) {
  const wall = new WallSession(sport)
  const scenery = createScenery()
  let dirty = true
  let paintedRide = wall.ride
  let reduced = wall.reduced
  const game: Game & {wall: WallSession} = {
    wall,
    meta: {
      ...details, surface: 'wall', group: 'sports', source: 'Stepworks POV',
      howTo: 'Face the wall. Lean to steer and bend your knees for a boost. Kinect v1 or v2, touch, mouse or keys.',
    },
    init() { dirty = true },
    resize() { dirty = true },
    update(frame) {
      if (wall.phase === 'running') dirty = true
      wall.tick(frame)
    },
    draw(ctx, {w, h}) {
      if (!dirty && paintedRide === wall.ride && reduced === wall.reduced) return
      paintedRide = wall.ride
      reduced = wall.reduced
      scenery(ctx, w, h, wall.ride, wall.reduced)
      drawGear(ctx, w, h, wall.ride, wall.reduced)
      dirty = false
    },
    hud() { return wall.ride.feedback },
  }
  return game
}

export const createBike = () => make('bike', {
  id: 'ridge-run',
  title: 'Ridge Run',
  blurb: 'First-person mountain biking. Thread the forest gates and hit the kickers.',
})

export const createSnow = () => make('snow', {
  id: 'powder-line',
  title: 'Powder Line',
  blurb: 'First-person snowboarding. Carve across a sunset slope for bonus points.',
})
