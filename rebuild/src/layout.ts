import { PLAYER_Y, MIN_X } from "./sim.ts";

export const WORLD_WIDTH=640;
export const MIN_VIEW_HEIGHT=320;
export const MAX_VIEW_HEIGHT=1800;
export const BASE_BOTTOM=420;
export const WORLD_TOP=BASE_BOTTOM-MAX_VIEW_HEIGHT;
export const WORLD_BOTTOM=PLAYER_Y+600;

/**
 * Match the device aspect without stretching pixels. Wide displays keep a
 * minimum look-ahead rather than cropping the traversable world horizontally.
 * Where thumb controls overlap the world, lift its camera (not the simulation).
 */
export function cameraLayout(width:number,height:number,padHeight:number,padExtent:number) {
  const w=Math.max(1,width), h=Math.max(1,height);
  const logicalHeight=Math.max(MIN_VIEW_HEIGHT,Math.min(MAX_VIEW_HEIGHT,Math.round(WORLD_WIDTH*h/w)));
  const scale=Math.min(w/WORLD_WIDTH,h/logicalHeight);
  const gutter=(w-WORLD_WIDTH*scale)/2;
  const controlsReachRider=padExtent+12>gutter+MIN_X*scale;
  const clearance=controlsReachRider ? (padHeight+48)/scale : BASE_BOTTOM-PLAYER_Y;
  // Keep at least 170 logical pixels of visible approach even on very short screens.
  const margin=Math.min(logicalHeight-170,Math.max(BASE_BOTTOM-PLAYER_Y,clearance));
  const bottom=PLAYER_Y+Math.min(WORLD_BOTTOM-PLAYER_Y,Math.ceil(margin));
  return {height:logicalHeight,scale,bottom,top:bottom-logicalHeight};
}

export const PHONE_BREAKPOINT=600;
export const PORTRAIT_ZOOM=1.4;
// This width keeps both sidewalks, adjacent targets and the rider in view
// even when steering all the way to a yard edge.
export const PORTRAIT_CORRIDOR=480;
export function gameplayCameraLayout(width:number,height:number,padHeight:number,padExtent:number,coarse:boolean){
 const standard=cameraLayout(width,height,padHeight,padExtent);
 if(!coarse||width>PHONE_BREAKPOINT||width>=height||width<1||height<1)
   return {...standard,width:WORLD_WIDTH,portrait:false};
 const target=Math.min(standard.scale*PORTRAIT_ZOOM,width/PORTRAIT_CORRIDOR);
 const worldWidth=Math.min(WORLD_WIDTH,Math.max(PORTRAIT_CORRIDOR,Math.ceil(width/target)));
 const logicalHeight=Math.max(MIN_VIEW_HEIGHT,Math.min(MAX_VIEW_HEIGHT,Math.round(worldWidth*height/width)));
 const scale=Math.min(width/worldWidth,height/logicalHeight);
 const margin=Math.min(logicalHeight-170,Math.max((height/3)/scale,(padHeight+44)/scale));
 const bottom=PLAYER_Y+Math.min(WORLD_BOTTOM-PLAYER_Y,Math.ceil(margin));
 return {width:worldWidth,height:logicalHeight,scale,bottom,top:bottom-logicalHeight,portrait:true};
}
export function portraitScrollLeft(width:number,riderX:number){
 if(width>=WORLD_WIDTH)return 0;
 const center=(WORLD_WIDTH-width)/2;
 // Keep the corridor centered during ordinary riding. Only ease toward an
 // extreme lawn when needed to keep the bicycle visible, preserving both walks.
 return Math.max(12,Math.min(WORLD_WIDTH-width-12,Math.min(Math.max(center,riderX-width+18),riderX-18)));
}
