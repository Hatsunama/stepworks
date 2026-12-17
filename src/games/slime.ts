// Fluids floor / Fluids wall / Stomp Derby
import type { Game, GameMeta } from "./types.ts";
import { createSlimeFallArt, createDerbyArt } from "../art/slimeWall.ts";
import { createSlimeRiverArt } from "../art/slimeRiver.ts";
import { Fluid } from "../engine/fluid.ts";
import { clamp } from "../engine/draw.ts";

const riverMeta: GameMeta = {
  id: "slime-river",
  title: "Slime River",
  blurb: "Footsteps part a floor of goo that slowly refills.",
  howTo: "Step to splat the slime; it seeps shut behind you.",
  surface: "floor",
  group: "slime",
  source: "Fluids floor",
};

export function createSlimeRiver(): Game {
  let w = 0;
  let h = 0;
  let fluid: Fluid | null = null;
  let drawArt: ReturnType<typeof createSlimeRiverArt> | null = null;

  function layout(nw: number, nh: number): void {
    w = nw;
    h = nh;
    fluid = new Fluid(80, Math.max(40, Math.floor((nh / nw) * 80)));
    fluid.fill(1);
    drawArt = createSlimeRiverArt(w, h, fluid.w, fluid.h);
  }

  return {
    meta: riverMeta,
    init: layout,
    resize(nw, nh) {
      if (nw === w && nh === h) return;
      layout(nw, nh);
    },
    update(frame) {
      const dt = Math.min(frame.dt, 0.05);
      if (!fluid) return;
      for (const b of frame.motion.blobs) {
        const nx = b.x / w;
        const ny = b.y / h;
        const vx = b.vx * 0.05;
        const vy = b.vy * 0.05;
        const rate = dt * 60;
        fluid.splat(nx, ny, vx * rate, vy * rate, -0.8 * rate);
      }
      fluid.step(dt, { refill: 1.2, decay: 1.1 });
    },
    draw(ctx, frame) {
      if (fluid) drawArt?.(ctx, fluid, frame.time);
    },
    hud() {
      return "goo parting";
    },
  };
}

const fallMeta: GameMeta = {
  id: "slime-fall",
  title: "Slime Fall",
  blurb: "A wall sheet of slime smears under gravity and kicks.",
  howTo: "Blobs add sideways splats; gravity drags the curtain down.",
  surface: "wall",
  group: "slime",
  source: "Fluids wall",
};

export function createSlimeFall(): Game {
  let w = 0;
  let h = 0;
  let fluid: Fluid | null = null;
  let art: ReturnType<typeof createSlimeFallArt> | null = null;
  let feedAcc = 0;

  function layout(nw: number, nh: number): void {
    w = nw;
    h = nh;
    fluid = new Fluid(64, 72);
    fluid.fill(0.2);
    art = createSlimeFallArt(w, h, fluid.w, fluid.h);
    feedAcc = 0;
  }

  return {
    meta: fallMeta,
    init: layout,
    resize(nw, nh) {
      if (nw === w && nh === h) return;
      layout(nw, nh);
    },
    update(frame) {
      const dt = Math.min(frame.dt, 0.05);
      if (!fluid) return;
      feedAcc += dt;
      if (feedAcc > 0.05) {
        feedAcc = 0;
        for (let x = 2; x < fluid.w - 2; x++) {
          const i = x;
          fluid.dens[i] = clamp(fluid.dens[i] + 0.15, 0, 1.5);
        }
      }
      for (const b of frame.motion.blobs) {
        const rate = dt * 60;
        fluid.splat(b.x / w, b.y / h, b.vx * 0.08 * rate, 0, 0.4 * rate);
      }
      fluid.step(dt, { gravity: 90, decay: 0.9, refill: 0.3 });
    },
    draw(ctx, frame) {
      if (fluid) art?.(ctx, fluid, frame.time);
    },
    hud() {
      return "sheet smear";
    },
  };
}

interface Car {
  x: number;
  lane: number;
  flipped: boolean;
  flipT: number;
  scored: boolean;
  hue: number;
}

const derbyMeta: GameMeta = {
  id: "stomp-derby",
  title: "Stomp Derby",
  blurb: "Cars cross lanes; stomp flips them for a one-time score.",
  howTo: "Blob overlap flips a car; it slows, rights itself, keeps driving.",
  surface: "floor",
  group: "slime",
  source: "Stomp Derby",
};

export function createDerby(): Game {
  const art = createDerbyArt();
  let w = 0;
  let h = 0;
  let cars: Car[] = [];
  let score = 0;
  const lanes = 4;

  function layout(nw: number, nh: number): void {
    w = nw;
    h = nh;
    cars = [];
    score = 0;
    for (let i = 0; i < 7; i++) {
      cars.push({
        x: Math.random() * w,
        lane: i % lanes,
        flipped: false,
        flipT: 0,
        scored: false,
        hue: Math.random(),
      });
    }
  }

  return {
    meta: derbyMeta,
    init: layout,
    resize(nw, nh) {
      if (nw === w && nh === h) return;
      layout(nw, nh);
    },
    update(frame) {
      const dt = Math.min(frame.dt, 0.05);
      const laneH = h / (lanes + 1);
      for (const c of cars) {
        const speed = c.flipped ? 25 : 110;
        c.x += speed * dt;
        if (c.x > w + 40) {
          c.x = -40;
          c.scored = false;
        }
        for (const b of frame.motion.blobs) {
          const cy = laneH * (c.lane + 1);
          const d = Math.hypot(c.x - b.x, cy - b.y);
          if (d < b.radius + 22 && !c.flipped) {
            c.flipped = true;
            c.flipT = 0.8;
            if (!c.scored) {
              c.scored = true;
              score++;
              frame.audio.thud();
            }
          }
        }
        if (c.flipped) {
          c.flipT -= dt;
          if (c.flipT <= 0) c.flipped = false;
        }
      }
    },
    draw(ctx, frame) {
      art(ctx, w, h, cars, frame.time);
    },
    hud() {
      return `stomps ${score}`;
    },
  };
}