import { disc, palette, ring } from "../engine/draw.ts";
import type { Pt } from "../engine/letters.ts";
import type { MotionBlob } from "../engine/motion.ts";
import type { ArtBurst, FieldPainter } from "./originalsB.ts";
import { backdrop, curve, diamond, flecks, frameBorder, leaf, linear, oval, radial, reducedMotion, turn, type Paint } from "./originalsBPaint.ts";

interface Size { w: number; h: number }
interface Pen extends Pt { w: number; h: number }
interface Marcher extends Pt { vx: number; vy: number }
interface Flower extends Pt { bloom: number }
interface Well extends Pt { life: number }
interface Hold extends Pt { fraction: number }

export function flockField() {
  return backdrop(["#354c49", "#213c3c", "#14272f"], 651, (ctx, w, h, rand) => {
    frameBorder(ctx, w, h, "#b4c5a344", 17);
    oval(ctx, w * 0.52, h * 0.52, w * 0.47, h * 0.37, "#91ac7e0c");
    flecks(ctx, w, h, rand, "#b4cf9d28", 360);
    const path = [w * 0.04, h * 0.76, w * 0.38, h * 0.89, w * 0.51, h * 0.24, w * 0.94, h * 0.52] as const;
    curve(ctx, path, "#5d7a643e", Math.min(w, h) * 0.15);
    curve(ctx, path, "#b3c39d17", Math.min(w, h) * 0.11);
    ctx.setLineDash([2, 12]);
    curve(ctx, path, "#d4e1ab3b", 2);
    ctx.setLineDash([]);
    for (let i = 0; i < 32; i++) {
      const x = rand() * w;
      const y = (i % 2 ? 0.73 + rand() * 0.23 : 0.07 + rand() * 0.15) * h;
      const length = 6 + rand() * 14;
      leaf(ctx, x, y, length, 3, -1.35, "#81a68552", "#bbcfa043");
      leaf(ctx, x, y, length * 0.77, 2.5, -2.43, "#577f736e", "#a0bc9245");
    }
  });
}

function marcher(ctx: Paint, a: Marcher, i: number, time: number, quiet: boolean, scale: number) {
  const speed = Math.hypot(a.vx, a.vy);
  const heading = speed > 10 ? Math.atan2(a.vy, a.vx) : (i % 3 - 1) * 0.38;
  const step = speed > 10 && !quiet ? Math.sin(time * 16 + i * 1.9) * 2.6 : 0;
  const warm = i % 3 === 0;
  oval(ctx, a.x + scale, a.y + 4 * scale, 8.4 * scale, 4.5 * scale, "#101f26ae", heading);
  disc(ctx, a.x, a.y, 5 * scale, palette.copper);
  ctx.save();
  ctx.translate(a.x, a.y);
  ctx.rotate(heading);
  ctx.scale(scale, scale);
  oval(ctx, -2 - step, -4, 3.3, 1.7, "#465043");
  oval(ctx, -2 + step, 4, 3.3, 1.7, "#465043");
  oval(ctx, -2, 0, 5.8, 4.15, warm ? "#edb97d" : "#afdbb6");
  oval(ctx, -2.8, -1.4, 3.7, 1.45, warm ? "#ffe4af" : "#ebf0ba");
  oval(ctx, 4.5, 0, 3.9, 3.2, warm ? "#f5d6a0" : "#e0ecd0");
  oval(ctx, 6.4, -1.3, 0.9, 0.86, "#192d2b");
  oval(ctx, 6.4, 1.3, 0.9, 0.86, "#192d2b");
  diamond(ctx, 8, 0, 2.5, 1.7, "#f4ac75");
  ctx.restore();
}

export function paintFlock(
  ctx: Paint, size: Size, field: FieldPainter, p: Pen, agents: readonly Marcher[],
  lead: MotionBlob | undefined, hold: number, won: boolean, time: number,
) {
  ctx.save();
  field(ctx, size.w, size.h);
  const quiet = reducedMotion();
  const warm = won ? "#edffd2" : "#a4c9a1";
  const x = p.x + p.w / 2;
  const y = p.y + p.h / 2;
  ctx.fillStyle = linear(ctx, p.x, p.y, p.x + p.w, p.y + p.h, won ? ["#91bf8d", "#55715e"] : ["#4c7468", "#294744"]);
  ctx.fillRect(p.x, p.y, p.w, p.h);
  ctx.strokeStyle = warm;
  ctx.lineWidth = 1.6;
  ctx.strokeRect(p.x, p.y, p.w, p.h);
  oval(ctx, x, y, p.w * 0.4, p.h * 0.28, "#b4d9a62a");
  for (const side of [p.y, p.y + p.h]) {
    for (let i = 0; i <= 5; i++) {
      const xx = p.x + p.w * i / 5;
      ctx.fillStyle = "#d6c893";
      ctx.fillRect(xx - 1.8, side - 3, 3.6, 7);
      diamond(ctx, xx, side - 4, 2.7, 2.5, "#fff3b7");
    }
  }
  ctx.fillStyle = "#12272c";
  ctx.fillRect(p.x, p.y + p.h + 11, p.w, 4);
  ctx.fillStyle = "#daeea3";
  ctx.fillRect(p.x, p.y + p.h + 11, p.w * (won ? 1 : hold / 1.5), 4);
  const count = agents.filter((a) => a.x > p.x && a.x < p.x + p.w && a.y > p.y && a.y < p.y + p.h).length;
  ctx.textAlign = "center";
  ctx.font = "600 13px sans-serif";
  ctx.fillStyle = "#f5edbc";
  ctx.fillText(won ? "Together!" : `${count} / 30`, x, p.y - 10);
  const scale = Math.max(0.53, Math.min(1, Math.min(p.w, p.h) / 124));
  for (let i = 0; i < agents.length; i++) marcher(ctx, agents[i], i, time, quiet, scale);
  if (lead) {
    ring(ctx, lead.x, lead.y, Math.min(18, lead.radius), "#f7dc98bf", 1.5);
    diamond(ctx, lead.x, lead.y, 4.7, 7, "#fff9c9");
  }
  if (won) {
    for (let i = 0; i < 5; i++) {
      const a = i * turn / 5 + (quiet ? 0 : time);
      diamond(ctx, x + Math.cos(a) * p.w * 0.45, y + Math.sin(a) * p.h * 0.37, 3.5, 5, "#fff7a9");
    }
  }
  ctx.restore();
}

export function gardenField() {
  return backdrop(["#264945", "#132e32", "#101f2b"], 823, (ctx, w, h, rand) => {
    frameBorder(ctx, w, h, "#9cc5ab43", 12);
    flecks(ctx, w, h, rand, "#b3d7a91f", 340);
    for (const x of [w * 0.2, w * 0.8]) {
      oval(ctx, x, h * 0.5, w * 0.17, h * 0.445, "#416e572f");
      oval(ctx, x, h * 0.5, w * 0.15, h * 0.418, "#6382641b");
      for (let i = 0; i < 14; i++) {
        const a = i * turn / 14;
        const px = x + Math.cos(a) * w * 0.145;
        const py = h * 0.5 + Math.sin(a) * h * 0.41;
        leaf(ctx, px, py, 9 + rand() * 19, 4.5, a + 0.7, "#79a67b46", "#b5bb7248");
      }
    }
    const x = w / 2;
    for (let i = -3; i <= 3; i++) {
      curve(ctx, [x + i * 2, 0, x - 21 + i * 3, h * 0.37, x + 21 + i * 3, h * 0.65, x + i * 2, h], "#7ed2c638");
    }
  });
}

const flowers = [
  ["#fff3bd", "#edae78", "#955371"],
  ["#ffe2f2", "#db9ac7", "#835ca3"],
  ["#e7fff0", "#8ae0c8", "#436a87"],
] as const;

function blossom(ctx: Paint, f: Flower, i: number) {
  const { x, y, bloom } = f;
  const variant = Math.floor(i / 2);
  const colors = flowers[variant];
  const length = 9 + bloom * 14;
  oval(ctx, x, y + 11, 30 + bloom * 5, 27, radial(ctx, x, y, 41, ["#81ca9b42", "#417f7037", "#28683b00"]));
  curve(ctx, [x, y, x + 7, y + 16, x - 8, y + 32, x, y + 42], "#a4c580", 2.7);
  leaf(ctx, x + 1, y + 27, 16, 6.5, -0.77, "#74b383", "#dbe99d96");
  leaf(ctx, x, y + 34, 19, 7.5, -2.62, "#4a9d85", "#afd994b7");
  const count = 5 + variant;
  for (let j = 0; j < count; j++) {
    const a = j * turn / count - Math.PI / 2;
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(a);
    ctx.beginPath();
    ctx.moveTo(-2, 1);
    ctx.bezierCurveTo(-length * 0.67, -length * 0.33, -length * 0.45, -length, 0, -length);
    ctx.bezierCurveTo(length * 0.51, -length, length * 0.68, -length * 0.31, 2, 1);
    ctx.fillStyle = linear(ctx, 0, -length, 0, 2, colors);
    ctx.fill();
    curve(ctx, [0, -length * 0.78, 2, -length * 0.56, 1, -length * 0.3, 0, -3], "#fff9df80", 0.7);
    ctx.restore();
  }
  oval(ctx, x, y, 3.2 + bloom * 2.3, 3.2 + bloom * 2.3, "#6c4b66");
  diamond(ctx, x, y, 2.6 + bloom, 2.6 + bloom, bloom > 0.85 ? "#fff6a8" : colors[1]);
}

export function paintGarden(
  ctx: Paint, { w, h }: Size, field: FieldPainter, buds: readonly Flower[],
  contacts: readonly MotionBlob[], reset: number, time: number,
) {
  ctx.save();
  field(ctx, w, h);
  curve(ctx, [w / 2, 0, w / 2, h * 0.32, w / 2, h * 0.68, w / 2, h], "#b7e7cd75", 1.6);
  const quiet = reducedMotion();
  for (const b of contacts) {
    const mx = w - b.x;
    const bend = Math.min(31, Math.abs(mx - b.x) * 0.1);
    ctx.setLineDash([3, 8]);
    if (!quiet) ctx.lineDashOffset = -time * 28;
    curve(ctx, [b.x, b.y, w * 0.5, b.y - bend, w * 0.5, b.y + bend, mx, b.y], "#a6f4e9a2", 1.45);
    ctx.setLineDash([]);
    ring(ctx, b.x, b.y, Math.min(b.radius, 18), "#a1e4dc8c", 1);
    ring(ctx, mx, b.y, b.radius + 30, "#7ae2d450", 1);
    diamond(ctx, mx, b.y, 4, 7, "#b0f6d9");
  }
  for (let i = 0; i < buds.length; i++) {
    blossom(ctx, buds[i], i);
    if (reset > 0) ring(ctx, buds[i].x, buds[i].y, 25 + (quiet ? 0 : reset * 9), "#f7f2aa90", 1.5);
  }
  ctx.restore();
}

export function currentField() {
  return backdrop(["#183f4b", "#142a3e", "#101828"], 342, (ctx, w, h, rand) => {
    frameBorder(ctx, w, h, "#7bb3bf38", 10);
    flecks(ctx, w, h, rand, "#83c9d22e", 370);
    for (let i = 0; i < 25; i++) {
      const y = i * h / 24;
      const bend = (rand() - 0.5) * h * 0.29;
      curve(ctx, [0, y, w * 0.25, y + bend, w * 0.63, y - bend, w, y], i % 3 ? "#86cad71e" : "#ddce9528", 1);
    }
  });
}

export function paintWells(
  ctx: Paint, { w, h }: Size, field: FieldPainter, wells: readonly Well[], grains: readonly Pt[],
  holds: readonly Hold[], capture: ArtBurst | null, pass: ArtBurst | null, time: number,
) {
  ctx.save();
  field(ctx, w, h);
  const rail = Math.max(0, w - 20);
  ctx.fillStyle = linear(ctx, rail - 17, 0, w, 0, ["#8df5e500", "#a3f5eda0", "#134055"]);
  ctx.fillRect(Math.max(0, rail - 17), 0, Math.min(w, 37), h);
  curve(ctx, [rail, 0, rail, h * 0.3, rail, h * 0.7, rail, h], "#c1fce2aa", 2);
  const quiet = reducedMotion();
  for (const g of grains) {
    let dx = 1;
    let dy = 0;
    for (const well of wells) {
      const distance = Math.hypot(well.x - g.x, well.y - g.y);
      if (distance < 120 && distance > 0) {
        dx += (well.x - g.x) / distance * 1.28;
        dy += (well.y - g.y) / distance * 1.28;
      }
    }
    const a = Math.atan2(dy, dx);
    const cx = g.x - Math.cos(a) * 3.4;
    const cy = g.y - Math.sin(a) * 3.4;
    oval(ctx, cx, cy, 10, 2.1, "#d7d39f5c", a);
    diamond(ctx, g.x, g.y, 4.3, 2.8, "#ffdc91");
    oval(ctx, g.x, g.y - 0.8, 1.55, 1.2, "#fff6cc");
  }
  for (const { x, y, life } of wells) {
    const f = life / 8;
    oval(ctx, x, y, 64, 64, radial(ctx, x, y, 64, ["#82f7ed63", "#4ac7d02d", "#3896d000"]));
    ctx.setLineDash([2, 7]);
    ring(ctx, x, y, 120, "#65d9dd38", 1);
    ring(ctx, x, y, 38, "#a4fae982", 1);
    ctx.setLineDash([]);
    disc(ctx, x, y, 18, palette.pond);
    oval(ctx, x, y, 14, 14, radial(ctx, x, y, 16, ["#051423", "#19274f", "#546b95"], 0.18));
    ring(ctx, x, y, 18, "#9af9e2c4", 1.8);
    ctx.beginPath();
    ctx.arc(x, y, 25, -Math.PI / 2, -Math.PI / 2 + f * turn);
    ctx.strokeStyle = "#cbfff0";
    ctx.lineWidth = 2.1;
    ctx.stroke();
    const a = quiet ? 0 : time * 2;
    for (let i = 0; i < 3; i++) {
      const angle = a + i * turn / 3;
      diamond(ctx, x + Math.cos(angle) * 38, y + Math.sin(angle) * 38, 2.7, 3.8, "#c0fff1b5");
    }
  }
  for (const p of holds) {
    ring(ctx, p.x, p.y, 14, "#97e1d359", 1.5);
    ctx.beginPath();
    ctx.arc(p.x, p.y, 14, -Math.PI / 2, -Math.PI / 2 + p.fraction * turn);
    ctx.strokeStyle = "#ffeea5";
    ctx.lineWidth = 2;
    ctx.stroke();
    diamond(ctx, p.x, p.y, 3, 3.5, "#f8e8b5");
  }
  for (const event of [capture, pass]) {
    if (!event) continue;
    const f = (time - event.t) / 0.42;
    if (f < 0 || f >= 1) continue;
    ctx.save();
    ctx.globalAlpha = 1 - f;
    ring(ctx, event.x, event.y, quiet ? 13 : 6 + f * 27, "#fff7b1", 1.8);
    ctx.restore();
  }
  ctx.restore();
}
