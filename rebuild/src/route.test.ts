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

test("landmark art is proportional to the roadway and keeps meaningful details onscreen",()=>{
 // PNG alpha bounds are the full 240x113 / 126x157 / 220x127 source plates.
 // The asphalt measures 224 world units between its inside curb edges.
 const roadWidth=224, worldWidth=640;
 const [dome,monument,space] = ["houston-astrodome","houston-monument","houston-space-center"].map(id=>BUILDINGS.find(b=>b.id===id)!);
 const plates:[[Building,number,number],[Building,number,number],[Building,number,number]]=[[dome,240,1.06],[monument,126,.51],[space,220,.82]];
 for(const [b,pixels,ratio] of plates){
   const actualWidth=pixels*b.scale, f=footprint(b);
   assert.ok(Math.abs(actualWidth/roadWidth-ratio*1.15)<.005,`${b.id} artwork width does not match scale brief`);
   assert.ok(Math.abs(2*f.w-actualWidth)<.01,`${b.id} collision width does not match plate`);
 }
 const domeWidth=240*dome.scale, domeLeft=dome.x-domeWidth/2;
 const domeCrop=-domeLeft/domeWidth;
 assert.ok(domeCrop>=.35&&domeCrop<=.47,"Astrodome must keep more than half the plate visible");
 assert.ok(dome.x+domeWidth/2<=150,"Astrodome must leave rider clearance along sidewalk");
 const monumentWidth=126*monument.scale;
 assert.ok(monument.x-monumentWidth/2>=490&&monument.x+monumentWidth/2<=worldWidth,"entire monument plate must remain visible in outer lot");
 // The shuttle is in the right half of this plate. Keep its principal silhouette and
 // the entrance lettering visible, even if the far-right landscaping goes offscreen.
 const spaceLeft=space.x-110*space.scale;
 assert.ok(spaceLeft>=481-.001,"Space Center must leave the sidewalk clear");
 assert.ok(spaceLeft+160*space.scale<=worldWidth,"Space Center shuttle must remain visible");
});

test("edition surprises keep a 15-item unique rotation with a signed railroad crossing",()=>{
 const kinds=route.EDITION_HAZARDS;
 assert.equal(kinds.length,15);
 assert.equal(new Set(kinds).size,15);
 assert.equal(kinds[0],"train");
 assert.equal(kinds[1],"gullwing");
 const h=route.createEditionHazard("train");
 assert.equal(h.at-h.warningAt,4);
 assert.ok(!BUILDINGS.some(b=>!b.subscriber&&!b.art?.startsWith("landmark-")&&Math.abs(b.at-h.at)<1.05),"no building roofs above rails");
 assert.ok(!EDGE_PROPS.some(p=>Math.abs(p.at-h.at)<.55),"clear trackside signs and rail bed");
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

test("the route has three candidate paths for the rare DeLorean sighting",()=>{
 const cars=HOUSTON_ROUTE.hazards.filter(h=>h.kind==="car"&&h.art==="delorean");
 assert.ok(cars.length>=2);assert.ok(cars.filter(h=>h.at<60).length>=2);
 assert.ok(cars.some(h=>h.direction==="same"));assert.ok(cars.some(h=>h.direction==="oncoming"));
 assert.ok(cars.some(h=>h.movement==="cross"));assert.ok(cars.some(h=>h.movement==="turn"));
});

test("the Houston route pauses trash cans, dogs, cats and standalone flowerbeds; other hazards remain",()=>{
 for(const kind of ["trash","dog","cat"])assert.ok(!HOUSTON_ROUTE.hazards.some(h=>h.kind===kind),kind);
 assert.ok(!EDGE_PROPS.some(p=>p.kind==="flowerbed"));
 for(const kind of ["car","mailbox","tree"])assert.ok(HOUSTON_ROUTE.hazards.some(h=>h.kind===kind),kind);
});


test("two crossbucks and one advance sign are planted in grass, outside the track bed",()=>{
 const h=route.createEditionHazard("train"),signs=route.railroadSigns(h);
 assert.equal(signs.length,3);
 assert.equal(signs.filter(s=>s.kind==="crossbuck").length,2);
 assert.equal(signs.filter(s=>s.kind==="warning").length,1);
 for(const s of signs){
   assert.ok(s.x<320?s.x+s.halfWidth<160:s.x-s.halfWidth>480,"entire face clears the sidewalk");
   assert.equal(route.railroadSignY(s,s.at),315);
   assert.ok(Math.abs(route.railroadSignY(s,s.at+.5)-360)<.0001);
 }
 const [advance,lower,upper]=signs;
 assert.ok(advance.x>480&&lower.x>480&&upper.x<160);
 assert.ok(advance.at<lower.at&&lower.at<h.at-33/90&&upper.at>h.at+33/90);
 const yLower=route.railroadSignY(lower,h.at)-315,yUpper=route.railroadSignY(upper,h.at)-315;
 assert.ok(yLower-lower.height>33&&yUpper<-33,"sign face and base outside ballast");
 assert.equal(h.warningAt,h.at-4,"warning timing remains the original trigger");
 assert.equal(route.railroadSigns(route.createEditionHazard("gullwing")).length,0);
});


test("refill stacks fit entirely on the intended sidewalks, with original times",()=>{
 assert.deepEqual(HOUSTON_ROUTE.bundles.map(b=>b.at),[36,66]);
 for(const b of HOUSTON_ROUTE.bundles){
  assert.ok(b.side==="left"?b.x-13>=160&&b.x+13<=201:b.x-13>=439&&b.x+13<=480);
  assert.ok(!HOUSTON_ROUTE.intersections.some(j=>Math.abs(j.at-b.at)<1));
  assert.ok(!HOUSTON_ROUTE.subscribers.some(s=>s.side===b.side&&Math.abs(s.at-b.at)<.75));
  assert.ok(!EDGE_PROPS.some(p=>Math.abs(p.x-b.x)<28&&Math.abs(p.at-b.at)<.45));
 }
});

test("both railroad corridors have independently positioned signs and clear scenery in each edition",()=>{
 const crossings=route.RAILROAD_CROSSINGS;
 assert.deepEqual(crossings.map(h=>h.at),[14,64.2]);
 const ids=new Set<string>();
 for(const h of crossings){
  assert.ok(!BUILDINGS.some(b=>!b.subscriber&&!b.art?.startsWith("landmark-")&&Math.abs(b.at-h.at)<1.05));
  assert.ok(!EDGE_PROPS.some(p=>Math.abs(p.at-h.at)<.55));
  assert.ok(!HOUSTON_ROUTE.subscribers.some(s=>Math.abs(s.at-h.at)<1.5));
  assert.ok(!HOUSTON_ROUTE.intersections.some(s=>Math.abs(s.at-h.at)<2));
  for(const sign of route.railroadSigns(h)){assert.ok(!ids.has(sign.id));ids.add(sign.id);}
 }
 assert.equal(ids.size,6);
});
