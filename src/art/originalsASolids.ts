import { mulberry32 } from "../engine/draw.ts";
import { linear, matte, motionPreference, oval, plate, polygon, radial, turn, type Paint } from "./originalsACanvas.ts";

interface Segment { x1: number; y1: number; x2: number; y2: number }
interface Bell { x: number; y: number; hit: boolean }

function stillBackdrop(ctx: Paint, w: number, h: number) {
  ctx.fillStyle = linear(ctx, 0, 0, w, h, [[0, "#183f57"], [0.34, "#223244"], [0.65, "#281e32"], [1, "#3b242b"]]);
  ctx.fillRect(0, 0, w, h);
  const rng = mulberry32(32014);
  for (let i = 0; i < 15; i++) {
    const x = (((i * 3) % 17) / 16) * w;
    const y = (i % 2 ? 1.03 : -0.03) * h;
    const end = x + (rng() - 0.5) * w * 0.6;
    const reach = y + h * (i % 2 ? -1 : 1) * (0.25 + rng() * 0.54);
    const width = 16 + rng() * w * 0.08;
    polygon(ctx, [[x - width, y], [x + width, y], [end, reach], [x - width * 0.3, (y + reach) / 2]],
      linear(ctx, x, y, end, reach, [[0, i % 2 ? "#c4777b36" : "#7abfdb50"], [1, "#91cde000"]]));
    ctx.beginPath();
    ctx.moveTo(x + width * 0.2, y);
    ctx.lineTo(x - width * 0.12, (y + reach) / 2);
    ctx.lineTo(end, reach);
    ctx.strokeStyle = i % 2 ? "#f0a1892e" : "#8bd6ed57";
    ctx.lineWidth = 1;
    ctx.stroke();
  }
  for (let i = 0; i < 200; i++) {
    const x = rng() * w;
    const y = rng() * h;
    const r = 0.8 + rng() * 2.2;
    ctx.beginPath();
    ctx.moveTo(x - r * 0.8, y + r);
    ctx.lineTo(x, y - r);
    ctx.lineTo(x + r * 0.85, y + r * 0.5);
    ctx.strokeStyle = i % 3 === 0 ? "#e1e8f64d" : "#829fbb24";
    ctx.stroke();
  }
}

const frostFaces = ["#4a8aab", "#589ab8", "#6fb6cb", "#a3ccd9", "#8bacc9"];
const frostLight = ["#9bc2dc", "#a5d4e5", "#c2e3e7", "#d9ebe6", "#c0e2f0"];

export function createStillglassArt() {
  const backdrop = plate(stillBackdrop, matte("#24374b"));
  return (ctx: Paint, w: number, h: number, cols: number, rows: number, cells: Float32Array) => {
    if (w <= 0 || h <= 0) return;
    ctx.save();
    backdrop(ctx, w, h);
    const cw = w / cols;
    const ch = h / rows;
    for (let i = 0; i < cells.length; i++) {
      const glass = cells[i];
      if (glass < 0.045) continue;
      const col = i % cols;
      const row = Math.floor(i / cols);
      const centerX = (col + 0.5) * cw;
      const centerY = (row + 0.5) * ch;
      const tint = (col * 13 + row * 17) % frostFaces.length;
      const width = cw * (0.22 + glass * 0.34);
      const height = ch * (0.22 + glass * 0.34);
      const tip = centerX + width * ((col + row) % 2 ? 0.28 : -0.32);
      const left = centerX - width;
      const right = centerX + width;
      const top = centerY - height;
      const bottom = centerY + height;
      ctx.globalAlpha = glass * 0.89;
      polygon(ctx, [[tip, top], [right, centerY - height * 0.29], [right - width * 0.19, bottom - height * 0.28],
        [centerX - width * 0.22, bottom], [left, centerY + height * 0.27], [left + width * 0.17, top + height * 0.19]],
      frostFaces[tint]);
      ctx.globalAlpha = glass * 0.62;
      polygon(ctx, [[tip, top], [right, centerY - height * 0.29], [centerX - width * 0.18, centerY + height * 0.22],
        [left, centerY + height * 0.27], [left + width * 0.17, top + height * 0.19]], frostLight[tint]);
      if ((i + row) % 3 === 0) {
        ctx.beginPath();
        ctx.moveTo(tip, top + 1);
        ctx.lineTo(left + width * 0.23, top + height * 0.27);
        ctx.lineTo(left + width * 0.12, centerY + height * 0.13);
        ctx.strokeStyle = "#f0ffff";
        ctx.lineWidth = 0.65;
        ctx.stroke();
      }
    }
    ctx.restore();
  };
}

function tapeBackdrop(ctx: Paint, w: number, h: number) {
  const u = Math.min(w, h);
  const rim = Math.max(5, u * 0.035);
  ctx.fillStyle = linear(ctx, 0, 0, w, h, [[0, "#573449"], [0.39, "#301f3b"], [1, "#191628"]]);
  ctx.fillRect(0, 0, w, h);
  ctx.fillStyle = linear(ctx, 0, 0, w, h, [[0, "#50374e"], [0.4, "#3c2a46"], [1, "#221c32"]]);
  ctx.fillRect(rim, rim, w - 2 * rim, h - 2 * rim);

  const rng = mulberry32(71314);
  for (let i = 0; i < 120; i++) {
    const y = rim + rng() * (h - rim * 2);
    const x = rim + rng() * (w - rim * 3);
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.quadraticCurveTo(x + u * 0.018, y - 0.4, x + (0.01 + rng() * 0.04) * u, y + 0.5);
    ctx.strokeStyle = i % 4 ? "#7f617322" : "#efa29932";
    ctx.lineWidth = 0.9;
    ctx.stroke();
  }
  for (let band = 0; band < 3; band++) {
    for (let staff = 0; staff < 5; staff++) {
      const y = h * (0.2 + band * 0.25) + (staff - 2) * u * 0.012;
      ctx.beginPath();
      ctx.moveTo(rim, y);
      ctx.bezierCurveTo(w * 0.31, y - h * 0.13, w * 0.66, y + h * 0.14, w - rim, y - h * 0.03);
      ctx.strokeStyle = staff === 2 ? "#d48b724d" : "#deaa7f28";
      ctx.lineWidth = staff === 2 ? 1.45 : 0.8;
      ctx.stroke();
    }
  }
  for (let i = 0; i < 7; i++) {
    oval(ctx, w / 2, h / 2, u * (0.06 + i * 0.021), u * (0.06 + i * 0.021));
    ctx.strokeStyle = i === 6 ? "#e9a68257" : "#c98a6b29";
    ctx.lineWidth = 1;
    ctx.stroke();
  }
  ctx.strokeStyle = "#c18c6a8f";
  ctx.lineWidth = 1.2;
  ctx.strokeRect(rim * 0.54, rim * 0.54, w - rim * 1.08, h - rim * 1.08);
  ctx.strokeStyle = "#c18c6a50";
  ctx.strokeRect(rim, rim, w - 2 * rim, h - 2 * rim);
  for (const x of [rim, w - rim]) {
    for (const y of [rim, h - rim]) {
      oval(ctx, x, y, 3.1, 3.1);
      ctx.fillStyle = "#dba789";
      ctx.fill();
    }
  }
}

const RIBBON_PATH_EDGES = 128;
const RIBBON_LAYER_PIXELS = 2_000_000;
const RIBBON_SHADOW_ALPHA = 188 / 255;

function strokeRibbon(ctx: Paint, segments: readonly Segment[], width: number, color: string | CanvasGradient) {
  ctx.lineWidth = width;
  ctx.strokeStyle = color;
  for (let first = 0; first < segments.length; first += RIBBON_PATH_EDGES) {
    ctx.beginPath();
    const end = Math.min(first + RIBBON_PATH_EDGES, segments.length);
    for (let i = first; i < end; i++) {
      const segment = segments[i];
      ctx.moveTo(segment.x1, segment.y1);
      ctx.lineTo(segment.x2, segment.y2);
    }
    ctx.stroke();
  }
}

function strokeRibbonRuns(ctx: Paint, runs: readonly (readonly Segment[])[], width: number, color: string | CanvasGradient) {
  ctx.lineWidth = width;
  ctx.strokeStyle = color;
  ctx.beginPath();
  let edges = 0;
  for (const run of runs) {
    for (let i = 0; i < run.length; i++) {
      const segment = run[i];
      if (edges === RIBBON_PATH_EDGES) {
        ctx.stroke();
        ctx.beginPath();
        edges = 0;
      }
      if (i === 0 || edges === 0) ctx.moveTo(segment.x1, segment.y1);
      ctx.lineTo(segment.x2, segment.y2);
      edges++;
    }
  }
  if (edges) ctx.stroke();
}

function createRibbonSurface(w: number, h: number) {
  const canvas = document.createElement("canvas");
  const scale = Math.min(2, globalThis.devicePixelRatio || 1, 2048 / Math.max(w, h),
    Math.sqrt(RIBBON_LAYER_PIXELS / (w * h)));
  canvas.width = Math.max(1, Math.floor(w * scale));
  canvas.height = Math.max(1, Math.floor(h * scale));
  const layer = canvas.getContext("2d", { willReadFrequently: true });
  if (!layer) {
    canvas.width = 0;
    canvas.height = 0;
    return null;
  }
  layer.setTransform(canvas.width / w, 0, 0, canvas.height / h, 0, 0);
  layer.lineCap = "round";
  layer.lineJoin = "round";
  return layer;
}

function releaseRibbonSurface(layer: Paint | null | undefined) {
  if (layer) {
    layer.canvas.width = 0;
    layer.canvas.height = 0;
  }
}

function createRibbon() {
  let width = 0;
  let height = 0;
  let ribbon: Paint | null | undefined;
  let shadow: Paint | null | undefined;

  return (ctx: Paint, segments: readonly Segment[], runs: readonly (readonly Segment[])[], w: number, h: number) => {
    if (width !== w || height !== h) {
      releaseRibbonSurface(ribbon);
      releaseRibbonSurface(shadow);
      width = w;
      height = h;
      ribbon = undefined;
      shadow = undefined;
    }
    if (w <= 0 || h <= 0 || !segments.length) return;

    if (ribbon === undefined) ribbon = typeof document === "undefined" ? null : createRibbonSurface(w, h);
    if (ribbon && segments.length > RIBBON_PATH_EDGES && shadow === undefined) {
      shadow = createRibbonSurface(w, h);
      if (!shadow) {
        releaseRibbonSurface(ribbon);
        ribbon = null;
      }
    }
    if (!ribbon) {
      ctx.lineCap = "butt";
      // The plain stroke keeps the full trail visible if raster creation fails.
      strokeRibbon(ctx, segments, 8, "#e5ad8c");
      ctx.lineCap = "round";
      return;
    }

    // Keep the dynamic paths on reusable raster surfaces. Stage receives one bitmap per frame.
    ribbon.clearRect(0, 0, w, h);
    if (segments.length <= RIBBON_PATH_EDGES) {
      strokeRibbonRuns(ribbon, runs, 11.5, "#1a132bbc");
    } else if (shadow) {
      // Build opaque coverage and apply opacity once where the batches overlap.
      shadow.clearRect(0, 0, w, h);
      strokeRibbonRuns(shadow, runs, 11.5, "#1a132b");
      ribbon.globalAlpha = RIBBON_SHADOW_ALPHA;
      ribbon.drawImage(shadow.canvas, 0, 0, w, h);
      ribbon.globalAlpha = 1;
    }
    const color = linear(ribbon, 0, 0, w, h, [[0, "#ffd987"], [0.27, "#d8817f"], [0.62, "#8c6cc5"], [1, "#f2ac7d"]]);
    strokeRibbonRuns(ribbon, runs, 8, color);
    strokeRibbonRuns(ribbon, runs, 1.2, "#ffe7a5");
    ctx.drawImage(ribbon.canvas, 0, 0, w, h);
    ctx.lineCap = "round";
  };
}

function chime(ctx: Paint, bell: Bell) {
  const { x, y, hit } = bell;
  ctx.save();
  ctx.translate(x, y);
  oval(ctx, 0, 4, 23, 17);
  ctx.fillStyle = "#171128b3";
  ctx.fill();
  oval(ctx, 0, 0, 22, 22);
  ctx.strokeStyle = hit ? "#f8d994ad" : "#b980795f";
  ctx.lineWidth = 1.3;
  ctx.stroke();
  const metal = linear(ctx, -16, 0, 15, 4, hit
    ? [[0, "#785d43"], [0.33, "#fff1ac"], [0.66, "#dca76a"], [1, "#966345"]]
    : [[0, "#624653"], [0.33, "#e9ab8c"], [0.65, "#bb765e"], [1, "#704451"]]);
  ctx.beginPath();
  ctx.moveTo(-15, 9);
  ctx.bezierCurveTo(-12, 3, -11, -3, -10, -7);
  ctx.quadraticCurveTo(-8, -18, 0, -16);
  ctx.quadraticCurveTo(9, -16, 11, -6);
  ctx.bezierCurveTo(11, -1, 12, 4, 15, 9);
  ctx.quadraticCurveTo(0, 13, -15, 9);
  ctx.fillStyle = metal;
  ctx.fill();
  ctx.strokeStyle = "#ffe6b9a0";
  ctx.stroke();
  oval(ctx, 0, 9, 15, 4.2);
  ctx.fillStyle = "#5e3b48";
  ctx.fill();
  ctx.strokeStyle = hit ? "#fff1ac" : "#df9a7f";
  ctx.stroke();
  oval(ctx, 0, 10, 3.4, 3);
  ctx.fillStyle = "#f4b581";
  ctx.fill();
  oval(ctx, 0, -17, 3, 3);
  ctx.stroke();
  ctx.restore();
}

function polishedBall(ctx: Paint, x: number, y: number, radius: number, light: string, color: string, shade: string) {
  oval(ctx, x + 1.8, y + radius * 0.55, radius * 1.18, radius * 0.74);
  ctx.fillStyle = "#0d142992";
  ctx.fill();
  ctx.fillStyle = radial(ctx, x - radius * 0.43, y - radius * 0.53, x, y, radius,
    [[0, light], [0.27, color], [0.84, shade], [1, "#1e2038"]]);
  ctx.beginPath();
  ctx.arc(x, y, radius, 0, turn);
  ctx.fill();
  ctx.strokeStyle = light;
  ctx.lineWidth = 0.85;
  ctx.stroke();
  oval(ctx, x - radius * 0.34, y - radius * 0.37, radius * 0.37, radius * 0.13, -0.52);
  ctx.fillStyle = "#fff8dfa6";
  ctx.fill();
}

export function createTapeArt() {
  const backdrop = plate(tapeBackdrop, matte("#3c2a46"));
  const ribbon = createRibbon();
  const preference = motionPreference();
  const sounded = new Map<Bell, number>();
  let lastBells: readonly Bell[] | undefined;
  return (ctx: Paint, w: number, h: number, segments: readonly Segment[], runs: readonly (readonly Segment[])[], bells: readonly Bell[], x: number, y: number, time: number) => {
    if (w <= 0 || h <= 0) return;
    if (lastBells !== bells) {
      sounded.clear();
      lastBells = bells;
    }
    ctx.save();
    backdrop(ctx, w, h);
    ribbon(ctx, segments, runs, w, h);
    for (const bell of bells) {
      chime(ctx, bell);
      if (!bell.hit) continue;
      if (!sounded.has(bell)) sounded.set(bell, time);
      const age = time - sounded.get(bell)!;
      if (preference?.matches || age < 0 || age >= 0.85) continue;
      for (let i = 0; i < 2; i++) {
        ctx.beginPath();
        ctx.arc(bell.x, bell.y, 23 + age * (12 + i * 13), 0, turn);
        ctx.strokeStyle = i ? "#ffe5a7" : "#fae0bb";
        ctx.lineWidth = 1.1;
        ctx.globalAlpha = (0.85 - age) * (i ? 0.35 : 0.62);
        ctx.stroke();
      }
      ctx.globalAlpha = 1;
    }
    polishedBall(ctx, x, y, 10, "#ffd1b0", "#d98674", "#742b68");
    ctx.restore();
  };
}

function splitBackdrop(ctx: Paint, w: number, h: number) {
  const mid = w * 0.5;
  const u = Math.min(w, h);
  const rail = Math.max(5, u * 0.033);
  ctx.fillStyle = linear(ctx, 0, 0, mid, h, [[0, "#568c77"], [0.38, "#286153"], [1, "#163d37"]]);
  ctx.fillRect(0, 0, mid, h);
  ctx.fillStyle = linear(ctx, mid, h, w, 0, [[0, "#437589"], [0.42, "#6ea8be"], [0.78, "#a8cee0"], [1, "#638fa7"]]);
  ctx.fillRect(mid, 0, mid, h);
  const rng = mulberry32(2_731);
  for (let i = 0; i < 600; i++) {
    const x = rng() * mid;
    const y = rng() * h;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.quadraticCurveTo(x + 0.6, y - 2.9, x + 2 + rng() * 2.6, y - 1.25);
    ctx.strokeStyle = i % 4 ? "#183f3867" : "#bfd38d54";
    ctx.lineWidth = 0.65;
    ctx.stroke();
  }
  for (let i = 0; i < 43; i++) {
    const x = mid + rng() * mid;
    const y = rng() * h;
    const ex = Math.min(w, x + u * (0.028 + rng() * 0.23));
    const ey = y - (ex - x) * (0.4 + rng() * 1.2);
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo((x + ex) / 2, (y + ey) / 2 + 5);
    ctx.lineTo(ex, ey);
    ctx.strokeStyle = i % 4 ? "#deeff67e" : "#366a876c";
    ctx.lineWidth = i % 5 ? 0.8 : 1.8;
    ctx.stroke();
  }
  for (const y of [0, h - rail]) {
    ctx.fillStyle = linear(ctx, 0, y, 0, y + rail, [[0, "#46383e"], [0.2, "#a67e62"], [0.5, "#5b4245"], [1, "#21252e"]]);
    ctx.fillRect(0, y, w, rail);
    ctx.strokeStyle = "#efc28883";
    ctx.lineWidth = 1;
    ctx.strokeRect(0, y + rail * 0.22, w, rail * 0.45);
  }
  ctx.fillStyle = "#e8d59ea9";
  ctx.fillRect(mid - 0.7, rail, 1.4, h - rail * 2);
  oval(ctx, mid, h * 0.5, u * 0.114, u * 0.114);
  ctx.strokeStyle = "#f2edc79e";
  ctx.lineWidth = 1.3;
  ctx.stroke();
  for (const x of [w * 0.18, w * 0.82]) {
    oval(ctx, x, h * 0.5, 5, 5);
    ctx.strokeStyle = "#e1ded1a6";
    ctx.stroke();
  }
}

function pocket(ctx: Paint, x: number, y: number, right: boolean, reacting: boolean) {
  const inward = right ? -1 : 1;
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(inward, 1);
  const brass = linear(ctx, 0, -39, 0, 39, [[0, "#8c6552"], [0.4, reacting ? "#f9dda5" : "#d3aa72"], [0.7, "#76534a"], [1, "#47363a"]]);
  ctx.beginPath();
  ctx.moveTo(-18, -40);
  ctx.lineTo(5, -40);
  ctx.bezierCurveTo(44, -40, 44, 40, 5, 40);
  ctx.lineTo(-18, 40);
  ctx.closePath();
  ctx.fillStyle = brass;
  ctx.fill();
  oval(ctx, 0, 2, 24, 34);
  ctx.fillStyle = radial(ctx, 5, -10, 0, 2, 35, [[0, "#101826"], [0.63, "#141522"], [1, "#414150"]]);
  ctx.fill();
  ctx.strokeStyle = "#f3d19ca6";
  ctx.lineWidth = 1.5;
  ctx.stroke();
  for (let iy = -20; iy <= 20; iy += 8) {
    ctx.beginPath();
    ctx.moveTo(-13, iy);
    ctx.quadraticCurveTo(1, iy + 2.5, 14, iy + 1);
    ctx.strokeStyle = "#60505b";
    ctx.lineWidth = 1;
    ctx.stroke();
  }
  ctx.restore();
}

export function createSplitArt() {
  const backdrop = plate(splitBackdrop, (ctx, w, h) => {
    matte("#386b58")(ctx, w, h);
    ctx.fillStyle = "#76a9bc";
    ctx.fillRect(w * 0.5, 0, w * 0.5, h);
  });
  const preference = motionPreference();
  let scoredRight = false;
  let observedLeft = 0;
  let observedRight = 0;
  return (ctx: Paint, w: number, h: number, x: number, y: number, vx: number, vy: number, pause: number, left: number, right: number, time: number) => {
    if (w <= 0 || h <= 0) return;
    if (left !== observedLeft || right !== observedRight) {
      scoredRight = right > observedRight;
      observedLeft = left;
      observedRight = right;
    }
    ctx.save();
    backdrop(ctx, w, h);
    pocket(ctx, 18, h * 0.5, false, pause > 0 && !scoredRight);
    pocket(ctx, w - 18, h * 0.5, true, pause > 0 && scoredRight);
    if (pause <= 0) {
      const speed = Math.hypot(vx, vy);
      if (!preference?.matches && speed > 40) {
        const direction = Math.atan2(vy, vx);
        const length = Math.min(24, speed * 0.055);
        const brushed = x < w * 0.5;
        const age = Math.sin(time * 12);
        ctx.save();
        ctx.translate(x, y);
        ctx.rotate(direction);
        ctx.beginPath();
        ctx.moveTo(-10, -6);
        ctx.quadraticCurveTo(-length - 5, -4, -length - 9, -7 + age * 1.9);
        ctx.moveTo(-10, 5);
        ctx.quadraticCurveTo(-length - 2, 4, -length - 7, 8 + age * 1.9);
        ctx.strokeStyle = brushed ? "#b6c88889" : "#f0f7f6ce";
        ctx.lineWidth = brushed ? 1.3 : 1;
        ctx.stroke();
        ctx.restore();
      }
      polishedBall(ctx, x, y, 11, "#fff0bf", "#de9f66", "#824449");
    } else {
      const glowX = scoredRight ? w - 18 : 18;
      const phase = preference?.matches ? 0.25 : pause;
      oval(ctx, glowX, h * 0.5, 24 + 44 * (0.4 - phase), 42);
      ctx.strokeStyle = "#ffe4a9";
      ctx.globalAlpha = phase * 1.8;
      ctx.lineWidth = 1.1;
      ctx.stroke();
    }
    ctx.restore();
  };
}

export { polishedBall };
