import assert from "node:assert/strict";
import {test} from "node:test";
import {HOUSTON_ROUTE} from "./extended-route.ts";
import {trafficPose} from "./traffic.ts";
import {Simulation,STEP} from "./sim.ts";
import {roadVehiclesOverlap} from "./recovery-traffic.ts";
test("straight cars follow right-hand drive lane directions and merging cars enter the proper lane",()=>{
 for(const h of HOUSTON_ROUTE.hazards.filter(h=>h.kind==="car"&&h.movement!=="cross")){
  const pose=trafficPose(h,h.at+1);
  assert.equal(pose.x,h.direction==="same"?395:245,h.id);
 }
});
test("road vehicles never intersect each other on the visible route, including after railway waits",()=>{
 for(const seed of [0,.42,.99])for(const boost of [false,true]){
 const s=new Simulation(()=>seed);s.start();s.invuln=100;
 const cars=HOUSTON_ROUTE.hazards.filter(h=>h.kind==="car"),idle={left:false,right:false,throw:false,jump:false};
 for(let i=0;i<11000&&s.mode==="playing";i++){
  s.tick(STEP,{...idle,forward:boost});const visible=cars.map(h=>({id:h.id,p:s.trafficCarPose(h)})).filter(h=>h.p.x>-30&&h.p.x<670&&h.p.y>-300&&h.p.y<680);
  for(let j=0;j<visible.length;j++)for(let k=j+1;k<visible.length;k++)
   assert.ok(!roadVehiclesOverlap(visible[j].p,visible[k].p),JSON.stringify({time:s.time,first:visible[j],second:visible[k]}));
 }
 }
});
test("traffic detours around a real fallen rider without vehicle-to-vehicle overlap",()=>{
 const s=new Simulation(()=>.42);s.start();const h=HOUSTON_ROUTE.hazards.find(h=>h.id==="traffic-8")!;
 s.time=h.at-STEP;s.x=s.hazardBaseX(h);const idle={left:false,right:false,throw:false,jump:false};
 s.tick(STEP,idle);assert.equal(s.recoveryPhase,"fall");
 const cars=HOUSTON_ROUTE.hazards.filter(h=>h.kind==="car");
 for(let i=0;i<240;i++){
  s.tick(STEP,idle);const visible=cars.map(h=>({id:h.id,p:s.trafficCarPose(h)})).filter(h=>h.p.x>-30&&h.p.x<670&&h.p.y>-300&&h.p.y<680);
  for(let j=0;j<visible.length;j++)for(let k=j+1;k<visible.length;k++)
   assert.ok(!roadVehiclesOverlap(visible[j].p,visible[k].p),JSON.stringify({time:s.time,first:visible[j],second:visible[k]}));
 }
 assert.equal(s.lives,4);
});
