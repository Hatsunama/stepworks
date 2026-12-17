import assert from "node:assert/strict";
import test, { type TestContext } from "node:test";
import { createPetriArt } from "../src/art/petri.ts";
import { createTadpoleArt } from "../src/art/tadpole.ts";
import { MotionField } from "../src/engine/motion.ts";
import type { Frame } from "../src/games/types.ts";

type Command = [string, ...unknown[]];

function traceCanvas() {
  const commands: Command[] = [];
  const ctx = new Proxy({}, {
    get(target, method) {
      return Reflect.get(target, method) ?? ((...args: unknown[]) => {
        commands.push([String(method), ...args]);
        if (String(method).startsWith("create") && String(method).endsWith("Gradient")) {
          return { addColorStop() {} };
        }
      });
    },
  }) as unknown as CanvasRenderingContext2D;
  return { ctx, commands };
}

function mockGlobal(t: TestContext, key: string, value: unknown) {
  const previous = Object.getOwnPropertyDescriptor(globalThis, key);
  Object.defineProperty(globalThis, key, { configurable: true, value });
  t.after(() => {
    if (previous) Object.defineProperty(globalThis, key, previous);
    else Reflect.deleteProperty(globalThis, key);
  });
}

function mockDocument(t: TestContext, hasContext: boolean) {
  const canvases: { width: number; height: number; getContext: (kind: string) => CanvasRenderingContext2D | null }[] = [];
  mockGlobal(t, "document", {
    createElement(tag: string) {
      assert.equal(tag, "canvas");
      const canvas = {
        width: 0,
        height: 0,
        getContext(kind: string) {
          assert.equal(kind, "2d");
          return hasContext ? traceCanvas().ctx : null;
        },
      };
      canvases.push(canvas);
      return canvas;
    },
  });
  return canvases;
}

function petriScene() {
  return {
    w: 960,
    h: 540,
    puck: { x: 480, y: 280.8, r: 14 },
    chip: { x: 80, y: 32, r: 15 },
    goalHalfHeight: 36,
    puckMode: true,
    frozen: false,
  };
}

function petriFrame(): Frame {
  return {
    w: 960, h: 540, dt: 1 / 60, time: 1, motion: new MotionField(),
    audio: {} as Frame["audio"],
  };
}

const poses = Object.freeze([Object.freeze({ x: 70, y: 150, vx: 83, vy: 15, tail: 1.2 })]);

function gradientCount(commands: Command[]) {
  return commands.filter(([op]) => op === "createRadialGradient" || op === "createLinearGradient").length;
}

test("Petri tries the offscreen context once per size after failure and retries after reset", (t) => {
  const canvases = mockDocument(t, false);
  const art = createPetriArt();
  const { ctx } = traceCanvas();
  const scene = petriScene();
  const frame = petriFrame();
  for (let i = 0; i < 3; i++) art.draw(ctx, frame, scene);
  assert.equal(canvases.length, 1);
  scene.w++;
  art.draw(ctx, frame, scene);
  assert.equal(canvases.length, 2);
  art.reset();
  art.draw(ctx, frame, scene);
  assert.equal(canvases.length, 3);
});

test("Petri failure fallback is inexpensive and preserves the goals, contact, puck, mode and score", (t) => {
  mockDocument(t, false);
  const art = createPetriArt();
  const { ctx, commands } = traceCanvas();
  const scene = petriScene();
  const frame = petriFrame();
  frame.motion.blobs = [{ id: 1, x: 100, y: 90, radius: 30, vx: 0, vy: 0 }];
  art.score("east", frame.time);
  art.draw(ctx, frame, scene);
  assert.ok(gradientCount(commands) < 20, "fallback should omit the gradient-heavy backdrop");
  for (const x of [scene.w * 0.04, scene.w * 0.96]) {
    for (const y of [scene.h * 0.52 - 36, scene.h * 0.52 + 36]) {
      assert.ok(commands.some(([op, cx, cy]) => op === "arc" && cx === x && cy === y));
    }
  }
  assert.ok(commands.some(([op, x, y, r]) => op === "arc" && x === scene.puck.x && y === scene.puck.y && r === scene.puck.r));
  assert.ok(commands.some(([op, x, y]) => op === "arc" && x === 100 && y === 90));
  assert.ok(commands.some(([op, label]) => op === "fillText" && label === "puck"));
  assert.ok(commands.some(([op, label]) => op === "fillText" && label === "EAST GOAL"));
});

test("Petri reuses a working backdrop and rebuilds it on reset", (t) => {
  const canvases = mockDocument(t, true);
  const art = createPetriArt();
  const { ctx, commands } = traceCanvas();
  const scene = petriScene();
  const frame = petriFrame();
  art.draw(ctx, frame, scene);
  art.draw(ctx, frame, scene);
  assert.equal(canvases.length, 1);
  assert.deepEqual(commands.filter(([op]) => op === "drawImage"), [
    ["drawImage", canvases[0], 0, 0, scene.w, scene.h],
    ["drawImage", canvases[0], 0, 0, scene.w, scene.h],
  ]);
  art.reset();
  art.draw(ctx, frame, scene);
  assert.equal(canvases.length, 2);
});

test("Tadpole failure fallback is inexpensive and retains the water boundary and poses", (t) => {
  const canvases = mockDocument(t, false);
  const art = createTadpoleArt();
  const { ctx, commands } = traceCanvas();
  for (let i = 0; i < 3; i++) art.draw(ctx, 390, 700, poses, i);
  assert.equal(canvases.length, 1);
  assert.ok(gradientCount(commands) < 20, "fallback should omit the gradient-heavy backdrop");
  assert.ok(commands.some(([op, x, y, rx, ry]) =>
    op === "ellipse" && x === 195 && y === 350 && rx === 390 * 0.42 && ry === 700 * 0.38));
  assert.deepEqual(commands.filter(([op]) => op === "translate"), [
    ["translate", 70, 150], ["translate", 70, 150], ["translate", 70, 150],
  ]);
  art.draw(ctx, 700, 390, poses, 3);
  assert.equal(canvases.length, 2);
});

test("Tadpole bounds large backdrop allocations without shrinking the drawing surface", (t) => {
  const canvases = mockDocument(t, true);
  mockGlobal(t, "devicePixelRatio", 1.5);
  const art = createTadpoleArt();
  const { ctx, commands } = traceCanvas();
  art.draw(ctx, 3840, 2160, poses, 1);
  assert.ok(canvases[0].width * canvases[0].height <= 2_000_000);
  assert.ok(Math.max(canvases[0].width, canvases[0].height) <= 2048);
  assert.deepEqual(commands.find(([op]) => op === "drawImage"), ["drawImage", canvases[0], 0, 0, 3840, 2160]);
});

test("Tadpole freezes decorative glints under a live reduced-motion preference and still draws moving poses", (t) => {
  mockDocument(t, true);
  const preference = { matches: true };
  mockGlobal(t, "matchMedia", (query: string) => {
    assert.equal(query, "(prefers-reduced-motion: reduce)");
    return preference;
  });
  const art = createTadpoleArt();
  const { ctx, commands } = traceCanvas();
  function draw(time: number, current = poses) {
    commands.length = 0;
    art.draw(ctx, 390, 700, current, time);
    const body = commands.findIndex(([op]) => op === "translate");
    return { glints: commands.slice(1, body), creature: commands.slice(body) };
  }
  const first = draw(1);
  const later = draw(2);
  assert.ok(first.glints.some(([op]) => op === "quadraticCurveTo"));
  assert.deepEqual(first.glints, later.glints);
  const moved = draw(2, Object.freeze([Object.freeze({ x: 75, y: 151, vx: 70, vy: 19, tail: 1.7 })]));
  assert.deepEqual(first.glints, moved.glints);
  assert.notDeepEqual(first.creature, moved.creature);
  preference.matches = false;
  assert.notDeepEqual(first.glints, draw(2).glints);
});

test("Petri scales the contact ring with large tracked regions", (t) => {
  mockDocument(t, true);
  const { ctx, commands } = traceCanvas();
  const frame = petriFrame();
  frame.motion.blobs = [{ id: 1, x: 100, y: 90, radius: 200, vx: 0, vy: 0 }];
  createPetriArt().draw(ctx, frame, petriScene());
  assert.ok(commands.some(([op, x, y, r]) => op === "arc" && x === 100 && y === 90 && r === 170));
});
