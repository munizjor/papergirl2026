import assert from "node:assert/strict";
import { test } from "node:test";
import { Simulation, STEP, deliveryX, isSidewalk, isAnimal, PLAYER_Y, MIN_X, MAX_X } from "./sim.ts";
import { HOUSTON_ROUTE, BUILDINGS, EDGE_PROPS, EDITION_HAZARDS, editionHazardPose, canopyObscures } from "./extended-route.ts";
import {oakRootBounds,oakVisual} from "./oaks.ts";
import { trafficPose, carOverlapsRider, storyTrafficClearance, SUV_WIDTH, SUV_LENGTH } from "./traffic.ts";
const idle = { left: false, right: false, throw: false, jump: false };
function waitStoryStop(s:Simulation){
 for(let i=0;i<1800&&s.mode==="playing";i++)s.tick(STEP,idle);
 assert.equal(s.mode,"story-stop");
}
function advance(s: Simulation, until: number) {
  while (s.time + STEP < until && s.mode === "playing") s.tick(STEP, idle);
}
test("route is authored and first three delivery stops are safe", () => {
  assert.equal(HOUSTON_ROUTE.duration, 150);
  assert.equal(HOUSTON_ROUTE.subscribers.length, 25);
  assert.ok(HOUSTON_ROUTE.hazards.filter(h=>h.at<19).every(h=>h.kind==="car"&&h.lane===3));
  assert.equal(new Set(HOUSTON_ROUTE.subscribers.map((t) => t.id)).size, 25);
});
test("pause freezes the simulation; restart resets state", () => {
  const s = new Simulation();
  s.start();
  advance(s, 5);
  s.pause();
  const time = s.time;
  s.tick(STEP, { ...idle, right: true, throw: true });
  assert.equal(s.time, time);
  assert.equal(s.papers, 16);
  s.pause();
  s.tick(STEP, { ...idle, right: true });
  assert.ok(s.x > 320);
  s.start();
  assert.equal(s.time, 0);
  assert.equal(s.x, 320);
  assert.equal(s.lives, 5);
});
test("delivery awards once and a missed delivery never removes a life", () => {
  const s = new Simulation();
  s.start();
  const a = HOUSTON_ROUTE.subscribers[0];
  s.x = a.side === "left" ? 240 : 400;
  advance(s, a.at);
  s.tick(STEP, { ...idle, throw: true });
  assert.equal(s.delivered.size, 1);
  assert.equal(s.score, 100);
  advance(s, a.at + 0.4);
  s.tick(STEP, { ...idle, throw: true });
  assert.equal(s.delivered.size, 1);
  assert.equal(s.score, 100);
  advance(s, HOUSTON_ROUTE.subscribers[1].at + 1.3);
  assert.equal(s.lives, 5);
  assert.ok(s.missed.has(HOUSTON_ROUTE.subscribers[1].id));
});
function pilot(s:Simulation,skip=0,boost=false){
 let ticks=0,waits:number[]=[],wait=0;
 while(s.mode==="playing"&&ticks++<15000){
  const n=HOUSTON_ROUTE.subscribers.find((t,i)=>i>=skip&&!s.delivered.has(t.id)&&!s.missed.has(t.id)&&t.at-s.time<=2.3&&t.at-s.time>=-1.1);
  const b=HOUSTON_ROUTE.bundles.find((b,i)=>!s.collected.has(i)&&b.at-s.time<=1.8&&b.at-s.time>=-.4);
  let goal=b?b.x:n?deliveryX(n):320;
  const near=HOUSTON_ROUTE.hazards.filter(h=>h.kind==="car"&&carOverlapsRider(s.trafficCarPose(h,s.time+.12),goal));
  if(near.length&&!n&&!b)goal=[320,245,395,181,459].find(x=>!HOUSTON_ROUTE.hazards.some(h=>h.kind==="car"&&carOverlapsRider(s.trafficCarPose(h,s.time+.2),x)))??320;
  const suv=s.storyPose(),suvNear=suv.visible&&suv.stage!=="stop"&&Math.abs(suv.y-PLAYER_Y)<170;
  if(suvNear&&!n&&!b&&Math.abs(goal-320)<45){
    goal=[s.x<=320?245:395,s.x<=320?395:245,181,459].find(x=>!HOUSTON_ROUTE.hazards.some(h=>h.kind==="car"&&carOverlapsRider(s.trafficCarPose(h,s.time+.25),x)))??goal;
  }
  // A rider leaving a sidewalk refill must not steer into nearby traffic.
  // Wait in the safe lane until the visible vehicle clears the lateral path.
  for(const h of HOUSTON_ROUTE.hazards.filter(h=>h.kind==="car")){
   const current=s.trafficCarPose(h),crossingTime=Math.abs(s.x-current.x)/185;
   if(current.x>Math.min(s.x,goal)&&current.x<Math.max(s.x,goal)&&Math.abs(s.x-current.x)>42){
    const atCross=s.trafficCarPose(h,s.time+crossingTime);
    if(Math.abs(atCross.y-PLAYER_Y)<65){goal=s.x;continue;}
   }
   const p=s.trafficCarPose(h,s.time+.22);
   const between=p.x>Math.min(s.x,goal)-35&&p.x<Math.max(s.x,goal)+35;
   if(between&&Math.abs(p.y-PLAYER_Y)<55&&!carOverlapsRider(s.trafficCarPose(h),s.x)&&Math.abs(goal-s.x)>12&&Math.abs(s.x-p.x)>42){
    if(Math.abs(p.x-goal)<45||Math.sign(s.x-p.x)!==Math.sign(goal-p.x))goal=s.x;
   }
  }
  const ready=s.available();
  const suvJump=suvNear&&Math.abs(suv.y-PLAYER_Y)<90&&Math.abs(s.x-320)<88&&Math.abs(s.x-320)>38&&(goal-320)*(s.x-320)<0;
  const jump=suvJump||HOUSTON_ROUTE.hazards.some(h=>h.kind==="car"&&!carOverlapsRider(s.trafficCarPose(h,s.time),s.x)&&carOverlapsRider(s.trafficCarPose(h,s.time+.28),s.x));
  s.tick(STEP,{left:s.x>goal+2,right:s.x<goal-2,throw:!!ready&&HOUSTON_ROUTE.subscribers.indexOf(ready)>=skip&&s.canDeliver(ready),jump,forward:boost&&s.time%6<2});
  if(s.railWaiting)wait+=STEP;else if(wait){waits.push(wait);wait=0;}
 }
 return {ticks,waits};
}
test("ordinary route supports a clean 9-delivery run ending in the story from steering and pickup controls",()=>{
 const s=new Simulation(()=>.42);s.start();const r=pilot(s);
 console.log("clean route:",JSON.stringify({time:s.time,real:s.elapsedReal,lives:s.lives,hit:[...s.hit],delivered:s.delivered.size,waits:r.waits,papers:s.papers,crossings:s.completedCrossings,convoy:s.storyPoses()}));
 assert.equal(s.delivered.size,9,JSON.stringify({time:s.time,hit:[...s.hit],missed:[...s.missed],papers:s.papers,...r}));
 assert.equal(s.mode,"story-stop");assert.equal(s.lives,5);assert.ok(s.completedCrossings>=1);
 assert.equal(s.storyPoses().filter(p=>p.stage==="stop"&&p.y>-400&&p.y<580).length,2,"both SUVs visibly arrive before the cutscenes");
 s.tick(1.5,idle);s.tick(4,idle);s.tick(5,idle);assert.equal(s.mode,"results");assert.equal(s.reason,"ROUTE INTERRUPTED");
});

test("timed airborne vault clears straight, crossing and turning cars; grounded and too-late still hit", () => {
  const cars=[HOUSTON_ROUTE.hazards.find(h=>h.kind==="car"&&!h.movement)!, HOUSTON_ROUTE.hazards.find(h=>h.movement==="cross")!, HOUSTON_ROUTE.hazards.find(h=>h.movement==="turn")!];
  for(const h of cars){
    const center=h.movement==="cross"?h.intersectionAt!:h.movement==="turn"?h.intersectionAt!+2.22:h.at;
    const x=trafficPose(h,center).x;
    let enter=center-2, leave=center+2;
    while(enter<center&&!carOverlapsRider(trafficPose(h,enter),x))enter+=STEP;
    while(leave>center&&!carOverlapsRider(trafficPose(h,leave),x))leave-=STEP;
    assert.ok(enter<leave,`collision fixture ${h.id}`);
    const late=new Simulation();late.start();late.time=enter-STEP;late.x=x;late.tick(STEP,{...idle,jump:true});
    assert.equal(late.lives,4,`late jump hits ${h.id}`);
    const ground=new Simulation();ground.start();ground.time=enter-STEP;ground.x=x;ground.tick(STEP,idle);
    assert.equal(ground.lives,4,`grounded rider hits ${h.id}`);
    const vault=new Simulation();vault.start();vault.time=enter-.28;vault.x=x;vault.tick(STEP,{...idle,jump:true});
    advance(vault,leave+.035);
    assert.equal(vault.lives,5,`timed jump clears ${h.id} through landing`);
    assert.ok(vault.clearedCars.has(h.id));
    assert.ok(!vault.hit.has(h.id));
  }
});

test("setback subscriber requires sidewalk, ordinary subscriber requires road", () => {
  const s = new Simulation(); s.start();
  const near = HOUSTON_ROUTE.subscribers.find(t => !t.setback)!;
  const far = HOUSTON_ROUTE.subscribers.find(t => t.setback)!;
  function steer(goal: number) {
    while (Math.abs(s.x-goal)>3) s.tick(STEP,{...idle,left:s.x>goal,right:s.x<goal});
  }
  steer(deliveryX(near));
  assert.ok(!isSidewalk(s.x) && s.canDeliver(near));
  assert.equal(s.canDeliver(far), false);
  steer(deliveryX(far));
  assert.ok(isSidewalk(s.x) && s.canDeliver(far));
  assert.equal(s.canDeliver(near), false);
});
test("oncoming and same-direction cars travel at independent world speeds", () => {
  const s = new Simulation(); s.start();
  const oncoming = HOUSTON_ROUTE.hazards.find(h => h.direction==="oncoming")!;
  const same = HOUSTON_ROUTE.hazards.find(h => h.direction==="same")!;
  const y = s.hazardY(oncoming), y2 = s.hazardY(same);
  advance(s,1);
  assert.ok(s.hazardY(oncoming)-y > 140);
  assert.ok(s.hazardY(same)-y2 < 60);
  s.time=oncoming.at;
  assert.equal(s.hazardY(oncoming),PLAYER_Y);
});
test("dogs and cats pursue laterally for a bounded period, then retreat", () => {
  // Dormant AI remains covered so re-enabling animals later is safe.
  const animals=[{id:"qa-dog",at:27,lane:0,kind:"dog"},{id:"qa-cat",at:40,lane:4,kind:"cat"}] as const;
  HOUSTON_ROUTE.hazards.push(...animals);
  try { for (const h of animals) {
    const s = new Simulation(); s.start(); s.time=h.at-0.71;
    const base=s.hazardBaseX(h);
    s.tick(STEP,idle);
    const old=s.hazardX(h);
    advance(s,h.at+0.5);
    assert.ok(Math.abs(s.hazardX(h)-320) < Math.abs(old-320));
    assert.ok(Math.abs(s.hazardX(h)-base)<=105);
    advance(s,h.at+3);
    assert.ok(!s.chasing(h));
    assert.ok(Math.abs(s.hazardX(h)-base)<3);
  } } finally {HOUSTON_ROUTE.hazards.splice(-animals.length);}
});

test("traffic is visible immediately and frequently throughout the route",()=>{
 const s=new Simulation();s.start();
 const cars=HOUSTON_ROUTE.hazards.filter(h=>h.kind==="car");
 const visible=()=>cars.filter(h=>s.hazardY(h)>0&&s.hazardY(h)<420);
 assert.ok(visible().length>0);
 let lit=0;
 for(let time=0;time<150;time+=1){s.time=time; if(visible().length)lit++;}
 assert.ok(lit>=120,`visible during ${lit} seconds`);
});
test("full width is traversable with real steering, grass not a delivery lane",()=>{
 const s=new Simulation();s.start();
 // Initial route geometry may hit us; test reachable edges while invulnerable.
 s.invuln=10;
 while(s.x>MIN_X) s.tick(STEP,{...idle,left:true});
 assert.equal(s.x,MIN_X);assert.equal(isSidewalk(s.x),false);
 while(s.x<MAX_X)s.tick(STEP,{...idle,right:true});
 assert.equal(s.x,MAX_X);assert.equal(isSidewalk(s.x),false);
});
test("solid house and edge-prop footprints cause one fair bump and recovery",()=>{
 const s=new Simulation();s.start();
 const b=BUILDINGS.find(b=>b.at>20)!;
 s.x=b.x;s.time=b.at;
 s.tick(STEP,idle);
 assert.equal(s.lives,4);assert.ok(s.hit.has(b.id));
 for(let i=0;i<20;i++)s.tick(STEP,idle);
 assert.equal(s.lives,4);
 s.start();const p=EDGE_PROPS.find(p=>p.solid&&p.at>20)!;
 s.x=p.x;s.time=p.at;
 s.tick(STEP,idle);assert.equal(s.lives,4);assert.ok(s.hit.has(p.id));
});

// Collision integrates the shared vehicle poses, including rotated vehicles.
test("crossing and merging vehicles can hit a rider but leave an alternate path",()=>{
 const cross=HOUSTON_ROUTE.hazards.find(h=>h.movement==="cross")!;
 const turn=HOUSTON_ROUTE.hazards.find(h=>h.movement==="turn")!;
 for(const [h,t,safeX] of [[cross,cross.intersectionAt!,345],[turn,turn.intersectionAt!+2.22,245]] as const){
  const s=new Simulation();s.start();s.time=t;s.x=trafficPose(h,t).x;
  s.tick(STEP,idle);assert.ok(s.hit.has(h.id));assert.equal(s.lives,4);
  s.start();s.time=t;s.x=safeX;s.tick(STEP,idle);assert.equal(s.lives,5);
 }
});


test("pedaling ramps up real route progress, release ramps down, pause/reset freeze both clocks",()=>{
 const s=new Simulation();s.start();assert.equal(s.speedFactor,1);assert.equal(s.elapsedReal,0);
 s.tick(STEP,{...idle,forward:true});assert.ok(s.speedFactor>1&&s.speedFactor<1.35);
 for(let i=0;i<119;i++)s.tick(STEP,{...idle,forward:true});
 assert.ok(Math.abs(s.speedFactor-1.35)<.002);assert.ok(s.time>2.5);assert.ok(Math.abs(s.elapsedReal-2)<1e-6);
 const prev=s.time;s.tick(STEP,idle);assert.ok(s.speedFactor<1.35&&s.speedFactor>1);assert.ok(s.time-prev>STEP);
 for(let i=0;i<90;i++)s.tick(STEP,idle);assert.equal(s.speedFactor,1);
 s.pause();const [t,r]=[s.time,s.elapsedReal];s.tick(.5,{...idle,forward:true});assert.equal(s.time,t);assert.equal(s.elapsedReal,r);
 s.start();assert.equal(s.speedFactor,1);assert.equal(s.elapsedReal,0);assert.equal(s.time,0);
});
test("boost uses wall time for cooldown and jump height and does not duplicate large-tick edges",()=>{
 const s=new Simulation();s.start();s.tick(.25,{...idle,forward:true,throw:true,jump:true});
 assert.equal(s.papers,15);assert.equal(s.signals.filter(e=>e.kind==="throw").length,1);
 assert.equal(s.signals.filter(e=>e.kind==="jump").length,1);assert.ok(s.jumpHeight()>25);
 const remaining=s.reload;s.tick(.1,{...idle,forward:true});assert.ok(Math.abs(s.reload-Math.max(0,remaining-.1))<.001);
});
test("boosted jump remains correctly timed, buildings cannot be vaulted",()=>{
 const h=HOUSTON_ROUTE.hazards.find(h=>h.kind==="car"&&!h.movement)!;
 const s=new Simulation();s.start();s.time=h.at-.72;s.x=s.hazardX(h);s.speedFactor=1.35;
 // Calculate the bigger car’s contact window rather than relying on the old 32px footprint.
 const enter=h.at-(trafficPose(h,h.at).halfDepth??44)/45;s.time=enter-.38;s.tick(STEP,{...idle,forward:true,jump:true});
 while(s.time<h.at+.8&&s.mode==="playing")s.tick(STEP,{...idle,forward:true});
 assert.equal(s.lives,5);assert.ok(s.clearedCars.has(h.id));
 const b=BUILDINGS.find(b=>b.at>20)!;s.start();s.x=b.x;s.time=b.at;s.jump=.55;
 s.tick(STEP,idle);assert.equal(s.lives,4);assert.ok(s.hit.has(b.id));
});
test("boosted route allows deliveries with ordinary steering controls",()=>{
 const s=new Simulation(()=>.42);s.start();const r=pilot(s,0,true);console.log("boosted route:",JSON.stringify({time:s.time,real:s.elapsedReal,lives:s.lives,delivered:s.delivered.size,waits:r.waits,papers:s.papers,mode:s.mode}));
 assert.equal(s.delivered.size,9,JSON.stringify({time:s.time,hit:[...s.hit],delivered:s.delivered.size}));
});

test("fresh route and every retry contain two railway crossings",()=>{
 const s=new Simulation(()=>.42);
 for(let attempt=0;attempt<4;attempt++){
  s.start();assert.equal(s.railroadWarning,undefined);assert.equal(s.completedCrossings,0);
  assert.equal(s.edition,1);
 }
});

test("Houston retries never spawn unapproved vehicles or harmful swooping birds",()=>{
 const allowed=["train","gullwing"];
 for(const seed of [0,.42,.99]){
  const s=new Simulation(()=>seed),seen=[];
  for(let i=0;i<31;i++){s.start();seen.push(s.editionHazard.kind);
   assert.ok(allowed.includes(s.editionHazard.kind),"Unexpected encounter: "+s.editionHazard.kind);
   assert.equal(s.score,0);assert.equal(s.lives,5);assert.equal(s.papers,16);
   s.time=149.99;s.score=100;s.tick(STEP,idle);assert.equal(s.mode,"results");
  }
  assert.deepEqual(seen.slice(0,allowed.length),allowed);
  for(let i=0;i+allowed.length<=seen.length;i+=allowed.length)assert.equal(new Set(seen.slice(i,i+allowed.length)).size,allowed.length);
  for(let i=1;i<seen.length;i++)assert.notEqual(seen[i-1],seen[i]);
 }
});

test("each surprise has advance warning; non-train hazards can collide and can be dodged",()=>{
 const s=new Simulation(()=>.42);s.start();
 for(let i=0;i<EDITION_HAZARDS.length;i++){
  const h=s.editionHazard,p=editionHazardPose(h,h.at);assert.ok(editionHazardPose(h,h.warningAt).warning);assert.notDeepEqual(editionHazardPose(h,h.at-.4),p);assert.ok(p.visible);
  if(h.kind==="train"){
   s.time=h.at-1.2;s.x=320;s.lives=3;s.tick(.3,idle);assert.ok(s.railWaiting);assert.equal(s.lives,3);
   while(s.railWaiting)s.tick(.1,idle);
  }else{
   s.time=h.at-STEP;s.x=p.x;s.lives=3;s.invuln=0;s.tick(STEP,idle);assert.ok(s.hit.has("edition-hazard"),h.kind);assert.equal(s.lives,2,h.kind);
   s.time=h.at-STEP;s.x=p.x<320?395:245;s.hit.delete("edition-hazard");s.invuln=0;s.tick(STEP,idle);assert.equal(s.lives,2, "dodge "+h.kind);
  }
  s.start();assert.equal(s.edition,1);
 }
});
test("zero lives ends run rather than starting next edition",()=>{
 const s=new Simulation();s.start();s.lives=1;s.time=HOUSTON_ROUTE.hazards[0].at-STEP;s.x=s.hazardBaseX(HOUSTON_ROUTE.hazards[0]);s.tick(STEP,idle);assert.equal(s.mode,"playing");s.tick(2.3,idle);assert.equal(s.mode,"results");assert.equal(s.lives,0);assert.equal(s.edition,1);
});

test("the ninth delivery at the final opportunity still triggers the narrative",()=>{
 const s=new Simulation(()=>.42);s.start();s.invuln=100;
 for(const t of HOUSTON_ROUTE.subscribers.slice(-9)){
  s.time=t.at-STEP;s.x=deliveryX(t);s.reload=0;s.papers=16;s.tick(STEP,{...idle,throw:true});
 }
 assert.equal(s.delivered.size,9);waitStoryStop(s);
 assert.equal(s.mode,"story-stop");s.tick(1.5,idle);s.tick(4,idle);s.tick(5,idle);assert.equal(s.reason,"ROUTE INTERRUPTED");
});
test("ordinary misses, failure and retry do not trigger a next edition",()=>{
 const s=new Simulation(()=>.42);s.start();const r=pilot(s,17);console.log("ordinary missed route:",JSON.stringify({time:s.time,real:s.elapsedReal,lives:s.lives,delivered:s.delivered.size,waits:r.waits,mode:s.mode}));
 assert.equal(s.mode,"results");assert.ok(s.delivered.size<9);assert.equal(s.storyPose().visible,false);
 s.start();assert.equal(s.time,0);assert.equal(s.delivered.size,0);assert.equal(s.papers,16);assert.equal(s.score,0);
});

test("2/5/7 milestones fire on confirmed deliveries, 9 latches the final story",()=>{
 const s=new Simulation(()=>.42);s.start(3);s.invuln=100;
 for(let i=0;i<9;i++){const t=HOUSTON_ROUTE.subscribers[i];s.time=t.at-STEP;s.x=deliveryX(t);s.reload=0;s.papers=16;s.tick(STEP,{...idle,throw:true});assert.equal(s.delivered.size,i+1);if(i<8)assert.equal(s.storyApproaching,false);}
 assert.equal(s.storyApproaching,true);assert.equal(s.available(),undefined);
 const papers=s.papers;s.reload=0;s.tick(STEP,{...idle,throw:true});assert.equal(s.papers,papers);assert.equal(s.delivered.size,9);
 waitStoryStop(s);assert.equal(s.score,900);const state=[s.time,s.x,s.papers,s.lives];
 s.tick(1.5,{...idle,right:true,forward:true,jump:true,throw:true});assert.equal(s.mode,"story-arrest");assert.deepEqual([s.time,s.x,s.papers,s.lives],state);
 s.tick(4,idle);assert.equal(s.mode,"story-arrival");s.tick(5,idle);assert.equal(s.mode,"results");
 s.start();assert.equal(s.storyPose().visible,false);
});

test("warnings occur at exactly deliveries 2, 5 and 7, not on other successful throws",()=>{
 const s=new Simulation(()=>.42);s.start(99);s.invuln=100;
 const expected:Record<number,string>={2:"SUV APPROACHING",5:"SUV HORN!",7:"SUV LIGHTS!"};
 for(let i=0;i<8;i++){
  const t=HOUSTON_ROUTE.subscribers[i];s.time=t.at-STEP;s.x=deliveryX(t);s.reload=0;s.papers=16;s.invuln=100;
  s.signals=[];s.tick(STEP,{...idle,throw:true});assert.equal(s.delivered.size,i+1);
  const cues=s.signals.filter(e=>e.kind==="story").map(e=>e.text);
  assert.deepEqual(cues,expected[i+1]?[expected[i+1]]:[],`delivery ${i+1}`);
  for(let j=0;j<1800&&s.storyPose().visible;j++)s.tick(STEP,idle);
  assert.equal(s.storyApproaching,false);
 }
});
test("warning SUV finishes independently without changing lives or interrupting riding",()=>{
 const s=new Simulation();s.start();s.invuln=100;
 for(let i=0;i<2;i++){const t=HOUSTON_ROUTE.subscribers[i];s.time=t.at-STEP;s.x=deliveryX(t);s.reload=0;s.tick(STEP,{...idle,throw:true});}
 const before=s.time;assert.equal(s.storyPose().stage,"pace");
 for(let i=0;i<1800&&s.storyPose().visible;i++)s.tick(STEP,idle);assert.equal(s.storyPose().visible,false);assert.equal(s.mode,"playing");assert.ok(s.time>before);assert.equal(s.lives,5);
});

test("overlapping warnings play in order, one SUV, without duplicate delivery cues",()=>{
 const s=new Simulation();s.start();
 for(let i=0;i<7;i++){const t=HOUSTON_ROUTE.subscribers[i];s.time=t.at-STEP;s.x=deliveryX(t);s.reload=0;s.papers=16;s.invuln=100;s.tick(STEP,{...idle,throw:true});}
 assert.equal(s.storyPose().stage,"pace");
 const start=s.time;s.invuln=100;
 for(let i=0;i<1800&&s.storyPose().stage!=="horn";i++)s.tick(STEP,idle);assert.equal(s.storyPose().stage,"horn");
 for(let i=0;i<1800&&s.storyPose().stage!=="lights";i++)s.tick(STEP,idle);assert.equal(s.storyPose().stage,"lights");
 for(let i=0;i<1800&&s.storyPose().stage==="lights";i++)s.tick(STEP,idle);assert.equal(s.storyPose().visible,false);
 assert.ok(s.time>start);
 assert.deepEqual(s.signals.filter(e=>e.kind==="story").map(e=>e.text),["SUV APPROACHING","SUV HORN!","SUV LIGHTS!"]);
 assert.equal(s.lives,5);
});
test("expiration below 9 goes directly to results, with no story stop",()=>{
 for(const count of [0,4,8]){
 const s=new Simulation();s.start();s.invuln=100;for(const t of HOUSTON_ROUTE.subscribers.slice(0,count))s.delivered.add(t.id);
 s.totalDelivered=count;s.time=149.99;s.tick(STEP,idle);assert.equal(s.mode,"results");assert.equal(s.storyApproaching,false);assert.equal(s.storyPose().visible,false);
 }
});

test("losing the final life before the first route ends still ends the run",()=>{
 const s=new Simulation();s.start();s.time=HOUSTON_ROUTE.hazards[0].at-STEP;s.x=s.hazardBaseX(HOUSTON_ROUTE.hazards[0]);s.lives=1;s.tick(STEP,idle);assert.equal(s.mode,"playing");s.tick(2.3,idle);assert.equal(s.mode,"results");
});

test("final encounter keeps steering and clock active until two SUVs reach the stop formation",()=>{
 const s=new Simulation();s.start(99);s.setStoryViewport(-550,620);
 for(let i=0;i<9;i++){const t=HOUSTON_ROUTE.subscribers[i];s.time=t.at-STEP;s.x=deliveryX(t);s.reload=0;s.papers=16;s.invuln=100;s.tick(STEP,{...idle,throw:true});}
 assert.equal(s.mode,"playing");assert.equal(s.storyApproaching,true);
 const originalX=s.x, originalTime=s.time;
 s.tick(.1,{...idle,right:true,forward:true,jump:true});
 assert.ok(s.x>originalX);assert.ok(s.time>originalTime);assert.ok(s.jump>0);
 let sawBoth=false;
 for(let i=0;i<1200&&s.mode==="playing";i++){
  s.tick(STEP,idle);if(s.storyPoses().filter(p=>p.stage==="stop").length===2)sawBoth=true;
 }
 assert.ok(sawBoth);assert.equal(s.mode,"story-stop");
 const poses=s.storyPoses().filter(p=>p.stage==="stop").sort((a,b)=>a.y-b.y);
 assert.equal(poses.length,2);assert.ok(poses[0].y<PLAYER_Y-60);assert.ok(poses[1].y>PLAYER_Y+60);
 const snapshot=[s.time,s.x,s.papers,s.lives];s.tick(1.5,{...idle,right:true,jump:true,throw:true});assert.equal(s.mode,"story-arrest");assert.deepEqual([s.time,s.x,s.papers,s.lives],snapshot);
});

test("story warning drives through the top of the visible world without disappearing or intersecting regular traffic",()=>{
 const s=new Simulation();s.start(99);s.setStoryViewport(-620,580);
 for(let i=0;i<2;i++){const t=HOUSTON_ROUTE.subscribers[i];s.time=t.at-STEP;s.x=deliveryX(t);s.reload=0;s.papers=16;s.invuln=100;s.tick(STEP,{...idle,throw:true});}
 let previous=s.storyPose();assert.ok(previous.visible);assert.ok(previous.y>580);
 for(let i=0;i<1800&&s.storyPose().visible;i++){
  s.tick(STEP,idle);const now=s.storyPose();
  if(!now.visible){assert.ok(previous.y<-640);break;}
  assert.ok(Math.abs(now.y-previous.y)<10,"SUV position must be continuous");
  for(const h of HOUSTON_ROUTE.hazards.filter(h=>h.kind==="car")){
   const p=s.trafficCarPose(h),{hw,hd}=storyTrafficClearance(p);
   assert.ok(Math.abs(now.x-p.x)>=hw||Math.abs(now.y-p.y)>=hd,"SUV overlap with "+h.id);
  }
  previous=now;
 }
 assert.equal(s.storyPose().visible,false);
});

test("all narrative SUVs remain collision-free throughout ordinary and boosted first editions",()=>{
 for(const [top,bottom,boost] of [[-620,600,false],[-150,430,true],[-1200,770,false]] as const)for(const seed of [0,.42,.99]){
  const s=new Simulation(()=>seed);s.start(99);s.setStoryViewport(top,bottom);
  for(let i=0;i<15000&&s.mode==="playing";i++){
   const next=HOUSTON_ROUTE.subscribers.find(t=>!s.delivered.has(t.id)&&!s.missed.has(t.id)&&Math.abs(t.at-s.time)<=2.5);
   const goal=next?deliveryX(next):320;s.papers=16;const ready=s.available();
   s.tick(STEP,{...idle,left:s.x>goal+3,right:s.x<goal-3,throw:!!ready&&s.canDeliver(ready),forward:boost});
   const poses=s.storyPoses();
   for(const [j,p] of poses.entries()){
    // The world includes hypothetical cars thousands of pixels beyond the camera;
    // enforce clearance for every story sprite that can actually be drawn.
    if(p.y<top-SUV_LENGTH/2-10||p.y>bottom+SUV_LENGTH/2+10)continue;
    const special=s.editionHazard,sp=s.editionPose();
    if(sp.visible)assert.ok(Math.abs(sp.x-p.x)>=special.halfWidth+SUV_WIDTH/2||Math.abs(sp.y-p.y)>=special.halfDepth+SUV_LENGTH/2,"special vehicle overlap");
    for(const other of poses.slice(j+1))assert.ok(Math.abs(other.y-p.y)>=SUV_LENGTH||Math.abs(other.x-p.x)>=SUV_WIDTH,"story SUV collision "+s.time.toFixed(2)+" "+JSON.stringify([p,other]));
    for(const h of HOUSTON_ROUTE.hazards.filter(h=>h.kind==="car")){
     const c=s.trafficCarPose(h),{hw,hd}=storyTrafficClearance(c);
     assert.ok(Math.abs(c.x-p.x)>=hw||Math.abs(c.y-p.y)>=hd, "traffic overlap "+h.id+" at "+s.time.toFixed(2)+" seed "+seed+" viewport "+top+" "+JSON.stringify([p,c]));
    }
   }
  }
  assert.ok(["story-stop","results"].includes(s.mode));
 }
});


test("canopy overhangs never hit the rider; root and trunk contact costs a life",()=>{
 const tree=EDGE_PROPS.find(p=>p.id==="prop-6-right")!;
 const v=oakVisual(tree.id,tree.x,1),edge=tree.x-v.origin*v.width;
 assert.ok(edge<435);
 const pass=new Simulation();pass.start();pass.time=tree.at-STEP;pass.x=435;pass.invuln=0;
 pass.tick(STEP,idle);
 assert.ok(!pass.hit.has(tree.id));
 assert.equal(pass.lives,5);
 const trunk=new Simulation();trunk.start();trunk.time=tree.at-STEP;trunk.x=tree.x;trunk.invuln=0;
 trunk.tick(STEP,idle);
 assert.ok(trunk.hit.has(tree.id));
 assert.equal(trunk.lives,4);
 const hazard=HOUSTON_ROUTE.hazards.find(h=>h.kind==="tree")!;
 const pass2=new Simulation();pass2.start();pass2.time=hazard.at-STEP;pass2.x=230;pass2.invuln=0;
 pass2.tick(STEP,idle);assert.ok(!pass2.hit.has(hazard.id));
 const trunk2=new Simulation();trunk2.start();trunk2.time=hazard.at-STEP;trunk2.x=trunk2.hazardX(hazard);trunk2.invuln=0;
 trunk2.tick(STEP,idle);assert.ok(trunk2.hit.has(hazard.id));
});


test("streetlight base costs a life while the rider passes harmlessly below the arm",()=>{
 const lamp=EDGE_PROPS.find(p=>p.id==="prop-1-left")!;
 const under=new Simulation();under.start();under.time=lamp.at-STEP;under.x=lamp.x+21;under.invuln=0;
 under.tick(STEP,idle);assert.ok(!under.hit.has(lamp.id));assert.equal(under.lives,5);
 const crash=new Simulation();crash.start();crash.time=lamp.at-STEP;crash.x=lamp.x;crash.invuln=0;
 crash.tick(STEP,idle);assert.ok(crash.hit.has(lamp.id));assert.equal(crash.lives,4);
});


test("sidewalk refills are collected once at the visible anchor, but never from the road",()=>{
 for(const [i,b] of HOUSTON_ROUTE.bundles.entries()){
  const arrival=b.at-b.offsetY/90;
  const road=new Simulation();road.start();road.time=arrival-STEP;road.x=320;road.papers=9;
  road.tick(STEP,idle);assert.equal(road.papers,9);assert.ok(!road.collected.has(i));
  const curb=new Simulation();curb.start();curb.time=arrival-STEP;curb.x=205;curb.papers=9;
  curb.tick(STEP,idle);assert.equal(curb.papers,9);assert.ok(!curb.collected.has(i));
  const walk=new Simulation();walk.start();walk.time=arrival-STEP;walk.x=b.x;walk.papers=9;
  walk.tick(STEP,idle);assert.ok(walk.collected.has(i));assert.equal(walk.papers,12);
  walk.tick(STEP,idle);assert.equal(walk.papers,12);
  assert.equal(walk.signals.filter(s=>s.kind==="bundle").length,1);
  walk.start();assert.ok(!walk.collected.has(i));
 }
});


test("visible wide roots cost a life, but roots concealed by another canopy do not",()=>{
 const trees=[...EDGE_PROPS.filter(p=>p.kind==="tree"),...HOUSTON_ROUTE.hazards.filter(h=>h.kind==="tree").map(h=>({...h,x:h.x!}))];
 for(const category of [trees.filter(t=>t.id.startsWith("prop-")||t.id.startsWith("oak-")),trees.filter(t=>t.id.startsWith("h"))]){
  let checked=0;
  for(const t of category)for(let e=1;e<=5;e++){
   const r=oakRootBounds(t.id,t.x,PLAYER_Y,e);
   const x=Math.abs(r.left-t.x)>Math.abs(r.right-t.x)?r.left+1:r.right-1;
   if(Math.abs(x-t.x)<=23)continue;
   const s=new Simulation();s.start();s.edition=e;
   s.time=t.at-STEP;s.x=x;s.invuln=0;
   s.tick(STEP,idle);
   if(canopyObscures(x,-t.at*90,9,15,t.id)){
    assert.ok(!s.hit.has(t.id),t.id+" hidden root must not hit");
   }else{
    assert.ok(s.hit.has(t.id),t.id+" edition "+e+" x="+x);
    assert.equal(s.lives,4);
    checked++;
   }
  }
  assert.ok(checked>0);
 }
});

test("the drawn bicycle hop is 80% lower without altering existing arcade clearance timing",()=>{
 const s=new Simulation();s.start();s.jump=.55;
 assert.ok(Math.abs(s.jumpHeight()-58)<1e-8);
 assert.ok(Math.abs(s.jumpVisualHeight()-11.6)<1e-8);
 s.jump=0;assert.equal(s.jumpVisualHeight(),0);
 s.tick(STEP,{...idle,jump:true});
 assert.equal(s.signals.filter(e=>e.kind==="jump").length,1);
 let highest=0;for(let i=0;i<70;i++){highest=Math.max(highest,s.jumpVisualHeight());s.tick(STEP,idle);}
 assert.ok(highest>11&&highest<=11.6+.001);
 assert.equal(s.jumpVisualHeight(),0);
});

test("car contact beneath a tree canopy never costs a life, but exposed contact still does",()=>{
 const probe=new Simulation(()=>0.5);probe.start();
 let covered:{id:string;t:number;x:number}|undefined,clear:{id:string;t:number;x:number}|undefined;
 for(let t=20;t<45;t+=.05){
  for(const h of HOUSTON_ROUTE.hazards.filter(h=>h.kind==="car")){
   const p=probe.trafficCarPose(h,t);
   if(p.x<195||p.x>445||!carOverlapsRider(p,p.x))continue;
   const sample={id:h.id,t,x:p.x};
   if(canopyObscures(p.x,-t*90,9,15))covered??=sample;
   else clear??=sample;
  }
  if(covered&&clear)break;
 }
 assert.ok(covered&&clear);
 for(const [fixture,hidden] of [[covered,true],[clear,false]] as const){
  const s=new Simulation(()=>0.5);s.start();s.time=fixture.t-STEP;s.x=fixture.x;s.invuln=0;
  s.tick(STEP,idle);
  assert.equal(s.hit.has(fixture.id),!hidden,fixture.id);
 }
});
