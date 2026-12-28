import {test} from "node:test";
import assert from "node:assert/strict";
import {EDGE_PROPS,HOUSTON_ROUTE} from "./route.ts";
import {oakVisual,OAK_WIDTH,sceneryGroundDepth,STREET_CANOPY_IDS,streetCanopy,GIANT_OAK_ID,GIANT_OAK_WIDTH} from "./oaks.ts";
test("five oak sprites are 10% wider than enlarged houses with stable trunk anchors",()=>{
 const frames=new Set<number>();
 for(let e=1;e<=5;e++)for(const x of [128,512]) {
  const v=oakVisual("tree-1",x,e);
  assert.equal(v.width,144*1.15*1.10);
  assert.ok(x<320?v.origin>=.5:v.origin<=.5);
  assert.equal(v.shadowX,x+(.5-v.origin)*OAK_WIDTH);
  assert.deepEqual(v,oakVisual("tree-1",x,e));
  frames.add(v.frame);
 }
 assert.equal(frames.size,5);
});
test("oak trunk locations vary in spacing and remain in their existing playable yard lanes",()=>{
 const trees=EDGE_PROPS.filter(p=>p.kind==="tree");
 assert.equal(trees.length,20,"six more trees (22 total with hazards)");
 const positions=trees.sort((a,b)=>a.at-b.at);
 assert.ok(new Set(positions.slice(1).map((p,i)=>Math.round((p.at-positions[i].at)*100))).size>4);
 assert.ok(trees.every(p=>p.solid&&(p.x<320?p.x>=125&&p.x<=157:p.x>=483&&p.x<=515)));
 assert.equal(HOUSTON_ROUTE.hazards.filter(h=>h.kind==="tree").length,2);
});


test("roots near sidewalk are cropped and grounded while yard trees retain roots",()=>{
 for(const x of [153,188,452,487]){
  const v=oakVisual("tree-1",x,1);
  assert.equal(v.rootCrop,7);
  assert.ok(v.groundOffset>0);
 }
 for(const x of [128,512]){
  const v=oakVisual("tree-1",x,1);assert.equal(v.rootCrop,0);assert.equal(v.groundOffset,0);
 }
 assert.ok(sceneryGroundDepth(150)<sceneryGroundDepth(200));
 assert.ok(sceneryGroundDepth(200)<sceneryGroundDepth(250));
});


test("selected oaks overhang the asphalt without moving any trunk",()=>{
 assert.equal(STREET_CANOPY_IDS.length,13);
 for(const id of STREET_CANOPY_IDS){
  const p=EDGE_PROPS.find(p=>p.id===id)!;
  assert.equal(p.kind,"tree");assert.ok(streetCanopy(id));
  for(let e=1;e<=5;e++){
   const v=oakVisual(id,p.x,e),left=p.x<320;
   const lo=p.x-v.origin*v.width,hi=lo+v.width;
   assert.ok(left?hi>205:lo<435,"canopy reaches asphalt");
   assert.ok(left?v.origin<=.5:v.origin>=.5,"branches turned toward road");
   assert.ok(left?p.x<160:p.x>480,"trunk stays in yard");
  }
 }
});


test("one broad oak covers half the street and every trunk stays out of the roadway",()=>{
 const big=EDGE_PROPS.find(p=>p.id===GIANT_OAK_ID)!;
 const v=oakVisual(big.id,big.x,1);
 assert.equal(v.width,GIANT_OAK_WIDTH);
 assert.ok(big.x+(1-v.origin)*v.width>=320);
 for(let e=1;e<=5;e++){
  for(const p of EDGE_PROPS.filter(p=>p.kind==="tree")){
   const v=oakVisual(p.id,p.x,e);
   assert.ok(p.x<160||p.x>480);
   assert.equal(v.atlasFrame,v.flip?v.frame+5:v.frame);
  }
 }
 for(const h of HOUSTON_ROUTE.hazards.filter(h=>h.kind==="tree"))assert.ok(h.x!==undefined&&(h.x<160||h.x>480));
});
