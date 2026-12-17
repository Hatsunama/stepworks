import assert from "node:assert/strict";
import test from "node:test";
import { mulberry32, palette } from "../src/engine/draw.ts";
import { MotionField } from "../src/engine/motion.ts";
import type { MotionBlob } from "../src/engine/motion.ts";
import { createBaton, createFootLetters, createLateSelf, createPocketWells } from "../src/games/originalsB.ts";
import type { Frame, Game } from "../src/games/types.ts";

const w = 800;
const h = 500;
const dt = 0.05;

function blob(id: number, x: number, y: number, vx = 0, vy = 0, source: MotionBlob["source"] = "pointer"): MotionBlob {
  return { id, x, y, vx, vy, radius: 20, source };
}

function run(game: Game, interval = dt) {
  const motion = new MotionField();
  const frame = { w, h, dt: interval, time: 0, motion, audio: {} } as Frame;
  game.init(w, h);
  return {
    motion,
    frame,
    tick(blobs: MotionBlob[] = [], count = 1) {
      for (let i = 0; i < count; i++) {
        frame.time += interval;
        motion.blobs = blobs;
        motion.idleFor = blobs.some((b) => Math.hypot(b.vx, b.vy) > 40) ? 0 : motion.idleFor + interval;
        game.update(frame);
      }
    },
    draw() {
      const discs: { x: number; y: number; r: number; color: string }[] = [];
      const lines: { x: number; y: number }[] = [];
      let circle: { x: number; y: number; r: number } | undefined;
      let points: { x: number; y: number }[] = [];
      const ctx = {
        fillStyle: "",
        strokeStyle: "",
        lineWidth: 1,
        beginPath() { circle = undefined; points = []; },
        fillRect() {},
        strokeRect() {},
        fillText() {},
        save() {},
        restore() {},
        translate() {},
        rotate() {},
        scale() {},
        setLineDash() {},
        createLinearGradient() { return { addColorStop() {} }; },
        createRadialGradient() { return { addColorStop() {} }; },
        stroke() {
          if (this.strokeStyle === "#ffe2a6" && this.lineWidth === 4) lines.push(...points);
        },
        arc(x: number, y: number, r: number) { circle = { x, y, r }; },
        fill() { if (circle) discs.push({ ...circle, color: this.fillStyle }); },
        moveTo(x: number, y: number) { points.push({ x, y }); },
        lineTo(x: number, y: number) { points.push({ x, y }); },
        ellipse() {},
        bezierCurveTo() {},
        quadraticCurveTo() {},
      };
      game.draw(ctx as unknown as CanvasRenderingContext2D, frame);
      return { discs, lines };
    },
  };
}

test("Late Self bounces off either side above the goal and still scores through a goal", () => {
  for (const direction of [-1, 1]) {
    const game = createLateSelf();
    const sim = run(game);
    sim.motion.impulse = () => ({ x: 0, y: -1, power: 1 });
    sim.tick([], 10);
    sim.motion.impulse = () => ({ x: direction, y: 0, power: 1 });
    sim.tick([], 40);
    const ball = sim.draw().discs.find((d) => d.color === palette.copper)!;
    assert.ok(ball.x >= ball.r && ball.x <= w - ball.r, `ball escaped at x=${ball.x}`);
    assert.equal(game.hud(), "W 0 · E 0");
  }

  const game = createLateSelf();
  const sim = run(game);
  sim.motion.impulse = () => ({ x: 1, y: 0, power: 1 });
  for (let i = 0; i < 25 && game.hud() === "W 0 · E 0"; i++) sim.tick();
  assert.equal(game.hud(), "W 0 · E 1");
});

test("Late Self replays camera input two seconds later and reproduces absences", () => {
  const sim = run(createLateSelf());
  const camera = blob(10001, 70, 100, 0, 0, "camera");
  sim.tick([camera], 5);
  sim.tick([], 39);
  assert.equal(sim.draw().discs.find((d) => d.color === palette.pond)?.x, 70);
  sim.tick([], 5);
  assert.equal(sim.draw().discs.find((d) => d.color === palette.pond), undefined);
  sim.tick([blob(10001, 120, 100, 0, 0, "camera")], 5);
  sim.tick([], 39);
  assert.equal(sim.draw().discs.find((d) => d.color === palette.pond)?.x, 120);
});

test("Late Self preserves the primary input when a lower-ID participant joins", () => {
  const sim = run(createLateSelf());
  sim.tick([blob(7, 70, 100)], 3);
  sim.tick([blob(2, 150, 200), blob(7, 75, 100)], 10);
  sim.tick([], 36);
  assert.equal(sim.draw().discs.find((d) => d.color === palette.pond)?.x, 75);
  sim.tick([], 10);
  assert.equal(sim.draw().discs.find((d) => d.color === palette.pond), undefined);
});

test("Foot Letters reads only its primary's tied trail samples and pauses independently", () => {
  const game = createFootLetters();
  const sim = run(game);
  const primary = (x: number, y: number, vx = 120) => blob(7, x, y, vx);
  const secondary = blob(2, 600, 300, 120);
  for (let i = 0; i <= 24; i++) {
    const angle = (i / 24) * 2 * Math.PI;
    const x = 220 + 75 * Math.cos(angle);
    const y = 200 + 75 * Math.sin(angle);
    const t = sim.frame.time + dt;
    if (i > 0) sim.motion.trail.push({ t, id: 2, x: 600 + i * 5, y: 300 });
    sim.motion.trail.push({ t, id: 7, x, y });
    sim.tick(i > 0 ? [secondary, primary(x, y)] : [primary(x, y)]);
  }
  assert.equal(sim.draw().lines.length, 25);
  assert.ok(sim.draw().lines.every((p) => p.x < 300));
  sim.tick([secondary, primary(295, 200, 0)], 10);
  assert.equal(game.hud(), "O···");
  assert.deepEqual(sim.draw().lines, []);
});

test("Foot Letters ends a short stroke on release and can draw with another participant", () => {
  const sim = run(createFootLetters());
  function tickTrail(...blobs: MotionBlob[]) {
    sim.motion.trail.push(...blobs.map(({ id, x, y }) => ({ t: sim.frame.time + dt, id, x, y })));
    sim.tick(blobs);
  }
  tickTrail(blob(7, 100, 100, 120));
  tickTrail(blob(7, 110, 100, 120));
  assert.equal(sim.draw().lines.length, 2);
  sim.motion.releasedIds.add(7);
  tickTrail(blob(2, 500, 250, 120), blob(7, 110, 100));
  sim.motion.releasedIds.clear();
  tickTrail(blob(2, 510, 250, 120), blob(7, 110, 100));
  assert.deepEqual(sim.draw().lines, [{ x: 500, y: 250 }, { x: 510, y: 250 }]);
});

test("Baton can herd normal seeded flocks into the pen and hold them there for 1.5 seconds", () => {
  for (const seed of [0, 1, 17, 41]) {
    const originalRandom = Math.random;
    Math.random = mulberry32(seed);
    try {
      const game = createBaton();
      const sim = run(game);
      const inPen = () => sim.draw().discs.filter((a) => a.color === palette.copper
        && a.x > w * 0.82 && a.x < w * 0.94 && a.y > h * 0.35 && a.y < h * 0.65).length;
      assert.equal(sim.draw().discs.length, 36);
      assert.ok(inPen() < 30);
      sim.tick([], 80);
      assert.equal(game.hud(), "hold 0.0s / 1.5s");

      function winWithMovingLeader() {
        let held = 0;
        for (let i = 0; i < 220; i++) {
          const angle = (Math.max(0, i - 64) * dt * 5);
          const x = i < 64 ? 80 + (w * 0.88 + 12 - 80) * (i / 64) : w * 0.88 + 12 * Math.cos(angle);
          const y = h * 0.5 + 12 * Math.sin(angle);
          const vx = i < 64 ? (w * 0.88 + 12 - 80) / (64 * dt) : -60 * Math.sin(angle);
          const vy = i < 64 ? 0 : 60 * Math.cos(angle);
          sim.tick([blob(1, x, y, vx, vy)]);
          held = inPen() >= 30 ? held + dt : 0;
          if (game.hud() === "round won") break;
        }
        assert.ok(Math.abs(held - 1.5) < 1e-6, `seed ${seed}, winning hold was ${held}`);
        assert.equal(game.hud(), "round won");
      }

      winWithMovingLeader();
      sim.tick([], 12);
      for (let i = 0; i < 80; i++) {
        sim.tick();
        assert.equal(game.hud(), "hold 0.0s / 1.5s");
      }
      for (let i = 0; i < 100; i++) {
        const angle = i * dt * 5;
        sim.tick([blob(1, 80 + 12 * Math.cos(angle), h * 0.5 + 12 * Math.sin(angle),
          -60 * Math.sin(angle), 60 * Math.cos(angle))]);
      }
      assert.ok(inPen() < 30);
      winWithMovingLeader();
    } finally {
      Math.random = originalRandom;
    }
  }
});

test("Pocket Wells requires the same continuously present input to hold still", () => {
  const game = createPocketWells();
  const sim = run(game);
  const a = blob(1, 100, 100);
  const b = blob(2, 500, 250);
  sim.tick([a], 8);
  sim.tick([], 4);
  sim.tick([a], 8);
  assert.match(game.hud(), /wells 0$/);
  sim.tick([b], 8);
  assert.match(game.hud(), /wells 0$/);
  sim.tick([blob(2, 500, 250, 100)]);
  sim.tick([b], 8);
  assert.match(game.hud(), /wells 0$/);
  sim.tick([b], 5);
  assert.equal(sim.draw().discs.filter((d) => d.color === palette.pond).length, 1);
  assert.equal(sim.draw().discs.find((d) => d.color === palette.pond)?.x, 500);
});

test("Pocket Wells tracks simultaneous holds independently, caps wells and expires them", () => {
  const game = createPocketWells();
  const sim = run(game);
  const a = blob(1, 100, 100);
  const b = blob(2, 500, 250);
  sim.tick([a, b], 8);
  assert.match(game.hud(), /wells 0$/);
  sim.tick([a, b], 5);
  assert.match(game.hud(), /wells 2$/);
  sim.tick([a, b], 90);
  assert.match(game.hud(), /wells 4$/);
  sim.tick([], 161);
  assert.match(game.hud(), /wells 0$/);
  sim.tick([b], 13);
  assert.match(game.hud(), /wells 1$/);
});

test("Late Self's live kicks produce comparable motion over equal durations", () => {
  function kickedDistance(rate: number): number {
    const sim = run(createLateSelf(), 1 / rate);
    sim.motion.impulse = () => ({ x: 0.08, y: 0, power: 0.08 });
    sim.tick([], rate / 2);
    return sim.draw().discs.find((d) => d.color === palette.copper)!.x - w / 2;
  }
  const at30 = kickedDistance(30);
  const at60 = kickedDistance(60);
  const at120 = kickedDistance(120);
  assert.ok(at60 > 50);
  assert.ok(Math.max(at30, at60, at120) - Math.min(at30, at60, at120) < 6,
    `distance at 30, 60 and 120 Hz: ${at30}, ${at60}, ${at120}`);
});

test("Foot Letters advances through the complete OOZE word with camera strokes", () => {
  const game = createFootLetters();
  const sim = run(game);
  const circle = Array.from({ length: 25 }, (_, i) => {
    const angle = i * Math.PI / 12;
    return [200 + 65 * Math.cos(angle), 200 + 65 * Math.sin(angle)];
  });
  function line(vertices: number[][]): number[][] {
    return vertices.flatMap(([x, y], i) => {
      const next = vertices[i + 1];
      if (!next) return [[x, y]];
      return Array.from({ length: 8 }, (_, j) => [x + (next[0] - x) * j / 8, y + (next[1] - y) * j / 8]);
    });
  }
  function drawLetter(points: number[][]) {
    function step(x: number, y: number, vx: number) {
      sim.motion.begin([], [blob(10001, x, y, vx, 0, "camera")]);
      sim.motion.step(dt, w, h);
      sim.frame.time = sim.motion.time;
      game.update(sim.frame);
    }
    for (const [x, y] of points) step(x, y, 120);
    const [x, y] = points[points.length - 1];
    for (let i = 0; i < 10; i++) step(x, y, 0);
  }

  drawLetter(circle);
  assert.equal(game.hud(), "O···");
  drawLetter(circle);
  assert.equal(game.hud(), "OO··");
  drawLetter(line([[20, 20], [80, 20], [20, 80], [80, 80]]));
  assert.equal(game.hud(), "OOZ·");
  drawLetter(line([[80, 20], [20, 20], [20, 80], [80, 80], [20, 80], [20, 50], [65, 50]]));
  assert.equal(game.hud(), "····");
});

