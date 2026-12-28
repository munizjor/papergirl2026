import assert from "node:assert/strict";
import {test} from "node:test";
import {BeniCameo,chooseBubbleBox} from "./beni.ts";
const DT=1/60;
function state(progress:number,speed=90,rail:number|null=null){return {progress,speed,viewTop:-330,viewBottom:740,waitingRail:rail,enabled:true}}
test("one sidewalk cameo begins at seven active seconds, greets, replies and drifts out",()=>{
 const b=new BeniCameo();let p=0,first=-1,seen:string[]=[],last="";
 for(let i=0;i<4500;i++){
  p+=90*DT;b.step(DT,state(p));
  const pose=b.pose(p);if(pose&&first<0)first=i*DT;
  if(pose){assert.ok(pose.x>=447&&pose.x<=469);assert.ok(pose.speed>=0&&pose.speed<=210);if(pose.speech&&pose.speech!==last){seen.push(pose.speech);last=pose.speech;}}
 }
 assert.ok(first>=6.9&&first<=7.1);assert.deepEqual(seen,["Hi paper girl!","Hi Beni!"]);assert.equal(b.pose(p),null);assert.equal(b.status,"done");
});
test("fast start and narrow viewport do not teleport the scooter; reset/cancel stop speech",()=>{
 const b=new BeniCameo();let p=0,old:number|null=null,seen=false;
 for(let i=0;i<2500;i++){
  p+=121.5*DT;b.step(DT,{...state(p,121.5),viewTop:40,viewBottom:440});
  const q=b.pose(p);if(q){seen=true;if(old!==null)assert.ok(Math.abs(q.world-old)<3.6);old=q.world;}
 }
 assert.ok(seen);assert.equal(b.status,"done");b.reset();assert.equal(b.status,"scheduled");
 b.cancel();assert.equal(b.pose(p),null);
});
test("conditional rail fixture holds the scooter before the real stop line, heart once, pushes off after clear",()=>{
 const b=new BeniCameo();let p=0;
 for(let i=0;i<900;i++){p+=90*DT;b.step(DT,state(p));}
 assert.ok(b.pose(p));const rail=(p+15)/90+1.05,stop=(rail-1.05)*90;p=stop;
 let heart=0,previous=false;
 for(let i=0;i<450;i++){b.step(DT,state(p,0,rail));const q=b.pose(p);assert.ok(q);assert.ok(q.world<=stop+1e-6);const yes=q.speech==="♥";if(yes&&!previous)heart++;previous=yes;}
 assert.equal(heart,1);const before=b.pose(p);assert.equal(before?.frame,"stopped");
 for(let i=0;i<90;i++){p+=90*DT;b.step(DT,state(p));}
 assert.ok(b.pose(p));assert.ok(b.pose(p)!.world>before!.world);assert.notEqual(b.pose(p)!.speech,"♥");
});
test("speech layout stays within safe viewport and avoids cue rectangles",()=>{
 const bounds={x:0,y:0,w:320,h:520},cue={x:210,y:100,w:100,h:45};
 assert.equal(chooseBubbleBox({x:298,y:165},{w:96,h:24},bounds,[cue]),null);
 const box=chooseBubbleBox({x:190,y:165},{w:96,h:24},bounds,[cue]);assert.ok(box);
 assert.ok(box.x>=0&&box.x+box.w<=320);assert.ok(box.y>=0);
 assert.ok(box.x+box.w<=cue.x||box.x>=cue.x+cue.w||box.y+box.h<=cue.y||box.y>=cue.y+cue.h);
});
test("real simulation crossing fixture suspends cameo and heart uses actual rail clearance",async()=>{
 const {Simulation,STEP}=await import("./sim.ts");const s=new Simulation(()=>.42);s.start();s.time=35;s.invuln=100;s.setStoryViewport(-250,650);
 const idle={left:false,right:false,throw:false,jump:false};let sawWait=false,heart=false,cleared=false;
 for(let i=0;i<1800;i++){
  s.tick(STEP,idle);const q=s.beni.pose(s.time*90);
  if(s.railWaiting){sawWait=true;if(q?.speech==="♥"){heart=true;assert.equal(q.frame,"stopped");assert.ok(q.world<50*90);}}
  if(sawWait&&!s.railWaiting){cleared=true;if(q)assert.notEqual(q.speech,"♥");break;}
 }
 assert.ok(sawWait&&heart&&cleared);
});
test("pause, crash and retry leave no pending speech in the actual simulation",async()=>{
 const {Simulation,STEP}=await import("./sim.ts");const idle={left:false,right:false,throw:false,jump:false};const s=new Simulation(()=>.42);s.start();s.invuln=100;
 for(let i=0;i<500;i++)s.tick(STEP,idle);
 const q=s.beni.pose(s.time*90);assert.ok(q);s.pause();s.tick(5,idle);assert.deepEqual(s.beni.pose(s.time*90),q);s.pause();
 s.time=11-STEP;s.x=395;s.invuln=0;s.tick(STEP,idle);assert.equal(s.recoveryPhase,"fall");assert.equal(s.beni.pose(s.time*90)?.speech,null);
 s.start();assert.equal(s.beni.status,"scheduled");assert.equal(s.beni.pose(0),null);
});
test("Beni greets early and returns for the real first train every ordinary and boosted run",async()=>{
 const {Simulation,STEP}=await import("./sim.ts");const idle={left:false,right:false,throw:false,jump:false};
 for(const boost of [false,true]){
  const s=new Simulation(()=>.42);s.start();s.invuln=100;s.setStoryViewport(-335,641);
  let greeting=false,heart=false,rail=false,after=false;
  for(let i=0;i<6000;i++){
   s.tick(STEP,{...idle,forward:boost});const q=s.beni.pose(s.time*90);
   if(q?.speech==="Hi paper girl!")greeting=true;
   if(s.railWaiting&&!rail)rail=true;
   if(q?.speech==="♥"&&s.railWaiting&&s.railroadWarning?.at===50){heart=true;assert.equal(q.frame,"stopped");}
   if(rail&&!s.railWaiting&&s.completedCrossings===1&&q&&q.speed>10){after=true;break;}
  }
  assert.ok(greeting&&heart&&after,"first railway beat "+boost+" "+JSON.stringify({greeting,heart,after}));
 }
});
test("a surviving early crash silences optional speech but Beni still returns for the first train",async()=>{
 const {Simulation,STEP}=await import("./sim.ts");const s=new Simulation(()=>.42),idle={left:false,right:false,throw:false,jump:false};
 s.start();s.setStoryViewport(-335,641);s.time=4-STEP;s.x=395;s.tick(STEP,idle);assert.equal(s.recoveryPhase,"fall");
 let heart=false;
 for(let i=0;i<6000;i++){s.tick(STEP,idle);if(!s.recoveryPhase){s.x=320;s.invuln=100;}if(s.railWaiting&&s.railroadWarning?.at===50&&s.beni.pose(s.time*90)?.speech==="♥"){heart=true;break;}}
 assert.ok(heart);
});
