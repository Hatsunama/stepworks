import { mulberry32 } from "../engine/draw.ts";
import { linear, matte, motionPreference, oval, plate, polygon, radial, type Paint } from "./originalsACanvas.ts";
import { polishedBall } from "./originalsASolids.ts";

function frond(ctx: Paint, x: number, y: number, size: number, angle: number, colors: readonly [string, string]) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(angle);
  ctx.scale(size, size);
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.quadraticCurveTo(-0.29, -0.64, 0.09, -1);
  ctx.lineWidth = 0.013;
  ctx.strokeStyle = colors[0];
  ctx.stroke();
  for (let i = 1; i < 8; i++) {
    const y = -i / 8;
    const x = y * (y + 0.88) * 0.64;
    const span = Math.sin(i / 8 * Math.PI) * 0.29;
    for (const direction of [-1, 1]) {
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.bezierCurveTo(x + direction * span * 0.2, y - 0.17, x + direction * span * 0.72, y - 0.18, x + direction * span, y - 0.13);
      ctx.bezierCurveTo(x + direction * span * 0.7, y - 0.018, x + direction * span * 0.31, y + 0.012, x, y);
      ctx.fillStyle = direction < 0 ? colors[1] : colors[0];
      ctx.fill();
    }
  }
  ctx.restore();
}

function huntBackdrop(ctx: Paint, w: number, h: number) {
  const u = Math.min(w, h);
  const cx = w / 2;
  const cy = h / 2;
  ctx.fillStyle = radial(ctx, cx * 0.89, cy * 0.9, cx, cy, Math.max(w, h) * 0.72,
    [[0, "#63563f"], [0.28, "#3e5247"], [0.57, "#244040"], [1, "#132a36"]]);
  ctx.fillRect(0, 0, w, h);
  const rng = mulberry32(77318);
  for (let i = 0; i < 27; i++) {
    const angle = i * 2.399963;
    const x = cx + Math.cos(angle) * w * (0.45 + rng() * 0.12);
    const y = cy + Math.sin(angle) * h * (0.45 + rng() * 0.12);
    const dx = (cx - x) * (0.22 + rng() * 0.21);
    const dy = (cy - y) * (0.22 + rng() * 0.21);
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.bezierCurveTo(x + dx * 0.31 + dy * 0.3, y + dy * 0.16, x + dx * 0.88 - dy * 0.2, y + dy * 1.1, x + dx, y + dy);
    ctx.lineWidth = 8 + 13 * rng();
    ctx.strokeStyle = "#182e3296";
    ctx.lineCap = "round";
    ctx.stroke();
    ctx.lineWidth = 1.4;
    ctx.strokeStyle = "#8d8d615e";
    ctx.stroke();
    frond(ctx, x + dx * 0.72, y + dy * 0.72, u * (0.082 + rng() * 0.12), angle - Math.PI / 2,
      ["#61847485", "#486e6896"]);
  }
  for (let i = 0; i < 175; i++) {
    const x = rng() * w;
    const y = rng() * h;
    const r = 0.5 + rng() * 2.8;
    oval(ctx, x, y, r * 1.6, r, i * 2.4);
    ctx.fillStyle = i % 4 ? "#ac9b7142" : "#101f2c90";
    ctx.fill();
  }
  for (let i = 0; i < 4; i++) {
    oval(ctx, cx, cy, u * (0.065 + i * 0.033), u * (0.055 + i * 0.029));
    ctx.strokeStyle = i ? "#bd986732" : "#e1ba7783";
    ctx.lineWidth = 0.9;
    ctx.stroke();
  }
}

function seedLantern(ctx: Paint, x: number, y: number, warmth: number, stress: number) {
  ctx.save();
  ctx.translate(x, y);
  ctx.fillStyle = radial(ctx, 0, -2, 0, 0, 38 + warmth * 22,
    [[0, "#fdd885b2"], [0.38, "#ffd77b40"], [0.72, "#f1a46119"], [1, "#eeaa6100"]]);
  ctx.fillRect(-61, -61, 122, 122);
  oval(ctx, 0, 8, 19, 9);
  ctx.fillStyle = "#1d312bb8";
  ctx.fill();
  ctx.strokeStyle = "#d2b184";
  ctx.lineWidth = 1.1;
  ctx.stroke();
  const fruit = linear(ctx, -9, -15, 11, 12, [
    [0, "#fff3bf"], [0.34, "#efbe73"], [0.69, stress > 0.45 ? "#c57766" : "#d8a361"], [1, "#835644"],
  ]);
  ctx.beginPath();
  ctx.moveTo(2, -18);
  ctx.bezierCurveTo(14, -14, 17, 0, 11, 8);
  ctx.bezierCurveTo(5, 17, -13, 12, -13, 3);
  ctx.bezierCurveTo(-15, -5, -6, -12, 2, -18);
  ctx.fillStyle = fruit;
  ctx.fill();
  ctx.strokeStyle = "#ffdd91";
  ctx.stroke();
  ctx.beginPath();
  for (const dx of [-6, 0, 6]) {
    ctx.moveTo(2, -15);
    ctx.quadraticCurveTo(dx * 2 - 2, -2, dx, 10);
  }
  ctx.strokeStyle = "#8d5f4c9c";
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(2, -15);
  ctx.quadraticCurveTo(2, -26, 14, -25);
  ctx.quadraticCurveTo(12, -17, 2, -15);
  ctx.fillStyle = "#9ba976";
  ctx.fill();
  ctx.strokeStyle = "#e3c68f";
  ctx.stroke();
  ctx.restore();
}

function hunter(ctx: Paint, x: number, y: number, direction: number, gait: number, alert: number) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(direction);
  oval(ctx, -1, 4, 24, 12);
  ctx.fillStyle = "#101d2ca0";
  ctx.fill();
  for (const side of [-1, 1]) {
    for (let i = 0; i < 3; i++) {
      const foot = Math.sin(gait + i * 1.8 + side * 0.9) * 4;
      const p = -13 + i * 8;
      ctx.beginPath();
      ctx.moveTo(p, side * 3);
      ctx.quadraticCurveTo(p + 3, side * 9, p - 3 + foot, side * (13 + i));
      ctx.strokeStyle = "#ac8d83";
      ctx.lineWidth = 1.45;
      ctx.stroke();
    }
  }
  ctx.beginPath();
  ctx.moveTo(-10, -3);
  ctx.bezierCurveTo(-20, -10, -28, -5, -30, 1);
  ctx.bezierCurveTo(-23, -1, -21, 8, -11, 6);
  ctx.fillStyle = "#a97779";
  ctx.fill();
  ctx.strokeStyle = "#dba696";
  ctx.lineWidth = 0.8;
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(-17, 0);
  ctx.bezierCurveTo(-16, -12, 2, -14, 10, -6);
  ctx.bezierCurveTo(19, -2, 19, 5, 9, 10);
  ctx.bezierCurveTo(-2, 14, -17, 10, -17, 0);
  ctx.fillStyle = linear(ctx, -4, -10, 0, 11, [[0, "#e5a084"], [0.41, "#ac666c"], [1, "#593754"]]);
  ctx.fill();
  ctx.strokeStyle = "#ebaf9c";
  ctx.stroke();
  for (const side of [-1, 1]) {
    ctx.beginPath();
    ctx.moveTo(6, side * 3);
    ctx.quadraticCurveTo(4, side * 11, -1 - 5 * alert, side * (16 + alert * 3));
    ctx.quadraticCurveTo(-3, side * 9, 1, side * 4);
    ctx.fillStyle = "#dc8f81";
    ctx.fill();
    ctx.strokeStyle = "#fac7a4";
    ctx.stroke();
    oval(ctx, 11, side * 4.5, 2.2, 1.55, side * 0.24);
    ctx.fillStyle = "#f9dd99";
    ctx.fill();
    oval(ctx, 11.7, side * 4.5, 0.76, 0.84);
    ctx.fillStyle = "#3d2838";
    ctx.fill();
  }
  oval(ctx, 16.9, 0, 2, 1.6);
  ctx.fillStyle = "#412c39";
  ctx.fill();
  ctx.restore();
}

export function createHuntArt() {
  const backdrop = plate(huntBackdrop, matte("#314943"));
  const preference = motionPreference();
  let priorX: number | undefined;
  let priorY: number | undefined;
  let direction = 0;
  let width = 0;
  let height = 0;
  return (
    ctx: Paint, w: number, h: number, cols: number, rows: number,
    sample: (x: number, y: number) => number, sx: number, sy: number, hx: number, hy: number, stress: number, time: number,
  ) => {
    if (w <= 0 || h <= 0) return;
    ctx.save();
    backdrop(ctx, w, h);
    const cw = w / cols;
    const ch = h / rows;
    const radius = Math.max(cw, ch) * 0.92;
    for (let row = 0; row < rows; row++) {
      for (let col = 0; col < cols; col++) {
        const x = (col + 0.5) * cw;
        const y = (row + 0.5) * ch;
        const heat = sample(x, y);
        if (heat < 0.05) continue;
        ctx.fillStyle = radial(ctx, x, y, x, y, radius, [[0, `rgba(244,153,106,${heat * 0.36})`], [1, "#f9986500"]]);
        ctx.fillRect(x - radius, y - radius, 2 * radius, 2 * radius);
      }
    }
    const dx = hx - (priorX ?? hx);
    const dy = hy - (priorY ?? hy);
    if (w !== width || h !== height || priorX === undefined || Math.hypot(dx, dy) > 30) {
      direction = Math.atan2(sy - hy, sx - hx);
      width = w;
      height = h;
    } else if (Math.hypot(dx, dy) > 0.01) {
      direction = Math.atan2(dy, dx);
    }
    priorX = hx;
    priorY = hy;
    seedLantern(ctx, sx, sy, sample(sx, sy), stress);
    const alert = Math.max(0, 1 - Math.hypot(sx - hx, sy - hy) / 95);
    hunter(ctx, hx, hy, direction, preference?.matches ? 0 : time * (14 + alert * 5), alert);
    ctx.restore();
  };
}

const organTones = ["#71bcc2", "#79c6ae", "#b4ca8b", "#cca383", "#c89ac4"];

function organBackdrop(ctx: Paint, w: number, h: number) {
  ctx.fillStyle = linear(ctx, 0, 0, w * 0.8, h, [[0, "#314d5d"], [0.37, "#2d4e57"], [0.7, "#364b58"], [1, "#363449"]]);
  ctx.fillRect(0, 0, w, h);
  for (let band = 0; band < 5; band++) {
    const y = h * (0.16 + band * 0.183);
    ctx.beginPath();
    ctx.moveTo(0, y - h * 0.11);
    ctx.bezierCurveTo(w * 0.41, y - h * 0.21, w * 0.51, y + h * 0.135, w, y - h * 0.02);
    ctx.lineTo(w, y + h * 0.105);
    ctx.bezierCurveTo(w * 0.65, y + h * 0.27, w * 0.34, y - h * 0.075, 0, y + h * 0.055);
    ctx.closePath();
    ctx.fillStyle = linear(ctx, 0, y - h * 0.17, w, y + h * 0.14,
      [[0, organTones[band] + "27"], [0.54, organTones[band] + "08"], [1, organTones[band] + "31"]]);
    ctx.fill();
    for (let i = 0; i < 7; i++) {
      const shift = i * h * 0.023;
      ctx.beginPath();
      ctx.moveTo(0, y - h * 0.1 + shift);
      ctx.bezierCurveTo(w * 0.38, y - h * 0.2 + shift, w * 0.59, y + h * 0.134 + shift, w, y - h * 0.025 + shift);
      ctx.lineWidth = i === 3 ? 1.3 : 0.65;
      ctx.strokeStyle = organTones[band] + (i === 3 ? "77" : "30");
      ctx.stroke();
    }
  }
  const rng = mulberry32(32314);
  for (let i = 0; i < 70; i++) {
    const x = rng() * w;
    const y = rng() * h;
    const r = 1.2 + rng() * 2;
    oval(ctx, x, y, r * 1.35, r, -0.4);
    ctx.strokeStyle = "#d3d8b870";
    ctx.lineWidth = 0.75;
    ctx.stroke();
  }
}

function contours(ctx: Paint, w: number, h: number, cols: number, rows: number, heights: Float32Array) {
  const cw = w / cols;
  const ch = h / rows;
  const levels = [0.14, 0.30, 0.47, 0.64, 0.83];
  const edges = [[0, 1], [1, 2], [2, 3], [3, 0]] as const;
  for (const [levelIndex, level] of levels.entries()) {
    ctx.beginPath();
    for (let y = 0; y < rows - 1; y++) {
      for (let x = 0; x < cols - 1; x++) {
        const i = y * cols + x;
        const v = [heights[i], heights[i + 1], heights[i + 1 + cols], heights[i + cols]];
        if (v.every(value => value < level) || v.every(value => value >= level)) continue;
        const point = [[x + 0.5, y + 0.5], [x + 1.5, y + 0.5], [x + 1.5, y + 1.5], [x + 0.5, y + 1.5]];
        const crossings: [number, number][] = [];
        for (const [a, b] of edges) {
          if ((v[a] < level) === (v[b] < level)) continue;
          const f = (level - v[a]) / (v[b] - v[a]);
          crossings.push([(point[a][0] + (point[b][0] - point[a][0]) * f) * cw, (point[a][1] + (point[b][1] - point[a][1]) * f) * ch]);
        }
        for (let j = 0; j + 1 < crossings.length; j += 2) {
          ctx.moveTo(...crossings[j]);
          ctx.lineTo(...crossings[j + 1]);
        }
      }
    }
    ctx.lineWidth = 1 + level * 1.3;
    ctx.strokeStyle = organTones[levelIndex] + "bc";
    ctx.stroke();
  }
}

export function createOrganArt() {
  const backdrop = plate(organBackdrop, matte("#354e58"));
  const preference = motionPreference();
  let noteCell = -1;
  let noteTime = 0;
  return (ctx: Paint, w: number, h: number, cols: number, rows: number, heights: Float32Array, mx: number, my: number, cell: number, time: number) => {
    if (w <= 0 || h <= 0) return;
    ctx.save();
    backdrop(ctx, w, h);
    const cw = w / cols;
    const ch = h / rows;
    for (let i = 0; i < heights.length; i++) {
      const value = heights[i];
      if (value < 0.015) continue;
      const x = (i % cols + 0.5) * cw;
      const y = (Math.floor(i / cols) + 0.5) * ch;
      const tone = organTones[i % organTones.length];
      const radius = Math.max(cw, ch) * 0.84;
      ctx.globalAlpha = 0.5 + value * 0.5;
      ctx.fillStyle = radial(ctx, x, y, x, y, radius, [[0, tone + "ba"], [0.55, tone + "36"], [1, tone + "00"]]);
      ctx.fillRect(x - cw / 2, y - ch / 2, cw, ch);
    }
    ctx.globalAlpha = 1;
    contours(ctx, w, h, cols, rows, heights);
    if (cell !== noteCell || time < noteTime) {
      noteCell = cell;
      noteTime = time;
    }
    const age = time - noteTime;
    if (cell >= 0 && (preference?.matches || age < 0.58)) {
      const x = (cell % cols + 0.5) * cw;
      const y = (Math.floor(cell / cols) + 0.5) * ch;
      const phase = preference?.matches ? 0 : age;
      for (let i = 0; i < 2; i++) {
        oval(ctx, x, y, (0.31 + phase + i * 0.17) * cw, (0.31 + phase + i * 0.17) * ch);
        ctx.globalAlpha = (1 - phase / 0.58) * (i ? 0.42 : 0.79);
        ctx.strokeStyle = organTones[cell % organTones.length];
        ctx.lineWidth = 1.4;
        ctx.stroke();
      }
      ctx.globalAlpha = 1;
    }
    polishedBall(ctx, mx, my, 10, "#fff3d7", "#daf0c7", "#2f7786");
    ctx.restore();
  };
}

function sporeBackdrop(ctx: Paint, w: number, h: number) {
  const u = Math.min(w, h);
  const cx = w / 2;
  const cy = h / 2;
  ctx.fillStyle = radial(ctx, w * 0.42, h * 0.4, cx, cy, Math.max(w, h) * 0.77,
    [[0, "#63554a"], [0.49, "#4e4545"], [0.76, "#383942"], [1, "#252830"]]);
  ctx.fillRect(0, 0, w, h);
  const rng = mulberry32(31370);
  for (let i = 0; i < 30; i++) {
    const angle = i * 2.399963;
    const x = cx + Math.cos(angle) * w * (0.46 + 0.12 * rng());
    const y = cy + Math.sin(angle) * h * (0.44 + 0.13 * rng());
    const dx = (cx - x) * (0.09 + rng() * 0.27);
    const dy = (cy - y) * (0.09 + rng() * 0.27);
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.bezierCurveTo(x + dx * 0.41 - dy * 0.4, y + dy * 0.41, x + dx - dy * 0.12, y + dy * 0.61, x + dx, y + dy);
    ctx.lineWidth = 1 + rng() * 3;
    ctx.strokeStyle = i % 3 ? "#9b746758" : "#d5a77c64";
    ctx.stroke();
    for (let j = 1; j < 4; j++) {
      const tx = x + dx * (j * 0.18 + rng() * 0.13);
      const ty = y + dy * (j * 0.18 + rng() * 0.13);
      frond(ctx, tx, ty, (0.048 + rng() * 0.052) * u, angle - 1.65, ["#96916d9e", "#514f4a"]);
    }
  }
  for (let i = 0; i < 270; i++) {
    const x = rng() * w;
    const y = rng() * h;
    const r = 0.4 + rng() * 2.4;
    oval(ctx, x, y, r * 1.45, r * 0.5, rng() * 5);
    ctx.fillStyle = i % 4 ? "#a18b7058" : "#382b3abd";
    ctx.fill();
  }
}

const healthyColonies = ["#a7c98b", "#b8ce89", "#86b79c", "#b4b980"];
const crowdedColonies = ["#d19a73", "#ce8f80", "#ca9b69", "#af797d"];

function colony(ctx: Paint, x: number, y: number, cw: number, ch: number, amount: number, index: number, crowded: boolean) {
  const pigment = (crowded ? crowdedColonies : healthyColonies)[index % 4];
  const rx = cw * (0.27 + amount * 0.31);
  const ry = ch * (0.23 + amount * 0.23);
  ctx.globalAlpha = amount;
  ctx.fillStyle = pigment;
  ctx.beginPath();
  ctx.moveTo(x - rx, y - ry * 0.08);
  ctx.bezierCurveTo(x - rx * 0.85, y - ry * 0.91, x - rx * 0.19, y - ry * 1.25, x + rx * 0.2, y - ry * 0.89);
  ctx.bezierCurveTo(x + rx * 0.83, y - ry, x + rx * 1.16, y - ry * 0.14, x + rx, y + ry * 0.28);
  ctx.bezierCurveTo(x + rx * 0.68, y + ry * 1.04, x - rx * 0.3, y + ry * 1.18, x - rx, y - ry * 0.08);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = crowded ? "#6a49538c" : "#4d71618c";
  ctx.lineWidth = 0.9;
  ctx.stroke();
  if (amount < 0.45) return;
  ctx.beginPath();
  ctx.moveTo(x - rx * 0.68, y + ry * 0.12);
  ctx.quadraticCurveTo(x + rx * 0.28, y + ry * 0.34, x + rx * 0.61, y - ry * 0.44);
  ctx.moveTo(x - rx * 0.2, y + ry * 0.12);
  ctx.quadraticCurveTo(x - rx * 0.29, y - ry * 0.5, x - rx * 0.07, y - ry * 0.57);
  ctx.strokeStyle = "#5c6b5598";
  ctx.stroke();
  if (index % 8 < 3) {
    oval(ctx, x + rx * 0.18, y - ry * 0.38, rx * 0.22, ry * 0.19);
    ctx.fillStyle = "#fff1beac";
    ctx.fill();
  }
}

export function createSporeArt() {
  const backdrop = plate(sporeBackdrop, matte("#534a48"));
  return (ctx: Paint, w: number, h: number, cols: number, rows: number, plot: Float32Array, coverage: number, choked: boolean) => {
    if (w <= 0 || h <= 0) return;
    ctx.save();
    backdrop(ctx, w, h);
    const cw = w / cols;
    const ch = h / rows;
    ctx.beginPath();
    for (let i = 0; i < plot.length; i++) {
      if (plot[i] < 0.15) continue;
      const col = i % cols;
      const row = Math.floor(i / cols);
      const x = (col + 0.5) * cw;
      const y = (row + 0.5) * ch;
      if (col + 1 < cols && plot[i + 1] > 0.15) {
        ctx.moveTo(x, y);
        ctx.quadraticCurveTo(x + cw * 0.41, y + (i % 2 ? 1 : -1) * ch * 0.25, x + cw, y);
      }
      if (row + 1 < rows && plot[i + cols] > 0.15) {
        ctx.moveTo(x, y);
        ctx.quadraticCurveTo(x + (i % 2 ? 1 : -1) * cw * 0.23, y + ch * 0.44, x, y + ch);
      }
    }
    ctx.strokeStyle = coverage > 0.55 ? "#d29a7873" : "#a9cf8f82";
    ctx.lineWidth = Math.max(0.75, Math.min(cw, ch) * 0.115);
    ctx.stroke();
    for (let i = 0; i < plot.length; i++) {
      if (plot[i] < 0.07) continue;
      colony(ctx, (i % cols + 0.5) * cw, (Math.floor(i / cols) + 0.5) * ch, cw, ch, plot[i], i, coverage > 0.55);
    }
    ctx.globalAlpha = 1;
    const gaugeWidth = Math.min(154, w * 0.36);
    const gaugeHeight = 5;
    const x = (w - gaugeWidth) * 0.5;
    const y = h - 15;
    ctx.lineCap = "round";
    ctx.lineWidth = gaugeHeight;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x + gaugeWidth, y);
    ctx.strokeStyle = "#252a31c7";
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(x + gaugeWidth * 0.18, y);
    ctx.lineTo(x + gaugeWidth * 0.55, y);
    ctx.strokeStyle = "#c2d398a3";
    ctx.stroke();
    const pointer = x + Math.max(choked ? 0.78 : 0, coverage) * gaugeWidth;
    polygon(ctx, [[pointer, y - 4], [pointer + 3.5, y], [pointer, y + 4], [pointer - 3.5, y]],
      choked || coverage > 0.55 ? "#ffbd9a" : "#fff0c5");
    ctx.restore();
  };
}
