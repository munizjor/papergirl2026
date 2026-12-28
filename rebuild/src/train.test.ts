import assert from "node:assert/strict";
import {test} from "node:test";
import {Simulation,STEP,PLAYER_Y} from "./sim.ts";
const idle={left:false,right:false,throw:false,jump:false,forward:false};
const all={...idle,left:true,throw:true,jump:true,forward:true};
test("train crossing automatically stops the rider before the tracks and holds route time, lives and deliveries",()=>{
 const s=new Simulation(()=>.99);s.start();s.time=12.85;s.x=320;
 s.tick(.3,all);
 assert.equal(s.railWaiting,true);
 assert.ok(s.time<14);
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
test("engine-only and four, ten, fifteen, or twenty car trains are selected with varied cargo",()=>{
 for(const [rng,count] of [[0,0],[.21,4],[.41,10],[.61,15],[.99,20]] as const){
  let n=0;const s=new Simulation(()=>n++===0?rng:(n%4)/4);s.start();s.time=12.85;s.tick(.3,idle);
  const poses=s.trainPoses();assert.equal(poses.length,count+1);
  assert.equal(poses[0].kind,"engine");
  for(let i=1;i<poses.length;i++){assert.ok(poses[i-1].x>poses[i].x);assert.equal(poses[i].y,poses[0].y);}
  if(count>=4)assert.ok(new Set(poses.slice(1).map(p=>p.kind)).size>=3);
  let elapsed=0;
  while(s.railWaiting&&elapsed<15){s.tick(STEP,idle);elapsed+=STEP;}
  assert.ok(elapsed>1&&elapsed<15);assert.equal(s.railWaiting,false);assert.equal(s.trainPoses().length,0);
 }
});

import {RAILROAD_CROSSINGS,HOUSTON_ROUTE} from "./route.ts";
test("two independent train crossings stop each edition, including non-train surprise editions",()=>{
 for(const edition of [1,2,3,15,16]){
  const s=new Simulation(()=>0);s.start();s.edition=edition;
  for(const [i,h] of RAILROAD_CROSSINGS.entries()){
   s.time=h.at-1.2;s.x=320;s.invuln=0;
   assert.equal(s.railroadWarning?.at,h.at);
   s.tick(.3,all);assert.ok(s.railWaiting);assert.equal(s.time,h.at-1.05);
   const state=[s.time,s.x,s.lives,s.papers,s.score];
   assert.ok(PLAYER_Y-s.trainPoses()[0].y>90);
   s.tick(.4,all);assert.deepEqual([s.time,s.x,s.lives,s.papers,s.score],state);
   let guard=0;while(s.railWaiting&&guard++<1200)s.tick(STEP,all);
   assert.ok(!s.railWaiting);assert.equal(s.completedCrossings,i+1);assert.deepEqual([s.time,s.x,s.lives,s.papers,s.score],state);
   s.tick(.2,idle);assert.ok(s.time>state[0]);assert.ok(!s.railWaiting);
  }
  assert.equal(s.completedCrossings,2);
  s.time=HOUSTON_ROUTE.duration-.005;s.x=320;s.tick(STEP,idle);
  if(edition>1){assert.equal(s.mode,"edition");s.tick(2.5,idle);assert.equal(s.completedCrossings,0);}
 }
});
