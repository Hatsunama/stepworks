import {beginEvidence, reportPath} from './release-evidence.mjs'
import {exercisePointers} from '../tests/fixtures/stage-input.mjs';
import assert from 'node:assert/strict';
import {execFile} from 'node:child_process';
import fs from 'node:fs/promises';
import {promisify} from 'node:util';
import {chromium} from 'playwright-core';
import {forceOffscreenContextFailure} from './canvas-fallback.mjs';
import {PhoneUnavailable, runPhoneChecks, selectedPhoneGames, acquirePhoneSession} from './physical-phones.mjs';
const all=process.argv.includes('--all');
const {catalog}=await import('../src/games/registry.ts');
const focus=selectedPhoneGames(catalog);
const physical=process.argv.includes('--phones');
const traceMemory=process.argv.includes('--phone-memory');
const noOffscreen=process.argv.includes('--no-offscreen');
if(focus&&!physical)throw new Error('--games requires --phones');
if(traceMemory&&!physical)throw new Error('--phone-memory requires --phones');
const base=process.env.ART_BASE_URL||'http://127.0.0.1:4787',outputRoot=focus?'artifacts/phone-focused':all?'artifacts/art-rollout':'artifacts/art-pilot';
const evidence=await beginEvidence(base);
const ids=focus??(all?catalog.map(g=>g.id):['tadpole-dish','petri-match','slime-river']);
const runFile=promisify(execFile);

async function phoneMemory(device,phase,game,inputStarted){
 const at=new Date().toISOString();
 const elapsedMs=inputStarted===undefined?null:Math.round(performance.now()-inputStarted);
 const adb=(...args)=>runFile('adb',['-s',device.serial,'shell',...args],{timeout:8000,windowsHide:true});
 const [chrome,system]=await Promise.allSettled([adb('dumpsys','meminfo','com.android.chrome'),adb('cat','/proc/meminfo')]);
 const lines=(sample,pattern)=>sample.status==='fulfilled'?sample.value.stdout.split(/\r?\n/).filter(line=>pattern.test(line)):[];
 return {game,phase,at,elapsedMs,
  chrome:lines(chrome,/^\s*(?:\*\* MEMINFO in pid|TOTAL PSS:|TOTAL\s+\d+|Native Heap\s+\d+|Graphics\s+\d+|No process found)/),
  system:lines(system,/^(?:MemTotal|MemFree|MemAvailable|SwapTotal|SwapFree):/),
  errors:[chrome,system].flatMap(sample=>sample.status==='rejected'?[sample.reason.message]:[]),
 };
}

async function acquireDesktopSession(){
 const browser=await chromium.launch({executablePath:'C:/Program Files/BraveSoftware/Brave-Browser/Application/brave.exe',headless:true});
 const context=await browser.newContext({viewport:{width:1440,height:900},hasTouch:true});
 const page=await context.newPage();
 return {page,checkForeground:()=>page.bringToFront(),close:()=>browser.close()};
}
async function run(device){
 const {name,port}=device;const report=reportPath(noOffscreen?outputRoot+'/no-offscreen':outputRoot,name+'-30-'+(focus?'focused':all?'full':'pilot'),evidence);
 const out=report.slice(0,-5);
 await fs.mkdir(out,{recursive:true});
 const session=port?await acquirePhoneSession(device,base):await acquireDesktopSession();
 const {page,checkForeground,close}=session;
 const failures=[],runs=[],errors=[],memory=[];page.on('pageerror',e=>errors.push(e.message));
 try{
 if(port){
  const {verifyMarkedLibrary}=await import('./physical-phones.mjs');
  await verifyMarkedLibrary(session,catalog);
 }
 if(noOffscreen)await page.addInitScript(forceOffscreenContextFailure);
 await page.goto(base);await checkForeground();await page.locator('li button').first().waitFor();
 const titles=await page.locator('li [data-slot="card-title"]').allTextContents();assert.equal(titles.length,catalog.length);
 assert.deepEqual([...titles].sort(),catalog.map(game=>game.title).sort());
 const routes=port?ids:titles;
 for(const item of routes){
  await checkForeground();
  let id=port?item:null,result,inputStarted;
  const timers=[],pending=[];
  const measure=async phase=>memory.push(await phoneMemory(device,phase,id,inputStarted));
  try{
   if(id)await page.goto(base+'/play/'+id);
   else{await page.goto(base);await page.getByRole('button').filter({has:page.getByText(item,{exact:true})}).click();id=new URL(page.url()).pathname.split('/').at(-1)}
   await page.locator('canvas').waitFor();await page.waitForTimeout(150);await checkForeground();
   const duration=ids.includes(id)?8500:700;
   if(traceMemory){
    await measure('before-input');
    inputStarted=performance.now();
    for(const ms of [4000,8000])timers.push(setTimeout(()=>pending.push(measure(`input-${ms/1000}s`)),ms));
   }
   result=await page.evaluate(exercisePointers,{duration,id,wall:catalog.find(g=>g.id===id).group==='sports'});
   await checkForeground();assert.equal(result.survivors,15);assert.equal(result.rejoined,30);assert.equal(result.remaining,0);
   if(noOffscreen){
    result.offscreenContextAttempts=await page.evaluate(()=>window.__offscreenAttempts);
    assert.ok(result.offscreenContextAttempts>0,'forced-null fixture did not intercept offscreen context creation');
   }
   assert.equal(await page.locator('[data-stage-error]').count(),0);
   if(ids.includes(id))await page.screenshot({path:out+'/'+name+'-30-'+id+'.png'});
   if(traceMemory)await measure('before-back');
   await checkForeground();
   await page.getByRole('button',{name:'Back',exact:true}).click();await page.getByRole('heading',{name:'Stepworks',exact:true}).waitFor();
   result.recoveredToLibrary=true;
   if(ids.includes(id))assert.ok(result.p90<=(port?50:60),'30-input p90 '+result.p90+'ms exceeds budget');
   runs.push({id,...result});
  }catch(e){if(e instanceof PhoneUnavailable)throw e;failures.push({id:id||item,error:e.message,measurement:result})}
  finally{timers.forEach(clearTimeout);await Promise.all(pending)}
 }
 assert.deepEqual(errors,[]);assert.equal(runs.length,port?ids.length:catalog.length,'expected every requested game to finish');
 }catch(e){failures.push({error:e.message})}finally{
  await close();
  if(traceMemory)memory.push(await phoneMemory(device,'after-close',null));
 }
 await evidence.verify();
 const result={...evidence,device:name,runs,failures,forcedOffscreenContextFailure:noOffscreen,memory:traceMemory?memory.sort((a,b)=>a.at.localeCompare(b.at)):undefined,scope:focus?ids:port&&!all?'3 pilot games':`all ${catalog.length} games`,limitation:'Synthetic concurrent input is a software load test, not 30 physical people or fingers.'};
 await fs.writeFile(report,JSON.stringify(result,null,2));console.log(JSON.stringify(result));return result;
}
if(physical)await runPhoneChecks(run,base);else if((await run({name:'desktop'})).failures.length)process.exitCode=1;

