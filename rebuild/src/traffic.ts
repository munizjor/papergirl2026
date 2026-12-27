import type { Hazard } from "./route.ts";

export type TrafficPose = { x: number; y: number; angle: number; halfWidth?:number;halfDepth?:number };
export const PLAYER_LINE = 315;
export const SCROLL_SPEED = 90;
const HORIZONTAL_SPEED = 230;
const TURN_RADIUS = 55;
const TURN_DURATION = 0.6;

function laneX(h: Hazard) {
  return h.x ?? [188, 245, 320, 395, 452][h.lane];
}

/** Continuous road-relative path; coordinate and rotation are shared by rendering and collision. */
export function trafficPose(h: Hazard, time: number): TrafficPose {
  const k = time - h.at;
  const junction = PLAYER_LINE + (time - (h.intersectionAt ?? h.at)) * SCROLL_SPEED;
  const entrySide = h.fromSide === "right" ? 1 : -1;
  const incomingAngle = entrySide === 1 ? -90 : 90;
  const same = h.direction === "same";
  if (h.movement === "cross") {
    return { x: 320 - entrySide * k * HORIZONTAL_SPEED, y: junction, angle: incomingAngle };
  }
  if (h.movement === "turn") {
    const x = laneX(h);
    const verticalSign = same ? -1 : 1;
    const exitAngle = same ? 0 : 180;
    if (k < -TURN_DURATION) {
      return { x: x + entrySide * (TURN_RADIUS + (-k - TURN_DURATION) * HORIZONTAL_SPEED),
        y: junction, angle: incomingAngle };
    }
    if (k < 0) {
      const u = (k + TURN_DURATION) / TURN_DURATION;
      const theta = u * Math.PI / 2;
      return {
        x: x + entrySide * TURN_RADIUS * (1 - Math.sin(theta)),
        y: junction + verticalSign * TURN_RADIUS * (1 - Math.cos(theta)),
        angle: incomingAngle + (exitAngle - incomingAngle) * u,
      };
    }
    return {x,y:junction+verticalSign*(TURN_RADIUS+k*(same?45:64)),angle:exitAngle};
  }
  return {x:laneX(h), y:PLAYER_LINE+k*(same?45:154), angle:same?0:180,...(h.art?{halfWidth:37,halfDepth:35}:{})};
}

/** Choose the supplied view facing the nearest of eight headings.
 * Rotate only by the residual heading so turning cars keep a continuous pose.
 * Swangas retain their dedicated artwork. */
export function trafficVisual(h: Hazard, index: number, angle: number): {key:string;angle:number} {
  if (h.art) return {key:h.art,angle};
  const octant = Math.round(angle / 45);
  const view = ((octant % 8) + 8) % 8;
  return {key:["car","car-up-right","car-right","car-down-right","car-front","car-down-left","car-left","car-up-left"][view]+(index%3),angle:angle-octant*45};
}

/** Car rectangle projected into road coordinates; rider's wheel footprint adds a small margin. */
export function carOverlapsRider(p: TrafficPose, riderX: number): boolean {
  const r = p.angle * Math.PI / 180;
  const dx = riderX - p.x, dy = PLAYER_LINE - p.y;
  // Rotate the rider into the car's local axes instead of treating turned cars as vertical.
  const localX = Math.cos(r) * dx + Math.sin(r) * dy;
  const localY = -Math.sin(r) * dx + Math.cos(r) * dy;
  return Math.abs(localX) < (p.halfWidth??29) && Math.abs(localY) < (p.halfDepth??32);
}
