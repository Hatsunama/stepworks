// Stillness / Recorded path / Two frictions / Hunt the quiet / Height field / Spread and prune
import type { Frame, Game, GameMeta } from "./types.ts";
import { palette, fillBg, disc, ring, clamp } from "../engine/draw.ts";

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
      if (!cells) return;
      fillBg(ctx, w, h, palette.ink);
      const cw = w / cols;
      const ch = h / rows;
      for (let y = 0; y < rows; y++) {
        for (let x = 0; x < cols; x++) {
          const v = cells[y * cols + x];
          if (v < 0.05) continue;
          ctx.globalAlpha = v;
          ctx.fillStyle = palette.tooth;
          ctx.fillRect(x * cw, y * ch, cw, ch);
        }
      }
      ctx.globalAlpha = 1;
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

  function trailSegments(frame: Frame): { x1: number; y1: number; x2: number; y2: number }[] {
    const segs: { x1: number; y1: number; x2: number; y2: number }[] = [];
    const trail = frame.motion.trail;
    const now = frame.motion.time;
    for (let i = 1; i < trail.length; i++) {
      const a = trail[i - 1];
      const b = trail[i];
      if (now - a.t < 0.4 || now - b.t < 0.4) continue;
      segs.push({ x1: a.x, y1: a.y, x2: b.x, y2: b.y });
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
        pvx += imp.x * 80;
        pvy += imp.y * 80;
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
      fillBg(ctx, w, h, palette.moss);
      for (const s of trailSegments(frame)) {
        ctx.strokeStyle = palette.paper;
        ctx.lineWidth = 8;
        ctx.beginPath();
        ctx.moveTo(s.x1, s.y1);
        ctx.lineTo(s.x2, s.y2);
        ctx.stroke();
      }
      for (const bell of bells) {
        ring(ctx, bell.x, bell.y, 16, bell.hit ? palette.bile : palette.copper, 3);
      }
      disc(ctx, px, py, 10, palette.blood);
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
    serveDelay = 0;
  }

  function layout(nw: number, nh: number): void {
    w = nw;
    h = nh;
    leftScore = 0;
    rightScore = 0;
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
        return;
      }
      const imp = frame.motion.impulse(bx, by);
      if (imp.power > 0.03) {
        bvx += imp.x * 100;
        bvy += imp.y * 100;
      }
      for (const b of frame.motion.blobs) {
        if (Math.hypot(bx - b.x, by - b.y) < b.radius + 12) {
          bvx += b.vx * 0.12;
          bvy += b.vy * 0.12;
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
      if (bx < 24 && Math.abs(by - h * 0.5) < 40) {
        leftScore++;
        serveDelay = 0.4;
        serve();
      }
      if (bx > w - 24 && Math.abs(by - h * 0.5) < 40) {
        rightScore++;
        serveDelay = 0.4;
        serve();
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
    draw(ctx) {
      fillBg(ctx, w, h, palette.soot);
      ctx.fillStyle = palette.moss;
      ctx.fillRect(0, 0, w * 0.5, h);
      ctx.fillStyle = palette.pond;
      ctx.fillRect(w * 0.5, 0, w * 0.5, h);
      ctx.strokeStyle = palette.tooth;
      ctx.beginPath();
      ctx.moveTo(w * 0.5, 0);
      ctx.lineTo(w * 0.5, h);
      ctx.stroke();
      ctx.fillStyle = palette.bile;
      ctx.beginPath();
      ctx.arc(18, h * 0.5, 28, -Math.PI / 2, Math.PI / 2);
      ctx.fill();
      ctx.beginPath();
      ctx.arc(w - 18, h * 0.5, 28, Math.PI / 2, -Math.PI / 2);
      ctx.fill();
      if (serveDelay <= 0) disc(ctx, bx, by, 11, palette.copper);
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
  blurb: "A hunter seeks the coldest cell while you guard a seed.",
  howTo: "Heat the seed with your body; survive as long as you can.",
  surface: "floor",
  group: "original",
  source: "Hunt the quiet",
};

export function createQuietHunt(): Game {
  let w = 0;
  let h = 0;
  let hx = 0;
  let hy = 0;
  let stress = 0;
  let survival = 0;
  const seedX = () => w * 0.5;
  const seedY = () => h * 0.5;

  function layout(nw: number, nh: number): void {
    w = nw;
    h = nh;
    hx = w * 0.1;
    hy = h * 0.1;
    stress = 0;
    survival = 0;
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
      let bestX = seedX();
      let bestY = seedY();
      let bestH = heatAt(motion, seedX(), seedY()) - 0.08;
      const cols = motion.cols;
      const rows = motion.rows;
      const cw = w / cols;
      const ch = h / rows;
      for (let y = 0; y < rows; y++) {
        for (let x = 0; x < cols; x++) {
          const px = (x + 0.5) * cw;
          const py = (y + 0.5) * ch;
          const h0 = heatAt(motion, px, py);
          if (h0 < bestH) {
            bestH = h0;
            bestX = px;
            bestY = py;
          }
        }
      }
      const dx = bestX - hx;
      const dy = bestY - hy;
      const d = Math.hypot(dx, dy) || 1;
      hx += (dx / d) * 55 * dt;
      hy += (dy / d) * 55 * dt;
      if (Math.hypot(hx - seedX(), hy - seedY()) < 20) {
        stress += dt;
        if (stress > 1.2) {
          stress = 0;
          survival = 0;
        }
      } else {
        survival += dt;
      }
    },
    draw(ctx, frame) {
      fillBg(ctx, w, h, palette.ink);
      for (let y = 0; y < frame.motion.rows; y++) {
        for (let x = 0; x < frame.motion.cols; x++) {
          const px = (x / frame.motion.cols) * w;
          const py = (y / frame.motion.rows) * h;
          const heat = heatAt(frame.motion, px + 8, py + 8);
          if (heat < 0.05) continue;
          ctx.fillStyle = `rgba(125,79,134,${heat * 0.5})`;
          ctx.fillRect(px, py, w / frame.motion.cols, h / frame.motion.rows);
        }
      }
      disc(ctx, seedX(), seedY(), 14, palette.bile);
      disc(ctx, hx, hy, 10, palette.blood);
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
  let w = 0;
  let h = 0;
  let cols = 0;
  let rows = 0;
  let height: Float32Array | null = null;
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
      if (!height) return;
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
            field[y * cols + x] = clamp(field[y * cols + x] + (1 - d / 2.5) * 0.4, 0, 1);
          }
        }
      }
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
        field[i] = clamp(lerp(field[i], avg / n, dt * 2), 0, 1);
      }
      const sampleH = (px: number, py: number) => {
        const gx = clamp(Math.floor(px / cw), 0, cols - 1);
        const gy = clamp(Math.floor(py / ch), 0, rows - 1);
        return field[gy * cols + gx];
      };
      const hL = sampleH(mx - 4, my);
      const hR = sampleH(mx + 4, my);
      const hU = sampleH(mx, my - 4);
      const hD = sampleH(mx, my + 4);
      mvy += (hD - hU) * 400 * dt;
      mvx += (hR - hL) * 400 * dt;
      const imp = frame.motion.impulse(mx, my);
      mvx += imp.x * 60;
      mvy += imp.y * 60;
      mvx *= Math.pow(0.98, dt * 60);
      mvy *= Math.pow(0.98, dt * 60);
      mx += mvx * dt;
      my += mvy * dt;
      mx = clamp(mx, 8, w - 8);
      my = clamp(my, 8, h - 8);
      const cell = Math.floor(my / ch) * cols + Math.floor(mx / cw);
      if (cell !== lastCell) {
        lastCell = cell;
        frame.audio.note(pent[cell % pent.length]);
      }
    },
    draw(ctx) {
      if (!height) return;
      fillBg(ctx, w, h, palette.soot);
      const cw = w / cols;
      const ch = h / rows;
      for (let y = 0; y < rows; y++) {
        for (let x = 0; x < cols; x++) {
          const v = height[y * cols + x];
          ctx.fillStyle = v < 0.33 ? palette.moss : v < 0.66 ? palette.pond : palette.copper;
          ctx.globalAlpha = 0.5 + v * 0.5;
          ctx.fillRect(x * cw, y * ch, cw, ch);
        }
      }
      ctx.globalAlpha = 1;
      disc(ctx, mx, my, 10, palette.tooth);
    },
    hud() {
      return "marble roll";
    },
  };
}

function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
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
      for (const b of frame.motion.blobs) {
        const slow = Math.hypot(b.vx, b.vy) < 40;
        if (slow) {
          const gx = Math.floor(b.x / cw);
          const gy = Math.floor(b.y / ch);
          if (gx >= 0 && gx < cols && gy >= 0 && gy < rows) {
            plot[gy * cols + gx] = 1;
            path.push({ x: gx, y: gy });
          }
        }
      }
      if (path.length > 3) {
        const a = path[path.length - 3];
        const b = path[path.length - 2];
        const c = path[path.length - 1];
        const ang1 = Math.atan2(b.y - a.y, b.x - a.x);
        const ang2 = Math.atan2(c.y - b.y, c.x - b.x);
        let diff = ang2 - ang1;
        while (diff > Math.PI) diff -= Math.PI * 2;
        while (diff < -Math.PI) diff += Math.PI * 2;
        if (Math.abs(diff) > 2.5) {
          plot[b.y * cols + b.x] = 0;
        }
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
      if (!plot) return;
      fillBg(ctx, w, h, palette.ink);
      const cw = w / cols;
      const ch = h / rows;
      for (let y = 0; y < rows; y++) {
        for (let x = 0; x < cols; x++) {
          const v = plot[y * cols + x];
          if (v < 0.1) continue;
          ctx.fillStyle = palette.slime;
          ctx.globalAlpha = v;
          ctx.fillRect(x * cw, y * ch, cw, ch);
        }
      }
      ctx.globalAlpha = 1;
    },
    hud() {
      const cov = Math.round(coverage() * 100);
      if (chokeMsg) return chokeMsg;
      return `cover ${cov}% · ${scoreT.toFixed(1)}s`;
    },
  };
}