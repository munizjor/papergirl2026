import assert from "node:assert/strict";
import { test } from "node:test";
import { Simulation, STEP, deliveryX, isSidewalk, isAnimal, PLAYER_Y, MIN_X, MAX_X } from "./sim.ts";
import { HOUSTON_ROUTE, BUILDINGS, EDGE_PROPS, EDITION_HAZARDS, editionHazardPose } from "./route.ts";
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
  assert.equal(HOUSTON_ROUTE.duration, 90);
  assert.equal(HOUSTON_ROUTE.subscribers.length, 12);
  assert.ok(HOUSTON_ROUTE.hazards.filter(h=>h.at<21).every(h=>h.kind==="car"&&h.lane===3));
  assert.equal(new Set(HOUSTON_ROUTE.subscribers.map((t) => t.id)).size, 12);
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
  assert.equal(s.lives, 3);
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
  assert.equal(s.lives, 3);
  assert.ok(s.missed.has(HOUSTON_ROUTE.subscribers[1].id));
});
test("first ten can be delivered via steering inputs and visible openings", () => {
  const s = new Simulation();
  s.start();
  while (s.mode === "playing" && s.edition === 1) {
    let goal = 320;
    const n = HOUSTON_ROUTE.subscribers.find(
      (t) =>
        !s.delivered.has(t.id) &&
        !s.missed.has(t.id) &&
        t.at - s.time <= 2 &&
        t.at - s.time >= -1.1,
    );
    const hazard = HOUSTON_ROUTE.hazards.find(
      (h) => Math.abs(h.at - s.time) < 1.4,
    );
    if(s.time>=42.3&&s.time<43.12)goal=245; // wait for cross traffic before crossing to the next subscriber
    else if(s.time>=25.9&&s.time<27.8)goal=320; // center lane stays between car and chasing dog
    else if (n) goal = deliveryX(n);
    else if(s.time>=21.4&&s.time<22.95)goal=245; // move left once cross traffic clears, before the larger merging car reaches the rider
    else if (Math.abs(s.time-s.editionHazard.at)<2) goal=s.editionHazard.kind==="train"?170:245;
    else if (hazard) goal = s.hazardBaseX(hazard) < 320 ? 395 : 245;
    const ready = s.available();
    const fire =
      !!ready && s.canDeliver(ready) && !s.delivered.has(ready.id);
    s.tick(STEP, {
      left: s.x > goal + 2,
      right: s.x < goal - 2,
      throw: fire,
      jump: false,
    });
  }
  assert.equal(s.mode,"story-stop");
  s.tick(1.5,idle);s.tick(4,idle);s.tick(5,idle);
  assert.equal(s.edition,2);
  s.tick(2.5,idle);
  assert.equal(s.lastEditionDelivered, 10);
  assert.equal(s.lastEditionRating, "GOLD");
  assert.equal(s.lives, 3);
  assert.equal(s.score, 1000);
  assert.equal(s.collected.size, 0);
  assert.equal(s.papers, 16);
});
test("timed airborne vault clears straight, crossing and turning cars; grounded and too-late still hit", () => {
  const cars=[HOUSTON_ROUTE.hazards.find(h=>h.kind==="car"&&!h.movement)!, HOUSTON_ROUTE.hazards.find(h=>h.movement==="cross")!, HOUSTON_ROUTE.hazards.find(h=>h.movement==="turn")!];
  for(const h of cars){
    const center=h.movement==="cross"?h.intersectionAt!:h.movement==="turn"?23.02:h.at;
    const x=trafficPose(h,center).x;
    let enter=center-2, leave=center+2;
    while(enter<center&&!carOverlapsRider(trafficPose(h,enter),x))enter+=STEP;
    while(leave>center&&!carOverlapsRider(trafficPose(h,leave),x))leave-=STEP;
    assert.ok(enter<leave,`collision fixture ${h.id}`);
    const late=new Simulation();late.start();late.time=enter-STEP;late.x=x;late.tick(STEP,{...idle,jump:true});
    assert.equal(late.lives,2,`late jump hits ${h.id}`);
    const ground=new Simulation();ground.start();ground.time=enter-STEP;ground.x=x;ground.tick(STEP,idle);
    assert.equal(ground.lives,2,`grounded rider hits ${h.id}`);
    const vault=new Simulation();vault.start();vault.time=enter-.28;vault.x=x;vault.tick(STEP,{...idle,jump:true});
    advance(vault,leave+.035);
    assert.equal(vault.lives,3,`timed jump clears ${h.id} through landing`);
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
 for(let time=0;time<90;time+=1){s.time=time; if(visible().length)lit++;}
 assert.ok(lit>=75,`visible during ${lit} seconds`);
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
 assert.equal(s.lives,2);assert.ok(s.hit.has(b.id));
 for(let i=0;i<20;i++)s.tick(STEP,idle);
 assert.equal(s.lives,2);
 s.start();const p=EDGE_PROPS.find(p=>p.solid&&p.at>20)!;
 s.x=p.x;s.time=p.at;
 s.tick(STEP,idle);assert.equal(s.lives,2);assert.ok(s.hit.has(p.id));
});

// Collision integrates the shared vehicle poses, including rotated vehicles.
test("crossing and merging vehicles can hit a rider but leave an alternate path",()=>{
 const cross=HOUSTON_ROUTE.hazards.find(h=>h.movement==="cross")!;
 const turn=HOUSTON_ROUTE.hazards.find(h=>h.movement==="turn")!;
 for(const [h,t,safeX] of [[cross,cross.intersectionAt!,345],[turn,23.02,245]] as const){
  const s=new Simulation();s.start();s.time=t;s.x=trafficPose(h,t).x;
  s.tick(STEP,idle);assert.ok(s.hit.has(h.id));assert.equal(s.lives,2);
  s.start();s.time=t;s.x=safeX;s.tick(STEP,idle);assert.equal(s.lives,3);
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
 assert.equal(s.lives,3);assert.ok(s.clearedCars.has(h.id));
 const b=BUILDINGS.find(b=>b.at>20)!;s.start();s.x=b.x;s.time=b.at;s.jump=.55;
 s.tick(STEP,idle);assert.equal(s.lives,2);assert.ok(s.hit.has(b.id));
});
test("real steering can complete first ten deliveries while alternating boost and coasting",()=>{
 for(const boost of [(t:number)=>t%6<2, (t:number)=>t%10<4, (t:number)=>t<3||t>85]){
  const s=new Simulation();s.start();while(s.mode==="playing"&&s.edition===1){
   let goal=320;
   const n=HOUSTON_ROUTE.subscribers.find(t=>!s.delivered.has(t.id)&&!s.missed.has(t.id)&&t.at-s.time<=2.5&&t.at-s.time>=-1.1);
   const h=HOUSTON_ROUTE.hazards.find(h=>Math.abs(h.at-s.time)<1.4);
   if(s.time>=42.3&&s.time<43.12)goal=245;else if(s.time>=25.9&&s.time<27.8)goal=320;else if(n)goal=deliveryX(n);else if(s.time>=21.4&&s.time<22.95)goal=245;else if(Math.abs(s.time-s.editionHazard.at)<2)goal=s.editionHazard.kind==="train"?170:245;else if(h)goal=s.hazardBaseX(h)<320?395:245;
   const ready=s.available();s.tick(STEP,{left:s.x>goal+2,right:s.x<goal-2,throw:!!ready&&s.canDeliver(ready),jump:false,forward:boost(s.time)});
  }
  assert.equal(s.mode,"story-stop");s.tick(1.5,idle);s.tick(4,idle);s.tick(5,idle);
  assert.equal(s.lastEditionRating,"GOLD");assert.equal(s.lastEditionDelivered,10);assert.ok(s.lives>0);assert.ok(s.elapsedReal<90&&s.elapsedReal>45);
 }
});

test("the opening edition features the railroad crossing on every fresh run",()=>{
 const s=new Simulation(()=>.42);
 for(const lives of [3,99,3]){
  s.start(lives);
  const h=s.editionHazard;
  assert.equal(h.kind,"train");
  assert.equal(h.warningAt,10);
  assert.equal(h.at,14);
  assert.equal(editionHazardPose(h,h.warningAt).warning,true);
  assert.equal(editionHazardPose(h,h.at).x,320);
 }
});

test("editions carry scores and lives, refill route and shuffle every complete 15-kind cycle",()=>{
 const s=new Simulation(()=>.42);s.start();const seen=[];
 for(let i=1;i<=31;i++){
  assert.equal(s.edition,i);seen.push(s.editionHazard.kind);s.time=89.99;s.lives=2;s.papers=0;s.score+=100;s.delivered.add("house-1");s.totalDelivered++;s.tick(STEP,idle);if(i===1){waitStoryStop(s);s.tick(1.5,idle);s.tick(4,idle);s.tick(5,idle);}assert.equal(s.mode,"edition");s.tick(2.5,idle);
  assert.equal(s.mode,"playing");assert.equal(s.lives,2);assert.equal(s.papers,16);assert.equal(s.delivered.size,0);assert.equal(s.score,100*i);assert.equal(s.totalDelivered,i);
 }
 assert.deepEqual(seen.slice(0,15),[...EDITION_HAZARDS]);assert.equal(new Set(seen.slice(15,30)).size,15);assert.notEqual(seen[14],seen[15]);assert.notEqual(seen[29],seen[30]);
 s.start();assert.equal(s.edition,1);assert.equal(s.totalDelivered,0);assert.equal(s.score,0);assert.equal(s.lives,3);
});
test("each surprise has advance warning; non-train hazards can collide and can be dodged",()=>{
 const s=new Simulation(()=>.42);s.start();
 for(let i=0;i<15;i++){
  const h=s.editionHazard,p=editionHazardPose(h,h.at);assert.ok(editionHazardPose(h,h.warningAt).warning);assert.notDeepEqual(editionHazardPose(h,h.at-.4),p);assert.ok(p.visible);
  if(h.kind==="train"){
   s.time=h.at-1.2;s.x=320;s.lives=3;s.tick(.3,idle);assert.ok(s.railWaiting);assert.equal(s.lives,3);
   while(s.railWaiting)s.tick(.1,idle);
  }else{
   s.time=h.at-STEP;s.x=p.x;s.lives=3;s.invuln=0;s.tick(STEP,idle);assert.ok(s.hit.has("edition-hazard"),h.kind);assert.equal(s.lives,2,h.kind);
   s.time=h.at-STEP;s.x=p.x<320?395:245;s.hit.delete("edition-hazard");s.invuln=0;s.tick(STEP,idle);assert.equal(s.lives,2, "dodge "+h.kind);
  }
  s.time=89.99;s.x=320;s.tick(STEP,idle);if(i===0){waitStoryStop(s);s.tick(1.5,idle);s.tick(4,idle);s.tick(5,idle);}s.tick(2.5,idle);assert.equal(s.edition,i+2);
 }
});
test("zero lives ends run rather than starting next edition",()=>{
 const s=new Simulation();s.start();s.lives=1;s.time=HOUSTON_ROUTE.hazards[0].at-STEP;s.x=s.hazardBaseX(HOUSTON_ROUTE.hazards[0]);s.tick(STEP,idle);assert.equal(s.mode,"results");assert.equal(s.lives,0);assert.equal(s.edition,1);
});

test("31 successive editions remain fully playable with no teleport, including every unique hazard",()=>{
 const s=new Simulation(()=>.42);s.start();let ticks=0;
 while(s.edition<=31&&s.mode!=="results"&&ticks++<190000){
  if(s.mode==="story-stop"||s.mode==="story-arrest"||s.mode==="story-arrival"){s.tick(5,idle);continue;}
  if(s.mode==="edition"){assert.equal(s.lastEditionRating,"GOLD");s.tick(2.5,{...idle,forward:true,right:true,throw:true,jump:true});assert.equal(s.x,320);assert.equal(s.papers,16);continue;}
  let goal=320;
  const n=HOUSTON_ROUTE.subscribers.find(t=>!s.delivered.has(t.id)&&!s.missed.has(t.id)&&t.at-s.time<=2.5&&t.at-s.time>=-1.1);
  const h=HOUSTON_ROUTE.hazards.find(h=>Math.abs(h.at-s.time)<1.4);
  if(s.time>=42.3&&s.time<43.12)goal=245;else if(s.time>=25.9&&s.time<27.8)goal=320;else if(n)goal=deliveryX(n);else if(s.time>=21.4&&s.time<22.95)goal=245;else if(Math.abs(s.time-s.editionHazard.at)<2)goal=s.editionHazard.kind==="train"?170:245;else if(h)goal=s.hazardBaseX(h)<320?395:245;
  const ready=s.available();s.tick(STEP,{...idle,left:s.x>goal+2,right:s.x<goal-2,throw:!!ready&&s.canDeliver(ready),forward:s.time%10<4});
 }
 assert.equal(s.edition,32);assert.equal(s.lives,3);assert.ok(s.totalDelivered>=31*12-2&&s.totalDelivered<=31*12);assert.equal(s.score,s.totalDelivered*100);
});

test("first attempt milestones queue precisely once on successful deliveries and story stops at ten",()=>{
 const s=new Simulation();s.start(99);
 for(let i=0;i<10;i++){
  const target=HOUSTON_ROUTE.subscribers[i];s.time=target.at-STEP;s.x=deliveryX(target);s.reload=0;s.invuln=100;
  s.tick(STEP,{...idle,throw:true});
  assert.equal(s.delivered.size,i+1);
  if([2,4,7].includes(i))assert.ok(s.storyPose().visible);
 }
 assert.equal(s.mode,"playing");assert.equal(s.storyApproaching,true);waitStoryStop(s);
 assert.equal(s.score,1000);
 const [time,x,papers,lives]=[s.time,s.x,s.papers,s.lives];s.tick(1.5,{...idle,right:true,forward:true,jump:true,throw:true});
 assert.equal(s.mode,"story-arrest");assert.equal(s.time,time);assert.equal(s.x,x);assert.equal(s.papers,papers);assert.equal(s.lives,lives);
 s.tick(4,idle);assert.equal(s.mode,"story-arrival");
 s.tick(5,idle);assert.equal(s.mode,"edition");assert.equal(s.edition,2);assert.equal(s.lastEditionDelivered,10);
 s.tick(2.5,idle);assert.equal(s.mode,"playing");assert.equal(s.lives,lives);assert.equal(s.score,1000);assert.equal(s.storyPose().visible,false);
 s.start();assert.equal(s.storyPose().visible,false);
});

test("warning SUV finishes independently without changing lives or interrupting riding",()=>{
 const s=new Simulation();s.start();s.invuln=100;
 for(let i=0;i<3;i++){const t=HOUSTON_ROUTE.subscribers[i];s.time=t.at-STEP;s.x=deliveryX(t);s.reload=0;s.tick(STEP,{...idle,throw:true});}
 const before=s.time;assert.equal(s.storyPose().stage,"pace");
 for(let i=0;i<1800&&s.storyPose().visible;i++)s.tick(STEP,idle);assert.equal(s.storyPose().visible,false);assert.equal(s.mode,"playing");assert.ok(s.time>before);assert.equal(s.lives,3);
});

test("overlapping warnings play in order, one SUV, without duplicate delivery cues",()=>{
 const s=new Simulation();s.start();
 for(let i=0;i<8;i++){const t=HOUSTON_ROUTE.subscribers[i];s.time=t.at-STEP;s.x=deliveryX(t);s.reload=0;s.invuln=100;s.tick(STEP,{...idle,throw:true});}
 assert.equal(s.storyPose().stage,"pace");
 const start=s.time;s.invuln=100;
 for(let i=0;i<1800&&s.storyPose().stage==="pace";i++)s.tick(STEP,idle);assert.equal(s.storyPose().stage,"horn");
 for(let i=0;i<1800&&s.storyPose().stage==="horn";i++)s.tick(STEP,idle);assert.equal(s.storyPose().stage,"lights");
 for(let i=0;i<1800&&s.storyPose().stage==="lights";i++)s.tick(STEP,idle);assert.equal(s.storyPose().visible,false);
 assert.ok(s.time>start);
 assert.deepEqual(s.signals.filter(e=>e.kind==="story").map(e=>e.text),["SUV APPROACHING","SUV HORN!","SUV LIGHTS!"]);
 assert.equal(s.lives,3);
});
test("Edition 1 route expiration plays the whole story even with zero or fewer than ten deliveries",()=>{
 for(const count of [0,7,9]){
  const s=new Simulation();s.start(99);s.lives=85;
  for(const t of HOUSTON_ROUTE.subscribers.slice(0,count))s.delivered.add(t.id);
  s.totalDelivered=count;s.score=count*100;s.time=89.99;s.tick(STEP,idle);
  assert.equal(s.mode,"playing");assert.ok(s.storyApproaching);waitStoryStop(s);assert.equal(s.edition,1);assert.ok(s.storyPose().visible);
  const {time,lives,papers,x,score}=s;
  s.tick(1.5,{...idle,throw:true,right:true,forward:true,jump:true});
  assert.equal(s.mode,"story-arrest");assert.deepEqual([s.time,s.lives,s.papers,s.x,s.score],[time,lives,papers,x,score]);
  s.tick(4,idle);assert.equal(s.mode,"story-arrival");
  s.tick(5,idle);assert.equal(s.mode,"edition");assert.equal(s.edition,2);
  assert.equal(s.lastEditionDelivered,count);assert.equal(s.score,score);assert.equal(s.lives,lives);
  s.tick(2.5,idle);s.time=89.99;s.tick(STEP,idle);
  assert.equal(s.mode,"edition");assert.equal(s.edition,3);assert.equal(s.storyPose().visible,false);
 }
});
test("losing the final life before the first route ends still ends the run",()=>{
 const s=new Simulation();s.start();s.time=HOUSTON_ROUTE.hazards[0].at-STEP;s.x=s.hazardBaseX(HOUSTON_ROUTE.hazards[0]);s.lives=1;s.tick(STEP,idle);assert.equal(s.mode,"results");
});

test("final encounter keeps steering and clock active until two SUVs reach the stop formation",()=>{
 const s=new Simulation();s.start(99);s.setStoryViewport(-550,620);
 for(let i=0;i<10;i++){const t=HOUSTON_ROUTE.subscribers[i];s.time=t.at-STEP;s.x=deliveryX(t);s.reload=0;s.invuln=100;s.tick(STEP,{...idle,throw:true});}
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
 for(let i=0;i<3;i++){const t=HOUSTON_ROUTE.subscribers[i];s.time=t.at-STEP;s.x=deliveryX(t);s.reload=0;s.invuln=100;s.tick(STEP,{...idle,throw:true});}
 let previous=s.storyPose();assert.ok(previous.visible);assert.ok(previous.y>580);
 for(let i=0;i<1800&&s.storyPose().visible;i++){
  s.tick(STEP,idle);const now=s.storyPose();
  if(!now.visible){assert.ok(previous.y<-640);break;}
  assert.ok(Math.abs(now.y-previous.y)<10,"SUV position must be continuous");
  for(const h of HOUSTON_ROUTE.hazards.filter(h=>h.kind==="car")){
   const p=trafficPose(h,s.time),{hw,hd}=storyTrafficClearance(p);
   assert.ok(Math.abs(now.x-p.x)>=hw||Math.abs(now.y-p.y)>=hd,"SUV overlap with "+h.id);
  }
  previous=now;
 }
 assert.equal(s.storyPose().visible,false);
});

test("all narrative SUVs remain collision-free throughout ordinary and boosted first editions",()=>{
 for(const [top,bottom,boost] of [[-620,600,false],[-150,430,true],[-1200,770,false]] as const){
  const s=new Simulation();s.start(99);s.setStoryViewport(top,bottom);
  for(let i=0;i<9500&&s.mode==="playing";i++){
   const next=HOUSTON_ROUTE.subscribers.find(t=>!s.delivered.has(t.id)&&!s.missed.has(t.id)&&Math.abs(t.at-s.time)<=2.5);
   const goal=next?deliveryX(next):320;const ready=s.available();
   s.tick(STEP,{...idle,left:s.x>goal+3,right:s.x<goal-3,throw:!!ready&&s.canDeliver(ready),forward:boost});
   const poses=s.storyPoses();
   for(const [j,p] of poses.entries()){
    const special=s.editionHazard,sp=s.editionPose();
    if(sp.visible)assert.ok(Math.abs(sp.x-p.x)>=special.halfWidth+SUV_WIDTH/2||Math.abs(sp.y-p.y)>=special.halfDepth+SUV_LENGTH/2,"special vehicle overlap");
    for(const other of poses.slice(j+1))assert.ok(Math.abs(other.y-p.y)>=SUV_LENGTH||Math.abs(other.x-p.x)>=SUV_WIDTH,"story SUV collision "+s.time.toFixed(2)+" "+JSON.stringify([p,other]));
    for(const h of HOUSTON_ROUTE.hazards.filter(h=>h.kind==="car")){
     const c=trafficPose(h,s.time),{hw,hd}=storyTrafficClearance(c);
     assert.ok(Math.abs(c.x-p.x)>=hw||Math.abs(c.y-p.y)>=hd, "traffic overlap "+h.id+" at "+s.time.toFixed(2));
    }
   }
  }
  assert.equal(s.mode,"story-stop");
 }
});


test("canopy overhangs never hit the rider; root and trunk contact costs a life",()=>{
 const tree=EDGE_PROPS.find(p=>p.id==="prop-6-right")!;
 const v=oakVisual(tree.id,tree.x,1),edge=tree.x-v.origin*v.width;
 assert.ok(edge<435);
 const pass=new Simulation();pass.start();pass.time=tree.at-STEP;pass.x=435;pass.invuln=0;
 pass.tick(STEP,idle);
 assert.ok(!pass.hit.has(tree.id));
 assert.equal(pass.lives,3);
 const trunk=new Simulation();trunk.start();trunk.time=tree.at-STEP;trunk.x=tree.x;trunk.invuln=0;
 trunk.tick(STEP,idle);
 assert.ok(trunk.hit.has(tree.id));
 assert.equal(trunk.lives,2);
 const hazard=HOUSTON_ROUTE.hazards.find(h=>h.kind==="tree")!;
 const pass2=new Simulation();pass2.start();pass2.time=hazard.at-STEP;pass2.x=230;pass2.invuln=0;
 pass2.tick(STEP,idle);assert.ok(!pass2.hit.has(hazard.id));
 const trunk2=new Simulation();trunk2.start();trunk2.time=hazard.at-STEP;trunk2.x=trunk2.hazardX(hazard);trunk2.invuln=0;
 trunk2.tick(STEP,idle);assert.ok(trunk2.hit.has(hazard.id));
});


test("streetlight base costs a life while the rider passes harmlessly below the arm",()=>{
 const lamp=EDGE_PROPS.find(p=>p.id==="prop-1-left")!;
 const under=new Simulation();under.start();under.time=lamp.at-STEP;under.x=lamp.x+21;under.invuln=0;
 under.tick(STEP,idle);assert.ok(!under.hit.has(lamp.id));assert.equal(under.lives,3);
 const crash=new Simulation();crash.start();crash.time=lamp.at-STEP;crash.x=lamp.x;crash.invuln=0;
 crash.tick(STEP,idle);assert.ok(crash.hit.has(lamp.id));assert.equal(crash.lives,2);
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


test("wide roots beyond the old trunk radius cost a life for both roadside and route hazard oaks",()=>{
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
   assert.ok(s.hit.has(t.id),t.id+" edition "+e+" x="+x);
   assert.equal(s.lives,2);
   checked++;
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
