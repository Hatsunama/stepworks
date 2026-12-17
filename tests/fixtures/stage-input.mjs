export async function exercisePointers({duration,id,wall=false}) {
  const canvas=document.querySelector('canvas'), box=canvas.getBoundingClientRect()
  const capture=new Set(), originals={}
  for(const [method,op] of [['setPointerCapture','add'],['hasPointerCapture','has'],['releasePointerCapture','delete']]){
    originals[method]=canvas[method]
    canvas[method]=id=>id>=1000?capture[op](id):originals[method].call(canvas,id)
  }
  const all=Array.from({length:30},(_,i)=>1000+i)
  const frames=[]
  let moves=0
  function send(type,ids,t){
    for(const pointerId of ids){
      const i=pointerId-1000
      const clientX=box.left+box.width*(.1+(i%6)*.155+Math.sin(t*.004+i)*.035)
      const clientY=box.top+box.height*(.2+Math.floor(i/6)*.14+Math.cos(t*.004+i)*.016)
      canvas.dispatchEvent(new PointerEvent(type,{bubbles:true,pointerId,pointerType:'touch',isPrimary:i===0,clientX,clientY,buttons:type==='pointercancel'?0:1,button:type==='pointermove'?-1:0}))
      if(type==='pointermove')moves++
    }
  }
  function healthy(){
    const fatal=document.querySelector('[data-stage-error]')
    if(fatal)throw new Error('Stage stopped: '+fatal.innerText)
  }
  async function consumed(expected,moving=false){
    // Stage registered its animation callback before the probe. Allow a second
    // frame for a zero-dt tick. Always read back after the event.
    const key=moving?'movedPointers':'activePointers'
    for(let i=0;i<3;i++){
      await new Promise(r=>requestAnimationFrame(r))
      healthy()
      const raw=canvas.dataset[key]
      if(raw===undefined)continue
      const actual=raw?raw.split(',').map(Number).sort((a,b)=>a-b):[]
      if(actual.join()===expected.join())return actual
    }
    throw new Error('Expected consumed '+key+' '+expected+' got '+canvas.dataset[key])
  }
  try{
    const initial=performance.now()
    send('pointerdown',all,initial)
    const joined=await consumed(all)
    const ride=document.querySelector('.wall-ui')
    if(wall){
      while(ride?.dataset.phase!=='running'||Number(ride.dataset.distance)<=0||Number(ride.dataset.x)>=-.1){
        healthy()
        if(performance.now()-initial>12000)throw new Error('Ride failed to start and steer')
        await new Promise(r=>requestAnimationFrame(r))
      }
    }
    const start=performance.now()
    let last=start
    await new Promise((resolve,reject)=>{
      const deadline=setTimeout(()=>reject(new Error('30-input sampling stalled')),duration+6000)
      function step(t){
        try{
          healthy()
          if(t-start>=1000)frames.push(t-last)
          last=t
          send('pointermove',all,t)
          if(t-start<duration)requestAnimationFrame(step)
          else{clearTimeout(deadline);resolve()}
        }catch(error){clearTimeout(deadline);reject(error)}
      }
      requestAnimationFrame(step)
    })
    const moved=await consumed(all,true)
    const response=wall?{distance:Number(ride.dataset.distance),x:Number(ride.dataset.x)}:document.querySelector('.stage-hud')?.innerText
    if(id==='step-soup'&&!/^prints [1-9]/.test(response))throw new Error('Missing footprint response')
    send('pointercancel',all.slice(0,15),last)
    const survivors=await consumed(all.slice(15))
    send('pointerdown',all.slice(0,15),last+32)
    const rejoined=await consumed(all)
    send('pointermove',all,last+180)
    await consumed(all,true)
    send('pointercancel',all,last+200)
    const cancelled=await consumed([])
    send('pointerdown',all,last+220)
    await consumed(all)
    window.dispatchEvent(new Event('blur'))
    const remaining=await consumed([])
    const a=frames.filter(n=>n>0).sort((a,b)=>a-b)
    const measured=duration>1000
    if(measured&&!a.length)throw new Error('Missing frame samples')
    return {inputMode:'30 synthetic DOM pointer channels; capture shim only for synthetic IDs',
      consumed:{joined,moved,survivors,rejoined,cancelled,remaining},response,
      participants:joined.length,moves,survivors:survivors.length,rejoined:rejoined.length,remaining:remaining.length,
      workload:measured?'measured':'smoke',samples:a.length,p50:a[Math.floor(a.length*.5)]??null,p90:a[Math.floor(a.length*.9)]??null,max:a.at(-1),duration}
  }finally{Object.assign(canvas,originals)}
}
