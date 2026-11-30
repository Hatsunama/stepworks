export interface PointerSample {
  id: number;
  x: number;
  y: number;
  down: boolean;
}

export interface MotionBlob {
  id: number;
  x: number;
  y: number;
  radius: number;
  vx: number;
  vy: number;
}

export interface TrailPoint {
  t: number;
  x: number;
  y: number;
  id: number;
}

type PrevPointer = { x: number; y: number; down: boolean };

export class MotionField {
  readonly cols = 40;
  readonly rows = 23;
  heat: Float32Array;
  blobs: MotionBlob[] = [];
  trail: TrailPoint[] = [];
  pointers: PointerSample[] = [];
  pressed = false;
  released = false;
  idleFor = 0;
  time = 0;

  private prevPointers = new Map<number, PrevPointer>();
  private prevDown = new Set<number>();
  private extra: MotionBlob[] = [];
  private lastW = 1;
  private lastH = 1;

  constructor() {
    this.heat = new Float32Array(this.cols * this.rows);
  }

  begin(pointers: Iterable<PointerSample>, extra: MotionBlob[]): void {
    this.pointers = [...pointers];
    this.extra = extra;

    const downNow = new Set<number>();
    for (const p of this.pointers) {
      if (p.down) downNow.add(p.id);
    }

    this.pressed = false;
    this.released = false;
    for (const id of downNow) {
      if (!this.prevDown.has(id)) this.pressed = true;
    }
    for (const id of this.prevDown) {
      if (!downNow.has(id)) this.released = true;
    }
    this.prevDown = downNow;

    const active = new Set(this.pointers.map((p) => p.id));
    for (const id of this.prevPointers.keys()) {
      if (!active.has(id)) this.prevPointers.delete(id);
    }
  }

  step(dt: number, w: number, h: number): void {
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
      if (prev) {
        vx = (p.x - prev.x) / dt;
        vy = (p.y - prev.y) / dt;
      }
      blobs.push({
        id: p.id,
        x: p.x,
        y: p.y,
        radius,
        vx,
        vy,
      });
      this.prevPointers.set(p.id, { x: p.x, y: p.y, down: p.down });
    }

    for (const b of this.extra) {
      blobs.push({ ...b });
    }
    this.blobs = blobs;

    const cellW = w / this.cols;
    const cellH = h / this.rows;
    const sigma = 2.2;

    for (const b of blobs) {
      const cx = (b.x / w) * this.cols;
      const cy = (b.y / h) * this.rows;
      const radCells = (b.radius / Math.min(cellW, cellH)) * 0.85;
      const r0 = Math.max(1, Math.ceil(radCells * 3));
      const ix = Math.floor(cx);
      const iy = Math.floor(cy);
      const stamp = this.prevDown.has(b.id) || b.id >= 10000 ? 1.1 : 0.65;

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

    const decay = Math.exp(-dt * 1.3);
    for (let i = 0; i < this.heat.length; i++) {
      this.heat[i] *= decay;
    }

    for (const b of blobs) {
      const speed = Math.hypot(b.vx, b.vy);
      if (speed > 20 || b.id >= 10000) {
        this.trail.push({ t: this.time, x: b.x, y: b.y, id: b.id });
      }
    }

    const cutoff = this.time - 8;
    this.trail = this.trail.filter((p) => p.t >= cutoff);
    if (this.trail.length > 2000) {
      this.trail = this.trail.slice(this.trail.length - 2000);
    }

    let activeMotion = false;
    for (const b of blobs) {
      if (Math.hypot(b.vx, b.vy) > 40 || b.id >= 10000) {
        activeMotion = true;
        break;
      }
    }
    if (activeMotion) this.idleFor = 0;
    else this.idleFor += dt;
  }

  sample(x: number, y: number): number {
    const cx = (x / this.lastW) * (this.cols - 1);
    const cy = (y / this.lastH) * (this.rows - 1);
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