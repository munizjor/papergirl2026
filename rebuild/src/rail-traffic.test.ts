import assert from "node:assert/strict";
import {test} from "node:test";
import {Simulation,STEP} from "./sim.ts";
import {HOUSTON_ROUTE,RAILROAD_CROSSINGS,railroadCrossingY} from "./extended-route.ts";
import {overlapsRailBed} from "./recovery-traffic.ts";
const idle={left:false,right:false,throw:false,jump:false};
test("road traffic never occupies the rail bed once freight starts, at both actual crossings",()=>{
 for(const seed of [0,.42,.99])for(const boost of [false,true]){
  const s=new Simulation(()=>seed);s.start();s.invuln=100;let seen=0,moved=false;
  for(let i=0;i<12000&&s.mode==="playing";i++){
   const before=s.railWaiting,car=HOUSTON_ROUTE.hazards.find(h=>h.kind==="car")!,old=s.trafficCarPose(car);
   s.tick(STEP,{...idle,forward:boost});
   if(s.railWaiting){
    if(Math.abs(s.trafficCarPose(car).y-old.y)>.01)moved=true;
    const rail=s.railroadWarning!;
    if(s.trainPoses().length)for(const h of HOUSTON_ROUTE.hazards.filter(h=>h.kind==="car"))assert.ok(!overlapsRailBed(s.trafficCarPose(h),railroadCrossingY(rail,s.time)),h.id+" at "+rail.at);
   }else if(before)seen++;
   if(seen===2)break;
  }
  assert.equal(seen,2);assert.ok(moved,"road traffic moves while the train waits");
 }
});
test("forced late approach with a car already on the tracks clears it before train appears",()=>{
 const s=new Simulation(()=>.42);s.start();s.invuln=100;
 const rail=RAILROAD_CROSSINGS[0];s.time=rail.at-1.2;
 let waits=0,visible=false;
 for(let i=0;i<1200;i++){
  s.tick(STEP,idle);
  if(s.railWaiting){waits++;if(s.trainPoses().length){visible=true;for(const h of HOUSTON_ROUTE.hazards.filter(h=>h.kind==="car"))assert.ok(!overlapsRailBed(s.trafficCarPose(h),railroadCrossingY(rail,s.time)),h.id);}}
  else if(waits)break;
 }
 assert.ok(visible);assert.ok(waits>0);
});
