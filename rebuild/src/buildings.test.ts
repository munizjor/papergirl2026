import assert from "node:assert/strict";
import {test} from "node:test";
import {BUILDINGS,HOUSTON_ROUTE} from "./extended-route.ts";
import {buildingFrame,buildingLandmarkName,buildingDisplayWidth,buildingWalkway,walkwayPoints,walkwayOutline,isOriginalLandmark,NEW_LANDMARKS} from "./buildings.ts";
test("all 8 landmarks have exactly one stable lot per edition, away from deliveries",()=>{
  const special=BUILDINGS.filter(b=>buildingLandmarkName(b));
  assert.equal(special.length,8);
  assert.equal(new Set(special.map(buildingLandmarkName)).size,8);
  assert.equal(Object.keys(NEW_LANDMARKS).length,5);
  for(const b of special){
    assert.ok(!b.subscriber);
    assert.equal(buildingFrame(b,1),buildingFrame(b,30));
    assert.ok(!HOUSTON_ROUTE.subscribers.some(s=>s.side===(b.x<320?"left":"right")&&Math.abs(s.at-b.at)<1.5));
  }
});
test("every non-original building uses supplied art, with all house colors and styles reachable",()=>{
 const frames=new Set<number>();
 for(let e=1;e<=35;e++)for(const b of BUILDINGS){
   const f=buildingFrame(b,e);
   assert.equal(f,buildingFrame(b,e));
   if(isOriginalLandmark(b)){assert.equal(f,undefined);continue;}
   assert.ok(f!==undefined&&f>=0&&f<=42);
   frames.add(f!);
   assert.equal(buildingDisplayWidth(b),2*(b.halfWidth??36*b.scale));
   if(b.subscriber)assert.ok(f!<35);
   assert.ok(buildingDisplayWidth(b)>=132,"new buildings should be roughly two standard car widths");
 }
 assert.equal(frames.size,43);
});
test("adjacent residential lots use different families, stable during an edition",()=>{
 for(let e=1;e<=15;e++)for(const left of [true,false]){
  const homes=BUILDINGS.filter(b=>!b.art&&(b.x<320)===left).sort((a,b)=>a.at-b.at);
  for(let i=1;i<homes.length;i++)assert.notEqual(Math.floor(buildingFrame(homes[i],e)!/5),Math.floor(buildingFrame(homes[i-1],e)!/5));
 }
});


test("all lots are 15% larger than V24 and paths connect every entrance to a public sidewalk",()=>{
 for(const b of BUILDINGS)for(let edition=1;edition<=35;edition++){
  if(!isOriginalLandmark(b))assert.ok(Math.abs(buildingDisplayWidth(b)-(b.subscriber?.setback?132:144)*1.15)<.001);
  const w=buildingWalkway(b,edition),left=b.x<320;
  assert.ok(w.startY<0&&w.endY>0&&w.width>8,"paving starts behind the front step and continues in front");
  assert.equal(w.sidewalkX,left?160:480);
  assert.ok(left?w.entranceX<w.sidewalkX:w.entranceX>w.sidewalkX,"path points toward the nearest sidewalk");
  assert.ok(w.entranceX>=b.x-buildingDisplayWidth(b)/2&&w.entranceX<=b.x+buildingDisplayWidth(b)/2,"entrance inside art");
 }
});


test("each path has an exact landing origin, continuous constant-width curve, and flush sidewalk seam",()=>{
 const colors=new Set<number>();
 for(const b of BUILDINGS)for(let e=1;e<=35;e++){
  const w=buildingWalkway(b,e),p=walkwayPoints(w),outline=walkwayOutline(p,w.width);
  assert.ok(p.length>12);
  assert.equal(p[0].x,w.entranceX);assert.equal(p[0].y,w.startY);
  assert.equal(p.at(-1)!.x,w.sidewalkX);assert.equal(p.at(-1)!.y,w.endY);
  assert.ok(Math.abs(p.at(-1)!.nx)<1e-6,"flush joint normal runs along sidewalk");
  assert.ok(p.every((point,i)=>i===0||(w.sidewalkX===160?point.x>=p[i-1].x:point.x<=p[i-1].x)));
  for(let i=0;i<p.length;i++)assert.ok(Math.abs(Math.hypot(outline[i].x-outline[outline.length-1-i].x,outline[i].y-outline[outline.length-1-i].y)-w.width)<1e-6);
  colors.add(w.paving.fill);
 }
 assert.ok(colors.size>=12,"materials match building art instead of one generic gray");
});
