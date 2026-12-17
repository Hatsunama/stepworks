// Wall Attack
import type { Game, GameMeta } from "./types.ts";
import { clamp } from "../engine/draw.ts";
import { createPicnicArt } from "../art/swatPicnic.ts";

interface Bug {
  x: number;
  y: number;
  edge: number;
  speed: number;
}

const meta: GameMeta = {
  id: "swat-choir",
  title: "Swat Choir",
  blurb: "Bugs march from the walls toward a vulnerable center.",
  howTo: "Overlap bugs or slash fast while down to swat; protect 5 lives.",
  surface: "wall",
  group: "mechanic",
  source: "Wall Attack",
};

export function createSwat(): Game {
  const art = createPicnicArt();
  let w = 0;
  let h = 0;
  let bugs: Bug[] = [];
  let lives = 5;
  let score = 0;
  let spawnAcc = 0;
  let spawnInterval = 1.6;
  let failT = 0;
  let swatCd = 0;
  let hudText = "lives 5 · swats 0";

  function layout(nw: number, nh: number): void {
    art.reset();
    w = nw;
    h = nh;
    bugs = [];
    lives = 5;
    score = 0;
    spawnAcc = 0;
    spawnInterval = 1.6;
    failT = 0;
    swatCd = 0;
    hudText = "lives 5 · swats 0";
  }

  function spawnBug(): void {
    const edge = Math.floor(Math.random() * 4);
  let x = 0;
  let y = 0;
    if (edge === 0) {
      x = Math.random() * w;
      y = 0;
    } else if (edge === 1) {
      x = w;
      y = Math.random() * h;
    } else if (edge === 2) {
      x = Math.random() * w;
      y = h;
    } else {
      x = 0;
      y = Math.random() * h;
    }
    bugs.push({ x, y, edge, speed: 40 + Math.random() * 30 });
  }

  return {
    meta,
    init: layout,
    resize(nw, nh) {
      if (nw === w && nh === h) return;
      layout(nw, nh);
    },
    update(frame) {
      const dt = Math.min(frame.dt, 0.05);
      if (failT > 0) {
        failT -= dt;
        if (failT <= 0) layout(w, h);
        return;
      }

      spawnAcc += dt;
      spawnInterval = clamp(spawnInterval - dt * 0.02, 0.45, 1.6);
      while (spawnAcc >= spawnInterval) {
        spawnAcc -= spawnInterval;
        spawnBug();
      }

      const cx = w * 0.5;
      const cy = h * 0.5;
      const centerR = Math.min(w, h) * 0.08;

      swatCd -= dt;
      const fastSwatIds = new Set<number>();
      for (const b of frame.motion.blobs) {
        const pressed = frame.motion.pointers.some((p) => p.id === b.id && p.down);
        if (pressed && Math.hypot(b.vx, b.vy) > 700 && swatCd <= 0) {
          fastSwatIds.add(b.id);
          swatCd = 0.25;
        }
      }

      const next: Bug[] = [];
      for (const bug of bugs) {
        const dx = cx - bug.x;
        const dy = cy - bug.y;
        const d = Math.hypot(dx, dy) || 1;
        bug.x += (dx / d) * bug.speed * dt;
        bug.y += (dy / d) * bug.speed * dt;

        let killed = false;
        for (const b of frame.motion.blobs) {
          if (Math.hypot(bug.x - b.x, bug.y - b.y) < b.radius + 10) {
            score++;
            frame.audio.pop();
            hudText = `lives ${lives} · swats ${score}`;
            killed = true;
            break;
          }
        }
        if (!killed && fastSwatIds.size > 0) {
          for (const b of frame.motion.blobs) {
            if (fastSwatIds.has(b.id) && Math.hypot(bug.x - b.x, bug.y - b.y) < 50) {
              score++;
              frame.audio.pop();
              hudText = `lives ${lives} · swats ${score}`;
              killed = true;
              break;
            }
          }
        }
        if (killed) {
          art.recordRemoval(bug, frame.time, "hit");
          continue;
        }

        if (d < centerR) {
          art.recordRemoval(bug, frame.time, "loss");
          lives--;
          hudText = `lives ${lives} · swats ${score}`;
          if (lives <= 0) {
            failT = 2.5;
            hudText = "failure — choir wins";
          }
          continue;
        }
        next.push(bug);
      }
      bugs = next;
    },
    draw(ctx, frame) {
      art.draw(ctx, w, h, bugs, lives, failT, frame.time);
    },
    hud() {
      return hudText;
    },
  };
}