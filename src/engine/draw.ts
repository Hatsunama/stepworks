import { clamp, lerp, mulberry32 } from "./math.ts";

export { clamp, lerp, mulberry32 };

export const palette = {
  ink: "#140e09",
  paper: "#f3ead7",
  bile: "#d5e07a",
  copper: "#e07a3d",
  bruise: "#7d4f86",
  tooth: "#f6f0e4",
  moss: "#1d3b32",
  pond: "#163646",
  blood: "#a33b32",
  slime: "#9ed36a",
  soot: "#2a2118",
};

export function fillBg(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  color: string,
): void {
  ctx.fillStyle = color;
  ctx.fillRect(0, 0, w, h);
}

export function disc(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  r: number,
  fill: string,
): void {
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.fillStyle = fill;
  ctx.fill();
}

export function ring(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  r: number,
  stroke: string,
  width: number,
): void {
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.strokeStyle = stroke;
  ctx.lineWidth = width;
  ctx.stroke();
}

export function poly(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  r: number,
  sides: number,
  rot: number,
  fill: string,
): void {
  ctx.beginPath();
  for (let i = 0; i < sides; i++) {
    const a = rot + (i / sides) * Math.PI * 2;
    const px = x + Math.cos(a) * r;
    const py = y + Math.sin(a) * r;
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.closePath();
  ctx.fillStyle = fill;
  ctx.fill();
}

export function paintRoom(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  seed: number,
): void {
  const rand = mulberry32(seed);

  fillBg(ctx, w, h, palette.soot);

  const floorY = h * 0.62;
  const grad = ctx.createLinearGradient(0, floorY, 0, h);
  grad.addColorStop(0, palette.moss);
  grad.addColorStop(1, palette.ink);
  ctx.fillStyle = grad;
  ctx.fillRect(0, floorY, w, h - floorY);

  for (let i = 0; i < 40; i++) {
    const sx = rand() * w;
    const sy = floorY + rand() * (h - floorY);
    const sr = 4 + rand() * 22;
    ctx.globalAlpha = 0.15 + rand() * 0.25;
    disc(ctx, sx, sy, sr, rand() > 0.5 ? palette.blood : palette.bruise);
  }
  ctx.globalAlpha = 1;

  ctx.fillStyle = palette.paper;
  ctx.fillRect(0, 0, w, floorY);

  const moonX = w * (0.72 + rand() * 0.08);
  const moonY = h * (0.12 + rand() * 0.06);
  disc(ctx, moonX, moonY, Math.min(w, h) * 0.07, palette.tooth);
  disc(ctx, moonX + 8, moonY - 4, Math.min(w, h) * 0.055, palette.soot);

  const eyeX = w * 0.35;
  const eyeY = h * 0.28;
  disc(ctx, eyeX, eyeY, 18, palette.tooth);
  disc(ctx, eyeX + 60, eyeY + 12, 16, palette.tooth);
  disc(ctx, eyeX, eyeY, 7, palette.ink);
  disc(ctx, eyeX + 60, eyeY + 12, 6, palette.blood);

  const tableX = w * (0.15 + rand() * 0.1);
  const tableY = floorY - 4;
  ctx.fillStyle = palette.copper;
  ctx.fillRect(tableX, tableY - 8, w * 0.22, 10);
  ctx.fillRect(tableX + 10, tableY, 8, h - floorY + 6);
  ctx.fillRect(tableX + w * 0.18 - 18, tableY, 8, h - floorY + 6);

  const chairX = w * (0.55 + rand() * 0.15);
  ctx.fillStyle = palette.pond;
  ctx.fillRect(chairX, tableY - 30, 6, 34);
  ctx.fillRect(chairX + 28, tableY - 30, 6, 34);
  ctx.fillRect(chairX - 4, tableY - 50, 42, 6);

  const legH = h - floorY + 10;
  ctx.strokeStyle = palette.slime;
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(w * 0.08, floorY - 20);
  ctx.lineTo(w * 0.12, floorY - 20 + legH * (0.4 + rand() * 0.2));
  ctx.stroke();

  ring(ctx, w * 0.9, floorY - 40, 14 + rand() * 10, palette.bile, 2);
}