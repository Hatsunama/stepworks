// Fog Reveal
import type { Frame, Game, GameMeta } from "./types.ts";
import { paintRoom, clamp } from "../engine/draw.ts";

function makeReveal(
  m: GameMeta,
  healRate: number,
  frost: boolean,
): Game {
  let w = 0;
  let h = 0;
  let cols = 0;
  let rows = 0;
  let mask: Float32Array | null = null;
  let room: HTMLCanvasElement | null = null;

  function layout(nw: number, nh: number): void {
    w = nw;
    h = nh;
    cols = Math.max(8, Math.floor(w / 28));
    rows = Math.max(6, Math.floor(h / 28));
    mask = new Float32Array(cols * rows);
    mask.fill(1);
    room = document.createElement("canvas");
    room.width = w;
    room.height = h;
    const rc = room.getContext("2d");
    if (rc) paintRoom(rc, w, h, frost ? 88 : 42);
  }

  function blobErase(frame: Frame): void {
    if (!mask) return;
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
          const dist = Math.hypot(dx, dy);
          if (dist > rad) continue;
          const i = gy * cols + gx;
          const cut = 1 - dist / (rad + 0.5);
          mask[i] = clamp(mask[i] - cut * 0.35, 0, 1);
        }
      }
    }
  }

  const game: Game = {
    meta: m,
    init(nw, nh) {
      layout(nw, nh);
    },
    resize(nw, nh) {
      if (nw === w && nh === h) return;
      layout(nw, nh);
    },
    update(frame) {
      const dt = Math.min(frame.dt, 0.05);
      if (!mask) return;
      blobErase(frame);
      for (let i = 0; i < mask.length; i++) {
        mask[i] = clamp(mask[i] + healRate * dt, 0, 1);
      }
    },
    draw(ctx) {
      if (!room || !mask) return;
      ctx.drawImage(room, 0, 0);
      const cellW = w / cols;
      const cellH = h / rows;
      for (let y = 0; y < rows; y++) {
        for (let x = 0; x < cols; x++) {
          const a = mask[y * cols + x];
          if (a < 0.02) continue;
          ctx.fillStyle = frost
            ? `rgba(232,248,255,${a * 0.92})`
            : `rgba(18,12,8,${a * 0.94})`;
          ctx.fillRect(x * cellW, y * cellH, cellW + 1, cellH + 1);
        }
      }
    },
    hud() {
      if (!mask) return "";
      let hidden = 0;
      for (let i = 0; i < mask.length; i++) if (mask[i] > 0.08) hidden++;
      const pct = Math.round((1 - hidden / mask.length) * 100);
      return `revealed ${pct}%`;
    },
  };
  return game;
}

const veilMeta: GameMeta = {
  id: "veil",
  title: "Veil",
  blurb: "Fog hides a painted room until your steps peel it away.",
  howTo: "Walk the wall to clear mist; it slowly returns.",
  surface: "wall",
  group: "mechanic",
  source: "Fog Reveal",
};

const rimeMeta: GameMeta = {
  id: "rime",
  title: "Rime",
  blurb: "Frost whitens the scene; hurry before it refreezes.",
  howTo: "Brush frost aside; rime heals faster than fog.",
  surface: "wall",
  group: "mechanic",
  source: "Frost Reveal",
};

export function createVeil(): Game {
  return makeReveal(veilMeta, 0.15, false);
}

export function createRime(): Game {
  return makeReveal(rimeMeta, 0.35, true);
}