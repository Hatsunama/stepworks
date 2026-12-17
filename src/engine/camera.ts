import type { MotionBlob } from "./motion.ts";

// Bridge ordinary gaps between video frames, but never a prolonged stall.
const MAX_FRAME_GAP = 0.15;

export class RoomCamera {
  status: "off" | "live" | "denied" | "missing" = "off";
  message = "";

  private stream: MediaStream | null = null;
  private generation = 0;
  private pending: Promise<void> | null = null;
  private video: HTMLVideoElement | null = null;
  private ctx: CanvasRenderingContext2D | null = null;
  private accumulator: Float32Array | null = null;
  private frameCount = 0;
  private baseline: Float32Array | null = null;
  private prevCentroids = new Map<number, { x: number; y: number; size: number }>();
  private nextId = -1;
  private readonly fw = 96;
  private readonly fh = 54;

  private detach?: () => void;
  private checkStream?: () => boolean;
  private mediaTime?: number;
  private lastTime?: number;
  private age = 0;
  private occupancy: MotionBlob[] = [];

  start(onEnded?: () => void): Promise<void> {
    if (this.pending) return this.pending;
    if (this.status === "live") return Promise.resolve();

    const generation = ++this.generation;
    this.status = "off";
    this.message = "";
    this.pending = this.acquire(generation, onEnded).finally(() => {
      if (generation === this.generation) this.pending = null;
    });
    return this.pending;
  }

  private async acquire(generation: number, onEnded?: () => void): Promise<void> {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: true,
        audio: false,
      });
      if (generation !== this.generation) {
        for (const track of stream.getTracks()) track.stop();
        return;
      }
      this.stream = stream;
      const tracks = stream.getTracks();
      const ended = () => {
        if (generation !== this.generation || this.stream !== stream) return;
        this.stop();
        onEnded?.();
      };
      stream.addEventListener?.("inactive", ended);
      for (const track of tracks) track.addEventListener?.("ended", ended);
      let callback: number | undefined;
      this.detach = () => {
        stream.removeEventListener?.("inactive", ended);
        for (const track of tracks) track.removeEventListener?.("ended", ended);
        if (callback !== undefined) this.video?.cancelVideoFrameCallback?.(callback);
      };
      this.checkStream = () => {
        if (stream.active !== false && !tracks.some(track => track.readyState === "ended")) return true;
        ended();
        return false;
      };
      if (!this.checkStream()) return;
      this.video = document.createElement("video");
      this.video.muted = true;
      this.video.playsInline = true;
      this.video.srcObject = this.stream;
      const video = this.video;
      if (video.requestVideoFrameCallback) {
        const presented: VideoFrameRequestCallback = (_, metadata) => {
          if (generation !== this.generation || this.stream !== stream) return;
          this.mediaTime = metadata.mediaTime;
          callback = video.requestVideoFrameCallback(presented);
        };
        callback = video.requestVideoFrameCallback(presented);
      }
      await this.video.play();

      if (generation !== this.generation || !this.checkStream()) return;
      const canvas = document.createElement("canvas");
      canvas.width = this.fw;
      canvas.height = this.fh;
      this.ctx = canvas.getContext("2d", { willReadFrequently: true });
      if (!this.ctx) throw new Error("Camera frame processing is unavailable.");
      this.accumulator = new Float32Array(this.fw * this.fh);
      this.frameCount = 0;
      this.baseline = null;
      this.status = "live";
      this.message = "";
    } catch (e) {
      if (generation !== this.generation) return;
      this.release();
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

  private resetTracking(): void {
    this.prevCentroids.clear();
    this.occupancy = [];
  }

  // A repeated presentation can sustain occupancy, but carries no movement.
  private nextFrame(video: HTMLVideoElement, elapsed: number): number | null {
    this.age += elapsed;
    if (this.age > MAX_FRAME_GAP || video.readyState < 2) this.resetTracking();
    if (video.readyState < 2) return null;
    const hasCallback = typeof video.requestVideoFrameCallback === "function";
    const time = hasCallback ? this.mediaTime : video.currentTime;
    if (hasCallback && time === undefined) return null;
    if (time !== undefined && time === this.lastTime) return null;
    const dt = time !== undefined && this.lastTime !== undefined ? time - this.lastTime : this.age;
    if (dt <= 0 || dt > MAX_FRAME_GAP) this.resetTracking();
    this.lastTime = time;
    this.age = 0;
    return dt;
  }

  accumulate(elapsed = 1 / 60): void {
    if (this.status !== "live" || !this.video || !this.ctx || !this.accumulator)
      return;
    if (!this.checkStream?.() || this.nextFrame(this.video, elapsed) === null) return;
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

  commitBaseline(): boolean {
    if (!this.checkStream?.() || !this.accumulator || this.frameCount === 0 || this.age > MAX_FRAME_GAP) return false;
    const inv = 1 / this.frameCount;
    this.baseline = new Float32Array(this.accumulator.length);
    for (let i = 0; i < this.accumulator.length; i++) {
      this.baseline[i] = this.accumulator[i] * inv;
    }
    this.accumulator = new Float32Array(this.fw * this.fh);
    this.frameCount = 0;
    return true;
  }

  sample(w: number, h: number, elapsed = 1 / 60): MotionBlob[] {
    if (!this.checkStream?.() || this.status !== "live" || !this.baseline || !this.video || !this.ctx)
      return [];
    const dt = this.nextFrame(this.video, elapsed);
    if (dt === null) return this.occupancy;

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
    const centroids: { x: number; y: number; size: number }[] = [];

    for (let i = 0; i < diff.length; i++) {
      if (visited[i] || diff[i] < thresh) continue;
      const stack = [i];
      visited[i] = 1;
      let size = 0;
      let sx = 0;
      let sy = 0;

      while (stack.length) {
        const ci = stack.pop()!;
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

      centroids.push({ x: sx / size, y: sy / size, size });
    }

    const candidates: { index: number; id: number; distance: number }[] = [];
    for (const [index, center] of centroids.entries()) {
      for (const [id, prev] of this.prevCentroids) {
        const distance = Math.hypot(center.x - prev.x, center.y - prev.y);
        const reach = 2 + (Math.sqrt(center.size) + Math.sqrt(prev.size)) / 2;
        if (distance <= reach) candidates.push({ index, id, distance });
      }
    }
    candidates.sort((a, b) => a.distance - b.distance);

    const ids = new Map<number, number>();
    const matched = new Set<number>();
    for (const { index, id } of candidates) {
      if (ids.has(index) || matched.has(id)) continue;
      ids.set(index, id);
      matched.add(id);
    }

    const previous = this.prevCentroids;
    this.prevCentroids = new Map();
    const blobs = centroids.map((center, index): MotionBlob => {
      const id = ids.get(index) ?? this.nextId--;
      const prev = previous.get(id);
      this.prevCentroids.set(id, center);
      return {
        id,
        source: "camera",
        sampleDt: dt,
        x: (cols - 1 - center.x) * w / (cols - 1),
        y: center.y * h / (rows - 1),
        radius: Math.sqrt(center.size) * Math.min(w / cols, h / rows) * 0.55,
        vx: prev && dt > 0 ? (prev.x - center.x) * w / (cols - 1) / dt : 0,
        vy: prev && dt > 0 ? (center.y - prev.y) * h / (rows - 1) / dt : 0,
      };
    });
    this.occupancy = blobs.map(b => ({ ...b, vx: 0, vy: 0, sampleDt: 0 }));
    return blobs;
  }

  stop(): void {
    this.generation++;
    this.pending = null;
    this.release();
    this.status = "off";
    this.message = "";
  }

  private release(): void {
    this.detach?.();
    this.detach = undefined;
    this.checkStream = undefined;
    this.mediaTime = this.lastTime = undefined;
    this.age = 0;
    if (this.stream) {
      for (const track of this.stream.getTracks()) track.stop();
    }
    if (this.video) {
      this.video.pause();
      this.video.srcObject = null;
    }
    this.stream = null;
    this.video = null;
    this.ctx = null;
    this.accumulator = null;
    this.frameCount = 0;
    this.baseline = null;
    this.resetTracking();
  }
}
