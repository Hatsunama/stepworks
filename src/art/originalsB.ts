import { disc, palette, ring } from "../engine/draw.ts";
import type { Pt } from "../engine/letters.ts";
import {
  backdrop, curve, diamond, flecks, frameBorder, leaf, linear, oval, radial, reducedMotion, turn, type Paint,
} from "./originalsBPaint.ts";

interface Playfield { w: number; h: number }
interface Marker extends Pt { radius: number }
interface Timed extends Pt { life: number }
interface Velocity extends Pt { vx: number; vy: number }
export interface ArtBurst extends Pt { t: number }
export type FieldPainter = (ctx: Paint, w: number, h: number) => void;

function arc(ctx: Paint, x: number, y: number, r: number, a: number, end: number, color: string | CanvasGradient, width: number) {
  ctx.beginPath();
  ctx.arc(x, y, r, a, end);
  ctx.strokeStyle = color;
  ctx.lineWidth = width;
  ctx.stroke();
}

function tileField(ctx: Paint, w: number, h: number, spacing: number, color: string) {
  spacing = Math.max(spacing, Math.max(w, h) / 54);
  for (let y = spacing / 2; y < h; y += spacing) {
    for (let x = spacing / 2; x < w; x += spacing) diamond(ctx, x, y, 1.8, 1.8, color);
  }
}

function ripple(ctx: Paint, burst: ArtBurst | null, time: number, radius: number, color: string, duration = 0.52) {
  if (!burst) return;
  const f = (time - burst.t) / duration;
  if (f < 0 || f >= 1) return;
  const quiet = reducedMotion();
  ctx.save();
  ctx.globalAlpha = (1 - f) * 0.8;
  ring(ctx, burst.x, burst.y, radius * (quiet ? 1.15 : 1 + f * 1.3), color, 2);
  if (!quiet) {
    for (let i = 0; i < 8; i++) {
      const a = i * turn / 8;
      const r = radius * (0.9 + 1.6 * f);
      diamond(ctx, burst.x + Math.cos(a) * r, burst.y + Math.sin(a) * r, 2, 4, color);
    }
  }
  ctx.restore();
}

export function safeField() {
  return backdrop(["#365045", "#162e2c", "#08161d"], 841, (ctx, w, h, rand) => {
    const x = w / 2;
    const y = h / 2;
    const r = Math.min(w, h);
    frameBorder(ctx, w, h, "#b3d59231", 20);
    frameBorder(ctx, w, h, "#7aa99825", 31);
    const hues = ["#26483a", "#233f36", "#233935"];
    for (let i = 0; i < 3; i++) {
      oval(ctx, x, y, w * (0.52 - i * 0.085), r * (0.43 - i * 0.065), hues[i]);
    }
    for (let i = 0; i < 7; i++) {
      ctx.beginPath();
      ctx.ellipse(x, y, w * (0.13 + i * 0.055), r * (0.12 + i * 0.048), 0, 0, turn);
      ctx.strokeStyle = i % 2 ? "#e7e9af13" : "#b5d4ae29";
      ctx.stroke();
    }
    flecks(ctx, w, h, rand, "#d6eea61c");
    for (let i = 0; i < 22; i++) {
      const angle = i * turn / 22;
      const px = x + Math.cos(angle) * w * 0.445;
      const py = y + Math.sin(angle) * h * 0.42;
      leaf(ctx, px, py, 10 + rand() * 23, 5, angle + 1.15, "#6a92715b", "#aed18f47");
    }
  });
}

export function paintSafe(
  ctx: Paint, size: Playfield, ground: FieldPainter, rings: readonly (Timed & { r: number })[],
  chaser: Pt, target: Pt | null, markers: readonly Marker[], collected: ArtBurst | null,
  tagged: ArtBurst | null, time: number,
) {
  ctx.save();
  ground(ctx, size.w, size.h);
  const quiet = reducedMotion();
  for (const { x, y, r, life } of rings) {
    const q = Math.max(0, life / 4);
    oval(ctx, x, y, r * 1.32, r * 1.32, radial(ctx, x, y, r * 1.32, ["#f6eea546", "#e8e59125", "#afee9200"]));
    ring(ctx, x, y, r + 3, "#282a1a", 7);
    const enamel = linear(ctx, x, y - r, x + r * 0.45, y + r, ["#fffed7", "#dce973", "#8a9737", "#d5dc67"]);
    ctx.beginPath();
    ctx.arc(x, y, r, 0, turn);
    ctx.strokeStyle = enamel;
    ctx.lineWidth = 4.7;
    ctx.stroke();
    arc(ctx, x, y, r - 7, -Math.PI / 2, -Math.PI / 2 + q * turn, "#edff9dcf", 1.4);
    const angle = -0.7 + (quiet ? 0 : time * 0.72);
    for (let i = 0; i < 4; i++) {
      const a = angle + i * turn / 4;
      diamond(ctx, x + Math.cos(a) * r, y + Math.sin(a) * r, 3, 4, "#fffbd1");
    }
  }
  for (const b of markers) {
    ring(ctx, b.x, b.y, b.radius, "#a8e9c187", 1.5);
    diamond(ctx, b.x, b.y, 5, 5, "#d2f5c6");
  }
  const { x, y } = chaser;
  const heading = target ? Math.atan2(target.y - y, target.x - x) : 0;
  oval(ctx, x, y + 7, 22, 15, "#100e18b5");
  oval(ctx, x, y, 22, 22, radial(ctx, x, y, 22, ["#ffbe944b", "#ff946427", "#e85c3a00"]));
  oval(ctx, x, y, 15, 15, radial(ctx, x, y, 15, ["#ffd298", "#e46649", "#702d3f"], 0.28));
  for (const step of [-1, 1]) {
    const a = heading + step * 0.57;
    const px = x + Math.cos(a) * 7;
    const py = y + Math.sin(a) * 7;
    oval(ctx, px, py, 3.9, 3.2, "#ffe3bd", a);
    oval(ctx, px + Math.cos(heading), py + Math.sin(heading), 1.8, 2.3, "#331626", a);
  }
  arc(ctx, x, y, 13, 3.7, 5.08, "#ffedb5be", 1.5);
  ripple(ctx, collected, time, 22, "#fcf397");
  ripple(ctx, tagged, time, 16, "#ff9875");
  ctx.restore();
}

export function echoField() {
  return backdrop(["#373b56", "#171d37", "#0c111f"], 383, (ctx, w, h, rand) => {
    tileField(ctx, w, h, 39, "#a49dc430");
    flecks(ctx, w, h, rand, "#c7c9f015", 190);
    for (let i = 0; i < 8; i++) {
      const y = h * (0.13 + i * 0.105);
      curve(ctx, [0, y, w * 0.35, h * 0.47, w * 0.65, h * 0.47, w, y], "#c0b6f41c");
    }
  });
}

function goal(ctx: Paint, x: number, y: number, face: number, color: string, active: boolean, points: number) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(face, 1);
  ctx.fillStyle = linear(ctx, -18, 0, 28, 0, ["#10142b", color + "75", color + "00"]);
  ctx.fillRect(-18, -50, 46, 100);
  ctx.strokeStyle = active ? "#fff5c6" : color;
  ctx.lineWidth = active ? 4 : 2.2;
  ctx.strokeRect(-17, -50, 17, 100);
  for (let i = -4; i <= 4; i++) {
    const py = i * 11;
    curve(ctx, [-17, py, -13, py - 3, -7, py + 2, 0, py], color + "6b");
  }
  for (let i = 0; i < 3; i++) diamond(ctx, 15, (i - 1) * 10, 3, 4, i < points ? "#fff3ae" : color + "66");
  ctx.restore();
}

function echoRole(ctx: Paint, p: Pt, radius: number, delayed: boolean) {
  const color = delayed ? "#9fe9ea" : "#dbbaef";
  if (delayed) {
    disc(ctx, p.x, p.y, 16, palette.pond);
    ctx.setLineDash([6, 4]);
    ring(ctx, p.x, p.y, radius, color, 2.25);
    ctx.setLineDash([]);
    ring(ctx, p.x, p.y, radius * 0.63, "#c6fbff7a", 1);
  } else {
    oval(ctx, p.x, p.y, radius, radius, "#b29aea24");
    ring(ctx, p.x, p.y, radius, "#dbbaefe2", 2);
  }
  diamond(ctx, p.x, p.y, 5, 6, color);
}

export function paintEcho(
  ctx: Paint, { w, h }: Playfield, ground: FieldPainter, ball: Velocity, ghost: Pt | null,
  ghostPath: readonly Pt[], markers: readonly Marker[], goals: readonly [number, number],
  score: ArtBurst | null, touch: ArtBurst | null, time: number,
) {
  ctx.save();
  ground(ctx, w, h);
  const edgeX = Math.min(20, w / 2);
  const edgeY = Math.min(16, h / 2);
  ctx.strokeStyle = "#a4a0d88c";
  ctx.lineWidth = 2;
  ctx.strokeRect(edgeX, edgeY, w - 2 * edgeX, h - 2 * edgeY);
  const radius = Math.min(w, h) * 0.17;
  ring(ctx, w / 2, h / 2, radius, "#afabdb49", 1);
  ctx.setLineDash([2, 8]);
  ring(ctx, w / 2, h / 2, radius * 0.86, "#d5a2de9b", 2.8);
  ctx.setLineDash([]);
  curve(ctx, [w / 2, edgeY, w / 2, h * 0.34, w / 2, h * 0.67, w / 2, h - edgeY], "#afabdb50");
  const goalActive = score !== null && time - score.t < 0.5;
  goal(ctx, edgeX, h * 0.5, 1, "#b4ffd6", goalActive && score.x <= edgeX, goals[0]);
  goal(ctx, w - edgeX, h * 0.5, -1, "#ffc9ad", goalActive && score.x >= w - edgeX, goals[1]);
  if (ghost) {
    if (!reducedMotion()) {
      for (let i = 0; i < ghostPath.length; i++) {
        const p = ghostPath[i];
        oval(ctx, p.x, p.y, 2.8 + i * 0.47, 2.8 + i * 0.47, "#9de9df" + (16 + i * 5).toString(16));
      }
    }
    echoRole(ctx, ghost, 16, true);
  }
  for (const b of markers) echoRole(ctx, b, b.radius, false);
  const { x, y, vx, vy } = ball;
  const speed = Math.hypot(vx, vy);
  if (speed > 30 && !reducedMotion()) {
    const tail = Math.min(43, speed * 0.07);
    oval(ctx, x - vx / speed * tail * 0.45, y - vy / speed * tail * 0.45, tail, 5, "#ffae6450", Math.atan2(vy, vx));
  }
  disc(ctx, x, y, 11, palette.copper);
  oval(ctx, x, y - 1.5, 9.5, 8.8, radial(ctx, x, y, 10, ["#fff5bc", "#f4b269", "#865037"], 0.28));
  arc(ctx, x, y - 1, 7, 3.5, 5.08, "#fff7cf", 1.2);
  ripple(ctx, touch, time, 18, "#b9ffed", 0.3);
  ripple(ctx, score, time, 19, "#ffefaa");
  ctx.restore();
}

export function letterField() {
  return backdrop(["#423154", "#231a3d", "#141326"], 987, (ctx, w, h, rand) => {
    frameBorder(ctx, w, h, "#d8b3a439", 13);
    frameBorder(ctx, w, h, "#c4a0d528", 21);
    for (const side of [1, -1]) {
      ctx.save();
      ctx.translate(side > 0 ? 0 : w, 0);
      ctx.scale(side, 1);
      for (let i = 0; i < 4; i++) {
        const y = h * (0.3 + i * 0.17);
        curve(ctx, [17, y, w * 0.14, y - 42, -w * 0.032, y + 74, w * 0.14, y + 67], "#c992c04d");
        leaf(ctx, w * 0.057 + 12, y + 33, 19, 6, -0.5, "#86638b61", "#dfb5c893");
        leaf(ctx, w * 0.057 + 12, y + 48, 19, 6, 2.58, "#8a659970", "#dfb5c860");
      }
      ctx.restore();
    }
    flecks(ctx, w, h, rand, "#edd3ed1b", 385);
  });
}

export function paintLetters(
  ctx: Paint, { w, h }: Playfield, ground: FieldPainter, stroke: readonly Pt[],
  word: string, count: number, wrong: string, recognized: ArtBurst | null, time: number,
) {
  ctx.save();
  ground(ctx, w, h);
  if (stroke.length) {
    const first = stroke[0];
    const last = stroke[stroke.length - 1];
    ctx.lineCap = "round";
    ctx.lineJoin = "round";
    if (stroke.length > 1) {
      ctx.beginPath();
      ctx.moveTo(first.x, first.y);
      for (let i = 1; i < stroke.length; i++) ctx.lineTo(stroke[i].x, stroke[i].y);
      for (const [width, color] of [[21, "#e886c42b"], [10, "#d473bcce"], [4, "#ffe2a6"], [1.15, "#fff4dc"]] as const) {
        ctx.lineWidth = width;
        ctx.strokeStyle = color;
        ctx.stroke();
      }
    }
    diamond(ctx, first.x, first.y, 5, 5, "#dab0ee");
    diamond(ctx, last.x, last.y, 6, 7, "#fff2c8");
  }
  const slot = Math.min(62, w / 7, h / 6);
  const gap = slot * 0.18;
  const span = (slot + gap) * word.length - gap;
  const y = Math.max(42, h * 0.09);
  const since = recognized ? time - recognized.t : Infinity;
  const accepted = Math.max(0, 1 - since / 0.43);
  const settle = reducedMotion() ? 0 : accepted ** 2;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.font = `600 ${slot * 0.67}px Georgia, serif`;
  for (let i = 0; i < word.length; i++) {
    const x = (w - span) / 2 + i * (slot + gap);
    const current = i === count;
    const complete = i < count;
    const flashing = accepted > 0 && (i === count - 1 || count === 0);
    ctx.fillStyle = flashing ? "#8a5678" : complete ? "#704b70" : "#281b3acc";
    ctx.fillRect(x, y, slot, slot);
    ctx.strokeStyle = flashing ? "#fff3b5" : current ? (wrong ? "#ffb5a8" : "#f5d696") : "#b68cb275";
    ctx.lineWidth = current ? 2.2 : 1;
    ctx.strokeRect(x + 1, y + 1, slot - 2, slot - 2);
    if (complete) {
      ctx.fillStyle = "#fff2cc";
      ctx.fillText(word[i], x + slot / 2, y + slot * (0.52 - (flashing ? settle * 0.22 : 0)));
    } else {
      diamond(ctx, x + slot / 2, y + slot / 2, current ? 4 : 2, current ? 5 : 2, current ? "#fbe3a9" : "#ad89b69c");
    }
  }
  if (wrong) {
    ctx.font = `500 ${Math.max(13, slot * 0.28)}px sans-serif`;
    ctx.fillStyle = "#ffd5b7";
    ctx.fillText(wrong, w / 2, y + slot * 1.3);
  }
  ripple(ctx, recognized, time, 14, "#ffefae");
  ctx.restore();
}
