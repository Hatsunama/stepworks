import type { MotionBlob } from "./motion.ts";

export class RoomCamera {
  status: "off" | "live" | "denied" | "missing" = "off";
  message = "";

  private stream: MediaStream | null = null;
  private video: HTMLVideoElement | null = null;
  private canvas: HTMLCanvasElement | null = null;
  private ctx: CanvasRenderingContext2D | null = null;
  private accumulator: Float32Array | null = null;
  private frameCount = 0;
  private baseline: Float32Array | null = null;
  private prevCentroids = new Map<number, { x: number; y: number }>();
  private readonly fw = 96;
  private readonly fh = 54;

  async start(): Promise<void> {
    if (this.status === "live") return;
    try {
      this.stream = await navigator.mediaDevices.getUserMedia({
        video: true,
        audio: false,
      });
      this.video = document.createElement("video");
      this.video.muted = true;
      this.video.playsInline = true;
      this.video.srcObject = this.stream;
      await this.video.play();

      this.canvas = document.createElement("canvas");
      this.canvas.width = this.fw;
      this.canvas.height = this.fh;
      this.ctx = this.canvas.getContext("2d", { willReadFrequently: true });
      this.accumulator = new Float32Array(this.fw * this.fh);
      this.frameCount = 0;
      this.baseline = null;
      this.status = "live";
      this.message = "";
    } catch (e) {
      const name = e instanceof DOMException ? e.name : "";
      if (name === "NotFoundError") {
        this.status = "missing";
        this.message = "No camera showed up. The pointer still plays.";
      } else {
        this.status = "denied";
        this.message = "The camera stayed off. The pointer still plays.";
      }
    }
  }

  accumulate(): void {
    if (this.status !== "live" || !this.video || !this.ctx || !this.accumulator)
      return;
    this.ctx.drawImage(this.video, 0, 0, this.fw, this.fh);
    const img = this.ctx.getImageData(0, 0, this.fw, this.fh);
    const d = img.data;
    for (let i = 0; i < this.fw * this.fh; i++) {
      const j = i * 4;
      const lum = (d[j] + d[j + 1] + d[j + 2]) / (3 * 255);
      this.accumulator[i] += lum;
    }
    this.frameCount++;
  }

  commitBaseline(): void {
    if (!this.accumulator || this.frameCount === 0) return;
    const inv = 1 / this.frameCount;
    this.baseline = new Float32Array(this.accumulator.length);
    for (let i = 0; i < this.accumulator.length; i++) {
      this.baseline[i] = this.accumulator[i] * inv;
    }
    this.accumulator = new Float32Array(this.fw * this.fh);
    this.frameCount = 0;
  }

  sample(w: number, h: number): MotionBlob[] {
    if (this.status !== "live" || !this.baseline || !this.video || !this.ctx)
      return [];

    this.ctx.drawImage(this.video, 0, 0, this.fw, this.fh);
    const img = this.ctx.getImageData(0, 0, this.fw, this.fh);
    const d = img.data;

    const cols = 16;
    const rows = 9;
    const cellW = this.fw / cols;
    const cellH = this.fh / rows;
    const diff = new Float32Array(cols * rows);

    for (let cy = 0; cy < rows; cy++) {
      for (let cx = 0; cx < cols; cx++) {
        let sum = 0;
        let count = 0;
        const x0 = Math.floor(cx * cellW);
        const y0 = Math.floor(cy * cellH);
        const x1 = Math.floor((cx + 1) * cellW);
        const y1 = Math.floor((cy + 1) * cellH);
        for (let y = y0; y < y1; y++) {
          for (let x = x0; x < x1; x++) {
            const i = y * this.fw + x;
            const j = i * 4;
            const lum = (d[j] + d[j + 1] + d[j + 2]) / (3 * 255);
            sum += Math.abs(lum - this.baseline[i]);
            count++;
          }
        }
        diff[cy * cols + cx] = count > 0 ? sum / count : 0;
      }
    }

    const thresh = 0.06;
    const visited = new Uint8Array(cols * rows);
    const blobs: MotionBlob[] = [];
    let nextId = 10000;

    for (let i = 0; i < diff.length; i++) {
      if (visited[i] || diff[i] < thresh) continue;
      const stack = [i];
      visited[i] = 1;
      let size = 0;
      let sx = 0;
      let sy = 0;
      const cells: number[] = [];

      while (stack.length) {
        const ci = stack.pop()!;
        cells.push(ci);
        size++;
        const cx = ci % cols;
        const cy = Math.floor(ci / cols);
        sx += cx;
        sy += cy;

        const neighbors = [
          ci - 1,
          ci + 1,
          ci - cols,
          ci + cols,
        ];
        for (const ni of neighbors) {
          if (ni < 0 || ni >= diff.length) continue;
          const nx = ni % cols;
          const ny = Math.floor(ni / cols);
          if (Math.abs(nx - cx) + Math.abs(ny - cy) !== 1) continue;
          if (visited[ni] || diff[ni] < thresh) continue;
          visited[ni] = 1;
          stack.push(ni);
        }
      }

      const ccx = sx / size;
      const ccy = sy / size;
      const mirrorX = (cols - 1 - ccx) / (cols - 1);
      const ny = ccy / (rows - 1);
      const px = mirrorX * w;
      const py = ny * h;
      const radius = Math.sqrt(size) * Math.min(w / cols, h / rows) * 0.55;

      const prev = this.prevCentroids.get(nextId);
      let vx = 0;
      let vy = 0;
      if (prev) {
        vx = px - prev.x;
        vy = py - prev.y;
      }
      this.prevCentroids.set(nextId, { x: px, y: py });

      blobs.push({
        id: nextId,
        x: px,
        y: py,
        radius,
        vx,
        vy,
      });
      nextId++;
    }

    const active = new Set(blobs.map((b) => b.id));
    for (const id of this.prevCentroids.keys()) {
      if (!active.has(id)) this.prevCentroids.delete(id);
    }

    return blobs;
  }

  stop(): void {
    if (this.stream) {
      for (const t of this.stream.getTracks()) t.stop();
    }
    this.stream = null;
    this.video = null;
    this.canvas = null;
    this.ctx = null;
    this.accumulator = null;
    this.baseline = null;
    this.prevCentroids.clear();
    if (this.status === "live") this.status = "off";
  }
}