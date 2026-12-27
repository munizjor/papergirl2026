import assert from "node:assert/strict";
import { test } from "node:test";
import { trafficPose, carOverlapsRider } from "./traffic.ts";
import type { Hazard } from "./route.ts";
const leftCross: Hazard = {id:"cross",kind:"car",lane:1,movement:"cross",fromSide:"left",intersectionAt:20,at:20.45};
const rightTurn: Hazard = {id:"turn",kind:"car",lane:3,movement:"turn",fromSide:"right",direction:"same",intersectionAt:43,at:43.5};
const leftTurn: Hazard = {id:"turn2",kind:"car",lane:1,movement:"turn",fromSide:"left",direction:"oncoming",intersectionAt:70,at:69.5};
test("cross traffic travels across horizontal street in either direction",()=>{
 const first=trafficPose(leftCross,18.5),middle=trafficPose(leftCross,20.45),last=trafficPose(leftCross,22.4);
 assert.ok(first.x<0);assert.equal(middle.x,320);assert.ok(last.x>640);
 assert.ok(Math.abs(middle.y-(315+0.45*90))<0.001);
 assert.equal(middle.angle,90);
 const right=trafficPose({...leftCross,fromSide:"right"},19.5);
 assert.ok(right.x>320);assert.equal(right.angle,-90);
});
test("turning traffic follows a continuous curved merge and leaves in its proper lane",()=>{
 for (const h of [rightTurn,leftTurn]) {
  const expected=h.fromSide==="right"?395:245;
  const early=trafficPose(h,h.at-1.5), apex=trafficPose(h,h.at), late=trafficPose(h,h.at+1);
  assert.ok(Math.abs(early.x-expected)>100);
  assert.equal(apex.x,expected);assert.equal(late.x,expected);
  for(let t=h.at-1.3;t<h.at+.3;t+=1/120){
   const a=trafficPose(h,t),b=trafficPose(h,t+1/120);
   assert.ok(Math.hypot(b.x-a.x,b.y-a.y)<4,"continuous motion");
  }
  assert.equal(late.angle,h.direction==="same"?0:180);
 }
});
test("rotated vehicle collision reflects actual pose and a safe opposite lane remains",()=>{
 const at=20,pose=trafficPose(leftCross,at);
 assert.equal(carOverlapsRider(pose,pose.x),true);
 assert.equal(carOverlapsRider(pose,395),false);
 assert.equal(carOverlapsRider({...pose,y:315-100},pose.x),false);
});

test("swanga wide rims are represented in collision footprint while lane clearance remains",()=>{
 const car:Hazard={id:"swanga",at:20,lane:3,kind:"car",direction:"same",art:"swanga-burgundy"};
 const pose=trafficPose(car,20);
 assert.ok(carOverlapsRider(pose,pose.x+34));
 assert.ok(!carOverlapsRider(pose,pose.x+43));
});

test("eight directional sprites face actual traffic headings without changing swanga art",async()=>{
 const mod=await import("./traffic.ts");
 const visual=(mod as typeof mod & {trafficVisual?:(h:Hazard,index:number,angle:number)=>{key:string;angle:number}}).trafficVisual;
 assert.ok(visual,"direction-specific traffic artwork selector");
 const same:Hazard={id:"same",at:10,lane:3,kind:"car",direction:"same"};
 const incoming:Hazard={...same,id:"incoming",lane:1,direction:"oncoming"};
 for (let index=0;index<3;index++) {
  assert.deepEqual(visual(same,index,0),{key:"car"+index,angle:0});
  assert.deepEqual(visual(incoming,index,180),{key:"car-front"+index,angle:0});
 }
 assert.deepEqual(visual(leftTurn,2,90),{key:"car-right2",angle:0});
 assert.deepEqual(visual(leftCross,2,90),{key:"car-right2",angle:0});
 assert.deepEqual(visual(rightTurn,1,-90),{key:"car-left1",angle:0});
 assert.deepEqual(visual(rightTurn,1,-60),{key:"car-up-left1",angle:-15});
 assert.deepEqual(visual(rightTurn,1,-30),{key:"car-up-left1",angle:15});
 assert.deepEqual(visual(leftTurn,2,120),{key:"car-down-right2",angle:-15});
 assert.deepEqual(visual(leftTurn,2,150),{key:"car-down-right2",angle:15});
 assert.deepEqual(visual(same,0,45),{key:"car-up-right0",angle:0});
 assert.deepEqual(visual(same,0,225),{key:"car-down-left0",angle:0});
 assert.deepEqual(visual(same,0,315),{key:"car-up-left0",angle:0});
 assert.deepEqual(visual(same,0,-135),{key:"car-down-left0",angle:0});
 assert.deepEqual(visual({...same,art:"swanga-gold"},1,0),{key:"swanga-gold",angle:0});
});
