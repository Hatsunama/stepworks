import assert from "node:assert/strict";
import test, { type TestContext } from "node:test";
import { palette } from "../src/engine/draw.ts";
import { MotionField } from "../src/engine/motion.ts";
import { createSigil } from "../src/games/particles.ts";
import type { Frame, Game } from "../src/games/types.ts";

function useCanvas(t: TestContext, createElement: () => unknown) {
  const previous = Object.getOwnPropertyDescriptor(globalThis, "document");
  Object.defineProperty(globalThis, "document", {
    configurable: true,
    value: { createElement },
  });
  t.after(() => {
    if (previous) Object.defineProperty(globalThis, "document", previous);
    else Reflect.deleteProperty(globalThis, "document");
  });
}

function frame(w = 1280, h = 720): Frame {
  return { w, h, dt: 1 / 60, time: 0, motion: new MotionField(), audio: {} as Frame["audio"] };
}

function drawDots(game: Game, current: Frame) {
  const dots: { x: number; y: number; color: string }[] = [];
  let dot: { x: number; y: number } | undefined;
  const ctx = new Proxy({
    fillStyle: "",
    beginPath() { dot = undefined; },
    arc(x: number, y: number, radius: number) {
      if (radius === 2.5) dot = { x, y };
    },
    fill() {
      if (dot) dots.push({ ...dot, color: this.fillStyle });
    },
    createRadialGradient: () => ({ addColorStop() {} }),
  }, {
    get: (target, key) => Reflect.get(target, key) ?? (() => {}),
  });
  game.draw(ctx as unknown as CanvasRenderingContext2D, current);
  return dots;
}

function sampleContext(getImageData?: unknown) {
  return { clearRect() {}, beginPath() {}, arc() {}, fill() {}, getImageData };
}

test("Sigil keeps a playable eye when 2D canvas is unavailable", (t) => {
  let attempts = 0;
  useCanvas(t, () => {
    attempts++;
    return { getContext: () => null };
  });
  const current = frame();
  const game = createSigil();
  game.init(current.w, current.h);
  assert.equal(attempts, 1);
  for (let i = 0; i < 120; i++) game.update(current);
  assert.equal(attempts, 1, "updates should reuse the analytic sample");

  const resting = drawDots(game, current);
  assert.ok(resting.length > 0 && resting.length <= 6000);
  assert.equal(game.hud(), "sigil " + resting.length);
  assert.ok(resting.some(({ color }) => color === palette.tooth));
  assert.ok(resting.some(({ color }) => color === palette.pond));
  assert.ok(resting.some(({ color }) => color === palette.blood));
  assert.ok(resting.every(({ x, y }) => x % 6 === 0 && y % 6 === 0));
  const attemptsAfterDraw = attempts;

  current.motion.begin([{ id: 1, x: current.w / 2, y: current.h * 0.45, down: true }], []);
  current.motion.step(current.dt, current.w, current.h);
  for (let i = 0; i < 30; i++) game.update(current);
  const active = drawDots(game, current);
  assert.equal(active.length, resting.length);
  const displaced = active.findIndex((dot, i) => Math.hypot(dot.x - resting[i].x, dot.y - resting[i].y) > 5);
  assert.ok(displaced >= 0, "contact should push particles visibly away from home");

  game.resize(current.w, current.h);
  assert.deepEqual(drawDots(game, current), active, "same-size resize should preserve particle state");
  current.motion.begin([], []);
  current.motion.step(current.dt, current.w, current.h);
  for (let i = 0; i < 480; i++) game.update(current);
  const recovered = drawDots(game, current)[displaced];
  const home = resting[displaced];
  assert.ok(Math.hypot(recovered.x - home.x, recovered.y - home.y) < 0.01);
  assert.equal(recovered.color, home.color);
  assert.equal(attempts, attemptsAfterDraw);
});

test("Sigil falls back after canvas acquisition or readback fails", async (t) => {
  const denied = () => { throw new DOMException("Readback denied", "SecurityError"); };
  const allocationFailed = () => { throw new Error("Allocation failed"); };
  const cases = {
    "canvas creation throws": allocationFailed,
    "setting canvas dimensions throws": () => ({ set width(_width: number) { allocationFailed(); } }),
    "context request throws": () => ({ getContext: allocationFailed }),
    "pixel reader is unavailable": () => ({ getContext: () => sampleContext() }),
    "pixel reader returns no image": () => ({ getContext: () => sampleContext(() => null) }),
    "pixel reader throws SecurityError": () => ({ getContext: () => sampleContext(denied) }),
  };

  for (const [name, createCanvas] of Object.entries(cases)) {
    await t.test(name, (subtest) => {
      let attempts = 0;
      useCanvas(subtest, () => {
        attempts++;
        return createCanvas();
      });
      const current = frame(600, 400);
      const game = createSigil();
      game.init(current.w, current.h);
      for (let i = 0; i < 10; i++) game.update(current);
      assert.ok(Number(game.hud().split(" ")[1]) > 0);
      assert.equal(attempts, 1);
    });
  }
});

test("Sigil tries canvas again on init and changed dimensions", (t) => {
  let available = false;
  let attempts = 0;
  const readbacks: number[][] = [];
  useCanvas(t, () => {
    attempts++;
    return {
      getContext: () => available ? sampleContext((...bounds: number[]) => {
        readbacks.push(bounds);
        const data = new Uint8ClampedArray(bounds[2] * bounds[3] * 4);
        data.set([22, 54, 70, 255]);
        return { data };
      }) : null,
    };
  });

  const game = createSigil();
  game.init(120, 120);
  available = true;
  game.resize(120, 120);
  assert.equal(attempts, 1);
  game.init(120, 120);
  assert.equal(attempts, 2);
  assert.equal(game.hud(), "sigil 1");
  game.resize(126, 120);
  assert.equal(attempts, 3);
  assert.equal(game.hud(), "sigil 1");
  assert.deepEqual(readbacks, [[0, 0, 120, 120], [0, 0, 126, 120]]);
});


test("Sigil keeps the analytic sample bounded as dimensions grow", (t) => {
  useCanvas(t, () => ({ getContext: () => null }));
  const game = createSigil();
  const current = frame(24000, 18000);
  game.init(current.w, current.h);
  const resting = drawDots(game, current);
  assert.ok(resting.length > 0 && resting.length <= 6000);
  assert.ok(resting.every(({ x, y }) => x % 100 === 0 && y % 100 === 0));
  game.init(1, 1);
  assert.equal(game.hud(), "sigil 1");
});
test("Sigil retains the successful raster sample order, threshold and colors", (t) => {
  const w = 48;
  const h = 24;
  const data = new Uint8ClampedArray(w * h * 4);
  for (let i = 0; i < 7; i++) data.set([i + 1, 34, 51, i === 2 ? 80 : 81], i * 6 * 4);
  data.set([222, 222, 222, 255], 4);
  data.set([10, 20, 30, 255], (w * 6 + 12) * 4);
  let canvasCalls = 0;
  useCanvas(t, () => {
    canvasCalls++;
    return { getContext: () => canvasCalls === 1 ? sampleContext(() => ({ data })) : null };
  });

  const current = frame(w, h);
  const game = createSigil();
  game.init(w, h);
  assert.deepEqual(drawDots(game, current), [
    { x: 0, y: 0, color: "#012233" },
    { x: 6, y: 0, color: "#022233" },
    { x: 18, y: 0, color: "#042233" },
    { x: 30, y: 0, color: "#062233" },
    { x: 36, y: 0, color: "#072233" },
  ]);
});
