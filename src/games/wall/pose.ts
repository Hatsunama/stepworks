type Status = 'waiting' | 'ambiguous' | 'upright' | 'gap' | 'calibrating' | 'ready' | 'lost'
type Point = [number, number, number]
interface Sample {
  key: string
  x: number
  y: number
  lean: number
  size: number
}

function point(p: unknown): p is Point {
  return Array.isArray(p) && p.length === 3 && p.every(Number.isFinite) &&
    Math.abs(p[0]) < 5 && Math.abs(p[1]) < 5 && p[2] > .3 && p[2] < 8
}

function sample(model: string, body: unknown): Sample | undefined {
  if (!body || typeof body !== 'object') return
  const { id, hip, shoulder } = body as Record<string, unknown>
  if (typeof id !== 'string' || !id.trim() || !point(hip) || !point(shoulder)) return
  const size = shoulder[1] - hip[1]
  const lean = shoulder[0] - hip[0]
  if (size < .15 || size > .9 || Math.abs(lean) > .75 || Math.abs(shoulder[2] - hip[2]) > .75) return
  return { key: model + ':' + id, x: hip[0], y: hip[1], lean, size }
}

function axis(value: number, limit: number) {
  return Math.sign(value) * Math.max(0, Math.min(1, (Math.abs(value) - .04) / (limit - .04)))
}

export class PoseController {
  private status: Status = 'waiting'
  private neutral?: Sample
  private anchor?: Sample
  private mean?: Sample
  private count = 0
  private upright = false
  private interruptions = 0
  private lastValid = -Infinity
  private since = 0
  private last = -Infinity
  private steer = 0
  private tuck = 0
  private progress = 0

  reset() {
    this.neutral = undefined
    this.last = this.lastValid = -Infinity
    this.lose()
  }

  private lose(status: Status = this.neutral ? 'lost' : 'waiting') {
    if (this.status === 'ready') this.interruptions++
    this.anchor = this.mean = undefined
    this.upright = false
    this.status = status
    this.progress = this.steer = this.tuck = 0
  }

  feed(packet: unknown, nowMs: number) {
    if (!Number.isFinite(nowMs) || nowMs <= this.last || !packet || typeof packet !== 'object') return
    const { model, bodies } = packet as Record<string, unknown>
    if ((model !== 'v1' && model !== 'v2') || !Array.isArray(bodies)) return
    const dt = nowMs - this.last
    this.last = nowMs
    if (nowMs - this.lastValid > 350) this.lose()
    const n = this.neutral
    const candidates = bodies.map(body => sample(model, body))
      .filter((s): s is Sample => !!s && (n ? s.key === n.key : Math.abs(s.lean) < s.size * .2))
    if (!n && candidates.length > 1) return this.lose('ambiguous')
    if (candidates.length !== 1) {
      if (!n && bodies.length) return this.lose('upright')
      // Only missing samples get grace. Invalid or different IDs require recovery.
      if (!bodies.length && (this.status === 'ready' || this.status === 'gap')) return this.lose('gap')
      return this.lose()
    }
    const rider = candidates[0]
    this.lastValid = nowMs
    if (n) {
      const shift = (rider.x - n.x + 1.25 * (rider.lean - n.lean)) / n.size
      const dip = (n.y - rider.y) / n.size
      const steer = axis(shift, .4)
      this.upright = !axis(dip, .24)
      if (this.status === 'ready' || this.status === 'gap') {
        const alpha = 1 - Math.exp(-dt / 95)
        this.steer += alpha * (steer - this.steer)
        this.tuck += alpha * (axis(Math.max(0, dip), .24) - this.tuck)
        this.status = 'ready'
        this.progress = 1
        return
      }
      // Recovery must be inside both gameplay dead zones.
      if (steer || !this.upright || Math.abs(rider.x - n.x) >= n.size * .15 ||
          Math.abs(rider.lean - n.lean) >= n.size * .12) return this.lose()
    }
    const a = this.anchor
    if (!a || a.key !== rider.key || Math.max(Math.abs(rider.x - a.x), Math.abs(rider.y - a.y),
        Math.abs(rider.lean - a.lean), Math.abs(rider.size - a.size)) > a.size * .1) {
      this.anchor = rider
      this.since = nowMs
      this.mean = {...rider}
      this.count = 1
    } else if (this.mean) {
      this.count++
      for (const key of ['x','y','lean','size'] as const) {
        this.mean[key] += (rider[key] - this.mean[key]) / this.count
      }
    }
    this.progress = Math.min(1, (nowMs - this.since) / (n ? 500 : 1500))
    this.status = 'calibrating'
    if (this.progress === 1) {
      this.neutral ??= this.mean
      this.upright = true
      this.status = 'ready'
    }
  }

  read(nowMs: number) {
    if (nowMs - this.last > 350 || (this.status === 'gap' && nowMs - this.lastValid > 350)) this.lose()
    return { status: this.status, progress: this.progress, steer: this.steer, tuck: this.tuck,
      upright: this.upright, interruptions: this.interruptions }
  }
}
