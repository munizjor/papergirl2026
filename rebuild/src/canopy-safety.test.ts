import assert from "node:assert/strict";
import {test} from "node:test";
import {createHash} from "node:crypto";
import {EDGE_PROPS,HOUSTON_ROUTE,canopyObscures,canopyHazardDepth,pickupVisual} from "./extended-route.ts";
import {oakCanopyBounds} from "./oaks.ts";
test("static street hazards and small yard props never sit beneath foliage",()=>{
 for(const p of EDGE_PROPS.filter(p=>p.solid&&p.kind!=="tree")){
  assert.ok(!canopyObscures(p.x,-p.at*90,16,18),p.id);
 }
 for(const h of HOUSTON_ROUTE.hazards.filter(h=>h.kind==="mailbox")){
  assert.ok(!canopyObscures(h.x??[188,245,320,395,452][h.lane],-h.at*90,19,15),h.id);
 }
});
test("canopy envelope preserves the ground/trunk and detects branches ahead of it",()=>{
 const p=EDGE_PROPS.find(p=>p.id==="prop-17-left")!;
 const r=oakCanopyBounds(p.id,p.x,315,1);
 assert.ok(r.right>300);
 assert.ok(r.bottom<315);
 assert.ok(r.top<r.bottom);
});

test("all 74 tree positions remain byte-for-byte identical to the previous route",()=>{
 const trees=JSON.stringify([...EDGE_PROPS.filter(p=>p.kind==="tree"),...HOUSTON_ROUTE.hazards.filter(p=>p.kind==="tree")]);
 assert.equal(createHash("sha256").update(trees).digest("hex"),"f1bb167e4c4cd7b06a6c6e445fccd4ea4db4b9c79349ae84ec0d3ad69898d138");
});
test("airborne warning sprites remain visible in front of branches",()=>{
 const p=EDGE_PROPS.find(p=>p.id==="prop-17-left")!;
 const r=oakCanopyBounds(p.id,p.x,-p.at*90,1);
 assert.ok(canopyHazardDepth((r.left+r.right)/2,(r.top+r.bottom)/2,25,35,5)>8.8);
 assert.equal(canopyHazardDepth(320,10000,25,35,5),5);
});
test("every decorative-only lamp is genuinely covered, and all 35 lamps remain on grass",()=>{
 const lamps=EDGE_PROPS.filter(p=>p.kind==="streetlamp");
 assert.equal(lamps.length,35);
 assert.ok(lamps.some(p=>!p.solid));
 for(const l of lamps){
  assert.ok(l.x>=125&&l.x<=157||l.x>=483&&l.x<=515,l.id);
  assert.equal(l.solid,!canopyObscures(l.x,-l.at*90,16,18),l.id);
 }
});

test("paper stacks and repair boxes stay under foliage and flag only concealed locations",()=>{
 const p=EDGE_PROPS.find(p=>p.id==="prop-17-left")!;
 const r=oakCanopyBounds(p.id,p.x,-p.at*90,1),x=(r.left+r.right)/2,y=(r.top+r.bottom)/2;
 for(const kind of ["papers","repair"] as const){
  const depth=kind==="papers"?3:5.15;
  assert.deepEqual(pickupVisual(kind,x,y),{depth,concealed:true});
  assert.deepEqual(pickupVisual(kind,320,10000),{depth,concealed:false});
  assert.ok(depth<8,"pickup stays beneath all overhanging scenery");
 }
});
