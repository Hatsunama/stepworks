import assert from "node:assert/strict";
import test, { type TestContext } from "node:test";
import { RoomCamera } from "../src/engine/camera.ts";
import { MotionField } from "../src/engine/motion.ts";
import type { MotionBlob, PointerSample } from "../src/engine/motion.ts";
import { createTapeGhost } from "../src/games/originalsA.ts";
import { createFootLetters } from "../src/games/originalsB.ts";
import { createComet } from "../src/games/particles.ts";
import { createPetri } from "../src/games/petri.ts";
import { createTadpoles } from "../src/games/shapes.ts";
import { createSlimeRiver } from "../src/games/slime.ts";
import type { Frame, Game } from "../src/games/types.ts";

const PLAYER_COUNT = 30;
const WIDTH = 960;
const HEIGHT = 540;
const DT = 1 / 60;

function players(): PointerSample[] {
  return Array.from({ length: PLAYER_COUNT }, (_, i) => ({
    id: 100 + i * 37,
    x: 90 + (i % 6) * 150,
    y: 70 + Math.floor(i / 6) * 100,
    down: true,
  }));
}

function makeFrame(): Frame {
  return { w: WIDTH, h: HEIGHT, dt: DT, time: 0, motion: new MotionField(), audio: {} as Frame["audio"] };
}

function advance(frame: Frame, pointers: PointerSample[], extra: MotionBlob[] = [],
  transitions?: Parameters<MotionField["begin"]>[2]) {
  frame.motion.begin(pointers, extra, transitions);
  frame.motion.step(frame.dt, frame.w, frame.h);
  frame.time = frame.motion.time;
}

function blobById(frame: Frame, id: number) {
  const blob = frame.motion.blobs.find((candidate) => candidate.id === id);
  assert.ok(blob, `missing active input ${id}`);
  return blob;
}

function setGlobal(t: TestContext, key: string, value: unknown) {
  const descriptor = Object.getOwnPropertyDescriptor(globalThis, key);
  Object.defineProperty(globalThis, key, { configurable: true, value });
  t.after(() => {
    if (descriptor) Object.defineProperty(globalThis, key, descriptor);
    else Reflect.deleteProperty(globalThis, key);
  });
}

type Command = { op: string; args: number[]; alpha: number };

function drawRecorder() {
  const commands: Command[] = [];
  const images: Uint8ClampedArray[] = [];
  let imageWidth = 0;
  let imageHeight = 0;
  type Point = [number, number];
  let path: { start: Point; end: Point }[] = [];
  let cursor: Point | null = null;
  const stack: { globalAlpha: number; strokeStyle: string; lineWidth: number }[] = [];
  const ctx = new Proxy({
    globalAlpha: 1,
    strokeStyle: "",
    lineWidth: 1,
    save() {
      stack.push({ globalAlpha: this.globalAlpha, strokeStyle: this.strokeStyle, lineWidth: this.lineWidth });
    },
    restore() { Object.assign(this, stack.pop()); },
    beginPath() { path = []; cursor = null; },
    moveTo(x: number, y: number) { cursor = [x, y]; },
    lineTo(x: number, y: number) {
      const end: Point = [x, y];
      if (cursor) path.push({ start: cursor, end });
      cursor = end;
    },
    quadraticCurveTo(_cx: number, _cy: number, x: number, y: number) { cursor = [x, y]; },
    bezierCurveTo(_cx: number, _cy: number, _dx: number, _dy: number, x: number, y: number) { cursor = [x, y]; },
    stroke() {
      const { strokeStyle: color, lineWidth: width, globalAlpha: alpha } = this;
      if (
        (color === "#ffe7a5" && width === 1.2) ||
        (color === "#f3ead7" && width === 8) ||
        (color === "#ffe2a6" && width === 4)
      ) {
        for (const segment of path) {
          commands.push({ op: "moveTo", args: segment.start, alpha });
          commands.push({ op: "lineTo", args: segment.end, alpha });
        }
      }
    },
    createImageData(width: number, height: number) {
      return { width, height, data: new Uint8ClampedArray(width * height * 4) };
    },
    putImageData(image: ImageData) {
      imageWidth = image.width;
      imageHeight = image.height;
      images.push(image.data.slice());
    },
  }, {
    get(target, key) {
      return Reflect.get(target, key) ?? ((...args: number[]) => {
        commands.push({ op: String(key), args, alpha: target.globalAlpha });
        if (String(key).includes("Gradient")) return { addColorStop() {} };
      });
    },
  }) as unknown as CanvasRenderingContext2D;
  return {
    ctx,
    commands,
    images,
    alphaAt(x: number, y: number) {
      const col = Math.floor(x / WIDTH * imageWidth);
      const row = Math.floor(y / HEIGHT * imageHeight);
      return images.at(-1)![4 * (row * imageWidth + col) + 3];
    },
  };
}

function render(game: Game, frame: Frame) {
  const { ctx, commands } = drawRecorder();
  game.draw(ctx, frame);
  return commands;
}

function renderTapeWalls(t: TestContext, game: Game, frame: Frame) {
  const layers: ReturnType<typeof drawRecorder>[] = [];
  setGlobal(t, "document", {
    createElement() {
      const canvas = {
        width: 0,
        height: 0,
        getContext(_type: string, options?: CanvasRenderingContext2DSettings) {
          const layer = drawRecorder();
          if (options?.willReadFrequently) layers.push(layer);
          return Object.assign(layer.ctx, { canvas });
        },
      };
      return canvas;
    },
  });
  render(game, frame);
  return layers.flatMap(({ commands }) => commands.filter(({ op }) => op === "moveTo" || op === "lineTo"));
}

test("30 simultaneous pointers retain independent movement and transitions across resize and churn", () => {
  const frame = makeFrame();
  const initial = players();
  advance(frame, initial);
  assert.equal(frame.motion.blobs.length, PLAYER_COUNT);
  assert.deepEqual(frame.motion.pressedIds, new Set(initial.map(({ id }) => id)));
  assert.deepEqual(frame.motion.releasedIds, new Set());
  assert.ok(frame.motion.blobs.every(({ vx, vy, source }) => vx === 0 && vy === 0 && source === "pointer"));

  const moved = initial.map((p, i) => ({ ...p, x: p.x + i + 1, y: p.y - (i % 4) }));
  frame.w += 120;
  frame.h += 200;
  advance(frame, [...moved].reverse());
  assert.equal(frame.motion.blobs.length, PLAYER_COUNT);
  assert.equal(frame.motion.pressed, false);
  for (const [i, p] of moved.entries()) {
    const { x, y, vx, vy } = blobById(frame, p.id);
    assert.deepEqual([x, y, vx, vy], [p.x, p.y, (i + 1) / DT, (p.y - initial[i].y) / DT]);
    assert.ok(frame.motion.impulse(x + 4, y).power > 0, `missing impulse from ${p.id}`);
  }
  assert.deepEqual(new Set(frame.motion.trail.map(({ id }) => id)), new Set(moved.map(({ id }) => id)));

  const departing = [moved[0], moved[16], moved[29]];
  const departures = new Set(departing.map(({ id }) => id));
  const staying = moved.filter(({ id }) => !departures.has(id));
  const newPointer = { id: 8300, x: 200, y: 410, down: true };
  advance(frame, [...staying, newPointer]);
  assert.equal(frame.motion.blobs.length, 28);
  assert.deepEqual(frame.motion.pressedIds, new Set([newPointer.id]));
  assert.deepEqual(frame.motion.releasedIds, departures);
  assert.ok(frame.motion.blobs.every(({ id, vx, vy }) => !departures.has(id) && vx === 0 && vy === 0));

  const rejoined = departing.map((p) => ({ ...p, x: p.x / 2, y: p.y + 25 }));
  advance(frame, [...rejoined, ...staying]);
  assert.equal(frame.motion.blobs.length, PLAYER_COUNT);
  assert.deepEqual(frame.motion.pressedIds, departures);
  assert.deepEqual(frame.motion.releasedIds, new Set([newPointer.id]));
  for (const p of rejoined) {
    const { x, y, vx, vy } = blobById(frame, p.id);
    assert.deepEqual([x, y, vx, vy], [p.x, p.y, 0, 0]);
  }

  advance(frame, [], [], { pressed: new Set(), released: new Set(initial.map(({ id }) => id)) });
  assert.equal(frame.motion.blobs.length, 0);
  assert.equal(frame.motion.pressedIds.size, 0);
  assert.equal(frame.motion.releasedIds.size, PLAYER_COUNT);
  assert.equal(frame.motion.impulse(initial[4].x + 10, initial[4].y).power, 0);
  advance(frame, []);
  assert.equal(frame.motion.released, false);
});

test("a pointer that releases and rejoins within one frame starts without stale velocity", () => {
  const frame = makeFrame();
  const input = players();
  advance(frame, input);
  const last = input.at(-1)!;
  const moved = input.map((p) => ({ ...p, x: p.x + 3 }));
  moved[moved.length - 1] = { ...last, x: 40, y: 35 };
  const edge = new Set([last.id]);
  advance(frame, moved, [], { pressed: edge, released: edge });
  assert.deepEqual(frame.motion.pressedIds, edge);
  assert.deepEqual(frame.motion.releasedIds, edge);
  assert.equal(frame.motion.blobs.length, PLAYER_COUNT);
  assert.equal(blobById(frame, input[0].id).vx, 3 / DT);
  const { vx, vy } = blobById(frame, last.id);
  assert.deepEqual([vx, vy], [0, 0]);
});

type Cell = [number, number];

function fakeCamera(t: TestContext) {
  let pixels = new Uint8ClampedArray(96 * 54 * 4);
  let stopped = false;
  const video = { readyState: 2, srcObject: null, async play() {}, pause() {} };
  const stream = { getTracks: () => [{ stop() { stopped = true; } }] };
  setGlobal(t, "navigator", { mediaDevices: { getUserMedia: async () => stream } });
  setGlobal(t, "document", {
    createElement: (tag: string) => tag === "video" ? video : {
      getContext: () => ({ drawImage() {}, getImageData: () => ({ data: pixels }) }),
    },
  });
  return {
    get stopped() { return stopped; },
    show(cells: Cell[]) {
      pixels = new Uint8ClampedArray(96 * 54 * 4);
      for (const [col, row] of cells) {
        for (let y = row * 6; y < (row + 1) * 6; y++) {
          for (let x = col * 6; x < (col + 1) * 6; x++) {
            pixels.fill(255, (y * 96 + x) * 4, (y * 96 + x) * 4 + 4);
          }
        }
      }
    },
  };
}

test("camera samples 30 distinct regions, retaining identities when some move, leave, or return", async (t) => {
  const camera = new RoomCamera();
  const video = fakeCamera(t);
  t.after(() => camera.stop());
  await camera.start();
  assert.equal(camera.status, "live");
  camera.accumulate();
  assert.equal(camera.commitBaseline(), true);

  const cells: Cell[] = Array.from({ length: PLAYER_COUNT }, (_, i) => [
    1 + (i % 6) * 2, Math.floor(i / 6) * 2,
  ]);
  const w = 900;
  const h = 480;
  const dt = 1 / 50;
  const at = (blobs: MotionBlob[], [col, row]: Cell) => {
    const found = blobs.find((b) => b.x === (15 - col) * 60 && b.y === row * 60);
    assert.ok(found, `untracked camera region at (${col}, ${row})`);
    return found;
  };

  video.show(cells);
  const initial = camera.sample(w, h, dt);
  assert.equal(initial.length, PLAYER_COUNT);
  const ids = new Set(initial.map(({ id }) => id));
  assert.equal(ids.size, PLAYER_COUNT);
  assert.ok(initial.every(({ source, vx, vy, id }) => source === "camera" && vx === 0 && vy === 0 && id < 0));

  const changed: Cell[] = [[0, 0], ...cells.slice(1, -1), [12, 7]];
  video.show(changed);
  const tracked = camera.sample(w, h, dt);
  assert.equal(tracked.length, PLAYER_COUNT);
  for (const [i, cell] of changed.entries()) {
    const b = at(tracked, cell);
    assert.equal(b.id, at(initial, cells[i]).id);
    assert.equal(b.vx, i === 0 ? 60 / dt : i === changed.length - 1 ? -60 / dt : 0);
    assert.equal(b.vy, i === changed.length - 1 ? -60 / dt : 0);
  }

  const unoccupied = changed[9];
  const removed = at(tracked, unoccupied);
  video.show(changed.filter((cell) => cell !== unoccupied));
  const remaining = camera.sample(w, h, dt);
  assert.equal(remaining.length, PLAYER_COUNT - 1);
  assert.ok(remaining.every(({ id, vx, vy }) => ids.has(id) && id !== removed.id && vx === 0 && vy === 0));

  video.show(changed);
  const returned = camera.sample(w, h, dt);
  assert.equal(returned.length, PLAYER_COUNT);
  const fresh = at(returned, unoccupied);
  assert.ok(!ids.has(fresh.id));
  assert.deepEqual([fresh.vx, fresh.vy], [0, 0]);
  for (const cell of changed.filter((cell) => cell !== unoccupied)) {
    assert.equal(at(returned, cell).id, at(tracked, cell).id);
  }

  const frame = makeFrame();
  advance(frame, players(), returned);
  assert.equal(frame.motion.blobs.length, PLAYER_COUNT * 2);
  assert.equal(new Set(frame.motion.blobs.map(({ id }) => id)).size, PLAYER_COUNT * 2);
  assert.equal(frame.motion.pressedIds.size, PLAYER_COUNT);
  camera.stop();
  assert.equal(video.stopped, true);
  advance(frame, players(), camera.sample(w, h));
  assert.ok(frame.motion.blobs.every(({ source }) => source === "pointer"));
});

test("Tape Ghost and Comet Ants retain visible trail history for all 30 players at 120 Hz", (t) => {
  const frame = makeFrame();
  frame.dt = 1 / 120;
  const lanes = players().map((p, i) => ({ ...p, x: 80, y: 20 + i * 16 }));
  for (let tick = 0; tick < 480; tick++) {
    // Place the early part of each trail apart from the most recent segment.
    const offset = tick < 145 ? 0 : 80;
    advance(frame, lanes.map((p) => ({ ...p, x: p.x + offset + tick % 2 })));
  }
  const tape = createTapeGhost();
  const comet = createComet();
  tape.init(frame.w, frame.h);
  comet.init(frame.w, frame.h);
  const fading = render(comet, frame).filter(({ op, args, alpha }) =>
    op === "arc" && args[0] < 100 && args[2] === 2 && alpha > 0 && alpha < 0.05);
  const walls = renderTapeWalls(t, tape, frame).filter(({ op, args }) => op === "lineTo" && args[0] < 100);
  assert.deepEqual(new Set(walls.map(({ args }) => args[1])), new Set(lanes.map(({ y }) => y)));
  assert.deepEqual(new Set(fading.map(({ args }) => args[1])), new Set(lanes.map(({ y }) => y)));
  for (let tick = 0; tick < 970; tick++) advance(frame, []);
  assert.equal(frame.motion.trail.length, 0);
  assert.equal(frame.motion.blobs.length, 0);
});

test("a thirtieth Petri Match player can toggle the shared piece and every contact draws", (t) => {
  t.mock.method(Math, "random", () => 0.5);
  const frame = makeFrame();
  const game = createPetri();
  game.init(frame.w, frame.h);
  const input = players();
  input[29] = { ...input[29], x: 22, y: 82 };
  advance(frame, input);
  game.update(frame);
  const drawing = render(game, frame);
  for (const { id, x, y } of input) {
    assert.ok(drawing.some(({ op, args }) => op === "arc" && args[0] === x && args[1] === y && args[2] === 2.8),
      `missing contact ring for ${id}`);
  }
  const label = () => render(game, frame).find(({ op, args }) =>
    op === "fillText" && ["puck", "cell"].includes(String(args[0])))?.args[0];
  assert.equal(label(), "cell");
  advance(frame, [...input].reverse());
  game.update(frame);
  assert.equal(label(), "cell");
  assert.equal(game.hud(), "West 0 — East 0");
});

test("the final Tadpole Dish player can steer the same 22 tadpoles among 29 other active contacts", (t) => {
  t.mock.method(Math, "random", () => 0.5);
  const frame = makeFrame();
  const input = players().map((p) => ({ ...p, y: p.y < HEIGHT / 2 ? 20 : HEIGHT - 20 }));
  const last = input.at(-1)!;
  const compare = (lastX: number) => {
    const game = createTadpoles();
    game.init(frame.w, frame.h);
    advance(frame, [...input.slice(0, -1), { ...last, x: lastX, y: HEIGHT / 2 }]);
    assert.equal(frame.motion.blobs.length, PLAYER_COUNT);
    game.update(frame);
    assert.equal(game.hud(), "school 22");
    const bodyCenters: number[] = [];
    let translatedX = -1;
    for (const { op, args } of render(game, frame)) {
      if (op === "translate") translatedX = args[0];
      if (op === "ellipse" && args[0] === 0 && args[1] === 0 && args[2] === 5 && args[3] === 3.7) {
        bodyCenters.push(translatedX);
      }
    }
    assert.equal(bodyCenters.length, 22);
    return bodyCenters;
  };
  const left = compare(WIDTH / 2 - 20);
  // Start a separate contact session so the comparison isolates location.
  advance(frame, []);
  const right = compare(WIDTH / 2 + 20);
  assert.ok(left.every((x) => x > WIDTH / 2));
  assert.ok(right.every((x) => x < WIDTH / 2));
});

test("Slime River opens 30 separate wakes, then refills when all contacts end", (t) => {
  const frame = makeFrame();
  const material = drawRecorder();
  const surface = { width: 0, height: 0, getContext: () => material.ctx };
  setGlobal(t, "document", { createElement: () => surface });
  const game = createSlimeRiver();
  game.init(frame.w, frame.h);
  const input = players();
  const canvas = drawRecorder().ctx;
  game.draw(canvas, frame);
  const resting = input.map(({ x, y }) => material.alphaAt(x, y));
  for (let i = 0; i < 5; i++) {
    advance(frame, input);
    game.update(frame);
  }
  game.draw(canvas, frame);
  for (const [i, { id, x, y }] of input.entries()) {
    assert.ok(material.alphaAt(x, y) < resting[i] / 2, `missing wake for ${id}`);
  }
  for (let i = 0; i < 120; i++) {
    advance(frame, []);
    game.update(frame);
  }
  game.draw(canvas, frame);
  for (const [i, { id, x, y }] of input.entries()) {
    assert.ok(material.alphaAt(x, y) > resting[i] * 0.75, `wake persisted for released input ${id}`);
  }
});

test("Comet Ants emits from all 30 moderately moving players at its existing global cadence", (t) => {
  t.mock.method(Math, "random", () => 0);
  const frame = makeFrame();
  const game = createComet();
  game.init(frame.w, frame.h);
  const lanes = players().map((p, i) => ({ ...p, x: 80, y: 20 + i * 16 }));
  advance(frame, lanes);
  for (let tick = 1; tick <= PLAYER_COUNT; tick++) {
    const samples = lanes.map((p) => ({ ...p, x: p.x + tick * 0.5 }));
    if (tick % 2 === 0) samples.reverse();
    advance(frame, samples);
    game.update(frame);
  }
  assert.equal(game.hud(), `ants ${PLAYER_COUNT}`, "exactly one trail ant per successful frame");
  const ants = render(game, frame).filter(({ op, args }) => op === "arc" && args[2] === 3);
  const laneIndexes = new Set(ants.map(({ args }) => Math.round((args[1] - 20) / 16)));
  assert.deepEqual(laneIndexes, new Set(lanes.map((_, i) => i)));
});

test("Tape Ghost keeps both traces of a returning player without drawing a wall across the gap", (t) => {
  const frame = makeFrame();
  const game = createTapeGhost();
  game.init(frame.w, frame.h);
  const input = players();
  const returning = { ...input.at(-1)!, y: 25 };
  const other = input.slice(0, -1);
  for (const x of [80, 82, 84]) advance(frame, [...other, { ...returning, x }]);
  advance(frame, other);
  for (const x of [400, 402, 404]) advance(frame, [...other, { ...returning, x }]);
  for (let i = 0; i < 30; i++) advance(frame, other);
  const walls: [number, number][] = [];
  let wallStart = 0;
  for (const { op, args } of renderTapeWalls(t, game, frame)) {
    if (op === "moveTo") wallStart = args[0];
    if (op === "lineTo") walls.push([wallStart, args[0]]);
  }
  assert.deepEqual(walls, [[82, 84], [402, 404]]);
});

test("the trail keeps up to 2,000 points per source and ID at high refresh rates", () => {
  const frame = makeFrame();
  frame.dt = 1 / 300;
  for (let tick = 0; tick <= 2_125; tick++) {
    advance(frame, [{ id: 5, x: 90 + tick % 2, y: 70, down: true }], [
      { id: 5, x: 240, y: 90, vx: 40, vy: 0, radius: 5, source: "camera" },
    ]);
  }
  assert.equal(frame.motion.trail.filter(({ source }) => source === "pointer").length, 2_000);
  assert.equal(frame.motion.trail.filter(({ source }) => source === "camera").length, 2_000);
  for (let i = 0; i < frame.motion.trail.length; i += 2) {
    const [a, b] = frame.motion.trail.slice(i, i + 2);
    assert.equal(a.source, "pointer");
    assert.equal(b.source, "camera");
    assert.equal(a.t, b.t);
    if (i > 0) assert.ok(frame.motion.trail[i - 1].t < a.t);
  }
  assert.equal(frame.motion.trail.at(-1)?.t, frame.time);
});

test("Foot Letters completes its owner's stroke when that pointer releases and rejoins among 29 others", () => {
  const frame = makeFrame();
  const game = createFootLetters();
  game.init(frame.w, frame.h);
  const input = players();
  const primary = input.at(-1)!;
  const other = input.slice(0, -1);
  for (let i = 0; i <= 24; i++) {
    const angle = (i / 24) * 2 * Math.PI;
    const x = 220 + 75 * Math.cos(angle);
    const y = 200 + 75 * Math.sin(angle);
    advance(frame, [...other, { ...primary, x, y }]);
    game.update(frame);
  }
  assert.equal(game.hud(), "····");
  const edge = new Set([primary.id]);
  const moved = other.map((p, i) => ({ ...p, x: p.x + i + 1 }));
  advance(frame, [...moved, { ...primary, x: 700, y: 300 }], [], { pressed: edge, released: edge });
  game.update(frame);
  assert.equal(game.hud(), "O···");
  assert.equal(frame.motion.blobs.length, PLAYER_COUNT);
  const wrongBridge = render(game, frame).some(({ op, args }) => op === "lineTo" && args[0] === 700);
  assert.equal(wrongBridge, false);
});

test("30 continuously moving players retain the eight-second trail window at 240 Hz", () => {
  const frame = makeFrame();
  frame.dt = 1 / 240;
  const input = players();
  for (let tick = 0; tick < 2_000; tick++) {
    advance(frame, input.map((p) => ({ ...p, x: p.x + tick % 2 })));
  }
  const firstBatch = frame.motion.trail.slice(0, PLAYER_COUNT);
  const lastBatch = frame.motion.trail.slice(-PLAYER_COUNT);
  assert.deepEqual(firstBatch.map(({ id }) => id), input.map(({ id }) => id));
  assert.ok(firstBatch.every(({ t }) => frame.time - t >= 8 - frame.dt && frame.time - t <= 8));
  assert.deepEqual(lastBatch.map(({ id }) => id), input.map(({ id }) => id));
  assert.ok(lastBatch.every(({ t }) => t === frame.time));
});
