import {verifyTouchDrag} from './verify-gesture.mjs';
import assert from 'node:assert/strict';
import {PhoneUnavailable, runPhoneChecks, selectedPhoneGames, verifyPhoneRun, verifyRide, backToLibrary, waitForCenter, assertPlayable} from './physical-phones.mjs';
const all=process.argv.includes('--all');
const {catalog}=await import('../src/games/registry.ts');
const focus=selectedPhoneGames(catalog);
const base='http://127.0.0.1:4787';const dir=focus?'artifacts/phone-focused':all?'artifacts/art-rollout':'artifacts/art-pilot';
const ids=focus??(all?catalog.map(g=>g.id):['tadpole-dish','petri-match','slime-river']);
async function run(device){
 return verifyPhoneRun({device,base,catalog,dir,games:ids,scope:focus?'focused':all?'all':'pilot',kind:'art-verification'},async(session,report,out)=>{
 const {name}=device;
 const {context,page,checkForeground}=session;
 const {failures}=report,metrics=report.metrics=[];
  for(const id of ids){
   await checkForeground();
   try{
    const cover=page.locator('[data-pilot-cover="'+id+'"]');await cover.scrollIntoViewIfNeeded();await cover.evaluate(img=>img.decode());
   }catch(e){failures.push({id,case:'card',error:e.message})}
  }
  await checkForeground();await page.evaluate(()=>window.scrollTo(0,0));await page.locator('[data-pilot-cover]').first().waitFor();await page.locator('[data-pilot-cover]').evaluateAll(ns=>Promise.all(ns.filter(n=>{const r=n.getBoundingClientRect();return r.top<innerHeight&&r.bottom>0}).map(n=>n.decode())));await page.screenshot({path:out+'/'+name+'-library.png'});
  const cdp=await context.newCDPSession(page);
  async function tap(locator) {
   await locator.scrollIntoViewIfNeeded(); const r=await locator.boundingBox();assert.ok(r);
   await cdp.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x:r.x+r.width/2,y:r.y+r.height/2}]});
   await cdp.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});
  }
  for(const id of ids){
   await checkForeground();
   try{
    await page.goto(base+'/play/'+id);await page.locator('canvas').waitFor();await page.waitForTimeout(450);
    await checkForeground();
    const {w,h}=await page.evaluate(()=>({w:innerWidth,h:innerHeight}));
    await page.screenshot({path:out+'/'+name+'-'+id+'-idle.png'});
    const sport=catalog.find(game=>game.id===id).group==='sports';
    await assertPlayable(page);
    if(sport)await verifyRide(page,cdp,tap,checkForeground);
    await checkForeground();
    let timing;
    await verifyTouchDrag(page,cdp,{x:w*.35,y:h*.5},'touchCancel',async move=>{
     const sampling=page.evaluate(()=>Promise.race([
      new Promise(resolve=>{const times=[];let last=performance.now();function step(t){times.push(t-last);last=t;if(times.length<61)requestAnimationFrame(step);else{const a=times.slice(1).sort((x,y)=>x-y);resolve({p50:a[30],p90:a[54],max:a.at(-1),mean:a.reduce((x,y)=>x+y,0)/a.length})}}requestAnimationFrame(step)}),
      new Promise((_,reject)=>setTimeout(()=>reject(new Error('frame sampling stalled')),7000))
     ]));
     async function drag(){
      for(let n=0;n<28;n++){await move({x:w*(.35+n*.012),y:h*(.5+.16*Math.sin(n*.23))});await page.waitForTimeout(24)}
     }
     [timing]=await Promise.all([sampling,drag()]);
     metrics.push({id,...timing});
    },()=>page.screenshot({path:out+'/'+name+'-'+id+'-active.png'}));
    if(sport)await waitForCenter(page);
    await page.waitForTimeout(650);await page.screenshot({path:out+'/'+name+'-'+id+'-recover.png'});
    assert.ok(timing.p90<=50,'active p90 frame interval '+timing.p90.toFixed(1)+'ms exceeds 50ms');
    assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false);
    await assertPlayable(page);
    await checkForeground();await tap(page.getByRole('button',{name:sport?'Kinect controls':'Camera',exact:true}));await page.getByRole('dialog').waitFor();await tap(page.getByRole('button',{name:'Cancel',exact:true}));
    await page.getByRole('dialog').waitFor({state:'hidden'});
    await checkForeground();await backToLibrary(page,tap);
   }catch(e){if(e instanceof PhoneUnavailable)throw e;failures.push({id,case:'touch/cancellation/recovery',error:e.message})}
  }
 });
}
await runPhoneChecks(run,base);
