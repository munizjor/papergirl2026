// Native crop bounds and wheel anchors from Tito's approved individual PNGs.
import {RIDER_SCALE} from "./traffic.ts";
import type {BeniFrame} from "./beni.ts";
export const BENI_VISIBLE_HEIGHT=39*RIDER_SCALE;
export const BENI_ART={
  foot:{width:536,height:1254,originX:0.51399254},
  push:{width:584,height:1256,originX:0.55736301},
  glide:{width:536,height:1254,originX:0.51026119},
  stopped:{width:441,height:1046,originX:0.58730159},
} as const;
export function beniVisual(frame:BeniFrame){
 const art=BENI_ART[frame],scale=BENI_VISIBLE_HEIGHT/art.height;
 return {width:art.width*scale,height:BENI_VISIBLE_HEIGHT,originX:art.originX,originY:1};
}
