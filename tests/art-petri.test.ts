import assert from "node:assert/strict";
import test from "node:test";
import { MotionField } from "../src/engine/motion.ts";
import { createPetri } from "../src/games/petri.ts";
import type { Frame } from "../src/games/types.ts";

function setup(w = 960, h = 540) {
  const game = createPetri();
  const frame: Frame = { w, h, dt: 1 / 60, time: 0, motion: new MotionField(), audio: {} as Frame["audio"] };
  game.init(w, h);
  return { game, frame };
}

type Command = { op: string; values: unknown[]; alpha: number };

function capture(game: ReturnType<typeof createPetri>, frame: Frame) {
  const commands: Command[] = [];
  const state = { globalAlpha: 1 };
  const ctx = new Proxy(state, {
    get(target, key) {
      return Reflect.get(target, key) ?? ((...values: unknown[]) => {
        commands.push({ op: String(key), values, alpha: target.globalAlpha });
        if (String(key).includes("Gradient")) return { addColorStop() {} };
      });
    },
  });
  game.draw(ctx as unknown as CanvasRenderingContext2D, frame);
  return commands;
}

test("Petri draws both scoring mouths through the full 72px opening on wide and portrait surfaces", () => {
  for (const [w, h] of [[960, 540], [390, 740]]) {
    const { game, frame } = setup(w, h);
    const commands = capture(game, frame);
    for (const x of [w * 0.04, w * 0.96]) {
      for (const y of [h * 0.52 - 36, h * 0.52 + 36]) {
        assert.ok(commands.some(({ op, values: [cx, cy] }) =>
          op === "arc" && Math.abs(Number(cx) - x) < 0.01 && Math.abs(Number(cy) - y) < 0.01),
          `Missing goal post at (${x}, ${y}) on ${w}×${h}`);
      }
    }
  }
});

test("Petri shows contact through unfilled rings and keeps the puck at radius 14", () => {
  const { game, frame } = setup();
  const x = frame.w * 0.5;
  const y = frame.h * 0.52;
  frame.motion.blobs = [{ id: 1, x, y, radius: 30, vx: 100, vy: 0 }];
  const commands = capture(game, frame);
  const puck = commands.findIndex(({ op, values }) =>
    op === "arc" && values[0] === x && values[1] === y && values[2] === 14);
  assert.ok(puck >= 0);
  const contact = commands.findIndex(({ op, values }) =>
    op === "arc" && values[0] === x && values[1] === y && Number(values[2]) > 21);
  assert.ok(contact >= 0 && contact < puck, "Player contact should be drawn below the puck");
  const ink = commands.slice(contact + 1).find(({ op }) => op === "fill" || op === "stroke");
  assert.equal(ink?.op, "stroke");
});

test("Petri emits goal feedback only after a real goal and clears it when resized", () => {
  const { game, frame } = setup();
  const labels = () => capture(game, frame).filter(({ op }) => op === "fillText").map(({ values }) => values[0]);
  assert.ok(!labels().includes("EAST GOAL"));
  frame.motion.impulse = () => ({ x: 1, y: 0, power: 1 });
  for (let i = 0; i < 150 && game.hud() === "West 0 — East 0"; i++) {
    frame.time += frame.dt;
    game.update(frame);
  }
  assert.equal(game.hud(), "West 0 — East 1");
  assert.ok(labels().includes("EAST GOAL"));
  game.resize(frame.w - 1, frame.h);
  assert.ok(!labels().includes("EAST GOAL"));
});

test("Petri drawing does not consume serve randomness, invoke the impulse or change the scoreboard", () => {
  const { game, frame } = setup();
  const random = Math.random;
  Math.random = () => { throw new Error("Draw consulted serve randomness"); };
  frame.motion.impulse = () => { throw new Error("Draw invoked game impulse"); };
  try {
    const first = capture(game, frame);
    assert.deepEqual(capture(game, frame), first);
    assert.equal(game.hud(), "West 0 — East 0");
  } finally {
    Math.random = random;
  }
});

test("Petri preserves serve randomness and the two-second freeze when a side reaches five", () => {
  const random = Math.random;
  let calls = 0;
  Math.random = () => {
    calls++;
    return 0.5;
  };
  try {
    const { game, frame } = setup();
    frame.dt = 0.05;
    frame.motion.impulse = () => ({ x: 1, y: 0, power: 1 });
    const label = (word: string) => capture(game, frame).some(({ op, values }) => op === "fillText" && values[0] === word);
    const step = () => {
      frame.time += frame.dt;
      game.update(frame);
    };
    assert.equal(calls, 2);
    for (let i = 0; i < 300 && game.hud() !== "West 0 — East 5"; i++) step();
    assert.equal(game.hud(), "West 0 — East 5");
    assert.equal(calls, 14);
    assert.ok(label("EAST WINS"));
    for (let i = 0; i < 39; i++) step();
    assert.equal(game.hud(), "West 0 — East 5");
    assert.ok(label("EAST WINS"));
    for (let i = 0; i < 2; i++) step();
    assert.equal(game.hud(), "West 0 — East 0");
    assert.ok(!label("EAST WINS"));
    assert.equal(calls, 14);
  } finally {
    Math.random = random;
  }
});

test("Petri keeps static contacts and both piece modes when reduced motion is requested", (t) => {
  const preference = { matches: true };
  const desc = Object.getOwnPropertyDescriptor(globalThis, "matchMedia");
  Object.defineProperty(globalThis, "matchMedia", { configurable: true, value: () => preference });
  t.after(() => {
    if (desc) Object.defineProperty(globalThis, "matchMedia", desc);
    else Reflect.deleteProperty(globalThis, "matchMedia");
  });
  const { game, frame } = setup();
  frame.motion.blobs = [{ id: 1, x: 22, y: 82, radius: 30, vx: 0, vy: 0 }];
  frame.motion.pressedIds.add(1);
  game.update(frame);
  const first = capture(game, frame);
  frame.time += 0.5;
  assert.deepEqual(first, capture(game, frame), "Reduced-motion art should settle when physical state is unchanged");
  assert.ok(first.some(({ op, values }) => op === "fillText" && values[0] === "cell"));
  assert.ok(first.some(({ op, values }) => op === "arc" && values[2] === 14));
  preference.matches = false;
  assert.notDeepEqual(capture(game, frame), first);
});
