import { disc, mulberry32 } from "../engine/draw.ts";
import { ellipse, grain, line, linear, polygon, radial, staticLayer, turn, type Paint } from "./floorCanvas.ts";

interface Patch { x: number; y: number; homeX: number; homeY: number; vx: number; vy: number; size: number }
interface Tile { face: number; prevFace: number; flipT: number }
type Cloth = readonly [string, string, string, string];
const threads: readonly Cloth[] = [
  ["#422b45", "#a85062", "#e5887b", "#ffca99"],
  ["#193b4c", "#317a81", "#53a39a", "#b7cda3"],
  ["#603c41", "#b77948", "#da9a56", "#ffe3ad"],
  ["#342c4c", "#78618e", "#a984a8", "#f2c4c0"],
];

function leaf(ctx: Paint, color: string, x: number, y: number, width: number, height: number, angle: number) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(angle);
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.bezierCurveTo(-width, -height * 0.32, -width, -height * 0.76, 0, -height);
  ctx.bezierCurveTo(width, -height * 0.7, width, -height * 0.27, 0, 0);
  ctx.fillStyle = color;
  ctx.fill();
  ctx.restore();
}

function illustration(ctx: Paint, w: number, h: number, detail: boolean) {
  const u = Math.min(w, h);
  ctx.fillStyle = linear(ctx, 0, 0, 0, h, [[0, "#2c2351"], [0.46, "#684165"], [0.79, "#da7d73"], [1, "#e8a674"]]);
  ctx.fillRect(0, 0, w, h);
  const moonX = w * 0.68, moonY = h * 0.28;
  ellipse(ctx, moonX, moonY, u * 0.26, u * 0.26, radial(ctx, moonX, moonY, u * 0.26, [[0, "#ffbf8b88"], [0.58, "#ffbf8b7d"], [1, "#fca08c00"]]));
  disc(ctx, moonX, moonY, u * 0.116, "#ffe0a2");
  const random = mulberry32(42);
  for (let i = 0; i < 80; i++) {
    const x = random() * w, y = random() * h * 0.7;
    const r = 0.5 + random() * 1.7;
    if (Math.hypot(x - moonX, y - moonY) < u * 0.118) continue;
    if (i % 6) disc(ctx, x, y, r, "#ffe4ab99");
    else polygon(ctx, "#ffcc9c", [[x, y - r * 2.5], [x + r, y], [x, y + r * 2.5], [x - r, y]]);
  }
  for (let hill = 0; hill < 4; hill++) {
    const y = h * (0.63 + hill * 0.115);
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.bezierCurveTo(w * 0.21, y - h * 0.25, w * 0.26, y + h * 0.14, w * 0.48, y);
    ctx.bezierCurveTo(w * 0.66, y - h * 0.12, w * 0.75, y - h * 0.33, w, y - h * 0.17);
    ctx.lineTo(w, h);
    ctx.lineTo(0, h);
    ctx.closePath();
    ctx.fillStyle = ["#674666", "#4d405b", "#364557", "#294852"][hill];
    ctx.fill();
  }
  const stem = mulberry32(71);
  for (let i = 0; i < (detail ? 58 : 29); i++) {
    const x = stem() * w, y = h * (0.71 + stem() * 0.29);
    const l = u * (0.025 + stem() * 0.12);
    line(ctx, "#8ca37880", 1, [[x - l * 0.2, y], [x, y - l]]);
    for (const side of [-1, 1]) leaf(ctx, i % 3 ? "#71937d" : "#d2b57e", x - l * 0.05, y - l * 0.45, l * 0.11, l * 0.4, side * 0.78);
  }
  ctx.save();
  ctx.translate(w * 0.4, h * 0.63);
  ctx.scale(u * 0.28, u * 0.28);
  // Sleeping fox under the moon, designed to read through several adjoining gaps.
  ellipse(ctx, -0.12, 0.27, 1.14, 0.23, "#22283d90");
  ctx.beginPath();
  ctx.moveTo(0.84, 0.04);
  ctx.bezierCurveTo(0.61, -0.42, -0.22, -0.49, -0.48, -0.06);
  ctx.bezierCurveTo(-0.82, -0.21, -1.26, -0.05, -1.23, 0.23);
  ctx.bezierCurveTo(-1.05, 0.48, -0.12, 0.41, 0.84, 0.04);
  ctx.fillStyle = "#d77158";
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(-0.66, -0.1);
  ctx.bezierCurveTo(-0.91, -0.17, -1.23, -0.04, -1.23, 0.23);
  ctx.bezierCurveTo(-1.18, 0.34, -0.87, 0.29, -0.67, 0.26);
  ctx.quadraticCurveTo(-0.78, 0.12, -0.66, -0.1);
  ctx.fillStyle = "#efd5a9";
  ctx.fill();
  polygon(ctx, "#b95352", [[0.19, -0.19], [0.37, -0.64], [0.51, -0.23], [0.66, -0.56], [0.76, -0.15], [0.95, 0.03], [0.42, 0.15]]);
  polygon(ctx, "#f7d7aa", [[0.31, -0.08], [0.54, -0.01], [0.75, -0.08], [0.95, 0.03], [0.62, 0.14], [0.42, 0.15]]);
  line(ctx, "#3e324b", 0.018, [[0.57, -0.118], [0.64, -0.09], [0.7, -0.12]]);
  ellipse(ctx, 0.925, 0.037, 0.046, 0.033, "#382b43");
  ctx.restore();
  if (detail) grain(ctx, w, h, 77, "#ffe7b53d", "#281d3333", 2300);
}

function patch(ctx: Paint, t: Patch, index: number) {
  const cloth = threads[(index + Math.floor(index / 8)) % threads.length];
  const dist = Math.hypot(t.x - t.homeX, t.y - t.homeY);
  const lift = Math.min(0.15, dist / 210);
  ctx.save();
  ctx.translate(t.x, t.y);
  ctx.rotate(Math.max(-0.22, Math.min(0.22, t.vx / 1200 + t.vy / 2900)));
  ctx.scale(t.size, t.size);
  ctx.fillStyle = "#171c35ad";
  ctx.beginPath();
  ctx.roundRect(-0.97 + lift * 0.5, -0.92 + lift, 2, 2.04, 0.13);
  ctx.fill();
  ctx.fillStyle = linear(ctx, -1, -1, 1, 1, [[0, cloth[2]], [0.38, cloth[1]], [1, cloth[0]]]);
  ctx.beginPath();
  ctx.roundRect(-1, -1, 2, 2, 0.11);
  ctx.fill();
  ctx.strokeStyle = cloth[0];
  ctx.lineWidth = 0.038;
  ctx.stroke();
  polygon(ctx, cloth[0] + "79", [[-0.93, 0.91], [0.89, -0.86], [0.96, -0.63], [-0.64, 0.96]]);
  for (let i = -8; i < 9; i++) {
    const k = i * 0.106;
    line(ctx, cloth[3] + "25", 0.016, [[-0.91, k], [0.91, k]]);
    line(ctx, cloth[0] + "33", 0.018, [[k, -0.9], [k, 0.9]]);
  }
  const motifs = (index + Math.floor(index / 8)) % 4;
  if (motifs === 0 || motifs === 3) {
    for (let i = 0; i < 6; i++) leaf(ctx, i % 2 ? cloth[2] : cloth[3], 0, 0, 0.15, 0.67, i * turn / 6);
    ellipse(ctx, 0, 0, 0.12, 0.12, cloth[0]);
  } else {
    polygon(ctx, cloth[3] + "9b", [[-0.75, 0], [0, -0.72], [0.75, 0], [0, 0.72]]);
    polygon(ctx, cloth[1], [[-0.46, 0], [0, -0.45], [0.46, 0], [0, 0.45]]);
    for (const s of [-1, 1]) leaf(ctx, cloth[3], 0, 0, 0.12, 0.33, s * Math.PI / 2);
  }
  ctx.lineWidth = 0.023;
  ctx.setLineDash([0.05, 0.043]);
  ctx.strokeStyle = cloth[3] + "c4";
  ctx.beginPath();
  ctx.roundRect(-0.87, -0.87, 1.74, 1.74, 0.07);
  ctx.stroke();
  ctx.restore();
}

export function createQuiltArt() {
  const underlay = staticLayer(illustration);
  return (ctx: Paint, w: number, h: number, tiles: readonly Patch[]) => {
    ctx.save();
    underlay(ctx, w, h);
    tiles.forEach((t, i) => patch(ctx, t, i));
    ctx.restore();
  };
}

const glazes: readonly Cloth[] = [
  ["#6b364f", "#c67972", "#ecac8b", "#ffd4a1"],
  ["#21425c", "#4e8693", "#77c2ba", "#d6edbc"],
  ["#432f59", "#866e9f", "#b597bc", "#f3d0d1"],
  ["#63503e", "#b79452", "#dfb76c", "#ffecb4"],
];

function ceramic(ctx: Paint, w: number, h: number, face: number) {
  const colors = glazes[face];
  ctx.save();
  ctx.translate(w * 0.5, h * 0.5);
  ctx.scale(w * 0.5, h * 0.5);
  ctx.fillStyle = colors[0];
  ctx.beginPath();
  ctx.roundRect(-0.96, -0.95, 1.92, 1.9, 0.13);
  ctx.fill();
  ctx.fillStyle = linear(ctx, -0.6, -0.8, 0.7, 0.8, [[0, colors[2]], [0.46, colors[1]], [1, colors[0]]]);
  ctx.beginPath();
  ctx.roundRect(-0.9, -0.91, 1.8, 1.72, 0.12);
  ctx.fill();
  ctx.lineWidth = 0.035;
  ctx.strokeStyle = colors[3] + "8e";
  ctx.stroke();
  if (face === 0) {
    for (let i = 0; i < 8; i++) leaf(ctx, i % 2 ? colors[3] + "c9" : colors[0] + "99", 0, -0.05, 0.16, i % 2 ? 0.67 : 0.51, i * turn / 8);
    disc(ctx, 0, -0.05, 0.15, colors[0]);
    disc(ctx, 0, -0.05, 0.08, colors[3]);
  } else if (face === 1) {
    for (const s of [-1, 1]) {
      for (let i = 0; i < 3; i++) {
        ctx.beginPath();
        ctx.ellipse(s * 0.61, -s * 0.35, 0.29 + i * 0.158, 0.25 + i * 0.135, s * 0.18, s < 0 ? -1.35 : 1.76, s < 0 ? 1.41 : 4.5);
        ctx.strokeStyle = i % 2 ? colors[0] : colors[3];
        ctx.lineWidth = i % 2 ? 0.065 : 0.046;
        ctx.stroke();
      }
    }
    polygon(ctx, colors[3], [[0, -0.23], [0.18, 0], [0, 0.23], [-0.18, 0]]);
  } else if (face === 2) {
    polygon(ctx, colors[0] + "a4", [[-0.78, -0.05], [0, -0.75], [0.78, -0.05], [0, 0.66]]);
    polygon(ctx, colors[2], [[-0.58, -0.05], [0, -0.57], [0.58, -0.05], [0, 0.48]]);
    for (let i = 0; i < 4; i++) leaf(ctx, colors[3], 0, -0.05, 0.16, 0.41, (i + 0.5) * turn / 4);
    disc(ctx, 0, -0.05, 0.095, colors[0]);
  } else {
    for (const s of [-1, 1]) {
      line(ctx, colors[0], 0.078, [[-0.64, s * 0.31 - 0.05], [-0.38, s * 0.14 - 0.05], [0, s * 0.49 - 0.05], [0.38, s * 0.14 - 0.05], [0.64, s * 0.31 - 0.05]]);
      line(ctx, colors[3], 0.046, [[-0.67, s * 0.37 - 0.05], [-0.38, s * 0.2 - 0.05], [0, s * 0.55 - 0.05], [0.38, s * 0.2 - 0.05], [0.67, s * 0.37 - 0.05]]);
    }
    polygon(ctx, colors[3], [[-0.25, -0.05], [0, -0.24], [0.25, -0.05], [0, 0.14]]);
  }
  for (const x of [-0.67, 0.67]) for (const y of [-0.67, 0.59]) disc(ctx, x, y, 0.041, colors[3] + "ad");
  line(ctx, "#fff2ce78", 0.025, [[-0.72, -0.79], [-0.48, -0.8], [-0.29, -0.8]]);
  ctx.restore();
}

export function createTurncoatArt() {
  const faces = glazes.map((_color, i) => staticLayer((ctx, w, h) => ceramic(ctx, w, h, i)));
  return (ctx: Paint, w: number, h: number, cols: number, rows: number, cells: readonly Tile[]) => {
    const cw = w / cols, ch = h / rows;
    ctx.save();
    ctx.fillStyle = linear(ctx, 0, 0, w, h, [[0, "#a17a5d"], [0.4, "#67525b"], [1, "#3b2d43"]]);
    ctx.fillRect(0, 0, w, h);
    cells.forEach((cell, i) => {
      const x = i % cols, y = Math.floor(i / cols);
      const t = cell.flipT > 0 ? 1 - cell.flipT / 0.35 : 1;
      const scale = Math.max(0.055, Math.abs(Math.cos(Math.PI * t)));
      ctx.save();
      ctx.translate((x + 0.5) * cw, (y + 0.5) * ch);
      if (t < 1) {
        ctx.fillStyle = "#251e32d9";
        ctx.fillRect(-cw * 0.46, -ch * 0.45, cw * 0.92, ch * 0.9);
      }
      ctx.scale(1, scale);
      ctx.translate(-cw * 0.5, -ch * 0.5);
      faces[t < 0.5 ? cell.prevFace : cell.face](ctx, cw, ch);
      ctx.restore();
    });
    ctx.restore();
  };
}
