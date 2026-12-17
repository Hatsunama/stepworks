import test from "node:test";
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { createTadpoleArt } from "../src/art/tadpole.ts";
import { MotionField } from "../src/engine/motion.ts";
import { createTadpoles } from "../src/games/shapes.ts";
import type { Frame } from "../src/games/types.ts";

type Command = [string, ...number[]];

function traceCanvas() {
  const commands: Command[] = [];
  const methods = {
    createLinearGradient(...args: number[]) {
      commands.push(["linearGradient", ...args]);
      return { addColorStop() {} };
    },
    createRadialGradient(...args: number[]) {
      commands.push(["radialGradient", ...args]);
      return { addColorStop() {} };
    },
  };
  const context = new Proxy(methods, {
    get(target, property) {
      return Reflect.get(target, property) ?? ((...args: number[]) => {
        commands.push([String(property), ...args]);
      });
    },
  }) as unknown as CanvasRenderingContext2D;
  return { context, commands };
}

function withSeed(run: (randomCalls: () => number) => void) {
  const originalRandom = Math.random;
  let seed = 20261130;
  let count = 0;
  Math.random = () => {
    count++;
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 0x100000000;
  };
  try {
    run(() => count);
  } finally {
    Math.random = originalRandom;
  }
}

function frame(w: number, h: number): Frame {
  return {
    w, h, dt: 1 / 60, time: 0, motion: new MotionField(),
    audio: {} as Frame["audio"],
  };
}

function centers(game: ReturnType<typeof createTadpoles>, stage: Frame) {
  const { context, commands } = traceCanvas();
  game.draw(context, stage);
  // The legacy canvas draws a radius-five circle in stage coordinates.
  // The illustrated body is an ellipse in its own local coordinate system.
  const moves: number[][] = [];
  let translated: number[] = [];
  for (const [name, x, y, major, minor] of commands) {
    if (name === "translate") translated = [x, y];
    if (name === "arc" && major === 5) moves.push([x, y]);
    if (name === "ellipse" && x === 0 && y === 0 && major === 5 && minor === 3.7) {
      moves.push(translated);
    }
  }
  assert.equal(moves.length, 22);
  return moves.map(point => point.map(value => Number(value.toFixed(8))));
}

test("Tadpole Dish preserves seeded positions through flee, impulse, edge reflection and resize", () => {
  withSeed(randomCalls => {
    const game = createTadpoles();
    const stage = frame(200, 160);
    game.init(stage.w, stage.h);
    assert.equal(randomCalls(), 110);
    assert.equal(game.hud(), "school 22");
    const snapshots = [centers(game, stage)];
    assert.deepEqual(centers(game, stage), snapshots[0]);
    stage.motion.blobs = [{ id: 1, x: 90, y: 80, radius: 65, vx: 0, vy: 0 }];
    stage.motion.impulse = () => ({ x: 1, y: -0.3, power: 1 });
    for (let step = 0; step < 25; step++) {
      stage.dt = step % 2 === 0 ? 1 / 60 : 0.09;
      stage.time += stage.dt;
      game.update(stage);
      if (step === 0 || step === 7 || step === 24) snapshots.push(centers(game, stage));
    }
    game.resize(stage.w, stage.h);
    assert.equal(randomCalls(), 110);
    assert.deepEqual(centers(game, stage), snapshots.at(-1));
    stage.w = 400;
    stage.h = 720;
    game.resize(stage.w, stage.h);
    assert.equal(randomCalls(), 220);
    snapshots.push(centers(game, stage));
    const hash = createHash("sha256").update(JSON.stringify(snapshots)).digest("hex");
    assert.equal(hash, "52bffab8f7a9acb6d03e433504fec5bcea0eec120531358c0bf77833b7fdf2bf");
  });
});

test("Tadpole Dish renders a layered pool at the motion boundary and draws one articulated tail per creature", () => {
  withSeed(randomCalls => {
    const game = createTadpoles();
    const stage = frame(400, 720);
    game.init(stage.w, stage.h);
    const { context, commands } = traceCanvas();
    game.draw(context, stage);
    const pond = commands.find(([name, x, y, rx, ry]) =>
      name === "ellipse" && x === stage.w * 0.5 && y === stage.h * 0.5
        && rx === stage.w * 0.42 && ry === stage.h * 0.38);
    assert.ok(pond, "the water silhouette must match the simulation boundary");
    for (const method of ["linearGradient", "radialGradient", "clip"]) {
      assert.ok(commands.some(([name]) => name === method), `missing layered water operation ${method}`);
    }
    const creatureCenters = centers(game, stage);
    const rotations = commands.flatMap(([name], index) => name === "rotate" ? [index] : []);
    const articulatedTails = rotations.filter(index => {
      const end = commands.findIndex(([name], next) => next > index && name === "restore");
      const creature = commands.slice(index, end);
      const hasBody = creature.some(([name, x, y, rx, ry]) =>
        name === "ellipse" && x === 0 && y === 0 && rx === 5 && ry === 3.7);
      return hasBody && creature.filter(([name]) => name === "bezierCurveTo").length >= 3;
    });
    assert.equal(articulatedTails.length, creatureCenters.length, "all tadpoles need curved tail membranes");
    assert.equal(randomCalls(), 110, "art draws must not consume the simulation's random stream");
    commands.length = 0;
    game.draw(context, stage);
    assert.equal(randomCalls(), 110);
    assert.deepEqual(centers(game, stage), creatureCenters);
  });
});

test("Pond art reuses the static backdrop, rebuilds it on resize and accepts immutable poses", () => {
  const previousDocument = globalThis.document;
  const backdrops: ReturnType<typeof traceCanvas>[] = [];
  globalThis.document = {
    createElement(tag: string) {
      assert.equal(tag, "canvas");
      const backdrop = traceCanvas();
      backdrops.push(backdrop);
      return { getContext: () => backdrop.context };
    },
  } as unknown as Document;

  try {
    const art = createTadpoleArt();
    const stages = traceCanvas();
    const poses = Object.freeze([Object.freeze({ x: 70, y: 150, vx: 83, vy: 15, tail: 1.2 })]);
    art.draw(stages.context, 390, 700, poses, 0);
    art.draw(stages.context, 390, 700, poses, 2);
    assert.equal(backdrops.length, 1);
    assert.equal(stages.commands.filter(([name]) => name === "drawImage").length, 2);
    assert.deepEqual(stages.commands.filter(([name]) => name === "translate"), [
      ["translate", 70, 150], ["translate", 70, 150],
    ]);

    art.draw(stages.context, 700, 390, poses, 2);
    assert.equal(backdrops.length, 2);
    const [first, second] = backdrops.map(({ commands }) =>
      commands.find(([name, x, y]) => name === "ellipse" && (x === 195 || x === 350) && (y === 195 || y === 350)));
    assert.notDeepEqual(first, second);
  } finally {
    globalThis.document = previousDocument;
  }
});