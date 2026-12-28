import {sceneryGroundDepth,sceneryOverlayDepth} from "./oaks.ts";
/** One fixed, world-only 06:00 lighting configuration. */
export const DAWN = {
 ambient:0xa6b5da,
 lamp:0xffc477,
 emitter:0xfff0c7,
 radiusX:43,
 radiusY:30,
 intensity:.74,
 headOffset:21,
 headHeight:49,
 lampWidth:38,lampHeight:64,
} as const;
export const LAMP_POLE_HIT_X=11, LAMP_POLE_HIT_Y=12;
export function dawnEnabled(dev:boolean,request:string|null){return !(dev&&request==="off");}
export function dawnVisible(mode:string,enabled:boolean){return enabled&&(mode==="playing"||mode==="paused");}
export function lampPose(x:number,y:number){
 const left=x<320,dir=left?1:-1;
 return {frame:left?0:1,originX:left?10/38:27/38,originY:61/64,
   headX:x+dir*DAWN.headOffset,headY:y-DAWN.headHeight,
   groundX:x+dir*DAWN.headOffset,groundY:y+1};
}
export function lightWeight(d:number,intensity:number=DAWN.intensity){
 const t=Math.max(0,Math.min(1,(d-.15)/.85));
 return (1-t*t*(3-2*t))*intensity;
}
export function poolPixels(rx:number,ry:number,color:number,intensity:number){
 const w=rx*2+1,h=ry*2+1,rgba=new Uint8ClampedArray(w*h*4);
 for(let y=0;y<h;y++)for(let x=0;x<w;x++){
  const i=(y*w+x)*4,d=Math.hypot((x-rx)/rx,(y-ry)/ry);
  rgba[i]=(color>>16)&255;rgba[i+1]=(color>>8)&255;rgba[i+2]=color&255;
  rgba[i+3]=Math.round(255*lightWeight(d,intensity));
 }
 return {w,h,rgba};
}
/** A small warm lift for moving sprites inside a lamp pool. */
export function dawnVehicleTint(weight:number){
 const t=Math.max(0,Math.min(.22,weight*.3)),a=DAWN.ambient,b=0xffdeb4;
 const channel=(shift:number)=>Math.round(((a>>shift)&255)*(1-t)+((b>>shift)&255)*t);
 return channel(16)<<16|channel(8)<<8|channel(0);
}

export function lampDepths(groundY:number){
 const fixture=sceneryGroundDepth(groundY),overlay=sceneryOverlayDepth(groundY);
 return {pool:.92,fixture,halo:fixture+.00001,bulb:fixture+.00002,overlay,overlayHalo:overlay+.00001,overlayBulb:overlay+.00002};
}
