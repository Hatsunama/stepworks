// Sports
import type { Frame, Game, GameMeta } from "./types.ts";
import { createPetriArt } from "../art/petri.ts";

const meta: GameMeta = {
  id: "petri-match",
  title: "Petri Match",
  blurb: "Kick a puck through mouth goals in a petri dish.",
  howTo: "Step to kick; tap the corner chip to switch puck or cell.",
  surface: "floor",
  group: "mechanic",
  source: "Sports",
};

function applyImpulse(
  bx: number,
  by: number,
  frame: Frame,
  scale: number,
): { x: number; y: number } {
  const imp = frame.motion.impulse(bx, by);
  return {
    x: imp.x * scale * imp.power * 120,
    y: imp.y * scale * imp.power * 120,
  };
}

export function createPetri(): Game {
  let w = 0;
  let h = 0;
  let bx = 0;
  let by = 0;
  let bvx = 0;
  let bvy = 0;
  let west = 0;
  let east = 0;
  let puckMode = true;
  let freezeT = 0;
  const chip = { x: 22, y: 82, r: 20 };
  const goalHalfHeight = 36;
  let hudText = "West 0 — East 0";
  const br = 14;
  const art = createPetriArt();

  function serve(): void {
    bx = w * 0.5;
    by = h * 0.52;
    bvx = (Math.random() > 0.5 ? 1 : -1) * 180;
    bvy = (Math.random() - 0.5) * 80;
  }

  function layout(nw: number, nh: number): void {
    art.reset();
    w = nw;
    h = nh;
    serve();
    west = 0;
    east = 0;
    freezeT = 0;
    hudText = "West 0 — East 0";
  }

  function blobKick(frame: Frame): void {
    const imp = applyImpulse(bx, by, frame, puckMode ? 1 : 1.4);
    const rate = frame.dt * 60;
    bvx += imp.x * rate;
    bvy += imp.y * rate;
  }

  return {
    meta,
    init(nw, nh) {
      layout(nw, nh);
    },
    resize(nw, nh) {
      if (nw === w && nh === h) return;
      layout(nw, nh);
    },
    update(frame) {
      const dt = Math.min(frame.dt, 0.05);
      if (w <= 0) return;

      if (freezeT > 0) {
        freezeT -= dt;
        return;
      }

      for (const b of frame.motion.blobs) {
        if (frame.motion.pressedIds?.has(b.id) && Math.hypot(b.x - chip.x, b.y - chip.y) <= chip.r) {
          puckMode = !puckMode;
          break;
        }
      }
      blobKick(frame);

      const friction = puckMode ? 0.92 : 0.97;
      bvx *= Math.pow(friction, dt * 60);
      bvy *= Math.pow(friction, dt * 60);

      bx += bvx * dt;
      by += bvy * dt;

      const cx = w * 0.5;
      const cy = h * 0.52;
      const rx = w * 0.46;
      const ry = h * 0.38;
      const pdx = (bx - cx) / rx;
      const pdy = (by - cy) / ry;
      const d = pdx * pdx + pdy * pdy;
      const inGoalOpening = Math.abs(by - cy) < goalHalfHeight;
      if (d > 1 && !inGoalOpening) {
        const len = Math.sqrt(d);
        bx = cx + (pdx / len) * rx;
        by = cy + (pdy / len) * ry;
        const normalLength = Math.hypot(pdx / rx, pdy / ry) || 1;
        const nx = (pdx / rx) / normalLength;
        const ny = (pdy / ry) / normalLength;
        const dot = bvx * nx + bvy * ny;
        if (dot > 0) {
          const bounce = puckMode ? 0.85 : 0.95;
          bvx -= (1 + bounce) * dot * nx;
          bvy -= (1 + bounce) * dot * ny;
        }
      }

      const gl = h * 0.52;
      const westMouth = w * 0.04;
      const eastMouth = w * 0.96;
      if (bx < westMouth && Math.abs(by - gl) < goalHalfHeight && bvx < 0) {
        art.score("west", frame.time);
        west++;
        serve();
        bvx = Math.abs(bvx);
      }
      if (bx > eastMouth && Math.abs(by - gl) < goalHalfHeight && bvx > 0) {
        art.score("east", frame.time);
        east++;
        serve();
        bvx = -Math.abs(bvx);
      }

      hudText = `West ${west} — East ${east}`;
      if (west >= 5 || east >= 5) {
        freezeT = 2;
        west = 0;
        east = 0;
        serve();
      }
      art.sample(bx, by, frame.time);
    },
    draw(ctx, frame) {
      art.draw(ctx, frame, {
        w,
        h,
        puck: { x: bx, y: by, r: br },
        chip,
        puckMode,
        goalHalfHeight,
        frozen: freezeT > 0,
      });
    },
    hud() {
      return hudText;
    },
  };
}