import {sceneryGroundDepth,sceneryOverlayDepth} from "./oaks.ts";
import type {HeronPerch,PerchKind} from "./herons.ts";
/** Local atlas coordinates, measured at exposed branches, the top of the
 * lamp fixture and actual roof ridges/flat roof edges. */
const OAK_POINTS=[[71,60],[60,46],[64,54],[87,55],[88,40]] as const;
// Road-facing roof shoulders are within the narrow portrait camera, even
// when the center of a house is clipped by the edge of that view.
const LEFT_ROOF_POINTS=[[68,80],[68,78],[68,78],[68,78],[68,78],[68,86],[68,74],[68,74],[68,75],[68,75],
 [74,73],[74,59],[74,59],[74,59],[74,59],[68,62],[68,61],[68,61],[68,60],[68,60],
 [74,108],[74,107],[74,108],[74,107],[74,107],[74,96],[74,91],[74,91],[74,91],[74,91],
 [68,79],[68,64],[68,64],[68,64],[68,64],[74,72],[74,99],[74,93]] as const;
const RIGHT_ROOF_POINTS=[[24,91],[25,84],[22,86],[22,86],[22,86],[23,92],[22,78],[22,78],[26,74],[25,75],
 [22,95],[23,80],[21,81],[23,79],[23,79],[12,85],[22,70],[22,70],[22,69],[21,70],
 [23,110],[28,101],[28,102],[28,101],[28,101],[26,95],[22,88],[22,88],[10,89],[22,88],
 [25,84],[25,67],[21,69],[25,67],[22,69],[17,78],[23,101],[11,103]] as const;
export type SceneryAnchor={x:number;y:number;displayWidth:number;displayHeight:number;originX:number;originY:number;frame:number};
export function leafCropForOak(frame:number){
 const base=OAK_POINTS[frame%5];if(!base)return undefined;
 const x=frame>=5?128-base[0]-3:base[0]+1;
 return {x,y:base[1]-5,w:2,h:2};
}
export function localPerch(id:string,kind:PerchKind,s:SceneryAnchor):HeronPerch|undefined{
 let point:readonly [number,number]|undefined, w:number,h:number;
 if(kind==="tree"){w=128;h=80;const base=OAK_POINTS[s.frame%5];if(!base)return;point=s.frame>=5?[128-base[0],base[1]]:base;}
 else if(kind==="lamp"){w=38;h=64;point=s.frame===0?[26,5]:[11,5];}
 else{w=96;h=144;point=(s.x<320?LEFT_ROOF_POINTS:RIGHT_ROOF_POINTS)[s.frame];}
 if(!point)return;
 const x=s.x+(point[0]/w-s.originX)*s.displayWidth,y=s.y+(point[1]/h-s.originY)*s.displayHeight;
 // Ground-sort attachment plus a tiny elevation above the actual host. For
 // the duplicated masked tree/lamp overhang, attach at that same overlay layer.
 const depth=kind!=="roof"&&x>=160&&x<=480?sceneryOverlayDepth(s.y)+.00004:sceneryGroundDepth(s.y)+.00004;
 return {id,kind,x,y,depth};
}
