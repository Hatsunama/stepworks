import assert from "node:assert/strict";
import test, { type TestContext } from "node:test";
import { RoomCamera } from "../src/engine/camera.ts";
import { MotionField } from "../src/engine/motion.ts";
import { createStepSoup } from "../src/games/floorfx.ts";
import { createPocketWells } from "../src/games/originalsB.ts";
import type { Frame } from "../src/games/types.ts";

function deferred<T>() {
  let resolve!: (value: T) => void;
  const promise = new Promise<T>((done) => { resolve = done; });
  return { promise, resolve };
}

function mockStream() {
  const calls = { stop: 0 };
  const stream = { getTracks: () => [{ stop: () => { calls.stop++; } }] } as unknown as MediaStream;
  return { stream, calls };
}

function mockCamera(t: TestContext, acquire: () => Promise<MediaStream>, play = async () => {}) {
  const navigatorDescriptor = Object.getOwnPropertyDescriptor(globalThis, "navigator")!;
  const documentDescriptor = Object.getOwnPropertyDescriptor(globalThis, "document");
  let data = new Uint8ClampedArray(96 * 54 * 4);
  const video = { readyState: 2, play, pause() {}, srcObject: null };
  Object.defineProperty(globalThis, "navigator", {
    configurable: true, value: { mediaDevices: { getUserMedia: acquire } },
  });
  Object.defineProperty(globalThis, "document", {
    configurable: true,
    value: {
      createElement: (tag: string) => tag === "video" ? video : {
        getContext: () => ({ drawImage() {}, getImageData: () => ({ data }) }),
      },
    },
  });
  t.after(() => {
    Object.defineProperty(globalThis, "navigator", navigatorDescriptor);
    if (documentDescriptor) Object.defineProperty(globalThis, "document", documentDescriptor);
    else Reflect.deleteProperty(globalThis, "document");
  });
  return {
    video,
    cells(...cells: Array<[number, number]>) {
      data = new Uint8ClampedArray(96 * 54 * 4);
      for (const [cx, cy] of cells) {
        for (let y = cy * 6; y < (cy + 1) * 6; y++) {
          for (let x = cx * 6; x < (cx + 1) * 6; x++) {
            const p = (y * 96 + x) * 4;
            data[p] = data[p + 1] = data[p + 2] = 255;
          }
        }
      }
    },
  };
}

test("a stream resolved after stop is stopped immediately", async (t) => {
  const request = deferred<MediaStream>();
  const { stream, calls } = mockStream();
  mockCamera(t, () => request.promise);
  const camera = new RoomCamera();
  const start = camera.start();
  camera.stop();
  request.resolve(stream);
  await start;
  assert.equal(calls.stop, 1);
  assert.equal(camera.status, "off");
});

test("concurrent starts share a single stream request", async (t) => {
  const streams = [mockStream(), mockStream()];
  let requests = 0;
  mockCamera(t, async () => streams[requests++].stream);
  const camera = new RoomCamera();
  await Promise.all([camera.start(), camera.start()]);
  camera.stop();
  assert.equal(requests, 1);
  assert.deepEqual(streams.map(({ calls }) => calls.stop), [1, 0]);
});

test("play rejection detaches video and stops acquired tracks before reporting failure", async (t) => {
  const { stream, calls } = mockStream();
  const { video } = mockCamera(t, async () => stream, async () => {
    throw new Error("playback blocked");
  });
  const camera = new RoomCamera();
  await camera.start();
  assert.equal(camera.status, "denied");
  assert.equal(calls.stop, 1);
  assert.equal(video.srcObject, null);
});

test("a removed camera blob cannot lend its ID or velocity to another blob", async (t) => {
  const { stream } = mockStream();
  const fake = mockCamera(t, async () => stream);
  const camera = new RoomCamera();
  await camera.start();
  camera.accumulate();
  camera.commitBaseline();
  fake.cells([1, 2], [12, 5]);
  const [left, right] = camera.sample(150, 80);
  fake.cells([11, 5]);
  const [remaining] = camera.sample(150, 80, 0.05);
  assert.notEqual(left.id, right.id);
  assert.equal(remaining.id, right.id);
  assert.equal(remaining.vx, 200);
  assert.equal(remaining.vy, 0);
  assert.equal(remaining.source, "camera");
});

test("camera occupancy remains in the field while static input stops contributing trails and idle activity", () => {
  const motion = new MotionField();
  for (let i = 0; i < 60; i++) {
    motion.begin([], [{ source: "camera", id: 10000, x: 80, y: 45, vx: 0, vy: 0, radius: 8 }]);
    motion.step(1 / 60, 160, 90);
  }
  assert.equal(motion.blobs.length, 1);
  assert.ok(motion.maxHeat() > 0);
  assert.equal(motion.trail.length, 0);
  assert.ok(motion.idleFor > 0.99);
});

test("pointer source and transition ownership do not depend on browser ID", () => {
  const motion = new MotionField();
  const highId = { id: 20000, x: 80, y: 45, down: false };
  const pressed = { id: 1, x: 80, y: 45, down: true };
  motion.begin([highId, pressed], []);
  motion.step(1 / 60, 160, 90);
  assert.equal(motion.blobs[0].source, "pointer");
  assert.equal(motion.trail.length, 0);
  assert.deepEqual(motion.pressedIds, new Set([1]));
  assert.equal(motion.pressed, true);
  motion.begin([highId], []);
  assert.deepEqual(motion.pressedIds, new Set());
  assert.deepEqual(motion.releasedIds, new Set([1]));
  assert.equal(motion.released, true);
});

test("heat keeps the 60 Hz strength across refresh rates", () => {
  const heatAfterOneSecond = (hz: number) => {
    const motion = new MotionField();
    for (let i = 0; i < hz; i++) {
      motion.begin([{ id: 3, x: 80, y: 45, down: true }], []);
      motion.step(1 / hz, 160, 90);
    }
    return motion.maxHeat();
  };
  const reference = heatAfterOneSecond(60);
  assert.ok(Math.abs(reference - 36.5343) < 0.001);
  for (const hz of [30, 144]) assert.ok(Math.abs(heatAfterOneSecond(hz) - reference) < 0.001);
});

function replay(hz: number, game = createStepSoup()) {
  const motion = new MotionField();
  const elapsed = 1 / hz;
  const dt = Math.min(elapsed, 0.05);
  game.init(600, 400);
  return {
    tick(...args: Parameters<MotionField["begin"]>) {
      motion.begin(...args);
      motion.step(dt, 600, 400, elapsed);
      game.update({ w: 600, h: 400, time: motion.time, dt, motion, audio: {} as Frame["audio"] });
      return motion.blobs[0];
    },
    hud: game.hud,
  };
}

async function timedCamera(t: TestContext) {
  const fake = mockCamera(t, async () => mockStream().stream);
  const video = Object.assign(fake.video, { currentTime: 0 });
  const camera = new RoomCamera();
  t.after(() => camera.stop());
  await camera.start();
  camera.accumulate();
  assert.ok(camera.commitBaseline());
  return { camera, video, cells: fake.cells };
}

for (const hz of [30, 60, 90, 120]) {
  test(`30 Hz camera movement at ${hz} Hz retains source velocity and print count`, async (t) => {
    const { camera, video, cells } = await timedCamera(t);
    const sim = replay(hz);
    const speeds = [];
    for (let i = 0; i < hz; i++) {
      const frame = Math.floor(i * 30 / hz);
      video.currentTime = (frame + 1) / 30;
      cells([5 + frame % 2, 3]);
      const b = sim.tick([], camera.sample(600, 400, 1 / hz));
      if (b.vx) speeds.push(Math.round(Math.abs(b.vx)));
    }
    assert.equal(sim.hud(), "prints 58");
    assert.deepEqual(speeds, Array(29).fill(1200));
  });
}

test("60 Hz pointer on a 120 Hz display retains velocity and print count", () => {
  const sim = replay(120);
  const speeds = [];
  for (let i = 0; i < 120; i++) {
    const x = Math.floor(i / 2);
    const b = sim.tick([{ id: 2, down: true, x, y: 5 }], []);
    if (b.vx) speeds.push(Math.round(b.vx));
  }
  assert.equal(sim.hud(), "prints 59");
  assert.deepEqual(speeds, Array(59).fill(60));
});

test("missing frames break camera identity before tracking resumes", async (t) => {
  const { camera, video, cells } = await timedCamera(t);
  video.currentTime++;
  cells([5, 3]);
  const [first] = camera.sample(600, 400);
  video.readyState = 1;
  assert.deepEqual(camera.sample(600, 400, 5), []);
  video.readyState = 2;
  video.currentTime += 1 / 30;
  cells([6, 3]);
  const [next] = camera.sample(600, 400);
  assert.notEqual(first.id, next.id);
  assert.equal(next.vx, 0);
});

test("Pocket Wells rejects a frozen image but accepts a stationary live camera", async (t) => {
  const { camera, video, cells } = await timedCamera(t);
  const sim = replay(120, createPocketWells());
  video.currentTime++;
  cells([5, 3]);
  for (let i = 0; i < 120; i++) sim.tick([], camera.sample(600, 400, 1 / 120));
  assert.match(sim.hud(), /wells 0$/);
  for (let i = 0; i < 120; i++) {
    if (i % 4 === 0) video.currentTime += 1 / 30;
    sim.tick([], camera.sample(600, 400, 1 / 120));
  }
  assert.match(sim.hud(), /wells 1$/);
});

test("termination during calibration and play supports retry and ignores stale events", async (t) => {
  function source() {
    const track = Object.assign(new EventTarget(), { stop() {}, readyState: "live" });
    const stream = Object.assign(new EventTarget(), { active: true, getTracks: () => [track] });
    return { stream, track };
  }
  const [a, b, c] = [source(), source(), source()];
  const queue = [a, b, c];
  mockCamera(t, async () => queue.shift()!.stream as unknown as MediaStream);
  const camera = new RoomCamera();
  let failures = 0;
  const retry = () => camera.start(() => { failures++; });
  await retry();
  camera.accumulate();
  a.track.dispatchEvent(new Event("ended"));
  assert.equal(camera.status, "off");
  await retry();
  a.stream.dispatchEvent(new Event("inactive"));
  assert.equal(camera.status, "live");
  camera.accumulate();
  assert.ok(camera.commitBaseline());
  b.stream.active = false;
  assert.deepEqual(camera.sample(600, 400), []);
  assert.equal(camera.status, "off");
  await retry();
  camera.stop();
  c.track.dispatchEvent(new Event("ended"));
  assert.equal(failures, 2);
});

test("presented frame timestamps govern occupancy even when the playback clock advances", async (t) => {
  const fake = mockCamera(t, async () => mockStream().stream);
  let present!: VideoFrameRequestCallback;
  const video = Object.assign(fake.video, {
    currentTime: 0,
    requestVideoFrameCallback(cb: VideoFrameRequestCallback) { present = cb; return 1; },
  });
  const camera = new RoomCamera();
  t.after(() => camera.stop());
  await camera.start();
  const emit = (mediaTime: number) => present(0, { mediaTime } as VideoFrameCallbackMetadata);
  emit(0);
  camera.accumulate();
  assert.ok(camera.commitBaseline());
  fake.cells([5, 3]);
  emit(1 / 30);
  const [first] = camera.sample(600, 400);
  fake.cells([6, 3]);
  video.currentTime += 0.01;
  assert.equal(camera.sample(600, 400)[0].x, first.x);
  emit(2 / 30);
  assert.equal(camera.sample(600, 400)[0].vx, -1200);
  assert.deepEqual(camera.sample(600, 400, 0.5), []);
  emit(3 / 30);
  const [next] = camera.sample(600, 400);
  assert.notEqual(next.id, first.id);
  assert.equal(next.vx, 0);
});

test("pointer event time overrides render jitter and a pause clears fractional credit", () => {
  const sim = replay(120);
  const move = (x: number, timeStamp: number) => sim.tick([{ id: 2, down: true, x, y: 0, timeStamp }], []);
  move(0, 0);
  assert.equal(move(1, 10).vx, 100);
  for (let i = 0; i < 120; i++) move(1, 10);
  assert.equal(move(2, 1010).vx, 120);
  assert.equal(sim.hud(), "prints 0");
  move(3, 1020);
  assert.equal(sim.hud(), "prints 1");
});

for (const hz of [30, 60, 90, 120, 144]) {
  test(`15 Hz movement at ${hz} Hz retains input time`, async (t) => {
    const { camera, video, cells } = await timedCamera(t);
    const touch = replay(hz), room = replay(hz);
    const speeds = [];
    for (let i = 0; i < hz; i++) {
      const f = Math.floor(i * 15 / hz);
      const b = touch.tick([{id: 1, down: true, x: 30 + f * 20, y: 20, timeStamp: f * 1000 / 15}], []);
      if (b.vx) speeds.push(Math.round(b.vx));
      video.currentTime = (f + 1) / 15;
      cells([5 + f % 2, 3]);
      room.tick([], camera.sample(600, 400, 1 / hz));
    }
    assert.deepEqual([touch.hud(), room.hud()], ["prints 56", "prints 56"]);
    assert.deepEqual(speeds, Array(14).fill(300));
  });
}

test("Step Soup ages all 30 pointers in real time at 12 Hz despite capped game steps", () => {
  const sim = replay(12);
  const tick = (frame: number) => sim.tick(Array.from({ length: 30 }, (_, id) => ({
    id, down: true, x: 8 * frame, y: 10 * id, timeStamp: frame * 1000 / 12,
  })), []);

  tick(0);
  for (let i = 1; i <= 12; i++) tick(i);
  assert.equal(sim.hud(), "prints 1800");
  for (let i = 13; i <= 60; i++) tick(i);
  // Each tick adds five prints per pointer. At 0.25 fade/s, 47 ticks survive above 0.02.
  assert.equal(sim.hud(), "prints 7050");
  for (let i = 0; i < 48; i++) tick(60);
  assert.equal(sim.hud(), "prints 0");
});
