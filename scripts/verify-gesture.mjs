import assert from 'node:assert/strict';

// Stage publishes these IDs only after a successful game frame. Each verified
// gesture starts alone and must keep the same pointer through movement.
async function waitForPointer(page,phase,id,timeout=12000){
 const result=await page.waitForFunction(({phase,id})=>{
  if(document.querySelector('[data-stage-error]'))throw new Error('Stage stopped during '+phase);
  const state=document.querySelector('canvas')?.dataset;
  if(!state)return false;
  const {activePointers:active,movedPointers:moved}=state;
  if(phase==='press')return active && !active.includes(',') && active;
  if(phase==='movement')return active===id && moved===id;
  return active==='' && moved==='';
 },{phase,id},{timeout});
 return result.jsonValue();
}

export const waitForClear=(page,timeout)=>waitForPointer(page,'release',null,timeout);

export async function startMouseDrag(page,x,y,{dx=12,dy=8,timeout=12000}={}){
 await waitForClear(page,timeout);
 await page.mouse.move(x,y);
 await page.mouse.down();
 try{
  const id=await waitForPointer(page,'press',null,timeout);
  // A slow frame can suppress velocity. Keep dragging over separate frames.
  for(let step=1;step<=12;step++){
   await page.mouse.move(x+dx*step,y+dy*step);
   const frame=await page.waitForFunction(()=>new Promise(resolve=>requestAnimationFrame(()=>{
    const state=document.querySelector('canvas')?.dataset;
    resolve({fatal:!!document.querySelector('[data-stage-error]'),active:state?.activePointers,moved:state?.movedPointers});
   })),null,{timeout});
   const moved=await frame.jsonValue();
   await frame.dispose();
   assert.ok(!moved.fatal,'Stage stopped during movement');
   assert.equal(moved.active,id,'Stage lost the held pointer');
   if(moved.moved===id)return;
  }
  assert.fail('Stage did not consume held pointer movement');
 }catch(error){
  await page.mouse.up();
  throw error;
 }
}

export async function verifyTouchDrag(page,cdp,start,endType,drag,capture){
 await waitForClear(page);
 const dispatch=(type,point)=>cdp.send('Input.dispatchTouchEvent',{type,touchPoints:point?[point]:[]});
 await dispatch('touchStart',start);
 try{
  const id=await waitForPointer(page,'press');
  await drag(point=>dispatch('touchMove',point));
  await waitForPointer(page,'movement',id);
  await capture?.();
 }finally{
  await dispatch(endType);
 }
 await waitForClear(page);
}
