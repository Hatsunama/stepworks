export class Fluid {
  readonly w: number;
  readonly h: number;
  dens: Float32Array;
  vx: Float32Array;
  vy: Float32Array;
  private fillTarget = 0;
  private pendingTime = 0;

  constructor(w = 72, h = 40) {
    this.w = w;
    this.h = h;
    const n = w * h;
    this.dens = new Float32Array(n);
    this.vx = new Float32Array(n);
    this.vy = new Float32Array(n);
  }

  splat(nx: number, ny: number, dx: number, dy: number, density: number): void {
    const ix = Math.floor(nx * this.w);
    const iy = Math.floor(ny * this.h);
    const r = 2;
    for (let y = iy - r; y <= iy + r; y++) {
      for (let x = ix - r; x <= ix + r; x++) {
        if (x < 0 || x >= this.w || y < 0 || y >= this.h) continue;
        const i = y * this.w + x;
        this.dens[i] += density;
        this.vx[i] += dx;
        this.vy[i] += dy;
      }
    }
    this.clampAll();
  }

  step(
    dt: number,
    opts?: { gravity?: number; decay?: number; refill?: number },
  ): void {
    if (!Number.isFinite(dt) || dt <= 0) return;
    this.pendingTime += dt;
    const fixedDt = 1 / 60;
    while (this.pendingTime + 1e-9 >= fixedDt) {
      this.advance(fixedDt, opts);
      this.pendingTime = Math.max(0, this.pendingTime - fixedDt);
    }
  }

  private advance(
    dt: number,
    opts?: { gravity?: number; decay?: number; refill?: number },
  ): void {
    const gravity = opts?.gravity ?? 0;
    const decay = opts?.decay ?? 1.4;
    const refill = opts?.refill ?? 0;
    const n = this.w * this.h;

    const vx0 = new Float32Array(this.vx);
    const vy0 = new Float32Array(this.vy);

    // One Jacobi diffuse on velocity
    const alpha = 0.2;
    for (let y = 1; y < this.h - 1; y++) {
      for (let x = 1; x < this.w - 1; x++) {
        const i = y * this.w + x;
        const sumVx =
          vx0[i - 1] + vx0[i + 1] + vx0[i - this.w] + vx0[i + this.w];
        const sumVy =
          vy0[i - 1] + vy0[i + 1] + vy0[i - this.w] + vy0[i + this.w];
        this.vx[i] = (vx0[i] + alpha * sumVx) / (1 + 4 * alpha);
        this.vy[i] = (vy0[i] + alpha * sumVy) / (1 + 4 * alpha);
      }
    }

    // Cheap divergence damping
    for (let y = 1; y < this.h - 1; y++) {
      for (let x = 1; x < this.w - 1; x++) {
        const i = y * this.w + x;
        const div =
          this.vx[i + 1] -
          this.vx[i - 1] +
          this.vy[i + this.w] -
          this.vy[i - this.w];
        this.vx[i] -= div * 0.05;
        this.vy[i] -= div * 0.05;
      }
    }

    // Density and velocity follow the diffused, divergence-damped flow.
    const densOut = new Float32Array(n);
    for (let y = 0; y < this.h; y++) {
      for (let x = 0; x < this.w; x++) {
        const i = y * this.w + x;
        const px = x - this.vx[i] * dt;
        const py = y - this.vy[i] * dt;
        densOut[i] = this.sampleBilinear(this.dens, px, py);
      }
    }
    this.dens.set(densOut);

    // Advect velocity
    const vxOut = new Float32Array(n);
    const vyOut = new Float32Array(n);
    for (let y = 0; y < this.h; y++) {
      for (let x = 0; x < this.w; x++) {
        const i = y * this.w + x;
        const px = x - this.vx[i] * dt;
        const py = y - this.vy[i] * dt;
        vxOut[i] = this.sampleBilinear(this.vx, px, py);
        vyOut[i] = this.sampleBilinear(this.vy, px, py);
      }
    }
    this.vx.set(vxOut);
    this.vy.set(vyOut);

    const decayFactor = Math.exp(-dt * decay);
    for (let i = 0; i < n; i++) {
      this.vx[i] *= decayFactor;
      this.vy[i] *= decayFactor;
      this.vy[i] += gravity * dt;
      if (refill > 0) {
        this.dens[i] += (this.fillTarget - this.dens[i]) * dt * refill;
      }
    }

    this.clampAll();
  }

  fill(value: number): void {
    this.fillTarget = value;
    this.dens.fill(value);
  }

  private sampleBilinear(
    field: Float32Array,
    x: number,
    y: number,
  ): number {
    x = Math.max(0, Math.min(x, this.w - 1));
    y = Math.max(0, Math.min(y, this.h - 1));
    const x0 = Math.floor(x);
    const y0 = Math.floor(y);
    const fx = x - x0;
    const fy = y - y0;
    const x1 = Math.min(x0 + 1, this.w - 1);
    const y1 = Math.min(y0 + 1, this.h - 1);
    const i00 = y0 * this.w + x0;
    const i10 = y0 * this.w + x1;
    const i01 = y1 * this.w + x0;
    const i11 = y1 * this.w + x1;
    const v00 = field[i00];
    const v10 = field[i10];
    const v01 = field[i01];
    const v11 = field[i11];
    const a = v00 * (1 - fx) + v10 * fx;
    const b = v01 * (1 - fx) + v11 * fx;
    return a * (1 - fy) + b * fy;
  }

  private clampAll(): void {
    for (let i = 0; i < this.dens.length; i++) {
      const d = this.dens[i];
      this.dens[i] = d < -0.2 ? -0.2 : d > 2 ? 2 : d;
      const vx = this.vx[i];
      const vy = this.vy[i];
      this.vx[i] = vx < -80 ? -80 : vx > 80 ? 80 : vx;
      this.vy[i] = vy < -80 ? -80 : vy > 80 ? 80 : vy;
      if (Number.isNaN(this.dens[i])) this.dens[i] = 0;
      if (Number.isNaN(this.vx[i])) this.vx[i] = 0;
      if (Number.isNaN(this.vy[i])) this.vy[i] = 0;
    }
  }
}