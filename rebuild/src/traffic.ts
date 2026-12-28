import type { Hazard, EditionHazardKind } from "./route.ts";

export type TrafficPose = { x: number; y: number; angle: number; halfWidth?:number;halfDepth?:number };
export const PLAYER_LINE = 315;
export const SCROLL_SPEED = 90;
export const CAR_MULTIPLIER=1.5, RIDER_MULTIPLIER=.84, RIDER_SCALE=1.2*RIDER_MULTIPLIER;
export const SUV_WIDTH=34*CAR_MULTIPLIER, SUV_LENGTH=66*CAR_MULTIPLIER;
const CAR_HALF_WIDTH=36,CAR_HALF_DEPTH=44;
const isSwanga=(h:Hazard)=>h.art?.startsWith("swanga-")??false;
export function trafficScale(h:Hazard){return (isSwanga(h)?1.04:1.12)*CAR_MULTIPLIER;}
function trafficBounds(h:Hazard){return isSwanga(h)?{halfWidth:50,halfDepth:48}:{halfWidth:CAR_HALF_WIDTH,halfDepth:CAR_HALF_DEPTH};}
/** World-aligned physical traffic rectangle plus the larger story SUV footprint.
 * Player-contact margins are removed before checking vehicle-to-vehicle clearance. */
export function storyTrafficClearance(p:TrafficPose){
 const a=p.angle*Math.PI/180,w=(p.halfWidth??CAR_HALF_WIDTH)-6,d=(p.halfDepth??CAR_HALF_DEPTH)-5;
 return {hw:Math.abs(Math.cos(a))*w+Math.abs(Math.sin(a))*d+SUV_WIDTH/2+1,
  hd:Math.abs(Math.sin(a))*w+Math.abs(Math.cos(a))*d+SUV_LENGTH/2+1};
}
const HORIZONTAL_SPEED = 230;
const TURN_RADIUS = 55;
const TURN_DURATION = 0.6;

function laneX(h: Hazard) {
  return h.x ?? [188, 245, 320, 395, 452][h.lane];
}

/** Continuous road-relative path; coordinate and rotation are shared by rendering and collision. */
export function trafficPose(h: Hazard, time: number,motionTime=time): TrafficPose {
  const k = motionTime - h.at, bounds=trafficBounds(h);
  const junction = PLAYER_LINE + (time - (h.intersectionAt ?? h.at)) * SCROLL_SPEED;
  const entrySide = h.fromSide === "right" ? 1 : -1;
  const incomingAngle = entrySide === 1 ? -90 : 90;
  const same = h.direction === "same";
  if (h.movement === "cross") {
    return { x: 320 - entrySide * k * HORIZONTAL_SPEED, y: junction, angle: incomingAngle, ...bounds };
  }
  if (h.movement === "turn") {
    const x = laneX(h);
    const verticalSign = same ? -1 : 1;
    const exitAngle = same ? 0 : 180;
    if (k < -TURN_DURATION) {
      return { x: x + entrySide * (TURN_RADIUS + (-k - TURN_DURATION) * HORIZONTAL_SPEED),
        y: junction, angle: incomingAngle, ...bounds };
    }
    if (k < 0) {
      const u = (k + TURN_DURATION) / TURN_DURATION;
      const theta = u * Math.PI / 2;
      return {
        x: x + entrySide * TURN_RADIUS * (1 - Math.sin(theta)),
        y: junction + verticalSign * TURN_RADIUS * (1 - Math.cos(theta)),
        angle: incomingAngle + (exitAngle - incomingAngle) * u, ...bounds,
      };
    }
    return {x,y:junction+verticalSign*(TURN_RADIUS+k*(same?45:64)),angle:exitAngle,...bounds};
  }
  return {x:laneX(h), y:PLAYER_LINE+(time-h.at)*SCROLL_SPEED+k*(same?-45:64), angle:same?0:180,...bounds};
}

// Rotate the rare sighting among three existing traffic paths. When DeLorean is the
// edition's surprise, none of the ordinary candidates uses its artwork.
const DELOREAN_SLOTS=["turn-maple","traffic-5","cross-main"] as const;
export function editionTraffic(h:Hazard,edition:number,special:EditionHazardKind):Hazard{
  if(h.art!=="delorean")return h;
  const selected=DELOREAN_SLOTS[(edition-1)%DELOREAN_SLOTS.length];
  return special!=="gullwing"&&h.id===selected?h:{...h,art:undefined};
}

/** Choose the supplied view facing the nearest of eight headings.
 * Rotate only by the residual heading so turning cars keep a continuous pose.
 * Swangas retain their dedicated artwork. */
export function trafficVisual(h: Hazard, index: number, angle: number): {key:string;angle:number} {
  if (isSwanga(h)) return {key:h.art!,angle};
  const octant = Math.round(angle / 45);
  const view = ((octant % 8) + 8) % 8;
  const direction=["rear","up-right","right","down-right","front","down-left","left","up-left"][view];
  return {key:h.art==="delorean"?"delorean-"+direction:direction==="rear"?"car"+(index%3):"car-"+direction+(index%3),angle:angle-octant*45};
}

/** Car rectangle projected into road coordinates; rider's wheel footprint adds a small margin. */
export function carOverlapsRider(p: TrafficPose, riderX: number): boolean {
  const r = p.angle * Math.PI / 180;
  const dx = riderX - p.x, dy = PLAYER_LINE - p.y;
  // Rotate the rider into the car's local axes instead of treating turned cars as vertical.
  const localX = Math.cos(r) * dx + Math.sin(r) * dy;
  const localY = -Math.sin(r) * dx + Math.cos(r) * dy;
  return Math.abs(localX) < (p.halfWidth??CAR_HALF_WIDTH) && Math.abs(localY) < (p.halfDepth??CAR_HALF_DEPTH);
}
