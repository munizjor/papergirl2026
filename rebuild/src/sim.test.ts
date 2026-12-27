import assert from "node:assert/strict";
import { test } from "node:test";
import { Simulation, STEP, deliveryX, isSidewalk, isAnimal, PLAYER_Y, MIN_X, MAX_X } from "./sim.ts";
import { HOUSTON_ROUTE, BUILDINGS, EDGE_PROPS } from "./route.ts";
import { trafficPose, carOverlapsRider } from "./traffic.ts";
const idle = { left: false, right: false, throw: false, jump: false };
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
test("all 12 can be delivered via steering inputs and visible openings", () => {
  const s = new Simulation();
  s.start();
  while (s.mode === "playing") {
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
    if (n) goal = deliveryX(n);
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
  assert.equal(s.reason, "ROUTE COMPLETE");
  assert.equal(s.delivered.size, 12);
  assert.equal(s.rating(), "GOLD");
  assert.equal(s.lives, 3);
  assert.equal(s.score, 1200);
  assert.equal(s.collected.size, 2);
  assert.equal(s.papers, 10);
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
  for (const h of HOUSTON_ROUTE.hazards.filter(isAnimal)) {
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
  }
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
 // Same-direction car first overlap begins roughly 0.70 route sec before center.
 const enter=h.at-32/45;s.time=enter-.38;s.tick(STEP,{...idle,forward:true,jump:true});
 while(s.time<h.at+.8&&s.mode==="playing")s.tick(STEP,{...idle,forward:true});
 assert.equal(s.lives,3);assert.ok(s.clearedCars.has(h.id));
 const b=BUILDINGS.find(b=>b.at>20)!;s.start();s.x=b.x;s.time=b.at;s.jump=.55;
 s.tick(STEP,idle);assert.equal(s.lives,2);assert.ok(s.hit.has(b.id));
});
test("real steering can complete all deliveries while alternating boost and coasting",()=>{
 for(const boost of [(t:number)=>t%6<2, (t:number)=>t%10<4, (t:number)=>t<3||t>85]){
  const s=new Simulation();s.start();while(s.mode==="playing"){
   let goal=320;
   const n=HOUSTON_ROUTE.subscribers.find(t=>!s.delivered.has(t.id)&&!s.missed.has(t.id)&&t.at-s.time<=2.5&&t.at-s.time>=-1.1);
   const h=HOUSTON_ROUTE.hazards.find(h=>Math.abs(h.at-s.time)<1.4);
   if(n)goal=deliveryX(n);else if(h)goal=s.hazardBaseX(h)<320?395:245;
   const ready=s.available();s.tick(STEP,{left:s.x>goal+2,right:s.x<goal-2,throw:!!ready&&s.canDeliver(ready),jump:false,forward:boost(s.time)});
  }
  assert.equal(s.rating(),"GOLD");assert.equal(s.delivered.size,12);assert.ok(s.lives>0);assert.ok(s.elapsedReal<90&&s.elapsedReal>60);
 }
});
