export const MAX_INPUT_GAP = 0.15; // Seconds before a sample is stale.
export interface PointerSample {
  id: number;
  x: number;
  y: number;
  down: boolean;
  timeStamp?: number; // DOM event time in milliseconds
}

export interface MotionBlob {
  id: number;
  source?: "pointer" | "camera";
  x: number;
  y: number;
  radius: number;
  vx: number;
  vy: number;
  sampleDt?: number; // Seconds of new input, zero for repeated occupancy.
}

export interface TrailPoint {
  t: number;
  source?: MotionBlob["source"];
  pointerSession?: number;
  x: number;
  y: number;
  id: number;
}

type PrevPointer = PointerSample & { session: number; age: number };

type PointerTransitions = {
  pressed: ReadonlySet<number>;
  released: ReadonlySet<number>;
};

const TRAIL_SECONDS = 8;
const TRAIL_LIMIT_PER_INPUT = 2000;
const HEAT_DECAY_RATE = 1.3;
const HEAT_REFERENCE_STAMP = Math.expm1(HEAT_DECAY_RATE / 60);

export class MotionField {
  readonly cols = 40;
  readonly rows = 23;
  heat: Float32Array;
  blobs: MotionBlob[] = [];
  trail: TrailPoint[] = [];
  pointers: PointerSample[] = [];
  readonly pressedIds = new Set<number>();
  readonly releasedIds = new Set<number>();
  pressed = false;
  released = false;
  idleFor = 0;
  time = 0;
  elapsed = 0; // Uncapped seconds since the previous frame.

  private prevPointers = new Map<number, PrevPointer>();
  private nextPointerSession = 0;
  private trailSizes = { pointer: new Map<number, number>(), camera: new Map<number, number>() };
  private prevDown = new Set<number>();
  private extra: MotionBlob[] = [];
  private lastW = 1;
  private lastH = 1;

  constructor() {
    this.heat = new Float32Array(this.cols * this.rows);
  }

  begin(pointers: Iterable<PointerSample>, extra: MotionBlob[], transitions?: PointerTransitions): void {
    this.pointers = [...pointers];
    this.extra = extra;

    const downNow = new Set<number>();
    for (const p of this.pointers) {
      if (p.down) downNow.add(p.id);
    }

    this.pressedIds.clear();
    this.releasedIds.clear();
    for (const id of transitions?.pressed ?? downNow) {
      if (transitions || !this.prevDown.has(id)) this.pressedIds.add(id);
    }
    for (const id of transitions?.released ?? this.prevDown) {
      if (transitions || !downNow.has(id)) this.releasedIds.add(id);
    }
    this.pressed = this.pressedIds.size > 0;
    this.released = this.releasedIds.size > 0;
    this.prevDown = downNow;

    const active = new Set(this.pointers.map((p) => p.id));
    for (const id of this.prevPointers.keys()) {
      if (!active.has(id) || this.releasedIds.has(id)) this.prevPointers.delete(id);
    }
  }

  step(dt: number, w: number, h: number, elapsed = dt): void {
    this.elapsed = elapsed;
    if (dt <= 0) return;
    this.lastW = w;
    this.lastH = h;
    this.time += dt;

    const m = Math.min(w, h);
    const blobs: MotionBlob[] = [];

    for (const p of this.pointers) {
      const prev = this.prevPointers.get(p.id);
      const radius = (p.down ? 0.09 : 0.055) * m;
      let vx = 0;
      let vy = 0;
      const fresh = !prev || prev.x !== p.x || prev.y !== p.y || prev.timeStamp !== p.timeStamp;
      const age = fresh ? 0 : prev.age + elapsed;
      let sampleDt = fresh || age > MAX_INPUT_GAP ? dt : 0;
      if (prev && fresh && elapsed <= MAX_INPUT_GAP) {
        const interval = p.timeStamp !== undefined && prev.timeStamp !== undefined
          ? (p.timeStamp - prev.timeStamp) / 1000 : 0;
        // The first move after resting should respond immediately, without
        // attributing the stationary interval to the new motion.
        const gap = interval > 0 ? interval : prev.age + elapsed;
        sampleDt = gap > MAX_INPUT_GAP ? dt : gap;
        vx = (p.x - prev.x) / sampleDt;
        vy = (p.y - prev.y) / sampleDt;
      }
      blobs.push({
        id: p.id,
        source: "pointer",
        x: p.x,
        y: p.y,
        radius,
        vx,
        vy,
        sampleDt,
      });
      const session = prev?.session ?? this.nextPointerSession++;
      this.prevPointers.set(p.id, { ...p, session, age });
    }

    for (const b of this.extra) {
      blobs.push({ ...b, source: b.source ?? "pointer" });
    }
    this.blobs = blobs;

    const cellW = w / this.cols;
    const cellH = h / this.rows;
    const sigma = 2.2;
    // Keep the 60 Hz deposition rate under exponential decay at any step size.
    const stampScale = Math.expm1(HEAT_DECAY_RATE * dt) / HEAT_REFERENCE_STAMP;

    for (const b of blobs) {
      const cx = (b.x / w) * this.cols;
      const cy = (b.y / h) * this.rows;
      const radCells = (b.radius / Math.min(cellW, cellH)) * 0.85;
      const r0 = Math.max(1, Math.ceil(radCells * 3));
      const ix = Math.floor(cx);
      const iy = Math.floor(cy);
      const strong = b.source === "camera" || this.prevDown.has(b.id);
      const stamp = (strong ? 1.1 : 0.65) * stampScale;

      for (let dy = -r0; dy <= r0; dy++) {
        for (let dx = -r0; dx <= r0; dx++) {
          const gx = ix + dx;
          const gy = iy + dy;
          if (gx < 0 || gx >= this.cols || gy < 0 || gy >= this.rows) continue;
          const distSq = dx * dx + dy * dy;
          const g = stamp * Math.exp(-distSq / (2 * sigma * sigma));
          const i = gy * this.cols + gx;
          this.heat[i] += g;
        }
      }
    }

    const decay = Math.exp(-dt * HEAT_DECAY_RATE);
    for (let i = 0; i < this.heat.length; i++) {
      this.heat[i] *= decay;
    }

    this.recordTrail(blobs);

    let activeMotion = this.pressed;
    for (const b of blobs) {
      if (Math.hypot(b.vx, b.vy) > 40) {
        activeMotion = true;
        break;
      }
    }
    if (activeMotion) this.idleFor = 0;
    else this.idleFor += dt;
  }

  private removeTrailPoint(point: TrailPoint): void {
    const sizes = this.trailSizes[point.source ?? "pointer"];
    const remaining = (sizes.get(point.id) ?? 0) - 1;
    if (remaining > 0) sizes.set(point.id, remaining);
    else sizes.delete(point.id);
  }

  private recordTrail(blobs: MotionBlob[]): void {
    const cutoff = this.time - TRAIL_SECONDS;
    let expired = 0;
    while (expired < this.trail.length && this.trail[expired].t < cutoff) {
      this.removeTrailPoint(this.trail[expired++]);
    }
    if (expired > 0) this.trail.splice(0, expired);

    let overCapacity = false;
    for (const { x, y, id, source = "pointer", vx, vy } of blobs) {
      if (!(Math.hypot(vx, vy) > 20)) continue;
      const sizes = this.trailSizes[source];
      const count = (sizes.get(id) ?? 0) + 1;
      sizes.set(id, count);
      overCapacity ||= count > TRAIL_LIMIT_PER_INPUT;
      const pointerSession = source === "pointer" ? this.prevPointers.get(id)?.session : undefined;
      this.trail.push({ t: this.time, x, y, id, source, pointerSession });
    }
    if (!overCapacity) return;

    // Drop only the oldest points of inputs above their own limit.
    let retained = 0;
    for (const point of this.trail) {
      const sizes = this.trailSizes[point.source ?? "pointer"];
      if ((sizes.get(point.id) ?? 0) > TRAIL_LIMIT_PER_INPUT) this.removeTrailPoint(point);
      else this.trail[retained++] = point;
    }
    this.trail.length = retained;
  }

  sample(x: number, y: number): number {
    const cx = Math.max(0, Math.min(this.cols - 1, (x / this.lastW) * (this.cols - 1)));
    const cy = Math.max(0, Math.min(this.rows - 1, (y / this.lastH) * (this.rows - 1)));
    const x0 = Math.floor(cx);
    const y0 = Math.floor(cy);
    const tx = cx - x0;
    const ty = cy - y0;
    const x1 = Math.min(x0 + 1, this.cols - 1);
    const y1 = Math.min(y0 + 1, this.rows - 1);

    const v00 = this.heat[y0 * this.cols + x0] ?? 0;
    const v10 = this.heat[y0 * this.cols + x1] ?? 0;
    const v01 = this.heat[y1 * this.cols + x0] ?? 0;
    const v11 = this.heat[y1 * this.cols + x1] ?? 0;
    const a = v00 * (1 - tx) + v10 * tx;
    const b = v01 * (1 - tx) + v11 * tx;
    const v = a * (1 - ty) + b * ty;
    return v < 0 ? 0 : v > 1 ? 1 : v;
  }

  impulse(x: number, y: number): { x: number; y: number; power: number } {
    let ox = 0;
    let oy = 0;
    let power = 0;

    for (const b of this.blobs) {
      const dx = x - b.x;
      const dy = y - b.y;
      const d = Math.hypot(dx, dy);
      if (d >= b.radius || d < 1e-6) continue;
      const overlap = 1 - d / b.radius;
      const nx = dx / d;
      const ny = dy / d;
      const mag = overlap * overlap;
      ox += nx * mag;
      oy += ny * mag;
      ox += b.vx * overlap * 0.15;
      oy += b.vy * overlap * 0.15;
      power += mag;
    }

    if (power === 0) return { x: 0, y: 0, power: 0 };
    const len = Math.hypot(ox, oy) || 1;
    const scale = Math.min(1, power);
    return {
      x: (ox / len) * scale,
      y: (oy / len) * scale,
      power,
    };
  }

  maxHeat(): number {
    let m = 0;
    for (let i = 0; i < this.heat.length; i++) {
      if (this.heat[i] > m) m = this.heat[i];
    }
    return m;
  }
}
