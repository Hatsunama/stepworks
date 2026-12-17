import { clamp, disc, palette, ring } from "../engine/draw.ts";
import type { MotionBlob, TrailPoint } from "../engine/motion.ts";
import {
  backdrop, curve, diamond, flecks, frameBorder, leaf, linear, oval, radial, reducedMotion, turn, type Paint,
} from "./originalsBPaint.ts";

interface Point { x: number; y: number }
interface Size { w: number; h: number }
interface Ant extends Point { vx: number; vy: number; goal: number; life: number }
interface Sprout extends Point { vy: number; rise: boolean; life: number }
interface Spark extends Point { phase: number; life: number }
interface Dot extends Point { homeX: number; homeY: number; homeColor: string; vx: number; vy: number }
type Layer = (ctx: Paint, w: number, h: number) => void;

function orbit(ctx: Paint, x: number, y: number, rx: number, ry: number, angle: number, color: string, width = 1) {
  ctx.beginPath();
  ctx.ellipse(x, y, rx, ry, angle, 0, turn);
  ctx.strokeStyle = color;
  ctx.lineWidth = width;
  ctx.stroke();
}

export function cometField() {
  return backdrop(["#365151", "#192f3a", "#0c1d28"], 122, (ctx, w, h, rand) => {
    frameBorder(ctx, w, h, "#a7d3c332", 12);
    flecks(ctx, w, h, rand, "#aed8ba25", 360);
    for (let i = 0; i < 9; i++) {
      const x = w * (0.035 + rand() * 0.93);
      const y = (i % 2 ? 0.84 + rand() * 0.15 : rand() * 0.15) * h;
      const r = 22 + rand() * 36;
      oval(ctx, x, y, r * 1.5, r * 0.58, "#77b48a18", 0.22);
      for (let j = 0; j < 6; j++) {
        leaf(ctx, x, y, r * (0.27 + rand() * 0.5), r * 0.11, j - 0.7, j % 2 ? "#699f7f51" : "#618f8158", "#c2d79e5e");
      }
      diamond(ctx, x, y, 2.5, 3.5, "#a1d59d74");
    }
    for (let i = 0; i < 14; i++) {
      const y = rand() * h;
      curve(ctx, [0, y, w * 0.37, y - h * 0.23, w * 0.73, y + h * 0.21, w, y], "#99cbbb15");
    }
  });
}

function cometTrail(ctx: Paint, trail: readonly TrailPoint[], time: number) {
  const last: Record<"camera" | "pointer", Map<number, number>> = { pointer: new Map(), camera: new Map() };
  const batches: TrailPoint[][] = Array.from({ length: 20 }, () => []);
  for (let i = trail.length - 1; i >= 0; i--) {
    const point = trail[i];
    const age = time - point.t;
    if (age >= 3) break;
    const source = last[point.source ?? "pointer"];
    const interval = Math.floor(point.t * 24);
    if (source.get(point.id) === interval) continue;
    source.set(point.id, interval);
    batches[Math.min(19, Math.max(0, Math.floor(age / 3 * 20)))].push(point);
  }
  ctx.fillStyle = "#b8e5be";
  for (let i = 0; i < batches.length; i++) {
    if (!batches[i].length) continue;
    ctx.globalAlpha = (1 - (i + 0.5) / batches.length) * 0.5;
    ctx.beginPath();
    for (const point of batches[i]) {
      ctx.moveTo(point.x + 2, point.y);
      ctx.arc(point.x, point.y, 2, 0, turn);
    }
    ctx.fill();
  }
}

function ant(ctx: Paint, a: Ant, quiet: boolean) {
  const heading = Math.hypot(a.vx, a.vy) > 1 ? Math.atan2(a.vy, a.vx) : a.goal;
  const dx = Math.cos(heading);
  const dy = Math.sin(heading);
  ctx.globalAlpha = clamp(a.life / 2.5, 0, 1);
  disc(ctx, a.x, a.y, 3, palette.copper);
  ctx.save();
  ctx.translate(a.x, a.y);
  ctx.rotate(heading);
  oval(ctx, -1.5, 0, 7, 4, "#f0ac4c24");
  const step = quiet ? 0 : Math.cos(a.goal * 15) * 1.1;
  for (const sign of [-1, 1]) {
    curve(ctx, [-1.9, 0, -1.5, sign * 2.7, -2.3 + step, sign * 2.9, -3.9 + step, sign * 4.8], "#e1bf7dc4", 0.8);
    curve(ctx, [0.8, 0, 0.9, sign * 2.5, 1.2 - step, sign * 3.4, 2.4 - step, sign * 3.9], "#e1bf7dc4", 0.8);
  }
  oval(ctx, -0.8, -0.6, 2.9, 1.8, "#ffe4a0");
  oval(ctx, 3.3, 0, 2.2, 1.8, "#fff0d2");
  ctx.restore();
  oval(ctx, a.x + dx * 4.2 - dy * 0.51, a.y + dy * 4.2 + dx * 0.51, 0.62, 0.62, "#624744");
}

export function paintComet(ctx: Paint, size: Size, field: Layer, ants: readonly Ant[], trail: readonly TrailPoint[], time: number, contacts: readonly MotionBlob[]) {
  ctx.save();
  field(ctx, size.w, size.h);
  cometTrail(ctx, trail, time);
  const quiet = reducedMotion();
  for (const a of ants) ant(ctx, a, quiet);
  ctx.globalAlpha = 1;
  for (const b of contacts) {
    const speed = Math.hypot(b.vx, b.vy);
    if (speed > 5 && !quiet) {
      const length = Math.min(36, 7 + speed * 0.054);
      const dx = b.vx / speed * length;
      const dy = b.vy / speed * length;
      curve(ctx, [b.x - dx, b.y - dy, b.x - dx * 0.75, b.y - dy * 0.65, b.x - dx * 0.15, b.y - dy * 0.22, b.x, b.y], "#a6ead196", 3.3);
    }
    oval(ctx, b.x, b.y, 12, 12, radial(ctx, b.x, b.y, 12, ["#e6ffd477", "#84dfc54a", "#7ddac800"]));
    diamond(ctx, b.x, b.y, 6, 8, "#c6ffe2");
    diamond(ctx, b.x, b.y - 0.7, 2.1, 4, "#fff8d3");
  }
  ctx.restore();
}

export function sproutField() {
  return backdrop(["#304755", "#1c3044", "#101929"], 409, (ctx, w, h, rand) => {
    flecks(ctx, w, h, rand, "#c4e7b225", 280);
    frameBorder(ctx, w, h, "#94cbab3e", 13);
    for (const side of [-1, 1]) {
      const edge = side > 0 ? h : 0;
      const y = edge - side * h * 0.16;
      ctx.fillStyle = linear(ctx, 0, y, 0, edge, side > 0 ? ["#8eb99300", "#7abc8f21"] : ["#92c1ae00", "#8aceca25"]);
      ctx.fillRect(0, Math.min(edge, y), w, Math.abs(y - edge));
      for (let i = 0; i < 20; i++) {
        const x = w * i / 19 + (rand() - 0.5) * 31;
        const stem = 11 + rand() * Math.min(37, h * 0.08);
        const bend = (rand() - 0.5) * 21;
        const tip = edge - side * stem;
        curve(ctx, [x, edge, x, edge - side * stem * 0.42, x + bend, tip + side * 13, x + bend, tip], "#9bdc9755", 1.4);
        leaf(ctx, x + bend * 0.45, edge - side * stem * 0.55, 11, 4, side * -0.9, "#7cae8c67", "#c8ddab65");
        leaf(ctx, x + bend, tip, 13, 4.8, side * -1.2, "#8ec49868", "#c8ddab65");
      }
    }
    for (let i = 0; i < 8; i++) {
      const x = w * (i + 0.5) / 8;
      curve(ctx, [x, h, x + w * 0.044, h * 0.68, x - w * 0.055, h * 0.33, x, 0], "#b4efe01e");
    }
  });
}

const sproutColors = [
  { stem: "#a9d478", leaf: "#cadd86", pod: "#81c68b", tip: "#efffb9" },
  { stem: "#7ecfc1", leaf: "#8ce0d0", pod: "#619e9a", tip: "#e6ffd9" },
  { stem: "#edb889", leaf: "#f4bc9b", pod: "#d3828f", tip: "#ffe5b9" },
];

function sprout(ctx: Paint, s: Sprout, quiet: boolean) {
  const age = 3 - s.life;
  const grow = clamp(0.28 + age * 0.93, 0.28, 1);
  const length = 10 + grow * 8;
  const colors = sproutColors[s.rise ? Math.floor(Math.abs(s.x) / 13) % 2 : 2];
  ctx.globalAlpha = Math.min(1, s.life / 0.65);
  ctx.save();
  ctx.translate(s.x, s.y);
  ctx.rotate((s.vy >= 0 ? Math.PI : 0) + (quiet ? 0 : Math.sin(age * 3 + s.x * 0.07) * 0.2));
  curve(ctx, [0, 2, -3, -4, 3.6, -length * 0.57, 0, -length], colors.stem, 1.6);
  leaf(ctx, 0, -length * 0.48, 4 + grow * 9, 2 + grow * 2.6, -0.92, colors.leaf, colors.tip);
  leaf(ctx, 0, -length * 0.65, 5 + grow * 8, 2.2 + grow * 2.2, -2.27, colors.pod, colors.tip);
  oval(ctx, 0, 1.4, 4.5, 5.1, colors.pod, -0.25);
  oval(ctx, -1.3, -0.4, 1.5, 2.9, colors.tip, -0.42);
  ctx.restore();
}

export function paintSprouts(ctx: Paint, size: Size, field: Layer, sprouts: readonly Sprout[], contacts: readonly MotionBlob[]) {
  ctx.save();
  field(ctx, size.w, size.h);
  const quiet = reducedMotion();
  for (const s of sprouts) sprout(ctx, s, quiet);
  ctx.globalAlpha = 1;
  for (const b of contacts) {
    const r = Math.min(23, b.radius);
    ring(ctx, b.x, b.y, r, "#87cbab79", 1);
    leaf(ctx, b.x - 3, b.y + 4, 12, 4, -0.88, "#cdf0aa", "#fffad9");
  }
  ctx.restore();
}

export function sparkField() {
  return backdrop(["#3b354e", "#22283e", "#131b30"], 742, (ctx, w, h, rand) => {
    frameBorder(ctx, w, h, "#b7a5d136", 15);
    frameBorder(ctx, w, h, "#b7a5d11f", 23);
    flecks(ctx, w, h, rand, "#e4cef21b", 490);
    for (let i = 0; i < 13; i++) {
      const x = w * (0.07 + rand() * 0.86);
      const y = h * (0.1 + rand() * 0.8);
      const length = 30 + rand() * Math.min(w * 0.35, 180);
      curve(ctx, [x - length, y + 39, x - length * 0.25, y - 35, x + length * 0.79, y - 34, x + length, y], "#d8b2cf17");
      diamond(ctx, x, y - 22, 1.8, 2.8, "#eba9ce32");
    }
  });
}

const jewels = [
  { halo: "#fac97222", facet: "#ffd296", face: "#fff3c8" },
  { halo: "#ecaae82a", facet: "#edabea", face: "#ffe9fb" },
  { halo: "#a8dce82b", facet: "#b4e0f1", face: "#edffff" },
];

export function paintSparks(ctx: Paint, size: Size, field: Layer, sparks: readonly Spark[], contacts: readonly MotionBlob[]) {
  ctx.save();
  field(ctx, size.w, size.h);
  const quiet = reducedMotion();
  for (const s of sparks) {
    const twinkle = quiet ? 0.78 : 0.69 + Math.sin(s.phase) * 0.31;
    const variant = Math.floor(Math.abs(s.x + s.y * 1.6) * 0.29) % 3;
    const tone = jewels[variant];
    const r = 3.9 + twinkle * 4.2;
    ctx.globalAlpha = twinkle * clamp(s.life / 2, 0, 1);
    oval(ctx, s.x, s.y, r + 3, r + 3, tone.halo);
    diamond(ctx, s.x, s.y, r * (variant === 2 ? 0.74 : 0.47), r * (variant === 1 ? 0.7 : 1), tone.facet);
    diamond(ctx, s.x, s.y, r * (variant === 1 ? 1.25 : 0.77), r * 0.28, tone.face);
    if (variant === 2) oval(ctx, s.x - r * 0.43, s.y - r * 0.33, 1.35, 1.35, tone.face);
    oval(ctx, s.x, s.y, 1.15, 1.25, "#fffbed");
  }
  ctx.globalAlpha = 1;
  for (const b of contacts) {
    const r = Math.min(18, b.radius);
    ring(ctx, b.x, b.y, r, "#ead5f060", 1);
    diamond(ctx, b.x, b.y, 4.5, 6.6, "#ffedce");
  }
  ctx.restore();
}

function lid(ctx: Paint, x: number, y: number, r: number, color: string, width: number) {
  curve(ctx, [x - r * 2.2, y, x - r * 1.13, y - r * 1.41, x + r * 1.13, y - r * 1.41, x + r * 2.2, y], color, width);
  curve(ctx, [x - r * 2.2, y, x - r * 1.13, y + r * 1.41, x + r * 1.13, y + r * 1.41, x + r * 2.2, y], color, width);
}

export function sigilField() {
  return backdrop(["#34394e", "#20283c", "#111a2a"], 725, (ctx, w, h, rand) => {
    const r = Math.min(w, h) * 0.22;
    const x = w / 2;
    const y = h * 0.45;
    frameBorder(ctx, w, h, "#d7b69243", 14);
    frameBorder(ctx, w, h, "#cba09729", 23);
    flecks(ctx, w, h, rand, "#f4dbb422", 520);
    const aura = radial(ctx, x, y, r * 2.1, ["#8abac035", "#b8a4c218", "#c2bbce00"]);
    oval(ctx, x, y, r * 2.08, r * 2.08, aura);
    lid(ctx, x, y, r * 0.97, "#c8a7772c", 25);
    lid(ctx, x, y, r, "#cdb18a8f", 2.2);
    lid(ctx, x, y, r * 1.12, "#a28abb5e", 1.3);
    orbit(ctx, x, y, r * 1.25, r * 1.25, 0, "#e6bd8a65");
    orbit(ctx, x, y, r * 1.47, r * 1.47, 0, "#a98ac258");
    orbit(ctx, x, y, r * 1.65, r * 1.03, -0.48, "#8dc2d450");
    orbit(ctx, x, y, r * 1.65, r * 1.03, 0.48, "#8dc2d450");
    for (let i = 0; i < 36; i++) {
      const a = i * turn / 36;
      const dx = Math.cos(a);
      const dy = Math.sin(a);
      const start = r * (i % 3 === 0 ? 1.3 : 1.35);
      const end = r * 1.42;
      curve(ctx, [x + dx * start, y + dy * start, x + dx * start, y + dy * start, x + dx * end, y + dy * end, x + dx * end, y + dy * end], "#e9c48c63", 0.9);
      if (i % 3 === 0) diamond(ctx, x + dx * r * 1.56, y + dy * r * 1.56, 3.2, 5.8, "#d5b58a9d");
    }
    for (const side of [-1, 1]) {
      const wingX = x + side * r * 2.03;
      diamond(ctx, wingX, y, 6, 11, "#e9be8ec4");
      for (let i = 0; i < 4; i++) {
        const off = i * r * 0.13;
        curve(ctx, [wingX, y, wingX - side * r * 0.5, y + r * 0.48 + off, x + side * r * 0.63, y + r * 1.39 + off, x + side * r * 0.09, y + r * 1.53 + off], "#cd9da856");
        curve(ctx, [wingX, y, wingX - side * r * 0.5, y - r * 0.48 - off, x + side * r * 0.63, y - r * 1.39 - off, x + side * r * 0.09, y - r * 1.53 - off], "#cd9da856");
      }
    }
  });
}

export function paintSigil(ctx: Paint, { w, h }: Size, field: Layer, dots: readonly Dot[], contacts: readonly MotionBlob[]) {
  ctx.save();
  field(ctx, w, h);
  const quiet = reducedMotion();
  for (const d of dots) {
    const dist = Math.hypot(d.x - d.homeX, d.y - d.homeY);
    const color = dist > 12 ? palette.copper : d.homeColor;
    const speed = Math.hypot(d.vx, d.vy);
    if (!quiet && dist > 3 && speed > 0.25) {
      const stretch = Math.min(13, 3.3 + speed * 0.27);
      const x = d.x - d.vx / speed * stretch * 0.5;
      const y = d.y - d.vy / speed * stretch * 0.5;
      oval(ctx, x, y, stretch, 1.2, dist > 12 ? "#ffb96b55" : "#c8f9ec47", Math.atan2(d.vy, d.vx));
    }
    disc(ctx, d.x, d.y, 2.5, color);
    const shade = color === palette.pond ? "#7ed1cfb9" : color === palette.blood ? "#ffc6a2bd" : "#fff3c8c7";
    ctx.fillStyle = shade;
    ctx.fillRect(d.x - 1.25, d.y - 1.3, 1.6, 1.25);
  }
  for (const b of contacts) {
    ring(ctx, b.x, b.y, b.radius + 8, "#e0bfd569", 1);
    diamond(ctx, b.x, b.y, 3, 3, "#fff0c6");
  }
  ctx.restore();
}
