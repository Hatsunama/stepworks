import {clamp,mulberry32} from "../engine/draw.ts";
import type {Fluid} from "../engine/fluid.ts";
const TAU=Math.PI*2;
type C=CanvasRenderingContext2D;
function gradient(c:C,x:number,y:number,w:number,h:number,colors:string[]){
 const g=c.createLinearGradient(x,y,w,h);colors.forEach((s,i)=>g?.addColorStop(i/(colors.length-1),s));return g??colors[0];
}
function oval(c:C,x:number,y:number,rx:number,ry:number,color:string){c.beginPath();c.ellipse(x,y,rx,ry,0,0,TAU);c.fillStyle=color;c.fill();}
function layer(w:number,h:number,paint:(c:C)=>void){
 if(typeof document==="undefined")return null;
 const cv=document.createElement("canvas"),s=Math.min(1,2048/Math.max(w,h),Math.sqrt(2_000_000/(w*h)));
 cv.width=Math.max(1,Math.floor(w*s));cv.height=Math.max(1,Math.floor(h*s));const c=cv.getContext("2d");
 if(!c)return null;c.scale(cv.width/w,cv.height/h);paint(c);return cv;
}
function cliff(c:C,w:number,h:number){
 c.fillStyle=gradient(c,0,0,w,h,["#143938","#071d2a","#10252e"]);c.fillRect(0,0,w,h);
 const r=mulberry32(3988);
 for(let col=0;col<13;col++){
  const x=col*w/12,span=w/11;
  c.beginPath();c.moveTo(x-span*.8,-10);c.lineTo(x+span*.6,-10);
  c.bezierCurveTo(x+span,h*.28,x-span*.5,h*.58,x+span*.8,h+10);
  c.lineTo(x-span*.6,h+10);c.bezierCurveTo(x-span*1.2,h*.55,x+span*.3,h*.21,x-span*.8,-10);
  c.fillStyle=gradient(c,x,0,x+span,h,["#34554b","#102a32","#223b3a"]);c.fill();
 }
 for(let i=0;i<115;i++){
  const x=r()*w,y=r()*h,s=2+r()*Math.min(w,h)*.028;
  oval(c,x,y,s*1.6,s*.7,"#0a2028");oval(c,x-s*.1,y-s*.2,s*1.5,s*.65,i%3?"#35564d":"#527363");
 }
 for(let side=0;side<2;side++)for(let i=0;i<28;i++){
  const x=side?w-w*r()*.1:w*r()*.1,y=r()*h,s=4+r()*Math.min(w,h)*.02;
  c.strokeStyle="#5d9871";c.lineWidth=1;c.beginPath();c.moveTo(x,y+s*2);c.quadraticCurveTo(x+s,y,x,y-s);c.stroke();
  oval(c,x,y,s,s*.42,i%3?"#6c9b65":"#b5c97b");
 }
 // Tiny cave blooms, rooted in the background rather than fake interactive objects.
 for(let i=0;i<18;i++){
  const x=r()*w,y=h*(.12+r()*.78),s=3+r()*7;
  c.fillStyle="#a8c4b6";c.fillRect(x-1,y,2,s*1.6);
  oval(c,x,y,s*1.8,s*.65,i%2?"#dfb28e":"#92c7bb");oval(c,x-s*.4,y-s*.2,s*.4,s*.13,"#f1e8bc");
 }
}
export function createSlimeFallArt(w:number,h:number,fw:number,fh:number){
 const backdrop=layer(w,h,c=>cliff(c,w,h));const canvas=typeof document==="undefined"?null:document.createElement("canvas");
 if(canvas){canvas.width=fw;canvas.height=fh;}
 const off=canvas?.getContext("2d"),texture=off?.createImageData(fw,fh);
 const preference=globalThis.matchMedia?.("(prefers-reduced-motion: reduce)");
 return(c:C,f:Readonly<Fluid>,time:number)=>{
  c.save();c.globalAlpha=1;
  if(backdrop)c.drawImage(backdrop,0,0,w,h);else{c.fillStyle="#153a3e";c.fillRect(0,0,w,h);}
  const t=preference?.matches?0:time;
  if(off&&texture&&canvas){
   for(let y=0;y<fh;y++)for(let x=0;x<fw;x++){
    const i=y*fw+x,p=i*4,d=clamp(f.dens[i],0,1);
    const slope=f.dens[y*fw+Math.min(fw-1,x+1)]-f.dens[y*fw+Math.max(0,x-1)];
    const fold=.5+.5*Math.sin(x*.28+Math.sin(y*.11)*1.6-t*.7);
    const shine=Math.max(0,1-Math.abs(fold-.78)*9)*Math.min(1,d+.2);
    texture.data[p]=20+45*fold+85*shine+35*Math.max(0,-slope);
    texture.data[p+1]=97+74*fold+64*shine;
    texture.data[p+2]=105+53*fold+46*shine;
    texture.data[p+3]=Math.round(d*218);
   }
   off.putImageData(texture,0,0);c.imageSmoothingEnabled=true;c.drawImage(canvas,0,0,w,h);
  }else{
   c.fillStyle="#439d97";for(let y=0;y<fh;y++)for(let x=0;x<fw;x++){c.globalAlpha=clamp(f.dens[y*fw+x],0,1)*.85;c.fillRect(x*w/fw,y*h/fh,w/fw+.2,h/fh+.2);}c.globalAlpha=1;
  }
  // Current field velocity bends and stretches the surface highlights.
  for(let n=0;n<54;n++){
   const u=(n*.61803398875)%1,v=(n*.38196601125+t*.022)%1;
   const gx=Math.min(fw-1,Math.floor(u*fw)),gy=Math.min(fh-1,Math.floor(v*fh)),i=gy*fw+gx;
   if(f.dens[i]<.22)continue;
   const x=u*w,y=v*h,stretch=clamp(Math.abs(f.vy[i])*.025,0,18);
   c.globalAlpha=.18+Math.min(.3,f.dens[i]*.18);c.strokeStyle="#e1ffe0";c.lineWidth=.8;
   c.beginPath();c.moveTo(x,y);c.quadraticCurveTo(x+clamp(f.vx[i]*.06,-9,9),y+7,x,y+12+stretch);c.stroke();
  }
  c.globalAlpha=1;c.fillStyle=gradient(c,0,0,0,Math.min(70,h*.13),["#15323c","#15323c00"]);c.fillRect(0,0,w,Math.min(70,h*.13));
  c.restore();
 };
}
type Car=Readonly<{x:number;lane:number;flipped:boolean;flipT:number;hue:number}>;
function raceway(c:C,w:number,h:number){
 c.fillStyle=gradient(c,0,0,0,h,["#112f38","#24494b","#112a33"]);c.fillRect(0,0,w,h);
 const laneH=h/5;
 for(let l=0;l<4;l++){
  const y=laneH*(l+1),half=laneH*.37;
  c.fillStyle=gradient(c,0,y-half,0,y+half,["#24363f","#344d50","#1a3039"]);c.fillRect(0,y-half,w,half*2);
  c.strokeStyle="#78918c50";c.lineWidth=1;c.beginPath();c.moveTo(0,y-half);c.lineTo(w,y-half);c.stroke();
  c.setLineDash([16,20]);c.strokeStyle="#d8d9bc70";c.beginPath();c.moveTo(0,y);c.lineTo(w,y);c.stroke();c.setLineDash([]);
  for(let x=0;x<w;x+=30){c.fillStyle=(Math.floor(x/30)%2)?"#d9d7b9":"#b66055";c.fillRect(x,y+half,28,3);}
 }
 const rnd=mulberry32(571);
 for(let n=0;n<180;n++){c.fillStyle=n%3?"#bad3c510":"#000c151c";c.fillRect(rnd()*w,rnd()*h,1+rnd()*2,1);}
 // Track-edge lights and miniature grandstand seats.
 for(let x=14;x<w;x+=24){
  c.fillStyle="#182833";c.fillRect(x,55,16,5);c.fillStyle=(Math.floor(x/24)%3)?"#578878":"#ba8c69";c.fillRect(x+1,53,14,3);
  oval(c,x,h-24,2,1.4,"#d3eeac");
 }
 c.fillStyle="#96ac9d";c.font="600 10px sans-serif";c.textAlign="center";c.fillText("STOMP  /  FLIP  /  ROLL",w/2,h-16);
}
export function createDerbyArt(){
 let width=0,height=0,background:HTMLCanvasElement|null=null;
 const preference=globalThis.matchMedia?.("(prefers-reduced-motion: reduce)");
 return(c:C,w:number,h:number,cars:readonly Car[],time:number)=>{
  if(width!==w||height!==h){width=w;height=h;background=layer(w,h,p=>raceway(p,w,h));}
  c.save();if(background)c.drawImage(background,0,0,w,h);else{c.fillStyle="#223f45";c.fillRect(0,0,w,h);}
  for(const car of cars){
   const y=h/5*(car.lane+1),progress=clamp((.8-car.flipT)/.8,0,1),reduced=preference?.matches===true;
   oval(c,car.x+1,y+11,22,5,"#071b26a6");
   c.save();c.translate(car.x,y);if(car.flipped)c.rotate(reduced?Math.PI/2:TAU*(1-Math.pow(1-progress,3)));
   const colors=car.hue>.66?["#ffe2a9","#db9954","#8b4c36"]:car.hue>.33?["#c5f1d0","#579990","#255f6c"]:["#ffc9bb","#d57269","#824452"];
   // Four independent tires, machined hubs and a curved metal body.
   for(const x of [-12,12])for(const wy of [-10,10]){
    c.fillStyle="#091d27";c.beginPath();c.roundRect(x-4,wy-3,8,6,2);c.fill();
    c.fillStyle="#abbab0";c.fillRect(x-2,wy-1,4,2);
   }
   c.beginPath();c.moveTo(-18,-6);c.bezierCurveTo(-18,-11,-10,-11,-5,-9);c.lineTo(11,-9);c.bezierCurveTo(21,-8,22,7,13,9);c.lineTo(-13,9);c.quadraticCurveTo(-20,8,-18,-6);
   c.fillStyle=gradient(c,-16,-10,10,10,colors);c.fill();c.strokeStyle=colors[0];c.lineWidth=.65;c.stroke();
   c.fillStyle="#102c3c";c.beginPath();c.roundRect(-5,-6,13,12,3);c.fill();
   c.fillStyle="#8bbfbd";c.beginPath();c.moveTo(3,-5);c.lineTo(7,-4);c.lineTo(7,4);c.lineTo(3,5);c.closePath();c.fill();
   c.fillStyle=colors[0];c.fillRect(-3,-6,3,12);c.fillStyle="#f4f6ca";c.fillRect(18,-5,2,3);c.fillRect(18,2,2,3);
   c.fillStyle="#ed8971";c.fillRect(-18,-5,2,3);c.fillRect(-18,2,2,3);
   c.fillStyle="#ffffff3a";c.fillRect(10,-4,5,1);c.fillRect(10,3,5,1);
   if(!reduced&&!car.flipped){c.strokeStyle="#a8d6c35c";c.lineWidth=1;c.beginPath();c.moveTo(-23,-7);c.lineTo(-29-(Math.sin(time*8+car.lane)+1)*3,-7);c.stroke();}
   c.restore();
   if(car.flipped&&progress<.42){c.globalAlpha=(.42-progress)/.42;c.strokeStyle="#f6e8a2";c.lineWidth=1.4;for(let k=0;k<6;k++){const a=k*TAU/6,rr=24+progress*25;c.beginPath();c.moveTo(car.x+Math.cos(a)*rr,y+Math.sin(a)*rr*.6);c.lineTo(car.x+Math.cos(a)*(rr+4),y+Math.sin(a)*(rr+4)*.6);c.stroke();}c.globalAlpha=1;}
  }
  c.restore();
 };
}

