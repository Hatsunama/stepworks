// Footprints / Balloon Pop / Break Apart / Disco Dots
import { MAX_INPUT_GAP } from "../engine/motion.ts";
import type { Game, GameMeta } from "./types.ts";
import { palette, clamp, mulberry32 } from "../engine/draw.ts";
import { createSoupArt } from "../art/floorSoup.ts";
import { createCarnivalArt } from "../art/floorCarnival.ts";
import { createTotemArt } from "../art/floorTotem.ts";
import { createDiscoArt } from "../art/floorDisco.ts";

interface Stamp {
  x: number;
  y: number;
  angle: number;
  life: number;
  ripple: boolean;
}

interface Balloon {
  x: number;
  y: number;
  vx: number;
  vy: number;
  r: number;
  hue: number;
}

interface Piece {
  x: number;
  y: number;
  homeX: number;
  homeY: number;
  vx: number;
  vy: number;
}

interface DotCell {
  energy: number;
}

// --- Step Soup ---
const stepSoupMeta: GameMeta = {
  id: "step-soup",
  title: "Step Soup",
  blurb: "Footprints and ripples stamp into a simmering floor.",
  howTo: "Move blobs to leave fading prints in the broth.",
  surface: "floor",
  group: "mechanic",
  source: "Footprints",
};

export function createStepSoup(): Game {
  const drawArt = createSoupArt();
  let w = 0;
  let h = 0;
  let stamps: Stamp[] = [];
  let flipFoot = false;
  const stampTime = new Map<string, number>();

  function layout(nw: number, nh: number): void {
    w = nw;
    h = nh;
    stamps = [];
    flipFoot = false;
    stampTime.clear();
  }

  return {
    meta: stepSoupMeta,
    init: layout,
    resize(nw, nh) {
      if (nw === w && nh === h) return;
      layout(nw, nh);
    },
    update(frame) {
      const dt = Math.min(frame.dt, 0.05);
      const active = new Set<string>();
      for (const b of frame.motion.blobs) {
        const key = (b.source ?? "pointer") + ":" + b.id;
        active.add(key);
        if (b.sampleDt === 0) continue;
        const duration = Math.min(b.sampleDt ?? dt, MAX_INPUT_GAP);
        let credit = Math.hypot(b.vx, b.vy) > 30 ? (stampTime.get(key) ?? 0) + duration : 0;
        while (credit + 1e-9 >= 1 / 60) {
          stamps.push({ x: b.x, y: b.y, angle: Math.atan2(b.vy, b.vx), life: 1, ripple: flipFoot });
          flipFoot = !flipFoot;
          credit -= 1 / 60;
        }
        stampTime.set(key, Math.max(0, credit));
      }
      for (const key of stampTime.keys()) if (!active.has(key)) stampTime.delete(key);
      // Age prints on the same real-time clock as the incoming samples.
      const fade = (frame.motion.elapsed || dt) * 0.25;
      for (const s of stamps) s.life -= fade;
      stamps = stamps.filter((s) => s.life > 0.02);
    },
    draw(ctx, frame) {
      drawArt(ctx, w, h, stamps, frame.motion.blobs, frame.time);
    },
    hud() {
      return `prints ${stamps.length}`;
    },
  };
}

// --- Lung Choir ---
const lungMeta: GameMeta = {
  id: "lung-choir",
  title: "Lung Choir",
  blurb: "Drifting balloons pop with confetti when you touch them.",
  howTo: "Overlap a balloon to pop it; more return from above.",
  surface: "wall",
  group: "mechanic",
  source: "Balloon Pop",
};

export function createLung(): Game {
  const drawArt = createCarnivalArt();
  let w = 0;
  let h = 0;
  let balloons: Balloon[] = [];
  let pops = 0;
  let confetti: { x: number; y: number; vx: number; vy: number; life: number; c: string }[] = [];

  function spawn(): void {
    balloons.push({
      x: Math.random() * w,
      y: -30,
      vx: (Math.random() - 0.5) * 30,
      vy: 25 + Math.random() * 35,
      r: 18 + Math.random() * 16,
      hue: Math.random(),
    });
  }

  function layout(nw: number, nh: number): void {
    w = nw;
    h = nh;
    balloons = [];
    confetti = [];
    pops = 0;
    for (let i = 0; i < 6; i++) spawn();
  }

  return {
    meta: lungMeta,
    init: layout,
    resize(nw, nh) {
      if (nw === w && nh === h) return;
      layout(nw, nh);
    },
    update(frame) {
      const dt = Math.min(frame.dt, 0.05);
      if (balloons.length < 10 && Math.random() < dt * 0.4) spawn();

      const next: Balloon[] = [];
      for (const b of balloons) {
        b.x += b.vx * dt;
        b.y += b.vy * dt;
        b.vx += Math.sin(frame.time * 2 + b.hue * 10) * dt * 8;
        let popped = false;
        for (const blob of frame.motion.blobs) {
          const d = Math.hypot(b.x - blob.x, b.y - blob.y);
          if (d < b.r + blob.radius * 0.8) {
            popped = true;
            frame.audio.pop();
            pops++;
            for (let i = 0; i < 18; i++) {
              const ang = Math.random() * Math.PI * 2;
              confetti.push({
                x: b.x,
                y: b.y,
                vx: Math.cos(ang) * (60 + Math.random() * 120),
                vy: Math.sin(ang) * (60 + Math.random() * 120),
                life: 1,
                c: [palette.bile, palette.copper, palette.bruise, palette.slime][i % 4],
              });
            }
            break;
          }
        }
        if (!popped && b.y < h + 40) next.push(b);
      }
      balloons = next;
      for (const c of confetti) {
        c.x += c.vx * dt;
        c.y += c.vy * dt;
        c.vy += 80 * dt;
        c.life -= dt * 0.9;
      }
      confetti = confetti.filter((c) => c.life > 0);
    },
    draw(ctx, frame) {
      drawArt(ctx, w, h, balloons, confetti, frame.time);
    },
    hud() {
      return `pops ${pops}`;
    },
  };
}

// --- Totem Crack ---
const totemMeta: GameMeta = {
  id: "totem-crack",
  title: "Totem Crack",
  blurb: "A stacked figure shatters; pieces crawl home when scattered.",
  howTo: "Blobs scatter fragments; watch them spring back into place.",
  surface: "wall",
  group: "mechanic",
  source: "Break Apart",
};

export function createTotem(): Game {
  const drawArt = createTotemArt();
  let w = 0;
  let h = 0;
  let pieces: Piece[] = [];

  function buildTotem(): void {
    pieces = [];
    const cx = w * 0.5;
    const baseY = h * 0.78;
    const rand = mulberry32(7);
    for (let i = 0; i < 80; i++) {
      const layer = Math.floor(i / 12);
      const hx = cx + (rand() - 0.5) * (50 - layer * 4);
      const hy = baseY - layer * 28 - rand() * 18;
      pieces.push({ x: hx, y: hy, homeX: hx, homeY: hy, vx: 0, vy: 0 });
    }
  }

  function layout(nw: number, nh: number): void {
    w = nw;
    h = nh;
    buildTotem();
  }

  return {
    meta: totemMeta,
    init: layout,
    resize(nw, nh) {
      if (nw === w && nh === h) return;
      layout(nw, nh);
    },
    update(frame) {
      const dt = Math.min(frame.dt, 0.05);
      const k = 8;
      const damp = Math.pow(0.82, dt * 60);
      for (const p of pieces) {
        for (const b of frame.motion.blobs) {
          const dx = p.x - b.x;
          const dy = p.y - b.y;
          const d = Math.hypot(dx, dy);
          if (d < b.radius + 6 && d > 1e-3) {
            const force = (1 - d / (b.radius + 6)) * 220;
            p.vx += (dx / d) * force * dt;
            p.vy += (dy / d) * force * dt;
            p.vx += b.vx * 0.08 * dt * 60;
            p.vy += b.vy * 0.08 * dt * 60;
          }
        }
        const ax = (p.homeX - p.x) * k;
        const ay = (p.homeY - p.y) * k;
        p.vx += ax * dt;
        p.vy += ay * dt;
        p.vx *= damp;
        p.vy *= damp;
        p.x += p.vx * dt;
        p.y += p.vy * dt;
      }
    },
    draw(ctx) {
      drawArt(ctx, w, h, pieces);
    },
    hud() {
      let scattered = 0;
      for (const p of pieces) {
        if (Math.hypot(p.x - p.homeX, p.y - p.homeY) > 20) scattered++;
      }
      return `scattered ${scattered}`;
    },
  };
}

// --- Fever Grid ---
const feverMeta: GameMeta = {
  id: "fever-grid",
  title: "Fever Grid",
  blurb: "Disco dots glow where you step; drone follows their fever.",
  howTo: "Raise nearby dot energy; watch colors pulse with the hum.",
  surface: "floor",
  group: "mechanic",
  source: "Disco Dots",
};

export function createFever(): Game {
  const drawArt = createDiscoArt();
  let w = 0;
  let h = 0;
  let cols = 0;
  let rows = 0;
  let grid: DotCell[] = [];

  function layout(nw: number, nh: number): void {
    w = nw;
    h = nh;
    cols = Math.max(10, Math.floor(w / 32));
    rows = Math.max(8, Math.floor(h / 32));
    grid = [];
    for (let i = 0; i < cols * rows; i++) grid.push({ energy: 0 });
  }

  return {
    meta: feverMeta,
    init: layout,
    resize(nw, nh) {
      if (nw === w && nh === h) return;
      layout(nw, nh);
    },
    update(frame) {
      const dt = Math.min(frame.dt, 0.05);
      const cellW = w / cols;
      const cellH = h / rows;
      for (const b of frame.motion.blobs) {
        const cx = Math.floor(b.x / cellW);
        const cy = Math.floor(b.y / cellH);
        const rad = Math.ceil(b.radius / Math.min(cellW, cellH)) + 1;
        for (let dy = -rad; dy <= rad; dy++) {
          for (let dx = -rad; dx <= rad; dx++) {
            const gx = cx + dx;
            const gy = cy + dy;
            if (gx < 0 || gx >= cols || gy < 0 || gy >= rows) continue;
            const d = Math.hypot(dx, dy);
            if (d > rad) continue;
            const i = gy * cols + gx;
            grid[i].energy = clamp(grid[i].energy + (1 - d / rad) * 0.6 * dt * 60, 0, 1);
          }
        }
      }
      let sum = 0;
      for (const c of grid) {
        c.energy = clamp(c.energy - dt * 0.35, 0, 1);
        sum += c.energy;
      }
      frame.audio.setDrone(sum / grid.length);
    },
    draw(ctx, frame) {
      drawArt(ctx, w, h, cols, rows, grid, frame.time);
    },
    hud() {
      let avg = 0;
      for (const c of grid) avg += c.energy;
      return `fever ${Math.round((avg / Math.max(1, grid.length)) * 100)}%`;
    },
  };
}
