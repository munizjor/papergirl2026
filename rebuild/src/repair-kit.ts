import {NORMAL_LIVES} from "./run-config.ts";
/** One visible repair case, with the same pickup zone as a newspaper bundle. */
import {HOUSTON_ROUTE,BUILDINGS,EDGE_PROPS,RAILROAD_CROSSINGS,railroadSigns,INTERSECTIONS,BUNDLE_PICKUP_HALF_WIDTH,type RefillBundle} from "./extended-route.ts";
import {oakRootBounds} from "./oaks.ts";
export const REPAIR_DELAY=7,REPAIR_MAX_DELAY=10,REPAIR_MAX_HEARTS=NORMAL_LIVES;
export const REPAIR_COLORS={outline:0x241e27,brick:0x9f4336,light:0xcd7657,shadow:0x633231,cream:0xffe0aa} as const;
const signs=RAILROAD_CROSSINGS.flatMap(railroadSigns);
export function clearRepairSpot(b:RefillBundle){
 const {at,x,side}=b;
 if(at>=HOUSTON_ROUTE.duration-.5||INTERSECTIONS.some(j=>Math.abs(j.at-at)<1.15)||RAILROAD_CROSSINGS.some(r=>Math.abs(r.at-at)<2.0))return false;
 if(HOUSTON_ROUTE.bundles.some(p=>p.side===side&&Math.abs(p.at-at)<1.25))return false;
 if(HOUSTON_ROUTE.subscribers.some(p=>p.side===side&&Math.abs(p.at-at)<.8))return false;
 if(signs.some(p=>Math.abs(p.x-x)<55&&Math.abs(p.at-at)<1.0))return false;
 if(BUILDINGS.some(p=>Math.abs(p.x-x)<(p.halfWidth??36*p.scale)+BUNDLE_PICKUP_HALF_WIDTH+10&&Math.abs(p.at-at)*90<(p.halfDepth??20*p.scale)+36))return false;
 for(const p of EDGE_PROPS){
  if(!p.solid||Math.abs(p.at-at)>.52)continue;
  if(p.kind==="tree"){
   const r=oakRootBounds(p.id,p.x,315,1);
   if(r.right>=x-BUNDLE_PICKUP_HALF_WIDTH-8&&r.left<=x+BUNDLE_PICKUP_HALF_WIDTH+8)return false;
  }else if(Math.abs(p.x-x)<BUNDLE_PICKUP_HALF_WIDTH+18&&Math.abs(p.at-at)*90<40)return false;
 }
 for(const h of HOUSTON_ROUTE.hazards){
  if(h.kind==="car"||Math.abs(h.at-at)>.55)continue;
  const hx=h.x??[188,245,320,395,452][h.lane];
  if(Math.abs(hx-x)<BUNDLE_PICKUP_HALF_WIDTH+36)return false;
 }
 return true;
}
export function findRepairSpot(time:number,playerX:number,viewTop:number):RefillBundle|null{
 // Prefer the nearer sidewalk and a point the actual camera can show.
 const maxLead=Math.min(4.5,(315-viewTop-18)/90);
 const sides:("left"|"right")[]=playerX<=320?["left","right"]:["right","left"];
 for(const lead of [2.5,2.75,3,3.25,3.5,3.75,4,4.25,4.5,2.25,2,1.75,1.5,1.25]){
  if(lead>maxLead)continue;
  for(const side of sides){
   // Crossing the whole screen needs more time than reaching the near sidewalk.
   const x=side==="left"?181:459;if(Math.abs(x-playerX)/150+.4>lead)continue;
   const b={at:time+lead,x,side,offsetY:0};if(clearRepairSpot(b))return b;
  }
 }
 return null;
}
