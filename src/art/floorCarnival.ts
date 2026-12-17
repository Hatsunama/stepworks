import { disc, mulberry32 } from "../engine/draw.ts";
import { ellipse, grain, line, linear, motionPreference, polygon, radial, staticLayer, turn, type Paint } from "./floorCanvas.ts";

interface BalloonPose { x: number; y: number; vx: number; vy: number; r: number; hue: number }
interface Confetto { x: number; y: number; vx: number; vy: number; life: number; c: string }
const latex = [
  ["#fff7c0", "#ffc65e", "#ee7659", "#a83d56"],
  ["#ffdfed", "#f581ad", "#d63c84", "#69266c"],
  ["#d3fff1", "#76e3cb", "#2ea8ba", "#216080"],
  ["#eadcff", "#a987f3", "#745ed0", "#3e387e"],
  ["#fff3b5", "#e6e975", "#91b84b", "#4f7c56"],
] as const;

function carnival(ctx: Paint, w: number, h: number, detail: boolean) {
  ctx.fillStyle = linear(ctx, 0, 0, 0, h, [[0, "#2d244f"], [0.38, "#312d58"], [0.68, "#42305e"], [1, "#72365e"]]);
  ctx.fillRect(0, 0, w, h);
  const u = Math.min(w, h);
  for (let i = -3; i < 14; i++) {
    polygon(ctx, i % 2 ? "#4d3a6b72" : "#171e4859", [[w * 0.5, -h * 0.31], [w * (i / 10), h], [w * ((i + 1) / 10), h]]);
  }
  ctx.fillStyle = radial(ctx, w * 0.49, -h * 0.05, w * 0.73, [[0, "#ffe6b386"], [0.45, "#d57bb329"], [1, "#25194700"]]);
  ctx.fillRect(0, 0, w, h);
  for (let band = 0; band < 3; band++) {
    ctx.beginPath();
    ctx.moveTo(0, h * (0.9 - band * 0.06));
    for (let i = 0; i < 9; i++) {
      ctx.quadraticCurveTo((i + 0.48) * w / 9, h * (0.69 - band * 0.05), (i + 1) * w / 9, h * (0.9 - band * 0.06));
    }
    ctx.lineTo(w, h);
    ctx.lineTo(0, h);
    ctx.closePath();
    ctx.fillStyle = ["#261c426d", "#a475ab31", "#a475ab25"][band];
    ctx.fill();
  }
  const r = mulberry32(44);
  for (let i = 0; i < (detail ? 132 : 42); i++) {
    const x = r() * w, y = (0.11 + r() * 0.66) * h;
    const s = 0.8 + r() * 3;
    line(ctx, i % 3 ? "#ffedc14d" : "#eda6d173", 0.8, [[x - s, y], [x + s, y]]);
    if (i % 3 === 0) line(ctx, "#ffedc14d", 0.8, [[x, y - s], [x, y + s]]);
  }
  if (detail) grain(ctx, w, h, 55, "#ffddf016", "#120e2b39");
  for (const side of [-1, 1]) {
    const edge = side < 0 ? 0 : w;
    const tip = side < 0 ? w * 0.41 : w * 0.59;
    ctx.beginPath();
    ctx.moveTo(edge, 0);
    ctx.lineTo(tip, 0);
    ctx.quadraticCurveTo((edge + tip) / 2, u * 0.21, edge, u * 0.25);
    ctx.closePath();
    ctx.fillStyle = linear(ctx, edge, 0, tip, u * 0.16, [[0, "#70294f"], [0.29, "#c85369"], [0.55, "#8a365e"], [1, "#ed9a91"]]);
    ctx.fill();
    ctx.strokeStyle = "#ffbf95";
    ctx.lineWidth = 2;
    ctx.stroke();
    for (let i = 0; i < 8; i++) {
      const t = (i + 0.5) / 8;
      const x = edge + (tip - edge) * t;
      const y = u * (0.25 * (1 - t) ** 2 + 0.42 * t * (1 - t));
      ellipse(ctx, x, y + 2, 2.1, 2.9, "#ffd4a3");
    }
  }
  line(ctx, "#ffbf9570", 1, [[0, h - u * 0.022], [w, h - u * 0.022]]);
}

function balloon(ctx: Paint, b: BalloonPose, time: number) {
  const { x, y, vx, r, hue } = b;
  const colors = latex[Math.min(latex.length - 1, Math.floor(hue * latex.length))];
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(Math.max(-0.32, Math.min(0.32, -vx * 0.013)));
  ctx.scale(r, r);
  ctx.beginPath();
  ctx.moveTo(0, 0.91);
  ctx.bezierCurveTo(0.3 * Math.cos(time + hue * turn) - vx * 0.02, 1.47, -0.43 - vx * 0.02, 1.66, -vx * 0.022, 1.96);
  ctx.lineWidth = 0.046;
  ctx.strokeStyle = "#fff1c9cc";
  ctx.stroke();

  polygon(ctx, colors[2], [[0, 0.87], [-0.19, 1.1], [0.19, 1.1]]);
  ctx.beginPath();
  ctx.moveTo(0, 0.99);
  ctx.bezierCurveTo(-0.42, 0.91, -0.99, 0.42, -0.99, -0.18);
  ctx.bezierCurveTo(-0.99, -0.69, -0.56, -1, 0, -1);
  ctx.bezierCurveTo(0.56, -1, 0.99, -0.69, 0.99, -0.18);
  ctx.bezierCurveTo(0.99, 0.42, 0.42, 0.91, 0, 0.99);
  ctx.fillStyle = radial(ctx, -0.46, -0.49, 1.7, [[0, colors[0]], [0.28, colors[1]], [0.66, colors[2]], [1, colors[3]]]);
  ctx.fill();
  ctx.strokeStyle = "#442044";
  ctx.lineWidth = 0.031;
  ctx.stroke();
  ctx.save();
  ctx.clip();
  for (let i = 0; i < 23; i++) {
    const px = Math.sin(i * 67.9 + hue) * 0.92;
    const py = (i * 0.381 % 1 - 0.5) * 1.8;
    ellipse(ctx, px, py, 0.025 + i % 4 * 0.011, 0.026, i % 2 ? "#ffffff32" : "#281c3c28", -0.4);
  }
  ellipse(ctx, -0.48, -0.54, 0.1, 0.23, "#fff9ead9", 0.76);
  ellipse(ctx, -0.68, -0.3, 0.04, 0.08, "#fff9ea95", 0.32);
  for (const side of [-1, 1]) {
    ellipse(ctx, side * 0.27, -0.06, 0.103, 0.151, "#fff8e7");
    ellipse(ctx, side * 0.27 + 0.025, -0.02, 0.053, 0.081, "#382443");
    ellipse(ctx, side * 0.43, 0.21, 0.096, 0.054, "#da467a7d");
  }
  ctx.beginPath();
  ctx.moveTo(-0.13, 0.18);
  ctx.quadraticCurveTo(0.02, 0.48, 0.18, 0.15);
  ctx.lineWidth = 0.052;
  ctx.strokeStyle = "#482b47";
  ctx.stroke();
  ctx.restore();
  ctx.restore();
}

export function createCarnivalArt() {
  const background = staticLayer(carnival);
  const reduced = motionPreference();
  return (ctx: Paint, w: number, h: number, balloons: readonly BalloonPose[], confetti: readonly Confetto[], time: number) => {
    ctx.save();
    background(ctx, w, h);
    // Anchor each face to the same target circle used by collision.
    for (const b of balloons) {
      disc(ctx, b.x, b.y, b.r, "#ffe3ed18");
      balloon(ctx, b, reduced() ? 0 : time * 2);
    }
    for (const c of confetti) {
      ctx.save();
      ctx.translate(c.x, c.y);
      ctx.rotate(Math.atan2(c.vy, c.vx) + (reduced() ? 0 : c.life * 14));
      ctx.globalAlpha = Math.min(1, c.life * 1.6);
      polygon(ctx, c.c, [[-6, -2], [5, -3], [7, 2], [-3, 3]]);
      line(ctx, "#fff2c6", 0.7, [[-4, -1], [1, -2]]);
      ctx.restore();
    }
    ctx.restore();
  };
}
