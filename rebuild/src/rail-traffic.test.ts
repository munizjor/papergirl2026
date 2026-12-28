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

test("following traffic brakes behind Paper Girl at both railroad waits",async()=>{
 const {carOverlapsRider}=await import("./traffic.ts");
 for(const seed of [0,.42,.99])for(const boost of [false,true]){
  const s=new Simulation(()=>seed);s.start();s.invuln=100;
  let stopped=0,waits=0,wasWaiting=false,previous=new Map<string,number>();
  for(let i=0;i<12000&&s.mode==="playing";i++){
   // Ride in the center until safely stopped, then place rider in the
   // right-hand traffic lane before a following car approaches.
   if(!s.railWaiting)s.x=320;
   else s.x=395;
   s.tick(STEP,{...idle,forward:boost});
   if(s.railWaiting){
    for(const h of HOUSTON_ROUTE.hazards.filter(h=>h.kind==="car"&&h.direction==="same")){
     const q=s.trafficCarPose(h);
     if(s.x===395&&q.y>=315){
      assert.ok(!carOverlapsRider(q,s.x),"following "+h.id+" overlaps at rail "+s.railroadWarning?.at+" seed "+seed+" boost "+boost);
      if(Math.abs(q.x-s.x)<40&&q.y-315<100&&Math.abs((previous.get(h.id)??-1000)-q.y)<.001)stopped++;
     }
     previous.set(h.id,q.y);
    }
   }else if(wasWaiting){waits++;previous.clear();}
   wasWaiting=s.railWaiting;if(waits===2)break;
  }
  assert.equal(waits,2,"crossings must still clear");assert.ok(stopped>0,"following traffic actually stops behind the rider");
 }
});

test("rail approach queues cars without steering and releases when rider leaves the lane",async()=>{
 const {RecoveryTraffic}=await import("./recovery-traffic.ts");
 const {carOverlapsRider}=await import("./traffic.ts");
 const track=new RecoveryTraffic(),entries=[
  {id:"lead",canSteer:true,pose:(t:number)=>({x:395,y:560-70*t,angle:0,halfWidth:36,halfDepth:44})},
  {id:"follow",canSteer:true,pose:(t:number)=>({x:395,y:690-70*t,angle:0,halfWidth:36,halfDepth:44})}
 ];
 let motion=0;for(let i=0;i<600;i++){
  motion+=STEP;track.step(entries,motion,STEP,null,220,[],395);
  for(const e of entries){const p=track.pose(e,motion);assert.equal(p.x,395);assert.ok(!carOverlapsRider(p,395));assert.ok(p.y>=315+44);}
 }
 const queued=track.pose(entries[0],motion).y;
 assert.ok(queued>=315+44+10&&queued<=315+44+14);
 assert.ok(track.pose(entries[1],motion).y-queued>=80);
 for(let i=0;i<120;i++){motion+=STEP;track.step(entries,motion,STEP,null,220,[],245);}
 assert.ok(track.pose(entries[0],motion).y<queued-30,"car resumes when the rider clears the lane");
});
