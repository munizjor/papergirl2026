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
