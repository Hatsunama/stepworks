import assert from "node:assert/strict";
import { test, type TestContext } from "node:test";
import { createSoupArt } from "../src/art/floorSoup.ts";

interface Drawing {
  name: string;
  args: unknown[];
  alpha: number;
  pose: { x: number; y: number; angle: number };
}

function paintLog() {
  const ops: Drawing[] = [];
  const origin = { x: 0, y: 0, angle: 0 };
  const stack: Array<{ alpha: number; pose: typeof origin }> = [];
  let pose = origin;
  const props = { globalAlpha: 1, isContextLost: () => false };
  const ctx = new Proxy(props, {
    get(target, key) {
      if (key in target) return Reflect.get(target, key);
      return (...args: unknown[]) => {
        ops.push({ name: String(key), args, alpha: target.globalAlpha, pose });
        if (key === "save") stack.push({ alpha: target.globalAlpha, pose });
        if (key === "restore") {
          const saved = stack.pop();
          assert.ok(saved);
          target.globalAlpha = saved.alpha;
          pose = saved.pose;
        }
        if (key === "translate") pose = { ...pose, x: pose.x + Number(args[0]), y: pose.y + Number(args[1]) };
        if (key === "rotate") pose = { ...pose, angle: pose.angle + Number(args[0]) };
        if (key === "getTransform") {
          return { a: Math.cos(pose.angle), b: Math.sin(pose.angle), c: -Math.sin(pose.angle), d: Math.cos(pose.angle), e: pose.x, f: pose.y };
        }
        if (key === "setTransform") {
          pose = { x: Number(args[4]), y: Number(args[5]), angle: Math.atan2(Number(args[1]), Number(args[0])) };
        }
        return { addColorStop() {} };
      };
    },
  }) as unknown as CanvasRenderingContext2D;
  return { ctx, ops, stack };
}

function fakeSurfaces(t: TestContext, available: boolean) {
  const original = Object.getOwnPropertyDescriptor(globalThis, "document");
  const surfaces: Array<{ width: number; height: number; ops: Drawing[]; getContext(): CanvasRenderingContext2D | null }> = [];
  Object.defineProperty(globalThis, "document", { configurable: true, value: {
    createElement(tag: string) {
      assert.equal(tag, "canvas");
      const log = paintLog();
      const surface = { width: 0, height: 0, ops: log.ops, getContext: () => available ? log.ctx : null };
      Object.defineProperty(log.ctx, "canvas", { value: surface });
      surfaces.push(surface);
      return surface;
    },
  } });
  t.after(() => {
    if (original) Object.defineProperty(globalThis, "document", original);
    else Reflect.deleteProperty(globalThis, "document");
  });
  return surfaces;
}

test("crowded Step Soup reuses bounded raster art at every stamp's original pose and opacity", (t) => {
  const surfaces = fakeSurfaces(t, true);
  const draw = createSoupArt();
  const { ctx, ops, stack } = paintLog();
  const stamps = Object.freeze(Array.from({ length: 7_050 }, (_, i) => Object.freeze({
    x: 20 + i % 400, y: 30 + i % 210, angle: (i % 90) * 0.05, life: 1 - i % 98 / 100, ripple: i % 2 === 1,
  })));
  const contacts = Object.freeze(Array.from({ length: 30 }, (_, i) => Object.freeze({
    x: i * 11, y: 80 + i * 4, radius: 4 + i * 0.7,
  })));

  draw(ctx, 640, 360, [], [], 2);
  const surfaceSizes = surfaces.map(({ width, height }) => [width, height]);
  const rasterWork = surfaces.map(({ ops }) => ops.length);
  const scenicPaths = ops.filter(({ name }) => name === "beginPath").length;
  ops.length = 0;
  ctx.globalAlpha = 0.7;
  draw(ctx, 640, 360, stamps, contacts, 2);

  assert.ok(ops.filter(({ name }) => name === "beginPath").length <= scenicPaths + contacts.length,
    "paths must remain bounded by scenery and contacts, regardless of print count");
  assert.equal(ops.filter(({ name }) => name.startsWith("create") && name.endsWith("Gradient")).length, 0);
  assert.deepEqual(surfaces.map(({ ops }) => ops.length), rasterWork, "a warm frame does no offscreen raster work");
  assert.deepEqual(surfaces.map(({ width, height }) => [width, height]), surfaceSizes);
  assert.ok(surfaceSizes.every(([w, h]) => Math.max(w, h) <= 2048));
  assert.ok(surfaceSizes.reduce((pixels, [w, h]) => pixels + w * h, 0) <= 2_000_000);
  const sprites = ops.filter(({ name, alpha }) => name === "drawImage" && alpha < 0.86).slice(1);
  assert.equal(sprites.length, stamps.length);
  for (const [i, sprite] of sprites.entries()) {
    const { x, y, angle, life, ripple } = stamps[i];
    assert.equal(sprite.pose.x, x);
    assert.equal(sprite.pose.y, y);
    assert.ok(Math.abs(Math.sin(sprite.pose.angle - angle)) < 1e-12);
    assert.ok(Math.cos(sprite.pose.angle - angle) > 1 - 1e-12);
    assert.equal(sprite.alpha, life * 0.85);
    if (ripple) {
      const source = sprite.args[0] as (typeof surfaces)[number];
      const [sx, sy, sw, sh, dx, dy, dw, dh] = sprite.args.slice(1).map(Number);
      const rings = source.ops.filter(({ name, pose }) =>
        name === "arc" && pose.x >= sx && pose.x < sx + sw && pose.y >= sy && pose.y < sy + sh);
      const radius = 18 * (2 - life);
      assert.equal(rings.length, 2);
      assert.ok(Math.abs(Number(rings[0].args[2]) * dw / sw * 2 - radius) < 1e-10);
      assert.ok(Math.abs(Number(rings[1].args[2]) * dh / sh * 2 - radius * 0.72) < 1e-10);
      assert.equal(dx + dw / 2, 0);
      assert.equal(dy + dh / 2, 0);
    }
  }
  const rimArcs = ops.filter(({ name, alpha }) => name === "arc" && alpha === 1);
  assert.deepEqual(rimArcs.map(({ args }) => args.slice(0, 3)),
    contacts.map(({ x, y, radius }) => [x, y, radius]));
  assert.equal(ctx.globalAlpha, 0.7);
  assert.equal(stack.length, 0);
});

test("Step Soup still paints boots, expanding ripples and contacts when canvas caches are unavailable", (t) => {
  const surfaces = fakeSurfaces(t, false);
  const draw = createSoupArt();
  const { ctx, ops } = paintLog();
  const stamps = [
    { x: 28, y: 40, angle: 0.3, life: 0.7, ripple: false },
    { x: 91, y: 70, angle: -0.5, life: 0.25, ripple: true },
  ];
  const contacts = [{ x: 30, y: 80, radius: 14 }];
  const random = t.mock.method(Math, "random", () => assert.fail("painting must not consume global RNG"));
  draw(ctx, 320, 180, stamps, contacts, 2);
  const attempts = surfaces.length;
  draw(ctx, 320, 180, stamps, contacts, 2);
  assert.equal(surfaces.length, attempts, "a failed allocation is reused for the same viewport");
  assert.ok(ops.some(({ name, alpha }) => name === "bezierCurveTo" && alpha === stamps[0].life * 0.85));
  const rings = ops.filter(({ name, alpha }) => name === "arc" && alpha === stamps[1].life * 0.85);
  const radius = 18 * (2 - stamps[1].life);
  assert.deepEqual(rings.map(({ args }) => args[2]), [radius, radius * 0.72, radius, radius * 0.72]);
  assert.ok(ops.some(({ name, args, alpha }) => name === "arc" && alpha === 1 && args[2] === contacts[0].radius));
  assert.equal(random.mock.callCount(), 0);
});

test("dense trails clear and reuse one bounded layer across resize and sparse frames", (t) => {
  const surfaces = fakeSurfaces(t, true);
  const draw = createSoupArt();
  const { ctx, ops } = paintLog();
  Object.defineProperty(ctx, "canvas", { value: { ownerDocument: document } });
  const prints = Array.from({ length: 7000 }, (_, i) => ({
    x: i % 400, y: i % 210, angle: i * 0.01, life: 1 - i % 90 / 100, ripple: i % 2 === 1,
  }));
  draw(ctx, 1440, 900, [], [], 0);
  const first = surfaces.length;
  draw(ctx, 1440, 900, prints, [], 1);
  const layer = surfaces[first];
  assert.equal(surfaces.length, first + 1);
  assert.ok(layer.width < 1440 && layer.height < 900);
  assert.ok(layer.width * layer.height <= 120_000, "7,000 prints at 1440×900 must fit within 120,000 trail pixels");
  for (const [w, h] of [[1440, 900], [4000, 2400]]) {
    layer.ops.length = 0;
    ops.length = 0;
    draw(ctx, w, h, prints, [], 2);
    assert.ok(Math.max(layer.width, layer.height) <= 1024);
    assert.deepEqual(layer.ops.find(op => op.name === "clearRect")?.args, [0, 0, layer.width, layer.height]);
    assert.deepEqual(layer.ops.find(op => op.name === "scale")?.args, [layer.width / w, layer.height / h]);
    const sprites = layer.ops.filter(op => op.name === "drawImage");
    assert.deepEqual(sprites.map(op => op.alpha), prints.map(print => print.life * 0.85));
    const composite = ops.filter(op => op.name === "drawImage" && op.args[0] === layer);
    assert.equal(composite.length, 1);
    assert.equal(composite[0].alpha, 1);
    assert.deepEqual(composite[0].args.slice(1), [0, 0, w, h]);
  }
  ops.length = 0;
  draw(ctx, 1440, 900, prints.slice(-1), [], 3);
  assert.ok(!ops.some(op => op.args[0] === layer));
  assert.equal(ops.filter(op => op.name === "drawImage" && op.args.length === 9).length, 1);
});

test("dense input bursts share transforms without merging alternating boots and ripples", (t) => {
  const surfaces = fakeSurfaces(t, true);
  const draw = createSoupArt();
  const { ctx } = paintLog();
  Object.defineProperty(ctx, "canvas", { value: { ownerDocument: document } });
  const prints = Array.from({ length: 7020 }, (_, i) => ({
    x: 120 + Math.floor((i + 6) / 9) % 30, y: 90 + Math.floor((i + 3) / 9) % 30,
    angle: Math.floor(i / 9) % 3 * 0.2, life: 0.3 + Math.floor(i / 2) % 7 / 10, ripple: i % 2 === 1,
  }));
  draw(ctx, 1440, 900, [], [], 0);
  const first = surfaces.length;
  draw(ctx, 1440, 900, prints, [], 1);
  const layer = surfaces[first];
  const sprites = layer.ops.filter(op => op.name === "drawImage");
  assert.equal(sprites.length, prints.length);
  for (const [i, op] of sprites.entries()) {
    const print = prints[i];
    assert.equal(op.pose.x, print.x);
    assert.equal(op.pose.y, print.y);
    assert.ok(Math.abs(op.pose.angle - print.angle) < 1e-12);
    assert.equal(op.alpha, print.life * 0.85);
    assert.equal(op.args[3] === op.args[4], print.ripple);
  }
  assert.equal(layer.ops.filter(op => op.name === "setTransform").length, prints.length / 3 + 1);
  assert.equal(layer.getContext()?.imageSmoothingEnabled, false);
});

test("a failed dense layer allocation keeps drawing every stamp directly", (t) => {
  fakeSurfaces(t, true);
  const draw = createSoupArt();
  const { ctx, ops } = paintLog();
  const createElement = t.mock.fn(() => ({ getContext: () => null }));
  Object.defineProperty(ctx, "canvas", { value: { ownerDocument: { createElement } } });
  const prints = Array(7000).fill({ x: 90, y: 80, angle: 1, life: 0.75, ripple: true });
  for (let i = 0; i < 2; i++) {
    ops.length = 0;
    draw(ctx, 640, 360, prints, [], i);
    assert.equal(ops.filter(op => op.name === "drawImage" && op.args.length === 9).length, prints.length);
    assert.equal(createElement.mock.callCount(), 1);
  }
});
