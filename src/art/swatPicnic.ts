import { disc, mulberry32, ring } from "../engine/draw.ts";
import { ellipse, grain, line, linear, motionPreference, polygon, radial, staticLayer, turn, type Paint } from "./floorCanvas.ts";

interface Bug { x: number; y: number; edge: number; speed: number }
const colors = [
  ["#fff0a3", "#eab156", "#a95d41"],
  ["#ffd3d0", "#df869e", "#a35073"],
  ["#e0f0b8", "#97c68a", "#44785c"],
  ["#e9ddff", "#a998df", "#66558a"],
] as const;

function grass(ctx: Paint, w: number, h: number, detail: boolean) {
  const cx = w * 0.5, cy = h * 0.5;
  const u = Math.min(w, h);
  ctx.fillStyle = radial(ctx, cx, cy, w * 0.63, [[0, "#81926c"], [0.25, "#5b8067"], [0.67, "#3d6357"], [1, "#293f47"]]);
  ctx.fillRect(0, 0, w, h);
  const rand = mulberry32(49);
  for (let i = 0; i < (detail ? 460 : 105); i++) {
    const x = rand() * w, y = rand() * h, l = u * (0.005 + rand() * 0.012);
    line(ctx, i % 3 ? "#c3cc8656" : "#28484689", 0.85, [[x - l * 0.71, y - l * 0.8], [x, y], [x + l * 0.4, y - l]]);
    if (i % 13 === 0 && Math.hypot((x - cx) / w, (y - cy) / h) > 0.21) {
      for (let a = 0; a < 5; a++) {
        const angle = a / 5 * turn;
        ellipse(ctx, x + Math.cos(angle) * 3, y + Math.sin(angle) * 3, 3.3, 2.1, "#ecc0a184", angle);
      }
      disc(ctx, x, y, 1.5, "#ffe0a2");
    }
  }
  if (detail) grain(ctx, w, h, 61, "#eddfaa35", "#121f3733", 3600);
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(-0.11);
  ctx.scale(u * 0.23, u * 0.23);
  ctx.fillStyle = "#222e4496";
  ctx.beginPath();
  ctx.roundRect(-0.96, -0.79, 2.09, 1.66, 0.1);
  ctx.fill();
  ctx.beginPath();
  ctx.roundRect(-1.06, -0.83, 2.12, 1.66, 0.08);
  ctx.fillStyle = linear(ctx, -0.8, -0.7, 0.8, 0.7, [[0, "#f2bdab"], [0.51, "#d88984"], [1, "#975c74"]]);
  ctx.fill();
  ctx.clip();
  for (let i = -9; i <= 9; i++) {
    ctx.fillStyle = "#922f5559";
    ctx.fillRect(i * 0.134, -0.83, 0.071, 1.66);
    ctx.fillRect(-1.06, i * 0.134, 2.12, 0.071);
    line(ctx, "#ffe4b64f", 0.008, [[i * 0.134 - 0.015, -0.83], [i * 0.134 - 0.015, 0.83]]);
  }
  ctx.beginPath();
  ctx.roundRect(-1.02, -0.79, 2.04, 1.58, 0.05);
  ctx.setLineDash([0.045, 0.025]);
  ctx.lineWidth = 0.016;
  ctx.strokeStyle = "#ffeab498";
  ctx.stroke();
  ctx.restore();
}

function dessert(ctx: Paint, cx: number, cy: number, r: number, lives: number) {
  ellipse(ctx, cx + 3, cy + r * 0.68, r * 0.97, r * 0.36, "#63374e90");
  ellipse(ctx, cx, cy, r, r, radial(ctx, cx - r * 0.39, cy - r * 0.31, r * 1.58, [[0, "#fff3c4"], [0.58, "#e0d7b7"], [1, "#8a8995"]]));
  ring(ctx, cx, cy, r, "#ffeed0", 1.5);
  ring(ctx, cx, cy, r * 0.85, "#b16d847c", 1.4);
  ctx.save();
  ctx.translate(cx, cy);
  ctx.scale(r, r);
  polygon(ctx, "#b3666b", [[-0.54, -0.19], [0.35, -0.6], [0.55, 0.18], [0.55, 0.53], [-0.54, 0.36]]);
  polygon(ctx, "#e8a379", [[-0.54, -0.19], [0.55, 0.18], [0.55, 0.48], [-0.54, 0.31]]);
  polygon(ctx, "#ffd292", [[-0.54, 0.0], [0.55, 0.34], [0.55, 0.4], [-0.54, 0.089]]);
  polygon(ctx, "#fff0c3", [[-0.55, -0.19], [0.38, -0.59], [0.55, 0.18]]);
  line(ctx, "#e28186", 0.046, [[-0.37, -0.2], [0.32, -0.46], [0.42, 0.015]]);
  ellipse(ctx, 0.19, -0.26, 0.15, 0.13, "#c95a74", -0.2);
  ellipse(ctx, 0.14, -0.31, 0.052, 0.03, "#ffbfac");
  line(ctx, "#6d6a48", 0.03, [[0.19, -0.36], [0.22, -0.44], [0.31, -0.45]]);
  for (let i = 0; i < 5; i++) {
    const x = (i - 2) * 0.4;
    ctx.beginPath();
    ctx.moveTo(x, 1.46);
    ctx.bezierCurveTo(x - 0.36, 1.18, x - 0.12, 1.02, x, 1.17);
    ctx.bezierCurveTo(x + 0.13, 1.02, x + 0.36, 1.18, x, 1.46);
    ctx.fillStyle = i < lives ? "#ffb3a8" : "#785668";
    ctx.fill();
    ctx.strokeStyle = "#713b54";
    ctx.lineWidth = 0.027;
    ctx.stroke();
  }
  ctx.restore();
}

function beetle(ctx: Paint, bug: Bug, cx: number, cy: number, gait: number) {
  const [highlight, enamel, shade] = colors[bug.edge];
  ellipse(ctx, bug.x + 1.5, bug.y + 4, 11, 8, "#1b3546a0");
  disc(ctx, bug.x, bug.y, 8, shade);
  ctx.save();
  ctx.translate(bug.x, bug.y);
  ctx.rotate(Math.atan2(cy - bug.y, cx - bug.x));
  for (let i = 0; i < 3; i++) for (const s of [-1, 1]) {
    const x = (i - 1) * 5.1;
    const step = Math.sin(gait + i * 1.17 + s) * 2.25;
    line(ctx, "#243742", 1.75, [[x, 0], [x + step, s * 8], [x + step + 2.2, s * 10.6]]);
  }
  ellipse(ctx, -2.5, 0, 8.6, 7.4, "#233849");
  ellipse(ctx, -2.7, 0, 7.7, 6.6, linear(ctx, -8, -7, 4, 7, [[0, highlight], [0.47, enamel], [1, shade]]));
  line(ctx, "#553b58", 0.85, [[-10, 0], [-7.6, 0.35], [2.8, 0]]);
  for (const y of [-3.4, 3.45]) {
    ellipse(ctx, -6.2, y, 1.9, 1.2, "#6e445b9b");
    ellipse(ctx, -2.5, y * 0.75, 1.4, 0.85, "#6e445b9b");
  }
  ellipse(ctx, 4.5, 0, 4.55, 5.15, "#3e465b");
  for (const s of [-1, 1]) {
    line(ctx, "#263945", 1.15, [[6, s * 2.25], [9, s * 5.1], [11.3, s * 5.15]]);
    ellipse(ctx, 6.2, s * 2.1, 2.1, 1.55, "#fff3bc");
    ellipse(ctx, 6.97, s * 2.04, 0.83, 0.73, "#202d43");
  }
  ctx.restore();
}

export function createPicnicArt() {
  let background = staticLayer(grass);
  const reduced = motionPreference();
  let bursts: { x: number; y: number; time: number; outcome: "hit" | "loss" }[] = [];

  function draw(ctx: Paint, w: number, h: number, bugs: readonly Bug[], lives: number, fail: number, time: number) {
    const cx = w / 2, cy = h / 2, r = Math.min(w, h) * 0.08;
    bursts = bursts.filter((b) => time >= b.time && time - b.time < 0.34);
    ctx.save();
    background(ctx, w, h);
    dessert(ctx, cx, cy, r, lives);
    for (const bug of bugs) beetle(ctx, bug, cx, cy, reduced() ? 0 : time * bug.speed * 0.24 + bug.edge);
    for (const burst of bursts) {
      const elapsed = (time - burst.time) / 0.34;
      ctx.globalAlpha = 1 - elapsed;
      const radius = reduced() ? 11 : 8 + elapsed * 18;
      const color = burst.outcome === "hit" ? "#fff2bc" : "#ff9bae";
      ring(ctx, burst.x, burst.y, radius, color, 1.7);
      for (let i = 0; i < 5; i++) {
        const a = i * turn / 5;
        line(ctx, color, 1.4, [[burst.x + Math.cos(a) * radius, burst.y + Math.sin(a) * radius], [burst.x + Math.cos(a) * (radius + 5), burst.y + Math.sin(a) * (radius + 5)]]);
      }
    }
    ctx.globalAlpha = 1;
    if (fail > 0) {
      ctx.fillStyle = "#261d3cbe";
      ctx.fillRect(0, 0, w, h);
      ctx.fillStyle = "#ffd5b0";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.font = "600 28px Georgia, serif";
      ctx.fillText("failure", cx, cy);
    }
    ctx.restore();
  }

  return {
    draw,
    recordRemoval({ x, y }: Bug, time: number, outcome: "hit" | "loss") {
      bursts.push({ x, y, time, outcome });
    },
    reset() {
      bursts = [];
      background = staticLayer(grass);
    },
  };
}