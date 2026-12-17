import assert from "node:assert/strict";
import { test, type TestContext } from "node:test";
import { MotionField } from "../src/engine/motion.ts";
import { createRime, createVeil } from "../src/games/covers.ts";
import {
  createMarbleOrgan, createQuietHunt, createSplitLaw, createSporePlot, createStillglass, createTapeGhost,
} from "../src/games/originalsA.ts";
import type { Frame, Game } from "../src/games/types.ts";

type PaintOp = { name: string; args: unknown[]; fill: string; width: number; alpha: number; join: string };
function canvasLog(canvas?: { width: number; height: number }) {
  const ops: PaintOp[] = [];
  const state = { fillStyle: "", globalAlpha: 1, lineWidth: 1, lineJoin: "miter", canvas };
  const ctx = new Proxy(state, {
    get(target, key) {
      if (key in target) return Reflect.get(target, key);
      return (...args: unknown[]) => {
        ops.push({ name: String(key), args, fill: target.fillStyle, width: target.lineWidth, alpha: target.globalAlpha, join: target.lineJoin });
        return { addColorStop() {} };
      };
    },
  }) as unknown as CanvasRenderingContext2D;
  return { ctx, ops };
}

function scene(create: () => Game, t: TestContext) {
  const backdrop = canvasLog();
  const surface = () => ({ width: 0, height: 0, getContext: () => backdrop.ctx });
  const prior = Object.getOwnPropertyDescriptor(globalThis, "document");
  Object.defineProperty(globalThis, "document", {
    configurable: true, value: { createElement: surface },
  });
  t.after(() => {
    if (prior) Object.defineProperty(globalThis, "document", prior);
    else Reflect.deleteProperty(globalThis, "document");
  });
  const game = create();
  const notes: number[] = [];
  const motion = new MotionField();
  const frame: Frame = {
    w: 480, h: 320, dt: 0.05, time: 0, motion,
    audio: { note: (pitch: number) => notes.push(pitch) } as Frame["audio"],
  };
  game.init(frame.w, frame.h);
  return { game, frame, motion, notes, backdrop, draw: () => {
    const log = canvasLog();
    game.draw(log.ctx, frame);
    return log.ops;
  } };
}

for (const [create, ticks, hud, expectedCurve] of [
  [createStillglass, 25, "glass 31%", "lineTo"],
  [createTapeGhost, 0, "bells 0/5", "quadraticCurveTo"],
  [createSplitLaw, 0, "L 0 · R 0", "ellipse"],
  [createQuietHunt, 1, "survival 0.1s", "bezierCurveTo"],
  [createMarbleOrgan, 1, "marble roll", "ellipse"],
  [createSporePlot, 1, "cover 0% · 0.0s", "bezierCurveTo"],
] as const) {
  test(`the ${create.name} live material preserves the starting simulation and draws detailed geometry`, (t) => {
    const { game, frame, motion, draw, notes, backdrop } = scene(create, t);
    if (create === createSporePlot) motion.blobs = [{ id: 1, x: 180, y: 150, vx: 0, vy: 0, radius: 8 }];
    for (let i = 0; i < ticks; i++) game.update(frame);
    assert.equal(game.hud(), hud);
    const ops = draw();
    assert.ok(ops.some(({ name }) => name === "drawImage"), "static scene uses its cached painting");
    assert.ok(ops.some(({ name }) => name === expectedCurve), "live subject uses composed geometry");
    assert.ok(backdrop.ops.filter(({ name }) => name === "stroke" || name === "fill").length > 30);
    if (create === createMarbleOrgan) assert.equal(notes.length, 1);
    assert.equal(game.hud(), hud, "rendering leaves the simulation unchanged");
  });
}

for (const create of [createVeil, createRime]) {
  test(`${create.name} reveals a detailed static world while using its original mask and recovery`, (t) => {
    const { game, frame, motion, draw, backdrop } = scene(create, t);
    assert.equal(game.hud(), "revealed 0%");
    draw();
    assert.ok(backdrop.ops.filter(op => op.name === "bezierCurveTo" || op.name === "quadraticCurveTo").length > 20);
    motion.blobs = [{ id: 1, x: 240, y: 160, vx: 0, vy: 0, radius: 65 }];
    for (let i = 0; i < 12; i++) game.update(frame);
    const amount = Number(game.hud().match(/\d+/)?.[0]);
    assert.ok(amount > 0);
    draw();
    assert.equal(Number(game.hud().match(/\d+/)?.[0]), amount);
    motion.blobs = [];
    for (let i = 0; i < 30; i++) game.update(frame);
    assert.equal(game.hud(), "revealed 0%");
  });
}

test("a large backdrop attempt stays bounded and a missing context is cached until resize", (t) => {
  const sizes: Array<{ width: number; height: number }> = [];
  const prior = Object.getOwnPropertyDescriptor(globalThis, "document");
  Object.defineProperty(globalThis, "document", { configurable: true, value: {
    createElement: () => {
      const surface = {
        width: 0, height: 0,
        getContext() {
          sizes.push({ width: surface.width, height: surface.height });
          return null;
        },
      };
      return surface;
    },
  } });
  t.after(() => {
    if (prior) Object.defineProperty(globalThis, "document", prior);
    else Reflect.deleteProperty(globalThis, "document");
  });
  const game = createStillglass();
  const frame = { w: 4600, h: 3200 } as Frame;
  const { ctx, ops } = canvasLog();
  game.init(frame.w, frame.h);
  game.draw(ctx, frame);
  game.draw(ctx, frame);
  assert.equal(sizes.length, 1);
  assert.ok(sizes[0].width * sizes[0].height <= 2_000_000);
  assert.ok(Math.max(sizes[0].width, sizes[0].height) <= 2048);
  assert.equal(ops.filter(({ name }) => name === "fillRect").length, 2);
  game.resize(480, 360);
  game.draw(ctx, frame);
  assert.equal(sizes.length, 2);
});

test("live motion preference stops bell resonance while preserving the audible hit and puck pose", (t) => {
  const preference = { matches: false };
  const prior = Object.getOwnPropertyDescriptor(globalThis, "matchMedia");
  Object.defineProperty(globalThis, "matchMedia", { configurable: true, value: () => preference });
  t.after(() => {
    if (prior) Object.defineProperty(globalThis, "matchMedia", prior);
    else Reflect.deleteProperty(globalThis, "matchMedia");
  });
  const { game, frame, motion, notes, draw } = scene(createTapeGhost, t);
  motion.impulse = () => {
    const lastPuck = draw().find(({ name, args }) => name === "arc" && args[2] === 10);
    const dx = frame.w / 2 - Number(lastPuck?.args[0]);
    const dy = frame.h * 0.2 - Number(lastPuck?.args[1]);
    return { x: dx / 130, y: dy / 130, power: 1 };
  };
  for (let i = 0; i < 50 && notes.length === 0; i++) {
    frame.time += frame.dt;
    game.update(frame);
  }
  assert.deepEqual(notes, [520]);
  const normal = draw();
  preference.matches = true;
  const reduced = draw();
  assert.ok(normal.some(({ name, args }) => name === "arc" && args[2] === 23));
  assert.ok(!reduced.some(({ name, args }) => name === "arc" && args[2] === 23));
  const puck = (ops: PaintOp[]) => ops.find(({ name, args }) => name === "arc" && args[2] === 10);
  assert.deepEqual(puck(normal)?.args, puck(reduced)?.args);
  assert.equal(game.hud(), "bells 1/5");
});

function ribbonSurfaces(missingLayer?: number) {
  const layers: Array<ReturnType<typeof canvasLog> & {
    canvas: { width: number; height: number };
    options?: CanvasRenderingContext2DSettings;
    initialSize?: { width: number; height: number };
  }> = [];
  Object.defineProperty(globalThis, "document", { configurable: true, value: {
    createElement() {
      const canvas = {
        width: 0,
        height: 0,
        getContext(kind: string, options?: CanvasRenderingContext2DSettings) {
          assert.equal(kind, "2d");
          layer.options = options;
          layer.initialSize = { width: canvas.width, height: canvas.height };
          return layers.indexOf(layer) === missingLayer ? null : layer.ctx;
        },
      };
      const layer: typeof layers[number] = { canvas, ...canvasLog(canvas) };
      layers.push(layer);
      return canvas;
    },
  } });
  return layers;
}

test("Tape Ghost batches all 30 players into bounded, connected raster paths", (t) => {
  const { game, frame, motion, draw } = scene(createTapeGhost, t);
  const layers = ribbonSurfaces();
  const emptyStage = draw();
  frame.dt = 1 / 120;
  for (let tick = 0; tick < 8.5 * 120; tick++) {
    const offset = tick % 2;
    const x = tick < 600 ? 60 : 150;
    const players = Array.from({ length: 30 }, (_, id) => ({
      id, x: x + offset, y: 20 + id * 9, down: true,
    }));
    // Player 29 returns immediately with the same ID and a distant path.
    if (tick === 600) players.pop();
    motion.begin(players, []);
    motion.step(frame.dt, frame.w, frame.h);
    frame.time = motion.time;
  }

  const expected: number[][] = [];
  const previous = new Map<number, typeof motion.trail[number]>();
  for (const point of motion.trail) {
    if (motion.time - point.t < 0.4) break;
    const start = previous.get(point.id);
    previous.set(point.id, point);
    if (start && point.pointerSession === start.pointerSession) {
      expected.push([start.x, start.y, point.x, point.y]);
    }
  }
  assert.ok(expected.length > 26_000);
  assert.equal(new Set(expected.map((edge) => edge[1])).size, 30);
  assert.ok(!expected.some(([x1, y1, x2]) => y1 === 281 && Math.abs(x2 - x1) > 1));

  const stage = draw();
  const paths = new Map([11.5, 8, 1.2].map((width) => [width, [] as { edges: number[][]; starts: number }[]]));
  const stagePaths = stage.filter((op) => op.name !== "drawImage");
  const emptyStagePaths = emptyStage.filter((op) => op.name !== "drawImage");
  assert.equal(stagePaths.length, emptyStagePaths.length, "Stage paths are independent of trail length");
  assert.deepEqual(stagePaths.map(({ name, args, width, alpha }) => ({ name, args, width, alpha })), 
    emptyStagePaths.map(({ name, args, width, alpha }) => ({ name, args, width, alpha })));
  const stageImages = stage.filter((op) => op.name === "drawImage");
  assert.equal(stageImages.length, 2, "Stage draws the backdrop and one ribbon bitmap");
  assert.equal(layers.length, 3, "static backdrop, ribbon raster and shadow mask");
  const [, ribbon, shadow] = layers;
  assert.equal(stageImages[1].args[0], ribbon.canvas);
  assert.ok(ribbon.options?.willReadFrequently);
  assert.ok(shadow.options?.willReadFrequently);

  for (const { ops } of [ribbon, shadow]) {
    let edges: number[][] = [];
    let starts = 0;
    let start: number[] = [];
    for (const { name, args, width } of ops) {
      if (name === "beginPath") {
        edges = [];
        starts = 0;
      }
      if (name === "moveTo") {
        start = args as number[];
        starts++;
      }
      if (name === "lineTo") {
        edges.push([...start, ...args as number[]]);
        start = args as number[];
      }
      if (name === "stroke" && edges.length) {
        paths.get(width)?.push({ edges, starts });
      }
    }
  }

  const edgeKeys = (edges: number[][]) => edges.map((edge) => edge.join(",")).sort();
  const expectedKeys = edgeKeys(expected);
  for (const [width, strokes] of paths) {
    const largest = Math.max(...strokes.map(({ edges }) => edges.length));
    assert.ok(largest <= 128, `width ${width} submitted ${largest} edges in a single stroke`);
    assert.deepEqual(edgeKeys(strokes.flatMap(({ edges }) => edges)), expectedKeys, `ribbon width ${width}`);
    const starts = strokes.reduce((total, stroke) => total + stroke.starts, 0);
    assert.ok(starts <= Math.ceil(expected.length / 128) + 30, `ribbon width ${width} opened ${starts} subpaths for ${expected.length} edges`);
  }
  for (const { ops } of [ribbon, shadow]) {
    assert.ok(ops.filter(({ name }) => name === "stroke").every(({ join }) => join === "round"));
  }
  assert.equal(ribbon.ops.filter(({ name, args, alpha }) => name === "drawImage" && args[0] === shadow.canvas && alpha === 188 / 255).length, 1,
    "composite the opaque shadow mask at its original opacity once");
  assert.equal(game.hud(), "bells 0/5");
});

test("Tape Ghost starts separate raster runs at owner, session and time gaps even at shared coordinates", (t) => {
  const { motion, draw } = scene(createTapeGhost, t);
  const layers = ribbonSurfaces();
  motion.time = 3;
  motion.trail = [
    { id: 1, t: 1, x: 30, y: 40, pointerSession: 1 },
    { id: 1, t: 1, x: 40, y: 40, source: "camera" },
    { id: 2, t: 1, x: 40, y: 40 },
    { id: 1, t: 1.01, x: 40, y: 40, pointerSession: 1 },
    { id: 1, t: 1.01, x: 50, y: 45, source: "camera" },
    { id: 2, t: 1.01, x: 50, y: 40 },
    { id: 1, t: 1.02, x: 40, y: 40, pointerSession: 2 },
    { id: 1, t: 1.03, x: 40, y: 50, pointerSession: 2 },
    { id: 1, t: 1.04, x: 40, y: 50, pointerSession: 2 },
    { id: 1, t: 1.05, x: 40, y: 60, pointerSession: 2 },
    { id: 1, t: 1.5, x: 40, y: 60, pointerSession: 2 },
    { id: 1, t: 1.51, x: 40, y: 70, pointerSession: 2 },
  ];
  draw();
  for (const width of [11.5, 8, 1.2]) {
    const moves = layers[1].ops.filter((op) => op.width === width && op.name === "moveTo");
    assert.deepEqual(moves.map(({ args }) => args), [[30, 40], [40, 40], [40, 40], [40, 40], [40, 60]]);
    const lines = layers[1].ops.filter((op) => op.width === width && op.name === "lineTo");
    assert.deepEqual(lines.map(({ args }) => args), [[40, 40], [50, 45], [50, 40], [40, 50], [40, 60], [40, 70]]);
  }
});

test("Tape Ghost reuses bounded raster layers and draws every edge if a context is unavailable", (t) => {
  const { game, frame, motion, draw } = scene(createTapeGhost, t);
  const layers = ribbonSurfaces(1);
  motion.time = 3;
  motion.trail = Array.from({ length: 161 }, (_, i) => ({ id: 1, t: i / 100, x: 20 + i, y: 35 }));

  function resize(w: number, h: number) {
    frame.w = w;
    frame.h = h;
    game.resize(w, h);
  }

  function assertBudget(surface: { width: number; height: number }) {
    assert.ok(surface.width > 0 && surface.height > 0);
    assert.ok(surface.width * surface.height <= 2_000_000);
    assert.ok(Math.max(surface.width, surface.height) <= 2048);
  }

  resize(4600, 3200);
  for (let frame = 0; frame < 2; frame++) {
    const ops = draw();
    let edges = 0;
    const chunks: number[] = [];
    for (const { name } of ops) {
      if (name === "beginPath") edges = 0;
      if (name === "lineTo") edges++;
      if (name === "stroke" && edges) chunks.push(edges);
    }
    assert.deepEqual(chunks, [128, 32]);
    assert.equal(ops.filter(({ name }) => name === "drawImage").length, 1, "only the backdrop");
  }
  assert.equal(layers.length, 2, "missing ribbon context is attempted once at this size");
  assertBudget(layers[1].initialSize!);

  resize(3200, 4600);
  const firstStage = draw();
  const secondStage = draw();
  assert.equal(layers.length, 5);
  const [, , , ribbon, shadow] = layers;
  assertBudget(ribbon.canvas);
  assertBudget(shadow.canvas);
  for (const stage of [firstStage, secondStage]) {
    assert.equal(stage.filter(({ name }) => name === "drawImage")[1].args[0], ribbon.canvas);
  }
  assert.equal(ribbon.ops.filter(({ name }) => name === "clearRect").length, 2);
  assert.equal(shadow.ops.filter(({ name }) => name === "clearRect").length, 2);

  resize(4300, 1700);
  draw();
  assert.equal(ribbon.canvas.width * ribbon.canvas.height, 0);
  assert.equal(shadow.canvas.width * shadow.canvas.height, 0);
  assertBudget(layers[6].canvas);
  assertBudget(layers[7].canvas);
});

for (const [create, heal, alpha] of [[createVeil, 0.15, 0.94], [createRime, 0.35, 0.92]] as const) {
  test(`${create.name} light transmission tracks the actual returning mask`, (t) => {
    const { game, frame, motion, draw, backdrop } = scene(create, t);
    const col = Math.floor(Math.floor(frame.w / 28) / 2);
    const row = Math.floor(Math.floor(frame.h / 28) / 2);
    const opacity = () => {
      backdrop.ops.length = 0;
      draw();
      const fill = backdrop.ops.find(({ name, args, fill }) =>
        name === "fillRect" && args[0] === col && args[1] === row && fill.startsWith("rgba(0,0,0,"));
      return Number(fill?.fill.slice("rgba(0,0,0,".length, -1) ?? 0);
    };
    assert.equal(opacity(), alpha);
    motion.blobs = [{ id: 1, x: frame.w / 2, y: frame.h / 2, vx: 0, vy: 0, radius: 30 }];
    for (let i = 0; i < 8; i++) game.update(frame);
    assert.equal(opacity(), 0);
    motion.blobs = [];
    for (let i = 0; i < 10; i++) game.update(frame);
    assert.ok(Math.abs(opacity() - heal * frame.dt * 11 * alpha) < 1e-7);
  });
}
