import { mulberry32 } from "../engine/draw.ts";
import { linear, matte, motionPreference, oval, plate, polygon, radial, type Paint } from "./originalsACanvas.ts";

function arch(ctx: Paint, x: number, y: number, w: number, h: number) {
  ctx.beginPath();
  ctx.moveTo(x, y + h);
  ctx.lineTo(x, y + w * 0.49);
  ctx.bezierCurveTo(x, y - w * 0.18, x + w, y - w * 0.18, x + w, y + w * 0.49);
  ctx.lineTo(x + w, y + h);
  ctx.closePath();
}

function greenhouse(ctx: Paint, w: number, h: number) {
  ctx.save();
  ctx.scale(w / 960, h / 600);
  ctx.fillStyle = linear(ctx, 0, 0, 960, 600, [[0, "#243740"], [0.45, "#816358"], [0.75, "#544957"], [1, "#242f41"]]);
  ctx.fillRect(0, 0, 960, 600);
  ctx.fillStyle = linear(ctx, 0, 411, 0, 600, [[0, "#574640"], [1, "#282c38"]]);
  ctx.fillRect(0, 411, 960, 189);
  for (let i = -5; i <= 5; i++) {
    ctx.beginPath();
    ctx.moveTo(480 + i * 28, 411);
    ctx.lineTo(480 + i * 145, 600);
    ctx.lineWidth = 2;
    ctx.strokeStyle = "#dbaf7855";
    ctx.stroke();
  }
  for (let i = 0; i < 15; i++) {
    const x = 35 + i * 62;
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.quadraticCurveTo(x + 17, 168, x - 13, 414);
    ctx.strokeStyle = i % 2 ? "#c9997e2e" : "#322e3b76";
    ctx.lineWidth = i % 3 ? 2 : 5;
    ctx.stroke();
  }
  arch(ctx, 269, 38, 424, 388);
  ctx.fillStyle = "#362f39";
  ctx.fill();
  arch(ctx, 288, 53, 385, 353);
  ctx.fillStyle = linear(ctx, 288, 53, 636, 418, [[0, "#75a6a2"], [0.42, "#acc4a0"], [0.69, "#edc997"], [1, "#91837d"]]);
  ctx.fill();
  ctx.strokeStyle = "#d2a682";
  ctx.lineWidth = 5;
  ctx.stroke();
  ctx.save();
  ctx.clip();
  ctx.fillStyle = radial(ctx, 402, 150, 410, 153, 236, [[0, "#fff4bfef"], [0.29, "#ffda986e"], [1, "#ffe0a500"]]);
  ctx.fillRect(285, 37, 414, 385);
  const hills: readonly [number, string][] = [[335, "#79918e"], [369, "#5c7974"], [403, "#416963"]];
  for (const [y, color] of hills) {
    ctx.beginPath();
    ctx.moveTo(277, y);
    ctx.bezierCurveTo(374, y - 93, 427, y - 15, 496, y - 62);
    ctx.bezierCurveTo(553, y - 102, 630, y - 28, 705, y - 41);
    ctx.lineTo(705, 438);
    ctx.lineTo(277, 438);
    ctx.closePath();
    ctx.fillStyle = color;
    ctx.fill();
  }
  for (const x of [385, 481, 578]) {
    ctx.fillStyle = "#4c595a";
    ctx.fillRect(x - 2, 28, 5, 411);
    ctx.fillStyle = "#f1cc9a9d";
    ctx.fillRect(x + 3, 30, 2, 400);
  }
  for (const y of [165, 273, 373]) {
    ctx.fillStyle = "#4c595a";
    ctx.fillRect(280, y, 407, 5);
    ctx.fillStyle = "#f1cc9a9d";
    ctx.fillRect(280, y + 5, 408, 2);
  }
  ctx.restore();
  ctx.fillStyle = "#302b35";
  ctx.fillRect(247, 410, 466, 15);
  ctx.fillStyle = "#b58b73";
  ctx.fillRect(247, 409, 466, 4);

  orchid(ctx, 499, 494, 1);
  orchid(ctx, 148, 485, 0.77);
  orchid(ctx, 792, 494, 0.71);
  orchid(ctx, 76, 608, 1.06);
  orchid(ctx, 899, 617, 1.14);

  // Muted botanical and joinery details keep the space legible behind the haze.
  ctx.fillStyle = linear(ctx, 0, 526, 960, 585, [[0, "#865d59"], [0.35, "#704e49"], [1, "#433744"]]);
  ctx.fillRect(0, 542, 960, 58);
  ctx.fillStyle = "#b786698c";
  ctx.fillRect(0, 543, 960, 4);
  ctx.fillStyle = "#3e3144";
  ctx.fillRect(0, 579, 960, 8);
  const rng = mulberry32(23532);
  for (let i = 0; i < 34; i++) {
    const x = rng() * 960;
    const y = 550 + rng() * 24;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.quadraticCurveTo(x + 14, y - 1, x + 21 + rng() * 52, y + 0.5);
    ctx.lineWidth = 0.8;
    ctx.strokeStyle = "#d4937859";
    ctx.stroke();
  }
  paintMoth(ctx, 485, 238);
  paintMoth(ctx, 566, 181, 0.32);
  ctx.restore();
}

function orchid(ctx: Paint, x: number, y: number, size: number) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(size, size);
  const rng = mulberry32(9692 + x);
  for (let i = 0; i < 15; i++) {
    const tx = (i - 7) * 16 + (rng() - 0.5) * 15;
    const ty = -46 - rng() * 115;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.bezierCurveTo(tx * 0.75, ty * 0.19, tx * 0.53 - 22, ty * 0.86, tx, ty);
    ctx.bezierCurveTo(tx * 1.15, ty * 0.78, tx * 1.19, ty * 0.33, 0, 0);
    ctx.fillStyle = linear(ctx, 0, 0, tx, ty, [[0, "#3a4f49"], [0.56, "#608265"], [1, i % 3 ? "#8ca976" : "#a6a57b"]]);
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.quadraticCurveTo(tx * 0.51, ty * 0.29, tx, ty);
    ctx.strokeStyle = "#c5c18e8c";
    ctx.lineWidth = 1;
    ctx.stroke();
  }
  for (const [tx, ty] of [[-56, -182], [41, -149], [69, -181]]) {
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.quadraticCurveTo(tx * 0.85, ty * 0.77, tx, ty);
    ctx.strokeStyle = "#778d65";
    ctx.lineWidth = 2.4;
    ctx.stroke();
    for (let i = 0; i < 6; i++) {
      ctx.save();
      ctx.translate(tx, ty);
      ctx.rotate(i * Math.PI / 3 + tx * 0.14);
      ctx.beginPath();
      ctx.moveTo(0, 4);
      ctx.bezierCurveTo(-16, -2, -12, -19, -1, -25);
      ctx.bezierCurveTo(11, -21, 16, -3, 0, 4);
      ctx.fillStyle = linear(ctx, 0, 4, 1, -25, [[0, "#9c5e76"], [0.46, "#c98f9f"], [1, "#e9b7b3"]]);
      ctx.fill();
      ctx.strokeStyle = "#f3c1b68a";
      ctx.lineWidth = 0.7;
      ctx.stroke();
      ctx.restore();
    }
    oval(ctx, tx, ty, 4.4, 4.2);
    ctx.fillStyle = "#ffc984";
    ctx.fill();
  }
  oval(ctx, 4, 57, 49, 13);
  ctx.fillStyle = "#2a2634a5";
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(-39, -2);
  ctx.quadraticCurveTo(-34, 24, -25, 55);
  ctx.quadraticCurveTo(0, 62, 25, 55);
  ctx.quadraticCurveTo(35, 19, 39, -2);
  ctx.closePath();
  ctx.fillStyle = linear(ctx, -39, 0, 39, 46, [[0, "#d49a77"], [0.42, "#a96d62"], [1, "#633f4a"]]);
  ctx.fill();
  oval(ctx, 0, -2, 39, 8);
  ctx.fillStyle = "#52413e";
  ctx.fill();
  ctx.lineWidth = 3;
  ctx.strokeStyle = "#c68d78";
  ctx.stroke();
  ctx.restore();
}

function paintMoth(ctx: Paint, x: number, y: number, size = 1) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(-0.15);
  ctx.scale(size, size);
  for (const side of [-1, 1]) {
    ctx.save();
    ctx.scale(side, 1);
    ctx.beginPath();
    ctx.moveTo(0, 8);
    ctx.bezierCurveTo(17, -63, 84, -79, 119, -39);
    ctx.bezierCurveTo(137, -13, 78, 19, 33, 18);
    ctx.bezierCurveTo(80, 21, 70, 64, 28, 61);
    ctx.bezierCurveTo(15, 62, 11, 33, 0, 8);
    ctx.fillStyle = radial(ctx, 35, -25, 53, -11, 82,
      [[0, "#f5d39f"], [0.4, "#cd9d8b"], [0.75, "#9a6879"], [1, "#5d455e"]]);
    ctx.fill();
    ctx.lineWidth = 2;
    ctx.strokeStyle = "#f5cc9f";
    ctx.stroke();
    ctx.beginPath();
    for (let i = 0; i < 7; i++) {
      ctx.moveTo(6, 9);
      ctx.bezierCurveTo(37, 6 - i * 7, 66, -47 + i * 5, 36 + 12 * i, -51 + i * 8);
    }
    ctx.strokeStyle = "#f7cf9a79";
    ctx.lineWidth = 1.1;
    ctx.stroke();
    oval(ctx, 77, -26, 20, 13, -0.39);
    ctx.fillStyle = "#5f4a5f";
    ctx.fill();
    ctx.lineWidth = 1.4;
    ctx.strokeStyle = "#f6d69c";
    ctx.stroke();
    oval(ctx, 77, -26, 10, 6, -0.39);
    ctx.fillStyle = "#a3839a";
    ctx.fill();
    oval(ctx, 35, 38, 8, 4.5, -0.15);
    ctx.fillStyle = "#e7bea5";
    ctx.fill();
    ctx.restore();
  }
  oval(ctx, 0, 9, 6, 28, 0.04);
  ctx.fillStyle = "#66504f";
  ctx.fill();
  oval(ctx, 0, -17, 6, 5);
  ctx.fillStyle = "#e3b789";
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(-1, -17);
  ctx.quadraticCurveTo(-9, -34, -23, -32);
  ctx.moveTo(1, -17);
  ctx.quadraticCurveTo(9, -34, 23, -32);
  ctx.strokeStyle = "#64474f";
  ctx.lineWidth = 1.4;
  ctx.stroke();
  ctx.restore();
}

function winter(ctx: Paint, w: number, h: number) {
  ctx.save();
  ctx.scale(w / 960, h / 600);
  ctx.fillStyle = linear(ctx, 0, 0, 960, 490, [[0, "#42637f"], [0.49, "#8aa8c7"], [0.7, "#beb1c3"], [1, "#586b93"]]);
  ctx.fillRect(0, 0, 960, 600);
  ctx.fillStyle = radial(ctx, 674, 122, 674, 122, 188, [[0, "#ffdfbe79"], [0.37, "#f3d4c15b"], [1, "#ffdec000"]]);
  ctx.fillRect(480, 0, 410, 340);
  oval(ctx, 675, 118, 42, 40);
  ctx.fillStyle = "#f3e3d1";
  ctx.fill();
  polygon(ctx, [[0, 362], [159, 175], [278, 305], [405, 131], [584, 325], [769, 156], [960, 304], [960, 498], [0, 498]], "#637b99");
  polygon(ctx, [[83, 273], [159, 175], [238, 262], [175, 230], [145, 248], [132, 224]], "#c2d0db");
  polygon(ctx, [[315, 259], [405, 131], [524, 261], [425, 212], [402, 225], [369, 209]], "#d8dee4");
  polygon(ctx, [[700, 222], [769, 156], [874, 239], [786, 213], [768, 224], [746, 204]], "#d9dce7");
  const banks: readonly [number, string][] = [[357, "#5a7890"], [409, "#7892aa"], [472, "#a2b0c4"], [530, "#bbc9d9"]];
  for (const [y, color] of banks) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.bezierCurveTo(226, y - 92, 294, y + 20, 477, y - 8);
    ctx.bezierCurveTo(631, y - 16, 757, y - 115, 960, y - 23);
    ctx.lineTo(960, 600);
    ctx.lineTo(0, 600);
    ctx.fillStyle = color;
    ctx.fill();
  }
  const rng = mulberry32(88301);
  for (let i = 0; i < 51; i++) {
    const x = rng() * 960;
    const y = 389 + rng() * 108;
    if (x > 315 && x < 694 && y > 400) continue;
    fir(ctx, x, y, (18 + rng() * 48) * (0.65 + (y - 389) / 112), i % 4 === 0);
  }
  paintCabin(ctx, 491, 430);
  for (const [x, y, size] of [[59, 595, 299], [869, 585, 264], [119, 560, 165], [935, 590, 237]]) {
    fir(ctx, x, y, size, true);
  }
  for (let i = 0; i < 112; i++) {
    const x = rng() * 960;
    const y = rng() * 600;
    const r = 0.5 + rng() * 1.8;
    oval(ctx, x, y, r, r * 0.84);
    ctx.fillStyle = "#f6f8ee7e";
    ctx.fill();
  }
  ctx.restore();
}

function fir(ctx: Paint, x: number, y: number, size: number, snow: boolean) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(size, size);
  ctx.fillStyle = "#464861";
  ctx.fillRect(-0.018, -0.65, 0.038, 0.66);
  for (let i = 0; i < 7; i++) {
    const v = -1 + i * 0.126;
    const r = 0.095 + i * 0.026;
    ctx.beginPath();
    ctx.moveTo(0.013, v);
    ctx.quadraticCurveTo(r * 0.48, v + 0.16, r, v + 0.255);
    ctx.quadraticCurveTo(r * 0.35, v + 0.235, 0, v + 0.271);
    ctx.quadraticCurveTo(-r * 0.52, v + 0.237, -r, v + 0.25);
    ctx.quadraticCurveTo(-r * 0.4, v + 0.117, 0.013, v);
    ctx.fillStyle = i % 2 ? "#365263" : "#476574";
    ctx.fill();
    if (!snow) continue;
    ctx.beginPath();
    ctx.moveTo(0.01, v + 0.034);
    ctx.quadraticCurveTo(r * 0.44, v + 0.16, r * 0.79, v + 0.22);
    ctx.quadraticCurveTo(r * 0.31, v + 0.20, -r * 0.02, v + 0.18);
    ctx.quadraticCurveTo(-r * 0.21, v + 0.206, -r * 0.72, v + 0.222);
    ctx.quadraticCurveTo(-r * 0.31, v + 0.116, 0.01, v + 0.034);
    ctx.fillStyle = i % 2 ? "#c1d4df" : "#a9c2d3";
    ctx.fill();
  }
  ctx.restore();
}

function paintCabin(ctx: Paint, x: number, y: number) {
  ctx.save();
  ctx.translate(x, y);
  oval(ctx, 20, 30, 171, 22);
  ctx.fillStyle = "#61758f86";
  ctx.fill();
  polygon(ctx, [[-142, 19], [87, 28], [131, 8], [131, -64], [84, -128], [-111, -94]], "#684f56");
  polygon(ctx, [[-142, 19], [89, 29], [89, -70], [4, -143], [-139, -74]],
    linear(ctx, -125, -70, 115, 32, [[0, "#ae816d"], [0.54, "#87615e"], [1, "#634a5e"]]));
  for (let i = 0; i < 9; i++) {
    const v = -64 + i * 10;
    ctx.beginPath();
    ctx.moveTo(-140, v);
    ctx.lineTo(88, v + 6);
    ctx.lineTo(131, v - 5);
    ctx.strokeStyle = "#4c4156aa";
    ctx.lineWidth = 1.8;
    ctx.stroke();
  }
  ctx.fillStyle = "#675563";
  ctx.fillRect(58, -152, 25, 49);
  ctx.fillStyle = "#e1e8e8";
  ctx.fillRect(52, -155, 35, 6);
  polygon(ctx, [[-166, -73], [-58, -152], [99, -141], [150, -61], [95, -60], [5, -131], [-133, -58]], "#534c5d");
  polygon(ctx, [[-164, -80], [-56, -157], [101, -147], [152, -68], [97, -66], [5, -137], [-136, -65]], "#e5eded");
  polygon(ctx, [[-56, -157], [101, -147], [152, -68], [104, -78], [7, -139]], "#b4c4d7");
  ctx.fillStyle = "#4e4454";
  ctx.fillRect(-20, -45, 36, 69);
  ctx.fillStyle = "#788398";
  ctx.fillRect(-14, -40, 25, 63);
  for (const px of [-103, 38]) {
    ctx.fillStyle = radial(ctx, px + 15, -15, px + 15, -15, 59, [[0, "#ffcf858d"], [1, "#ffd88600"]]);
    ctx.fillRect(px - 45, -70, 118, 112);
    ctx.fillStyle = "#574352";
    ctx.fillRect(px - 4, -36, 46, 43);
    ctx.fillStyle = "#ffd794";
    ctx.fillRect(px, -33, 38, 36);
    ctx.fillStyle = "#8e6559";
    ctx.fillRect(px + 17, -33, 3, 36);
    ctx.fillRect(px, -16, 38, 3);
  }
  ctx.restore();
}

function fogTexture(ctx: Paint, w: number, h: number, frost: boolean) {
  // The mask controls coverage. Translucent detail only changes the texture's color.
  ctx.fillStyle = frost ? "#daedf8" : "#2f2a40";
  ctx.fillRect(0, 0, w, h);
  const cx = w * 0.5;
  const cy = h * 0.46;
  ctx.fillStyle = radial(ctx, cx, cy, cx, cy, Math.max(w, h) * 0.71, frost
    ? [[0, "#b3d7ec71"], [0.29, "#afcfe4a4"], [0.67, "#d4e7f2ed"], [1, "#e7eff9"]]
    : [[0, "#4b415a77"], [0.27, "#4c435db3"], [0.62, "#3f3a52ec"], [1, "#262b41"]]);
  ctx.fillRect(0, 0, w, h);
  const rng = mulberry32(frost ? 19324 : 12341);
  if (frost) {
    for (let i = 0; i < 36; i++) {
      const angle = i * 2.399963;
      const x = cx + Math.cos(angle) * w * (0.46 + rng() * 0.11);
      const y = h / 2 + Math.sin(angle) * h * (0.47 + rng() * 0.14);
      const r = Math.min(w, h) * (0.035 + rng() * 0.13);
      iceFern(ctx, x, y, r, angle);
    }
    for (let i = 0; i < 95; i++) {
      const x = rng() * w;
      const y = rng() * h;
      const r = 0.6 + rng() * 2.6;
      oval(ctx, x, y, r, r * (0.6 + rng() * 0.37));
      ctx.strokeStyle = "#faffff8a";
      ctx.lineWidth = 0.65;
      ctx.stroke();
    }
  } else {
    for (let i = 0; i < 15; i++) {
      const x = (rng() - 0.5) * w * 0.17;
      const y = (i + 0.25) / 15 * h;
      const rise = h * (0.06 + rng() * 0.12);
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.bezierCurveTo(w * 0.2, y - rise, w * 0.57, y + rise * 1.9, w * 1.04, y - rise * 0.65);
      ctx.lineWidth = 1 + rise * 0.48;
      ctx.strokeStyle = linear(ctx, 0, y, w, y + rise, [[0, "#93869b33"], [0.52, "#cec0d006"], [1, "#968caa3d"]]);
      ctx.stroke();
      ctx.lineWidth = 0.8;
      ctx.strokeStyle = "#bbb1c22e";
      ctx.stroke();
    }
  }
}

function iceFern(ctx: Paint, x: number, y: number, size: number, angle: number) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(angle);
  ctx.scale(size, size);
  for (let i = 0; i < 3; i++) {
    ctx.save();
    ctx.rotate((i - 1) * Math.PI * 0.33);
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(-1, 0);
    for (let j = 1; j < 6; j++) {
      const d = j / 6;
      for (const side of [-1, 1]) {
        const length = 0.32 * (1 - 0.58 * d);
        ctx.moveTo(-d, 0);
        ctx.lineTo(-d - length * 0.62, side * length);
        ctx.moveTo(-d - length * 0.34, side * length * 0.55);
        ctx.lineTo(-d - length * 0.67, side * length * 0.61);
      }
    }
    ctx.lineWidth = 0.018;
    ctx.strokeStyle = "#f9ffffa8";
    ctx.stroke();
    ctx.restore();
  }
  ctx.restore();
}

interface MaskLayer { canvas: HTMLCanvasElement; ctx: Paint }

function layer(width: number, height: number): MaskLayer | null {
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d");
  return ctx ? { canvas, ctx } : null;
}

export function createRevealArt(frost: boolean) {
  const room = plate(frost ? winter : greenhouse, matte(frost ? "#839db5" : "#575061"), 1_000_000);
  const preference = motionPreference();
  let texture: MaskLayer | null = null;
  let composite: MaskLayer | null = null;
  let opacity: MaskLayer | null = null;
  let width = 0;
  let height = 0;
  return (ctx: Paint, w: number, h: number, cols: number, rows: number, mask: Float32Array, time: number) => {
    if (w <= 0 || h <= 0) return;
    ctx.save();
    room(ctx, w, h);
    if (w !== width || h !== height) {
      width = w;
      height = h;
      texture = null;
      composite = null;
      opacity = null;
      if (typeof document !== "undefined") {
        const scale = Math.min(1, Math.sqrt(440_000 / (w * h)), 2048 / Math.max(w, h));
        const pw = Math.max(1, Math.floor(w * scale));
        const ph = Math.max(1, Math.floor(h * scale));
        texture = layer(pw, ph);
        if (texture) {
          composite = layer(pw, ph);
          const maskScale = Math.min(1, Math.sqrt(119_000 / (cols * rows)), 2048 / Math.max(cols, rows));
          opacity = layer(Math.max(1, Math.floor(cols * maskScale)), Math.max(1, Math.floor(rows * maskScale)));
          fogTexture(texture.ctx, pw, ph, frost);
        }
      }
    }
    const alpha = frost ? 0.92 : 0.94;
    if (texture && composite && opacity) {
      const scaleX = opacity.canvas.width / cols;
      const scaleY = opacity.canvas.height / rows;
      opacity.ctx.clearRect(0, 0, opacity.canvas.width, opacity.canvas.height);
      for (let i = 0; i < mask.length; i++) {
        const a = mask[i];
        if (a < 0.02) continue;
        opacity.ctx.fillStyle = `rgba(0,0,0,${a * alpha})`;
        opacity.ctx.fillRect(i % cols * scaleX, Math.floor(i / cols) * scaleY, scaleX, scaleY);
      }
      const pw = composite.canvas.width;
      const ph = composite.canvas.height;
      const compositor = composite.ctx;
      compositor.save();
      compositor.clearRect(0, 0, pw, ph);
      compositor.drawImage(texture.canvas, 0, 0);
      compositor.globalCompositeOperation = "destination-in";
      compositor.imageSmoothingEnabled = true;
      compositor.drawImage(opacity.canvas, 0, 0, pw, ph);
      compositor.restore();
      ctx.drawImage(composite.canvas, 0, 0, w, h);
    } else {
      const cw = w / cols;
      const ch = h / rows;
      for (let i = 0; i < mask.length; i++) {
        const a = mask[i];
        if (a < 0.02) continue;
        ctx.fillStyle = frost ? `rgba(218,237,248,${a * alpha})` : `rgba(47,42,64,${a * alpha})`;
        ctx.fillRect(i % cols * cw, Math.floor(i / cols) * ch, cw, ch);
      }
    }
    if (!preference?.matches && composite) {
      const x = w * (0.35 + Math.sin(time * 0.27) * 0.1);
      const y = h * (0.52 + Math.cos(time * 0.37) * 0.11);
      const col = Math.min(cols - 1, Math.floor(x / w * cols));
      const row = Math.min(rows - 1, Math.floor(y / h * rows));
      const a = mask[row * cols + col];
      if (frost && a > 0.28 && a < 0.88) {
        oval(ctx, x, y, 1.8, 3.1, -0.24);
        ctx.fillStyle = "#f5ffffa8";
        ctx.fill();
      } else if (!frost && a > 0.45) {
        ctx.beginPath();
        ctx.moveTo(x - w * 0.17, y);
        ctx.bezierCurveTo(x - w * 0.07, y - 20, x + w * 0.05, y + 15, x + w * 0.19, y - 8);
        ctx.lineWidth = 1;
        ctx.strokeStyle = linear(ctx, x - w * 0.17, y, x + w * 0.19, y,
          [[0, "#d9c9ca00"], [0.48, "#d9c9ca37"], [1, "#d9c9ca00"]]);
        ctx.stroke();
      }
    }
    ctx.restore();
  };
}
