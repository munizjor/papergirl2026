export type Subscriber = {
  id: string;
  at: number;
  side: "left" | "right";
  name: string;
  setback: boolean;
};
export type Hazard = {
  id: string;
  at: number;
  lane: 0 | 1 | 2 | 3 | 4;
  x?: number;
  direction?: "oncoming" | "same";
  art?:"swanga-burgundy"|"swanga-gold"|"delorean";
  movement?: "straight" | "cross" | "turn";
  intersectionAt?: number;
  fromSide?: "left" | "right";
  kind: "dog" | "cat" | "car" | "trash" | "mailbox" | "tree";
};
export type Intersection = { id: string; at: number };
export type RefillBundle = { at:number;x:number;side:"left"|"right";offsetY:number };
export function refillBundleY(b:RefillBundle,time:number){return 315+(time-b.at)*90+b.offsetY;}
export const BUNDLE_PICKUP_HALF_WIDTH=19, BUNDLE_PICKUP_HALF_DEPTH=18;
export const INTERSECTIONS: Intersection[] = [{id:"junction-maple",at:20.8},{id:"junction-main",at:42.6},{id:"junction-oak",at:70.7}];

export const HOUSTON_ROUTE: {
  duration: number;
  subscribers: Subscriber[];
  hazards: Hazard[];
  bundles: RefillBundle[];
  intersections: Intersection[];
} = {
  duration: 90,
  intersections: INTERSECTIONS,
  subscribers: [6, 12, 18, 24, 31, 38, 45, 52, 60, 68, 76, 84].map((at, i) => ({
    id: `house-${i + 1}`,
    at,
    side: i < 3 || i % 2 === 1 ? "left" : "right",
    name: `Subscriber ${i + 1}`,
    setback: [2, 4, 6, 9, 11].includes(i),
  })),
  hazards: [
    // Early road traffic remains on the opposite side from the first three subscribers.
    { id: "traffic-1", at: 4, lane: 3, kind: "car", direction: "same" },
    { id: "traffic-2", at: 11, lane: 3, kind: "car", direction: "same", art:"swanga-burgundy" },
    { id: "traffic-3", at: 18, lane: 3, kind: "car", direction: "same" },
    { id: "traffic-4", at: 25.5, lane: 3, kind: "car", direction: "same" },
    { id: "traffic-5", at: 31, lane: 1, kind: "car", direction: "oncoming", art:"delorean" },
    { id: "traffic-6", at: 39, lane: 3, kind: "car", direction: "same", art:"swanga-gold" },
    { id: "traffic-7", at: 45, lane: 1, kind: "car", direction: "oncoming" },
    { id: "traffic-8", at: 52, lane: 3, kind: "car", direction: "same" },
    { id: "traffic-9", at: 61, lane: 1, kind: "car", direction: "oncoming" },
    { id: "traffic-10", at: 68, lane: 3, kind: "car", direction: "same" },
    { id: "traffic-11", at: 76, lane: 1, kind: "car", direction: "oncoming" },
    { id: "traffic-12", at: 85, lane: 3, kind: "car", direction: "same" },
    { id: "cross-maple", at: 21.25, intersectionAt: 20.8, lane: 1, kind: "car", movement: "cross", fromSide: "left" },
    { id: "turn-maple", at: 19.8, intersectionAt: 20.8, lane: 3, kind: "car", movement: "turn", fromSide: "right", direction: "same", art:"delorean" },
    { id: "cross-main", at: 43.05, intersectionAt: 42.6, lane: 3, kind: "car", movement: "cross", fromSide: "right", art:"delorean" },
    { id: "turn-oak", at: 70.2, intersectionAt: 70.7, lane: 1, kind: "car", movement: "turn", fromSide: "left", direction: "oncoming" },
    { id: "h1", at: 22.7, lane: 4, kind: "mailbox" },
    { id: "h3", at: 34, lane: 1, kind: "car", direction: "oncoming" },
    { id: "h5", at: 48, lane: 0, x:151, kind: "tree" },
    { id: "h6", at: 55, lane: 3, kind: "car", direction: "same" },
    { id: "h9", at: 80, lane: 1, kind: "car", direction: "oncoming" },
    { id: "h11", at: 50, lane: 4, kind: "mailbox" },
    { id: "h13", at: 74.2, lane: 0, x:151, kind: "tree" },
    { id: "h14", at: 82, lane: 4, kind: "mailbox" },
  ],
  // Both refill approaches lead into upcoming left-side deliveries.
  // Keep the original spawn timestamps and move the first stack a short
  // distance south of the brick walkway mouth, on the same pavement.
  bundles: [{ at:36,x:181,side:"left",offsetY:52 }, { at:66,x:181,side:"left",offsetY:0 }],
};

export const subscriberX = (s: Subscriber) => s.setback
  ? (s.side === "left" ? 66 : 574)
  : (s.side === "left" ? 105 : 535);
export type Building = {
  id:string; at:number; x:number; variant:number; scale:number; subscriber?:Subscriber;
  art?:"warehouse"|"stripmall"|"cornerstore"|"apartments"|"supply"|"landmark-astrodome"|"landmark-monument"|"landmark-space-center"; halfWidth?:number; halfDepth?:number;
};
// Shared ground footprints match the sprites' base (not roof). Commercial lots use
// individually sized footprints so wider buildings remain outside the sidewalk.
export const BUILDINGS: Building[] = HOUSTON_ROUTE.subscribers.map((s,i)=>({
  id:s.id,at:s.at,x:subscriberX(s),variant:i%5,scale:1.375,subscriber:s
}));
// Landmark lots take priority over generic scenery. Scale actual PNG plates
// relative to the 224-unit asphalt between the inside curb edges (x=208..432).
// Their collision footprints retain the visible plate width and leave the
// sidewalk clear; only the intentionally offscreen portion of the large lots is cropped.
const LANDMARK_ROAD_WIDTH=224;
function landmark(id:string,at:number,x:number,art:NonNullable<Building["art"]>,sourceWidth:number,roadRatio:number,halfDepth:number):Building {
 const plateWidth=LANDMARK_ROAD_WIDTH*roadRatio;
 return {id,at,x,variant:0,scale:plateWidth/sourceWidth,art,halfWidth:plateWidth/2,halfDepth};
}
BUILDINGS.push(
 // 37.4% of the stadium plate is offscreen; the logo and central facade remain.
 landmark("houston-astrodome",15,30,"landmark-astrodome",240,1.06,40),
 // Fully visible star, shaft, reflecting base, and surrounding grounds.
 landmark("houston-monument",34,564,"landmark-monument",126,.51,31),
 // Keep the NASA entrance and shuttle (right of center) visible in the right lot.
 landmark("houston-space-center",57,578,"landmark-space-center",220,.82,40),
);
const width = (b:Building)=>b.halfWidth ?? 36*b.scale;
const depth = (b:Building)=>b.halfDepth ?? 20*b.scale;
// Reserve the same rail corridor in every edition so scenery never covers the track.
export const RAILROAD_TIMES = [14,64.2] as const;
const RAILROAD_AT = RAILROAD_TIMES[0];
const junctionClear = (at:number, seconds:number)=>!INTERSECTIONS.some(j=>Math.abs(j.at-at)<seconds);
const fits = (b:Building)=>!BUILDINGS.some(a=>Math.abs(a.x-b.x)<width(a)+width(b)+6 && Math.abs(a.at-b.at)*90<depth(a)+depth(b)+12);
for(const [sideIndex,side] of (["left","right"] as const).entries()){
  for(let n=0;n<45;n++){
    const at=-2.8+n*2.15+sideIndex*.85;
    if(at>94 || !junctionClear(at,1.75) || Math.abs(at-RAILROAD_AT)<1.05) continue;
    if(HOUSTON_ROUTE.subscribers.some(s=>s.side===side && Math.abs(s.at-at)<1.05)) continue;
    const i=n+sideIndex*3, left=side==="left", commercial=i%8===4||i%8===7;
    const art=(["warehouse","stripmall","cornerstore","apartments","supply"] as const)[(Math.floor(i/4)+sideIndex)%5];
    const scale=commercial ? (.90+(i%2)*.05) : (1.05+(i%4)*.15)*1.1;
    const x=left?(commercial?80:91+(i%3)*2):(commercial?560:549-(i%3)*2);
    const b:Building={id:`scenery-${side}-${n}`,at,x,variant:(i+5)%5,scale,...(commercial?{art,halfWidth:art==="cornerstore"?52:58,halfDepth:art==="warehouse"?22:18}:{})};
    if(fits(b)) BUILDINGS.push(b);
  }
}
// Keep each entrance-side edge inside the same lot while enlarging every
// building 15% over V24. Extra width expands outward, never into sidewalks.
// Preserve route times, delivery markers and longitudinal collision geometry.
export const BUILDING_SCALE_INCREASE=1.15;
for(const building of BUILDINGS){
  const left=building.x<320, sign=left?-1:1;
  const originalLandmark=building.art?.startsWith("landmark-");
  if(!originalLandmark){
    building.halfDepth=depth(building);
    const setback=building.subscriber?.setback;
    building.halfWidth=setback?66:72;
    const center=setback?66:76;
    building.x=left?center:640-center;
  }
  const oldWidth=width(building);
  building.halfWidth=oldWidth*BUILDING_SCALE_INCREASE;
  building.x+=sign*(building.halfWidth-oldWidth);
  if(originalLandmark)building.scale*=BUILDING_SCALE_INCREASE;
  // Preserve the Space Center's shuttle silhouette by using the available
  // margin between the old building edge and the outside of the sidewalk.
  if(building.id==="houston-space-center")building.x=481+building.halfWidth;
}
export type EdgeProp = { id:string; at:number; x:number; kind:"tree"|"streetlamp"|"flowerbed"|"hydrant"|"newsbox"; solid:boolean };
// Deliberately off the outer edge: these pockets sit beside the sidewalk in the
// yard, where moving out of the road becomes an actual choice.
export const EDGE_PROPS: EdgeProp[] = [];
for(let i=0;i<59;i++){
  for(const side of ["left","right"] as const){
    const offset=side==="left"?0:2, left=side==="left";
    const kind=(["tree","streetlamp","flowerbed","hydrant","newsbox","tree"] as const)[(i+offset)%6];
    const at=.8+i*1.5+(kind==="tree"?([-.24,.11,.36,-.13,.27,-.33,.05] as const)[(i+offset)%7]:0);
    const inner=([128,141,153,135,148,155] as const)[(i+offset)%6];
    const x=left?inner:640-inner;
    if(!junctionClear(at,1.35) || Math.abs(at-RAILROAD_AT)<.55) continue;
    if(HOUSTON_ROUTE.subscribers.some(s=>s.side===side&&Math.abs(s.at-at)<1.35)) continue;
    if(BUILDINGS.some(b=>Math.abs(b.x-x)<width(b)+20 && Math.abs(b.at-at)*90<depth(b)+18)) continue;
    if(HOUSTON_ROUTE.hazards.some(h=>h.kind!=="car"&&Math.abs(h.at-at)<.75&&Math.abs((h.x??[188,245,320,395,452][h.lane])-x)<45)) continue;
    // Three formerly decorative flowerbeds become additional oaks in gaps;
    // remove the other standalone flowerbeds. Planted borders baked into
    // house artwork remain part of the buildings.
    const id=`prop-${i}-${side}`;
    if(kind==="flowerbed"){
      if(["prop-6-right","prop-20-left","prop-36-right"].includes(id))
        EDGE_PROPS.push({id,at,x,kind:"tree",solid:true});
      continue;
    }
    EDGE_PROPS.push({id,at,x,kind,solid:true});
  }
}
// Six additional hand-placed trees in checked gaps between buildings,
// subscriber lots and cross streets. Trunks sit on the grass.
for(const [id,at,x] of [
 ["oak-extra-left-9",9,141],["oak-extra-left-39",39.5,141],["oak-extra-left-54",54,141],
 ["oak-extra-right-1",1.5,499],["oak-extra-right-46",46.5,499],["oak-extra-right-89",89,499]
] as const)EDGE_PROPS.push({id,at,x,kind:"tree",solid:true});

// Four original dawn additions and ten more fixtures. All bases stay on
// the grass verge, never on the sidewalk or roadway. The pole alone is solid.
for(const [id,at,x] of [
 ["dawn-lamp-19",19,499],["dawn-lamp-29",29,141],
 ["dawn-lamp-45",45.5,155],["dawn-lamp-72",72.5,499],
 ["dawn-lamp-89",89,150],["dawn-lamp-40",40.75,490],["dawn-lamp-24",24.25,490],
 ["dawn-lamp-61",61.5,490],["dawn-lamp-76",76.25,150],["dawn-lamp-85",85.5,490],
 ["dawn-lamp-49",49.5,150],["dawn-lamp-68",68.75,490],["dawn-lamp-12",12,490],["dawn-lamp-33",33,150]
] as const)EDGE_PROPS.push({id,at,x,kind:"streetlamp",solid:true});

// Preserve the Alley Theatre's unique illustrated lot by moving its identity
// to the adjacent existing left-side lot, outside the second rail corridor.
const alley=BUILDINGS.find(b=>b.id==="scenery-left-31")!;
const nearby=BUILDINGS.find(b=>b.id==="scenery-left-32")!;
if(alley&&nearby){[alley.id,nearby.id]=[nearby.id,alley.id];}
// Clear the second rail corridor after generating the existing neighborhood,
// leaving unrelated buildings, all oaks, subscribers and lamp placements alone.
for(let i=BUILDINGS.length-1;i>=0;i--){
 const b=BUILDINGS[i];
 if(!b.subscriber&&!b.art?.startsWith("landmark-")&&(Math.abs(b.at-RAILROAD_TIMES[1])<1.05||b.id==="scenery-right-30"))BUILDINGS.splice(i,1);
}
// The right approach roof previously overlapped the crossbuck; its generic lot is now clear.
// This newsbox occupied the new advance warning sign's grass pocket.
const secondAdvancePocket=EDGE_PROPS.findIndex(p=>p.id==="prop-38-right");
if(secondAdvancePocket>=0)EDGE_PROPS.splice(secondAdvancePocket,1);

// One unusual encounter per edition, in a subscriber-free stretch of the road.
// The signed railroad crossing opens Edition 1; the gullwing follows in Edition 2.
export const EDITION_HAZARDS = ["train","gullwing","semi","ufo","birds","plane","helicopter","bus","tractor","ambulance","motorcycle","parade-float","street-sweeper","balloon","delivery-van"] as const;
export type EditionHazardKind = typeof EDITION_HAZARDS[number];
export type EditionHazard = {kind:EditionHazardKind;name:string;at:number;warningAt:number;halfWidth:number;halfDepth:number;clearance:number};
const SPECIAL:Record<EditionHazardKind,[string,number,number,number]> = {
 gullwing:["SILVER DELOREAN",33,40.5,31], train:["TRAIN CROSSING",96,24,Infinity], semi:["SEMI TRUCK",24,42,Infinity],
 ufo:["LOW-FLYING UFO",33,20,Infinity], birds:["LOW SWOOPING BIRDS",27,13,Infinity], plane:["LOW-FLYING PLANE",39,14,Infinity],
 helicopter:["LOW HELICOPTER",36,24,Infinity], bus:["CITY BUS",26,34,Infinity], tractor:["TRACTOR",25,28,Infinity],
 ambulance:["AMBULANCE",34.5,43.5,31], motorcycle:["MOTORCYCLE",13,23,22], "parade-float":["PARADE FLOAT",30,33,Infinity],
 "street-sweeper":["STREET SWEEPER",26,25,Infinity], balloon:["LOW BALLOON",28,24,Infinity], "delivery-van":["DELIVERY VAN",34.5,43.5,31]
};
export function createEditionHazard(kind:EditionHazardKind):EditionHazard{
 const [name,halfWidth,halfDepth,clearance]=SPECIAL[kind];
 // A track in the gap between the Astrodome lot and the preceding block.
 const at=kind==="train"?RAILROAD_AT:15;
 return {kind,name,at,warningAt:kind==="train"?at-4:12.9,halfWidth,halfDepth,clearance};
}
/** Two signed, independently simulated crossings on every edition.
 * The train entry in the surprise rotation is represented by those crossings
 * rather than adding an extra train on top of them. */
export const RAILROAD_CROSSINGS:readonly EditionHazard[]=RAILROAD_TIMES.map(at=>({...createEditionHazard("train"),at,warningAt:at-4}));
/** The world-aligned railroad bed uses the same scrolling axis as the train. */
export function railroadCrossingY(h:EditionHazard,time:number){
 return 315+(time-h.at)*90;
}
export type RailroadSign={id:string;kind:"crossbuck"|"warning";x:number;at:number;halfWidth:number;height:number};
/** Exactly two opposite grass approaches and one earlier right-side warning.
 * Positions are post-bottom anchors relative to the same crossing as the
 * train and rails; the hazard warning and automatic stop timing are unchanged. */
export function railroadSigns(h:EditionHazard):RailroadSign[]{
 if(h.kind!=="train")return [];
 const prefix=h.at===RAILROAD_AT?"rail":"rail-"+h.at;
 return [
  {id:prefix+"-advance-right",kind:"warning",x:505,at:h.at-6.35,halfWidth:18,height:47},
  {id:prefix+"-crossbuck-lower-right",kind:"crossbuck",x:509,at:h.at-88/90,halfWidth:17,height:50},
  {id:prefix+"-crossbuck-upper-left",kind:"crossbuck",x:140,at:h.at+42/90,halfWidth:17,height:50},
 ];
}
export function railroadSignY(sign:RailroadSign,time:number){return 315+(time-sign.at)*90;}
export function editionHazardPose(h:EditionHazard,time:number){
 const k=time-h.at, visible=Math.abs(k)<3.1, warning=time>=h.warningAt&&k<.5;
 let x=320,y=315+k*100,angle=Math.PI,altitude=0;
 switch(h.kind){
  case "gullwing": y=315+k*165;break;
  case "train": x=320+k*180;y=railroadCrossingY(h,time);angle=Math.PI/2;break;
  case "semi": y=315+k*130;break;
  case "ufo": x=320+Math.sin(k*1.6)*24;y=315+k*106;altitude=12;angle=0;break;
  case "birds": x=320+Math.sin(k*3)*28;y=315+k*170;altitude=10;break;
  case "plane": x=320+k*35;y=315+k*190;altitude=18;angle=2.92;break;
  case "helicopter": x=320+Math.sin(k*2)*24;y=315+k*95;altitude=14;angle=0;break;
  case "bus": y=315+k*110;break;
  case "tractor": y=315+k*75;angle=0;break;
  case "ambulance": y=315+k*180;break;
  case "motorcycle": x=320+Math.sin(k*4)*25;y=315+k*200;break;
  case "parade-float": y=315+k*80;angle=0;break;
  case "street-sweeper": x=320+Math.sin(k*1.4)*24;y=315+k*95;angle=0;break;
  case "balloon": x=320+Math.sin(k*2)*24;y=315+k*80;altitude=10;angle=0;break;
  case "delivery-van": y=315+k*125;break;
 }
 return {x,y,angle,width:2*(h.kind==="train"?h.halfDepth:h.halfWidth),height:2*(h.kind==="train"?h.halfWidth:h.halfDepth),visible,warning,altitude};
}
