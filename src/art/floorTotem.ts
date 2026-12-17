import { disc, ring } from "../engine/draw.ts";
import { ellipse, grain, line, linear, polygon, radial, staticLayer, type Paint } from "./floorCanvas.ts";

interface Fragment { x: number; y: number; homeX: number; homeY: number; vx: number; vy: number }
type Point = [number, number];
type Colors = readonly [string, string, string];
const brass: Colors = ["#ffe7ab", "#cf9152", "#7e4439"];
const copper: Colors = ["#ffd094", "#cc674f", "#702e43"];
const enamel: Colors = ["#8de1ce", "#338d96", "#254863"];
const indigo: Colors = ["#d5b3ef", "#765583", "#39334d"];

function gallery(ctx: Paint, w: number, h: number, detail: boolean) {
  const cx = w * 0.5;
  const floor = h * 0.8;
  const u = Math.min(w, h);
  ctx.fillStyle = radial(ctx, cx, floor - 110, w * 0.62, [[0, "#455263"], [0.31, "#354251"], [0.69, "#192939"], [1, "#0f1728"]]);
  ctx.fillRect(0, 0, w, h);
  for (let i = 0; i < 10; i++) {
    const x = w * i / 9;
    line(ctx, "#8ca7a119", 1, [[x, 0], [x, floor], [cx + (x - cx) * 1.5, h]]);
  }
  for (let i = 1; i <= 8; i++) {
    const y = h * i / 8;
    line(ctx, "#8ca7a11c", 1, [[0, y], [w, y]]);
  }
  const r = Math.max(94, Math.min(u * 0.36, 180));
  const focus = floor - 115;
  for (const k of [1.18, 1.1, 0.97, 0.75, 0.61]) ring(ctx, cx, focus, r * k, "#d9b67d46", k === 1.1 ? 3 : 1);
  for (let i = 0; i < 36; i++) {
    const a = i * Math.PI / 18;
    line(ctx, i % 3 === 0 ? "#f1c58a9a" : "#d9b67d50", 1, [
      [cx + Math.cos(a) * r * 1.01, focus + Math.sin(a) * r * 1.01],
      [cx + Math.cos(a) * r * (i % 3 ? 1.05 : 1.09), focus + Math.sin(a) * r * (i % 3 ? 1.05 : 1.09)],
    ]);
  }
  for (const side of [-1, 1]) {
    const x = cx + side * Math.max(u * 0.27, 123);
    line(ctx, "#b2bd9b69", 1, [[x, floor - u * 0.57], [x, floor - u * 0.34], [x + side * u * 0.14, floor - u * 0.22], [x + side * u * 0.14, floor]]);
    line(ctx, "#ddad6f75", 2, [[x - side * 7, floor - u * 0.52], [x + side * 7, floor - u * 0.52]]);
    ellipse(ctx, x, floor - u * 0.52, 3, 3, "#f6bc73");
  }
  if (detail) grain(ctx, w, h, 104, "#ffdd9933", "#070e2255", 1900);
  ellipse(ctx, cx, floor + 14, 83, 14, "#090f22a0");
  ellipse(ctx, cx, floor + 8, 71, 13, "#121e2b");
  ellipse(ctx, cx, floor + 1, 71, 12, linear(ctx, cx - 70, floor - 15, cx + 65, floor + 10, [[0, "#425764"], [0.5, "#a29372"], [1, "#33485a"]]));
  ctx.strokeStyle = "#e2be7969";
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.ellipse(cx, floor, 55, 8, 0, 0, 2 * Math.PI);
  ctx.stroke();
}

function segment(ctx: Paint, y: number, half: number, height: number, colors: Colors) {
  const lower = y + height;
  polygon(ctx, "#26313e", [[-half + 5, y], [half - 5, y], [half, y + 7], [half - 1, lower - 3], [half - 8, lower + 2], [-half + 6, lower + 2], [-half, lower - 5], [-half, y + 6]]);
  polygon(ctx, linear(ctx, -half, y, half, lower, [[0, colors[0]], [0.46, colors[1]], [1, colors[2]]]),
    [[-half + 5, y], [half - 5, y], [half, y + 6], [half - 2, lower - 6], [half - 8, lower], [-half + 6, lower], [-half + 1, lower - 6], [-half, y + 6]]);
  line(ctx, "#ffe8b997", 0.75, [[-half + 6, lower - 5], [-half + 3, y + 8], [-half + 7, y + 3], [half - 6, y + 3]]);
  line(ctx, "#40284487", 1.3, [[-half + 8, lower - 3], [half - 8, lower - 3], [half - 4, lower - 9]]);
  for (const x of [-half + 6, half - 6]) {
    ellipse(ctx, x, y + height / 2, 1.8, 1.8, "#4d3652");
    ellipse(ctx, x - 0.5, y + height / 2 - 0.5, 0.7, 0.7, "#ffe8ac");
  }
}

function character(ctx: Paint) {
  polygon(ctx, "#222d3a", [[-8, -193], [8, -193], [27, -139], [33, -81], [32, -7], [26, 5], [-26, 5], [-32, -7], [-33, -81], [-27, -139]]);
  segment(ctx, -25, 34, 28, brass);
  for (const x of [-18, 0, 18]) {
    line(ctx, "#513941b3", 3, [[x - 4, -14], [x, -10], [x + 4, -14]]);
    line(ctx, "#fff0a5ad", 0.95, [[x - 5, -8], [x, -4], [x + 5, -8]]);
  }
  segment(ctx, -52, 28, 24, enamel);
  for (const x of [-15, -8, 0, 8, 15]) line(ctx, "#213e54", 2.4, [[x, -44], [x + 1, -36]]);
  segment(ctx, -82, 31, 29, copper);
  polygon(ctx, "#472838", [[0, -79], [16, -68], [0, -56], [-16, -68]]);
  polygon(ctx, "#ffe8a4", [[0, -76], [10, -68], [0, -61], [-10, -68]]);
  polygon(ctx, "#dc9e62", [[0, -75], [0, -61], [-9, -68]]);
  segment(ctx, -106, 25, 22, brass);
  line(ctx, "#4b324b", 4.5, [[-14, -96], [-6, -91], [7, -91], [14, -96]]);
  line(ctx, "#fff0b6", 1.2, [[-11, -96], [-5, -94], [10, -95]]);
  segment(ctx, -139, 28, 31, enamel);
  for (const x of [-11, 11]) {
    ellipse(ctx, x, -123, 8, 6, "#252b43");
    ellipse(ctx, x, -124, 5.4, 3.1, "#f1ffa8");
    ellipse(ctx, x + 1, -123, 1.5, 2.5, "#3d8983");
  }
  segment(ctx, -165, 21, 24, indigo);
  polygon(ctx, "#ffe7a6", [[0, -161], [7, -151], [0, -144], [-7, -151]]);
  segment(ctx, -189, 12, 23, copper);
  line(ctx, "#ffc98d", 2, [[-5, -179], [0, -185], [5, -179], [0, -173], [-5, -179]]);
}

function cellFor(piece: Fragment, all: readonly Fragment[], center: number, base: number): Point[] {
  let cell: Point[] = [[-36, -195], [36, -195], [36, 8], [-36, 8]];
  const x = piece.homeX - center;
  const y = piece.homeY - base;
  for (const neighbor of all) {
    if (neighbor === piece || cell.length === 0) continue;
    const nx = neighbor.homeX - center;
    const ny = neighbor.homeY - base;
    const dx = nx - x, dy = ny - y;
    const midpoint = (nx * nx + ny * ny - x * x - y * y) * 0.5;
    const clipped: Point[] = [];
    for (let i = 0; i < cell.length; i++) {
      const p = cell[i];
      const q = cell[(i + 1) % cell.length];
      const a = p[0] * dx + p[1] * dy - midpoint;
      const b = q[0] * dx + q[1] * dy - midpoint;
      if (a <= 0) clipped.push(p);
      if ((a <= 0) !== (b <= 0)) {
        const f = a / (a - b);
        clipped.push([p[0] + (q[0] - p[0]) * f, p[1] + (q[1] - p[1]) * f]);
      }
    }
    cell = clipped;
  }
  const ax = x, ay = y;
  return cell.map(([px, py]) => [px - ax, py - ay]);
}

export function createTotemArt() {
  const background = staticLayer(gallery);
  let source: readonly Fragment[] | undefined;
  let shards: Point[][] = [];
  // The intact sculpture can also be reused as a source image for each clipped shard.
  const sculpture = staticLayer((ctx) => {
    ctx.save();
    ctx.translate(36, 195);
    character(ctx);
    ctx.restore();
  });
  return (ctx: Paint, w: number, h: number, pieces: readonly Fragment[]) => {
    const center = w * 0.5, base = h * 0.78;
    ctx.save();
    background(ctx, w, h);
    if (pieces.every((p) => Math.hypot(p.x - p.homeX, p.y - p.homeY) < 0.22)) {
      ctx.translate(center - 36, base - 195);
      sculpture(ctx, 72, 203);
    } else {
      if (source !== pieces) {
        source = pieces;
        shards = pieces.map((piece) => cellFor(piece, pieces, center, base));
      }
      pieces.forEach((piece, i) => {
        const shape = shards[i];
        if (shape.length < 3) return;
        const dx = piece.x - piece.homeX, dy = piece.y - piece.homeY;
        const dist = Math.hypot(dx, dy);
        ctx.save();
        ctx.translate(piece.x, piece.y);
        ctx.rotate(Math.max(-0.28, Math.min(0.28, dx / 115 + piece.vx / 750)));
        if (dist > 10) polygon(ctx, "#a77b5688", shape);
        ctx.beginPath();
        ctx.moveTo(...shape[0]);
        for (const point of shape.slice(1)) ctx.lineTo(...point);
        ctx.closePath();
        ctx.clip();
        ctx.translate(center - piece.homeX - 36, base - piece.homeY - 195);
        sculpture(ctx, 72, 203);
        ctx.restore();
        if (dist > 15) disc(ctx, piece.x, piece.y, 1.25, "#ffe8ac");
      });
    }
    ctx.restore();
  };
}
