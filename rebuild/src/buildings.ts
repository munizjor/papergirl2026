import {BUILDINGS, type Building} from "./extended-route.ts";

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


/** Pixel coordinates measured at the actual bottom step/apron in every
 * 96x144 supplied atlas frame. Variants have subtly different artwork bounds,
 * so we anchor them individually rather than assuming one generic center. */
const LANDINGS:readonly (readonly [number,number])[]=[
 [57,138],[63,143],[60,143],[60,143],[60,143],
 [54,142],[56,143],[56,143],[56,143],[56,143],
 [51,143],[49,142],[49,142],[49,143],[49,143],
 [55,141],[57,143],[55,143],[55,142],[56,142],
 [53,140],[51,142],[51,142],[51,142],[51,142],
 [48,136],[48,143],[48,143],[48,143],[48,143],
 [57,143],[57,143],[57,143],[57,142],[57,143],
 [59,141],[51,136],[29,137],[49,141],[51,141],[48,140],[51,140],[49,141]
];
export type Paving={fill:number;edge:number;joint:number;brick?:boolean};
const HOUSE_PAVING:Paving[]=[
 {fill:0xead2b3,edge:0xb19b7d,joint:0xc8af90},
 {fill:0xc78266,edge:0x925641,joint:0xa86a54,brick:true},
 {fill:0xcda982,edge:0x937758,joint:0xb18c6b},
 {fill:0xeacead,edge:0xaf9375,joint:0xc8ac8c},
 {fill:0xe3c6ae,edge:0xae8f77,joint:0xc5a68d},
 {fill:0xddbea4,edge:0xa78e76,joint:0xbca08a},
 {fill:0xf8dfbe,edge:0xbf9f7e,joint:0xd7b99a},
];
const OTHER_PAVING:Paving[]=[
 {fill:0xbda995,edge:0x897562,joint:0x9e8a75},
 {fill:0xe5c9ad,edge:0xad937b,joint:0xc1a68d},
 {fill:0xb3a591,edge:0x827365,joint:0x988975},
 {fill:0xb6aaa0,edge:0x8c8178,joint:0x9b8e84},
 {fill:0xe4d2b9,edge:0xac9c84,joint:0xc0af96},
 {fill:0xddc4a9,edge:0xa58f7a,joint:0xbda489},
 {fill:0xe7d1b8,edge:0xae9a82,joint:0xc7b097},
 {fill:0xd5bfa6,edge:0xa18e75,joint:0xb6a18b},
];
export type Walkway={entranceX:number; sidewalkX:number; startY:number; endY:number; width:number; paving:Paving};
export function buildingWalkway(b:Building,edition:number):Walkway{
 const frame=buildingFrame(b,edition),left=b.x<320, extent=buildingDisplayWidth(b);
 const [pixelX,pixelY]=frame===undefined?[b.art==="landmark-space-center"?40:b.art==="landmark-monument"?44:53,142]:LANDINGS[frame];
 const entranceX=Math.max(7,Math.min(633,b.x+(pixelX/BUILDING_FRAME_WIDTH-.5)*extent));
 const sidewalkX=left?160:480;
 const startY=(pixelY-BUILDING_FRAME_HEIGHT)*extent/BUILDING_FRAME_WIDTH-2;
 const endY=Math.max(18,Math.min(32,18+Math.abs(sidewalkX-entranceX)*.095));
 const paving=frame===undefined?HOUSE_PAVING[0]:frame<35?HOUSE_PAVING[Math.floor(frame/5)]:OTHER_PAVING[frame-35];
 return {entranceX,sidewalkX,startY,endY,width:b.art?14:13,paving};
}
export type PathPoint={x:number;y:number;nx:number;ny:number};
/** A shallow cubic bend begins across the bottom landing, ends perpendicular
 * to the lawn-side sidewalk edge, and keeps constant width all the way. */
export function walkwayPoints(w:Walkway):PathPoint[]{
 const a={x:w.entranceX,y:w.startY}, d={x:w.sidewalkX,y:w.endY},dx=d.x-a.x;
 const b={x:a.x+dx*.06,y:a.y+Math.min(16,(d.y-a.y)*.65)},c={x:d.x-dx*.32,y:d.y};
 const out:PathPoint[]=[];
 for(let i=0;i<=20;i++){
  const t=i/20,u=1-t;
  const x=u*u*u*a.x+3*u*u*t*b.x+3*u*t*t*c.x+t*t*t*d.x;
  const y=u*u*u*a.y+3*u*u*t*b.y+3*u*t*t*c.y+t*t*t*d.y;
  const vx=i===0?0:3*u*u*(b.x-a.x)+6*u*t*(c.x-b.x)+3*t*t*(d.x-c.x);
  const vy=i===0?1:3*u*u*(b.y-a.y)+6*u*t*(c.y-b.y)+3*t*t*(d.y-c.y);
  const len=Math.hypot(vx,vy)||1;
  out.push({x,y,nx:-vy/len,ny:vx/len});
 }
 return out;
}
export function walkwayOutline(points:PathPoint[],width:number){
 const half=width/2;
 return [...points.map(p=>({x:p.x+p.nx*half,y:p.y+p.ny*half})),
 ...points.slice().reverse().map(p=>({x:p.x-p.nx*half,y:p.y-p.ny*half}))];
}
