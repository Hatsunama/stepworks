import assert from "node:assert/strict";
import test from "node:test";
import { MotionField } from "../src/engine/motion.ts";
import { createSafeRings, createCrossedWire } from "../src/games/originalsB.ts";
import { createSprout } from "../src/games/particles.ts";
import type { Frame, Game } from "../src/games/types.ts";

function frame(): Frame {
  return { w: 840, h: 520, dt: 0.05, time: 0, motion: new MotionField(), audio: { pop() {} } as Frame["audio"] };
}

function commands(game: Game, current: Frame) {
  const output: { op: string; args: unknown[] }[] = [];
  let depth = 0;
  const ctx = new Proxy({ globalAlpha: 1 }, {
    get(target, key) {
      return Reflect.get(target, key) ?? ((...args: unknown[]) => {
        output.push({ op: String(key), args });
        if (key === "save") depth++;
        if (key === "restore") depth--;
        assert.ok(depth >= 0);
        if (String(key).includes("Gradient")) return { addColorStop() {} };
      });
    },
  }) as unknown as CanvasRenderingContext2D;
  game.draw(ctx, current);
  assert.equal(depth, 0);
  assert.equal(ctx.globalAlpha, 1);
  return output;
}

test("Safe Rings paints the spawn boundary and separately shades the chaser", (t) => {
  t.mock.method(Math, "random", () => 0);
  const current = frame();
  const game = createSafeRings();
  game.init(current.w, current.h);
  game.update(current);
  const drawing = commands(game, current);
  assert.ok(drawing.some(({ op, args }) => op === "arc" && args[0] === 40 && args[1] === 40 && args[2] === 22));
  assert.ok(drawing.some(({ op, args }) => op === "createRadialGradient" && args[3] === current.w / 2 && args[4] === current.h / 2));
  assert.equal(game.hud(), "combo 0 · score 0");
});

test("Crossed Wire draws the mirrored landing point and opens only the garden it waters", () => {
  const current = frame();
  const game = createCrossedWire();
  game.init(current.w, current.h);
  for (let i = 0; i < 40; i++) {
    current.motion.begin([{ id: 1, x: 672, y: 130, down: true }], []);
    current.motion.step(current.dt, current.w, current.h);
    current.time = current.motion.time;
    game.update(current);
  }
  const active = commands(game, current);
  current.motion.begin([], []);
  current.motion.step(current.dt, current.w, current.h);
  const released = commands(game, current);
  assert.ok(active.filter(({ op }) => op === "bezierCurveTo").length > released.filter(({ op }) => op === "bezierCurveTo").length);
  assert.equal(game.hud(), "open 1/6");
});

test("Sprout Rain draws botanical silhouettes without adding persistent plants", (t) => {
  t.mock.method(Math, "random", () => 0);
  const current = frame();
  const game = createSprout();
  game.init(current.w, current.h);
  current.motion.begin([{ id: 7, x: 280, y: 220, down: true }], []);
  current.motion.step(current.dt, current.w, current.h);
  game.update(current);
  const growing = commands(game, current);
  current.motion.begin([], []);
  for (let i = 0; i < 61; i++) {
    current.motion.step(current.dt, current.w, current.h);
    game.update(current);
  }
  const rested = commands(game, current);
  assert.ok(growing.filter(({ op }) => op === "quadraticCurveTo").length > rested.filter(({ op }) => op === "quadraticCurveTo").length);
  assert.equal(game.hud(), "sprouts 0");
});

