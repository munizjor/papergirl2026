import {test} from "node:test";
import assert from "node:assert/strict";
import {EDGE_PROPS,HOUSTON_ROUTE} from "./extended-route.ts";
import {oakRootBounds,oakRootOverlapsRider,oakVisual,OAK_WIDTH,sceneryGroundDepth,STREET_CANOPY_IDS,streetCanopy,GIANT_OAK_ID,GIANT_OAK_WIDTH} from "./oaks.ts";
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
 assert.equal(trees.length,72,"30 new trees plus 42 existing yard trees");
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
 assert.equal(STREET_CANOPY_IDS.length,26);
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


test("all 74 oaks match visible root footprints across every edition frame, including mirrored and cropped trees",()=>{
 const trees=[...EDGE_PROPS.filter(p=>p.kind==="tree"),...HOUSTON_ROUTE.hazards.filter(h=>h.kind==="tree").map(h=>({...h,x:h.x!}))];
 assert.equal(trees.length,74);
 for(const t of trees)for(let e=1;e<=5;e++){
  const y=315,v=oakVisual(t.id,t.x,e),r=oakRootBounds(t.id,t.x,y,e);
  assert.ok(r.left<t.x&&r.right>t.x, t.id);
  assert.ok(r.top<r.bottom&&r.bottom<=y,t.id);
  const rootY=(r.top+r.bottom)/2;
  for(const x of [r.left+1,t.x,r.right-1])assert.ok(oakRootOverlapsRider(t.id,t.x,y,e,x,rootY),t.id);
  assert.ok(!oakRootOverlapsRider(t.id,t.x,y,e,r.left-12,rootY),t.id);
  assert.ok(!oakRootOverlapsRider(t.id,t.x,y,e,r.right+12,rootY),t.id);
  assert.ok(!oakRootOverlapsRider(t.id,t.x,y,e,t.x,y-v.height*.6),t.id);
 }
});

test("30 new oaks have safe grounds and eleven broad canopies reach the center of the road",()=>{
 const trees=EDGE_PROPS.filter(p=>p.id.startsWith("canopy-expansion-"));
 assert.equal(trees.length,30);
 assert.equal(trees.filter(p=>streetCanopy(p.id)).length,11);
 assert.equal(trees.filter(p=>p.x<320).length,15);
 for(const p of trees)for(let e=1;e<=5;e++){
  const v=oakVisual(p.id,p.x,e),r=oakRootBounds(p.id,p.x,315,e);
  assert.ok(r.right<=201||r.left>=439, p.id+" root stays outside the street");
  if(streetCanopy(p.id)){
   const left=p.x-v.origin*v.width,right=left+v.width;
   assert.ok(left<320&&right>320,p.id+" canopy reaches across the center");
   assert.ok(!oakRootOverlapsRider(p.id,p.x,315,e,320,315-v.height*.6),p.id+" canopy is not solid");
  }
 }
});
