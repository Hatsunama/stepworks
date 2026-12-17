import test from "node:test";
import assert from "node:assert/strict";
import { createStepSoup,createFever } from "../src/games/floorfx.ts";
import { createVeil } from "../src/games/covers.ts";
import { createSigil } from "../src/games/particles.ts";
import { MotionField } from "../src/engine/motion.ts";
import type {Frame} from "../src/games/types.ts";
function frame(dt:number):Frame {
 const motion=new MotionField();motion.blobs=[{id:1,x:300,y:200,radius:30,vx:100,vy:0}];
 return {w:600,h:400,dt,time:0,motion,audio:new Proxy({},{get:()=>()=>{}}) as Frame["audio"]};
}
test("Step Soup emits the same number of footprints over equal durations",()=>{
 const count=(hz:number)=>{const g=createStepSoup(),f=frame(1/hz);g.init(f.w,f.h);for(let i=0;i<hz;i++)g.update(f);return g.hud()};
 assert.equal(count(60),count(144));
});
test("Fever energy is a rate rather than an amount per frame",()=>{
 const energy=(hz:number)=>{const g=createFever(),f=frame(1/hz);let e=0;f.audio={setDrone(n:number){e=n}} as Frame["audio"];g.init(f.w,f.h);for(let i=0;i<hz/60;i++)g.update(f);return e};
 assert.ok(Math.abs(energy(60)-energy(120))<0.0001);
});
test("fog erasure has the same strength over equal durations",()=>{
 const prior=globalThis.document;
 try{
 const opacity=(hz:number)=>{
  const fills:number[]=[];
  const context=()=>new Proxy({fillStyle:"",createLinearGradient:()=>({addColorStop(){}}),createRadialGradient:()=>({addColorStop(){}}),fillRect(){const parts=String(this.fillStyle).replaceAll(" ","").split(",");if(parts[0]==="rgba(0"&&parts[1]==="0"&&parts[2]==="0")fills.push(Number(parts[3].slice(0,-1)))}},{get:(t,k)=>Reflect.get(t,k)??(()=>{})});
  globalThis.document={createElement:()=>({width:0,height:0,getContext:()=>context()})} as unknown as Document;
  const g=createVeil(),f=frame(1/hz);g.init(f.w,f.h);for(let i=0;i<hz/60;i++)g.update(f);
  g.draw(context() as unknown as CanvasRenderingContext2D,f);
  assert.ok(fills.length>0,"must observe the real reveal mask");return fills;
 };
 const a=opacity(60),b=opacity(120);assert.equal(a.length,b.length);assert.ok(Math.max(...a.map((v,i)=>Math.abs(v-b[i])))<1e-6,"fog strength differs by refresh rate");
 }finally{globalThis.document=prior}
});

test("Sigil samples a transparent silhouette rather than an opaque background",()=>{
 const prior=globalThis.document;let opaque=false;
 const ctx=new Proxy({createLinearGradient:()=>({addColorStop(){}}),createRadialGradient:()=>({addColorStop(){}}),fillRect(){opaque=true},getImageData(_x:number,_y:number,w:number,h:number){const data=new Uint8ClampedArray(w*h*4);if(opaque)for(let i=3;i<data.length;i+=4)data[i]=255;else for(let y=100;y<150;y++)for(let x=100;x<150;x++)data[(y*w+x)*4+3]=255;return {data}}},{get:(t,k)=>Reflect.get(t,k)??(()=>{})});
 globalThis.document={createElement:()=>({width:0,height:0,getContext:()=>ctx})} as unknown as Document;
 try{const g=createSigil();g.init(1280,720);assert.ok(Number(g.hud().split(" ")[1])<1000,"opaque background became particles")}finally{globalThis.document=prior}
});

test("Sigil preserves sampled eye colors in the resting particles",()=>{
 const prior=globalThis.document;
 const off=new Proxy({createLinearGradient:()=>({addColorStop(){}}),createRadialGradient:()=>({addColorStop(){}}),getImageData(_x:number,_y:number,w:number,h:number){const data=new Uint8ClampedArray(w*h*4);for(let y=30;y<90;y++)for(let x=30;x<90;x++){const i=(y*w+x)*4;data[i]=22;data[i+1]=54;data[i+2]=70;data[i+3]=255}return {data}}},{get:(t,k)=>Reflect.get(t,k)??(()=>{})});
 globalThis.document={createElement:()=>({width:0,height:0,getContext:()=>off})} as unknown as Document;
 try{const g=createSigil();g.init(120,120);const colors:string[]=[];const ctx=new Proxy({fillStyle:"",createLinearGradient:()=>({addColorStop(){}}),createRadialGradient:()=>({addColorStop(){}}),fill(){colors.push(this.fillStyle)}},{get:(t,k)=>Reflect.get(t,k)??(()=>{})});g.draw(ctx as unknown as CanvasRenderingContext2D,frame(1/60));assert.ok(colors.includes("#163646"),"sampled iris color was discarded")}finally{globalThis.document=prior}
});
