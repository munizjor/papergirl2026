import {BUILDINGS, type Building} from "./route.ts";

/** The supplied sprite sheet is seven house families x five colors, followed
 * by three repeatable commercial buildings and five unique landmarks. */
export const BUILDING_FRAME_WIDTH = 96;
export const BUILDING_FRAME_HEIGHT = 144;
const originalLandmarks = ["landmark-astrodome", "landmark-monument", "landmark-space-center"];
export const NEW_LANDMARKS = {
  "scenery-right-9": {frame:38,name:"RIVER OAKS THEATRE"},
  "scenery-right-12": {frame:39,name:"HOUSTON CITY HALL"},
  "scenery-left-20": {frame:40,name:"PENNZOIL PLACE"},
  "scenery-left-31": {frame:41,name:"ALLEY THEATRE"},
  "scenery-left-39": {frame:42,name:"1940 AIR TERMINAL"},
} as const;
type LandmarkLot = keyof typeof NEW_LANDMARKS;
const special = (b:Building) => NEW_LANDMARKS[b.id as LandmarkLot];
const houses = BUILDINGS.filter(b=>!b.art).sort((a,b)=>(a.x<320?0:1)-(b.x<320?0:1)||a.at-b.at);
const houseIndices = new Map(houses.map((b,i)=>[b.id,i]));
export function isOriginalLandmark(b:Building) {
  return originalLandmarks.includes(b.art??"");
}
export function buildingLandmarkName(b:Building):string {
  return special(b)?.name??(b.art==="landmark-astrodome"?"ASTRODOME":b.art==="landmark-monument"?"SAN JACINTO":b.art==="landmark-space-center"?"SPACE CENTER":"");
}
export function buildingFrame(b:Building, edition:number):number|undefined {
  if(isOriginalLandmark(b))return undefined;
  const unique = special(b);
  if(unique)return unique.frame;
  if(b.art) return b.art==="warehouse"||b.art==="supply"?37:b.art==="stripmall"?36:35;
  const i=houseIndices.get(b.id)??0;
  const e=Math.max(1,Math.floor(edition))-1;
  const family=(i+e)%7;
  const color=(i+Math.floor(i/7)+e)%5;
  return family*5+color;
}
export function buildingDisplayWidth(b:Building):number {
  return 2*(b.halfWidth??36*b.scale);
}


/** Entrance contact points normalized to the supplied sprite's visible width.
 * Color variants share the same geometry. Walkways start below the front
 * steps, turn along the front lawn and overlap the public footpath. */
const HOUSE_DOORS=[.62,.64,.63,.54,.64,.65,.63];
const OTHER_DOORS=[.54,.55,.65,.51,.50,.50,.62,.50];
export type Walkway={entranceX:number; sidewalkX:number; startY:number; turnY:number; width:number};
export function buildingWalkway(b:Building,edition:number):Walkway{
  const frame=buildingFrame(b,edition), left=b.x<320;
  const door=frame===undefined
    ? b.art==="landmark-space-center"?.42:b.art==="landmark-monument"?.43:.55
    : frame<35?HOUSE_DOORS[Math.floor(frame/5)]:OTHER_DOORS[frame-35];
  const extent=buildingDisplayWidth(b);
  // Larger outer lots may crop a small amount at the screen edge. Keep the
  // entrance connection visible without putting any paving in the road.
  const entranceX=Math.max(7,Math.min(633,b.x+(door-.5)*extent));
  return {entranceX,sidewalkX:left?162:478,startY:-8,turnY:19,width:b.art?15:13};
}
