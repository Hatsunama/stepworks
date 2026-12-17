import { mulberry32 } from "../engine/draw.ts";

export type Paint = CanvasRenderingContext2D;
export const turn = Math.PI * 2;

export function reducedMotion(): boolean {
  return typeof matchMedia === "function" && matchMedia("(prefers-reduced-motion: reduce)").matches;
}

export function linear(ctx: Paint, x: number, y: number, xx: number, yy: number, colors: readonly string[]) {
  const gradient = ctx.createLinearGradient(x, y, xx, yy);
  colors.forEach((color, i) => gradient.addColorStop(i / (colors.length - 1), color));
  return gradient;
}

export function radial(ctx: Paint, x: number, y: number, radius: number, colors: readonly string[], shift = 0) {
  const r = Math.max(1, radius);
  const gradient = ctx.createRadialGradient(x - r * shift, y - r * shift, 0, x, y, r);
  colors.forEach((color, i) => gradient.addColorStop(i / (colors.length - 1), color));
  return gradient;
}

export function oval(
  ctx: Paint, x: number, y: number, rx: number, ry: number, fill: string | CanvasGradient, rotation = 0,
): void {
  ctx.beginPath();
  ctx.ellipse(x, y, rx, ry, rotation, 0, turn);
  ctx.fillStyle = fill;
  ctx.fill();
}

export function curve(ctx: Paint, d: readonly [number, number, number, number, number, number, number, number], color: string, width = 1) {
  ctx.beginPath();
  ctx.moveTo(d[0], d[1]);
  ctx.bezierCurveTo(d[2], d[3], d[4], d[5], d[6], d[7]);
  ctx.strokeStyle = color;
  ctx.lineWidth = width;
  ctx.stroke();
}

export function diamond(ctx: Paint, x: number, y: number, rx: number, ry: number, color: string | CanvasGradient) {
  ctx.beginPath();
  ctx.moveTo(x, y - ry);
  ctx.quadraticCurveTo(x + rx * 0.27, y - ry * 0.21, x + rx, y);
  ctx.quadraticCurveTo(x + rx * 0.25, y + ry * 0.28, x, y + ry);
  ctx.quadraticCurveTo(x - rx * 0.25, y + ry * 0.28, x - rx, y);
  ctx.quadraticCurveTo(x - rx * 0.27, y - ry * 0.21, x, y - ry);
  ctx.fillStyle = color;
  ctx.fill();
}

export function leaf(ctx: Paint, x: number, y: number, length: number, width: number, angle: number, color: string, vein: string) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(angle);
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.quadraticCurveTo(length * 0.35, -width, length, 0);
  ctx.quadraticCurveTo(length * 0.48, width * 0.89, 0, 0);
  ctx.fillStyle = color;
  ctx.fill();
  curve(ctx, [0, 0, length * 0.37, -0.5, length * 0.75, -0.5, length * 0.85, 0], vein, 0.65);
  ctx.restore();
}

export function backdrop(
  colors: readonly [string, string, string],
  seed: number,
  texture: (ctx: Paint, w: number, h: number, random: () => number) => void,
) {
  let source: HTMLCanvasElement | OffscreenCanvas | null = null;
  let sourceW = -1;
  let sourceH = -1;
  function wash(ctx: Paint, w: number, h: number) {
    ctx.fillStyle = radial(ctx, w * 0.48, h * 0.44, Math.hypot(w, h) * 0.58, colors);
    ctx.fillRect(0, 0, w, h);
  }

  return (ctx: Paint, w: number, h: number) => {
    if (w <= 0 || h <= 0) return;
    if (sourceW !== w || sourceH !== h) {
      sourceW = w;
      sourceH = h;
      source = null;
      const scale = Math.min(1, 2048 / Math.max(w, h), Math.sqrt(2_000_000 / (w * h)));
      const width = Math.max(1, Math.floor(w * scale));
      const height = Math.max(1, Math.floor(h * scale));
      const surface = typeof OffscreenCanvas !== "undefined"
        ? new OffscreenCanvas(width, height)
        : typeof document !== "undefined" ? document.createElement("canvas") : null;
      if (surface) {
        surface.width = width;
        surface.height = height;
        const off = surface.getContext("2d") as Paint | null;
        if (off) {
          off.scale(width / w, height / h);
          wash(off, w, h);
          texture(off, w, h, mulberry32(seed));
          source = surface;
        }
      }
    }
    if (source) ctx.drawImage(source, 0, 0, w, h);
    else wash(ctx, w, h);
  };
}

export function flecks(ctx: Paint, w: number, h: number, random: () => number, color: string, count = 280) {
  ctx.fillStyle = color;
  for (let i = 0; i < count; i++) {
    const x = random() * w;
    const y = random() * h;
    const d = random() ** 2 * 2.2 + 0.5;
    ctx.fillRect(x, y, d * 2, d);
  }
}

export function frameBorder(ctx: Paint, w: number, h: number, color: string, inset = 12) {
  if (w <= inset * 2 || h <= inset * 2) return;
  ctx.lineWidth = 1;
  ctx.strokeStyle = color;
  ctx.strokeRect(inset, inset, w - inset * 2, h - inset * 2);
  for (const x of [inset, w - inset]) {
    for (const y of [inset, h - inset]) diamond(ctx, x, y, 4, 4, color);
  }
}
