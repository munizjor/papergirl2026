/** The long-form Houston route. The original 90s edition route remains in
 * route.ts as the verified baseline and is still served by the live branch. */
import {
 BUILDINGS as ORIGINAL_BUILDINGS, EDGE_PROPS as ORIGINAL_PROPS, HOUSTON_ROUTE as ORIGINAL_ROUTE,
 createEditionHazard as originalSpecial, railroadSigns as originalSigns, type Building, type EdgeProp,
 type Subscriber, type Hazard, type Intersection, type RefillBundle, type EditionHazard, type EditionHazardKind
} from "./route.ts";
export type {Building,EdgeProp,Subscriber,Hazard,Intersection,RefillBundle,EditionHazard,EditionHazardKind,RailroadSign} from "./route.ts";
export {editionHazardPose,railroadCrossingY,railroadSignY,refillBundleY,BUNDLE_PICKUP_HALF_WIDTH,BUNDLE_PICKUP_HALF_DEPTH,subscriberX,BUILDING_SCALE_INCREASE} from "./route.ts";
import { subscriberX } from "./route.ts";
import { oakCanopyBounds } from "./oaks.ts";

// Limit Houston retries to approved vehicle designs. Ambient herons remain non-colliding scenery.
// The legacy 15-item catalog remains available for other routes, not Houston.
export const EDITION_HAZARDS:readonly EditionHazardKind[]=["train","gullwing"];

export const DELIVERY_GOAL=20, STARTING_PAPERS=16, PAPER_CAPACITY=24, REFILL_YIELD=3;
// The advertised objective is intentionally unattainable: the narrative interrupts the route on the 9th confirmed delivery.
export const STORY_MILESTONES={pace:2,horn:5,lights:7,stop:9} as const;
export const RAILROAD_TIMES=[50,102] as const;
export const INTERSECTIONS:Intersection[]=[
 {id:"junction-maple",at:20.8},{id:"junction-main",at:43.2},{id:"junction-oak",at:70.7},
 {id:"junction-ridge",at:94.1},{id:"junction-bayou",at:136}
];
const subscriberTimes=[6,12,18,24,30.5,36.5,40.5,46.4,54,60,66.5,73,79,85,91,97,106,112,118,123.5,128.5,133.5,138.5,143,147];
const subscribers:Subscriber[]=subscriberTimes.map((at,i)=>({
 id:"house-"+(i+1),at,side:i<3||i%2===1?"left":"right",name:"Subscriber "+(i+1),
 setback:[2,4,6,9,11,13,16,18,21,23].includes(i)
}));
const car=(id:string,at:number,_lane:Hazard["lane"],direction:Hazard["direction"],art?:Hazard["art"]):Hazard=>({id,at,lane:direction==="same"?3:1,kind:"car",direction,...(art?{art}:{})});
const hazards:Hazard[]=[
 car("traffic-1",4,3,"same"),car("traffic-2",11,3,"same","swanga-burgundy"),car("traffic-3",18,3,"same"),
 car("traffic-4",27,1,"same"),car("traffic-5",33.4,3,"oncoming","delorean"),car("traffic-6",39,1,"same","swanga-gold"),
 car("traffic-7",56,1,"oncoming"),car("traffic-8",59.8,3,"same"),car("traffic-9",65.2,1,"oncoming"),
 car("traffic-10",72.3,3,"same"),car("traffic-11",77.5,1,"oncoming"),car("traffic-12",85,3,"same"),
 car("traffic-13",91,1,"same"),car("traffic-14",97,3,"oncoming"),car("traffic-15",105.8,1,"oncoming"),
 car("traffic-16",112,3,"same"),car("traffic-17",118,1,"oncoming"),car("traffic-18",123.5,3,"same"),
 car("traffic-19",129,1,"oncoming"),car("traffic-20",133.5,3,"same"),car("traffic-21",139,1,"same"),
 car("traffic-22",143,3,"same"),car("traffic-23",147,1,"same"),
 {id:"cross-maple",at:21.25,intersectionAt:20.8,lane:1,kind:"car",movement:"cross",fromSide:"left"},
 {id:"turn-maple",at:19.8,intersectionAt:20.8,lane:3,kind:"car",movement:"turn",fromSide:"right",direction:"same",art:"delorean"},
 {id:"cross-main",at:43.65,intersectionAt:43.2,lane:3,kind:"car",movement:"cross",fromSide:"right",art:"delorean"},
 {id:"turn-main",at:42.2,intersectionAt:43.2,lane:3,kind:"car",movement:"turn",fromSide:"left",direction:"same"},
 {id:"turn-oak",at:70.2,intersectionAt:70.7,lane:1,kind:"car",movement:"turn",fromSide:"left",direction:"oncoming"},
 {id:"cross-ridge",at:94.55,intersectionAt:94.1,lane:3,kind:"car",movement:"cross",fromSide:"right"},
 {id:"turn-ridge",at:93.1,intersectionAt:94.1,lane:3,kind:"car",movement:"turn",fromSide:"right",direction:"same"},
 {id:"cross-bayou",at:136.45,intersectionAt:136,lane:1,kind:"car",movement:"cross",fromSide:"left"},
 {id:"h1",at:22.7,lane:4,kind:"mailbox"},
 car("h3",47.8,3,"oncoming"),
 {id:"h5",at:52.8,lane:0,x:151,kind:"tree"},
 car("h6",55.6,3,"same"),
 car("h9",81.4,1,"oncoming"),
 {id:"h11",at:62,lane:4,kind:"mailbox"},
 {id:"h13",at:87.5,lane:0,x:151,kind:"tree"},
 {id:"h14",at:82,lane:4,kind:"mailbox"},
 {id:"late-mailbox",at:120.5,lane:4,kind:"mailbox"}
];
export const HOUSTON_ROUTE={duration:150,subscribers,hazards,intersections:INTERSECTIONS,
 bundles:[
  {at:34.5,x:181,side:"left",offsetY:0},
  {at:63.6,x:459,side:"right",offsetY:0},
  {at:88.5,x:459,side:"right",offsetY:0},
  {at:120.6,x:181,side:"left",offsetY:0}
 ] as RefillBundle[]};
export function createEditionHazard(kind:EditionHazardKind):EditionHazard{
 const h=originalSpecial(kind);return kind==="train"?{...h,at:RAILROAD_TIMES[0],warningAt:RAILROAD_TIMES[0]-4}:h;
}
export const RAILROAD_CROSSINGS:readonly EditionHazard[]=RAILROAD_TIMES.map(at=>({...originalSpecial("train"),at,warningAt:at-4}));
export function railroadSigns(h:EditionHazard){
 return originalSigns(h).map(s=>s.kind==="warning"?{...s,at:h.at-(h.at===RAILROAD_TIMES[0]?5.1:5.3)}:s);
}
/** Never introduce a story vehicle in a railway or intersection approach. */
export function protectedRoad(t:number){
 return RAILROAD_TIMES.some(at=>t>=at-3&&t<=at+1.2)||INTERSECTIONS.some(j=>Math.abs(t-j.at)<1.7);
}
const railSigns=RAILROAD_CROSSINGS.flatMap(railroadSigns);
const sideOf=(x:number)=>x<320?"left":"right";
const width=(b:Building)=>b.halfWidth??36*b.scale;
const depth=(b:Building)=>b.halfDepth??20*b.scale;
const clearRail=(at:number)=>!RAILROAD_TIMES.some(r=>at>=r-4.0&&at<=r+1.4);
const clearJunction=(at:number,seconds=1.75)=>!INTERSECTIONS.some(j=>Math.abs(at-j.at)<seconds);
function finalBuilding(id:string,at:number,side:"left"|"right",variant:number,art?:Building["art"],sub?:Subscriber):Building{
 const setback=!!sub?.setback, halfWidth=(setback?66:72)*1.15, center=(setback?66:76)-(halfWidth-(setback?66:72));
 const halfDepth=art?(art==="warehouse"?22:18):20*(1.05+(variant%4)*.15)*1.1;
 return {id,at,x:side==="left"?center:640-center,variant,scale:1.25,halfWidth,halfDepth,...(art?{art}:{}),...(sub?{subscriber:sub,halfDepth:27.5}:{})};
}
export const BUILDINGS:Building[]=subscribers.map((s,i)=>finalBuilding(s.id,s.at,s.side,i%5,undefined,s));
const LANDMARK_PLACEMENTS:readonly [string,number][]=[
 ["houston-astrodome",15],["scenery-right-9",25.5],["houston-monument",35],
 ["houston-space-center",58],["scenery-right-12",75.5],["scenery-left-20",82.2],
 ["scenery-left-31",108.7],["scenery-left-39",116.0]
];
for(const [id,at] of LANDMARK_PLACEMENTS){
 const b=ORIGINAL_BUILDINGS.find(x=>x.id===id);
 if(!b)throw Error("Missing approved landmark "+id);
 BUILDINGS.push({...b,at});
}
const landmarkIDs=new Set(LANDMARK_PLACEMENTS.map(([id])=>id));
function fits(b:Building){
 return !BUILDINGS.some(a=>Math.abs(a.x-b.x)<width(a)+width(b)+6&&Math.abs(a.at-b.at)*90<depth(a)+depth(b)+16);
}
for(const [j,side] of (["left","right"] as const).entries()){
 for(let i=0;i<78;i++){
  const at=-2.8+i*2.15+j*.85;
  if(at>158||!clearRail(at)||!clearJunction(at))continue;
  if(subscribers.some(s=>s.side===side&&Math.abs(s.at-at)<1.12))continue;
  if(railSigns.some(s=>sideOf(s.x)===side&&Math.abs(s.at-at)<1.0))continue;
  if(BUILDINGS.some(b=>landmarkIDs.has(b.id)&&sideOf(b.x)===side&&Math.abs(b.at-at)<1.25))continue;
  const n=i+j*3,commercial=n%8===4||n%8===7;
  const art=([ "warehouse","stripmall","cornerstore","apartments","supply"] as const)[(Math.floor(n/4)+j)%5];
  const b=finalBuilding("extended-"+side+"-"+i,at,side,n%5,commercial?art:undefined);
  if(fits(b))BUILDINGS.push(b);
 }
}
export const EDGE_PROPS:EdgeProp[]=[];
function propClear(at:number,x:number,kind:EdgeProp["kind"],denseOak=false){
 const side=sideOf(x);
 if(at<.3||at>149.3||!clearJunction(at,1.65)||RAILROAD_TIMES.some(r=>Math.abs(at-r)<2))return false;
 if(subscribers.some(s=>s.side===side&&Math.abs(s.at-at)<1.35))return false;
 if(HOUSTON_ROUTE.bundles.some(b=>b.side===side&&Math.abs(b.at-at)<1.2))return false;
 if(railSigns.some(s=>sideOf(s.x)===side&&Math.abs(s.at-at)<(kind==="tree"?1.6:.9)))return false;
 if(BUILDINGS.some(b=>Math.abs(b.x-x)<width(b)+20&&Math.abs(b.at-at)*90<depth(b)+18))return false;
 if(BUILDINGS.some(b=>landmarkIDs.has(b.id)&&sideOf(b.x)===side&&Math.abs(b.at-at)<(kind==="tree"?1.8:1.1)))return false;
 if(hazards.some(h=>h.kind!=="car"&&Math.abs(h.at-at)<.85&&Math.abs((h.x??[188,245,320,395,452][h.lane])-x)<45))return false;
 if(EDGE_PROPS.some(p=>sideOf(p.x)===side&&Math.abs(p.at-at)<(denseOak?(p.kind==="tree"?.62:.40):(kind==="tree"&&p.kind==="tree"?.95:.58))))return false;
 return true;
}
function plant(id:string,kind:EdgeProp["kind"],desired:number,x:number,denseOak=false){
 let placed=false;
 // Deterministic nearest checked grass pocket; no random placement under a canopy.
 for(let i=0;i<=100&&!placed;i++)for(const sign of i===0?[0]:[-1,1]){
   const at=Math.round((desired+sign*i*.2)*100)/100;
   if(propClear(at,x,kind,denseOak)){EDGE_PROPS.push({id,at,x,kind,solid:true});placed=true;break;}
   if(placed)break;
 }
 return placed;
}
const scale=HOUSTON_ROUTE.duration/ORIGINAL_ROUTE.duration;
for(const p of ORIGINAL_PROPS.filter(p=>p.kind==="tree"))plant(p.id,p.kind,p.at*scale,p.x);
for(let i=0;i<22;i++){const left=i%2===0,x=left?128+(i%3)*10:512-(i%3)*10;plant("extended-oak-"+i,"tree",3+i*(145/22),x);}
for(const p of ORIGINAL_PROPS.filter(p=>p.kind==="streetlamp"))plant(p.id,p.kind,p.at*scale,p.x);
for(let i=0;i<14;i++){const left=i%2===1;plant("extended-lamp-"+i,"streetlamp",4+i*(142/14),left?141:499);}
for(const p of ORIGINAL_PROPS.filter(p=>p.kind!=="tree"&&p.kind!=="streetlamp"))plant(p.id,p.kind,p.at*scale,p.x);
for(let i=0;i<12;i++){const left=i%2===0;plant("extended-prop-"+i,i%2===0?"hydrant":"newsbox",6+i*11.8,left?148:492);}
// Additional mature oaks in checked grass pockets. Plant after the original
// props to preserve their positions, the delivery approach, and rail crossings.
for(let i=0;i<30;i++){
 const left=i%2===0,spread=i%3===0;
 const x=left?(spread?137:128+(i%3)*10):(spread?503:512-(i%3)*10);
 if(!plant("canopy-expansion-"+i,"tree",2+i*(145/29),x,true))throw Error("No safe tree pocket for "+i);
}
// Two road-facing perch trees at each railroad wait. Swap the existing
// left-side tree and hydrant around the second crossing, retaining the
// same number of props and keeping both ground footprints clear of tracks.
const railOak=EDGE_PROPS.find(p=>p.id==="prop-41-left")!;
const railHydrant=EDGE_PROPS.find(p=>p.id==="extended-prop-8")!;
[railOak.at,railHydrant.at]=[railHydrant.at,railOak.at];
railOak.x=137;

// Project the existing tree canopy silhouettes into route-space once. The
// screen scroll offset is PLAYER_Y + routeTime * 90; tree art never changes.
const canopyEnvelopes=[...EDGE_PROPS.filter(p=>p.kind==="tree"),...hazards.filter(h=>h.kind==="tree").map(h=>({...h,x:h.x!}))]
 .map(o=>({id:o.id,...oakCanopyBounds(o.id,o.x,-o.at*90,1)}));
export function canopyObscures(x:number,routeY:number,halfWidth:number,halfDepth:number,excludeId?:string){
 return canopyEnvelopes.some(o=>o.id!==excludeId&&x+halfWidth>o.left&&x-halfWidth<o.right&&routeY+halfDepth>o.top&&routeY-halfDepth<o.bottom);
}
// Keep airborne warnings legible if foliage covers them. Ground vehicles
// and pickups stay beneath branches and lamp arms.
export function canopyHazardDepth(x:number,routeY:number,halfWidth:number,halfDepth:number,normal:number){
 return canopyObscures(x,routeY,halfWidth,halfDepth)?8.85:normal;
}
// Ground props never float above foliage. A small guidance chevron (not the
// pickup sprite) tells the rider where to steer when leaves conceal it.
export function pickupVisual(kind:"papers"|"repair",x:number,routeY:number){
 return {depth:kind==="papers"?3:5.15,concealed:canopyObscures(x,routeY,19,18)};
}

// Preserve all 74 oaks exactly where they were planted. Move only the
// small collidable props whose ground positions would be concealed.
for(let i=0;i<EDGE_PROPS.length;i++){
 const p=EDGE_PROPS[i];
 if(p.kind==="tree"||!p.solid||!canopyObscures(p.x,-p.at*90,16,18))continue;
 EDGE_PROPS.splice(i,1);
 let target:number|undefined,x=p.x;
 const lamp=p.kind==="streetlamp",maxSteps=lamp?25:60;
 for(let step=1;step<=maxSteps&&target===undefined;step++)for(const sign of [-1,1]){
  const at=Math.round((p.at+sign*step*.1)*100)/100;
  if(!canopyObscures(p.x,-at*90,16,18)&&propClear(at,p.x,p.kind)){target=at;break;}
 }
 // Small changes across the grass verge only; never put a lamppost in
 // the sidewalk, change sides, or move it far down the street.
 if(target===undefined){
  const min=p.x<320?125:483,max=p.x<320?157:515;
  const options=[p.x-5,p.x+5,p.x-10,p.x+10].filter(x=>x>=min&&x<=max);
  for(let step=0;step<=maxSteps&&target===undefined;step++)for(const sign of step===0?[0]:[-1,1]){
   const at=Math.round((p.at+sign*step*.1)*100)/100;
   for(const candidateX of options)if(!canopyObscures(candidateX,-at*90,16,18)&&propClear(at,candidateX,p.kind)){target=at;x=candidateX;break;}
   if(target!==undefined)break;
  }
 }
 // A naturally placed lamp may remain scenic with no dangerous hidden pole.
 // Other hidden small props similarly become non-colliding decoration.
 EDGE_PROPS.splice(i,0,target===undefined?{...p,solid:false}:{...p,at:target,x});
}
for(const h of hazards.filter(h=>h.kind==="mailbox")){
 const x=h.x??[188,245,320,395,452][h.lane];
 if(!canopyObscures(x,-h.at*90,19,15))continue;
 let target:number|undefined;
 for(let step=1;step<=800&&target===undefined;step++)for(const sign of [-1,1]){
  const at=Math.round((h.at+sign*step*.1)*100)/100;
  if(at<2||at>149||!clearJunction(at)||!clearRail(at)||canopyObscures(x,-at*90,19,15))continue;
  if(subscribers.some(s=>s.side===sideOf(x)&&Math.abs(s.at-at)<1.35))continue;
  if(HOUSTON_ROUTE.bundles.some(b=>b.side===sideOf(x)&&Math.abs(b.at-at)<1.2))continue;
  if(EDGE_PROPS.some(p=>Math.abs(p.x-x)<40&&Math.abs(p.at-at)<.75))continue;
  if(hazards.some(other=>other.id!==h.id&&other.kind!=="car"&&Math.abs((other.x??[188,245,320,395,452][other.lane])-x)<45&&Math.abs(other.at-at)<.85))continue;
  target=at;break;
 }
 if(target===undefined)throw Error("No visible mailbox pocket for "+h.id);
 h.at=target;
}
