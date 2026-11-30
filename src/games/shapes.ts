// Falling Shapes / Shape Shuffle / Fish Pond / Scatter / Tile Flip
import type { Frame, Game, GameMeta } from "./types.ts";
import { palette, fillBg, disc, poly, paintRoom, mulberry32 } from "../engine/draw.ts";

interface FallShape {
  x: number;
  y: number;
  vx: number;
  vy: number;
  r: number;
  sides: number;
  rot: number;
  vrot: number;
  color: string;
}

interface HomeShape {
  x: number;
  y: number;
  homeX: number;
  homeY: number;
  vx: number;
  vy: number;
  r: number;
  sides: number;
  rot: number;
  color: string;
}

interface Tadpole {
  x: number;
  y: number;
  vx: number;
  vy: number;
  tail: number;
}

interface QuiltTile {
  x: number;
  y: number;
  homeX: number;
  homeY: number;
  vx: number;
  vy: number;
  size: number;
}

interface FlipCell {
  face: number;
  flipT: number;
  prevFace: number;
  inside: Set<number>;
}

function fleeImpulse(
  x: number,
  y: number,
  frame: Frame,
  vx: number,
  vy: number,
): { vx: number; vy: number } {
  let nx = vx;
  let ny = vy;
  const imp = frame.motion.impulse(x, y);
  if (imp.power > 0.02) {
    nx += imp.x * 180 * imp.power;
    ny += imp.y * 180 * imp.power;
  }
  for (const b of frame.motion.blobs) {
    const dx = x - b.x;
    const dy = y - b.y;
    const d = Math.hypot(dx, dy);
    if (d < b.radius + 20 && d > 1e-3) {
      const f = (1 - d / (b.radius + 20)) * 400;
      nx += (dx / d) * f * frame.dt;
      ny += (dy / d) * f * frame.dt;
    }
  }
  return { vx: nx, vy: ny };
}

const skyMeta: GameMeta = {
  id: "sky-junk",
  title: "Sky Junk",
  blurb: "Polygons rain down, bounce, and flee your kicks.",
  howTo: "Shapes fall from above; impulse scatters them on the floor.",
  surface: "floor",
  group: "mechanic",
  source: "Falling Shapes",
};

export function createSky(): Game {
  let w = 0;
  let h = 0;
  let shapes: FallShape[] = [];
  const colors = [palette.copper, palette.bile, palette.bruise, palette.slime, palette.pond];

  function spawn(): void {
    const rand = mulberry32(shapes.length + 3);
    shapes.push({
      x: rand() * w,
      y: -20,
      vx: (rand() - 0.5) * 80,
      vy: 40 + rand() * 60,
      r: 12 + rand() * 22,
      sides: 3 + Math.floor(rand() * 4),
      rot: rand() * Math.PI,
      vrot: (rand() - 0.5) * 4,
      color: colors[Math.floor(rand() * colors.length)],
    });
  }

  function layout(nw: number, nh: number): void {
    w = nw;
    h = nh;
    shapes = [];
    for (let i = 0; i < 14; i++) spawn();
  }

  return {
    meta: skyMeta,
    init: layout,
    resize(nw, nh) {
      if (nw === w && nh === h) return;
      layout(nw, nh);
    },
    update(frame) {
      const dt = Math.min(frame.dt, 0.05);
      if (shapes.length < 24 && Math.random() < dt * 0.5) spawn();
      const floor = h - 8;
      for (const s of shapes) {
        const f = fleeImpulse(s.x, s.y, frame, s.vx, s.vy);
        s.vx = f.vx;
        s.vy = f.vy;
        s.vy += 220 * dt;
        s.vx *= Math.pow(0.995, dt * 60);
        s.x += s.vx * dt;
        s.y += s.vy * dt;
        s.rot += s.vrot * dt;
        if (s.y + s.r > floor) {
          s.y = floor - s.r;
          s.vy *= -0.55;
          s.vx *= 0.92;
        }
        if (s.x < s.r) {
          s.x = s.r;
          s.vx *= -0.6;
        }
        if (s.x > w - s.r) {
          s.x = w - s.r;
          s.vx *= -0.6;
        }
      }
    },
    draw(ctx) {
      fillBg(ctx, w, h, palette.ink);
      ctx.fillStyle = palette.moss;
      ctx.fillRect(0, h - 10, w, 10);
      for (const s of shapes) {
        poly(ctx, s.x, s.y, s.r, s.sides, s.rot, s.color);
      }
    },
    hud() {
      return `junk ${shapes.length}`;
    },
  };
}

const diceMeta: GameMeta = {
  id: "dice-riot",
  title: "Dice Riot",
  blurb: "Table shapes rest, flee kicks, and spring to their marks.",
  howTo: "Scatter pieces on the tabletop; they settle back home.",
  surface: "table",
  group: "mechanic",
  source: "Shape Shuffle",
};

export function createDice(): Game {
  let w = 0;
  let h = 0;
  let pieces: HomeShape[] = [];

  function layout(nw: number, nh: number): void {
    w = nw;
    h = nh;
    pieces = [];
    const rand = mulberry32(99);
    for (let i = 0; i < 9; i++) {
      const hx = w * (0.2 + (i % 3) * 0.28);
      const hy = h * (0.25 + Math.floor(i / 3) * 0.22);
      pieces.push({
        x: hx + (rand() - 0.5) * 30,
        y: hy + (rand() - 0.5) * 20,
        homeX: hx,
        homeY: hy,
        vx: 0,
        vy: 0,
        r: 16 + rand() * 10,
        sides: 4 + (i % 3),
        rot: rand() * Math.PI,
        color: [palette.copper, palette.pond, palette.bile][i % 3],
      });
    }
  }

  return {
    meta: diceMeta,
    init: layout,
    resize(nw, nh) {
      if (nw === w && nh === h) return;
      layout(nw, nh);
    },
    update(frame) {
      const dt = Math.min(frame.dt, 0.05);
      const k = 14;
      for (const p of pieces) {
        const f = fleeImpulse(p.x, p.y, frame, p.vx, p.vy);
        p.vx = f.vx;
        p.vy = f.vy;
        p.vx += (p.homeX - p.x) * k * dt;
        p.vy += (p.homeY - p.y) * k * dt;
        p.vx *= Math.pow(0.88, dt * 60);
        p.vy *= Math.pow(0.88, dt * 60);
        p.x += p.vx * dt;
        p.y += p.vy * dt;
      }
    },
    draw(ctx) {
      fillBg(ctx, w, h, palette.soot);
      ctx.fillStyle = palette.copper;
      ctx.fillRect(0, h * 0.72, w, h * 0.28);
      for (const p of pieces) {
        ring(ctx, p.homeX, p.homeY, p.r * 0.6, palette.bile, 1);
        poly(ctx, p.x, p.y, p.r, p.sides, p.rot, p.color);
      }
    },
    hud() {
      let away = 0;
      for (const p of pieces) {
        if (Math.hypot(p.x - p.homeX, p.y - p.homeY) > 12) away++;
      }
      return `restless ${away}`;
    },
  };
}

function ring(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  r: number,
  stroke: string,
  width: number,
): void {
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.strokeStyle = stroke;
  ctx.lineWidth = width;
  ctx.stroke();
}

const tadpoleMeta: GameMeta = {
  id: "tadpole-dish",
  title: "Tadpole Dish",
  blurb: "Tadpoles flee blobs and ripples in a shallow dish.",
  howTo: "Chase them; they wrap around the oval pond edge.",
  surface: "table",
  group: "mechanic",
  source: "Fish Pond",
};

export function createTadpoles(): Game {
  let w = 0;
  let h = 0;
  let tadpoles: Tadpole[] = [];

  function layout(nw: number, nh: number): void {
    w = nw;
    h = nh;
    tadpoles = [];
    for (let i = 0; i < 22; i++) {
      tadpoles.push({
        x: w * (0.3 + Math.random() * 0.4),
        y: h * (0.3 + Math.random() * 0.4),
        vx: (Math.random() - 0.5) * 40,
        vy: (Math.random() - 0.5) * 40,
        tail: Math.random() * Math.PI * 2,
      });
    }
  }

  function wrapDish(t: Tadpole): void {
    const cx = w * 0.5;
    const cy = h * 0.5;
    const rx = w * 0.42;
    const ry = h * 0.38;
    const dx = (t.x - cx) / rx;
    const dy = (t.y - cy) / ry;
    const d = dx * dx + dy * dy;
    if (d > 1) {
      const ang = Math.atan2(dy, dx);
      t.x = cx + Math.cos(ang) * rx * 0.98;
      t.y = cy + Math.sin(ang) * ry * 0.98;
      const nx = Math.cos(ang);
      const ny = Math.sin(ang);
      const dot = t.vx * nx + t.vy * ny;
      t.vx -= dot * nx * 1.6;
      t.vy -= dot * ny * 1.6;
    }
  }

  return {
    meta: tadpoleMeta,
    init: layout,
    resize(nw, nh) {
      if (nw === w && nh === h) return;
      layout(nw, nh);
    },
    update(frame) {
      const dt = Math.min(frame.dt, 0.05);
      for (const t of tadpoles) {
        for (const b of frame.motion.blobs) {
          const dx = t.x - b.x;
          const dy = t.y - b.y;
          const d = Math.hypot(dx, dy);
          if (d < b.radius + 40 && d > 1) {
            t.vx += (dx / d) * 300 * dt;
            t.vy += (dy / d) * 300 * dt;
          }
        }
        const imp = frame.motion.impulse(t.x, t.y);
        if (imp.power > 0.03) {
          t.vx += imp.x * 80 * imp.power;
          t.vy += imp.y * 80 * imp.power;
        }
        t.vx *= Math.pow(0.94, dt * 60);
        t.vy *= Math.pow(0.94, dt * 60);
        t.x += t.vx * dt;
        t.y += t.vy * dt;
        t.tail += dt * 8;
        wrapDish(t);
      }
    },
    draw(ctx) {
      fillBg(ctx, w, h, palette.ink);
      ctx.fillStyle = palette.pond;
      ctx.beginPath();
      ctx.ellipse(w * 0.5, h * 0.5, w * 0.43, h * 0.39, 0, 0, Math.PI * 2);
      ctx.fill();
      for (const t of tadpoles) {
        const ang = Math.atan2(t.vy, t.vx);
        disc(ctx, t.x, t.y, 5, palette.slime);
        ctx.strokeStyle = palette.bile;
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(t.x, t.y);
        ctx.lineTo(
          t.x - Math.cos(ang) * 14 + Math.sin(t.tail) * 4,
          t.y - Math.sin(ang) * 14 + Math.cos(t.tail) * 4,
        );
        ctx.stroke();
      }
    },
    hud() {
      return `school ${tadpoles.length}`;
    },
  };
}

const fleaMeta: GameMeta = {
  id: "flea-quilt",
  title: "Flea Quilt",
  blurb: "Tiles cover a hidden picture; flee and spring back to reveal.",
  howTo: "Kick tiles aside to uncover the room underneath.",
  surface: "floor",
  group: "mechanic",
  source: "Scatter",
};

export function createFlea(): Game {
  let w = 0;
  let h = 0;
  let tiles: QuiltTile[] = [];
  let room: HTMLCanvasElement | null = null;

  function layout(nw: number, nh: number): void {
    w = nw;
    h = nh;
    room = document.createElement("canvas");
    room.width = w;
    room.height = h;
    const rc = room.getContext("2d");
    if (rc) paintRoom(rc, w, h, 55);
    tiles = [];
    const cols = 8;
    const rows = 6;
    const tw = w / cols;
    const th = h / rows;
    for (let y = 0; y < rows; y++) {
      for (let x = 0; x < cols; x++) {
        tiles.push({
          x: (x + 0.5) * tw,
          y: (y + 0.5) * th,
          homeX: (x + 0.5) * tw,
          homeY: (y + 0.5) * th,
          vx: 0,
          vy: 0,
          size: Math.min(tw, th) * 0.45,
        });
      }
    }
  }

  return {
    meta: fleaMeta,
    init: layout,
    resize(nw, nh) {
      if (nw === w && nh === h) return;
      layout(nw, nh);
    },
    update(frame) {
      const dt = Math.min(frame.dt, 0.05);
      const k = 10;
      for (const t of tiles) {
        const f = fleeImpulse(t.x, t.y, frame, t.vx, t.vy);
        t.vx = f.vx;
        t.vy = f.vy;
        t.vx += (t.homeX - t.x) * k * dt;
        t.vy += (t.homeY - t.y) * k * dt;
        t.vx *= Math.pow(0.85, dt * 60);
        t.vy *= Math.pow(0.85, dt * 60);
        t.x += t.vx * dt;
        t.y += t.vy * dt;
      }
    },
    draw(ctx) {
      if (room) ctx.drawImage(room, 0, 0);
      else fillBg(ctx, w, h, palette.soot);
      for (const t of tiles) {
        const dist = Math.hypot(t.x - t.homeX, t.y - t.homeY);
        const col = dist > 8 ? palette.bruise : palette.copper;
        ctx.fillStyle = col;
        ctx.fillRect(t.x - t.size, t.y - t.size, t.size * 2, t.size * 2);
        ctx.strokeStyle = palette.tooth;
        ctx.strokeRect(t.x - t.size, t.y - t.size, t.size * 2, t.size * 2);
      }
    },
    hud() {
      let off = 0;
      for (const t of tiles) {
        if (Math.hypot(t.x - t.homeX, t.y - t.homeY) > 15) off++;
      }
      return `tiles off ${off}`;
    },
  };
}

const tilesMeta: GameMeta = {
  id: "turncoat-tiles",
  title: "Turncoat Tiles",
  blurb: "Wall tiles flip to new faces when a blob newly enters.",
  howTo: "Step into cells to flip through four procedural patterns.",
  surface: "wall",
  group: "mechanic",
  source: "Tile Flip",
};

const faceColors = [palette.copper, palette.pond, palette.bruise, palette.bile];

export function createTiles(): Game {
  let w = 0;
  let h = 0;
  let cols = 0;
  let rows = 0;
  let cells: FlipCell[] = [];

  function layout(nw: number, nh: number): void {
    w = nw;
    h = nh;
    cols = Math.max(6, Math.floor(w / 40));
    rows = Math.max(5, Math.floor(h / 40));
    cells = [];
    const rand = mulberry32(12);
    for (let i = 0; i < cols * rows; i++) {
      cells.push({
        face: Math.floor(rand() * 4),
        flipT: 0,
        prevFace: 0,
        inside: new Set(),
      });
    }
  }

  return {
    meta: tilesMeta,
    init: layout,
    resize(nw, nh) {
      if (nw === w && nh === h) return;
      layout(nw, nh);
    },
    update(frame) {
      const dt = Math.min(frame.dt, 0.05);
      const cw = w / cols;
      const ch = h / rows;
      const nowInside: Set<number>[] = [];
      for (let i = 0; i < cells.length; i++) nowInside.push(new Set());
      for (const b of frame.motion.blobs) {
        const gx = Math.floor(b.x / cw);
        const gy = Math.floor(b.y / ch);
        if (gx < 0 || gx >= cols || gy < 0 || gy >= rows) continue;
        const i = gy * cols + gx;
        nowInside[i].add(b.id);
      }
      for (let i = 0; i < cells.length; i++) {
        const cell = cells[i];
        for (const id of nowInside[i]) {
          if (!cell.inside.has(id)) {
            cell.prevFace = cell.face;
            cell.face = (cell.face + 1) % 4;
            cell.flipT = 0.35;
          }
        }
        cell.inside = nowInside[i];
        if (cell.flipT > 0) cell.flipT -= dt;
      }
    },
    draw(ctx) {
      fillBg(ctx, w, h, palette.soot);
      const cw = w / cols;
      const ch = h / rows;
      for (let y = 0; y < rows; y++) {
        for (let x = 0; x < cols; x++) {
          const c = cells[y * cols + x];
          const t = c.flipT > 0 ? 1 - c.flipT / 0.35 : 1;
          const col = faceColors[c.face];
          const px = x * cw;
          const py = y * ch;
          ctx.save();
          ctx.translate(px + cw / 2, py + ch / 2);
          const scaleY = t < 0.5 ? t * 2 : 1;
          ctx.scale(1, Math.max(0.05, scaleY));
          ctx.fillStyle = col;
          ctx.fillRect(-cw / 2 + 2, -ch / 2 + 2, cw - 4, ch - 4);
          if (c.face % 2 === 0) {
            disc(ctx, 0, 0, Math.min(cw, ch) * 0.2, palette.ink);
          } else {
            poly(ctx, 0, 0, Math.min(cw, ch) * 0.22, 3, 0, palette.tooth);
          }
          ctx.restore();
        }
      }
    },
    hud() {
      return "flip on enter";
    },
  };
}