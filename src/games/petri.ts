// Sports
import type { Frame, Game, GameMeta } from "./types.ts";
import type { MotionBlob } from "../engine/motion.ts";
import { palette, fillBg, disc, ring } from "../engine/draw.ts";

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
  let hudText = "West 0 — East 0";
  const br = 14;

  function serve(): void {
    bx = w * 0.5;
    by = h * 0.5;
    bvx = (Math.random() > 0.5 ? 1 : -1) * 180;
    bvy = (Math.random() - 0.5) * 80;
  }

  function layout(nw: number, nh: number): void {
    w = nw;
    h = nh;
    serve();
    west = 0;
    east = 0;
    freezeT = 0;
    hudText = "West 0 — East 0";
  }

  function blobKick(blobs: MotionBlob[], frame: Frame): void {
    for (const b of blobs) {
      const dx = bx - b.x;
      const dy = by - b.y;
      if (Math.hypot(dx, dy) < br + b.radius) {
        const imp = applyImpulse(bx, by, frame, puckMode ? 1 : 1.4);
        bvx += imp.x;
        bvy += imp.y;
      }
    }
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

      const chipR = 28;
      if (frame.motion.pressed) {
        for (const b of frame.motion.blobs) {
          if (b.x < chipR * 1.2 && b.y < chipR * 1.2) {
            puckMode = !puckMode;
            break;
          }
        }
      }

      blobKick(frame.motion.blobs, frame);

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
      if (d > 1) {
        const len = Math.sqrt(d);
        bx = cx + (pdx / len) * rx;
        by = cy + (pdy / len) * ry;
        const nx = pdx / len;
        const ny = pdy / len;
        const dot = bvx * nx + bvy * ny;
        bvx -= 2 * dot * nx * (puckMode ? 0.85 : 1.1);
        bvy -= 2 * dot * ny * (puckMode ? 0.85 : 1.1);
      }

      const gl = h * 0.52;
      const gw = 22;
      if (bx < gw && Math.abs(by - gl) < 36 && bvx < 0) {
        west++;
        serve();
        bvx = Math.abs(bvx);
      }
      if (bx > w - gw && Math.abs(by - gl) < 36 && bvx > 0) {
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
    },
    draw(ctx, frame) {
      fillBg(ctx, w, h, palette.ink);
      const cx = w * 0.5;
      const cy = h * 0.52;
      ctx.save();
      ctx.translate(cx, cy);
      ctx.scale(w * 0.46, h * 0.38);
      ctx.beginPath();
      ctx.arc(0, 0, 1, 0, Math.PI * 2);
      ctx.restore();
      ctx.strokeStyle = palette.slime;
      ctx.lineWidth = 3;
      ctx.stroke();

      ctx.fillStyle = palette.moss;
      ctx.beginPath();
      ctx.ellipse(cx, cy, w * 0.45, h * 0.37, 0, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = palette.bile;
      ctx.beginPath();
      ctx.arc(16, h - 48, 22, Math.PI * 0.2, Math.PI * 1.2);
      ctx.arc(16, h - 48, 14, Math.PI * 1.2, Math.PI * 0.2, true);
      ctx.fill();
      ctx.fillStyle = palette.blood;
      ctx.beginPath();
      ctx.arc(w - 16, h - 48, 22, Math.PI * 0.2, Math.PI * 1.2);
      ctx.arc(w - 16, h - 48, 14, Math.PI * 1.2, Math.PI * 0.2, true);
      ctx.fill();

      ctx.fillStyle = palette.copper;
      ctx.font = "11px sans-serif";
      ctx.fillText(puckMode ? "puck" : "cell", 8, 18);

      const chipColor = puckMode ? palette.pond : palette.bruise;
      disc(ctx, 22, 22, 20, chipColor);
      ring(ctx, 22, 22, 20, palette.tooth, 1.5);

      disc(ctx, bx, by, br, puckMode ? palette.copper : palette.bile);
      ring(ctx, bx, by, br, palette.tooth, 1);

      for (const b of frame.motion.blobs) {
        disc(ctx, b.x, b.y, b.radius * 0.85, palette.bruise);
      }

      if (freezeT > 0) {
        ctx.fillStyle = palette.paper;
        ctx.globalAlpha = 0.7;
        ctx.fillRect(0, 0, w, h);
        ctx.globalAlpha = 1;
      }
    },
    hud() {
      return hudText;
    },
  };
}