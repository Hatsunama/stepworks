import assert from "node:assert/strict";
import { Fluid } from "../src/engine/fluid.ts";

function sumDens(f: Fluid): number {
  let s = 0;
  for (let i = 0; i < f.dens.length; i++) s += f.dens[i];
  return s;
}

function hasNaN(arr: Float32Array): boolean {
  for (let i = 0; i < arr.length; i++) {
    if (Number.isNaN(arr[i])) return true;
  }
  return false;
}

{
  const f = new Fluid(16, 12);
  f.splat(0.5, 0.5, 10, 0, 1);
  assert.ok(sumDens(f) > 0, "splat should add density");
}

{
  const f = new Fluid(16, 12);
  f.splat(0.5, 0.5, 10, 0, 1);
  f.step(0.016);
  assert.ok(!hasNaN(f.dens), "dens has NaN");
  assert.ok(!hasNaN(f.vx), "vx has NaN");
  assert.ok(!hasNaN(f.vy), "vy has NaN");
}

{
  const f = new Fluid(16, 12);
  f.fill(1);
  const before = sumDens(f);
  f.splat(0.5, 0.5, 0, 0, -1.5);
  assert.ok(sumDens(f) < before, "negative splat should reduce total density");
}

console.log("fluid.test.ts: all passed");