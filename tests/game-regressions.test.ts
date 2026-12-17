import test from "node:test";
import assert from "node:assert/strict";
import { createPetri } from "../src/games/petri.ts";
import { createSwat } from "../src/games/swat.ts";
import { MotionField } from "../src/engine/motion.ts";
import { recognize } from "../src/engine/letters.ts";
import { createGame } from "../src/games/registry.ts";
import type { Frame } from "../src/games/types.ts";

function frame(w=1280,h=720): Frame {
  return {w,h,dt:1/60,time:0,motion:new MotionField(),audio:new Proxy({}, {get:()=>()=>{}}) as Frame["audio"]};
}
function drawState(game: ReturnType<typeof createPetri>, f: Frame) {
  const arcs: number[][]=[];const text:string[]=[];
  const ctx=new Proxy({arc(...a:number[]){arcs.push(a)},fillText(t:string){text.push(t)}},{get:(t,k)=>Reflect.get(t,k)??(()=>{})});
  game.draw(ctx as unknown as CanvasRenderingContext2D,f);
  return {arcs,text};
}
test("Petri awards a goal when repeated kicks reach a painted mouth at desktop width",()=>{
  const g=createPetri(),f=frame();g.init(f.w,f.h);
  f.motion.blobs=[{id:1,x:640,y:360,radius:2000,vx:0,vy:0}];
  f.motion.impulse=()=>({x:1,y:0,power:1});
  let scored=false;for(let i=0;i<600;i++){g.update(f);if(g.hud()!=="West 0 — East 0"){scored=true;break}}
  assert.ok(scored,"puck never reaches a scoreable mouth");
});
test("Petri switch follows the newly pressed input rather than an unrelated hover",()=>{
  const g=createPetri(),f=frame();g.init(f.w,f.h);
  f.motion.begin([{id:1,x:5,y:5,down:false},{id:2,x:640,y:360,down:true}],[]);
  f.motion.step(f.dt,f.w,f.h);g.update(f);
  assert.ok(drawState(g,f).text.includes("puck"),"pressing away changed mode");
});
test("Swat fast swipe does not empower an unrelated stationary input",()=>{
  const g=createSwat(),f=frame(800,300);g.init(f.w,f.h);
  for(let i=0;i<100;i++)g.update(f);
  const bug=drawState(g,f).arcs.find(a=>a[2]===8);assert.ok(bug,"expected a spawned bug");
  const base=g.hud();
  f.motion.pointers=[{id:1,x:700,y:250,down:true},{id:2,x:bug[0]+40,y:bug[1],down:false}];
  f.motion.blobs=[{id:1,x:700,y:250,radius:27,vx:1000,vy:0},{id:2,x:bug[0]+40,y:bug[1],radius:16.5,vx:0,vy:0}];
  g.update(f);assert.equal(g.hud(),base,"stationary input borrowed another participant's swipe");
});
test("inherited factory names receive the ordinary missing-game result",()=>{
  for(const id of ["constructor","toString","__proto__"])assert.equal(createGame(id),null);
});
function stroke(vertices:number[][]){
  const pts:{x:number;y:number}[]=[];
  for(let i=1;i<vertices.length;i++)for(let s=0;s<6;s++){const t=s/6;pts.push({x:vertices[i-1][0]+(vertices[i][0]-vertices[i-1][0])*t,y:vertices[i-1][1]+(vertices[i][1]-vertices[i-1][1])*t})}
  pts.push({x:vertices.at(-1)![0],y:vertices.at(-1)![1]});return pts;
}
test("every initial OOZE letter can be emitted, including an E with retraced stem",()=>{
  const e=stroke([[80,20],[20,20],[20,80],[80,80],[20,80],[20,50],[65,50]]);
  assert.equal(recognize(e),"E");
});
