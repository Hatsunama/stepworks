// Stillness / Recorded path / Two frictions / Hunt the quiet / Height field / Spread and prune
import type { TrailPoint } from "../engine/motion.ts";
import type { Frame, Game, GameMeta } from "./types.ts";
import { clamp, lerp } from "../engine/draw.ts";
import { createSplitArt, createStillglassArt, createTapeArt } from "../art/originalsASolids.ts";
import { createHuntArt, createOrganArt, createSporeArt } from "../art/originalsAEcology.ts";

function heatAt(motion: Frame["motion"], px: number, py: number): number {
  return motion.sample(px, py);
}

// --- Stillglass ---
const stillMeta: GameMeta = {
  id: "stillglass",
  title: "Stillglass",
  blurb: "Cells grow in the cool and melt where motion heats the floor.",
  howTo: "Stay still to grow glass; heat melts patches away.",
  surface: "floor",
  group: "original",
  source: "Stillness",
};

export function createStillglass(): Game {
  const paint = createStillglassArt();
  let w = 0;
  let h = 0;
  let cols = 0;
  let rows = 0;
  let cells: Float32Array | null = null;

  function layout(nw: number, nh: number): void {
    w = nw;
    h = nh;
    cols = Math.max(20, Math.floor(w / 20));
    rows = Math.max(14, Math.floor(h / 20));
    cells = new Float32Array(cols * rows);
  }

  return {
    meta: stillMeta,
    init: layout,
    resize(nw, nh) {
      if (nw === w && nh === h) return;
      layout(nw, nh);
    },
    update(frame) {
      const dt = Math.min(frame.dt, 0.05);
      if (!cells) return;
      const cw = w / cols;
      const ch = h / rows;
      for (let y = 0; y < rows; y++) {
        for (let x = 0; x < cols; x++) {
          const i = y * cols + x;
          const px = (x + 0.5) * cw;
          const py = (y + 0.5) * ch;
          const heat = heatAt(frame.motion, px, py);
          if (heat < 0.08) cells[i] = clamp(cells[i] + dt * 0.25, 0, 1);
          else cells[i] = clamp(cells[i] - heat * dt * 0.9, 0, 1);
        }
      }
    },
    draw(ctx) {
      if (cells) paint(ctx, w, h, cols, rows, cells);
    },
    hud() {
      if (!cells) return "";
      let sum = 0;
      for (let i = 0; i < cells.length; i++) sum += cells[i];
      return `glass ${Math.round((sum / cells.length) * 100)}%`;
    },
  };
}

// --- Tape Ghost ---
const tapeMeta: GameMeta = {
  id: "tape-ghost",
  title: "Tape Ghost",
  blurb: "A kicked puck ricochets off solidified trails and rings bells.",
  howTo: "Old motion becomes walls; hit every bell.",
  surface: "floor",
  group: "original",
  source: "Recorded path",
};

export function createTapeGhost(): Game {
  const paint = createTapeArt();
  let w = 0;
  let h = 0;
  let px = 0;
  let py = 0;
  let pvx = 0;
  let pvy = 0;
  let bells: { x: number; y: number; hit: boolean }[] = [];
  let hits = 0;

  function layout(nw: number, nh: number): void {
    w = nw;
    h = nh;
    px = w * 0.5;
    py = h * 0.5;
    pvx = 120;
    pvy = 0;
    hits = 0;
    bells = [];
    for (let i = 0; i < 5; i++) {
      bells.push({
        x: w * (0.15 + (i % 3) * 0.35),
        y: h * (0.2 + Math.floor(i / 3) * 0.5),
        hit: false,
      });
    }
  }

  type Segment = { x1: number; y1: number; x2: number; y2: number };

  function trailSegments(frame: Frame, runs?: Segment[][]): Segment[] {
    const segs: Segment[] = [];
    const lastByOwner = new Map<string, TrailPoint>();
    const runByOwner = runs && new Map<string, Segment[]>();
    const now = frame.motion.time;
    for (const point of frame.motion.trail) {
      if (now - point.t < 0.4) break;
      const owner = `${point.source ?? "pointer"}:${point.id}`;
      const previous = lastByOwner.get(owner);
      lastByOwner.set(owner, point);
      if (!previous || point.pointerSession !== previous.pointerSession ||
        point.t <= previous.t || point.t - previous.t > 0.1) {
        runByOwner?.delete(owner);
        continue;
      }
      if (point.x === previous.x && point.y === previous.y) continue;
      const segment = { x1: previous.x, y1: previous.y, x2: point.x, y2: point.y };
      segs.push(segment);
      if (runByOwner && runs) {
        let run = runByOwner.get(owner);
        if (!run) {
          run = [];
          runs.push(run);
          runByOwner.set(owner, run);
        }
        run.push(segment);
      }
    }
    return segs;
  }

  return {
    meta: tapeMeta,
    init: layout,
    resize(nw, nh) {
      if (nw === w && nh === h) return;
      layout(nw, nh);
    },
    update(frame) {
      const dt = Math.min(frame.dt, 0.05);
      const imp = frame.motion.impulse(px, py);
      if (imp.power > 0.05) {
        const kick = 80 * dt * 60;
        pvx += imp.x * kick;
        pvy += imp.y * kick;
      }
      px += pvx * dt;
      py += pvy * dt;
      pvx *= Math.pow(0.992, dt * 60);
      pvy *= Math.pow(0.992, dt * 60);
      if (px < 12) {
        px = 12;
        pvx *= -0.8;
      }
      if (px > w - 12) {
        px = w - 12;
        pvx *= -0.8;
      }
      if (py < 12) {
        py = 12;
        pvy *= -0.8;
      }
      if (py > h - 12) {
        py = h - 12;
        pvy *= -0.8;
      }
      for (const s of trailSegments(frame)) {
        const dx = s.x2 - s.x1;
        const dy = s.y2 - s.y1;
        const len = Math.hypot(dx, dy) || 1;
        const t = ((px - s.x1) * dx + (py - s.y1) * dy) / (len * len);
        const cl = clamp(t, 0, 1);
        const cx = s.x1 + dx * cl;
        const cy = s.y1 + dy * cl;
        const d = Math.hypot(px - cx, py - cy);
        if (d < 14) {
          const nx = -dy / len;
          const ny = dx / len;
          const dot = pvx * nx + pvy * ny;
          pvx -= 2 * dot * nx;
          pvy -= 2 * dot * ny;
        }
      }
      for (const bell of bells) {
        if (!bell.hit && Math.hypot(px - bell.x, py - bell.y) < 22) {
          bell.hit = true;
          hits++;
          frame.audio.note(440 + hits * 80);
        }
      }
    },
    draw(ctx, frame) {
      const runs: Segment[][] = [];
      const segments = trailSegments(frame, runs);
      paint(ctx, w, h, segments, runs, bells, px, py, frame.time);
    },
    hud() {
      return `bells ${hits}/${bells.length}`;
    },
  };
}

// --- Split Law ---
const splitMeta: GameMeta = {
  id: "split-law",
  title: "Split Law",
  blurb: "Left drag, right ice — kick the ball into end pockets.",
  howTo: "Two frictions on one table; score both pockets.",
  surface: "table",
  group: "original",
  source: "Two frictions",
};

export function createSplitLaw(): Game {
  const paint = createSplitArt();
  let w = 0;
  let h = 0;
  let bx = 0;
  let by = 0;
  let bvx = 0;
  let bvy = 0;
  let leftScore = 0;
  let rightScore = 0;
  let serveDelay = 0;

  function serve(): void {
    bx = w * 0.5;
    by = h * 0.5;
    bvx = (Math.random() > 0.5 ? 1 : -1) * 100;
    bvy = (Math.random() - 0.5) * 60;
  }

  function layout(nw: number, nh: number): void {
    w = nw;
    h = nh;
    leftScore = 0;
    rightScore = 0;
    serveDelay = 0;
    serve();
  }

  return {
    meta: splitMeta,
    init: layout,
    resize(nw, nh) {
      if (nw === w && nh === h) return;
      layout(nw, nh);
    },
    update(frame) {
      const dt = Math.min(frame.dt, 0.05);
      if (serveDelay > 0) {
        serveDelay -= dt;
        if (serveDelay < 1e-9) serveDelay = 0;
        return;
      }
      const imp = frame.motion.impulse(bx, by);
      const frameScale = dt * 60;
      if (imp.power > 0.03) {
        bvx += imp.x * 100 * frameScale;
        bvy += imp.y * 100 * frameScale;
      }
      for (const b of frame.motion.blobs) {
        if (Math.hypot(bx - b.x, by - b.y) < b.radius + 12) {
          bvx += b.vx * 0.12 * frameScale;
          bvy += b.vy * 0.12 * frameScale;
        }
      }
      const drag = bx < w * 0.5 ? 0.88 : 0.998;
      bvx *= Math.pow(drag, dt * 60);
      bvy *= Math.pow(drag, dt * 60);
      bx += bvx * dt;
      by += bvy * dt;
      if (by < 20) {
        by = 20;
        bvy *= -0.7;
      }
      if (by > h - 20) {
        by = h - 20;
        bvy *= -0.7;
      }
      if (Math.abs(by - h * 0.5) < 40 && (bx < 24 || bx > w - 24)) {
        if (bx < 24) leftScore++;
        else rightScore++;
        serve();
        serveDelay = 0.4;
        return;
      }
      if (bx < 16) {
        bx = 16;
        bvx *= -0.6;
      }
      if (bx > w - 16) {
        bx = w - 16;
        bvx *= -0.6;
      }
    },
    draw(ctx, frame) {
      paint(ctx, w, h, bx, by, bvx, bvy, serveDelay, leftScore, rightScore, frame.time);
    },
    hud() {
      return `L ${leftScore} · R ${rightScore}`;
    },
  };
}

// --- Quiet Hunt ---
const quietMeta: GameMeta = {
  id: "quiet-hunt",
  title: "Quiet Hunt",
  blurb: "A hunter follows cool paths toward a seed you defend with heat.",
  howTo: "Heat the seed with your body; survive as long as you can.",
  surface: "floor",
  group: "original",
  source: "Hunt the quiet",
};

export function createQuietHunt(): Game {
  const paint = createHuntArt();
  let w = 0;
  let h = 0;
  let hx = 0;
  let hy = 0;
  let stress = 0;
  let survival = 0;
  const seedX = () => w * 0.5;
  const seedY = () => h * 0.5;

  function resetHunter(): void {
    hx = w * 0.1;
    hy = h * 0.1;
    stress = 0;
    survival = 0;
  }

  function layout(nw: number, nh: number): void {
    w = nw;
    h = nh;
    resetHunter();
  }

  return {
    meta: quietMeta,
    init: layout,
    resize(nw, nh) {
      if (nw === w && nh === h) return;
      layout(nw, nh);
    },
    update(frame) {
      const dt = Math.min(frame.dt, 0.05);
      const motion = frame.motion;
      const sx = seedX();
      const sy = seedY();
      const distanceToSeed = Math.hypot(sx - hx, sy - hy);
      if (distanceToSeed > 0) {
        const cw = w / motion.cols;
        const ch = h / motion.rows;
        const searchRadius = Math.max(60, Math.hypot(cw, ch) * 2);
        const advance = Math.min(distanceToSeed, searchRadius);
        let targetX = lerp(hx, sx, advance / distanceToSeed);
        let targetY = lerp(hy, sy, advance / distanceToSeed);
        let bestCost = advance * -0.5 + heatAt(motion, targetX, targetY) * searchRadius * 0.7;

        // Favor a cool route while requiring every waypoint to approach the seed.
        for (let y = 0; y < motion.rows; y++) {
          for (let x = 0; x < motion.cols; x++) {
            const px = (x + 0.5) * cw;
            const py = (y + 0.5) * ch;
            const travel = Math.hypot(px - hx, py - hy);
            if (travel > searchRadius) continue;
            const progress = distanceToSeed - Math.hypot(px - sx, py - sy);
            if (progress < advance * 0.2) continue;
            const cost = travel - 1.5 * progress + heatAt(motion, px, py) * searchRadius * 0.7;
            if (cost < bestCost) {
              bestCost = cost;
              targetX = px;
              targetY = py;
            }
          }
        }

        const speed = 55 * (1 - 0.45 * heatAt(motion, hx, hy));
        const travel = Math.hypot(targetX - hx, targetY - hy);
        const fraction = Math.min(1, speed * dt / travel);
        hx = lerp(hx, targetX, fraction);
        hy = lerp(hy, targetY, fraction);
      }
      if (Math.hypot(hx - sx, hy - sy) < 20) {
        stress += dt * (1 - 0.65 * heatAt(motion, sx, sy));
        if (stress > 1.2) resetHunter();
      } else {
        survival += dt;
      }
    },
    draw(ctx, frame) {
      const { motion } = frame;
      paint(ctx, w, h, motion.cols, motion.rows, (x, y) => heatAt(motion, x, y),
        seedX(), seedY(), hx, hy, stress, frame.time);
    },
    hud() {
      return `survival ${survival.toFixed(1)}s`;
    },
  };
}

// --- Marble Organ ---
const marbleMeta: GameMeta = {
  id: "marble-organ",
  title: "Marble Organ",
  blurb: "A height field guides a marble that plays pentatonic notes.",
  howTo: "Motion raises terrain; the marble rolls and rings cells.",
  surface: "floor",
  group: "original",
  source: "Height field",
};

const pent = [261.63, 293.66, 329.63, 392.0, 440.0];

export function createMarbleOrgan(): Game {
  const paint = createOrganArt();
  let w = 0;
  let h = 0;
  let cols = 0;
  let rows = 0;
  let height = new Float32Array(0);
  let smoothed = new Float32Array(0);
  let mx = 0;
  let my = 0;
  let mvx = 0;
  let mvy = 0;
  let lastCell = -1;

  function layout(nw: number, nh: number): void {
    w = nw;
    h = nh;
    cols = 24;
    rows = 16;
    height = new Float32Array(cols * rows);
    smoothed = new Float32Array(cols * rows);
    mx = w * 0.3;
    my = h * 0.3;
    mvx = 0;
    mvy = 0;
    lastCell = -1;
  }

  return {
    meta: marbleMeta,
    init: layout,
    resize(nw, nh) {
      if (nw === w && nh === h) return;
      layout(nw, nh);
    },
    update(frame) {
      const dt = Math.min(frame.dt, 0.05);
      if (w <= 0 || h <= 0) return;
      const field = height;
      const cw = w / cols;
      const ch = h / rows;
      for (const b of frame.motion.blobs) {
        const gx = Math.floor(b.x / cw);
        const gy = Math.floor(b.y / ch);
        for (let dy = -2; dy <= 2; dy++) {
          for (let dx = -2; dx <= 2; dx++) {
            const x = gx + dx;
            const y = gy + dy;
            if (x < 0 || x >= cols || y < 0 || y >= rows) continue;
            const d = Math.hypot(dx, dy);
            if (d > 2.5) continue;
            field[y * cols + x] = clamp(field[y * cols + x] + (1 - d / 2.5) * 24 * dt, 0, 1);
          }
        }
      }
      const relax = Math.exp(-dt * 0.28);
      for (let i = 0; i < field.length; i++) {
        const x = i % cols;
        const y = Math.floor(i / cols);
        let avg = field[i];
        let n = 1;
        if (x > 0) {
          avg += field[i - 1];
          n++;
        }
        if (x < cols - 1) {
          avg += field[i + 1];
          n++;
        }
        if (y > 0) {
          avg += field[i - cols];
          n++;
        }
        if (y < rows - 1) {
          avg += field[i + cols];
          n++;
        }
        smoothed[i] = lerp(field[i], avg / n, dt * 2) * relax;
      }
      height = smoothed;
      smoothed = field;

      const sampleH = (px: number, py: number) => {
        const gx = clamp(px / cw - 0.5, 0, cols - 1);
        const gy = clamp(py / ch - 0.5, 0, rows - 1);
        const x0 = Math.floor(gx);
        const y0 = Math.floor(gy);
        const x1 = Math.min(cols - 1, x0 + 1);
        const y1 = Math.min(rows - 1, y0 + 1);
        const top = lerp(height[y0 * cols + x0], height[y0 * cols + x1], gx - x0);
        const bottom = lerp(height[y1 * cols + x0], height[y1 * cols + x1], gx - x0);
        return lerp(top, bottom, gy - y0);
      };
      const hL = sampleH(mx - 4, my);
      const hR = sampleH(mx + 4, my);
      const hU = sampleH(mx, my - 4);
      const hD = sampleH(mx, my + 4);
      mvx += (hL - hR) * 400 * dt;
      mvy += (hU - hD) * 400 * dt;

      const imp = frame.motion.impulse(mx, my);
      const kick = 60 * dt * 60;
      mvx += imp.x * kick;
      mvy += imp.y * kick;
      mvx *= Math.pow(0.98, dt * 60);
      mvy *= Math.pow(0.98, dt * 60);
      const insetX = Math.min(8, w / 2);
      const insetY = Math.min(8, h / 2);
      const nextX = mx + mvx * dt;
      const nextY = my + mvy * dt;
      mx = clamp(nextX, insetX, w - insetX);
      my = clamp(nextY, insetY, h - insetY);
      if (mx !== nextX) mvx = 0;
      if (my !== nextY) mvy = 0;
      const cellX = clamp(Math.floor(mx / cw), 0, cols - 1);
      const cellY = clamp(Math.floor(my / ch), 0, rows - 1);
      const cell = cellY * cols + cellX;
      if (cell !== lastCell) {
        lastCell = cell;
        frame.audio.note(pent[cell % pent.length]);
      }
    },
    draw(ctx, frame) {
      if (height.length) paint(ctx, w, h, cols, rows, height, mx, my, lastCell, frame.time);
    },
    hud() {
      return "marble roll";
    },
  };
}

// --- Spore Plot ---
const sporeMeta: GameMeta = {
  id: "spore-plot",
  title: "Spore Plot",
  blurb: "Plant slow spores, spread infection, prune sharp turns.",
  howTo: "Keep coverage between 18–55%; choke resets the plot.",
  surface: "floor",
  group: "original",
  source: "Spread and prune",
};

export function createSporePlot(): Game {
  const paint = createSporeArt();
  let w = 0;
  let h = 0;
  let cols = 0;
  let rows = 0;
  let plot: Float32Array | null = null;
  let path: { x: number; y: number }[] = [];
  let scoreT = 0;
  let chokeMsg = "";

  function layout(nw: number, nh: number): void {
    w = nw;
    h = nh;
    cols = 40;
    rows = 28;
    plot = new Float32Array(cols * rows);
    path = [];
    scoreT = 0;
    chokeMsg = "";
  }

  function coverage(): number {
    if (!plot) return 0;
    let n = 0;
    for (let i = 0; i < plot.length; i++) if (plot[i] > 0.5) n++;
    return n / plot.length;
  }

  return {
    meta: sporeMeta,
    init: layout,
    resize(nw, nh) {
      if (nw === w && nh === h) return;
      layout(nw, nh);
    },
    update(frame) {
      const dt = Math.min(frame.dt, 0.05);
      if (!plot) return;
      const cw = w / cols;
      const ch = h / rows;
      for (const blob of frame.motion.blobs) {
        if (Math.hypot(blob.vx, blob.vy) >= 40) continue;
        const x = Math.floor(blob.x / cw);
        const y = Math.floor(blob.y / ch);
        if (x < 0 || x >= cols || y < 0 || y >= rows) continue;
        plot[y * cols + x] = 1;

        const [a, b] = path;
        const last = b ?? a;
        if (last && x === last.x && y === last.y) continue;
        if (b) {
          const incoming = Math.atan2(b.y - a.y, b.x - a.x);
          const outgoing = Math.atan2(y - b.y, x - b.x);
          const delta = outgoing - incoming;
          const angle = Math.atan2(Math.sin(delta), Math.cos(delta));
          if (Math.abs(angle) > 2.5) plot[b.y * cols + b.x] = 0;
          path.shift();
        }
        path.push({ x, y });
      }
      const next = new Float32Array(plot);
      for (let y = 1; y < rows - 1; y++) {
        for (let x = 1; x < cols - 1; x++) {
          const i = y * cols + x;
          if (plot[i] < 0.5) continue;
          for (const [dx, dy] of [
            [1, 0],
            [-1, 0],
            [0, 1],
            [0, -1],
          ] as const) {
            const j = (y + dy) * cols + (x + dx);
            if (plot[j] < 0.5) next[j] = clamp(next[j] + dt * 0.35, 0, 1);
          }
        }
      }
      plot = next;
      const cov = coverage();
      if (cov > 0.78) {
        plot.fill(0);
        path = [];
        chokeMsg = "choked — reset";
        scoreT = 0;
      } else if (cov >= 0.18 && cov <= 0.55) {
        scoreT += dt;
        chokeMsg = "";
      }
    },
    draw(ctx) {
      if (plot) paint(ctx, w, h, cols, rows, plot, coverage(), chokeMsg !== "");
    },
    hud() {
      const cov = Math.round(coverage() * 100);
      if (chokeMsg) return chokeMsg;
      return `cover ${cov}% · ${scoreT.toFixed(1)}s`;
    },
  };
}