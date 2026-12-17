import test from "node:test";
import assert from "node:assert/strict";
import { MotionField } from "../src/engine/motion.ts";
import { createStepSoup, createLung, createTotem, createFever } from "../src/games/floorfx.ts";
import { createSky, createDice, createFlea, createTiles } from "../src/games/shapes.ts";
import { createSwat } from "../src/games/swat.ts";
import type { Frame } from "../src/games/types.ts";

const noop = () => {};
function recorder() {
  const commands: { name: string; args: unknown[] }[] = [];
  const state = new Map<PropertyKey, unknown>();
  const ctx = new Proxy({}, {
    get(_target, key) {
      return state.get(key) ?? ((...args: unknown[]) => {
        commands.push({ name: String(key), args });
        if (String(key).startsWith("create") && String(key).endsWith("Gradient")) {
          return { addColorStop: noop };
        }
      });
    },
    set(_target, key, value) {
      state.set(key, value);
      return true;
    },
  }) as CanvasRenderingContext2D;
  return { ctx, commands };
}

function scene(): Frame {
  return {
    w: 960, h: 540, dt: 1 / 60, time: 0, motion: new MotionField(),
    audio: new Proxy({}, { get: () => noop }) as Frame["audio"],
  };
}

test("a broth print follows the measured travel position and heading", () => {
  const game = createStepSoup();
  const frame = scene();
  game.init(frame.w, frame.h);
  frame.motion.blobs = [{ id: 1, x: 380, y: 210, vx: 60, vy: 80, radius: 20 }];
  game.update(frame);
  assert.equal(game.hud(), "prints 1");
  const { ctx, commands } = recorder();
  game.draw(ctx, frame);
  const translation = commands.findIndex(({ name, args }) => name === "translate" && args[0] === 380 && args[1] === 210);
  assert.ok(translation >= 0);
  assert.deepEqual(commands[translation + 1], { name: "rotate", args: [Math.atan2(80, 60)] });
  assert.ok(commands.slice(translation + 2).some(({ name }) => name === "bezierCurveTo"), "print should have a shaped sole");
});

test("all nine playfields paint gradients and restore the canvas stack without an offscreen context", () => {
  const originalDocument = globalThis.document;
  Object.defineProperty(globalThis, "document", { configurable: true, value: { createElement: () => ({ getContext: () => null }) } });
  try {
    for (const make of [createStepSoup, createLung, createTotem, createFever, createSky, createDice, createFlea, createTiles, createSwat]) {
      const game = make();
      const frame = scene();
      game.init(frame.w, frame.h);
      const { ctx, commands } = recorder();
      game.draw(ctx, frame);
      assert.ok(commands.some(({ name }) => name === "createLinearGradient" || name === "createRadialGradient"), game.meta.title);
      assert.equal(commands.filter(({ name }) => name === "save").length, commands.filter(({ name }) => name === "restore").length, game.meta.title);
    }
  } finally {
    if (originalDocument === undefined) Reflect.deleteProperty(globalThis, "document");
    else Object.defineProperty(globalThis, "document", { configurable: true, value: originalDocument });
  }
});
