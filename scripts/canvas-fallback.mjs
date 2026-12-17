export function forceOffscreenContextFailure() {
 window.__offscreenAttempts=0;
 if(typeof OffscreenCanvas!=='undefined'){
  globalThis.OffscreenCanvas=class{
   constructor(width,height){this.width=width;this.height=height}
   getContext(){window.__offscreenAttempts++;return null}
  };
 }

 const get=HTMLCanvasElement.prototype.getContext;
 HTMLCanvasElement.prototype.getContext=function(type,...args){
  if(type==='2d'&&!this.isConnected){window.__offscreenAttempts++;return null}
  return get.call(this,type,...args);
 };
}
