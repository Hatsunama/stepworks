// Trails / Grow and Fall / Particles Appear / Particle Image
import type { Game, GameMeta } from "./types.ts";
import { palette, fillBg, disc, clamp, mulberry32 } from "../engine/draw.ts";

interface Ant {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  goal: number;
}

interface Sprout {
  x: number;
  y: number;
  vy: number;
  rise: boolean;
  life: number;
}

interface Spark {
  x: number;
  y: number;
  phase: number;
  life: number;
}

interface SigilDot {
  x: number;
  y: number;
  homeX: number;
  homeY: number;
  vx: number;
  vy: number;
}

const cometMeta: GameMeta = {
  id: "comet-ants",
  title: "Comet Ants",
  blurb: "Motion sheds ants that march along your trail then fade.",
  howTo: "Keep moving; each comet spawns marching specks.",
  surface: "floor",
  group: "mechanic",
  source: "Trails",
};

export function createComet(): Game {
  let w = 0;
  let h = 0;
  let ants: Ant[] = [];
  let trailIdx = 0;

  function layout(nw: number, nh: number): void {
    w = nw;
    h = nh;
    ants = [];
    trailIdx = 0;
  }

  return {
    meta: cometMeta,
    init: layout,
    resize(nw, nh) {
      if (nw === w && nh === h) return;
      layout(nw, nh);
    },
    update(frame) {
      const dt = Math.min(frame.dt, 0.05);
      const trail = frame.motion.trail;
      if (trail.length > 2 && Math.random() < dt * 18) {
        const p = trail[trail.length - 1 - (trailIdx % 3)];
        trailIdx++;
        const ang = Math.random() * Math.PI * 2;
        ants.push({
          x: p.x,
          y: p.y,
          vx: Math.cos(ang) * 30,
          vy: Math.sin(ang) * 30,
          life: 2.5,
          goal: Math.random() * Math.PI * 2,
        });
      }
      for (const b of frame.motion.blobs) {
        if (Math.hypot(b.vx, b.vy) > 50 && Math.random() < dt * 12) {
          ants.push({
            x: b.x,
            y: b.y,
            vx: b.vx * 0.1,
            vy: b.vy * 0.1,
            life: 2.2,
            goal: Math.atan2(b.vy, b.vx),
          });
        }
      }
      for (const a of ants) {
        a.goal += dt * 2;
        a.vx += Math.cos(a.goal) * 40 * dt;
        a.vy += Math.sin(a.goal) * 40 * dt;
        a.vx *= Math.pow(0.95, dt * 60);
        a.vy *= Math.pow(0.95, dt * 60);
        a.x += a.vx * dt;
        a.y += a.vy * dt;
        a.life -= dt;
      }
      ants = ants.filter((a) => a.life > 0);
    },
    draw(ctx, frame) {
      fillBg(ctx, w, h, palette.moss);
      for (const p of frame.motion.trail) {
        const age = frame.motion.time - p.t;
        if (age > 3) continue;
        ctx.globalAlpha = clamp(1 - age / 3, 0, 1) * 0.5;
        disc(ctx, p.x, p.y, 2, palette.bile);
      }
      ctx.globalAlpha = 1;
      for (const a of ants) {
        ctx.globalAlpha = clamp(a.life / 2.5, 0, 1);
        disc(ctx, a.x, a.y, 3, palette.copper);
      }
      ctx.globalAlpha = 1;
    },
    hud() {
      return `ants ${ants.length}`;
    },
  };
}

const sproutMeta: GameMeta = {
  id: "sprout-rain",
  title: "Sprout Rain",
  blurb: "Seeds spawn at blobs and rise or fall with gravity.",
  howTo: "Your steps seed the floor; sprouts drift up or down.",
  surface: "floor",
  group: "mechanic",
  source: "Grow and Fall",
};

export function createSprout(): Game {
  let w = 0;
  let h = 0;
  let sprouts: Sprout[] = [];

  function layout(nw: number, nh: number): void {
    w = nw;
    h = nh;
    sprouts = [];
  }

  return {
    meta: sproutMeta,
    init: layout,
    resize(nw, nh) {
      if (nw === w && nh === h) return;
      layout(nw, nh);
    },
    update(frame) {
      const dt = Math.min(frame.dt, 0.05);
      for (const b of frame.motion.blobs) {
        if (Math.random() < dt * 6) {
          sprouts.push({
            x: b.x + (Math.random() - 0.5) * 20,
            y: b.y,
            vy: (Math.random() > 0.5 ? -1 : 1) * (30 + Math.random() * 60),
            rise: Math.random() > 0.5,
            life: 3,
          });
        }
      }
      for (const s of sprouts) {
        const g = s.rise ? -120 : 140;
        s.vy += g * dt;
        s.y += s.vy * dt;
        s.life -= dt;
        if (s.y < 0) s.y = h;
        if (s.y > h) s.y = 0;
      }
      sprouts = sprouts.filter((s) => s.life > 0);
    },
    draw(ctx) {
      fillBg(ctx, w, h, palette.ink);
      for (const s of sprouts) {
        const col = s.rise ? palette.slime : palette.bruise;
        ctx.globalAlpha = clamp(s.life / 3, 0, 1);
        disc(ctx, s.x, s.y, 4, col);
        ctx.strokeStyle = palette.bile;
        ctx.beginPath();
        ctx.moveTo(s.x, s.y);
        ctx.lineTo(s.x, s.y - 10 * (s.rise ? 1 : -1));
        ctx.stroke();
      }
      ctx.globalAlpha = 1;
    },
    hud() {
      return `sprouts ${sprouts.length}`;
    },
  };
}

const sparkMeta: GameMeta = {
  id: "spark-litter",
  title: "Spark Litter",
  blurb: "Sparks twinkle where motion visits, then die in place.",
  howTo: "Move to seed static sparks on the wall.",
  surface: "wall",
  group: "mechanic",
  source: "Particles Appear",
};

export function createSpark(): Game {
  let w = 0;
  let h = 0;
  let sparks: Spark[] = [];

  function layout(nw: number, nh: number): void {
    w = nw;
    h = nh;
    sparks = [];
  }

  return {
    meta: sparkMeta,
    init: layout,
    resize(nw, nh) {
      if (nw === w && nh === h) return;
      layout(nw, nh);
    },
    update(frame) {
      const dt = Math.min(frame.dt, 0.05);
      for (const b of frame.motion.blobs) {
        if (Math.random() < dt * 10) {
          sparks.push({
            x: b.x + (Math.random() - 0.5) * 30,
            y: b.y + (Math.random() - 0.5) * 30,
            phase: Math.random() * Math.PI * 2,
            life: 2 + Math.random() * 2,
          });
        }
      }
      for (const s of sparks) {
        s.phase += dt * 12;
        s.life -= dt;
      }
      if (sparks.length > 400) sparks = sparks.slice(-400);
      sparks = sparks.filter((s) => s.life > 0);
    },
    draw(ctx) {
      fillBg(ctx, w, h, palette.soot);
      for (const s of sparks) {
        const tw = 0.5 + Math.sin(s.phase) * 0.5;
        ctx.globalAlpha = tw * clamp(s.life / 2, 0, 1);
        disc(ctx, s.x, s.y, 2 + tw * 3, palette.bile);
      }
      ctx.globalAlpha = 1;
    },
    hud() {
      return `sparks ${sparks.length}`;
    },
  };
}

const sigilMeta: GameMeta = {
  id: "sigil-melt",
  title: "Sigil Melt",
  blurb: "An eye of particles springs home when blobs smear it.",
  howTo: "Disturb the sigil; it reforms from sampled dots.",
  surface: "wall",
  group: "mechanic",
  source: "Particle Image",
};

export function createSigil(): Game {
  let w = 0;
  let h = 0;
  let dots: SigilDot[] = [];
  let sampled = false;

  function sampleEye(): void {
    const off = document.createElement("canvas");
    off.width = w;
    off.height = h;
    const oc = off.getContext("2d");
    if (!oc) return;
    fillBg(oc, w, h, palette.ink);
    const ex = w * 0.5;
    const ey = h * 0.45;
    disc(oc, ex, ey, Math.min(w, h) * 0.22, palette.tooth);
    disc(oc, ex, ey, Math.min(w, h) * 0.12, palette.pond);
    disc(oc, ex, ey, Math.min(w, h) * 0.05, palette.blood);
    const img = oc.getImageData(0, 0, w, h);
    if (!img) return;
    dots = [];
    const rand = mulberry32(33);
    const step = 6;
    for (let y = 0; y < h; y += step) {
      for (let x = 0; x < w; x += step) {
        const i = (y * w + x) * 4;
        if (img.data[i + 3] > 80 && rand() > 0.35) {
          dots.push({ x, y, homeX: x, homeY: y, vx: 0, vy: 0 });
        }
      }
    }
    sampled = true;
  }

  function layout(nw: number, nh: number): void {
    w = nw;
    h = nh;
    sampled = false;
    dots = [];
    sampleEye();
  }

  return {
    meta: sigilMeta,
    init: layout,
    resize(nw, nh) {
      if (nw === w && nh === h) return;
      layout(nw, nh);
    },
    update(frame) {
      const dt = Math.min(frame.dt, 0.05);
      if (!sampled) sampleEye();
      const k = 12;
      for (const d of dots) {
        for (const b of frame.motion.blobs) {
          const dx = d.x - b.x;
          const dy = d.y - b.y;
          const dist = Math.hypot(dx, dy);
          if (dist < b.radius + 8 && dist > 1) {
            d.vx += (dx / dist) * 200 * dt;
            d.vy += (dy / dist) * 200 * dt;
          }
        }
        d.vx += (d.homeX - d.x) * k * dt;
        d.vy += (d.homeY - d.y) * k * dt;
        d.vx *= Math.pow(0.86, dt * 60);
        d.vy *= Math.pow(0.86, dt * 60);
        d.x += d.vx * dt;
        d.y += d.vy * dt;
      }
    },
    draw(ctx) {
      fillBg(ctx, w, h, palette.ink);
      for (const d of dots) {
        const dist = Math.hypot(d.x - d.homeX, d.y - d.homeY);
        const col = dist > 12 ? palette.copper : palette.tooth;
        disc(ctx, d.x, d.y, 2.5, col);
      }
    },
    hud() {
      return `sigil ${dots.length}`;
    },
  };
}