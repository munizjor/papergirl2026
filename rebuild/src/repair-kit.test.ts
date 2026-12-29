import assert from "node:assert/strict";
import {test} from "node:test";
import {Simulation, STEP, isSidewalk} from "./sim.ts";
import {HOUSTON_ROUTE,EDGE_PROPS,protectedRoad,canopyObscures,type RefillBundle} from "./extended-route.ts";
function getKit(s:Simulation):RefillBundle|null{return s.repairKit;}
const idle={left:false,right:false,throw:false,jump:false};
function bump(s:Simulation,i=0){
 const h=HOUSTON_ROUTE.hazards.filter(h=>h.kind==="car"&&!h.movement)[i];
 s.time=h.at-STEP;s.x=s.hazardBaseX(h);s.invuln=0;s.tick(STEP,idle);
 s.x=320;s.invuln=100;
}
function bumpProp(s:Simulation,index=0){const p=EDGE_PROPS.filter(x=>x.solid&&x.kind!=="tree")[index];s.time=p.at-STEP;s.x=p.x;s.invuln=0;s.tick(STEP,idle);s.x=320;s.invuln=100;}
function tick(s:Simulation,seconds:number){for(let i=0;i<Math.round(seconds/STEP);i++)s.tick(STEP,idle);}
test("clean ride never produces a repair kit",()=>{
 const s=new Simulation(()=>.42);s.start();s.invuln=100;tick(s,20);
 assert.equal(s.repairKit,null);assert.equal(s.repairUsed,false);
});
test("first actual surviving hit arms a 7-second active timer; pause freezes it",()=>{
 const s=new Simulation(()=>.42);s.start();bump(s);assert.equal(s.lives,4);
 tick(s,3);s.pause();tick(s,10);assert.equal(s.repairKit,null);s.pause();
 tick(s,3.9);assert.equal(s.repairKit,null);tick(s,.2);
 const kit=getKit(s);assert.ok(kit);assert.equal(s.repairUsed,true);assert.ok(isSidewalk(kit.x));
 assert.ok(kit.at>s.time+1);assert.ok(!protectedRoad(kit.at));
});
test("two confirmed hits do not reset the original timer or create another kit",()=>{
 const s=new Simulation(()=>.42);s.start();bump(s);tick(s,4);bumpProp(s,1);
 assert.equal(s.lives,3);tick(s,2.9);assert.equal(s.repairKit,null);tick(s,.2);
 const kit=getKit(s);assert.ok(kit);assert.equal(s.repairUsed,true);
 s.time=kit.at+2;s.x=320;s.tick(STEP,idle);assert.equal(s.repairKit,null);
 s.lives=4;bumpProp(s,4);tick(s,12);assert.equal(s.repairKit,null);assert.equal(s.repairUsed,true);
});
test("street pass cannot collect; sidewalk overlap repairs exactly one normal heart",()=>{
 const s=new Simulation(()=>.42);s.start();bump(s);tick(s,7.1);
 const kit=getKit(s);assert.ok(kit);s.time=kit.at-STEP;s.x=320;s.tick(STEP,idle);
 assert.equal(s.lives,4);assert.ok(s.repairKit);
 s.x=kit.x;s.tick(STEP,idle);assert.equal(s.lives,5);assert.equal(s.repairKit,null);
 assert.equal(s.signals.filter(e=>e.text==="BIKE REPAIRED +1").length,1);
 s.tick(STEP,idle);assert.equal(s.lives,5);
 s.start();assert.equal(s.repairUsed,false);assert.equal(s.repairKit,null);
});
test("fatal hit, route end, and full health cancel pending repair",()=>{
 const s=new Simulation(()=>.42);s.start();s.lives=1;bump(s);tick(s,2.3);assert.equal(s.mode,"results");assert.equal(s.repairKit,null);
 s.start();bump(s);s.time=149.99;tick(s,2.7);assert.equal(s.mode,"results");assert.equal(s.repairKit,null);
 s.start();bump(s);s.lives=5;tick(s,8);assert.equal(s.repairKit,null);
});
test("all exposed ordinary car hit positions before the late finish can find a clear visible kit within 5–10 active seconds",()=>{
 for(const h of HOUSTON_ROUTE.hazards.filter(h=>h.kind==="car"&&!h.movement&&h.at<137)){
  const s=new Simulation(()=>.42);s.start();s.setStoryViewport(-100,500);
  s.time=h.at-STEP;s.x=s.hazardBaseX(h);s.tick(STEP,idle);
  if(canopyObscures(s.x,-s.time*90,9,15)){assert.equal(s.lives,5,h.id);assert.equal(s.repairKit,null);continue;}
  assert.equal(s.lives,4,h.id);s.x=320;s.invuln=100;
  let active=0;
  while(active<10.1&&!s.repairUsed&&s.mode==="playing"){
   const waiting=s.railWaiting;s.tick(STEP,idle);if(!waiting)active+=STEP;
  }
  assert.ok(s.repairUsed,h.id);assert.ok(active>=4.99&&active<=10.05,h.id+" "+active);
  const k=getKit(s);assert.ok(k);assert.ok(k.at>s.time+1);assert.ok(isSidewalk(k.x));
 }
});
