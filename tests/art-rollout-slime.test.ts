import assert from "node:assert/strict";
import test from "node:test";
import {createDerby,createSlimeFall} from "../src/games/slime.ts";
import {MotionField} from "../src/engine/motion.ts";
import type {Frame} from "../src/games/types.ts";
function ctx(){
 const ops:{name:string,args:unknown[]}[]=[];const pixels:Uint8ClampedArray[]=[];
 const c=new Proxy({globalAlpha:1,createLinearGradient:()=>({addColorStop(){}}),createRadialGradient:()=>({addColorStop(){}}),createImageData:(w:number,h:number)=>({data:new Uint8ClampedArray(w*h*4)}),putImageData:(d:ImageData)=>pixels.push(d.data.slice())},{get:(t,k)=>Reflect.get(t,k)??((...args:unknown[])=>ops.push({name:String(k),args}))});
 return {c:c as unknown as CanvasRenderingContext2D,ops,pixels};
}
function frame():Frame{return{w:960,h:540,time:0,dt:1/60,motion:new MotionField(),audio:{thud(){}} as Frame["audio"]}}
test("Slime Fall shades its real field with a varied flowing material and drawing is pure",(t)=>{
 const off=ctx(),main=ctx();const prior=Object.getOwnPropertyDescriptor(globalThis,"document");Object.defineProperty(globalThis,"document",{configurable:true,value:{createElement:()=>({width:0,height:0,getContext:()=>off.c})}});t.after(()=>{if(prior)Object.defineProperty(globalThis,"document",prior);else Reflect.deleteProperty(globalThis,"document")});
 const g=createSlimeFall(),f=frame();g.init(f.w,f.h);g.update(f);
 const random=t.mock.method(Math,"random",()=>{throw Error("render consumed gameplay RNG")});g.draw(main.c,f);random.mock.restore();
 const data=off.pixels.at(-1)!;const colors=new Set<string>();for(let i=0;i<data.length;i+=4)colors.add(data.slice(i,i+3).join(","));
 assert.ok(colors.size>32,"slime curtain still has a flat one-color material");
});
test("Derby draws articulated toy vehicles while preserving seven scoring participants",()=>{
 const g=createDerby(),f=frame(),main=ctx();g.init(f.w,f.h);g.draw(main.c,f);
 assert.ok(main.ops.filter(o=>o.name==="bezierCurveTo"||o.name==="roundRect").length>=7,"cars lack authored body silhouettes");
 f.motion.blobs=Array.from({length:30},(_,id)=>({id,x:480,y:270,radius:2000,vx:0,vy:0}));
 g.update(f);assert.equal(g.hud(),"stomps 7");
 for(let i=0;i<35;i++)g.update(f);assert.equal(g.hud(),"stomps 7");
});


test("Derby art keeps the seeded car centers, rates and one score per pass",(t)=>{
 t.mock.method(Math,"random",()=>.25);
 const g=createDerby(),f=frame(),main=ctx();g.init(f.w,f.h);g.update(f);g.draw(main.c,f);
 const positions=main.ops.filter(o=>o.name==="translate").map(o=>o.args);
 assert.equal(positions.length,7);
 for(let i=0;i<7;i++)assert.deepEqual(positions[i],[240+110/60,108*(i%4+1)]);
});
test("Slime Fall missing offscreen surfaces does not retry allocations between frames",(t)=>{
 let creates=0;const prior=Object.getOwnPropertyDescriptor(globalThis,"document");
 Object.defineProperty(globalThis,"document",{configurable:true,value:{createElement:()=>{creates++;return{width:0,height:0,getContext:()=>null}}}});
 t.after(()=>{if(prior)Object.defineProperty(globalThis,"document",prior);else Reflect.deleteProperty(globalThis,"document")});
 const g=createSlimeFall(),f=frame(),main=ctx();g.init(f.w,f.h);const count=creates;
 for(let i=0;i<4;i++){g.update(f);g.draw(main.c,f)}
 assert.equal(creates,count);assert.ok(main.ops.some(o=>o.name==="fillRect"));
});

