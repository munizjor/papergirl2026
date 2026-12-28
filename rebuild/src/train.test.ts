import assert from "node:assert/strict";
import {test} from "node:test";
import {Simulation,STEP,PLAYER_Y} from "./sim.ts";
import {trainPoses,trainConsist,distinctTrainConsists} from "./train.ts";
const idle={left:false,right:false,throw:false,jump:false,forward:false};
const all={...idle,left:true,throw:true,jump:true,forward:true};
test("train crossing automatically stops the rider before the tracks and holds route time, lives and deliveries",()=>{
 const s=new Simulation(()=>.99);s.start();s.time=48.85;s.x=320;
 s.tick(.3,all);
 assert.equal(s.railWaiting,true);
 assert.ok(s.time<50);
 assert.ok(PLAYER_Y-s.trainPoses()[0].y>90);
 assert.equal(s.editionHazard.halfWidth,96);assert.equal(s.editionHazard.halfDepth,24);
 assert.equal(s.speedFactor,0);assert.equal(s.jump,0);
 const before=[s.time,s.x,s.lives,s.papers,s.score];
 const engine=s.trainPoses()[0].x;
 s.tick(.5,all);
 assert.deepEqual([s.time,s.x,s.lives,s.papers,s.score],before);
 assert.ok(s.trainPoses()[0].x>engine);
 s.pause();const pausedX=s.trainPoses()[0].x;s.tick(2,all);assert.equal(s.trainPoses()[0].x,pausedX);s.pause();
 for(let i=0;i<1200&&s.railWaiting;i++)s.tick(STEP,all);
 assert.equal(s.railWaiting,false);assert.equal(s.trainPoses().length,0);
 assert.equal(s.lives,before[2]);assert.equal(s.papers,before[3]);
 const resumed=s.time;s.tick(.2,idle);assert.ok(s.time>resumed);
});
test("train travels 40% slower, and the first crossing always has at least fifteen freight cars",()=>{
 const a=trainPoses([],0,0)[0],b=trainPoses([],1,0)[0];
 assert.equal(b.x-a.x,312);
 for(const seed of [0,.21,.41,.61,.99]){
  let n=0;const rng=()=>n++===0?seed:(n%4)/4;
  const [first,second]=distinctTrainConsists(rng);
  assert.ok(first.length===15||first.length===20);
  assert.notEqual(first.length,second.length);
  assert.ok(new Set(first).size>=3);
  n=0;const s=new Simulation(rng);s.start();s.time=48.85;s.tick(.3,idle);
  const poses=s.trainPoses();assert.equal(poses.length,first.length+1);
  assert.equal(poses[0].kind,"engine");
  for(let i=1;i<poses.length;i++){assert.ok(poses[i-1].x>poses[i].x);assert.equal(poses[i].y,poses[0].y);}
  let elapsed=0;
  while(s.railWaiting&&elapsed<20){s.tick(STEP,idle);elapsed+=STEP;}
  assert.ok(elapsed>9&&elapsed<20);assert.equal(s.railWaiting,false);assert.equal(s.trainPoses().length,0);
 }
});
test("the later crossing retains engine-only and four, ten, fifteen, or twenty freight car varieties",()=>{
 for(const [rng,count] of [[0,0],[.21,4],[.41,10],[.61,15],[.99,20]] as const){
  assert.equal(trainConsist(()=>rng).length,count);
 }
});

import {RAILROAD_CROSSINGS,HOUSTON_ROUTE} from "./extended-route.ts";
test("two independent train crossings stop each edition, including non-train surprise editions",()=>{
 for(const edition of [1,2,3,15,16]){
  const s=new Simulation(()=>0);s.start();s.edition=edition;
  for(const [i,h] of RAILROAD_CROSSINGS.entries()){
   s.time=h.at-1.2;s.x=320;s.invuln=0;
   assert.equal(s.railroadWarning?.at,h.at);
   s.tick(.3,all);assert.ok(s.railWaiting);assert.equal(s.time,h.at-1.05);
   const state=[s.time,s.x,s.lives,s.papers,s.score];
   // Longer first waits change the independent traffic phase. Allow cars
   // already on the second crossing to clear before expecting an engine.
   for(let j=0;j<600&&!s.trainPoses().length&&s.railWaiting;j++)s.tick(STEP,all);
   assert.ok(s.trainPoses().length>0);assert.deepEqual([s.time,s.x,s.lives,s.papers,s.score],state);
   assert.ok(PLAYER_Y-s.trainPoses()[0].y>90);
   s.tick(.4,all);assert.deepEqual([s.time,s.x,s.lives,s.papers,s.score],state);
   let guard=0;while(s.railWaiting&&guard++<1200)s.tick(STEP,all);
   assert.ok(!s.railWaiting);assert.equal(s.completedCrossings,i+1);assert.deepEqual([s.time,s.x,s.lives,s.papers,s.score],state);
   s.tick(.2,idle);assert.ok(s.time>state[0]);assert.ok(!s.railWaiting);
  }
  assert.equal(s.completedCrossings,2);
  s.time=HOUSTON_ROUTE.duration-.005;s.x=320;s.tick(STEP,idle);
  assert.equal(s.mode,"results");s.start();assert.equal(s.completedCrossings,0);
 }
});
