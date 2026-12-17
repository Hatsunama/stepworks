import { clamp } from "../engine/draw.ts";
import type { Fluid } from "../engine/fluid.ts";

type RiverField = Readonly<Pick<Fluid, "w" | "h">> & {
  readonly dens: ArrayLike<number>;
  readonly vx: ArrayLike<number>;
  readonly vy: ArrayLike<number>;
};

const TAU = 2 * Math.PI;
const BED_LIMIT = 760;

function localRandom(seed: number) {
  let state = seed;
  return () => {
    state = (Math.imul(state, 1664525) + 1013904223) >>> 0;
    return state / 4294967296;
  };
}

function polygon(ctx: CanvasRenderingContext2D, color: string, points: number[]) {
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.moveTo(points[0], points[1]);
  for (let i = 2; i < points.length; i += 2) ctx.lineTo(points[i], points[i + 1]);
  ctx.closePath();
  ctx.fill();
}

const minerals = [
  { light: "#ffe7a7", edge: "#ffd763", body: "#bf773f", shade: "#6e4439" },
  { light: "#fddfff", edge: "#d8a7ee", body: "#9265b1", shade: "#503969" },
  { light: "#dbfff4", edge: "#96ebcc", body: "#488b8c", shade: "#244f56" },
];

function paintCrystal(
  ctx: CanvasRenderingContext2D,
  x: number, y: number, size: number, tilt: number, color: typeof minerals[number],
) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(tilt);
  ctx.scale(size, size);
  polygon(ctx, "#121d25", [-0.54, 0.02, 0.46, 0.12, 0.77, 0.38, -0.12, 0.43]);
  polygon(ctx, color.body, [-0.38, -0.15, -0.34, -0.87, -0.04, -1.18, 0.34, -0.85, 0.27, -0.12, 0.03, 0.12]);
  polygon(ctx, color.shade, [0.06, -0.71, 0.34, -0.85, 0.27, -0.12, 0.03, 0.12]);
  polygon(ctx, color.edge, [-0.38, -0.15, -0.34, -0.87, 0.06, -0.71, 0.03, 0.12]);
  polygon(ctx, color.light, [-0.34, -0.87, -0.04, -1.18, 0.34, -0.85, 0.06, -0.71]);
  ctx.restore();
}

function paintRiverbed(ctx: CanvasRenderingContext2D, w: number, h: number) {
  const random = localRandom(275104);
  const scale = Math.min(w, h);
  const bottom = ctx.createLinearGradient(0, 0, w, h);
  bottom.addColorStop(0, "#223c3d");
  bottom.addColorStop(0.53, "#354442");
  bottom.addColorStop(1, "#192e36");
  ctx.fillStyle = bottom;
  ctx.fillRect(0, 0, w, h);

  // Mineral seams run beneath the loose stones.
  ctx.lineCap = "round";
  for (let seam = -2; seam < 16; seam++) {
    const origin = seam * w / 12;
    const bend = (random() - 0.48) * w * 0.62;
    ctx.beginPath();
    ctx.moveTo(origin - w * 0.31, -8);
    ctx.bezierCurveTo(origin + bend, h * 0.28, origin - bend, h * 0.64, origin + w * 0.23, h + 8);
    ctx.strokeStyle = "#182a2f";
    ctx.lineWidth = scale * (0.008 + random() * 0.024);
    ctx.stroke();
    ctx.strokeStyle = "#59736a";
    ctx.lineWidth *= 0.24;
    ctx.stroke();
  }

  for (let i = 0; i < 385; i++) {
    const x = random() * w;
    const y = random() * h;
    const r = scale * (0.0012 + random() ** 3 * 0.029);
    const angle = random() * TAU;
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(angle);
    ctx.scale(r, r);
    polygon(ctx, "#172a32", [-1.44, -0.19, -0.59, -0.76, 0.91, -0.57, 1.25, 0.59, 0.23, 0.92, -1.12, 0.56]);
    polygon(ctx, i % 5 ? "#46615d" : "#856f57", [-1.29, -0.18, -0.65, -0.82, 0.75, -0.72, 1.09, 0.31, 0.1, 0.61, -1.03, 0.36]);
    polygon(ctx, i % 5 ? "#68847a" : "#aa946f", [-1.29, -0.18, -0.65, -0.82, 0.75, -0.72, 0.30, -0.43, -0.58, -0.37]);
    ctx.restore();
  }

  // Each pocket hides a cluster, with smaller chips between the clusters.
  const columns = 7;
  const rows = 6;
  for (let row = 0; row < rows; row++) {
    for (let column = 0; column < columns; column++) {
      const x = w * (column + 0.23 + random() * 0.54) / columns;
      const y = h * (row + 0.28 + random() * 0.51) / rows;
      const r = scale * (0.025 + random() * 0.019);
      const color = minerals[(row + column * 2) % minerals.length];
      paintCrystal(ctx, x - r * 0.55, y, r * 0.62, -0.64, color);
      paintCrystal(ctx, x + r * 0.35, y, r, 0.18, color);
      paintCrystal(ctx, x + r * 0.9, y + r * 0.32, r * 0.53, 0.75, color);
      paintCrystal(ctx, x - r * 1.35, y + r * 0.54, r * 0.24, -0.44, color);
    }
  }
}

function makeBed(w: number, h: number): HTMLCanvasElement | null {
  const bed = document.createElement("canvas");
  const scale = Math.min(1, BED_LIMIT / Math.max(w, h));
  bed.width = Math.max(1, Math.round(w * scale));
  bed.height = Math.max(1, Math.round(h * scale));
  const ctx = bed.getContext("2d");
  if (!ctx) return null;
  paintRiverbed(ctx, bed.width, bed.height);
  return bed;
}

function makeLightField(w: number, h: number) {
  const base = new Float32Array(w * h);
  const sine = new Float32Array(w * h);
  const cosine = new Float32Array(w * h);
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const i = y * w + x;
      const u = x / w;
      const v = y / h;
      const bend = v * 0.82 + u * 0.48 + Math.sin(u * 8 - v * 3) * 0.115;
      const ridge = 0.5 + 0.5 * Math.cos(TAU * (bend * 2.6 + Math.sin(v * 8) * 0.19));
      const filament = 0.5 + 0.5 * Math.sin(TAU * (bend * 7.2 + Math.sin(u * 7 + v * 9) * 0.17));
      const falloff = Math.max(0.24, 1 - Math.hypot((u - 0.52) * 1.45, (v - 0.43) * 1.25));
      base[i] = falloff * 0.30 + ridge ** 2 * 0.43 + filament ** 5 * 0.19;
      const fineBend = TAU * (bend * 4.8 + Math.sin(u * 15 + v * 6) * 0.13);
      sine[i] = Math.sin(fineBend);
      cosine[i] = Math.cos(fineBend);
    }
  }
  return { base, sine, cosine };
}

function paintMaterial(
  data: Uint8ClampedArray, field: RiverField,
  light: ReturnType<typeof makeLightField>, time: number,
) {
  const { w, h, dens, vx, vy } = field;
  const pulseSine = Math.sin(time * 0.72) * 0.061;
  const pulseCosine = Math.cos(time * 0.72) * 0.061;
  for (let y = 0; y < h; y++) {
    const above = Math.max(0, y - 1) * w;
    const below = Math.min(h - 1, y + 1) * w;
    for (let x = 0; x < w; x++) {
      const i = y * w + x;
      const pixel = i * 4;
      const density = clamp(dens[i], 0, 1);
      const dx = dens[y * w + Math.min(w - 1, x + 1)] - dens[y * w + Math.max(0, x - 1)];
      const dy = dens[below + x] - dens[above + x];
      const edge = Math.min(1, (Math.abs(dx) + Math.abs(dy)) * 1.15);
      const specular = clamp(-dx * 1.1 - dy * 0.78, 0, 1);
      const dim = clamp(dx * 0.65 + dy * 0.48, 0, 0.65);
      const sx = clamp(Math.round(x - vx[i] * 0.20), 0, w - 1);
      const sy = clamp(Math.round(y - vy[i] * 0.20), 0, h - 1);
      const sample = sy * w + sx;
      const glow = light.base[sample] + pulseSine * light.sine[sample] + pulseCosine * light.cosine[sample];
      data[pixel] = 12 + 15 * density + 72 * glow + 127 * specular + 10 * edge - 15 * dim;
      data[pixel + 1] = 46 + 56 * density + 84 * glow + 108 * specular - 26 * dim;
      data[pixel + 2] = 43 + 34 * density + 19 * glow + 55 * specular + 25 * edge - 11 * dim;
      data[pixel + 3] = 234 * density;
    }
  }
}

function makeBubbles() {
  const random = localRandom(339801);
  return Array.from({ length: 112 }, (_, i) => ({
    u: (i % 14 + 0.14 + random() * 0.72) / 14,
    v: (Math.floor(i / 14) + 0.14 + random() * 0.72) / 8,
    size: random() ** 3,
    phase: random() * TAU,
  }));
}

function paintBubbles(
  ctx: CanvasRenderingContext2D, width: number, height: number, field: RiverField,
  bubbles: ReturnType<typeof makeBubbles>, time: number, reduced: boolean,
) {
  const scale = Math.min(width, height);
  for (const bubble of bubbles) {
    const cx = Math.floor(bubble.u * field.w);
    const cy = Math.floor(bubble.v * field.h);
    const cell = cy * field.w + cx;
    const vx = field.vx[cell];
    const vy = field.vy[cell];
    const fx = clamp(cx + Math.round(vx * 0.12), 0, field.w - 1);
    const fy = clamp(cy + Math.round(vy * 0.12), 0, field.h - 1);
    const density = field.dens[fy * field.w + fx];
    if (density <= 0.22) continue;
    const drift = reduced ? 0 : Math.sin(time * 0.57 + bubble.phase) * scale * 0.003;
    const x = bubble.u * width + (fx - cx) * width / field.w + drift;
    const y = bubble.v * height + (fy - cy) * height / field.h + drift * 0.62;
    const r = scale * (0.0015 + bubble.size * 0.011);
    const stretch = 1 + Math.min(0.68, (Math.abs(vx) + Math.abs(vy)) * 0.021);
    const angle = Math.atan2(vy, vx);
    ctx.globalAlpha = Math.min(1, density);
    ctx.fillStyle = "rgba(10, 56, 48, 0.23)";
    ctx.strokeStyle = "rgba(189, 249, 165, 0.26)";
    ctx.lineWidth = Math.max(0.6, r * 0.13);
    ctx.beginPath();
    ctx.ellipse(x, y, r * stretch, r, angle, 0, TAU);
    ctx.fill();
    ctx.stroke();
    ctx.strokeStyle = "rgba(234, 255, 202, 0.63)";
    ctx.beginPath();
    ctx.arc(x - r * 0.08, y - r * 0.04, r * 0.72, 3.58, 4.82);
    ctx.stroke();
  }
}

export function createSlimeRiverArt(width: number, height: number, fw: number, fh: number) {
  const surface = document.createElement("canvas");
  surface.width = fw;
  surface.height = fh;
  const surfaceCtx = surface.getContext("2d");
  const texture = surfaceCtx?.createImageData(fw, fh);
  const bed = makeBed(width, height);
  const light = makeLightField(fw, fh);
  const bubbles = makeBubbles();
  const motionPreference = globalThis.matchMedia?.("(prefers-reduced-motion: reduce)");

  return (ctx: CanvasRenderingContext2D, field: RiverField, time: number) => {
    ctx.save();
    ctx.globalAlpha = 1;
    ctx.imageSmoothingEnabled = true;
    if (bed) {
      ctx.drawImage(bed, 0, 0, width, height);
    } else {
      ctx.fillStyle = "#2a4241";
      ctx.fillRect(0, 0, width, height);
    }
    const reduced = motionPreference?.matches ?? false;
    const animationTime = reduced ? 0 : time;
    if (surfaceCtx && texture) {
      paintMaterial(texture.data, field, light, animationTime);
      surfaceCtx.putImageData(texture, 0, 0);
      ctx.drawImage(surface, 0, 0, width, height);
      paintBubbles(ctx, width, height, field, bubbles, animationTime, reduced);
    } else {
      // A missing offscreen context still exposes the fluid through density.
      const cellWidth = width / fw;
      const cellHeight = height / fh;
      ctx.fillStyle = "#359269";
      for (let y = 0; y < fh; y++) {
        for (let x = 0; x < fw; x++) {
          ctx.globalAlpha = 0.92 * clamp(field.dens[y * fw + x], 0, 1);
          ctx.fillRect(x * cellWidth, y * cellHeight, cellWidth + 0.25, cellHeight + 0.25);
        }
      }
    }
    ctx.restore();
  };
}
