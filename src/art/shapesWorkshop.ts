import { disc, mulberry32, palette, ring } from "../engine/draw.ts";
import { ellipse, grain, line, linear, polygon, radial, staticLayer, turn, type Paint } from "./floorCanvas.ts";

interface Part {
  x: number; y: number; vx: number; vy: number; r: number;
  sides: number; rot: number; color: string;
}
interface Die extends Part { homeX: number; homeY: number }
type Colors = readonly [string, string, string];
const materials: Record<string, Colors> = {
  [palette.copper]: ["#ffe3ac", "#e5835e", "#a44358"],
  [palette.bile]: ["#fff6b0", "#eab94e", "#855438"],
  [palette.bruise]: ["#eed4ff", "#a97bd3", "#533d80"],
  [palette.slime]: ["#d8f5e6", "#8dce9f", "#397a68"],
  [palette.pond]: ["#d2f9fb", "#6cbac6", "#386288"],
};

function outline(ctx: Paint, r: number, sides: number, rotation: number, x = 0, y = 0) {
  ctx.beginPath();
  for (let i = 0; i < sides; i++) {
    const a = rotation + i / sides * turn;
    if (i === 0) ctx.moveTo(x + Math.cos(a) * r, y + Math.sin(a) * r);
    else ctx.lineTo(x + Math.cos(a) * r, y + Math.sin(a) * r);
  }
  ctx.closePath();
}

function blueprint(ctx: Paint, w: number, h: number, detail: boolean) {
  const u = Math.min(w, h);
  ctx.fillStyle = radial(ctx, w * 0.45, h * 0.39, w * 0.7, [[0, "#405e82"], [0.4, "#30496e"], [0.75, "#212f50"], [1, "#171d36"]]);
  ctx.fillRect(0, 0, w, h);
  for (let i = 1; i < 32; i++) {
    line(ctx, i % 4 ? "#a5d7ea15" : "#a5d7ea27", 1, [[w * i / 32, 0], [w * i / 32, h]]);
  }
  for (let i = 1; i < 20; i++) {
    line(ctx, i % 4 ? "#a5d7ea15" : "#a5d7ea27", 1, [[0, h * i / 20], [w, h * i / 20]]);
  }
  if (detail) grain(ctx, w, h, 87, "#c7d3e522", "#090d1f32");
  // Ghosted assembly drawings on the back wall.
  const cx = w * 0.5, cy = h * 0.49, scale = u * 0.31;
  ctx.save();
  ctx.translate(cx, cy);
  ctx.scale(scale, scale);
  ctx.strokeStyle = "#b1d8e85b";
  ctx.lineWidth = 0.007;
  ctx.beginPath();
  ctx.roundRect(-0.37, -0.59, 0.74, 0.45, 0.1);
  ctx.roundRect(-0.48, -0.06, 0.96, 0.56, 0.12);
  ctx.roundRect(-0.72, -0.02, 0.17, 0.43, 0.06);
  ctx.roundRect(0.55, -0.02, 0.17, 0.43, 0.06);
  ctx.roundRect(-0.38, 0.54, 0.31, 0.18, 0.045);
  ctx.roundRect(0.07, 0.54, 0.31, 0.18, 0.045);
  ctx.stroke();
  for (const x of [-0.16, 0.16]) {
    ring(ctx, x, -0.38, 0.075, "#b1d8e87a", 0.009);
    ring(ctx, x, -0.38, 0.046, "#b1d8e852", 0.006);
  }
  ring(ctx, 0, 0.21, 0.18, "#b1d8e865", 0.007);
  ring(ctx, 0, 0.21, 0.12, "#b1d8e852", 0.006);
  line(ctx, "#b1d8e86a", 0.007, [[0, -0.59], [0, -0.76], [0.14, -0.88], [0.26, -0.88]]);
  ring(ctx, 0.28, -0.88, 0.024, "#b1d8e87a", 0.009);
  line(ctx, "#b1d8e85b", 0.007, [[0.4, -0.36], [0.59, -0.48], [1.32, -0.48]]);
  line(ctx, "#b1d8e85b", 0.007, [[-0.74, 0.21], [-0.91, 0.31], [-1.35, 0.31]]);
  ctx.restore();
  for (const side of [-1, 1]) {
    const x = cx + side * w * 0.36;
    const y = h * (side === -1 ? 0.25 : 0.58);
    ring(ctx, x, y, u * 0.098, "#c1e1ed5b", 1);
    ring(ctx, x, y, u * 0.061, "#c1e1ed6b", 1);
    ring(ctx, x, y, u * 0.032, "#c1e1ed42", 1);
    for (let j = 0; j < 12; j++) {
      const a = j * turn / 12;
      const dx = Math.cos(a) * u, dy = Math.sin(a) * u;
      line(ctx, "#a1cfe265", 1, [[x + dx * 0.066, y + dy * 0.066], [x + dx * 0.088, y + dy * 0.088]]);
    }
  }
  const floor = h - 8;
  ctx.fillStyle = "#15182e";
  ctx.fillRect(0, floor, w, 8);
  for (let x = -12; x < w; x += 25) {
    polygon(ctx, "#e0a66d53", [[x, h], [x + 9, h], [x + 18, floor], [x + 9, floor]]);
  }
  line(ctx, "#f6c883", 1.25, [[0, floor], [w, floor]]);
}

function junk(ctx: Paint, p: Part) {
  const { x, y, r, rot, sides } = p;
  const colors = materials[p.color] ?? materials[palette.copper];
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(rot);
  ctx.scale(r, r);
  outline(ctx, 1, sides, 0);
  ctx.fillStyle = "#20223c";
  ctx.fill();
  ctx.lineWidth = 0.065;
  ctx.strokeStyle = colors[0];
  ctx.stroke();
  outline(ctx, 0.9, sides, 0, -0.025, -0.095);
  ctx.fillStyle = linear(ctx, -0.8, -0.5, 0.7, 0.73, [[0, colors[0]], [0.37, colors[1]], [0.86, colors[2]], [1, "#292240"]]);
  ctx.fill();
  outline(ctx, 0.68, sides, 0, -0.025, -0.095);
  ctx.lineWidth = 0.043;
  ctx.strokeStyle = colors[0] + "9c";
  ctx.stroke();
  if (sides === 3) {
    line(ctx, "#55354b", 0.11, [[-0.26, -0.23], [0.27, -0.05], [-0.23, 0.13]]);
    line(ctx, colors[0], 0.044, [[-0.27, -0.26], [0.27, -0.08], [-0.23, 0.1]]);
  } else if (sides === 4 || sides === 6) {
    disc(ctx, 0, -0.09, 0.31, "#30344b");
    disc(ctx, -0.025, -0.118, 0.23, colors[0]);
    disc(ctx, 0.015, -0.082, 0.133, colors[2]);
    for (let i = 0; i < sides; i++) {
      const a = i * turn / sides;
      disc(ctx, Math.cos(a) * 0.6, Math.sin(a) * 0.6 - 0.08, 0.062, "#29384b");
    }
  } else {
    for (let i = -1; i <= 1; i++) {
      line(ctx, "#35314f", 0.095, [[-0.32, i * 0.18 - 0.11], [0.35, i * 0.18 - 0.11]]);
      line(ctx, colors[0], 0.028, [[-0.31, i * 0.18 - 0.16], [0.35, i * 0.18 - 0.16]]);
    }
  }
  ctx.restore();
}

export function createWorkshopArt() {
  const background = staticLayer(blueprint);
  return (ctx: Paint, w: number, h: number, parts: readonly Part[]) => {
    ctx.save();
    background(ctx, w, h);
    for (const p of parts) {
      const height = Math.max(0, h - 8 - p.y - p.r);
      ellipse(ctx, p.x + p.vx * 0.06, h - 7, p.r * (0.83 + height / Math.max(1, h)), 3, "#0b10265a");
      junk(ctx, p);
    }
    ctx.restore();
  };
}

function felt(ctx: Paint, w: number, h: number, detail: boolean) {
  const u = Math.min(w, h);
  ctx.fillStyle = linear(ctx, 0, 0, w, h, [[0, "#734843"], [0.32, "#513742"], [0.74, "#442a39"], [1, "#774638"]]);
  ctx.fillRect(0, 0, w, h);
  const rand = mulberry32(34);
  for (let i = 0; i < (detail ? 58 : 12); i++) {
    const y = rand() * h;
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.bezierCurveTo(w * 0.31, y - h * 0.036, w * 0.73, y + h * 0.031, w, y + h * 0.025);
    ctx.lineWidth = rand() * 2;
    ctx.strokeStyle = i % 2 ? "#ffa87135" : "#170d2542";
    ctx.stroke();
  }
  for (const [f, color] of [[0.027, "#271f31"], [0.034, "#c89d6a"], [0.041, "#6b493d"], [0.05, "#20444d"]] as const) {
    ctx.beginPath();
    ctx.roundRect(u * f, u * f, w - 2 * u * f, h - 2 * u * f, u * (0.14 - f));
    ctx.fillStyle = color;
    ctx.fill();
  }
  ctx.save();
  ctx.beginPath();
  ctx.roundRect(u * 0.054, u * 0.054, w - u * 0.108, h - u * 0.108, u * 0.087);
  ctx.clip();
  ctx.fillStyle = radial(ctx, w * 0.48, h * 0.41, w * 0.73, [[0, "#4e8578"], [0.52, "#376962"], [0.9, "#294550"], [1, "#1e3145"]]);
  ctx.fillRect(0, 0, w, h);
  if (detail) grain(ctx, w, h, 58, "#d6efc940", "#0d263054", 4400);
  for (const scale of [0.19, 0.255, 0.31]) {
    ctx.beginPath();
    ctx.ellipse(w * 0.48, h * 0.47, w * scale, h * scale * 0.98, 0, 0, turn);
    ctx.strokeStyle = "#c0dbb825";
    ctx.lineWidth = 1.1;
    ctx.stroke();
  }
  for (let i = 0; i <= 36; i++) {
    const x = u * 0.097 + i * (w - u * 0.194) / 36;
    for (const y of [u * 0.075, h - u * 0.075]) {
      line(ctx, "#d5d9a56d", 0.9, [[x, y - 2], [x + 3, y + 2]]);
    }
  }
  ctx.restore();
}

const pips: readonly (readonly (readonly [number, number])[])[] = [
  [[0, 0]],
  [[-0.3, -0.3], [0.3, 0.3]],
  [[-0.29, -0.29], [0, 0], [0.29, 0.29]],
  [[-0.27, -0.27], [0.27, -0.27], [-0.27, 0.27], [0.27, 0.27]],
  [[-0.28, -0.25], [0.28, -0.25], [0, 0], [-0.28, 0.25], [0.28, 0.25]],
  [[-0.28, -0.3], [0.28, -0.3], [-0.28, 0], [0.28, 0], [-0.28, 0.3], [0.28, 0.3]],
];

function die(ctx: Paint, p: Die, index: number) {
  const colors = materials[p.color] ?? materials[palette.bile];
  const speed = Math.hypot(p.vx, p.vy);
  ellipse(ctx, p.x + 3, p.y + 6 + Math.min(5, speed * 0.05), p.r * 0.94, p.r * 0.66, "#1227358c");
  const angle = p.rot + Math.max(-0.25, Math.min(0.25, p.vx / 600));
  ctx.save();
  ctx.translate(p.x, p.y);
  ctx.rotate(angle);
  ctx.scale(p.r, p.r);
  const turnOffset = p.sides === 4 ? Math.PI / 4 : -Math.PI / 2;
  outline(ctx, 1, p.sides, turnOffset);
  ctx.fillStyle = colors[2];
  ctx.fill();
  ctx.strokeStyle = "#313345";
  ctx.lineWidth = 0.035;
  ctx.stroke();
  outline(ctx, 0.86, p.sides, turnOffset, -0.06, -0.11);
  ctx.fillStyle = linear(ctx, -0.68, -0.64, 0.7, 0.68, [[0, "#fff2cb"], [0.62, colors[0]], [1, colors[1]]]);
  ctx.fill();
  ctx.strokeStyle = "#fff3cfb5";
  ctx.lineWidth = 0.035;
  ctx.stroke();
  for (const [x, y] of pips[index % pips.length]) {
    disc(ctx, x - 0.06, y - 0.11, 0.097, "#71515b");
    disc(ctx, x - 0.06, y - 0.13, 0.075, p.color === palette.pond ? "#314967" : "#573742");
    ellipse(ctx, x - 0.08, y - 0.16, 0.023, 0.018, "#e7be9b");
  }
  ctx.restore();
}

export function createDiceArt() {
  const background = staticLayer(felt);
  return (ctx: Paint, w: number, h: number, dice: readonly Die[]) => {
    ctx.save();
    background(ctx, w, h);
    dice.forEach((p, index) => {
      const r = p.r * 0.6;
      ring(ctx, p.homeX, p.homeY, r, "#e7dcaf91", 1);
      ring(ctx, p.homeX, p.homeY, r * 1.27, "#bed6b95e", 1);
      for (const x of [-1, 1]) line(ctx, "#cad8a87a", 1, [[p.homeX + x * r * 1.28, p.homeY], [p.homeX + x * r * 1.52, p.homeY]]);
      die(ctx, p, index);
    });
    ctx.restore();
  };
}
