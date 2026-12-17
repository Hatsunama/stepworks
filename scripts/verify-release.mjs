import {startMouseDrag,waitForClear} from './verify-gesture.mjs';
import {catalog} from '../src/games/registry.ts';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';
import {beginEvidence,reportPath} from './release-evidence.mjs';
const engineName=process.argv[2]||process.env.BROWSER_ENGINE||'chromium';
if(engineName==='webkit'&&!process.env.PLAYWRIGHT_BROWSERS_PATH)process.env.PLAYWRIGHT_BROWSERS_PATH=path.resolve('test-browsers');
const {chromium,webkit}=await import('playwright-core');
const base=process.env.TEST_BASE_URL||'http://127.0.0.1:4787';
const evidence=await beginEvidence(base);
const report=reportPath('artifacts','release-'+engineName,evidence);
const shots=report.slice(0,-5);
const executablePath=process.env.BROWSER_EXECUTABLE||'C:/Program Files/BraveSoftware/Brave-Browser/Application/brave.exe';
const browser=engineName==='webkit'?await webkit.launch({headless:true}):await chromium.launch({executablePath,headless:true,args:['--disable-gpu']});
const context=await browser.newContext({viewport:{width:1280,height:720}});
await context.addInitScript(()=>{window.__arcs=[];window.addEventListener('pointerdown',e=>window.__pointerId=e.pointerId,true);const arc=CanvasRenderingContext2D.prototype.arc;CanvasRenderingContext2D.prototype.arc=function(...args){window.__arcs.push(args);if(window.__arcs.length>500)window.__arcs.shift();return arc.apply(this,args)};window.__drawnText=[];const fillText=CanvasRenderingContext2D.prototype.fillText;CanvasRenderingContext2D.prototype.fillText=function(text,...args){window.__drawnText.push(String(text));if(window.__drawnText.length>200)window.__drawnText.shift();return fillText.call(this,text,...args)}});
const page=await context.newPage();
const failures=[],cases=[],limitations=[];
await fs.mkdir(shots,{recursive:true});
async function check(name,fn){try{await fn();cases.push(name)}catch(e){failures.push({name,error:e.message});console.error(name+': '+e.message)}}
await check('lazy Stage failure supports Library and a fresh import on Retry',async()=>{
 for (const action of ['Library','Retry']) {
  const p=await browser.newPage();
  p.setDefaultTimeout(10000);
  try {
   const chunk='**/assets/Stage-*.js';
   let blocked=0;
   await p.route(chunk,r=>{blocked++;return r.abort()});
   await p.goto(base+'/play/step-soup');
   await p.getByRole('alert').waitFor();
   assert.ok(blocked>0);
   if(action==='Library'){
    await p.getByRole('button',{name:/library/i}).click();
    await p.getByRole('heading',{name:'Stepworks',exact:true}).waitFor();
    await p.unroute(chunk);
    await p.locator('li button').first().click();
   }else{
    await p.unroute(chunk);
    await p.getByRole('button',{name:/retry/i}).click();
   }
   await p.locator('canvas').waitFor();
   if(action==='Retry')assert.equal(new URL(p.url()).pathname,'/play/step-soup');
  } finally {await p.close()}
 }
});
await check('malformed and inherited routes render missing-game recovery',async()=>{
 for(const id of ['constructor','toString','__proto__','%','unknown']){
  await page.goto(base+'/play/'+id);await page.getByText('That game is not in the dish',{exact:true}).waitFor({timeout:2500});
  await page.getByRole('button',{name:'Back',exact:true}).click();await page.getByRole('heading',{name:'Stepworks',exact:true}).waitFor();
 }
});
await check('Petri chip is reachable and changes mode without exiting',async()=>{
 await page.goto(base+'/play/petri-match');await page.locator('canvas').waitFor();
 const target=await page.evaluate(()=>document.elementFromPoint(22,82)?.tagName);assert.equal(target,'CANVAS');
 await page.mouse.click(22,82);await page.waitForFunction(()=>window.__drawnText.includes('cell'),null,{timeout:2000});assert.equal(new URL(page.url()).pathname,'/play/petri-match');
 await page.screenshot({path:shots+'/petri-desktop.png'});
});

await check('hover leave, lost capture and blur remove the actual rendered pointer',async()=>{
 await page.goto(base+'/play/step-soup');await page.locator('canvas').waitFor();
 const unit=await page.locator('canvas').evaluate(c=>Math.min(Math.floor(c.getBoundingClientRect().width),Math.floor(c.getBoundingClientRect().height)));
 const rendered=async(radius)=>{await page.evaluate(()=>window.__arcs=[]);await page.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r))));return page.evaluate(radius=>window.__arcs.some(a=>Math.abs(a[2]-radius)<0.01),radius)};
 await page.mouse.move(500,400);assert.ok(await rendered(unit*0.055));
 await page.mouse.move(35,30);assert.equal(await rendered(unit*0.055),false);
 await page.mouse.move(500,400);await page.mouse.down();assert.ok(await rendered(unit*0.09));
 await page.evaluate(()=>document.querySelector('canvas').dispatchEvent(new PointerEvent('lostpointercapture',{pointerId:window.__pointerId})));
 assert.equal(await rendered(unit*0.09),false);await page.mouse.up();
 await page.mouse.move(510,410);assert.ok(await rendered(unit*0.055));await page.evaluate(()=>dispatchEvent(new Event('blur')));
 assert.equal(await rendered(unit*0.055),false);
});

await check('Escape dismisses Camera without discarding the match',async()=>{
 await page.goto(base+'/play/petri-match');await page.getByRole('button',{name:'Camera',exact:true}).click();
 await page.keyboard.press('Escape');await page.getByRole('dialog').waitFor({state:'hidden'});assert.equal(new URL(page.url()).pathname,'/play/petri-match');
 assert.equal(await page.getByRole('dialog').count(),0);
});
await check('Sigil samples only its silhouette at desktop and mobile sizes',async()=>{
 for(const viewport of [{width:1280,height:720},{width:390,height:844},{width:1024,height:1366},{width:1366,height:1024}]){
  await page.setViewportSize(viewport);await page.goto(base+'/play/sigil-melt');
  await page.waitForFunction(()=>/sigil \d+/.test(document.body.innerText));
  const count=Number((await page.locator('body').innerText()).match(/sigil (\d+)/)[1]);
  assert.ok(count>0&&count<6000,'unexpected particle count '+count);
  // Capture one full draw. The illustrated background varies by viewport, so a
  // single hard-coded background pixel cannot establish where the dots landed.
  const sample=await page.locator('canvas').evaluate(c=>new Promise(resolve=>{
   const ctx=c.getContext('2d'),arc=ctx.arc;
   const w=Math.floor(c.getBoundingClientRect().width),h=Math.floor(c.getBoundingClientRect().height);
   let drawn=0,furthest=0;
   ctx.arc=function(x,y,r,...rest){
    if(r===2.5){drawn++;furthest=Math.max(furthest,Math.hypot(x-w*.5,y-h*.45))}
    return arc.call(this,x,y,r,...rest);
   };
   requestAnimationFrame(()=>{
    ctx.arc=arc;
    resolve({drawn,furthest,radius:Math.min(w,h)*.22,alpha:ctx.getImageData(8,Math.floor(c.height*.5),1,1).data[3]});
   });
  }));
  assert.equal(sample.alpha,255);
  assert.equal(sample.drawn,count);
  assert.ok(sample.furthest>sample.radius*.9 && sample.furthest<=sample.radius+Math.SQRT2,
   'rendered dot centers should span the eye and stay within one raster sample of its edge');
 }
 await page.screenshot({path:shots+'/sigil-tablet.png'});
 await page.setViewportSize({width:1280,height:720});
});
const cam=await browser.newContext();
await cam.addInitScript(()=>{
 window.__streams=[];window.__cameraMode='pending';window.__audioClosed=0;if(typeof AudioContext!=='undefined'){const close=AudioContext.prototype.close;AudioContext.prototype.close=function(){window.__audioClosed++;return close.call(this)}}if(typeof MediaStream==='undefined')return;
 Object.defineProperty(navigator,'mediaDevices',{configurable:true,value:{
  getUserMedia:()=>window.__cameraMode==='denied'
   ? Promise.reject(new DOMException('denied','NotAllowedError'))
   : new Promise(resolve=>{window.__resolveCamera=()=>{
      const canvas=document.createElement('canvas');
      const ctx=canvas.getContext('2d');
      const stream=canvas.captureStream(30);
      const paint=()=>{
       if(!stream.active)return;
       ctx.clearRect(0,0,canvas.width,canvas.height);
       requestAnimationFrame(paint);
      };
      paint();
      window.__streams.push(stream);
      resolve(stream);
    }})
 }});
 const fill=CanvasRenderingContext2D.prototype.fillRect;CanvasRenderingContext2D.prototype.fillRect=function(...args){if(window.__failDraw){window.__failDraw=false;throw Error('synthetic release draw failure')}return fill.apply(this,args)};
 const draw=CanvasRenderingContext2D.prototype.drawImage;
 CanvasRenderingContext2D.prototype.drawImage=function(image,...args){if(image instanceof HTMLVideoElement&&window.__failCameraRead)throw Error('synthetic camera frame failure');return draw.call(this,image,...args)};
});
const cp=await cam.newPage();
const mediaAvailable=await cp.evaluate(()=>typeof MediaStream!=='undefined');
if(mediaAvailable){
await check('cancelled camera acquisition stops its late stream and can retry',async()=>{
 await cp.goto(base+'/play/foot-letters');await cp.getByRole('button',{name:'Camera',exact:true}).click();
 await cp.getByRole('button',{name:'Use camera',exact:true}).click();await cp.waitForFunction(()=>typeof window.__resolveCamera==='function');
 await cp.keyboard.press('Escape');await cp.evaluate(()=>window.__resolveCamera());
 await cp.waitForFunction(()=>window.__streams.length>0&&window.__streams.every(s=>s.getTracks().every(t=>t.readyState==='ended')));
 assert.equal(new URL(cp.url()).pathname,'/play/foot-letters');
 await cp.getByRole('button',{name:'Camera',exact:true}).click();await cp.getByRole('button',{name:'Use camera',exact:true}).waitFor();
});
await check('camera denial offers a functional retry',async()=>{
 await cp.goto(base+'/play/foot-letters');await cp.evaluate(()=>window.__cameraMode='denied');
 await cp.getByRole('button',{name:'Camera',exact:true}).click();await cp.getByRole('button',{name:'Use camera',exact:true}).click();
 await cp.getByRole('button',{name:/retry/i}).waitFor();await cp.evaluate(()=>window.__cameraMode='pending');
 await cp.getByRole('button',{name:/retry/i}).click();await cp.waitForFunction(()=>typeof window.__resolveCamera==='function');
 await cp.evaluate(()=>window.__resolveCamera());
 await cp.getByRole('dialog').waitFor({state:'hidden',timeout:8000});
 await cp.getByRole('button',{name:'Back',exact:true}).click();
 assert.ok(await cp.evaluate(()=>window.__streams.every(s=>s.getTracks().every(t=>t.readyState==='ended'))));
});

await check('ended camera during calibration and play permits retry and ignores stale events',async()=>{
 await cp.goto(base+'/play/foot-letters');
 const click=name=>cp.getByRole('button',{name,exact:true}).click();
 const start=async name=>{
  await cp.evaluate(()=>window.__resolveCamera=null);
  await click(name);
  await cp.waitForFunction(()=>typeof window.__resolveCamera==='function');
  await cp.evaluate(()=>window.__resolveCamera());
  await cp.getByText(/Capture starts shortly/).waitFor({timeout:3000});
 };
 const end=async()=>{
  await cp.evaluate(()=>{
   const track=window.__streams.at(-1).getTracks()[0];
   track.stop();
   track.dispatchEvent(new Event('ended'));
  });
  await cp.getByRole('button',{name:'Retry',exact:true}).waitFor({timeout:3000});
 };
 await click('Camera');
 await start('Use camera');
 await end();
 await start('Retry');
 await cp.getByRole('dialog').waitFor({state:'hidden',timeout:9000});
 await end();
 await start('Retry');
 await cp.evaluate(()=>window.__streams[0].getTracks()[0].dispatchEvent(new Event('ended')));
 await cp.getByRole('dialog').waitFor({state:'hidden',timeout:9000});
 assert.ok(await cp.evaluate(()=>window.__streams.at(-1).active));
 await click('Back');
 assert.ok(await cp.evaluate(()=>window.__streams.every(s=>!s.active)));
});
await check('camera frame failure stops capture and supports retry recovery',async()=>{
 await cp.goto(base+'/play/foot-letters');await cp.mouse.click(500,400);
 await cp.getByRole('button',{name:'Camera',exact:true}).click();await cp.getByRole('button',{name:'Use camera',exact:true}).click();
 await cp.waitForFunction(()=>typeof window.__resolveCamera==='function');
 await cp.evaluate(()=>{window.__failCameraRead=true;window.__resolveCamera()});
 await cp.getByRole('button',{name:/retry/i}).waitFor({timeout:8000});
 assert.ok(await cp.evaluate(()=>window.__streams.every(s=>s.getTracks().every(t=>t.readyState==='ended'))));
 await cp.evaluate(()=>window.__failCameraRead=false);
 await cp.getByRole('button',{name:/retry/i}).click();await cp.evaluate(()=>window.__resolveCamera());
 await cp.getByRole('dialog').waitFor({state:'hidden',timeout:8000});
 assert.ok(await cp.evaluate(()=>window.__streams.at(-1).getTracks().some(t=>t.readyState==='live')));
});
await check('terminal draw failure stops capture before Back recovery',async()=>{
 const closedBefore=await cp.evaluate(()=>window.__audioClosed);await cp.mouse.click(500,400);await cp.evaluate(()=>window.__failDraw=true);
 await cp.getByText('synthetic release draw failure',{exact:true}).waitFor();assert.ok(await cp.evaluate(n=>window.__audioClosed>n,closedBefore),'terminal failure did not close audio');
 assert.ok(await cp.evaluate(()=>window.__streams.every(s=>s.getTracks().every(t=>t.readyState==='ended'))));
 await cp.getByRole('button',{name:'Back',exact:true}).last().click();
 await cp.getByRole('heading',{name:'Stepworks',exact:true}).waitFor();
});


} else {
 limitations.push('This WebKit run lacks MediaStream. Capture and audio require separate verification. This report does not cover physical phones or native Safari.');
 await check('unavailable media APIs retain pointer fallback and retry',async()=>{
  await cp.goto(base+'/play/foot-letters');
  await cp.getByRole('button',{name:'Camera',exact:true}).click();
  await cp.getByRole('button',{name:'Use camera',exact:true}).click();
  await cp.getByRole('button',{name:/retry/i}).waitFor();
  await cp.getByRole('button',{name:'Keep using the pointer',exact:true}).click();
  await cp.getByRole('dialog').waitFor({state:'hidden'});
  assert.equal(new URL(cp.url()).pathname,'/play/foot-letters');
 });
}
await check('tablet touch controls and portrait/landscape layouts stay usable',async()=>{
 const tablet=await browser.newContext({viewport:{width:1024,height:1366},hasTouch:true,isMobile:true});
 const tp=await tablet.newPage();await tp.goto(base+'/play/petri-match');await tp.locator('canvas').waitFor();
 const frame=()=>tp.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r))));
 await frame();
 const chip=()=>tp.locator('canvas').evaluate(c=>Array.from(c.getContext('2d').getImageData(22*c.width/c.clientWidth,82*c.height/c.clientHeight,1,1).data));
 const before=await chip();await tp.touchscreen.tap(22,82);await frame();assert.notDeepEqual(await chip(),before);
 assert.equal(new URL(tp.url()).pathname,'/play/petri-match');
 for(const size of [{width:1024,height:1366},{width:1366,height:1024}]){
  await tp.setViewportSize(size);await tp.goto(base+'/');
  assert.ok(await tp.evaluate(()=>document.documentElement.scrollWidth<=Math.ceil(document.documentElement.getBoundingClientRect().width)+1),'tablet page overflows horizontally');
 }
 await tablet.close();
});

async function rideWithPointer() {
 const box=await page.locator('canvas').boundingBox();
 const move=x=>page.mouse.move(box.x+x*box.width,box.y+.55*box.height);
 const phase=value=>page.locator('.wall-ui[data-phase="'+value+'"]').waitFor({timeout:5000});
 const running=(direction,distance=1)=>page.waitForFunction(({direction,distance})=>{
  const ride=document.querySelector('.wall-ui[data-phase="running"]')?.dataset;
  return Number(ride?.distance)>distance &&
    (direction ? direction*Number(ride.x)>.5 : Math.abs(Number(ride.x))<.1);
 },{direction,distance},{timeout:12000});
 await phase('ready');
 await move(.8);
 await page.mouse.down();
 try {
  await phase('countdown');
  await running(1);
  await move(.2);
  await running(-1);
 } finally { await page.mouse.up() }
 await running(0);
 await page.getByRole('button',{name:'Pause',exact:true}).click();
 await phase('paused');
 const distance=Number(await page.locator('.wall-ui').getAttribute('data-distance'));
 assert.ok(distance>1);
 await page.getByRole('button',{name:'Resume',exact:true}).click();
 await running(0,distance);
}

await check(`all ${catalog.length} games open and accept pointer events, both sports steer and resume`,async()=>{
 await page.goto(base+'/');const cards=await page.locator('li button').evaluateAll(nodes=>nodes.map(n=>n.querySelector('[data-slot="card-title"]')?.textContent).filter(Boolean));
 assert.equal(cards.length,catalog.length);
 assert.deepEqual([...cards].sort(),catalog.map(game=>game.title).sort());
 const errors=[];
 page.on('pageerror',e=>errors.push(e.message));
 for(const name of cards){
  await page.getByRole('button').filter({has:page.getByText(name,{exact:true})}).click();
  await page.locator('canvas').waitFor();
  const game=catalog.find(g=>g.title===name);
  if(game.group==='sports') await rideWithPointer();
  else {
   await startMouseDrag(page,200,250,{dx:25,dy:10,timeout:3000});
   await page.mouse.up();
   await waitForClear(page,3000);
   await page.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(()=>resolve()))));
  }
  assert.equal(await page.locator('[data-stage-error]').count(),0,name);
  assert.deepEqual(errors,[],name);
  await page.getByRole('button',{name:'Back',exact:true}).click();
  await page.getByRole('heading',{name:'Stepworks',exact:true}).waitFor();
 }
});
await browser.close();
await evidence.verify();
await fs.writeFile(report,JSON.stringify({...evidence,cases,failures,limitations},null,2),{flag:'wx'});
console.log(report);
if(failures.length)process.exitCode=1;
