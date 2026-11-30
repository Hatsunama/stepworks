// Chase / Delayed body / Stroke letters / Tempo / Swapped sides / Held wells
import type { Game, GameMeta } from "./types.ts";
import type { Pt } from "../engine/letters.ts";
import { recognize } from "../engine/letters.ts";
import { palette, fillBg, disc, ring, clamp } from "../engine/draw.ts";

// --- Safe Rings ---
const safeMeta: GameMeta = {
  id: "safe-rings",
  title: "Safe Rings",
  blurb: "Dodge a chasing ball while scooping rings for combo.",
  howTo: "Overlap rings before the ball tags you; catches reset combo.",
  surface: "floor",
  group: "original",
  source: "Chase",
};

export function createSafeRings(): Game {
  let w = 0;
  let h = 0;
  let bx = 0;
  let by = 0;
  let combo = 0;
  let rings: { x: number; y: number; r: number; life: number }[] = [];
  let score = 0;

  function layout(nw: number, nh: number): void {
    w = nw;
    h = nh;
    bx = w * 0.5;
    by = h * 0.5;
    combo = 0;
    score = 0;
    rings = [];
  }

  function spawnRing(): void {
    rings.push({
      x: 40 + Math.random() * (w - 80),
      y: 40 + Math.random() * (h - 80),
      r: 22 + Math.random() * 16,
      life: 4,
    });
  }

  return {
    meta: safeMeta,
    init: layout,
    resize(nw, nh) {
      if (nw === w && nh === h) return;
      layout(nw, nh);
    },
    update(frame) {
      const dt = Math.min(frame.dt, 0.05);
      let target: (typeof frame.motion.blobs)[0] | null = null;
      let best = Infinity;
      for (const b of frame.motion.blobs) {
        const d = Math.hypot(b.x - bx, b.y - by);
        if (d < best) {
          best = d;
          target = b;
        }
      }
      if (target) {
        const dx = target.x - bx;
        const dy = target.y - by;
        const d = Math.hypot(dx, dy) || 1;
        const sp = 80 + combo * 15;
        bx += (dx / d) * sp * dt;
        by += (dy / d) * sp * dt;
      }
      for (const b of frame.motion.blobs) {
        if (Math.hypot(bx - b.x, by - b.y) < b.radius + 12) {
          combo = 0;
        }
      }
      if (rings.length < 3 && Math.random() < dt * 0.8) spawnRing();
      const nextRings: typeof rings = [];
      for (const r of rings) {
        r.life -= dt;
        let got = false;
        for (const b of frame.motion.blobs) {
          const d = Math.hypot(r.x - b.x, r.y - b.y);
          if (d < r.r + b.radius) {
            got = true;
            combo++;
            score += combo;
            frame.audio.pop();
            break;
          }
        }
        if (!got && r.life > 0) nextRings.push(r);
      }
      rings = nextRings;
    },
    draw(ctx, frame) {
      fillBg(ctx, w, h, palette.moss);
      for (const r of rings) {
        ring(ctx, r.x, r.y, r.r, palette.bile, 3);
      }
      disc(ctx, bx, by, 14, palette.blood);
      for (const b of frame.motion.blobs) {
        disc(ctx, b.x, b.y, b.radius, palette.bruise);
      }
    },
    hud() {
      return `combo ${combo} · score ${score}`;
    },
  };
}

// --- Late Self ---
const lateMeta: GameMeta = {
  id: "late-self",
  title: "Late Self",
  blurb: "Your body from two seconds ago still kicks the ball.",
  howTo: "Two delayed kickers; first to three goals wins.",
  surface: "floor",
  group: "original",
  source: "Delayed body",
};

export function createLateSelf(): Game {
  let w = 0;
  let h = 0;
  let bx = 0;
  let by = 0;
  let bvx = 0;
  let bvy = 0;
  let west = 0;
  let east = 0;
  let history: { t: number; x: number; y: number }[] = [];

  function layout(nw: number, nh: number): void {
    w = nw;
    h = nh;
    bx = w * 0.5;
    by = h * 0.5;
    bvx = 90;
    bvy = 0;
    west = 0;
    east = 0;
    history = [];
  }

  function ghostAt(time: number): { x: number; y: number } | null {
    const target = time - 2;
    let best: { x: number; y: number } | null = null;
    for (const h0 of history) {
      if (h0.t <= target) best = h0;
    }
    return best;
  }

  return {
    meta: lateMeta,
    init: layout,
    resize(nw, nh) {
      if (nw === w && nh === h) return;
      layout(nw, nh);
    },
    update(frame) {
      const dt = Math.min(frame.dt, 0.05);
      let primary: { id: number; x: number; y: number } | null = null;
      for (const b of frame.motion.blobs) {
        if (b.id >= 10000) continue;
        if (!primary || b.id < primary.id) primary = b;
      }
      if (primary) history.push({ t: frame.time, x: primary.x, y: primary.y });
      history = history.filter((h0) => frame.time - h0.t < 4);
      const imp = frame.motion.impulse(bx, by);
      if (imp.power > 0.04) {
        bvx += imp.x * 90;
        bvy += imp.y * 90;
      }
      const ghost = ghostAt(frame.time);
      if (ghost) {
        const dx = bx - ghost.x;
        const dy = by - ghost.y;
        const d = Math.hypot(dx, dy) || 1;
        if (d < 40) {
          bvx += (dx / d) * 160;
          bvy += (dy / d) * 160;
        }
      }
      bx += bvx * dt;
      by += bvy * dt;
      bvx *= Math.pow(0.99, dt * 60);
      bvy *= Math.pow(0.99, dt * 60);
      if (by < 16) {
        by = 16;
        bvy *= -0.7;
      }
      if (by > h - 16) {
        by = h - 16;
        bvy *= -0.7;
      }
      if (bx < 20 && Math.abs(by - h * 0.5) < 50) {
        west++;
        bx = w * 0.5;
        by = h * 0.5;
        bvx = 100;
        bvy = 0;
      }
      if (bx > w - 20 && Math.abs(by - h * 0.5) < 50) {
        east++;
        bx = w * 0.5;
        by = h * 0.5;
        bvx = -100;
        bvy = 0;
      }
      if (west >= 3 || east >= 3) {
        west = 0;
        east = 0;
      }
    },
    draw(ctx, frame) {
      fillBg(ctx, w, h, palette.soot);
      const ghost = ghostAt(frame.time);
      if (ghost) {
        disc(ctx, ghost.x, ghost.y, 16, palette.pond);
        ctx.globalAlpha = 0.4;
      }
      disc(ctx, bx, by, 11, palette.copper);
      ctx.globalAlpha = 1;
      for (const b of frame.motion.blobs) {
        disc(ctx, b.x, b.y, b.radius, palette.bruise);
      }
    },
    hud() {
      return `W ${west} · E ${east}`;
    },
  };
}

// --- Foot Letters ---
const footMeta: GameMeta = {
  id: "foot-letters",
  title: "Foot Letters",
  blurb: "Draw strokes with your feet to spell O-O-Z-E and beyond.",
  howTo: "When you pause, the game reads the stroke into a letter.",
  surface: "wall",
  group: "original",
  source: "Stroke letters",
};

const words = ["OOZE", "SOIL", "COIL", "SILO"];

export function createFootLetters(): Game {
  let w = 0;
  let h = 0;
  let stroke: Pt[] = [];
  let lastTrailT = -1;
  let wordIdx = 0;
  let letterIdx = 0;
  let wrong = "";

  function layout(nw: number, nh: number): void {
    w = nw;
    h = nh;
    stroke = [];
    lastTrailT = -1;
    wordIdx = 0;
    letterIdx = 0;
    wrong = "";
  }

  function targetWord(): string {
    return words[wordIdx] ?? words[words.length - 1];
  }

  return {
    meta: footMeta,
    init: layout,
    resize(nw, nh) {
      if (nw === w && nh === h) return;
      layout(nw, nh);
    },
    update(frame) {
      for (const p of frame.motion.trail) {
        if (p.t <= lastTrailT) continue;
        lastTrailT = p.t;
        const prev = stroke[stroke.length - 1];
        if (prev && Math.hypot(p.x - prev.x, p.y - prev.y) < 4) continue;
        stroke.push({ x: p.x, y: p.y });
      }
      if (stroke.length > 400) stroke = stroke.slice(-400);
      if (frame.motion.idleFor > 0.4 && stroke.length > 12) {
        const letter = recognize(stroke);
        const expected = targetWord()[letterIdx];
        if (letter === expected) {
          letterIdx++;
          wrong = "";
          if (letterIdx >= targetWord().length) {
            wordIdx = Math.min(wordIdx + 1, words.length - 1);
            letterIdx = 0;
          }
        } else if (letter !== "?") {
          wrong = `heard ${letter}`;
        }
        stroke = [];
      }
    },
    draw(ctx, _frame) {
      fillBg(ctx, w, h, palette.ink);
      if (stroke.length > 1) {
        ctx.strokeStyle = palette.bile;
        ctx.lineWidth = 4;
        ctx.beginPath();
        ctx.moveTo(stroke[0].x, stroke[0].y);
        for (let i = 1; i < stroke.length; i++) ctx.lineTo(stroke[i].x, stroke[i].y);
        ctx.stroke();
      }
      ctx.fillStyle = palette.paper;
      ctx.font = "28px sans-serif";
      const word = targetWord();
      const shown = word.slice(0, letterIdx) + word.slice(letterIdx).replace(/./g, "_");
      ctx.fillText(shown, w * 0.1, h * 0.15);
      if (wrong) {
        ctx.fillStyle = palette.blood;
        ctx.font = "16px sans-serif";
        ctx.fillText(wrong, w * 0.1, h * 0.22);
      }
    },
    hud() {
      const word = targetWord();
      const progress = `${word.slice(0, letterIdx)}${"·".repeat(word.length - letterIdx)}`;
      return wrong ? `${progress} — ${wrong}` : progress;
    },
  };
}

// --- Baton ---
const batonMeta: GameMeta = {
  id: "baton",
  title: "Baton",
  blurb: "Thirty marchers mimic you and crowd a pen to win.",
  howTo: "Keep moving; hold thirty agents inside the pen for 1.5 seconds.",
  surface: "floor",
  group: "original",
  source: "Tempo",
};

interface Agent {
  x: number;
  y: number;
  vx: number;
  vy: number;
}

export function createBaton(): Game {
  let w = 0;
  let h = 0;
  let agents: Agent[] = [];
  let holdT = 0;
  let won = false;

  function layout(nw: number, nh: number): void {
    w = nw;
    h = nh;
    agents = [];
    for (let i = 0; i < 36; i++) {
      agents.push({
        x: Math.random() * w,
        y: Math.random() * h,
        vx: 0,
        vy: 0,
      });
    }
    holdT = 0;
    won = false;
  }

  const pen = () => ({
    x: w * 0.82,
    y: h * 0.35,
    w: w * 0.12,
    h: h * 0.3,
  });

  return {
    meta: batonMeta,
    init: layout,
    resize(nw, nh) {
      if (nw === w && nh === h) return;
      layout(nw, nh);
    },
    update(frame) {
      const dt = Math.min(frame.dt, 0.05);
      const lead = frame.motion.blobs[0];
      let heading = 0;
      let speed = 0;
      if (lead) {
        heading = Math.atan2(lead.vy, lead.vx);
        speed = Math.hypot(lead.vx, lead.vy);
      }
      const slowFactor = frame.motion.idleFor > 0.3 ? 0.3 : 1;
      const p = pen();
      let inside = 0;
      for (const a of agents) {
        a.vx = Math.cos(heading) * speed * slowFactor * 0.85 + a.vx * 0.15;
        a.vy = Math.sin(heading) * speed * slowFactor * 0.85 + a.vy * 0.15;
        a.x += a.vx * dt;
        a.y += a.vy * dt;
        if (
          a.x > p.x &&
          a.x < p.x + p.w &&
          a.y > p.y &&
          a.y < p.y + p.h
        ) {
          inside++;
        }
      }
      if (inside >= 30) holdT += dt;
      else holdT = Math.max(0, holdT - dt * 0.5);
      if (holdT >= 1.5) {
        won = true;
        holdT = 0;
        for (const a of agents) {
          a.vx = (Math.random() - 0.5) * 200;
          a.vy = (Math.random() - 0.5) * 200;
        }
      }
      if (won && frame.motion.idleFor > 0.5) won = false;
    },
    draw(ctx) {
      fillBg(ctx, w, h, palette.moss);
      const p = pen();
      ctx.strokeStyle = palette.bile;
      ctx.strokeRect(p.x, p.y, p.w, p.h);
      ctx.fillStyle = palette.paper;
      ctx.font = "14px sans-serif";
      ctx.fillText("pen", p.x, p.y - 6);
      for (const a of agents) {
        disc(ctx, a.x, a.y, 5, palette.copper);
      }
    },
    hud() {
      if (won) return "round won";
      return `hold ${holdT.toFixed(1)}s / 1.5s`;
    },
  };
}

// --- Crossed Wire ---
const wireMeta: GameMeta = {
  id: "crossed-wire",
  title: "Crossed Wire",
  blurb: "Water reaches mirrored flowers on the far side.",
  howTo: "A blob at (x,y) tends flowers near (w-x, y).",
  surface: "wall",
  group: "original",
  source: "Swapped sides",
};

interface Flower {
  x: number;
  y: number;
  bloom: number;
}

export function createCrossedWire(): Game {
  let w = 0;
  let h = 0;
  let flowers: Flower[] = [];
  let resetHold = 0;

  function layout(nw: number, nh: number): void {
    w = nw;
    h = nh;
    flowers = [];
    for (let i = 0; i < 3; i++) {
      flowers.push({ x: w * 0.2, y: h * (0.25 + i * 0.22), bloom: 0 });
      flowers.push({ x: w * 0.8, y: h * (0.25 + i * 0.22), bloom: 0 });
    }
    resetHold = 0;
  }

  return {
    meta: wireMeta,
    init: layout,
    resize(nw, nh) {
      if (nw === w && nh === h) return;
      layout(nw, nh);
    },
    update(frame) {
      const dt = Math.min(frame.dt, 0.05);
      for (const f of flowers) {
        f.bloom = clamp(f.bloom - dt * 0.12, 0, 1);
      }
      for (const b of frame.motion.blobs) {
        const mx = w - b.x;
        const my = b.y;
        for (const f of flowers) {
          if (Math.hypot(f.x - mx, f.y - my) < b.radius + 30) {
            f.bloom = clamp(f.bloom + dt * 0.6, 0, 1);
          }
        }
      }
      let open = 0;
      for (const f of flowers) if (f.bloom > 0.95) open++;
      if (open >= 6) {
        resetHold += dt;
        if (resetHold > 1.2) layout(w, h);
      } else resetHold = 0;
    },
    draw(ctx) {
      fillBg(ctx, w, h, palette.soot);
      ctx.strokeStyle = palette.copper;
      ctx.beginPath();
      ctx.moveTo(w * 0.5, 0);
      ctx.lineTo(w * 0.5, h);
      ctx.stroke();
      for (const f of flowers) {
        const col = f.bloom > 0.5 ? palette.bile : palette.bruise;
        disc(ctx, f.x, f.y, 8 + f.bloom * 14, col);
        ctx.strokeStyle = palette.moss;
        ctx.beginPath();
        ctx.moveTo(f.x, f.y);
        ctx.lineTo(f.x, f.y + 40);
        ctx.stroke();
      }
    },
    hud() {
      let open = 0;
      for (const f of flowers) if (f.bloom > 0.85) open++;
      return `open ${open}/6`;
    },
  };
}

// --- Pocket Wells ---
const pocketMeta: GameMeta = {
  id: "pocket-wells",
  title: "Pocket Wells",
  blurb: "Slow still feet drop wells that pull streaming grains.",
  howTo: "Hold still to place wells (max 4); grains score through pockets.",
  surface: "floor",
  group: "original",
  source: "Held wells",
};

interface Well {
  x: number;
  y: number;
  life: number;
}

interface Grain {
  x: number;
  y: number;
  vy: number;
}

export function createPocketWells(): Game {
  let w = 0;
  let h = 0;
  let wells: Well[] = [];
  let grains: Grain[] = [];
  let score = 0;
  let stillAcc = 0;

  function layout(nw: number, nh: number): void {
    w = nw;
    h = nh;
    wells = [];
    grains = [];
    score = 0;
    stillAcc = 0;
    for (let i = 0; i < 30; i++) {
      grains.push({ x: -Math.random() * 60, y: 40 + Math.random() * (h - 80), vy: 0 });
    }
  }

  return {
    meta: pocketMeta,
    init: layout,
    resize(nw, nh) {
      if (nw === w && nh === h) return;
      layout(nw, nh);
    },
    update(frame) {
      const dt = Math.min(frame.dt, 0.05);
      for (const b of frame.motion.blobs) {
        const spd = Math.hypot(b.vx, b.vy);
        if (spd < 40) {
          stillAcc += dt;
          if (stillAcc > 0.6 && wells.length < 4) {
            wells.push({ x: b.x, y: b.y, life: 8 });
            stillAcc = 0;
          }
        } else stillAcc = 0;
      }
      for (const well of wells) well.life -= dt;
      wells = wells.filter((well) => well.life > 0);

      for (const g of grains) {
        g.x += 70 * dt;
        let pulled = false;
        for (const well of wells) {
          const dx = well.x - g.x;
          const dy = well.y - g.y;
          const d = Math.hypot(dx, dy);
          if (d < 120) {
            g.x += (dx / (d || 1)) * 90 * dt;
            g.y += (dy / (d || 1)) * 90 * dt;
            pulled = true;
          }
        }
        if (!pulled) g.y += g.vy;
        if (g.x > w - 20) {
          score++;
          g.x = -10;
          g.y = 40 + Math.random() * (h - 80);
        }
        for (const well of wells) {
          if (Math.hypot(g.x - well.x, g.y - well.y) < 14) {
            g.x = 0;
            g.y = Math.random() * h;
            score += 2;
            break;
          }
        }
      }
      if (grains.length < 40 && Math.random() < dt) {
        grains.push({ x: -10, y: Math.random() * h, vy: 0 });
      }
    },
    draw(ctx) {
      fillBg(ctx, w, h, palette.ink);
      for (const well of wells) {
        disc(ctx, well.x, well.y, 18, palette.pond);
        ctx.globalAlpha = well.life / 8;
        ring(ctx, well.x, well.y, 24, palette.bile, 2);
        ctx.globalAlpha = 1;
      }
      for (const g of grains) {
        disc(ctx, g.x, g.y, 3, palette.slime);
      }
    },
    hud() {
      return `grains ${score} · wells ${wells.length}`;
    },
  };
}