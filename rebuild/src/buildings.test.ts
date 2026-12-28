import assert from "node:assert/strict";
import {test} from "node:test";
import {BUILDINGS,HOUSTON_ROUTE} from "./route.ts";
import {buildingFrame,buildingLandmarkName,buildingDisplayWidth,buildingWalkway,isOriginalLandmark,NEW_LANDMARKS} from "./buildings.ts";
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
  assert.ok(w.startY<0&&w.turnY>0&&w.width>8,"paving starts behind the front step and continues in front");
  assert.equal(w.sidewalkX,left?162:478);
  assert.ok(left?w.entranceX<w.sidewalkX:w.entranceX>w.sidewalkX,"path points toward the nearest sidewalk");
  assert.ok(w.entranceX>=b.x-buildingDisplayWidth(b)/2&&w.entranceX<=b.x+buildingDisplayWidth(b)/2,"entrance inside art");
 }
});
