import {test} from "node:test";
import assert from "node:assert/strict";
import {EDGE_PROPS,HOUSTON_ROUTE} from "./route.ts";
import {oakVisual,OAK_WIDTH} from "./oaks.ts";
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
 assert.ok(trees.length>4);
 const positions=trees.sort((a,b)=>a.at-b.at);
 assert.ok(new Set(positions.slice(1).map((p,i)=>Math.round((p.at-positions[i].at)*100))).size>4);
 assert.ok(trees.every(p=>p.solid&&(p.x<320?p.x>=125&&p.x<=157:p.x>=483&&p.x<=515)));
 assert.equal(HOUSTON_ROUTE.hazards.filter(h=>h.kind==="tree").length,2);
});
