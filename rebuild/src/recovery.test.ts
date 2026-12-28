import assert from "node:assert/strict";
import {test} from "node:test";
import {Simulation,STEP,PLAYER_Y} from "./sim.ts";
import {HOUSTON_ROUTE,type Hazard} from "./extended-route.ts";
const idle={left:false,right:false,throw:false,jump:false};
const commands={left:true,right:false,throw:true,jump:true,forward:true};
function tick(s:Simulation,t:number,input=idle){for(let i=0;i<Math.round(t/STEP);i++)s.tick(STEP,input);}
function hit(s:Simulation,papers=16,lives=5){
 const h=HOUSTON_ROUTE.hazards.find(h=>h.kind==="car"&&!h.movement)!;
 s.start();s.time=h.at-STEP;s.x=s.hazardBaseX(h);s.papers=papers;s.lives=lives;s.tick(STEP,idle);return h;
}
test("actual heart loss triggers fall, single paper drop and fixed rider position",()=>{
 const s=new Simulation();hit(s);const initialX=s.x,initialT=s.time,clock=s.clockTime;
 assert.equal(s.lives,4);assert.equal(s.papers,15);assert.equal(s.recoveryPhase,"fall");assert.equal(s.droppedPapers.length,1);
 assert.equal(s.droppedPapers[0].at,initialT);assert.equal(s.droppedPapers[0].x,initialX);
 tick(s,.25,commands);assert.equal(s.recoveryPhase,"down");
 tick(s,1,commands);assert.equal(s.x,initialX);assert.equal(s.time,initialT);assert.ok(Math.abs(s.clockTime-clock-1.25)<1e-6);
 assert.equal(s.papers,15);assert.equal(s.score,0);assert.equal(s.jump,0);
 s.pause();tick(s,5,commands);assert.equal(s.recoveryPhase,"down");s.pause();
 tick(s,.99,commands);assert.equal(s.recoveryPhase,"down");tick(s,.02,commands);assert.equal(s.recoveryPhase,"getup");
 tick(s,.35,idle);assert.equal(s.recoveryPhase,null);assert.ok(s.invuln>0);assert.equal(s.x,initialX);assert.equal(s.droppedPapers.length,1);
 s.tick(STEP,{...idle,right:true});assert.ok(s.x>initialX);
});
test("last heart shows fall and down pose before Route Ended; no newspaper when empty",()=>{
 const s=new Simulation();hit(s,0,1);assert.equal(s.mode,"playing");assert.equal(s.recoveryPhase,"fall");assert.equal(s.papers,0);assert.equal(s.droppedPapers.length,0);
 tick(s,2.2,commands);assert.equal(s.mode,"playing");tick(s,.1,commands);assert.equal(s.mode,"results");assert.equal(s.reason,"BIKE DOWN");
 s.start();assert.equal(s.recoveryPhase,null);assert.equal(s.droppedPapers.length,0);
});
test("approaching traffic advances and yields without taking another heart or paper",()=>{
 const s=new Simulation();const a=HOUSTON_ROUTE.hazards[0];
 const close:Hazard={id:"qa-close",at:a.at+.7,lane:3,kind:"car",direction:"oncoming"};
 HOUSTON_ROUTE.hazards.push(close);
 try{
  hit(s);const start=s.trafficCarPose(a),other=s.trafficCarPose(close);
  tick(s,1,commands);const p=s.trafficCarPose(a),q=s.trafficCarPose(close);
  assert.ok(Math.abs(p.x-start.x)+Math.abs(p.y-start.y)>15,"impact car continues around or away");
  assert.ok(Math.abs(q.x-other.x)+Math.abs(q.y-other.y)>10,"approaching car moves or approaches safe wait");
  assert.equal(s.lives,4);assert.equal(s.papers,15);assert.equal(s.droppedPapers.length,1);
  tick(s,1.7,commands);assert.equal(s.recoveryPhase,null);assert.equal(s.lives,4);
 }finally{HOUSTON_ROUTE.hazards.pop();}
});
test("no-clear-lane car waits outside the fallen-bike footprint, then resumes without a teleport",async()=>{
 const {RecoveryTraffic,overlapsDownedRider}=await import("./recovery-traffic.ts");
 const flow=new RecoveryTraffic();
 const entries=[
  {id:"incoming",canSteer:true,pose:(t:number)=>({x:395,y:190+t*100,angle:180,halfWidth:36,halfDepth:44})},
  {id:"occupied",canSteer:false,pose:(_t:number)=>({x:245,y:220,angle:180,halfWidth:36,halfDepth:44})}
 ];
 let min=Infinity,stopped=false;
 let old=flow.pose(entries[0],0);
 for(let i=1;i<=120;i++){
  const t=i*STEP;flow.step(entries,t,STEP,395);const p=flow.pose(entries[0],t);
  assert.ok(!overlapsDownedRider(p,395),"approaching car enters the blocked bike footprint");
  min=Math.min(min,Math.hypot(p.x-old.x,p.y-old.y));if(Math.abs(p.y-old.y)<.01)stopped=true;
  assert.ok(Math.hypot(p.x-old.x,p.y-old.y)<6,"no teleport");old=p;
 }
 assert.ok(stopped,"blocked car did not wait");
 const previous=old;flow.step(entries,2+STEP,STEP,null);const p=flow.pose(entries[0],2+STEP);
 assert.ok(Math.hypot(p.x-previous.x,p.y-previous.y)<6,"recovery end continuity");
});
