import test from "node:test";
import assert from "node:assert/strict";
import {Fluid} from "../src/engine/fluid.ts";
test("fluid diffusion advances by elapsed time at 30, 60 and 144 Hz",()=>{
 const solve=(hz:number)=>{const f=new Fluid(16,12);f.vx[6*16+8]=0.1;for(let i=0;i<hz;i++)f.step(1/hz,{decay:0});return f.vx};
 const reference=solve(60);
 for(const hz of [30,144]){const result=solve(hz);const error=Math.max(...result.map((v,i)=>Math.abs(v-reference[i])));assert.ok(error<1e-7,"viscosity changed with rendering cadence "+hz+"Hz: "+error)}
});

test("fluid retains elapsed fractions instead of dropping sub-frame steps",()=>{
 const split=new Fluid(8,8),whole=new Fluid(8,8);split.vx[27]=whole.vx[27]=0.1;
 split.step(1e-6,{decay:0});assert.equal(split.vx[27],whole.vx[27]);
 split.step(1/60-1e-6,{decay:0});whole.step(1/60,{decay:0});assert.deepEqual(split.vx,whole.vx);
});
