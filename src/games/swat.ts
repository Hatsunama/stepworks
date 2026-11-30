// Wall Attack
import type { Game, GameMeta } from "./types.ts";
import { palette, fillBg, disc, ring, clamp } from "../engine/draw.ts";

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
      let fastSwat = false;
      for (const b of frame.motion.blobs) {
        const pressed = frame.motion.pointers.some((p) => p.id === b.id && p.down);
        if (pressed && Math.hypot(b.vx, b.vy) > 700 && swatCd <= 0) {
          fastSwat = true;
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
        if (!killed && fastSwat) {
          for (const b of frame.motion.blobs) {
            if (Math.hypot(bug.x - b.x, bug.y - b.y) < 50) {
              score++;
              frame.audio.pop();
              hudText = `lives ${lives} · swats ${score}`;
              killed = true;
              break;
            }
          }
        }
        if (killed) continue;

        if (d < centerR) {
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
      fillBg(ctx, w, h, palette.soot);
      const cx = w * 0.5;
      const cy = h * 0.5;
      const centerR = Math.min(w, h) * 0.08;
      ring(ctx, cx, cy, centerR, palette.blood, 3);
      disc(ctx, cx, cy, centerR * 0.4, palette.bruise);

      for (const bug of bugs) {
        disc(ctx, bug.x, bug.y, 8, palette.slime);
        ctx.strokeStyle = palette.ink;
        ctx.lineWidth = 2;
        for (let leg = 0; leg < 4; leg++) {
          const ang = frame.time * 8 + leg;
          ctx.beginPath();
          ctx.moveTo(bug.x, bug.y);
          ctx.lineTo(bug.x + Math.cos(ang) * 10, bug.y + Math.sin(ang) * 10);
          ctx.stroke();
        }
      }

      if (failT > 0) {
        ctx.fillStyle = palette.paper;
        ctx.globalAlpha = 0.75;
        ctx.fillRect(0, 0, w, h);
        ctx.globalAlpha = 1;
        ctx.fillStyle = palette.blood;
        ctx.font = "20px sans-serif";
        ctx.fillText("failure", w * 0.4, h * 0.5);
      }
    },
    hud() {
      return hudText;
    },
  };
}