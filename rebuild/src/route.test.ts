import assert from 'node:assert/strict';
import {test} from 'node:test';
import {HOUSTON_ROUTE, BUILDINGS, EDGE_PROPS, type Building} from './route.ts';
import * as route from './route.ts';
const footprint = (b: Building) => ({w: (b as Building & {halfWidth?:number}).halfWidth ?? 36*b.scale, d: (b as Building & {halfDepth?:number}).halfDepth ?? 20*b.scale});
test('junction scene provides two crossings and two turns with distinct approach directions',()=>{
  const intersections=(route as unknown as {INTERSECTIONS?:{id:string;at:number}[]}).INTERSECTIONS;
  assert.equal(intersections?.length,3);
  assert.deepEqual(HOUSTON_ROUTE.intersections,intersections);
  const cars=HOUSTON_ROUTE.hazards.filter(h=>h.kind==='car') as (typeof HOUSTON_ROUTE.hazards[number]&{movement?:string;intersectionAt?:number;fromSide?:string})[];
  for(const movement of ['cross','turn']){const paths=cars.filter(h=>h.movement===movement);assert.ok(paths.length>=2);assert.deepEqual(new Set(paths.map(h=>h.fromSide)),new Set(['left','right']));assert.ok(paths.every(h=>intersections!.some(i=>i.at===h.intersectionAt)));}
});
test('solid yard obstacles are inset and distribution reaches sidewalk-adjacent playable paths',()=>{
  const solid=EDGE_PROPS.filter(p=>p.solid);assert.ok(solid.length>=18);
  assert.ok(solid.every(p=>(p.x>=125&&p.x<=157)||(p.x>=483&&p.x<=515)));
  assert.ok(new Set(solid.map(p=>p.x)).size>=6);
  for(const p of solid) {
    assert.ok(!BUILDINGS.some(b=> Math.abs(b.x-p.x)<footprint(b).w+20 && Math.abs(b.at-p.at)*90<footprint(b).d+18),`${p.id} overlaps building`);
    assert.ok(!HOUSTON_ROUTE.subscribers.some(s=>Math.abs(s.at-p.at)<1.35 && (s.side==='left'?p.x<320:p.x>320)),`${p.id} overlaps a delivery approach`);
  }
});
test('neighborhood uses denser, bigger and varied buildings without sharing footprints',()=>{
  assert.ok(BUILDINGS.length>46);
  const art=BUILDINGS.map(b=>(b as Building&{art?:string}).art).filter(Boolean);
  assert.equal(new Set(art).size,8);
  for(const b of BUILDINGS){ const f=footprint(b); assert.ok(b.x<320?b.x+f.w<=159:b.x-f.w>=481,`${b.id} intrudes on sidewalk`); }
  for(let i=0;i<BUILDINGS.length;i++)for(let j=i+1;j<BUILDINGS.length;j++) {const a=BUILDINGS[i], b=BUILDINGS[j], fa=footprint(a), fb=footprint(b);assert.ok(Math.abs(a.x-b.x)>=fa.w+fb.w || Math.abs(a.at-b.at)*90>=fa.d+fb.d,`${a.id} overlaps ${b.id}`);}
});

test("three landmarks reserve outer lots away from subscriber paths and swangas face same direction",()=>{
 const landmarks=BUILDINGS.filter(b=>b.art?.startsWith("landmark-"));
 assert.equal(landmarks.length,3);
 for(const b of landmarks){assert.ok(!b.subscriber);const f=footprint(b);assert.ok(b.x<320?b.x+f.w<=159:b.x-f.w>=481);assert.ok(!HOUSTON_ROUTE.subscribers.some(s=>Math.abs(s.at-b.at)<1.5&&(s.side==="left"?b.x<320:b.x>320)));}
 const cars=HOUSTON_ROUTE.hazards.filter(h=>h.art?.startsWith("swanga-"));
 assert.equal(new Set(cars.map(c=>c.art)).size,2);
 assert.ok(cars.every(c=>c.direction==="same"&&!c.movement));
});

test("edition surprises keep a 15-item unique rotation with a signed railroad crossing",()=>{
 const kinds=route.EDITION_HAZARDS;
 assert.equal(kinds.length,15);
 assert.equal(new Set(kinds).size,15);
 assert.equal(kinds[1],"train");
 const h=route.createEditionHazard("train");
 assert.equal(h.at-h.warningAt,4);
 assert.ok(!route.editionHazardPose(h,h.warningAt-.01).warning);
 assert.ok(route.editionHazardPose(h,h.warningAt).warning);
 const before=route.editionHazardPose(h,h.at-.5), center=route.editionHazardPose(h,h.at), after=route.editionHazardPose(h,h.at+.5);
 assert.equal(h.name,"TRAIN CROSSING");
 assert.equal(center.x,320);
 assert.ok(before.x<center.x&&center.x<after.x);
 for(const [time,pose] of [[h.at-.5,before],[h.at,center],[h.at+.5,after]] as const){
   assert.equal(pose.y,route.railroadCrossingY(h,time));
   assert.equal(pose.angle,Math.PI/2);
 }
 assert.equal(center.width,h.halfDepth*2);
 assert.equal(center.height,h.halfWidth*2);
 assert.ok(route.editionHazardPose(h,h.at-3).x<-h.halfWidth);
 assert.ok(route.editionHazardPose(h,h.at+3).x>640+h.halfWidth);
});
