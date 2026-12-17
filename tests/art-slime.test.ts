import assert from "node:assert/strict";
import { test, type TestContext } from "node:test";
import { Fluid } from "../src/engine/fluid.ts";
import { MotionField } from "../src/engine/motion.ts";
import { createSlimeRiver } from "../src/games/slime.ts";
import type { Frame } from "../src/games/types.ts";

function setup(t: TestContext, { reduced = false, missingSurface = false } = {}) {
  const texture: { width: number; height: number; data: Uint8ClampedArray }[] = [];
  const gradient = { addColorStop() {} };
  const drawImage = t.mock.fn();
  const draw = new Proxy({
    drawImage,
    globalAlpha: 1,
    fillRect: t.mock.fn(),
    createImageData: (width: number, height: number) => (
      { width, height, data: new Uint8ClampedArray(width * height * 4) }
    ),
    putImageData: (image: ImageData) => {
      texture.push({ width: image.width, height: image.height, data: image.data.slice() });
    },
    createLinearGradient: () => gradient,
    createRadialGradient: () => gradient,
  }, {
    get(target, key) {
      return Reflect.get(target, key) ?? (() => {});
    },
  });
  let canvasCount = 0;
  const createElement = t.mock.fn(() => {
    const context = canvasCount++ === 0 && missingSurface ? null : draw;
    return { width: 0, height: 0, getContext: () => context };
  });
  Object.defineProperty(globalThis, "document", { configurable: true, value: { createElement } });
  Object.defineProperty(globalThis, "matchMedia", { configurable: true, value: () => ({ matches: reduced }) });
  t.after(() => {
    Reflect.deleteProperty(globalThis, "document");
    Reflect.deleteProperty(globalThis, "matchMedia");
  });
  const frame: Frame = {
    w: 480,
    h: 320,
    time: 0,
    dt: 1 / 60,
    motion: new MotionField(),
    audio: {} as Frame["audio"],
  };
  const game = createSlimeRiver();
  game.init(frame.w, frame.h);
  const render = () => {
    game.draw(draw as unknown as CanvasRenderingContext2D, frame);
    return texture.at(-1)!;
  };
  return { game, frame, render, drawImage, createElement, draw };
}

test("Slime River uses a colored material layer over a cached riverbed, revealed by real density", (t) => {
  const { game, frame, render, drawImage, createElement } = setup(t);
  const idle = render();
  const colors = new Set<number>();
  for (let i = 0; i < idle.data.length; i += 4) {
    colors.add(idle.data[i] * 65536 + idle.data[i + 1] * 256 + idle.data[i + 2]);
  }
  assert.ok(colors.size >= 24, `expected shading across the full river, got ${colors.size} color(s)`);
  assert.ok(idle.width <= 160 && idle.height <= 160, "material raster stays near fluid-grid resolution");
  const imageCalls = drawImage.mock.calls.length;
  assert.ok(imageCalls >= 2, "draws both a cached riverbed and material");
  assert.equal(render().data.toString(), idle.data.toString(), "same frame renders deterministically");
  assert.equal(createElement.mock.calls.length, 2, "canvases are reused between frames");
  assert.equal(drawImage.mock.calls.length, imageCalls * 2, "the cached bed is composited on each draw");

  const restingCell = (Math.floor(idle.height / 2) * idle.width + Math.floor(idle.width / 2)) * 4;
  frame.motion.blobs = [{ id: 1, x: 240, y: 160, vx: 24, vy: 10, radius: 12 }];
  for (let i = 0; i < 5; i++) game.update(frame);
  const wake = render();
  assert.ok(idle.data[restingCell + 3] >= 180, "the full river is translucent and visibly covered");
  assert.ok(wake.data[restingCell + 3] < 30, "the riverbed shows through the parted goo");
  assert.equal(wake.data[3], idle.data[3], "the untouched corner stays covered");

  frame.motion.blobs = [];
  for (let i = 0; i < 120; i++) game.update(frame);
  assert.ok(render().data[restingCell + 3] > 150, "the material follows refill");
});

test("Slime River art leaves the fluid arrays and random sequence untouched", (t) => {
  const random = t.mock.method(Math, "random", () => 0.37);
  const { game, frame, render } = setup(t);
  const step = Fluid.prototype.step;
  const observed: Fluid[] = [];
  t.mock.method(Fluid.prototype, "step", function (this: Fluid, ...args: Parameters<Fluid["step"]>) {
    step.call(this, ...args);
    observed.push(this);
  });

  const reference = new Fluid(80, Math.max(40, Math.floor(frame.h / frame.w * 80)));
  reference.fill(1);
  const inputs = [
    { dt: 1 / 120, vx: 26, vy: 16, x: 208, y: 120 },
    { dt: 1 / 60, vx: -58, vy: 45, x: 251, y: 148 },
    { dt: 0.12, vx: 285, vy: -116, x: 251, y: 148 },
    { dt: 1 / 30, vx: 0, vy: 0, x: 8, y: 14 },
  ];
  for (const { dt, vx, vy, x, y } of inputs) {
    frame.dt = dt;
    frame.time += dt;
    frame.motion.blobs = [{ id: 1, x, y, vx, vy, radius: 16 }];
    game.update(frame);
    render();
    const stepDt = Math.min(dt, 0.05);
    const rate = stepDt * 60;
    reference.splat(x / frame.w, y / frame.h, vx * 0.05 * rate, vy * 0.05 * rate, -0.8 * rate);
    step.call(reference, stepDt, { refill: 1.2, decay: 1.1 });
    const actual = observed.at(-1)!;
    assert.deepEqual(actual.dens, reference.dens);
    assert.deepEqual(actual.vx, reference.vx);
    assert.deepEqual(actual.vy, reference.vy);
  }
  render();
  assert.equal(random.mock.callCount(), 0);
});


for (const reduced of [false, true]) {
  test(`Slime River ${reduced ? "holds" : "animates"} decorative lighting with the motion preference`, (t) => {
    const { frame, render } = setup(t, { reduced });
    const start = render().data;
    frame.time += 3;
    const later = render().data;
    assert.equal(start.every((value, i) => value === later[i]), reduced);
    assert.ok(start.every((value, i) => i % 4 !== 3 || value === later[i]), "decoration leaves coverage fixed");
  });
}

test("Slime River renders the density without a material canvas", (t) => {
  const { render, frame, game, drawImage, draw } = setup(t, { missingSurface: true });
  game.update(frame);
  assert.doesNotThrow(render);
  assert.equal(drawImage.mock.callCount(), 1, "the available bed still draws");
  assert.ok(draw.fillRect.mock.callCount() > 1, "the main canvas draws the fluid coverage");
});
