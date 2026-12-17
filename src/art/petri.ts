import { disc, mulberry32, ring } from "../engine/draw.ts";
import type { Frame } from "../games/types.ts";

const tau = Math.PI * 2;
const spring = "#dcfa98";
const coral = "#ffad91";
const goalDuration = 0.9;

type Point = { x: number; y: number };
type Side = "west" | "east";
type Goal = { side: Side; time: number };
type Sample = Point & { time: number };

interface PetriScene {
  w: number;
  h: number;
  puck: Point & { r: number };
  chip: Point & { r: number };
  puckMode: boolean;
  goalHalfHeight: number;
  frozen: boolean;
}

function linear(ctx: CanvasRenderingContext2D, from: Point, to: Point, colors: string[]) {
  const ramp = ctx.createLinearGradient(from.x, from.y, to.x, to.y);
  colors.forEach((color, i) => ramp?.addColorStop(i / (colors.length - 1), color));
  return ramp ?? colors[0];
}

function radial(ctx: CanvasRenderingContext2D, x: number, y: number, r: number, colors: string[]) {
  const ramp = ctx.createRadialGradient(x, y, 0, x, y, Math.max(1, r));
  colors.forEach((color, i) => ramp?.addColorStop(i / (colors.length - 1), color));
  return ramp ?? colors[0];
}

function ellipse(ctx: CanvasRenderingContext2D, x: number, y: number, rx: number, ry: number, start = 0, end = tau) {
  ctx.beginPath();
  ctx.ellipse(x, y, rx, ry, 0, start, end);
}

function stroke(ctx: CanvasRenderingContext2D, color: string | CanvasGradient, width = 1) {
  ctx.strokeStyle = color;
  ctx.lineWidth = width;
  ctx.stroke();
}

function path(ctx: CanvasRenderingContext2D, points: Point[]) {
  ctx.beginPath();
  ctx.moveTo(points[0].x, points[0].y);
  for (const { x, y } of points.slice(1)) ctx.lineTo(x, y);
}

function label(ctx: CanvasRenderingContext2D, text: string, x: number, y: number, size: number, color: string) {
  ctx.font = `600 ${size}px ui-monospace, Consolas, monospace`;
  ctx.fillStyle = color;
  ctx.fillText(text, x, y);
}

function paintMouth(ctx: CanvasRenderingContext2D, scene: PetriScene, side: Side) {
  const { w, h, goalHalfHeight: opening } = scene;
  const sign = side === "west" ? 1 : -1;
  const x = side === "west" ? w * 0.04 : w * 0.96;
  const y = h * 0.52;
  const color = side === "west" ? spring : coral;
  const width = Math.min(w * 0.033, 28);
  const back = x - sign * width;

  ctx.save();
  const floor = linear(ctx, { x: back, y }, { x: x + sign * width * 1.75, y },
    side === "west" ? ["#5a802b", "#2d553e", "#12383300"] : ["#8b473f", "#5c3f3c", "#12383300"]);
  ctx.fillStyle = floor;
  ctx.fillRect(Math.min(back, x + sign * width * 1.75), y - opening, width * 2.75, opening * 2);

  ctx.beginPath();
  for (let offset = -opening + 7; offset < opening; offset += 7) {
    ctx.moveTo(back, y + offset);
    ctx.lineTo(x + sign * width * 0.8, y + offset);
  }
  for (let i = 0; i <= 4; i++) {
    const gx = back + sign * i * width * 0.4;
    ctx.moveTo(gx, y - opening);
    ctx.lineTo(gx, y + opening);
  }
  stroke(ctx, side === "west" ? "#c5ff9650" : "#ffc1ac55");

  path(ctx, [{ x, y: y - opening }, { x: back, y: y - opening + 7 },
    { x: back, y: y + opening - 7 }, { x, y: y + opening }]);
  stroke(ctx, "#071413", 6);
  stroke(ctx, color, 2);
  path(ctx, [{ x, y: y - opening }, { x, y: y + opening }]);
  ctx.setLineDash([2, 3]);
  stroke(ctx, color);
  ctx.setLineDash([]);
  for (const py of [y - opening, y + opening]) {
    disc(ctx, x, py, 5.2, "#0a2425");
    disc(ctx, x, py, 3.1, color);
    disc(ctx, x - 0.5, py - 0.7, 1.1, "#f4ffde");
  }

  const ax = x + sign * Math.min(w * 0.062, 54);
  ctx.textAlign = sign > 0 ? "left" : "right";
  label(ctx, side === "west" ? "WEST" : "EAST", ax, y - 17, 10, color);
  for (let i = 0; i < 2; i++) {
    const tip = ax - sign * (i * 6);
    path(ctx, [{ x: tip + sign * 5, y: y - 4 }, { x: tip, y }, { x: tip + sign * 5, y: y + 4 }]);
    stroke(ctx, color, 1.5);
  }
  ctx.restore();
}

function paintCultures(ctx: CanvasRenderingContext2D, cx: number, cy: number, rx: number, ry: number) {
  const random = mulberry32(172091);
  const scale = Math.min(1, Math.min(rx, ry) / 185);
  const colonies = [
    { at: 0.65, bend: 0.37, tint: "#9be28d" },
    { at: 1.20, bend: 0.25, tint: "#35d3bd" },
    { at: 2.22, bend: 0.37, tint: "#57d5aa" },
    { at: 3.67, bend: 0.34, tint: "#8feaa2" },
    { at: 4.32, bend: 0.24, tint: "#56cfc5" },
    { at: 5.50, bend: 0.43, tint: "#91e1a0" },
  ];

  for (const { at, bend, tint } of colonies) {
    for (let i = 0; i < 27; i++) {
      const u = random();
      const angle = at + (u - 0.5) * bend * 2;
      const depth = 0.70 + 0.25 * Math.sqrt(random()) + 0.017 * Math.sin(u * 35);
      const x = cx + Math.cos(angle) * rx * depth;
      const y = cy + Math.sin(angle) * ry * depth;
      const size = (2 + Math.pow(random(), 2) * 10) * scale;
      const aura = radial(ctx, x, y, size * 2.9, [tint + "33", tint + "00"]);
      ellipse(ctx, x, y, size * 2.9, size * 2.9);
      ctx.fillStyle = aura;
      ctx.fill();
      ctx.beginPath();
      ctx.ellipse(x, y, size * 0.86, size * 0.48, angle + Math.PI / 2, 0, tau);
      ctx.fillStyle = tint + "1e";
      ctx.fill();
      stroke(ctx, tint + "4d", 0.7);
      disc(ctx, x - size * 0.17, y + size * 0.06, Math.max(0.5, size * 0.15), tint + "88");
    }
  }
}

function paintField(ctx: CanvasRenderingContext2D, scene: PetriScene) {
  const { w, h, goalHalfHeight } = scene;
  const cx = w * 0.5;
  const cy = h * 0.52;
  const rx = w * 0.46;
  const ry = h * 0.38;
  const gloss = Math.max(2, Math.min(w, h) * 0.016);
  ctx.save();
  ctx.fillStyle = radial(ctx, cx, cy, Math.max(w * 0.59, h * 0.65), ["#15332f", "#081d21", "#040d14"]);
  ctx.fillRect(0, 0, w, h);

  ctx.fillStyle = "#030b13";
  ellipse(ctx, cx, cy + gloss * 1.45, rx + gloss * 1.45, ry + gloss * 1.25);
  ctx.fill();

  const rim = linear(ctx, { x: cx - rx * 0.6, y: cy - ry }, { x: cx + rx * 0.38, y: cy + ry },
    ["#7aa79b", "#315e61", "#122c3a", "#407b74", "#193842"]);
  ellipse(ctx, cx, cy, rx + gloss * 0.95, ry + gloss * 0.95);
  ctx.fillStyle = rim;
  ctx.fill();
  stroke(ctx, "#9dddd074");
  ellipse(ctx, cx, cy, rx + gloss * 0.57, ry + gloss * 0.57);
  stroke(ctx, "#071b24", gloss * 0.54);
  ellipse(ctx, cx, cy, rx + gloss * 0.2, ry + gloss * 0.2);
  stroke(ctx, "#a8eee071", 1);

  ellipse(ctx, cx, cy, rx, ry);
  ctx.save();
  ctx.clip();
  ctx.fillStyle = linear(ctx, { x: cx, y: cy - ry }, { x: cx, y: cy + ry },
    ["#092d37", "#144248", "#123938", "#09272f"]);
  ctx.fillRect(0, 0, w, h);
  ctx.fillStyle = radial(ctx, cx * 0.8, cy - ry * 0.48, Math.max(rx, ry) * 0.96,
    ["#57bd9b36", "#37a6880f", "#37a68800"]);
  ctx.fillRect(0, 0, w, h);

  const random = mulberry32(753611);
  for (let i = 0; i < 560; i++) {
    const x = cx + (random() * 2 - 1) * rx;
    const y = cy + (random() * 2 - 1) * ry;
    const radius = 0.4 + random() * 0.85;
    disc(ctx, x, y, radius, random() > 0.7 ? "#cfedbd39" : "#9bdfd21b");
  }

  for (let i = 0; i < 17; i++) {
    const slice = i / 17;
    const y = cy - ry + (i + 1) * (2 * ry / 18);
    ellipse(ctx, cx - Math.sin(slice * 14) * rx * 0.25, y, rx * 1.08,
      ry * (0.058 + slice * 0.08), 0.2, Math.PI - 0.2);
    stroke(ctx, i % 4 === 0 ? "#9adecb1b" : "#6dcbbb10", i % 4 === 0 ? 1.2 : 0.8);
  }
  paintCultures(ctx, cx, cy, rx, ry);
  ctx.restore();

  const gap = Math.asin(Math.min(1, goalHalfHeight / ry));
  for (const half of [0, Math.PI]) {
    ellipse(ctx, cx, cy, rx, ry, half + gap, half + Math.PI - gap);
    stroke(ctx, "#071c24", 6);
    stroke(ctx, "#91e1bd8c", 2);
    ellipse(ctx, cx, cy, rx + gloss * 0.76, ry + gloss * 0.76, half + 0.28, half + 2.14);
    stroke(ctx, rim, 2.1);
  }
  for (let i = 0; i < 76; i++) {
    const angle = i * tau / 76;
    const sin = Math.sin(angle);
    if (Math.abs(sin * ry) <= goalHalfHeight + 2) continue;
    const cos = Math.cos(angle);
    const len = i % 5 === 0 ? 7 : 3;
    path(ctx, [{ x: cx + cos * (rx - 8), y: cy + sin * (ry - 8) },
      { x: cx + cos * (rx - 8 - len), y: cy + sin * (ry - 8 - len) }]);
    stroke(ctx, i % 5 === 0 ? "#d7ffd49a" : "#b4ecc04c");
  }

  const centerRadius = Math.max(8, Math.min(rx, ry) * 0.26);
  path(ctx, [{ x: cx, y: cy - ry + gloss * 1.3 }, { x: cx, y: cy + ry - gloss * 1.3 }]);
  ctx.setLineDash([3, 6]);
  stroke(ctx, "#b1e9d266");
  ctx.setLineDash([]);
  ring(ctx, cx, cy, centerRadius, "#a3e3c383", 1);
  ring(ctx, cx, cy, centerRadius - 4, "#a3e3c333", 1);
  ring(ctx, cx, cy, 4, "#b1e9d2aa", 1);
  for (const side of [-1, 1]) {
    const lineX = cx + side * rx * 0.70;
    ellipse(ctx, lineX, cy, Math.max(6, rx * 0.13), Math.min(62, ry * 0.65),
      side < 0 ? -Math.PI / 2 : Math.PI / 2, side < 0 ? Math.PI / 2 : 3 * Math.PI / 2);
    stroke(ctx, "#a3e3c352");
    ring(ctx, lineX, cy, 2.5, "#b1e9d280", 1);
  }
  paintMouth(ctx, scene, "west");
  paintMouth(ctx, scene, "east");
  ctx.restore();
}

function paintFieldFallback(ctx: CanvasRenderingContext2D, scene: PetriScene) {
  const { w, h, goalHalfHeight } = scene;
  const cx = w * 0.5;
  const cy = h * 0.52;
  const rx = w * 0.46;
  const ry = h * 0.38;
  ctx.save();
  ctx.fillStyle = "#081d21";
  ctx.fillRect(0, 0, w, h);
  ellipse(ctx, cx, cy, rx, ry);
  ctx.fillStyle = "#144248";
  ctx.fill();

  const gap = Math.asin(Math.min(1, goalHalfHeight / ry));
  for (const half of [0, Math.PI]) {
    ellipse(ctx, cx, cy, rx, ry, half + gap, half + Math.PI - gap);
    stroke(ctx, "#91e1bd8c", 2);
  }
  path(ctx, [{ x: cx, y: cy - ry }, { x: cx, y: cy + ry }]);
  ctx.setLineDash([3, 6]);
  stroke(ctx, "#b1e9d266");
  ctx.setLineDash([]);
  ring(ctx, cx, cy, Math.max(8, Math.min(rx, ry) * 0.26), "#a3e3c383", 1);
  paintMouth(ctx, scene, "west");
  paintMouth(ctx, scene, "east");
  ctx.restore();
}

function paintPiece(ctx: CanvasRenderingContext2D, { x, y, r }: PetriScene["puck"], puckMode: boolean) {
  ctx.save();
  ellipse(ctx, x + 1, y + 4, r * 1.16, r);
  ctx.fillStyle = radial(ctx, x + 1, y + 4, r * 1.18, ["#02090a", "#02090a86", "#02090a00"]);
  ctx.fill();
  ctx.beginPath();
  ctx.arc(x, y, r, 0, tau);
  ctx.fillStyle = linear(ctx, { x: x - r * 0.7, y: y - r }, { x: x + r * 0.52, y: y + r },
    puckMode ? ["#fff0c7", "#f2b38a", "#bb613b", "#5e2f33"] : ["#f1ffba", "#cce989", "#629239", "#244d30"]);
  ctx.fill();
  stroke(ctx, puckMode ? "#ffbd8c" : "#dafa93");
  if (puckMode) {
    ring(ctx, x, y, r * 0.72, "#842d305e", 1);
    ring(ctx, x, y, r * 0.58, "#ffe1baba", 1);
    disc(ctx, x, y, r * 0.18, "#793732");
    ctx.beginPath();
    ctx.arc(x, y, r * 0.9, 3.68, 5.05);
    stroke(ctx, "#fff2cf", Math.max(1, r * 0.1));
  } else {
    ellipse(ctx, x + r * 0.12, y + r * 0.11, r * 0.51, r * 0.41);
    ctx.fillStyle = radial(ctx, x + r * 0.05, y + r * 0.06, r * 0.58, ["#7bad46", "#3f6d36", "#34502b"]);
    ctx.fill();
    stroke(ctx, "#e8ffa77c");
    disc(ctx, x - r * 0.32, y - r * 0.34, Math.max(1, r * 0.17), "#f3ffc6");
    disc(ctx, x + r * 0.2, y + r * 0.06, Math.max(1, r * 0.12), "#d1e78d");
    disc(ctx, x + r * 0.48, y - r * 0.31, Math.max(0.6, r * 0.07), "#e5ffb6");
  }
  ctx.restore();
}

function paintChip(ctx: CanvasRenderingContext2D, scene: PetriScene) {
  const { x, y, r } = scene.chip;
  const color = scene.puckMode ? "#ffd6ab" : spring;
  ctx.save();
  disc(ctx, x, y, r, "#081a21");
  ring(ctx, x, y, r - 0.5, "#8dcbbf65", 1);
  ring(ctx, x, y, r - 3, color + "89", 1);
  paintPiece(ctx, { x, y, r: 10 }, scene.puckMode);
  label(ctx, "MODE", x + 25, y - 3, 8, "#abd6cd");
  label(ctx, scene.puckMode ? "puck" : "cell", x + 25, y + 11, 13, color);
  ctx.restore();
}

function paintContacts(ctx: CanvasRenderingContext2D, frame: Frame, reduced: boolean) {
  ctx.save();
  for (const blob of frame.motion.blobs) {
    const { id, x, y } = blob;
    const r = blob.radius * 0.85;
    const pressed = frame.motion.pressedIds?.has(id);
    const speed = Math.min(1, Math.hypot(blob.vx, blob.vy) / 400);
    const color = pressed ? "#ebffd2" : "#c1f2de";
    ctx.globalAlpha = pressed ? 0.86 : 0.53 + speed * 0.2;
    ring(ctx, x, y, r, color, pressed ? 2 : 1.35);
    if (!reduced) {
      const turn = frame.time * 1.8 + id;
      ctx.beginPath();
      ctx.arc(x, y, r + 4, turn, turn + 0.72);
      stroke(ctx, color);
      ctx.beginPath();
      ctx.arc(x, y, r + 4, turn + Math.PI, turn + Math.PI + 0.72);
      stroke(ctx, color);
    }
    ctx.globalAlpha = 0.7;
    ring(ctx, x, y, 2.8, color, 1);
  }
  ctx.restore();
}

function paintGoal(ctx: CanvasRenderingContext2D, scene: PetriScene, goal: Goal, age: number, reduced: boolean) {
  const { w, h, frozen } = scene;
  const x = goal.side === "west" ? w * 0.04 : w * 0.96;
  const y = h * 0.52;
  const color = goal.side === "west" ? spring : coral;
  const progress = Math.min(1, age / goalDuration);
  const opacity = 1 - progress;
  ctx.save();
  if (!reduced && opacity > 0) {
    const radius = Math.min(w * 0.42, Math.max(55, h * 0.17)) * (0.35 + progress * 0.65);
    ctx.globalAlpha = opacity;
    ctx.fillStyle = radial(ctx, x, y, radius, [color + "96", color + "30", color + "00"]);
    ctx.fillRect(x - radius, y - radius, radius * 2, radius * 2);
    ring(ctx, x, y, radius * 0.72, color + "71", 1.7);
    ring(ctx, x, y, radius * 0.95, color + "32", 1.2);
  }
  const badgeWidth = Math.min(w, frozen ? 190 : 135);
  const badgeY = h * 0.28;
  ctx.globalAlpha = frozen || reduced ? 1 : Math.min(1, opacity * 2.5);
  ctx.beginPath();
  ctx.roundRect((w - badgeWidth) * 0.5, badgeY - 16, badgeWidth, 31, 15);
  ctx.fillStyle = "#092228ed";
  ctx.fill();
  stroke(ctx, color);
  ctx.textAlign = "center";
  label(ctx, frozen ? `${goal.side.toUpperCase()} WINS` : `${goal.side.toUpperCase()} GOAL`, w * 0.5, badgeY + 4, 12, color);
  ctx.restore();
}

export function createPetriArt() {
  let backdrop: { w: number; h: number; goalHalfHeight: number; canvas: HTMLCanvasElement | null } | undefined;
  let trail: Sample[] = [];
  let goal: Goal | undefined;
  const motionPreference = globalThis.matchMedia?.("(prefers-reduced-motion: reduce)");

  return {
    reset() {
      backdrop = undefined;
      goal = undefined;
      trail = [];
    },
    sample(x: number, y: number, time: number) {
      if (motionPreference?.matches) return;
      const last = trail.at(-1);
      if (!last || (time - last.time >= 0.026 && Math.hypot(x - last.x, y - last.y) >= 3)) {
        trail.push({ x, y, time });
        if (trail.length > 7) trail.shift();
      }
    },
    score(side: Side, time: number) {
      goal = { side, time };
      trail = [];
    },
    draw(ctx: CanvasRenderingContext2D, frame: Frame, scene: PetriScene) {
      const { w, h, puck, puckMode, frozen, goalHalfHeight } = scene;
      if (w <= 0 || h <= 0) return;
      if (typeof document !== "undefined" && (
        backdrop?.w !== w || backdrop.h !== h || backdrop.goalHalfHeight !== goalHalfHeight
      )) {
        const dpr = globalThis.devicePixelRatio || 1;
        const scale = Math.min(dpr, 1.5, Math.sqrt(2_000_000 / (w * h)), 2048 / Math.max(w, h));
        const canvas = document.createElement("canvas");
        canvas.width = Math.max(1, Math.round(w * scale));
        canvas.height = Math.max(1, Math.round(h * scale));
        const layer = canvas.getContext("2d");
        if (layer) {
          layer.scale(canvas.width / w, canvas.height / h);
          paintField(layer, scene);
        }
        backdrop = { w, h, goalHalfHeight, canvas: layer ? canvas : null };
      }
      if (backdrop?.canvas) ctx.drawImage(backdrop.canvas, 0, 0, w, h);
      else if (backdrop) paintFieldFallback(ctx, scene);
      else paintField(ctx, scene);

      const reduced = motionPreference?.matches === true;
      const goalAge = goal ? Math.max(0, frame.time - goal.time) : Infinity;
      if (!reduced && !frozen) {
        ctx.save();
        for (const mark of trail) {
          const age = frame.time - mark.time;
          if (age < 0 || age >= 0.22) continue;
          const strength = 1 - age / 0.22;
          ctx.globalAlpha = strength * 0.37;
          disc(ctx, mark.x, mark.y, puck.r * (0.17 + strength * 0.49), puckMode ? "#f7ba8c" : "#daff96");
        }
        ctx.restore();
      }
      paintContacts(ctx, frame, reduced);
      if (goal && (frozen || goalAge < goalDuration)) paintGoal(ctx, scene, goal, goalAge, reduced);
      paintPiece(ctx, puck, puckMode);
      paintChip(ctx, scene);
    },
  };
}
