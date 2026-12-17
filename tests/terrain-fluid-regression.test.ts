import assert from "node:assert/strict";
import { test } from "node:test";
import { palette } from "../src/engine/draw.ts";
import { Fluid } from "../src/engine/fluid.ts";
import { MotionField } from "../src/engine/motion.ts";
import {
  createMarbleOrgan,
  createQuietHunt,
  createSplitLaw,
  createSporePlot,
  createTapeGhost,
} from "../src/games/originalsA.ts";
import type { Frame, Game } from "../src/games/types.ts";

function setup(game: Game, w: number, h: number) {
  game.init(w, h);
  const notes: number[] = [];
  const motion = new MotionField();
  const frame: Frame = {
    w, h, dt: 0.05, time: 0, motion,
    audio: { note: (pitch: number) => notes.push(pitch) } as Frame["audio"],
  };
  return { frame, motion, notes };
}

function render(game: Game, frame: Frame) {
  const circles: { x: number; y: number; r: number }[] = [];
  const walls: number[][] = [];
  const rectangles: { x: number; y: number; alpha: number; color: string }[] = [];
  let path: number[][] = [];
  let origin: [number, number] | null = null;
  let cursor: [number, number] | null = null;
  const colonies: { x: number; y: number; alpha: number }[] = [];
  const colors = new Set(["#a7c98b","#b8ce89","#86b79c","#b4b980"]);
  const stack: {fillStyle: unknown;strokeStyle:string;globalAlpha:number;lineWidth:number}[]=[];
  const state = {
    fillStyle: "" as unknown,
    strokeStyle: "",
    lineWidth: 1,
    globalAlpha: 1,
    save(){stack.push({fillStyle:this.fillStyle,strokeStyle:this.strokeStyle,globalAlpha:this.globalAlpha,lineWidth:this.lineWidth})},
    restore(){Object.assign(this,stack.pop())},
    createLinearGradient(){return {addColorStop(){}}},
    createRadialGradient(){return {addColorStop(){}}},
    beginPath() { path = []; origin = null; cursor = null; },
    fill() {
      if (origin && colors.has(String(this.fillStyle))) {
        colonies.push({ x: origin[0], y: origin[1], alpha: this.globalAlpha });
      }
    },
    stroke(){
      if((this.strokeStyle==="#e5ad8c"&&this.lineWidth===8)||(this.strokeStyle===palette.paper&&this.lineWidth===8)){
        for(const segment of path)walls.push(segment);
      }
    },
    arc(x:number,y:number,r:number){circles.push({x,y,r})},
    moveTo(x: number, y: number) {
      cursor = [x, y];
      origin ??= cursor;
    },
    lineTo(x: number, y: number) {
      if (cursor) path.push([...cursor, x, y]);
      cursor = [x, y];
    },
    quadraticCurveTo(_cx: number, _cy: number, x: number, y: number) { cursor = [x, y]; },
    bezierCurveTo(_cx: number, _cy: number, _dx: number, _dy: number, x: number, y: number) { cursor = [x, y]; },
    fillRect(x:number,y:number){rectangles.push({x,y,alpha:this.globalAlpha,color:this.fillStyle as string})},
  };
  const ctx=new Proxy(state,{get:(t,k)=>Reflect.get(t,k)??(()=>{})});
  game.draw(ctx as unknown as CanvasRenderingContext2D, frame);
  return { circles, walls, rectangles, colonies };
}

test("fluid transports velocity after diffusion", () => {
  const fluid = new Fluid(7, 7);
  const center = 3 * fluid.w + 3;
  fluid.vx[center] = 50;
  fluid.step(1 / 60, { decay: 0 });
  assert.ok(fluid.vx[center] > 0 && fluid.vx[center] < 40, "diffusion reduces the spike");
  assert.ok(fluid.vx[center - 1] > 1, "diffusion gives momentum to the neighbor");
  assert.ok(fluid.vx.every(Number.isFinite) && fluid.vy.every(Number.isFinite));
});

test("fluid backtraces sample the correct edges and corners outside the grid", () => {
  const fluid = new Fluid(8, 8);
  for (const direction of [-1, 1]) {
    for (let i = 0; i < fluid.dens.length; i++) {
      fluid.dens[i] = (i + 1) / 64;
    }
    fluid.vx.fill(direction * 60);
    fluid.vy.fill(direction * 60);
    fluid.step(0.5, { decay: 0 });
    assert.ok(fluid.dens.every((density) => density === (direction === -1 ? 1 : 1 / 64)));
    assert.ok(fluid.vx.every((speed) => speed === direction * 60));
    assert.ok(fluid.vy.every((speed) => speed === direction * 60));
  }
});

for (const [w, description] of [[1280, "within a large cell"], [360, "across a cell boundary"]] as const) {
  test(`Marble Organ rolls down a slope ${description}`, () => {
    const game = createMarbleOrgan();
    const h = 720;
    const { frame, motion, notes } = setup(game, w, h);
    motion.blobs = [{ id: 1, x: 6.5 * w / 24, y: 4.5 * h / 16, vx: 0, vy: 0, radius: 0 }];
    const x0 = render(game, frame).circles.find(c=>c.r===10)!.x;
    game.update(frame);
    const x1 = render(game, frame).circles.find(c=>c.r===10)!.x;
    assert.ok(x1 > x0, `expected motion away from the left mound, got ${x1 - x0}px`);
    assert.equal(notes.length, 1);
    assert.ok(Number.isFinite(notes[0]));
  });
}

test("Marble Organ terrain relaxes after saturation and responds to new input", () => {
  const game = createMarbleOrgan();
  const { frame, motion } = setup(game, 480, 320);
  const heightAt = (x: number, y: number) =>
    render(game, frame).rectangles.find((rect, index) => index > 0 && rect.x === x && rect.y === y)!.alpha;
  motion.blobs = Array.from({ length: 24 * 16 }, (_, i) => ({
    id: i, x: (i % 24 + 0.5) * 20, y: (Math.floor(i / 24) + 0.5) * 20,
    vx: 0, vy: 0, radius: 0,
  }));
  for (let i = 0; i < 8; i++) game.update(frame);
  assert.ok(heightAt(100, 100) > 0.9);
  motion.blobs = [];
  for (let i = 0; i < 60; i++) game.update(frame);
  const relaxed = heightAt(100, 100);
  assert.ok(relaxed < 0.8, `terrain alpha remained ${relaxed}`);
  motion.blobs = [{ id: 1, x: 110, y: 110, vx: 0, vy: 0, radius: 0 }];
  for (let i = 0; i < 3; i++) game.update(frame);
  assert.ok(heightAt(100, 100) > relaxed + 0.08);
});

test("Split Law hides the ball during the goal pause and resumes play afterward", () => {
  const game = createSplitLaw();
  const { frame, motion } = setup(game, 300, 180);
  motion.impulse = () => ({ x: 1, y: 0, power: 1 });
  for (let i = 0; i < 30 && game.hud() === "L 0 · R 0"; i++) game.update(frame);
  assert.equal(game.hud(), "L 0 · R 1");
  const ball = () => render(game, frame).circles.find((circle) => circle.r === 11);
  assert.equal(ball(), undefined);
  for (let i = 0; i < 7; i++) game.update(frame);
  assert.equal(ball(), undefined);
  assert.equal(game.hud(), "L 0 · R 1");
  game.update(frame);
  assert.deepEqual(ball(), { x: 150, y: 90, r: 11 }, "ball returns after 0.4 seconds");
  game.update(frame);
  assert.notDeepEqual(ball(), { x: 150, y: 90, r: 11 }, "play resumes on the next update");
});

test("Quiet Hunt reaches the seed despite stationary heat, which still buys time", () => {
  function firstLoss(heated: boolean) {
    const game = createQuietHunt();
    const { frame, motion } = setup(game, 480, 320);
    for (let i = 0; i < 30 * 20; i++) {
      motion.begin(heated ? [{ id: 1, x: 240, y: 160, down: true }] : [], []);
      motion.step(frame.dt, frame.w, frame.h);
      frame.time = motion.time;
      game.update(frame);
      if (frame.time > 2 && game.hud() === "survival 0.0s") return frame.time;
    }
    return Infinity;
  }
  const dark = firstLoss(false);
  const heated = firstLoss(true);
  assert.ok(Number.isFinite(dark) && Number.isFinite(heated), `loss times: ${dark}, ${heated}`);
  assert.ok(heated > dark + 0.5, "heat still prolongs survival");
});

test("Spore Plot retains a turn through a long stop without repeatedly pruning", () => {
  const game = createSporePlot();
  const { frame, motion } = setup(game, 400, 280);
  const plantAt = (x: number) => {
    motion.blobs = [{ id: 1, x, y: 5, vx: 0, vy: 0, radius: 10 }];
    game.update(frame);
  };
  const planted = (x: number) => render(game, frame).colonies.some((cell) =>
    Math.abs(cell.x - (x - .8)) < .001 && Math.abs(cell.y - 4.632) < .001 && cell.alpha === 1);
  plantAt(65);
  for (let i = 0; i < 2000; i++) plantAt(55);
  assert.ok(planted(50));
  plantAt(65);
  assert.equal(planted(50), false, "returning toward the previous cell prunes the turn");
  plantAt(55);
  assert.ok(planted(50), "later visits can replant a pruned cell");
});

test("Tape Ghost draws only continuous paths for each trail owner", () => {
  const game = createTapeGhost();
  const { frame, motion } = setup(game, 480, 320);
  motion.time = 4;
  motion.trail = [
    { id: 1, t: 1, x: 20, y: 20 },
    { id: 2, t: 1, x: 200, y: 200 },
    { id: 1, t: 1.03, x: 30, y: 20 },
    { id: 2, t: 1.03, x: 210, y: 200 },
    { id: 1, t: 2, x: 100, y: 100 },
    { id: 1, t: 2.03, x: 110, y: 100 },
    { id: 3, t: 3, x: 20, y: 40 },
    { id: 3, t: 3, x: 200, y: 220, source: "camera" },
    { id: 3, t: 3.03, x: 30, y: 40, source: "pointer" },
    { id: 3, t: 3.03, x: 210, y: 220, source: "camera" },
    { id: 3, t: 3.06, x: 210, y: 220, source: "camera" },
    { id: 3, t: 3.9, x: 220, y: 220, source: "camera" },
  ];
  assert.deepEqual(render(game, frame).walls, [
    [20, 20, 30, 20],
    [200, 200, 210, 200],
    [100, 100, 110, 100],
    [20, 40, 30, 40],
    [200, 220, 210, 220],
  ]);
});

for (const [name, create, radius, initialX, expectedDelta] of [
  ["Tape Ghost", createTapeGhost, 10, 640, 122.488],
  ["Split Law", createSplitLaw, 11, 640, 139.524],
  ["Marble Organ", createMarbleOrgan, 10, 384, 45.445],
] as const) {
  test(`${name} applies comparable impulse over equal durations at different frame rates`, (t) => {
    t.mock.method(Math, "random", () => 0.75);
    const xAt = (fps: number) => {
      const game = create();
      const { frame, motion } = setup(game, 1280, 720);
      frame.dt = 1 / fps;
      motion.impulse = () => ({ x: 0.12, y: 0, power: 0.12 });
      for (let i = 0; i < fps / 2; i++) game.update(frame);
      return render(game, frame).circles.find((circle) => circle.r === radius)!.x;
    };
    const baseline = xAt(60) - initialX;
    assert.ok(Math.abs(baseline - expectedDelta) < 0.01, `60 Hz displacement was ${baseline}`);
    for (const fps of [30, 120]) {
      const delta = xAt(fps) - initialX;
      assert.ok(Math.abs(delta - baseline) < 10, `${fps} Hz displacement ${delta} vs. ${baseline} at 60 Hz`);
    }
  });
}
