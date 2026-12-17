import {startMouseDrag,verifyTouchDrag,waitForClear} from '../scripts/verify-gesture.mjs';
// Standalone Playwright regression against a running release. No evidence is generated.
import assert from 'node:assert/strict';
import {chromium} from 'playwright-core';

const browser=await chromium.launch({executablePath:process.env.BROWSER_EXECUTABLE||'C:/Program Files/BraveSoftware/Brave-Browser/Application/brave.exe'});
try{
 const page=await browser.newPage({viewport:{width:1440,height:900},hasTouch:true});
 page.setDefaultTimeout(4000);
 const url=(process.env.ART_BASE_URL||'http://127.0.0.1:4787')+'/play/fever-grid';
 await page.addInitScript(()=>{
  // Advance the stage clock by one stale frame on the first held move.
  const raf=window.requestAnimationFrame.bind(window);
  let offset=0;
  window.requestAnimationFrame=callback=>raf(t=>callback(t+offset));
  window.addEventListener('pointermove',e=>{if(e.buttons)offset=200},true);
 });
 const x=677,y=468;
 await page.goto(url);
 await page.locator('canvas[data-active-pointers=""]').waitFor();
 await page.mouse.move(x,y);
 await page.mouse.down();
 await page.locator('canvas[data-active-pointers="1"]').waitFor();
 await page.mouse.move(x+12,y+8);
 await page.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(()=>resolve()))));
 assert.equal(await page.locator('canvas').getAttribute('data-moved-pointers'),'','the stale move must be ignored');
 await page.mouse.up();
 await waitForClear(page);
 await page.goto(url);
 await startMouseDrag(page,x,y);
 await page.mouse.up();
 await waitForClear(page);
 const cdp=await page.context().newCDPSession(page);
 for(const end of ['touchEnd','touchCancel']){
  await page.goto(url);
  await verifyTouchDrag(page,cdp,{x,y},end,async move=>{
   for(let i=1;i<=8;i++)await move({x:x+i*5,y:y+i*3});
  });
 }
 await page.goto(url);
 await page.evaluate(()=>window.addEventListener('pointermove',e=>e.stopImmediatePropagation(),true));
 await assert.rejects(startMouseDrag(page,x,y),/did not consume/);
 await waitForClear(page);
 await page.evaluate(()=>document.body.setAttribute('data-stage-error',''));
 await assert.rejects(startMouseDrag(page,x,y),/Stage stopped/);
}finally{await browser.close()}
