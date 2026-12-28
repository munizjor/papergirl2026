import assert from "node:assert/strict";
import {test} from "node:test";
import {HOUSTON_ROUTE,BUILDINGS,EDGE_PROPS,RAILROAD_CROSSINGS,railroadSigns,STORY_MILESTONES,protectedRoad,DELIVERY_GOAL,STARTING_PAPERS,REFILL_YIELD} from "./extended-route.ts";
test("extended route has 25 distinct deliveries, 20 apparent goal and 16-delivery narrative interruption, and a generous refill budget",()=>{
 assert.equal(HOUSTON_ROUTE.duration,150);assert.equal(HOUSTON_ROUTE.subscribers.length,25);
 assert.equal(new Set(HOUSTON_ROUTE.subscribers.map(x=>x.id)).size,25);
 assert.equal(DELIVERY_GOAL,20);assert.deepEqual(STORY_MILESTONES,{pace:5,horn:8,lights:13,stop:16});
 assert.ok(STARTING_PAPERS+HOUSTON_ROUTE.bundles.length*REFILL_YIELD>=25);
 assert.equal(BUILDINGS.length,122);assert.equal(EDGE_PROPS.length,136);
});
test("rail crossings have independent protected approaches and warning sign pockets",()=>{
 assert.deepEqual(RAILROAD_CROSSINGS.map(x=>x.at),[50,102]);
 const signs=RAILROAD_CROSSINGS.flatMap(railroadSigns);assert.equal(signs.length,6);
 for(const h of RAILROAD_CROSSINGS){
  assert.ok(protectedRoad(h.at-2));assert.ok(protectedRoad(h.at));
  for(const p of EDGE_PROPS)assert.ok(Math.abs(p.at-h.at)>=2);
  for(const b of BUILDINGS)assert.ok(Math.abs(b.at-h.at)>1.4);
  for(const sign of railroadSigns(h))for(const b of BUILDINGS)assert.ok((sign.x<320)!==(b.x<320)||Math.abs(sign.at-b.at)>0.8);
 }
});
