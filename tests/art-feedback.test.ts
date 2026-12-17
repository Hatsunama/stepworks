import test from "node:test";
import assert from "node:assert/strict";
import { createRevealArt } from "../src/art/revealIllustrations.ts";
import { MotionField } from "../src/engine/motion.ts";
import { createSwat } from "../src/games/swat.ts";
import type { Frame } from "../src/games/types.ts";

const noop = () => {};

function burstRecorder() {
  const bursts: { x: number; y: number; color: string }[] = [];
  const ctx = new Proxy({
    strokeStyle: "",
    arc(x: number, y: number, radius: number) {
      if (radius === 8 || radius === 11) center = { x, y };
    },
    beginPath() { center = undefined; },
    stroke() {
      if (center && (this.strokeStyle === "#fff2bc" || this.strokeStyle === "#ff9bae")) {
        bursts.push({ x: Number(center.x.toFixed(3)), y: center.y, color: this.strokeStyle });
      }
    },
    createLinearGradient: () => ({ addColorStop: noop }),
    createRadialGradient: () => ({ addColorStop: noop }),
  }, { get: (target, key) => Reflect.get(target, key) ?? noop });
  let center: { x: number; y: number } | undefined;
  return { ctx: ctx as unknown as CanvasRenderingContext2D, bursts };
}

function setUpSwat(t: Parameters<Parameters<typeof test>[1]>[0], order: readonly ("hit" | "loss")[]) {
  const frame: Frame = {
    w: 1000, h: 1000, time: 0, dt: 0.05, motion: new MotionField(),
    audio: new Proxy({}, { get: () => noop }) as Frame["audio"],
  };
  let pops = 0;
  frame.audio = { ...frame.audio, pop: () => { pops++; } };
  // The first two spawns move on updates 32 and 63. Tune their legal speeds
  // so one starts the decisive step just outside radius 80 and one just inside.
  const randomValues = order.flatMap((outcome, i) => {
    const priorSteps = i === 0 ? 154 : 123;
    const distance = outcome === "hit" ? 81 : 79;
    const speed = (500 - distance) / priorSteps / frame.dt;
    return [outcome === "hit" ? 0.3 : 0.9, 0.5, (speed - 40) / 30];
  });
  t.mock.method(Math, "random", () => randomValues.shift() ?? 0);
  const game = createSwat();
  game.init(frame.w, frame.h);

  function step() {
    frame.time += frame.dt;
    game.update(frame);
  }
  for (let i = 0; i < 185; i++) step();
  return { game, frame, step, pops: () => pops };
}

function expectedBurst(outcome: "hit" | "loss", i: number) {
  const distance = outcome === "hit" ? 81 : 79;
  const dx = distance - (500 - distance) / (i === 0 ? 154 : 123);
  return {
    x: Number((500 + (outcome === "hit" ? dx : -dx)).toFixed(3)),
    y: 500,
    color: outcome === "hit" ? "#fff2bc" : "#ff9bae",
  };
}

for (const order of [["hit", "loss"], ["loss", "hit"], ["hit"], ["loss"]] as const) {
  test(`Swat paints each removal at its own position for ${order.join(" then ")}`, (t) => {
    const { game, frame, step, pops } = setUpSwat(t, order);
    const hasHit = order.some((outcome) => outcome === "hit");
    const hasLoss = order.some((outcome) => outcome === "loss");
    const { ctx, bursts } = burstRecorder();
    assert.equal(game.hud(), "lives 5 · swats 0");
    game.draw(ctx, frame);
    assert.deepEqual(bursts, []);

    if (hasHit) frame.motion.blobs = [{ id: 1, x: 568, y: 500, vx: 0, vy: 0, radius: 1 }];
    step();
    assert.equal(game.hud(), `lives ${hasLoss ? 4 : 5} · swats ${hasHit ? 1 : 0}`);
    assert.equal(pops(), hasHit ? 1 : 0);
    game.draw(ctx, frame);
    assert.deepEqual(bursts, order.map(expectedBurst));

    const afterReset = burstRecorder();
    game.init(frame.w, frame.h);
    game.draw(afterReset.ctx, frame);
    assert.deepEqual(afterReset.bursts, []);
  });
}

test("Swat clears recorded removals when resized before the next draw", (t) => {
  const { game, frame, step } = setUpSwat(t, ["hit"]);
  frame.motion.blobs = [{ id: 1, x: 568, y: 500, vx: 0, vy: 0, radius: 1 }];
  step();
  assert.equal(game.hud(), "lives 5 · swats 1");
  game.resize(800, 1000);
  const { ctx, bursts } = burstRecorder();
  game.draw(ctx, frame);
  assert.equal(game.hud(), "lives 5 · swats 0");
  assert.deepEqual(bursts, []);
});

function colorAlpha(color: string | { alpha: number }) {
  if (typeof color !== "string") return color.alpha;
  if (color.startsWith("rgba(")) return Number(color.split(",").at(-1)?.slice(0, -1));
  return color.length === 9 && color.startsWith("#") ? Number.parseInt(color.slice(-2), 16) / 255 : 1;
}

// Track one sample at the radial gradient origin through the cached layers.
// Only rectangle fills contribute at this sample. The compositing model
// follows the 2D canvas source-over and destination-in alpha rules.
function sampledCanvas() {
  const canvas = { width: 0, height: 0, alpha: 0, getContext: () => ctx };
  const drawn: number[] = [];
  let state = { fillStyle: "#000" as string | { alpha: number }, globalCompositeOperation: "source-over" };
  const stack: (typeof state)[] = [];
  function composite(alpha: number) {
    if (state.globalCompositeOperation === "destination-in") canvas.alpha *= alpha;
    else canvas.alpha = alpha + canvas.alpha * (1 - alpha);
  }
  const methods = {
    save: () => { stack.push({ ...state }); },
    restore: () => { state = stack.pop() ?? state; },
    createLinearGradient: gradient,
    createRadialGradient: gradient,
    fillRect: (x: number, y: number, w: number, h: number) => {
      const sx = canvas.width * 0.5, sy = canvas.height * 0.46;
      if (x <= sx && sx < x + w && y <= sy && sy < y + h) composite(colorAlpha(state.fillStyle));
    },
    clearRect: () => { canvas.alpha = 0; },
    drawImage: (source: typeof canvas) => {
      drawn.push(source.alpha);
      composite(source.alpha);
    },
  };
  function gradient() {
    return {
      alpha: 0,
      addColorStop(offset: number, color: string) {
        if (offset === 0) this.alpha = colorAlpha(color);
      },
    };
  }
  const ctx = new Proxy(methods, {
    get: (target, key) => Reflect.get(state, key) ?? Reflect.get(target, key) ?? noop,
    set: (_target, key, value) => Reflect.set(state, key, value),
  }) as unknown as CanvasRenderingContext2D;
  return { canvas, ctx, drawn };
}

for (const [frost, opacity] of [[false, 0.94], [true, 0.92]] as const) {
  test(`${frost ? "Rime" : "Veil"}'s texture preserves full, partial and cleared mask coverage`, () => {
    const originalDocument = Object.getOwnPropertyDescriptor(globalThis, "document");
    Object.defineProperty(globalThis, "document", {
      configurable: true,
      value: { createElement: () => sampledCanvas().canvas },
    });
    try {
      const draw = createRevealArt(frost);
      const { ctx, drawn } = sampledCanvas();
      for (const mask of [1, 0.5, 0]) {
        draw(ctx, 320, 200, 1, 1, Float32Array.of(mask), 0);
        assert.ok(Math.abs((drawn.at(-1) ?? -1) - mask * opacity) < 1e-6,
          `mask ${mask} should composite at alpha ${mask * opacity}, got ${drawn.at(-1)}`);
      }
    } finally {
      if (originalDocument) Object.defineProperty(globalThis, "document", originalDocument);
      else Reflect.deleteProperty(globalThis, "document");
    }
  });
}
