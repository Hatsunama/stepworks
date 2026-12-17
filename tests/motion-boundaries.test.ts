import test from "node:test";
import assert from "node:assert/strict";
import {MotionField} from "../src/engine/motion.ts";
test("heat samples beyond each edge clamp to that edge without reading another row",()=>{
 const m=new MotionField();m.begin([],[]);m.step(1/60,1280,720);
 for(let y=0;y<m.rows;y++)for(let x=0;x<m.cols;x++)m.heat[y*m.cols+x]=x/(m.cols-1);
 assert.equal(m.sample(2560,360),1);assert.equal(m.sample(-1280,360),0);
 assert.ok(Math.abs(m.sample(640,-720)-0.5)<1e-6);assert.ok(Math.abs(m.sample(640,1440)-0.5)<1e-6);
});
