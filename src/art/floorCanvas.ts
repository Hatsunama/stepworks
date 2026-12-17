import { mulberry32 } from "../engine/draw.ts";

export type Paint = CanvasRenderingContext2D;
type StaticPaint = (ctx: Paint, w: number, h: number, detail: boolean) => void;
type Stops = readonly (readonly [number, string])[];

export const turn = Math.PI * 2;

function applyStops(gradient: CanvasGradient, stops: Stops) {
  for (const [position, color] of stops) gradient?.addColorStop(position, color);
  return gradient ?? stops[0][1];
}

export function linear(ctx: Paint, x: number, y: number, x2: number, y2: number, stops: Stops) {
  return applyStops(ctx.createLinearGradient(x, y, x2, y2), stops);
}

export function radial(ctx: Paint, x: number, y: number, r: number, stops: Stops) {
  return applyStops(ctx.createRadialGradient(x, y, 0, x, y, Math.max(1, r)), stops);
}

export function ellipse(ctx: Paint, x: number, y: number, rx: number, ry: number, color: string | CanvasGradient, tilt = 0) {
  ctx.beginPath();
  ctx.ellipse(x, y, rx, ry, tilt, 0, turn);
  ctx.fillStyle = color;
  ctx.fill();
}

export function line(ctx: Paint, color: string | CanvasGradient, width: number, points: readonly (readonly [number, number])[]) {
  ctx.beginPath();
  ctx.moveTo(points[0][0], points[0][1]);
  for (const [x, y] of points.slice(1)) ctx.lineTo(x, y);
  ctx.strokeStyle = color;
  ctx.lineWidth = width;
  ctx.stroke();
}

export function polygon(ctx: Paint, color: string | CanvasGradient, points: readonly (readonly [number, number])[]) {
  ctx.beginPath();
  ctx.moveTo(points[0][0], points[0][1]);
  for (const [x, y] of points.slice(1)) ctx.lineTo(x, y);
  ctx.closePath();
  ctx.fillStyle = color;
  ctx.fill();
}

export function grain(ctx: Paint, w: number, h: number, seed: number, light: string, dark: string, count = 2200) {
  const random = mulberry32(seed);
  for (let i = 0; i < count; i++) {
    ctx.fillStyle = i % 2 ? light : dark;
    ctx.fillRect(random() * w, random() * h, 0.4 + random() * 1.7, 0.5 + random());
  }
}

export function staticLayer(paint: StaticPaint) {
  let lastW = 0;
  let lastH = 0;
  let canvas: HTMLCanvasElement | null = null;
  return (ctx: Paint, w: number, h: number) => {
    if (w <= 0 || h <= 0) return;
    if (lastW !== w || lastH !== h) {
      lastW = w;
      lastH = h;
      canvas = null;
      if (typeof document !== "undefined") {
        const s = Math.min(1, 2048 / w, 2048 / h, Math.sqrt(2_000_000 / w / h));
        const layer = document.createElement("canvas");
        layer.width = Math.max(1, Math.floor(w * s));
        layer.height = Math.max(1, Math.floor(h * s));
        const offscreen = layer.getContext("2d");
        if (offscreen) {
          offscreen.scale(layer.width / w, layer.height / h);
          paint(offscreen, w, h, true);
          canvas = layer;
        }
      }
    }
    if (canvas) ctx.drawImage(canvas, 0, 0, w, h);
    else paint(ctx, w, h, false);
  };
}

export function motionPreference() {
  const query = globalThis.matchMedia?.("(prefers-reduced-motion: reduce)");
  return () => query?.matches === true;
}
