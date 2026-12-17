import {verifyTouchDrag} from './verify-gesture.mjs';
import assert from 'node:assert/strict';
import {randomUUID} from 'node:crypto';
import {PhoneUnavailable, runPhoneChecks, selectedPhoneGames, verifyPhoneRun, verifyRide, backToLibrary, assertPlayable} from './physical-phones.mjs';
const {catalog}=await import('../src/games/registry.ts');
const focus=selectedPhoneGames(catalog);
const dir=focus?'artifacts/phone-focused':'artifacts';
const wallSports=new Set(catalog.filter(game=>game.group==='sports').map(game=>game.id));
const cameraGame=focus?.find(id=>!wallSports.has(id))??'foot-letters';

async function run(device){
 // Chromium resolves *.localhost to loopback. A per-run origin lets closing this
 // one tab expire its native one-time grant even if older QA tabs remain open.
 const base=`http://stepworks-${randomUUID()}.localhost:4787`;
 const games=focus??catalog.map(game=>game.id);
 return verifyPhoneRun({device,base,catalog,dir,games,scope:focus?'focused':'all',kind:'verification'},async(session,report,out)=>{
 const {name}=device;
 const {context,page,checkForeground,startCamera}=session;
 const {failures}=report,cases=['first marked production library'],cameraPermissionStates=[];
 Object.assign(report,{cameraGame,cameraOrigin:base,cameraPermissionStates,cases});
 async function check(label,fn){try{await checkForeground();await fn();await assertPlayable(page);cases.push(label)}catch(e){if(e instanceof PhoneUnavailable)throw e;failures.push({label,error:e.message});console.error(name+' '+label+': '+e.message)}}
 await page.addInitScript(()=>{
  window.__drawnText=[];window.__streams=[];
  const text=CanvasRenderingContext2D.prototype.fillText;
  CanvasRenderingContext2D.prototype.fillText=function(s,...args){window.__drawnText.push(String(s));if(window.__drawnText.length>200)window.__drawnText.shift();return text.call(this,s,...args)};
  if(navigator.mediaDevices){const get=navigator.mediaDevices.getUserMedia.bind(navigator.mediaDevices);navigator.mediaDevices.getUserMedia=async function(opts){const stream=await get(opts);window.__streams.push(stream);return stream};}
 });
 const cdp=await context.newCDPSession(page);
 async function tap(locator){await locator.scrollIntoViewIfNeeded();const b=await locator.boundingBox();assert.ok(b);await cdp.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x:b.x+b.width/2,y:b.y+b.height/2}]});await cdp.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});}
 async function point(x,y){await cdp.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x,y}]});await cdp.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});}
 if(!focus||focus.includes('petri-match'))await check('touch switch remains on Petri and changes puck mode',async()=>{
  await page.goto(base+'/play/petri-match');await page.locator('canvas').waitFor();await point(22,82);
  await page.waitForFunction(()=>window.__drawnText.includes('cell'));
  assert.equal(new URL(page.url()).pathname,'/play/petri-match');
  await page.screenshot({path:out+'/'+name+'-petri.png'});
 });
 await check(focus?'selected games accept real mobile touch events without runtime errors':'all games accept real mobile touch events without runtime errors',async()=>{
  for(const id of games){
   const {title}=catalog.find(game=>game.id===id);
   await checkForeground();
   await page.goto(base+'/');await tap(page.getByRole('button').filter({has:page.getByText(title,{exact:true})}));await page.locator('canvas').waitFor();
   const box=await page.locator('canvas').boundingBox();
   const sport=wallSports.has(id);
   await assertPlayable(page);
   if(sport){
    await verifyRide(page,cdp,tap,checkForeground,()=>page.screenshot({path:out+'/'+name+'-'+id+'-steering.png'}));
   }else{
    const x=box.x+box.width*.4,y=box.y+box.height*.45;
    await verifyTouchDrag(page,cdp,{x,y},'touchEnd',async move=>{
     for(let i=1;i<=8;i++)await move({x:x+i*5,y:y+i*3});
    });
   }
   await checkForeground();
   await backToLibrary(page,tap);
  }
 });
 await check('malformed and inherited routes recover on the phone',async()=>{
  for(const id of ['constructor','toString','__proto__','%']){await page.goto(base+'/play/'+id);await page.getByText('That game is not in the dish',{exact:true}).waitFor()}
 });
 if(!focus||focus.includes('sigil-melt'))await check('Sigil renders its bounded silhouette',async()=>{
  await page.goto(base+'/play/sigil-melt');await page.waitForFunction(()=>/sigil \d+/.test(document.body.innerText));
  const count=Number((await page.locator('body').innerText()).match(/sigil (\d+)/)[1]);assert.ok(count>0&&count<6000);
  await page.screenshot({path:out+'/'+name+'-sigil.png'});
 });
 await check('real camera acquires, calibrates and stops on explicit cancellation',async()=>{
  await page.goto(base+'/play/'+cameraGame);await tap(page.getByRole('button',{name:'Camera',exact:true}));cameraPermissionStates.push(await startCamera(()=>tap(page.getByRole('button',{name:'Use camera',exact:true}))));
  await page.waitForFunction(()=>window.__streams.length>0,null,{timeout:12000});
  await page.getByRole('dialog').waitFor({state:'hidden',timeout:12000});
  const live=await page.evaluate(()=>window.__streams.flatMap(s=>s.getTracks()).map(t=>({kind:t.kind,state:t.readyState})));
  assert.ok(live.some(t=>t.kind==='video'&&t.state==='live'));
  await tap(page.getByRole('button',{name:'Camera',exact:true}));await tap(page.getByRole('button',{name:'Turn off camera',exact:true}));
  assert.ok(await page.evaluate(()=>window.__streams.every(s=>s.getTracks().every(t=>t.readyState==='ended'))));
 });
 await check('real camera stops on leaving the match',async()=>{
  await page.goto(base+'/play/'+cameraGame);await tap(page.getByRole('button',{name:'Camera',exact:true}));cameraPermissionStates.push(await startCamera(()=>tap(page.getByRole('button',{name:'Use camera',exact:true}))));
  await page.waitForFunction(()=>window.__streams.length>0,null,{timeout:12000});
  await page.getByRole('dialog').waitFor({state:'hidden',timeout:12000});await backToLibrary(page,tap);
  await page.getByRole('heading',{name:'Stepworks',exact:true}).waitFor();
  assert.ok(await page.evaluate(()=>window.__streams.every(s=>s.getTracks().every(t=>t.readyState==='ended'))));
 });
 report.info=await page.evaluate(()=>({userAgent:navigator.userAgent,width:innerWidth,height:innerHeight,dpr:devicePixelRatio}));
 });
}
await runPhoneChecks(run);
