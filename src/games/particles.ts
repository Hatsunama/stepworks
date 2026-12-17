// Trails / Grow and Fall / Particles Appear / Particle Image
import type { TrailPoint } from "../engine/motion.ts";
import type { Game, GameMeta } from "./types.ts";
import { palette, disc, mulberry32 } from "../engine/draw.ts";
import { cometField, paintComet, paintSigil, paintSparks, paintSprouts, sigilField, sparkField, sproutField } from "../art/particles.ts";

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
  homeColor: string;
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

function cometOrigin(trail: TrailPoint[], turn: number): TrailPoint {
  const owners = { pointer: new Map<number, TrailPoint>(), camera: new Map<number, TrailPoint>() };
  let samples = 0;
  let sampleTime = Infinity;
  for (let i = trail.length - 1; i >= 0; i--) {
    const point = trail[i];
    if (point.t !== sampleTime) {
      if (++samples > 3) break;
      sampleTime = point.t;
    }
    const group = owners[point.source ?? "pointer"];
    if (!group.has(point.id)) group.set(point.id, point);
  }
  if (owners.pointer.size + owners.camera.size === 1) {
    return trail[trail.length - 1 - (turn % 3)];
  }
  // Stable ordering keeps the shared emission turn independent of input order.
  const byId = (a: TrailPoint, b: TrailPoint) => a.id - b.id;
  const recent = [
    ...[...owners.pointer.values()].sort(byId),
    ...[...owners.camera.values()].sort(byId),
  ];
  return recent[turn % recent.length];
}

export function createComet(): Game {
  const field = cometField();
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
        const p = cometOrigin(trail, trailIdx);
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
      paintComet(ctx, { w, h }, field, ants, frame.motion.trail, frame.motion.time, frame.motion.blobs);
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
  const field = sproutField();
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
    draw(ctx, frame) {
      paintSprouts(ctx, { w, h }, field, sprouts, frame.motion.blobs);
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
  const field = sparkField();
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
    draw(ctx, frame) {
      paintSparks(ctx, { w, h }, field, sparks, frame.motion.blobs);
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
  const field = sigilField();
  let w = 0;
  let h = 0;
  let dots: SigilDot[] = [];

  function sampleEye(): void {
    dots = [];
    if (w <= 0 || h <= 0) return;
    const ex = w * 0.5;
    const ey = h * 0.45;
    const size = Math.min(w, h);
    const outer = size * 0.22;
    const iris = size * 0.12;
    const pupil = size * 0.05;
    let data: ImageData["data"] | undefined;
    try {
      const off = document.createElement("canvas");
      off.width = w;
      off.height = h;
      const oc = off.getContext("2d");
      if (oc) {
        oc.clearRect(0, 0, w, h);
        disc(oc, ex, ey, outer, palette.tooth);
        disc(oc, ex, ey, iris, palette.pond);
        disc(oc, ex, ey, pupil, palette.blood);
        data = oc.getImageData?.(0, 0, w, h)?.data;
      }
    } catch {
      // Canvas allocation and readback can both fail. Sample the same discs geometrically.
    }

    const rand = mulberry32(33);
    const step = Math.max(6, Math.ceil(size / 180));
    const startX = data ? 0 : Math.max(0, Math.ceil((ex - outer) / step) * step);
    const startY = data ? 0 : Math.max(0, Math.ceil((ey - outer) / step) * step);
    const endX = data ? w : Math.min(w, Math.floor(ex + outer) + 1);
    const endY = data ? h : Math.min(h, Math.floor(ey + outer) + 1);
    const outerSq = outer ** 2;
    const irisSq = iris ** 2;
    const pupilSq = pupil ** 2;
    for (let y = startY; y < endY; y += step) {
      for (let x = startX; x < endX; x += step) {
        let homeColor: string;
        if (data) {
          const i = (y * w + x) * 4;
          if (!(data[i + 3] > 80 && rand() > 0.35)) continue;
          homeColor = "#" + [data[i], data[i + 1], data[i + 2]].map(channel => channel.toString(16).padStart(2, "0")).join("");
        } else {
          const distanceSq = (x - ex) ** 2 + (y - ey) ** 2;
          if (distanceSq > outerSq || rand() <= 0.35) continue;
          homeColor = palette.tooth;
          if (distanceSq <= irisSq) homeColor = palette.pond;
          if (distanceSq <= pupilSq) homeColor = palette.blood;
        }
        dots.push({ x, y, homeX: x, homeY: y, vx: 0, vy: 0, homeColor });
      }
    }
    // A very small surface may place the whole eye between lattice points.
    if (!data && dots.length === 0) {
      dots.push({ x: ex, y: ey, homeX: ex, homeY: ey, vx: 0, vy: 0, homeColor: palette.blood });
    }
  }

  function layout(nw: number, nh: number): void {
    w = nw;
    h = nh;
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
    draw(ctx, frame) {
      paintSigil(ctx, { w, h }, field, dots, frame.motion.blobs);
    },
    hud() {
      return `sigil ${dots.length}`;
    },
  };
}