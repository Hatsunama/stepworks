// Fluids floor / Fluids wall / Stomp Derby
import type { Game, GameMeta } from "./types.ts";
import { Fluid } from "../engine/fluid.ts";
import { palette, fillBg, disc, clamp } from "../engine/draw.ts";

function drawFluid(
  ctx: CanvasRenderingContext2D,
  fluid: Fluid,
  w: number,
  h: number,
  off: HTMLCanvasElement,
  slimeColor: boolean,
): void {
  const oc = off.getContext("2d");
  if (!oc) return;
  const fw = fluid.w;
  const fh = fluid.h;
  const img = oc.createImageData(fw, fh);
  const data = img.data;
  for (let y = 0; y < fh; y++) {
    for (let x = 0; x < fw; x++) {
      const d = fluid.dens[y * fw + x];
      const i = (y * fw + x) * 4;
      const a = clamp(d, 0, 1);
      if (slimeColor) {
        data[i] = Math.floor(120 + a * 80);
        data[i + 1] = Math.floor(180 + a * 60);
        data[i + 2] = Math.floor(60 + a * 40);
      } else {
        data[i] = Math.floor(40 + a * 100);
        data[i + 1] = Math.floor(90 + a * 120);
        data[i + 2] = Math.floor(100 + a * 80);
      }
      data[i + 3] = Math.floor(a * 220);
    }
  }
  oc.putImageData(img, 0, 0);
  ctx.imageSmoothingEnabled = true;
  ctx.drawImage(off, 0, 0, fw, fh, 0, 0, w, h);
}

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
  let off: HTMLCanvasElement | null = null;

  function layout(nw: number, nh: number): void {
    w = nw;
    h = nh;
    fluid = new Fluid(80, Math.max(40, Math.floor((nh / nw) * 80)));
    fluid.fill(1);
    off = document.createElement("canvas");
    off.width = fluid.w;
    off.height = fluid.h;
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
        fluid.splat(nx, ny, vx, vy, -0.8);
      }
      fluid.step(dt, { refill: 1.2, decay: 1.1 });
    },
    draw(ctx) {
      if (!fluid || !off) return;
      fillBg(ctx, w, h, palette.moss);
      for (let i = 0; i < 20; i++) {
        ctx.globalAlpha = 0.2;
        ctx.fillStyle = palette.soot;
        ctx.fillRect((i % 5) * (w / 5), Math.floor(i / 5) * (h / 5), w / 5 - 2, h / 5 - 2);
      }
      ctx.globalAlpha = 1;
      drawFluid(ctx, fluid, w, h, off, true);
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
  let off: HTMLCanvasElement | null = null;
  let feedAcc = 0;

  function layout(nw: number, nh: number): void {
    w = nw;
    h = nh;
    fluid = new Fluid(64, 72);
    fluid.fill(0.2);
    off = document.createElement("canvas");
    off.width = fluid.w;
    off.height = fluid.h;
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
        fluid.splat(b.x / w, b.y / h, b.vx * 0.08, 0, 0.4);
      }
      fluid.step(dt, { gravity: 90, decay: 0.9, refill: 0.3 });
    },
    draw(ctx) {
      if (!fluid || !off) return;
      fillBg(ctx, w, h, palette.ink);
      drawFluid(ctx, fluid, w, h, off, true);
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
    draw(ctx) {
      fillBg(ctx, w, h, palette.soot);
      const laneH = h / (lanes + 1);
      for (let l = 0; l < lanes; l++) {
        const y = laneH * (l + 1);
        ctx.strokeStyle = palette.moss;
        ctx.setLineDash([8, 8]);
        ctx.beginPath();
        ctx.moveTo(0, y);
        ctx.lineTo(w, y);
        ctx.stroke();
        ctx.setLineDash([]);
      }
      for (const c of cars) {
        const y = laneH * (c.lane + 1);
        ctx.save();
        ctx.translate(c.x, y);
        if (c.flipped) ctx.rotate(Math.PI / 2);
        ctx.fillStyle = c.hue > 0.5 ? palette.copper : palette.pond;
        ctx.fillRect(-18, -10, 36, 20);
        disc(ctx, -12, 12, 4, palette.ink);
        disc(ctx, 12, 12, 4, palette.ink);
        ctx.restore();
      }
    },
    hud() {
      return `stomps ${score}`;
    },
  };
}