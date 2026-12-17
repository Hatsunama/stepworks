import fs from 'node:fs/promises';
import {chromium} from 'playwright-core';
const all=process.argv.includes('--all');
const output=all?'public/art/catalog':'public/art/pilot';
const catalogIds=all?(await import('../src/games/registry.ts')).catalog.map(g=>g.id):['petri-match','tadpole-dish','slime-river'];
const requested=process.argv.slice(2).filter(arg=>arg!=='--all');
for(const id of requested){
 if(!catalogIds.includes(id))throw new Error('Unknown cover in this catalog: '+id);
}
const ids=requested.length?requested:catalogIds;
const browser=await chromium.launch({executablePath:process.env.BROWSER_EXECUTABLE||'C:/Program Files/BraveSoftware/Brave-Browser/Application/brave.exe',headless:true});
const context=await browser.newContext({viewport:{width:960,height:540},deviceScaleFactor:1});
await context.addInitScript(()=>{let seed=409;Math.random=()=>{seed|=0;seed=seed+0x6D2B79F5|0;let t=Math.imul(seed^seed>>>15,1|seed);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296}});
await fs.mkdir(output,{recursive:true});
const sceneDelay={'lung-choir':6000,'swat-choir':5200};
async function drawLetterCover(page){
 for(const x of [390,570]){
  await page.mouse.move(x+105,282);await page.mouse.down();
  for(let step=1;step<=56;step++){
   const angle=step/56*Math.PI*2;
   await page.mouse.move(x+Math.cos(angle)*105,282+Math.sin(angle)*105);
   await page.waitForTimeout(22);
  }
  await page.mouse.up();await page.waitForTimeout(90);
 }
 const progress=await page.locator('.stage-hud').innerText();
 if(progress!=='OO··')throw new Error('Foot Letters did not recognize both circles: '+progress);
 const corners=[[348,165],[620,165],[348,388],[620,388]];
 await page.mouse.move(...corners[0]);await page.mouse.down();
 for(let side=1;side<corners.length;side++){
  const [x,y]=corners[side-1];const [nextX,nextY]=corners[side];
  for(let step=1;step<=18;step++){
   await page.mouse.move(x+(nextX-x)*step/18,y+(nextY-y)*step/18);
   await page.waitForTimeout(19);
  }
 }
}
try{
for(const id of ids){
 const page=await context.newPage();const errors=[];page.on('pageerror',e=>errors.push(e.message));
 await page.goto((process.env.ART_BASE_URL||'http://127.0.0.1:4787')+'/play/'+id);await page.locator('canvas').waitFor();await page.waitForTimeout(sceneDelay[id]??400);
 if(id==='foot-letters'){
  await drawLetterCover(page);
 }else if(id==='late-self'){
  await page.mouse.move(300,215);await page.mouse.down();
  for(let i=0;i<140;i++){
   await page.mouse.move(480-Math.cos(i*.035)*180,270+Math.sin(i*.055)*100);
   await page.waitForTimeout(19);
  }
 }else if(id==='pocket-wells'){
  await page.mouse.move(205,190);await page.mouse.down();await page.waitForTimeout(950);await page.mouse.up();
  await page.mouse.move(310,360);await page.mouse.down();await page.waitForTimeout(950);
 }else if(id==='crossed-wire'){
  await page.mouse.move(192,254);await page.mouse.down();await page.waitForTimeout(2450);
 }else if(all||id==='slime-river'){
  await page.mouse.move(240,300);await page.mouse.down();
  for(let i=0;i<38;i++){await page.mouse.move(240+i*13,280+Math.sin(i*.13)*90);await page.waitForTimeout(16)}
  await page.mouse.up();
 }
 const backButtons=await page.getByRole('button',{name:'Back',exact:true}).count();
 if(backButtons!==1)throw new Error(id+' Stage did not stay active: '+await page.locator('body').innerText());
 const data=await page.locator('canvas').evaluate(canvas=>{
  const dest=document.createElement('canvas');dest.width=960;dest.height=540;
  const ctx=dest.getContext('2d');ctx.drawImage(canvas,0,0,960,540);
  const pixels=ctx.getImageData(0,0,960,540).data;
  for(let i=4;i<pixels.length;i+=4){
   if(pixels[i]!==pixels[0]||pixels[i+1]!==pixels[1]||pixels[i+2]!==pixels[2]||pixels[i+3]!==pixels[3])return dest.toDataURL('image/webp',.9).split(',')[1];
  }
  return '';
 });
 if(errors.length)throw new Error(id+': '+errors.join('\n'));
 const bytes=Buffer.from(data,'base64');if(bytes.length<1000)throw new Error('Empty cover: '+id);
 await fs.writeFile(output+'/'+id+'.webp',bytes);console.log(id+' '+bytes.length+' bytes');
 await page.close();
}
}finally{await browser.close()}

