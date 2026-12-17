export type Paint = CanvasRenderingContext2D;
export type Stops = readonly (readonly [number, string])[];
export const turn = Math.PI * 2;

export function linear(ctx: Paint, x0: number, y0: number, x1: number, y1: number, stops: Stops) {
  const color = ctx.createLinearGradient(x0, y0, x1, y1);
  for (const [offset, value] of stops) color.addColorStop(offset, value);
  return color;
}

export function radial(ctx: Paint, x0: number, y0: number, x1: number, y1: number, radius: number, stops: Stops) {
  const color = ctx.createRadialGradient(x0, y0, 0, x1, y1, radius);
  for (const [offset, value] of stops) color.addColorStop(offset, value);
  return color;
}

export function oval(ctx: Paint, x: number, y: number, rx: number, ry: number, angle = 0) {
  ctx.beginPath();
  ctx.ellipse(x, y, rx, ry, angle, 0, turn);
}

export function polygon(ctx: Paint, points: readonly (readonly [number, number])[], color: string | CanvasGradient) {
  ctx.beginPath();
  ctx.moveTo(points[0][0], points[0][1]);
  for (let i = 1; i < points.length; i++) ctx.lineTo(points[i][0], points[i][1]);
  ctx.closePath();
  ctx.fillStyle = color;
  ctx.fill();
}

export function plate(
  paint: (ctx: Paint, w: number, h: number) => void,
  fallback: (ctx: Paint, w: number, h: number) => void,
  pixelBudget = 2_000_000,
) {
  let cached: HTMLCanvasElement | null = null;
  let width = 0;
  let height = 0;
  return (ctx: Paint, w: number, h: number) => {
    if (width !== w || height !== h) {
      width = w;
      height = h;
      cached = null;
      if (typeof document !== "undefined") {
        const canvas = document.createElement("canvas");
        const scale = Math.min(1.5, globalThis.devicePixelRatio || 1, 2048 / Math.max(w, h), Math.sqrt(pixelBudget / (w * h)));
        canvas.width = Math.max(1, Math.floor(w * scale));
        canvas.height = Math.max(1, Math.floor(h * scale));
        const layer = canvas.getContext("2d");
        if (layer) {
          layer.save();
          layer.scale(canvas.width / w, canvas.height / h);
          paint(layer, w, h);
          layer.restore();
          cached = canvas;
        }
      }
    }
    if (cached) ctx.drawImage(cached, 0, 0, w, h);
    else fallback(ctx, w, h);
  };
}

export function matte(color: string) {
  return (ctx: Paint, w: number, h: number) => {
    ctx.fillStyle = color;
    ctx.fillRect(0, 0, w, h);
  };
}

export function motionPreference() {
  return globalThis.matchMedia?.("(prefers-reduced-motion: reduce)");
}
