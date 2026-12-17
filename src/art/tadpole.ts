import { mulberry32 } from "../engine/draw.ts";

interface TadpolePose {
  readonly x: number;
  readonly y: number;
  readonly vx: number;
  readonly vy: number;
  readonly tail: number;
}

interface Pond {
  readonly w: number;
  readonly h: number;
  readonly cx: number;
  readonly cy: number;
  readonly rx: number;
  readonly ry: number;
  readonly unit: number;
}

type Paint = CanvasRenderingContext2D;
type StoneColors = readonly [light: string, face: string, shade: string];

const turn = Math.PI * 2;
const stoneColors: readonly StoneColors[] = [
  ["#8aa6a0", "#405e60", "#203e45"],
  ["#a7a685", "#627b70", "#2c504f"],
  ["#a2917d", "#666e66", "#374c50"],
  ["#628b83", "#3d625f", "#23464a"],
];

function ellipse(ctx: Paint, x: number, y: number, rx: number, ry: number) {
  ctx.beginPath();
  ctx.ellipse(x, y, rx, ry, 0, 0, turn);
}

function wash(
  ctx: Paint,
  x: number,
  y: number,
  radius: number,
  stops: readonly (readonly [number, string])[],
) {
  const color = ctx.createRadialGradient(x, y, 0, x, y, radius);
  for (const [offset, value] of stops) color.addColorStop(offset, value);
  return color;
}

function pebble(
  ctx: Paint, x: number, y: number, width: number, height: number,
  angle: number, colors: StoneColors, submerged: boolean,
) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(angle);
  ctx.scale(width, height);
  ctx.globalAlpha = submerged ? 0.58 : 1;

  ellipse(ctx, 0.16, 0.32, 1.08, 0.87);
  ctx.fillStyle = "#082e39";
  ctx.fill();

  const face = ctx.createLinearGradient(-0.55, -0.9, 0.45, 1);
  face.addColorStop(0, colors[0]);
  face.addColorStop(0.42, colors[1]);
  face.addColorStop(1, colors[2]);
  ctx.fillStyle = face;
  ctx.beginPath();
  ctx.moveTo(-0.95, -0.35);
  ctx.bezierCurveTo(-0.69, -1.09, 0.09, -1.12, 0.64, -0.83);
  ctx.bezierCurveTo(1.02, -0.72, 1.11, -0.24, 0.89, 0.3);
  ctx.bezierCurveTo(0.71, 0.83, 0.24, 1.01, -0.46, 0.8);
  ctx.bezierCurveTo(-1.04, 0.62, -1.18, 0.19, -0.95, -0.35);
  ctx.fill();

  ctx.lineWidth = 0.035;
  ctx.strokeStyle = "#d5d4a966";
  ctx.beginPath();
  ctx.moveTo(-0.88, -0.34);
  ctx.bezierCurveTo(-0.75, -0.76, -0.2, -1.01, 0.42, -0.86);
  ctx.stroke();

  ctx.lineWidth = 0.026;
  ctx.strokeStyle = "#eef3c844";
  ctx.beginPath();
  ctx.moveTo(-0.76, 0.4);
  ctx.bezierCurveTo(-0.42, 0.28, -0.03, 0.38, 0.11, 0.09);
  ctx.quadraticCurveTo(0.25, -0.12, 0.78, 0.02);
  ctx.stroke();
  ctx.restore();
}

function paintReeds(
  ctx: Paint, x: number, y: number, size: number, angle: number, seed: number,
) {
  const random = mulberry32(seed);
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(angle);
  ctx.scale(size, size);
  const blade = ctx.createLinearGradient(0, 0, -0.12, -1);
  blade.addColorStop(0, "#10363c");
  blade.addColorStop(0.55, "#568566");
  blade.addColorStop(1, "#a5af6e");
  for (let i = 0; i < 13; i++) {
    const root = (random() - 0.5) * 0.45;
    const lean = (i / 12 - 0.5) * 1.6;
    const length = 0.37 + random() * 0.71;
    ctx.beginPath();
    ctx.moveTo(root, 0);
    ctx.bezierCurveTo(root + lean * 0.48 - 0.12, -length * 0.5, lean - 0.11, -length, lean, -length);
    ctx.bezierCurveTo(lean - 0.04, -length * 0.69, root + lean * 0.71 + 0.09, -length * 0.44, root + 0.036, 0);
    ctx.fillStyle = blade;
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(root + 0.008, -0.035);
    ctx.quadraticCurveTo(root + lean * 0.6, -length * 0.55, lean, -length);
    ctx.lineWidth = 0.01;
    ctx.strokeStyle = "#c5cb8570";
    ctx.stroke();
  }
  for (const [lean, length] of [[-0.25, 0.97], [0.11, 1.17], [0.31, 0.88]]) {
    ctx.beginPath();
    ctx.moveTo(0.03, -0.01);
    ctx.quadraticCurveTo(lean * 0.7, -length * 0.5, lean, -length);
    ctx.lineWidth = 0.021;
    ctx.strokeStyle = "#ada474";
    ctx.stroke();
    ellipse(ctx, lean, -length * 0.93, 0.047, 0.146);
    ctx.fillStyle = "#987555";
    ctx.fill();
    ellipse(ctx, lean - 0.012, -length * 0.96, 0.023, 0.103);
    ctx.fillStyle = "#c19c67";
    ctx.fill();
  }
  ctx.restore();
}

function paintLily(ctx: Paint, x: number, y: number, size: number, angle: number, young: boolean) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(angle);
  ctx.scale(size, size);
  ellipse(ctx, 0.09, 0.18, 1.05, 0.86);
  ctx.fillStyle = "#042b38ab";
  ctx.fill();

  const leaf = ctx.createLinearGradient(-0.65, -0.8, 0.65, 0.75);
  leaf.addColorStop(0, young ? "#c5ce8a" : "#a5c87d");
  leaf.addColorStop(0.44, young ? "#859b61" : "#507f5c");
  leaf.addColorStop(1, "#25554d");
  ctx.beginPath();
  ctx.moveTo(-0.03, 0.02);
  ctx.lineTo(0.76, -0.38);
  ctx.bezierCurveTo(0.51, -0.91, -0.48, -1.05, -0.87, -0.49);
  ctx.bezierCurveTo(-1.32, 0.13, -0.66, 0.9, -0.08, 0.86);
  ctx.bezierCurveTo(0.38, 0.94, 0.94, 0.59, 0.91, 0.03);
  ctx.closePath();
  ctx.fillStyle = leaf;
  ctx.fill();
  ctx.lineWidth = 0.043;
  ctx.strokeStyle = "#cede9c9e";
  ctx.stroke();

  ctx.lineWidth = 0.025;
  ctx.strokeStyle = "#dbebad66";
  ctx.beginPath();
  for (let i = 0; i < 10; i++) {
    const direction = 0.19 + i * 0.61;
    const vx = Math.cos(direction) * 0.81;
    const vy = Math.sin(direction) * 0.72;
    ctx.moveTo(-0.03, 0.02);
    ctx.quadraticCurveTo(vx * 0.43 - vy * 0.18, vy * 0.52 + vx * 0.1, vx, vy);
  }
  ctx.stroke();

  ellipse(ctx, -0.39, -0.29, 0.13, 0.087);
  ctx.fillStyle = "#173e46bf";
  ctx.fill();
  ellipse(ctx, -0.42, -0.32, 0.047, 0.028);
  ctx.fillStyle = "#f0f2ce";
  ctx.fill();
  ctx.restore();
}

function paintBlossom(ctx: Paint, x: number, y: number, size: number) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(size, size);
  ellipse(ctx, 0.16, 0.42, 1.12, 0.5);
  ctx.fillStyle = "#072e3daa";
  ctx.fill();
  for (let layer = 0; layer < 2; layer++) {
    const petal = ctx.createLinearGradient(0, -1, 0, 0.25);
    petal.addColorStop(0, layer === 0 ? "#f0bdba" : "#fff0d6");
    petal.addColorStop(0.53, layer === 0 ? "#cb808e" : "#efb8a9");
    petal.addColorStop(1, "#8f5375");
    for (let i = 0; i < 8; i++) {
      ctx.save();
      ctx.rotate(i * Math.PI / 4 + layer * 0.3);
      ctx.scale(layer === 0 ? 1 : 0.69, layer === 0 ? 1 : 0.69);
      ctx.beginPath();
      ctx.moveTo(0, 0.28);
      ctx.bezierCurveTo(-0.58, -0.13, -0.3, -0.61, 0, -1.03);
      ctx.bezierCurveTo(0.32, -0.72, 0.52, -0.13, 0, 0.28);
      ctx.fillStyle = petal;
      ctx.fill();
      ctx.restore();
    }
  }
  ellipse(ctx, 0, 0, 0.22, 0.2);
  ctx.fillStyle = "#f6d38e";
  ctx.fill();
  for (let i = 0; i < 6; i++) {
    ellipse(ctx, Math.cos(i) * 0.11, Math.sin(i) * 0.1, 0.034, 0.031);
    ctx.fillStyle = "#b97468";
    ctx.fill();
  }
  ctx.restore();
}

function paintLand(ctx: Paint, pond: Pond) {
  const { w, h, cx, cy, rx, ry, unit } = pond;
  const land = ctx.createLinearGradient(0, 0, w * 0.8, h);
  land.addColorStop(0, "#344844");
  land.addColorStop(0.47, "#203839");
  land.addColorStop(1, "#142b33");
  ctx.fillStyle = land;
  ctx.fillRect(0, 0, w, h);
  ctx.fillStyle = wash(ctx, w * 0.18, h * 0.14, Math.max(w, h) * 0.65, [
    [0, "#99a77844"], [0.63, "#6f895330"], [1, "#6f895300"],
  ]);
  ctx.fillRect(0, 0, w, h);

  const random = mulberry32(39874);
  for (let i = 0; i < 290; i++) {
    const x = random() * w;
    const y = random() * h;
    const size = (0.3 + random() * 2.2) * unit;
    if (Math.hypot((x - cx) / rx, (y - cy) / ry) < 1) continue;
    ellipse(ctx, x, y, size, size * 0.58);
    ctx.fillStyle = i % 4 === 0 ? "#bfd19b49" : "#0c20273c";
    ctx.fill();
  }

  const bank = ctx.createLinearGradient(0, cy - ry, w, cy + ry);
  bank.addColorStop(0, "#799273");
  bank.addColorStop(0.5, "#426861");
  bank.addColorStop(1, "#294850");
  ellipse(ctx, cx, cy + 4 * unit, rx + 16 * unit, ry + 15 * unit);
  ctx.fillStyle = "#102b35b0";
  ctx.fill();
  ellipse(ctx, cx, cy, rx + 11 * unit, ry + 10 * unit);
  ctx.fillStyle = bank;
  ctx.fill();
  ellipse(ctx, cx, cy, rx + 8 * unit, ry + 7 * unit);
  ctx.lineWidth = 1.1 * unit;
  ctx.strokeStyle = "#a8b4836e";
  ctx.stroke();
}

function paintWater(ctx: Paint, pond: Pond) {
  const { w, h, cx, cy, rx, ry, unit } = pond;
  const water = ctx.createLinearGradient(cx - rx, cy - ry, cx + rx * 0.6, cy + ry);
  water.addColorStop(0, "#88b9a1");
  water.addColorStop(0.23, "#448d83");
  water.addColorStop(0.57, "#267775");
  water.addColorStop(1, "#103e53");
  ellipse(ctx, cx, cy, rx, ry);
  ctx.fillStyle = water;
  ctx.fill();

  ctx.save();
  ctx.clip();
  ctx.fillStyle = wash(ctx, cx - rx * 0.47, cy - ry * 0.52, Math.min(w, h) * 0.76, [
    [0, "#faeeb872"], [0.26, "#b2d89145"], [0.69, "#7acabb0b"], [1, "#7acabb00"],
  ]);
  ctx.fillRect(0, 0, w, h);
  ctx.fillStyle = wash(ctx, cx + rx * 0.61, cy + ry * 0.51, Math.min(w, h) * 0.65, [
    [0, "#0c344b90"], [1, "#0c344b00"],
  ]);
  ctx.fillRect(0, 0, w, h);

  const random = mulberry32(71523);
  for (let i = 0; i < 118; i++) {
    const angle = i * 2.399963 + random() * 0.3;
    const distance = 0.30 + 0.7 * Math.sqrt(random());
    const x = cx + Math.cos(angle) * rx * distance;
    const y = cy + Math.sin(angle) * ry * distance;
    const length = (1.1 + random() * 5) * unit * distance;
    ellipse(ctx, x, y, length, length * (0.2 + random() * 0.26));
    ctx.fillStyle = i % 3 === 0 ? "#cfecbe3c" : "#14586158";
    ctx.fill();
  }
  for (let i = 0; i < 27; i++) {
    const angle = i * 2.399963 + random() * 0.55;
    const distance = 0.79 + random() * 0.19;
    const size = (3 + random() * 9) * unit;
    pebble(ctx, cx + Math.cos(angle) * rx * distance, cy + Math.sin(angle) * ry * distance,
      size, size * 0.6, angle + 1.2, stoneColors[i % stoneColors.length], true);
  }

  // The broad, broken network suggests reflected light moving over the shallows.
  for (let i = 0; i < 27; i++) {
    const angle = i * 2.399963;
    const distance = Math.sqrt(random()) * 0.9;
    const x = cx + Math.cos(angle) * rx * distance;
    const y = cy + Math.sin(angle) * ry * distance;
    const span = (20 + 77 * random()) * unit;
    const rise = (5 + 21 * random()) * unit;
    const shimmer = ctx.createLinearGradient(x - span, y, x + span, y + rise);
    shimmer.addColorStop(0, "#d7edbb00");
    shimmer.addColorStop(0.45, i % 5 === 0 ? "#e5f7be59" : "#c5f1c42a");
    shimmer.addColorStop(1, "#d7edbb00");
    ctx.beginPath();
    ctx.moveTo(x - span, y + rise * 0.45);
    ctx.bezierCurveTo(x - span * 0.55, y + rise, x - span * 0.34, y - rise, x, y - rise * 0.42);
    ctx.bezierCurveTo(x + span * 0.32, y + rise * 0.09, x + span * 0.61, y + rise, x + span, y - rise * 0.12);
    ctx.moveTo(x - span * 0.25, y + rise * 0.3);
    ctx.quadraticCurveTo(x + span * 0.06, y + rise * 1.25, x + span * 0.39, y + rise * 0.38);
    ctx.lineWidth = (0.75 + random() * 0.8) * unit;
    ctx.strokeStyle = shimmer;
    ctx.stroke();
  }
  ctx.restore();

  ellipse(ctx, cx, cy, rx, ry);
  ctx.lineWidth = 1.5 * unit;
  ctx.strokeStyle = "#b7d3acb5";
  ctx.stroke();
  ellipse(ctx, cx, cy, rx * 0.986, ry * 0.984);
  ctx.lineWidth = 1 * unit;
  ctx.strokeStyle = "#d4ebce46";
  ctx.stroke();
}

function paintShore(ctx: Paint, pond: Pond) {
  const { cx, cy, rx, ry, unit } = pond;
  const random = mulberry32(81804);
  for (const [center, spread, count] of [[2.38, 0.39, 16], [0.88, 0.41, 18], [4.97, 0.37, 11]]) {
    for (let i = 0; i < count; i++) {
      const angle = center + (i / (count - 1) - 0.5) * spread;
      const radial = 0.985 + random() * 0.095;
      const size = (3.8 + random() * 11.6) * unit;
      pebble(ctx, cx + Math.cos(angle) * rx * radial, cy + Math.sin(angle) * ry * radial,
        size, size * (0.40 + random() * 0.32), angle + 1.24, stoneColors[i % stoneColors.length], false);
    }
  }
  paintReeds(ctx, cx - rx * 0.79, cy - ry * 0.63, 58 * unit, -0.36, 165);
  paintReeds(ctx, cx - rx * 0.64, cy - ry * 0.8, 39 * unit, 0.12, 855);
  paintReeds(ctx, cx + rx * 0.74, cy + ry * 0.79, 69 * unit, 0.66, 583);
  paintReeds(ctx, cx + rx * 0.54, cy + ry * 0.91, 43 * unit, 0.39, 197);
  paintReeds(ctx, cx - rx * 0.81, cy + ry * 0.62, 34 * unit, -0.58, 384);

  paintLily(ctx, cx - rx * 0.71, cy - ry * 0.56, 29 * unit, 0.38, false);
  paintLily(ctx, cx - rx * 0.44, cy - ry * 0.73, 18 * unit, -0.57, true);
  paintLily(ctx, cx - rx * 0.64, cy - ry * 0.72, 25 * unit, -0.53, false);
  paintBlossom(ctx, cx - rx * 0.64, cy - ry * 0.73, 20 * unit);
  paintLily(ctx, cx + rx * 0.62, cy + ry * 0.66, 32 * unit, 2.53, false);
  paintLily(ctx, cx + rx * 0.79, cy + ry * 0.4, 17 * unit, 1.37, true);
  paintLily(ctx, cx + rx * 0.78, cy + ry * 0.59, 22 * unit, 2.8, false);
  paintLily(ctx, cx - rx * 0.83, cy + ry * 0.38, 14 * unit, 0.17, true);
}

function paintPond(ctx: Paint, pond: Pond) {
  ctx.save();
  paintLand(ctx, pond);
  paintWater(ctx, pond);
  paintShore(ctx, pond);
  ctx.restore();
}

function paintPondFallback(ctx: Paint, pond: Pond) {
  const { w, h, cx, cy, rx, ry, unit } = pond;
  ctx.save();
  ctx.fillStyle = "#203839";
  ctx.fillRect(0, 0, w, h);
  ellipse(ctx, cx, cy, rx + 11 * unit, ry + 10 * unit);
  ctx.fillStyle = "#426861";
  ctx.fill();
  ellipse(ctx, cx, cy, rx, ry);
  ctx.fillStyle = "#267775";
  ctx.fill();
  ctx.lineWidth = 1.5 * unit;
  ctx.strokeStyle = "#b7d3acb5";
  ctx.stroke();
  ctx.restore();
}

function paintSurface(ctx: Paint, pond: Pond, time: number) {
  const { cx, cy, rx, ry, unit } = pond;
  ctx.save();
  ellipse(ctx, cx, cy, rx, ry);
  ctx.clip();
  ctx.lineCap = "round";
  for (let i = 0; i < 19; i++) {
    const angle = i * 2.399963;
    const distance = Math.sqrt((i + 1) / 21);
    const phase = time * (0.35 + i % 3 * 0.08) + i * 1.8;
    const x = cx + Math.cos(angle) * rx * distance + Math.sin(phase) * 6 * unit;
    const y = cy + Math.sin(angle) * ry * distance + Math.cos(phase) * 3 * unit;
    const span = (8 + i % 5 * 5) * unit;
    const glow = 0.10 + (1 + Math.sin(phase)) * 0.07;
    ctx.strokeStyle = `rgba(208,242,207,${glow})`;
    ctx.lineWidth = unit;
    ctx.beginPath();
    ctx.moveTo(x - span, y);
    ctx.quadraticCurveTo(x - span * 0.2, y - 4 * unit, x + span, y - unit);
    ctx.stroke();
    if (i % 3 !== 0) continue;
    ctx.strokeStyle = `rgba(192,230,205,${glow * 0.62})`;
    ctx.beginPath();
    ctx.moveTo(x - span * 0.61, y + 4 * unit);
    ctx.quadraticCurveTo(x, y + unit, x + span * 0.45, y + 2 * unit);
    ctx.stroke();
  }
  ctx.restore();
}

const tadpoleColors = [
  { tail: "#92baa1d1", belly: "#a9c79a", crown: "#385957" },
  { tail: "#b1bc8fcc", belly: "#c2c58e", crown: "#515840" },
  { tail: "#8fbfaeaf", belly: "#8bc1ac", crown: "#305a56" },
];

function paintTadpole(ctx: Paint, t: TadpolePose, index: number) {
  const paint = tadpoleColors[index % tadpoleColors.length];
  const speed = Math.hypot(t.vx, t.vy);
  const swing = Math.sin(t.tail) * 2.8;
  const middle = Math.sin(t.tail - 1.48);
  ctx.save();
  ctx.translate(t.x, t.y);
  ctx.rotate(Math.atan2(t.vy, t.vx));

  if (speed > 16) {
    ctx.lineCap = "round";
    ctx.lineWidth = 0.8;
    ctx.strokeStyle = `rgba(218,245,206,${Math.min((speed - 16) * 0.009, 0.48)})`;
    ctx.beginPath();
    ctx.moveTo(-9, -3.6);
    ctx.quadraticCurveTo(-14.3, -4.2, -18, -6.5);
    ctx.moveTo(-9, 3.6);
    ctx.quadraticCurveTo(-14, 4.3, -16.5, 5.9);
    ctx.stroke();
  }

  ellipse(ctx, -0.55, 1.5, 5.9, 4.45);
  ctx.fillStyle = "#0b34456b";
  ctx.fill();

  ctx.beginPath();
  ctx.moveTo(-2.5, -1.6);
  ctx.bezierCurveTo(-6, middle * 2.4 - 1.9, -10.2, swing - 2.6, -14.7, swing);
  ctx.bezierCurveTo(-11.1, swing + 1.1, -8.2, middle * 2.4 + 2.4, -4.2, 2);
  ctx.quadraticCurveTo(-2.9, 1.5, -2.5, -1.6);
  ctx.fillStyle = paint.tail;
  ctx.fill();

  ctx.beginPath();
  ctx.moveTo(-2, 0.2);
  ctx.bezierCurveTo(-6, middle * 1.8, -10, swing * 0.4, -14, swing);
  ctx.strokeStyle = "#305a54bd";
  ctx.lineWidth = 0.85;
  ctx.stroke();

  const body = ctx.createLinearGradient(-1, -4, 0.6, 4);
  body.addColorStop(0, paint.belly);
  body.addColorStop(0.39, paint.crown);
  body.addColorStop(1, "#13383e");
  ellipse(ctx, 0, 0, 5, 3.7);
  ctx.fillStyle = body;
  ctx.fill();
  ctx.strokeStyle = "#112f38";
  ctx.lineWidth = 0.65;
  ctx.stroke();

  ctx.beginPath();
  ctx.moveTo(-2.6, -2.14);
  ctx.quadraticCurveTo(-0.75, -3.37, 1.4, -2.68);
  ctx.lineWidth = 0.5;
  ctx.strokeStyle = "#e1e7adbc";
  ctx.stroke();
  ellipse(ctx, 2.36, -1.53, 1.07, 1.02);
  ctx.fillStyle = "#e9dda4";
  ctx.fill();
  ellipse(ctx, 2.65, -1.61, 0.53, 0.58);
  ctx.fillStyle = "#102f39";
  ctx.fill();
  ellipse(ctx, 2.52, -1.83, 0.2, 0.23);
  ctx.fillStyle = "#ffebc0";
  ctx.fill();
  ellipse(ctx, 2.3, 1.95, 0.54, 0.46);
  ctx.fillStyle = "#c2c587ae";
  ctx.fill();
  ctx.restore();
}

export function createTadpoleArt() {
  let backdrop: HTMLCanvasElement | null | undefined;
  let size: Pond | undefined;
  const motionPreference = globalThis.matchMedia?.("(prefers-reduced-motion: reduce)");

  return {
    draw(ctx: Paint, w: number, h: number, tadpoles: readonly TadpolePose[], time: number) {
      if (w <= 0 || h <= 0) return;
      if (size?.w !== w || size.h !== h) {
        size = {
          w, h, cx: w * 0.5, cy: h * 0.5, rx: w * 0.42, ry: h * 0.38,
          unit: Math.max(0.38, Math.min(1.65, Math.min(w, h) / 485)),
        };
        backdrop = undefined;
        if (typeof document !== "undefined") {
          const canvas = document.createElement("canvas");
          const scale = Math.min(1.5, globalThis.devicePixelRatio || 1);
          const width = Math.ceil(w * scale);
          const height = Math.ceil(h * scale);
          if (width * height > 2_000_000 || Math.max(width, height) > 2048) {
            const boundedScale = Math.min(scale, Math.sqrt(2_000_000 / (w * h)), 2048 / Math.max(w, h));
            canvas.width = Math.max(1, Math.floor(w * boundedScale));
            canvas.height = Math.max(1, Math.floor(h * boundedScale));
          } else {
            canvas.width = width;
            canvas.height = height;
          }
          const paint = canvas.getContext("2d");
          backdrop = paint ? canvas : null;
          if (paint) {
            paint.scale(canvas.width / w, canvas.height / h);
            paintPond(paint, size);
          }
        }
      }
      if (backdrop) ctx.drawImage(backdrop, 0, 0, w, h);
      else if (backdrop === null) paintPondFallback(ctx, size);
      else paintPond(ctx, size);
      paintSurface(ctx, size, motionPreference?.matches ? 0 : time);
      tadpoles.forEach((tadpole, index) => paintTadpole(ctx, tadpole, index));
    },
  };
}
