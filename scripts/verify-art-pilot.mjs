import {startMouseDrag,waitForClear} from './verify-gesture.mjs';
import {beginEvidence,reportPath} from './release-evidence.mjs';
import {catalog} from '../src/games/registry.ts';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';
import {forceOffscreenContextFailure} from './canvas-fallback.mjs';
process.env.PLAYWRIGHT_BROWSERS_PATH ||= path.resolve('test-browsers');
const {chromium, webkit}=await import('playwright-core');
const all=process.argv.includes('--all')||process.env.ART_SCOPE==='all';
const fallbackOnly=process.argv.includes('--fallback-only');
const engine = process.env.ART_ENGINE || 'chromium';
const base=process.env.ART_BASE_URL||'http://127.0.0.1:4787';
const outputRoot=all?'artifacts/art-rollout':'artifacts/art-pilot';
const evidence=await beginEvidence(base);
const scope=process.argv.includes('--covers-only')?'covers-only':fallbackOnly?'fallback-only':'full';
const reportFile=reportPath(engine==='webkit'?outputRoot+'/webkit':outputRoot,'browser-'+scope,evidence);
const out=path.resolve(reportFile.slice(0,-5));await fs.mkdir(out,{recursive:true});
const browser = engine === 'webkit' ? await webkit.launch({headless:true}) : await chromium.launch({executablePath:'C:/Program Files/BraveSoftware/Brave-Browser/Application/brave.exe',headless:true});
const cases=[],failures=[];
async function check(name,fn){try{await fn();cases.push(name)}catch(e){failures.push({name,error:e.message});console.error(name+': '+e.message)}}
const ids=all?catalog.map(g=>g.id):['tadpole-dish','petri-match','slime-river'];
const isWall=id=>catalog.find(g=>g.id===id).group==='sports';
async function healthy(page){
 assert.equal(await page.locator('[data-stage-error]').count(),0,'Stage stopped');
}
async function waitStage(page,selector){
 await page.locator(selector+',[data-stage-error]').first().waitFor({timeout:12000});
 await healthy(page);
}
async function startPlay(page,id,x,y){
 await waitStage(page,'canvas[data-active-pointers]');
 if(isWall(id)){
  await page.getByRole('button',{name:'Quick ride',exact:true}).click();
  await waitStage(page,'.wall-ui[data-phase="running"]');
  x*=.5;
 }
 await startMouseDrag(page,x,y);
 if(isWall(id))await advancing(page,0,true);
}
async function advancing(page,distance,steering=false){
 await page.waitForFunction(({distance,steering})=>{
  if(document.querySelector('[data-stage-error]'))throw new Error('Stage stopped');
  const ride=document.querySelector('.wall-ui')?.dataset;
  return ride?.phase==='running'&&Number(ride.distance)>distance&&(!steering||Number(ride.x)<-.1);
 },{distance,steering},{timeout:12000});
}
async function release(page,id){
 await page.mouse.up();
 await waitForClear(page);
 if(isWall(id))await advancing(page,Number(await page.locator('.wall-ui').getAttribute('data-distance')));
}
// Tape Ghost creates its ribbon layer only when the first segment ages into
// play. Match the failed raster request to the plain stroke in that same draw.
function observeTapeRibbon(){
 const ctx=document.querySelector('canvas').getContext('2d');
 const {lineTo,stroke}=ctx;
 const get=HTMLCanvasElement.prototype.getContext;
 const tape=window.__tape={};
 let pending,lastY;
 HTMLCanvasElement.prototype.getContext=function(type,...args){
  const result=get.call(this,type,...args);
  if(!this.isConnected&&type==='2d'&&args[0]?.willReadFrequently&&!result){
   pending=window.__offscreenAttempts;
   queueMicrotask(()=>{pending=undefined});
  }
  return result;
 };
 ctx.lineTo=function(x,y){lastY=y;return lineTo.call(this,x,y)};
 ctx.stroke=function(...args){
  stroke.apply(this,args);
  if(this.strokeStyle==='#e5ad8c'&&this.lineWidth===8){
   if(!('firstAttempt' in tape))tape.firstAttempt=pending??null;
   if(lastY>360)tape.second=true;
  }
 };
}
const sizes=[['desktop',1440,900],['phone',390,844],['tablet',820,1180],['tablet-landscape',1180,820]];
try{
if(scope==='covers-only'){
 const p=await browser.newPage();await p.goto(base);await p.locator('li button').first().waitFor();
 await check(`all ${catalog.length} cards have artwork`,async()=>assert.equal(await p.locator('[data-pilot-cover]').count(),catalog.length));
 await p.close();
}else{
if(!fallbackOnly){
for(const [device,width,height] of sizes){
 const context=await browser.newContext({viewport:{width,height},hasTouch:device!=='desktop',isMobile:device!=='desktop'});
 const page=await context.newPage();const errors=[];page.on('pageerror',e=>errors.push(e.message));
 await page.goto(base);await page.locator('li button').first().waitFor();await page.evaluate(()=>document.fonts.ready);
 // The Windows WebKit port applies OS display scaling to desktop viewport sizes.
 // Normalize the backing dimensions so this test exercises the requested CSS size.
 const cssWidth=await page.evaluate(()=>document.documentElement.getBoundingClientRect().width);
 if(Math.abs(cssWidth-width)>1){
  const scale=width/cssWidth;
  await page.setViewportSize({width:Math.round(width*scale),height:Math.round(height*scale)});
  await page.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r))));
 }
 await check(device+' pilot cards load actual artwork',async()=>{
  assert.equal(await page.locator('li button').count(),catalog.length);
  for(const id of ids){
   const image=page.locator('img[data-pilot-cover="'+id+'"]');assert.equal(await image.count(),1,id+' needs one cover');
   await image.scrollIntoViewIfNeeded();await image.evaluate(img=>img.decode());assert.ok(await image.evaluate(img=>img.naturalWidth>=600&&img.naturalHeight>=300));
  }
 });
 await page.goto(base);await page.locator('[data-pilot-cover]').first().waitFor();await page.locator('[data-pilot-cover]').evaluateAll(ns=>Promise.all(ns.filter(n=>{const r=n.getBoundingClientRect();return r.top<innerHeight&&r.bottom>0}).map(n=>n.decode())));await page.screenshot({path:out+'/'+device+'-library.png'});
 for(const id of ids){
  await check(device+' '+id+' cold load, input, recovery and navigation',async()=>{
   await page.goto(base+'/play/'+id);await page.locator('canvas').waitFor();await page.waitForTimeout(450);
   const canvas=page.locator('canvas');const size=await canvas.boundingBox();assert.ok(size);const layoutWidth=await page.evaluate(()=>document.documentElement.getBoundingClientRect().width);assert.ok(Math.abs(size.width-layoutWidth)<=1,'canvas must fill CSS viewport');assert.ok(Math.abs(layoutWidth-width)<=2,'driver must reach requested CSS viewport');
   await page.screenshot({path:out+'/'+device+'-'+id+'-idle.png'});
   const x=width*.47,y=height*.52;
   await startPlay(page,id,x,y);
   for(let n=0;n<35;n++){await page.mouse.move(x+Math.sin(n*.22)*Math.min(width*.3,280),y+Math.cos(n*.22)*Math.min(height*.23,160));await page.waitForTimeout(18)}
   await page.screenshot({path:out+'/'+device+'-'+id+'-active.png'});
   await release(page,id);await page.mouse.move(width-12,height-12);await page.waitForTimeout(650);
   await page.screenshot({path:out+'/'+device+'-'+id+'-recover.png'});
   assert.equal(await page.getByRole('button',{name:'Back',exact:true}).count(),1);
   await healthy(page);
   assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>Math.ceil(document.documentElement.getBoundingClientRect().width)+1),false);
   const title=page.getByRole('heading',{name:catalog.find(g=>g.id===id).title,exact:true});
   const contrastBack=await title.evaluate(n=>getComputedStyle(n).backgroundColor);
   const match=contrastBack.match(/rgba?\(([^)]+)\)/);assert.ok(match,'title needs a stable backing');
   const a=match[1].split(',').length===4?Number(match[1].split(',')[3]):1;
   assert.ok(a>=.75,'title backing is transparent over gameplay');
   await page.getByRole('button',{name:isWall(id)?'Kinect controls':'Camera',exact:true}).click();await page.getByRole('dialog').waitFor();
   await page.getByRole('button',{name:'Cancel',exact:true}).click();await page.getByRole('dialog').waitFor({state:'hidden'});
   if(isWall(id)){
    await waitStage(page,'.wall-ui[data-phase="paused"]');
    const paused=Number(await page.locator('.wall-ui').getAttribute('data-distance'));
    await page.getByRole('button',{name:'Resume',exact:true}).click();
    await advancing(page,paused);
   }
   await healthy(page);
   await page.getByRole('button',{name:'Back',exact:true}).click();await page.getByRole('heading',{name:'Stepworks',exact:true}).waitFor();
  });
 }
 await check(device+' search and filters still find pilot and ordinary games',async()=>{
  await page.goto(base);await page.getByRole('searchbox').fill('tadpole');assert.equal(await page.locator('li button').count(),1);
  await page.locator('li button').click();assert.equal(new URL(page.url()).pathname,'/play/tadpole-dish');
  await page.getByRole('button',{name:'Back',exact:true}).click();await page.getByRole('searchbox').fill('veil');assert.equal(await page.locator('li button').count(),1);
 });
 await check(device+' uncaught rendering errors',async()=>assert.deepEqual(errors,[]));
 await context.close();
}
const c=await browser.newContext({viewport:{width:1280,height:720},reducedMotion:'reduce'});const p=await c.newPage();
await check('reduced motion scene and transition',async()=>{for(const id of ids){await p.goto(base+'/play/'+id);await p.locator('canvas').waitFor();await p.waitForTimeout(200);await p.screenshot({path:out+'/reduced-'+id+'.png'});await healthy(p)}});
await c.close();
}
const fallback=await browser.newContext({viewport:{width:960,height:540}});
await fallback.addInitScript(forceOffscreenContextFailure);
const fp=await fallback.newPage();
for(const id of ids){
 await check(id+' retains play without offscreen allocation retries',async()=>{
  await fp.goto(base+'/play/'+id);await fp.locator('canvas').waitFor();await fp.waitForTimeout(200);
  const before=await fp.evaluate(()=>window.__offscreenAttempts);
  let expected=before;
  if(id==='tape-ghost')await fp.evaluate(observeTapeRibbon);
  await startPlay(fp,id,400,280);await fp.mouse.move(650,310,{steps:20});await release(fp,id);
  if(id==='tape-ghost'){
   await fp.waitForFunction(()=>'firstAttempt' in window.__tape,null,{timeout:12000});
   expected=await fp.evaluate(()=>window.__tape.firstAttempt);
   assert.equal(expected,before+1,'First solid trail must coincide with one failed ribbon allocation');
   // A separate lower trail proves the second gesture has also solidified.
   await startPlay(fp,id,400,410);await fp.mouse.move(650,440,{steps:20});await release(fp,id);
   await fp.waitForFunction(()=>window.__tape.second,null,{timeout:12000});
  }else await fp.waitForTimeout(250);
  await healthy(fp);
  const after=await fp.evaluate(()=>window.__offscreenAttempts);
  await fp.screenshot({path:out+'/fallback-'+id+'.png'});
  assert.equal(after,expected,id+` retried unavailable offscreen allocation (${expected} expected, ${after} after input)`);
  assert.ok(before<=6,id+` exceeded the cold-load offscreen allocation bound (${before})`);
  assert.equal(await fp.getByRole('button',{name:'Back',exact:true}).count(),1);
  if(id==='sigil-melt')assert.match(await fp.locator('.stage-hud').innerText(),/^sigil [1-9]\d*$/,'Sigil Melt needs playable particles in fallback');
  await fp.getByRole('button',{name:'Back',exact:true}).click();await fp.getByRole('heading',{name:'Stepworks',exact:true}).waitFor();
 });
}
await fallback.close();
}
}finally{await browser.close()}
await evidence.verify();
const report={...evidence,engine,scope,games:scope==='covers-only'?catalog.map(g=>g.id):ids,cases,failures};
await fs.writeFile(reportFile,JSON.stringify(report,null,2));
console.log(JSON.stringify({reportFile,checks:cases.length,failures},null,2));
if(failures.length)process.exitCode=1;
