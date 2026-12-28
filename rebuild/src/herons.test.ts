import assert from "node:assert/strict";
import {test} from "node:test";
import {readFileSync} from "node:fs";
import {HeronFlock,HERON_CAP,type HeronContext,type PerchKind} from "./herons.ts";
import {localPerch,leafCropForOak} from "./heron-perches.ts";
const bounds={left:0,right:640,top:0,bottom:600};
const context=(kind?:PerchKind):HeronContext=>({bounds,perches:kind?[{id:"a",kind,x:190,y:210,depth:2.3}]:[],scrollSpeed:0,spawning:true,avoid:[]});
const dt=1/60;
function ticks(f:HeronFlock,c:HeronContext,n:number){for(let i=0;i<n;i++)f.step(dt,c);}
test("approved transparent sprite canvases share uniform scale and centered flight body anchors",()=>{
 for(const [name,w,h] of [["up",44,44],["out",44,44],["down",44,44],["perch",26,30]] as const){
  const b=readFileSync(new URL("../public/art/tito-heron-"+name+".png",import.meta.url));assert.equal(b.readUInt32BE(16),w);assert.equal(b.readUInt32BE(20),h);assert.equal(b[25],6,"RGBA");
 }
});
test("flyby enters from outside the camera, flaps, crosses, and leaves without a perch",()=>{
 const f=new HeronFlock(()=>.8),c=context();ticks(f,c,Math.floor(14*60));assert.equal(f.count,0);
 ticks(f,c,60);assert.equal(f.count,1);const first=f.poses(c)[0];assert.equal(first.stage,"flyby");assert.equal(first.direction,-1);
 const frames=new Set<string>();let previous=first.x;
 for(let i=0;i<400&&f.count;i++){f.step(dt,c);const p=f.poses(c)[0];if(p){frames.add(p.frame);assert.ok(p.x<=previous+1e-5);previous=p.x;}}
 assert.ok(frames.has("up")&&frames.has("out")&&frames.has("down"));assert.equal(f.count,0);assert.equal(f.reserved.size,0);
});
test("paired birds stagger, cap at two, reserve separate reachable anchors, then release",()=>{
 const f=new HeronFlock(()=>.05),c=context("tree");c.perches=[...c.perches,{id:"b",kind:"tree",x:240,y:230,depth:2.4}];
 let first=-1,second=-1,bothReserved=false,landedAt:number[]=[];
 const seen=new Set<number>();
 for(let i=0;i<1050;i++){f.step(dt,c);const p=f.poses(c);assert.ok(f.count<=HERON_CAP);
  if(p.length&&first<0)first=i;if(p.length===2&&second<0)second=i;
  if(f.reserved.size===2)bothReserved=true;
  for(const b of p)if(b.stage==="perched"&&!seen.has(b.id)){seen.add(b.id);landedAt.push(i*dt);}
 }
 assert.ok(first>=8*60&&first<=16*60);assert.ok(second-first>=25&&second-first<=37);assert.ok(bothReserved);assert.ok(landedAt.length>=2);assert.ok(landedAt[1]-landedAt[0]>.4&&landedAt[1]-landedAt[0]<.7);
});
for(const kind of ["tree","lamp","roof"] as const)test(kind+" landing uses moving host anchor, holds, then releases",()=>{
 const f=new HeronFlock(()=>.13),c=context(kind);let arrived=false,departed=false,hold=0;let targetId:number|undefined;
 for(let i=0;i<1500;i++){
  f.step(dt,c);const b=f.poses(c).find(p=>p.perchKind===kind);
  if(b?.stage==="perched"&&!arrived){arrived=true;targetId=b.id;assert.equal(b.x,c.perches[0].x);assert.equal(b.y,c.perches[0].y);
   c.perches=[{...c.perches[0],x:205,y:230,depth:2.6}];f.step(dt,c);
   const moved=f.poses(c).find(p=>p.id===targetId)!;assert.equal(moved.x,205);assert.equal(moved.y,230);assert.equal(moved.depth,2.6);
   const before=f.poses(c);f.step(0,c);assert.deepEqual(f.poses(c),before);
  }
  if(arrived){const p=f.poses(c).find(p=>p.id===targetId);if(p?.stage==="perched")hold+=dt;else if(p?.stage==="depart"){departed=true;assert.ok(!f.reserved.has("a"));break;}}
 }
 assert.ok(arrived&&departed);assert.ok(hold>=3&&hold<=8);
});
test("perch scrolled off camera is released without a lingering bird",()=>{
 const f=new HeronFlock(()=>.13),c=context("lamp");
 for(let i=0;i<1000&&!f.poses(c).some(p=>p.stage==="perched");i++)f.step(dt,c);
 assert.ok(f.reserved.has("a"));c.perches=[];f.step(dt,c);assert.ok(!f.reserved.has("a"));assert.ok(!f.poses(c).some(p=>p.stage==="perched"));
});
test("unavailable or cue-obstructed perches cause a flyby; stopped spawning does not consume delay",()=>{
 const f=new HeronFlock(()=>.1),c=context("roof");c.avoid=[{x:160,y:180,w:100,h:100}];c.spawning=false;ticks(f,c,900);assert.equal(f.count,0);
 c.spawning=true;ticks(f,c,650);assert.ok(f.poses(c).every(p=>p.stage==="flyby"));assert.equal(f.reserved.size,0);
});
test("local roof, lamp, and mirrored branch anchors scale and scroll with actual scenery",()=>{
 for(const kind of ["tree","lamp","roof"] as const){
  const s={x:100,y:300,displayWidth:kind==="lamp"?38:kind==="roof"?160:260,displayHeight:kind==="lamp"?64:kind==="roof"?240:162.5,originX:.5,originY:1,frame:1};
  const p=localPerch("object",kind,s)!;assert.equal(p.kind,kind);const moved=localPerch("object",kind,{...s,x:s.x+14,y:s.y+20})!;assert.equal(moved.x,p.x+14);assert.equal(moved.y,p.y+20);
 }
 const tree={x:137,y:315,displayWidth:260,displayHeight:162.5,originX:.1953125,originY:1,frame:1},a=localPerch("left","tree",tree)!;
 const mirror=localPerch("right","tree",{...tree,x:503,originX:1-tree.originX,frame:6})!;
 assert.ok(Math.abs(a.x+mirror.x-640)<1e-8);assert.equal(a.y,mirror.y);assert.ok(leafCropForOak(1)&&leafCropForOak(6));
});
test("road-facing roof anchors remain within the centered narrow portrait viewport",()=>{
 for(let frame=0;frame<38;frame++){
  const s={y:315,displayWidth:160,displayHeight:240,originX:.5,originY:1,frame};
  const left=localPerch("left","roof",{...s,x:68})!,right=localPerch("right","roof",{...s,x:572})!;
  assert.ok(left.x>=95&&right.x<=545,JSON.stringify({frame,left,right}));
 }
});

test("each railroad wait gets anchored tree landings with alternating count and entry directions",()=>{
 const f=new HeronFlock(()=>.1),c=context();c.perches=[{id:"left",kind:"tree",x:200,y:352,depth:8.4},{id:"right",kind:"tree",x:431,y:390,depth:8.5}];
 c.railTargets=["left","right"];c.spawning=false;
 const counts:number[]=[],directions:number[]=[];
 for(const rail of [50,102,50,102]){
  if(rail===50)f.reset();
  c.railApproach=rail;c.railId=undefined;ticks(f,c,150);
  c.railId=rail;const arrived=new Map<number,{direction:number;perchId?:string;at:number}>();
  for(let i=0;i<160;i++){f.step(dt,c);assert.ok(f.count<=2);for(const p of f.poses(c))if(p.rail===rail&&p.stage==="perched"&&!arrived.has(p.id))arrived.set(p.id,{direction:p.direction,perchId:p.perchId,at:i*dt});}
  const a=[...arrived.values()];assert.ok(a.length>=1&&a.length<=2);assert.equal(new Set(a.map(x=>x.perchId)).size,a.length);
  assert.ok(a.every(x=>x.at<2.5));
  if(a.length===2){assert.notEqual(a[0].direction,a[1].direction);assert.ok(a[1].at-a[0].at>.2);}
  counts.push(a.length);directions.push(a[0].direction);
  c.railApproach=undefined;c.railId=undefined;ticks(f,c,600);
 }
 assert.deepEqual(counts,[1,2,1,2]);assert.deepEqual(directions,[1,-1,1,-1]);
});
test("rail approach releases ordinary perches smoothly and reserves room for a rail landing",()=>{
 const f=new HeronFlock(()=>.1),c=context("tree");ticks(f,c,650);assert.ok(f.count>0);
 c.railApproach=50;c.spawning=false;ticks(f,c,125);assert.equal(f.count,0);assert.equal(f.reserved.size,0);
 c.railId=50;c.railTargets=["a"];ticks(f,c,150);assert.ok(f.poses(c).some(p=>p.stage==="perched"&&p.rail===50));
});
