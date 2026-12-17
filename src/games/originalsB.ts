// Chase / Delayed body / Stroke letters / Tempo / Swapped sides / Held wells
import type { Game, GameMeta } from "./types.ts";
import type { Pt } from "../engine/letters.ts";
import type { MotionBlob, MotionField } from "../engine/motion.ts";
import { recognize } from "../engine/letters.ts";
import { clamp } from "../engine/draw.ts";
import { echoField, letterField, paintEcho, paintLetters, paintSafe, safeField, type ArtBurst } from "../art/originalsB.ts";
import { currentField, flockField, gardenField, paintFlock, paintGarden, paintWells } from "../art/originalsBGarden.ts";
import { reducedMotion } from "../art/originalsBPaint.ts";

function inputKey(input: Pick<MotionBlob, "id" | "source">): string {
  return (input.source ?? "pointer") + ":" + input.id;
}

function activeInputs({ blobs, releasedIds }: MotionField): MotionBlob[] {
  return blobs.filter((blob) => blob.source === "camera" || !releasedIds?.has(blob.id));
}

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
  const field = safeField();
  let aim: Pt | null = null;
  let collection: ArtBurst | null = null;
  let tag: ArtBurst | null = null;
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
    aim = null;
    collection = null;
    tag = null;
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
      aim = target;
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
          if (combo > 0) tag = { x: bx, y: by, t: frame.time };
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
            collection = { x: r.x, y: r.y, t: frame.time };
            frame.audio.pop();
            break;
          }
        }
        if (!got && r.life > 0) nextRings.push(r);
      }
      rings = nextRings;
    },
    draw(ctx, frame) {
      paintSafe(ctx, { w, h }, field, rings, { x: bx, y: by }, aim, frame.motion.blobs, collection, tag, frame.time);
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
  const field = echoField();
  let goalBurst: ArtBurst | null = null;
  let echoContact: ArtBurst | null = null;
  let touchingEcho = false;
  let w = 0;
  let h = 0;
  let bx = 0;
  let by = 0;
  let bvx = 0;
  let bvy = 0;
  let west = 0;
  let east = 0;
  let primaryKey: string | null = null;
  let history: { t: number; position: Pt | null }[] = [];

  function layout(nw: number, nh: number): void {
    w = nw;
    h = nh;
    bx = w * 0.5;
    by = h * 0.5;
    bvx = 90;
    bvy = 0;
    west = 0;
    east = 0;
    primaryKey = null;
    history = [];
    goalBurst = null;
    echoContact = null;
    touchingEcho = false;
  }

  function ghostAt(time: number): Pt | null {
    const target = time - 2;
    for (let i = history.length - 1; i >= 0; i--) {
      const sample = history[i];
      if (sample.t - target > 1e-9) continue;
      return target - sample.t <= 0.05 + 1e-9 ? sample.position : null;
    }
    return null;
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
      const active = activeInputs(frame.motion);
      const primary = active.find((b) => inputKey(b) === primaryKey) ?? active[0];
      primaryKey = primary ? inputKey(primary) : null;
      history.push({
        t: frame.time,
        position: primary ? { x: primary.x, y: primary.y } : null,
      });
      history = history.filter((sample) => frame.time - sample.t < 4);
      const kickScale = dt * 60;
      const imp = frame.motion.impulse(bx, by);
      if (imp.power > 0.04) {
        bvx += imp.x * 90 * kickScale;
        bvy += imp.y * 90 * kickScale;
      }
      const ghost = ghostAt(frame.time);
      let touch = false;
      if (ghost) {
        const dx = bx - ghost.x;
        const dy = by - ghost.y;
        const d = Math.hypot(dx, dy) || 1;
        if (d < 40) {
          touch = true;
          if (!touchingEcho) echoContact = { x: bx, y: by, t: frame.time };
          bvx += (dx / d) * 160 * kickScale;
          bvy += (dy / d) * 160 * kickScale;
        }
      }
      touchingEcho = touch;
      const previousX = bx;
      const previousY = by;
      bx += bvx * dt;
      by += bvy * dt;
      const nextY = by;
      bvx *= Math.pow(0.99, kickScale);
      bvy *= Math.pow(0.99, kickScale);
      const top = Math.min(16, h / 2);
      if (by < top || by > h - top) {
        by = clamp(by, top, h - top);
        bvy *= -0.7;
      }

      const left = Math.min(20, w / 2);
      if (bx < left || bx > w - left) {
        const westSide = bx < left;
        const side = westSide ? left : w - left;
        const crossing = bx === previousX ? 1 : clamp((side - previousX) / (bx - previousX), 0, 1);
        const crossingY = clamp(previousY + (nextY - previousY) * crossing, top, h - top);
        if (Math.abs(crossingY - h / 2) < 50) {
          goalBurst = { x: side, y: crossingY, t: frame.time };
          if (westSide) west++;
          else east++;
          bx = w / 2;
          by = h / 2;
          bvx = westSide ? 100 : -100;
          bvy = 0;
        } else {
          bx = side;
          bvx = (westSide ? 1 : -1) * Math.abs(bvx) * 0.7;
        }
      }
      if (west >= 3 || east >= 3) {
        west = 0;
        east = 0;
      }
    },
    draw(ctx, frame) {
      const ghost = ghostAt(frame.time);
      const path: Pt[] = [];
      if (ghost && !reducedMotion()) {
        for (let i = 6; i > 0; i--) {
          const sample = ghostAt(frame.time - i * 0.075);
          if (sample) path.push(sample);
        }
      }
      paintEcho(ctx, { w, h }, field, { x: bx, y: by, vx: bvx, vy: bvy }, ghost, path,
        activeInputs(frame.motion), [west, east], goalBurst, echoContact, frame.time);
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
  const field = letterField();
  let recognition: ArtBurst | null = null;
  let w = 0;
  let h = 0;
  let stroke: Pt[] = [];
  let lastTrailT: number | null = null;
  let strokeOwner: string | null = null;
  let strokeIdle = 0;
  let wordIdx = 0;
  let letterIdx = 0;
  let wrong = "";

  function layout(nw: number, nh: number): void {
    w = nw;
    h = nh;
    stroke = [];
    lastTrailT = null;
    strokeOwner = null;
    strokeIdle = 0;
    wordIdx = 0;
    letterIdx = 0;
    wrong = "";
    recognition = null;
  }

  function targetWord(): string {
    return words[wordIdx] ?? words[words.length - 1];
  }

  function finishStroke(time: number): void {
    if (stroke.length > 12) {
      const letter = recognize(stroke);
      if (letter === targetWord()[letterIdx]) {
        recognition = { ...stroke[stroke.length - 1], t: time };
        letterIdx++;
        wrong = "";
        if (letterIdx >= targetWord().length) {
          wordIdx = Math.min(wordIdx + 1, words.length - 1);
          letterIdx = 0;
        }
      } else if (letter !== "?") {
        wrong = "heard " + letter;
      }
    }
    stroke = [];
    strokeOwner = null;
    strokeIdle = 0;
  }

  return {
    meta: footMeta,
    init: layout,
    resize(nw, nh) {
      if (nw === w && nh === h) return;
      layout(nw, nh);
    },
    update(frame) {
      const { trail } = frame.motion;
      const active = new Map(activeInputs(frame.motion).map((b) => [inputKey(b), b]));
      if (strokeOwner !== null && !active.has(strokeOwner)) finishStroke(frame.time);

      // Read the whole new batch, including points whose sample times are equal.
      const cutoff = lastTrailT ?? frame.time - frame.dt + 1e-9;
      let first = trail.length;
      while (first > 0 && trail[first - 1].t > cutoff) first--;
      lastTrailT = Math.max(cutoff, trail[trail.length - 1]?.t ?? cutoff);

      let added = false;
      for (let i = first; i < trail.length; i++) {
        const p = trail[i];
        const key = inputKey(p);
        if (!active.has(key)) continue;
        strokeOwner ??= key;
        if (key !== strokeOwner) continue;
        const prev = stroke[stroke.length - 1];
        if (prev && Math.hypot(p.x - prev.x, p.y - prev.y) < 4) continue;
        stroke.push({ x: p.x, y: p.y });
        added = true;
      }
      if (stroke.length > 400) stroke = stroke.slice(-400);

      const owner = strokeOwner === null ? undefined : active.get(strokeOwner);
      if (owner) {
        strokeIdle = added || Math.hypot(owner.vx, owner.vy) > 40 ? 0 : strokeIdle + frame.dt;
        if (strokeIdle > 0.4) finishStroke(frame.time);
      }
    },
    draw(ctx, frame) {
      paintLetters(ctx, { w, h }, field, stroke, targetWord(), letterIdx, wrong, recognition, frame.time);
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
  blurb: "Lead a flock of marchers into the pen.",
  howTo: "Move to lead the flock. Keep thirty agents in the pen for 1.5 seconds.",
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
  const field = flockField();
  let w = 0;
  let h = 0;
  let agents: Agent[] = [];
  let holdT = 0;
  let won = false;
  let roundArmed = true;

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
    roundArmed = true;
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
      const lead = activeInputs(frame.motion)[0];
      const speed = lead ? Math.hypot(lead.vx, lead.vy) : 0;
      const p = pen();
      const spacing = Math.min(p.w / 8, p.h / 8, 12);
      const maxSpeed = Math.max(140, Math.min(w, h) * 0.6);
      const response = 1 - Math.exp(-20 * dt);
      let inside = 0;
      for (let i = 0; i < agents.length; i++) {
        const a = agents[i];
        let vx = 0;
        let vy = 0;
        if (lead && speed > 20) {
          // Each marcher follows a separate formation position around the moving leader.
          const targetX = lead.x + ((i % 6) - 2.5) * spacing;
          const targetY = lead.y + (Math.floor(i / 6) - 2.5) * spacing;
          const tempo = Math.min(0.25, maxSpeed * 0.25 / speed);
          vx = (targetX - a.x) * 2.8 + lead.vx * tempo;
          vy = (targetY - a.y) * 2.8 + lead.vy * tempo;
          const limit = Math.min(1, maxSpeed / (Math.hypot(vx, vy) || 1));
          vx *= limit;
          vy *= limit;
        }
        a.vx += (vx - a.vx) * response;
        a.vy += (vy - a.vy) * response;
        a.x = clamp(a.x + a.vx * dt, 0, w);
        a.y = clamp(a.y + a.vy * dt, 0, h);
        if (
          a.x > p.x &&
          a.x < p.x + p.w &&
          a.y > p.y &&
          a.y < p.y + p.h
        ) {
          inside++;
        }
      }
      if (inside < 30) roundArmed = true;
      holdT = !won && roundArmed && inside >= 30 ? holdT + dt : 0;
      if (holdT + 1e-9 >= 1.5) {
        won = true;
        roundArmed = false;
        holdT = 0;
        for (const a of agents) {
          a.vx = (Math.random() - 0.5) * 200;
          a.vy = (Math.random() - 0.5) * 200;
        }
      }
      if (won && frame.motion.idleFor > 0.5) won = false;
    },
    draw(ctx, frame) {
      paintFlock(ctx, { w, h }, field, pen(), agents, activeInputs(frame.motion)[0], holdT, won, frame.time);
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
  const field = gardenField();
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
    draw(ctx, frame) {
      paintGarden(ctx, { w, h }, field, flowers, frame.motion.blobs, resetHold, frame.time);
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
  const field = currentField();
  let capture: ArtBurst | null = null;
  let passage: ArtBurst | null = null;
  let w = 0;
  let h = 0;
  let wells: Well[] = [];
  let grains: Grain[] = [];
  let score = 0;
  let stillness = new Map<string, number>();

  function layout(nw: number, nh: number): void {
    w = nw;
    h = nh;
    wells = [];
    grains = [];
    score = 0;
    capture = null;
    passage = null;
    stillness.clear();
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
      for (const well of wells) well.life -= dt;
      wells = wells.filter((well) => well.life > 0);

      const held = new Map<string, number>();
      for (const b of activeInputs(frame.motion)) {
        if (Math.hypot(b.vx, b.vy) >= 40) continue;
        const key = inputKey(b);
        const duration = (stillness.get(key) ?? 0) + dt;
        if (duration > 0.6 && wells.length < 4) {
          wells.push({ x: b.x, y: b.y, life: 8 });
        } else {
          held.set(key, Math.min(duration, 0.6));
        }
      }
      stillness = held;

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
          passage = { x: w - 20, y: g.y, t: frame.time };
          g.x = -10;
          g.y = 40 + Math.random() * (h - 80);
        }
        for (const well of wells) {
          if (Math.hypot(g.x - well.x, g.y - well.y) < 14) {
            capture = { x: well.x, y: well.y, t: frame.time };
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
    draw(ctx, frame) {
      const holds = activeInputs(frame.motion).flatMap((b) => {
        const duration = stillness.get(inputKey(b));
        return duration === undefined ? [] : [{ x: b.x, y: b.y, fraction: duration / 0.6 }];
      });
      paintWells(ctx, { w, h }, field, wells, grains, holds, capture, passage, frame.time);
    },
    hud() {
      return `grains ${score} · wells ${wells.length}`;
    },
  };
}