import { mulberry32, ring } from "../engine/draw.ts";
import { ellipse, grain, line, linear, motionPreference, polygon, radial, staticLayer, turn, type Paint } from "./floorCanvas.ts";

interface Print { x: number; y: number; angle: number; life: number; ripple: boolean }
interface Contact { x: number; y: number; radius: number }
const herbs = ["#aabf57", "#608441", "#dba74d", "#d26647", "#efc983"];

function garnish(ctx: Paint, x: number, y: number, size: number, angle: number, kind: number) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(angle);
  ctx.scale(size, size);
  ellipse(ctx, 0.1, 0.14, 1.05, 0.57, "#571a22aa");
  if (kind <= 1) {
    ctx.beginPath();
    ctx.moveTo(-1, 0);
    ctx.bezierCurveTo(-0.46, -0.7, 0.39, -0.88, 1, 0);
    ctx.bezierCurveTo(0.22, 0.68, -0.52, 0.57, -1, 0);
    ctx.fillStyle = herbs[kind];
    ctx.fill();
    line(ctx, "#edf0a288", 0.07, [[-0.84, 0.04], [0.06, -0.09], [0.76, 0]]);
  } else if (kind === 3) {
    polygon(ctx, "#9d3529", [[-0.93, -0.32], [0.6, -0.51], [1, 0.16], [0.18, 0.57], [-0.86, 0.37]]);
    polygon(ctx, herbs[kind], [[-0.93, -0.32], [0.6, -0.51], [0.83, -0.02], [0.16, 0.36], [-0.82, 0.23]]);
    line(ctx, "#ffd69588", 0.09, [[-0.71, -0.23], [0.35, -0.32]]);
  } else {
    ctx.beginPath();
    ctx.moveTo(-1, 0);
    ctx.bezierCurveTo(-0.91, -0.75, 1.15, -0.68, 1, 0);
    ctx.bezierCurveTo(0.96, 0.64, -0.92, 0.81, -1, 0);
    ctx.fillStyle = herbs[kind];
    ctx.fill();
    ctx.beginPath();
    ctx.ellipse(-0.12, 0, 0.59, 0.25, 0, Math.PI * 0.18, Math.PI * 1.85);
    ctx.lineWidth = 0.1;
    ctx.strokeStyle = "#fff1bca0";
    ctx.stroke();
  }
  ctx.restore();
}

function broth(ctx: Paint, w: number, h: number, detail: boolean) {
  const u = Math.min(w, h);
  ctx.fillStyle = linear(ctx, 0, 0, w, h, [[0, "#211617"], [0.46, "#46302a"], [1, "#201720"]]);
  ctx.fillRect(0, 0, w, h);
  ctx.fillStyle = linear(ctx, 0, 0, w, h, [[0, "#fff1bd"], [0.13, "#a7673e"], [0.36, "#51362b"], [0.63, "#f5bb76"], [1, "#643829"]]);
  ctx.beginPath();
  ctx.roundRect(u * 0.026, u * 0.026, w - u * 0.052, h - u * 0.052, u * 0.11);
  ctx.fill();
  ctx.save();
  ctx.beginPath();
  ctx.roundRect(u * 0.043, u * 0.043, w - u * 0.086, h - u * 0.086, u * 0.093);
  ctx.clip();
  ctx.fillStyle = radial(ctx, w * 0.53, h * 0.43, w * 0.69, [[0, "#dd7543"], [0.37, "#b94d37"], [0.69, "#86343b"], [0.9, "#5c2835"], [1, "#3d2330"]]);
  ctx.fillRect(0, 0, w, h);
  const random = mulberry32(127);
  for (let i = 0; i < (detail ? 77 : 24); i++) {
    const x = random() * w;
    const y = random() * h;
    const r = u * (0.033 + random() * 0.22);
    const tilt = random() * Math.PI;
    ellipse(ctx, x, y, r, r * 0.45, "#fba85512", tilt);
    ctx.beginPath();
    ctx.ellipse(x, y, r, r * 0.47, tilt, i % 3, 2.6 + i % 3);
    ctx.lineWidth = 0.9 + random() * u * 0.009;
    ctx.strokeStyle = i % 3 ? "#fdbb6655" : "#fcc97e25";
    ctx.stroke();
  }
  if (detail) grain(ctx, w, h, 18, "#ffc98533", "#2f14243b", 2800);
  const ingredients = mulberry32(83);
  for (let i = 0; i < (detail ? 68 : 29); i++) {
    garnish(ctx, ingredients() * w, ingredients() * h, u * (0.007 + ingredients() * 0.015), ingredients() * turn, i % 5);
  }
  ctx.restore();
  ctx.strokeStyle = "#f1b37b90";
  ctx.lineWidth = 1.3;
  ctx.beginPath();
  ctx.roundRect(u * 0.031, u * 0.031, w - u * 0.062, h - u * 0.062, u * 0.1);
  ctx.stroke();
}

function boot(ctx: Paint) {
  ctx.beginPath();
  ctx.moveTo(-19, -7);
  ctx.bezierCurveTo(-12, -12, -6, -5, -2, -6);
  ctx.bezierCurveTo(6, -7, 8, -13, 17, -11);
  ctx.bezierCurveTo(28, -9, 27, 5, 18, 9);
  ctx.bezierCurveTo(10, 12, 5, 7, -4, 6);
  ctx.bezierCurveTo(-9, 5, -14, 10, -19, 7);
  ctx.bezierCurveTo(-23, 4, -23, -3, -19, -7);
  ctx.fillStyle = linear(ctx, 0, -12, 5, 12, [[0, "#fff2b6"], [0.42, "#ffc15f"], [1, "#f08b51"]]);
  ctx.fill();
  ctx.strokeStyle = "#7b2a37";
  ctx.lineWidth = 1;
  ctx.stroke();
  for (const x of [-14, -8, 4, 10, 16, 21]) {
    line(ctx, "#852e38", 1.5, [[x - 2, -4], [x + 2, 0], [x - 1, 4]]);
  }
  line(ctx, "#fff4ca", 1.2, [[0, -4], [6, -5], [11, -7], [18, -7]]);
}

function ripple(ctx: Paint, r: number) {
  ring(ctx, 0, 0, r, "#ffe3a1", 1.6);
  ring(ctx, 0, 0, r * 0.72, "#f9a66d", 1);
  ellipse(ctx, r * 0.73, r * 0.66, 2, 1.3, "#fff4cc");
  ellipse(ctx, -r * 0.79, -r * 0.67, 1.9, 1.3, "#fff4cc");
}

function contactGlow(ctx: Paint, x: number, y: number, radius: number) {
  ellipse(ctx, x, y, radius, radius, radial(ctx, x, y, radius, [[0, "#8f3b3b00"], [0.83, "#f18b6050"], [1, "#ffdb997d"]]));
}

const minRipple = 18;
const maxRipple = 36;
const glowRadius = 32;
const spriteDensity = 2;

interface Sprite {
  x: number;
  y: number;
  halfWidth: number;
  halfHeight: number;
}

function createSoupSprites() {
  if (typeof document === "undefined") return null;

  const columns = 7;
  const spriteCount = 2 + maxRipple - minRipple + 1;
  const spacing = (maxRipple + 2) * 2 * spriteDensity;
  const canvas = document.createElement("canvas");
  canvas.width = columns * spacing;
  canvas.height = Math.ceil(spriteCount / columns) * spacing;
  const ctx = canvas.getContext("2d");
  if (!ctx) return null;

  const sprite = (index: number, halfWidth: number, halfHeight: number, paint: (ctx: Paint) => void): Sprite => {
    const cx = (index % columns + 0.5) * spacing;
    const cy = (Math.floor(index / columns) + 0.5) * spacing;
    ctx.save();
    ctx.translate(cx, cy);
    ctx.scale(spriteDensity, spriteDensity);
    paint(ctx);
    ctx.restore();
    return { x: cx - halfWidth * spriteDensity, y: cy - halfHeight * spriteDensity, halfWidth, halfHeight };
  };

  const sole = sprite(0, 28, 14, boot);
  const glow = sprite(1, glowRadius + 1, glowRadius + 1, (ctx) => contactGlow(ctx, 0, 0, glowRadius));
  const ripples: Sprite[] = [];
  for (let r = minRipple; r <= maxRipple; r++) {
    ripples.push(sprite(2 + r - minRipple, r + 2, r + 2, (ctx) => ripple(ctx, r)));
  }
  return { canvas, sole, glow, ripples };
}

function drawSprite(ctx: Paint, atlas: HTMLCanvasElement, sprite: Sprite, x: number, y: number, scale = 1) {
  const width = sprite.halfWidth * scale;
  const height = sprite.halfHeight * scale;
  ctx.drawImage(atlas,
    sprite.x, sprite.y, sprite.halfWidth * 2 * spriteDensity, sprite.halfHeight * 2 * spriteDensity,
    x - width, y - height, 2 * width, 2 * height,
  );
}

function paintStamps(ctx: Paint, stamps: readonly Print[], sprites: ReturnType<typeof createSoupSprites>, dense = false) {
  if (stamps.length === 0) return;
  if (!sprites) {
    for (const s of stamps) {
      ctx.save();
      ctx.translate(s.x, s.y);
      ctx.rotate(s.angle);
      ctx.globalAlpha = s.life * 0.85;
      if (s.ripple) ripple(ctx, 18 * (2 - s.life));
      else boot(ctx);
      ctx.restore();
    }
    return;
  }

  const { a, b, c, d, e, f } = ctx.getTransform();
  let previous: Print | undefined;
  for (const s of stamps) {
    // A single input sample can emit multiple alternating prints at one pose.
    if (!previous || previous.x !== s.x || previous.y !== s.y || previous.angle !== s.angle) {
      const cos = Math.cos(s.angle);
      const sin = Math.sin(s.angle);
      ctx.setTransform(
        a * cos + c * sin, b * cos + d * sin,
        c * cos - a * sin, d * cos - b * sin,
        a * s.x + c * s.y + e, b * s.x + d * s.y + f,
      );
    }
    if (previous?.life !== s.life) ctx.globalAlpha = s.life * 0.85;
    if (dense) previous = s;
    if (s.ripple) {
      const radius = 18 * (2 - s.life);
      const sample = Math.max(minRipple, Math.min(maxRipple, Math.round(radius)));
      // Scaling the nearest sprite keeps the ring centers and radii continuous.
      drawSprite(ctx, sprites.canvas, sprites.ripples[sample - minRipple], 0, 0, radius / sample);
    } else drawSprite(ctx, sprites.canvas, sprites.sole, 0, 0);
  }
  ctx.setTransform(a, b, c, d, e, f);
}
export function createSoupArt() {
  const background = staticLayer(broth);
  let layer: Paint | null | undefined;
  const reduced = motionPreference();
  let sprites: ReturnType<typeof createSoupSprites> | undefined;
  return (ctx: Paint, w: number, h: number, stamps: readonly Print[], contacts: readonly Contact[], time: number) => {
    ctx.save();
    background(ctx, w, h);
    if (sprites === undefined) sprites = createSoupSprites();
    const u = Math.min(w, h);
    const still = reduced();
    for (let i = 0; i < 20; i++) {
      const phase = still ? 0.37 : (time * (0.2 + i % 4 * 0.05) + i * 0.618) % 1;
      const x = w * (0.08 + (i * 0.618 % 1) * 0.84);
      const y = h * (0.08 + (i * 0.413 % 1) * 0.84);
      ctx.globalAlpha = (1 - phase) * 0.45;
      ring(ctx, x, y, 2 + phase * u * 0.035, "#ffdea0", 0.9);
      ellipse(ctx, x - phase * 8 - 2, y - phase * 7 - 2, 1.8, 1.2, "#fff1ca");
    }
    // Dense overlapping trails dominate rotated pixel work. Composite only the
    // prints at lower resolution, preserving order and exact logical transforms.
    const dense = sprites && stamps.length > 2500 && w > 0 && h > 0;
    if (dense && layer === undefined) {
      layer = ctx.canvas.ownerDocument?.createElement("canvas").getContext("2d") ?? null;
    }
    if (dense && layer && !layer.isContextLost?.()) {
      const scale = Math.min(0.3, 1024 / Math.max(w, h));
      const width = Math.ceil(w * scale);
      const height = Math.ceil(h * scale);
      if (layer.canvas.width !== width) layer.canvas.width = width;
      if (layer.canvas.height !== height) layer.canvas.height = height;
      layer.resetTransform();
      layer.clearRect(0, 0, width, height);
      layer.scale(width / w, height / h);
      // Sample once per trail pixel. The final composite still uses the main
      // canvas's smoothing, and resizing the layer resets this flag.
      layer.imageSmoothingEnabled = false;
      paintStamps(layer, stamps, sprites, true);
      ctx.globalAlpha = 1;
      ctx.drawImage(layer.canvas, 0, 0, w, h);
    } else {
      paintStamps(ctx, stamps, sprites);
    }
    ctx.globalAlpha = 1;
    for (const b of contacts) {
      if (sprites && b.radius >= 1) drawSprite(ctx, sprites.canvas, sprites.glow, b.x, b.y, b.radius / glowRadius);
      else contactGlow(ctx, b.x, b.y, b.radius);
      ring(ctx, b.x, b.y, b.radius, "#ffe8ae", 1.25);
    }
    ctx.restore();
  };
}
