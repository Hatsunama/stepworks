import { clamp } from '../../engine/math.ts'
import type { Frame } from '../types.ts'
import { PoseController } from './pose.ts'
import { advance, createRide, type Ride, type Sport } from './ride.ts'

export type Phase = 'ready' | 'countdown' | 'running' | 'paused' | 'lost' | 'finished'
type Model = 'auto' | 'v1' | 'v2'

// One owner per Stage. DOM actions, body frames and pointer frames only change this session.
export class WallSession {
  ride: Ride
  phase: Phase = 'ready'
  remaining = 0
  keys = new Set<string>()
  muted = false
  reduced = false
  mirror = false
  dialog = false
  sensor?: 'v1' | 'v2'
  connecting = false
  error = ''
  private pose = new PoseController()
  calibration = this.pose.read(0)
  private change?: () => void
  private stream?: EventSource
  private nextPaint = 0
  private awaitingRelease = false
  private replayDip = false
  private replayReady = false

  constructor(sport: Sport) {
    this.ride = createRide(sport)
  }

  subscribe(listener: () => void) {
    this.change = listener
    return () => { this.change = undefined }
  }

  setReducedMotion(value: boolean) { this.reduced = value }
  reverse(value: boolean) { this.mirror = value; this.change?.() }
  toggleSound() { this.muted = !this.muted; this.change?.() }

  start() {
    if (this.dialog || this.ride.finished) return
    this.remaining = this.ride.distance ? 1.5 : 3
    this.phase = 'countdown'
    this.change?.()
  }

  restart() {
    this.ride = createRide(this.ride.sport)
    this.keys.clear()
    this.replayReady = this.replayDip = false
    this.start()
  }

  pause() {
    this.keys.clear()
    this.replayReady = this.replayDip = false
    if (this.connecting) {
      this.closeStream()
      this.error = 'Setup interrupted. Retry when you are ready.'
      this.change?.()
      return
    }
    if (this.phase === 'countdown' || this.phase === 'running' || this.phase === 'lost') {
      this.phase = 'paused'
    }
    this.change?.()
  }

  openSetup() {
    this.pause()
    this.error = ''
    this.dialog = true
    this.change?.()
  }

  cancelSetup() {
    if (this.connecting) this.disconnect()
    this.dialog = false
    this.change?.()
  }

  private closeStream() {
    this.stream?.close()
    this.stream = undefined
    this.connecting = false
    this.sensor = undefined
    this.pose.reset()
    this.calibration = this.pose.read(0)
  }

  disconnect() {
    this.closeStream()
    this.pause()
  }

  connect(model: Model) {
    this.disconnect()
    this.error = ''
    this.connecting = true
    const fail = (reason: string) => {
      this.disconnect()
      this.error = reason
      this.dialog = true
      this.change?.()
    }
    const unavailable = 'Kinect connection unavailable. Run npm run serve:release on the sensor PC and open http://127.0.0.1:4787.'
    try {
      const stream = new EventSource('/kinect?model=' + model)
      this.stream = stream
      stream.onerror = () => {
        if (stream === this.stream) fail(unavailable)
      }
      stream.onmessage = ({data}) => {
        if (stream !== this.stream) return
        try {
          const packet = JSON.parse(data)
          if (typeof packet.error === 'string') return fail(packet.error)
          if (!['v1', 'v2'].includes(packet.model) || !Array.isArray(packet.bodies)) {
            throw Error()
          }
          this.sensor = packet.model
          this.pose.feed(packet, performance.now())
        } catch {
          fail('Unreadable Kinect frame. Check the sensor and try again.')
        }
      }
    } catch {
      fail(unavailable)
    }
    this.change?.()
  }

  tick({motion, w, h, dt, time, audio}: Frame) {
    const body = this.pose.read(performance.now())
    const statusChanged = body.status !== this.calibration.status
    // A gap can open and close between two animation frames.
    if (body.interruptions !== this.calibration.interruptions) {
      this.replayReady = this.replayDip = false
      this.awaitingRelease = true
    }
    this.calibration = body
    const { ride } = this
    const prev = this.phase
    const note = (hz: number) => { if (!this.muted) audio.note(hz) }
    const background = globalThis.document?.hidden || globalThis.document?.hasFocus?.() === false
    if (this.dialog) {
      if (this.connecting && background) return this.pause()
      if (this.connecting && body.status === 'ready') {
        this.connecting = this.dialog = false
        if (ride.finished) this.restart()
        else this.start()
      }
    } else if (this.phase === 'finished') {
      // A deliberate dip and release restarts a run without returning to the PC.
      if (this.sensor && body.status === 'ready' && !background) {
        if (!this.replayReady && body.upright && body.tuck < .2) this.replayReady = true
        if (this.replayReady && body.tuck > .6) this.replayDip = true
        if (this.replayDip && body.upright && body.tuck < .2) this.restart()
      } else this.replayReady = this.replayDip = false
    } else {
      const pointer = motion.pointers.find(p => p.down)
      if (this.phase === 'ready' && motion.pressed) this.start()
      if (this.sensor && this.phase !== 'paused') {
        if (body.status === 'gap') return
        if (body.status !== 'ready') this.phase = 'lost'
        else if (this.phase === 'lost') this.start()
      }
      if (this.phase === 'countdown') {
        const before = Math.ceil(this.remaining)
        this.remaining = Math.max(0, this.remaining - dt)
        if (Math.ceil(this.remaining) < before) note(this.remaining ? 440 : 880)
        if (!this.remaining) {
          this.phase = 'running'
          this.awaitingRelease = !!this.sensor && (!body.upright || body.tuck >= .2)
        }
      } else if (this.phase === 'running') {
        const held = (a: string, b: string) => Number(this.keys.has(a) || this.keys.has(b))
        const steer = this.sensor ? body.steer * (this.mirror ? -1 : 1)
          : pointer ? clamp((pointer.x / w - .5) * 2.6, -1, 1)
          : .59 * (held('ArrowRight', 'KeyD') - held('ArrowLeft', 'KeyA'))
        if (body.upright && body.tuck < .2) this.awaitingRelease = false
        const tuck = this.sensor ? (this.awaitingRelease ? 0 : body.tuck)
          : pointer && pointer.y / h > .72 ? 1
          : Math.max(held('ArrowDown', 'KeyS'), Number(this.keys.has('Space')))
        const score = ride.score
        const boost = ride.nextBoost
        const speed = ride.speed
        advance(ride, {steer, tuck}, dt)
        if (ride.finished) {
          this.phase = 'finished'
          this.keys.clear()
          note(1046)
        } else if (ride.score > score) note(ride.height ? 988 : 554 + 42 * Math.min(ride.combo, 9))
        else if (boost !== ride.nextBoost) note(740)
        else if (!this.muted && ride.speed < speed * .8) audio.thud()
      }
    }
    if (statusChanged || this.phase !== prev || (time >= this.nextPaint &&
        (this.phase === 'running' || this.phase === 'countdown' || this.connecting))) {
      this.nextPaint = time + .08
      this.change?.()
    }
  }
}
