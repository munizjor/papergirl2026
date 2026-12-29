import assert from "node:assert/strict";
import {test} from "node:test";
import {EDGE_PROPS, HOUSTON_ROUTE,INTERSECTIONS,canopyObscures} from "./extended-route.ts";
import {DAWN,dawnEnabled,dawnVisible,lampPose,lightWeight,poolPixels,dawnVehicleTint} from "./lighting.ts";
test("dawn is a fixed route grade with a development-only comparison switch",()=>{
 assert.equal(dawnEnabled(true,"off"),false);assert.equal(dawnEnabled(false,"off"),true);
 assert.equal(dawnVisible("playing",true),true);assert.equal(dawnVisible("paused",true),true);
 for(const m of ["title","edition","story-stop","story-arrest","story-arrival","results"])assert.equal(dawnVisible(m,true),false);
 assert.equal(dawnVisible("playing",false),false);
});
test("street lamps have mirrored pitches, exact world anchored emitters, and short smooth falloff",()=>{
 const a=lampPose(141,300),b=lampPose(499,300);
 assert.equal(a.headX,162);assert.equal(b.headX,478);assert.equal(a.headY,b.headY);
 assert.equal(a.groundX,a.headX);assert.equal(b.groundX,b.headX);
 assert.equal(lightWeight(0),DAWN.intensity);assert.ok(lightWeight(.5)<DAWN.intensity);assert.equal(lightWeight(1),0);assert.equal(lightWeight(2),0);
 const px=poolPixels(DAWN.radiusX,DAWN.radiusY,DAWN.lamp,DAWN.intensity);
 assert.equal(px.rgba.length,px.w*px.h*4);
 assert.equal(px.rgba[3],0);
 assert.equal(px.rgba[(DAWN.radiusY*px.w+DAWN.radiusX)*4+3],Math.round(DAWN.intensity*255));
});
test("all 21 lamps occupy deterministic grass verge locations and leave deliveries clear",()=>{
 const lamps=EDGE_PROPS.filter(p=>p.kind==="streetlamp"), added=lamps.filter(p=>p.id.startsWith("dawn-lamp-"));
 assert.equal(lamps.length,35);assert.equal(added.length,14);assert.equal(new Set(lamps.map(p=>p.id)).size,35);
 for(const p of added){
  assert.ok(p.solid?!canopyObscures(p.x,-p.at*90,16,18):canopyObscures(p.x,-p.at*90,16,18));
  assert.ok(p.x<160||p.x>480);
  assert.ok(!HOUSTON_ROUTE.subscribers.some(s=>s.side===(p.x<320?"left":"right")&&Math.abs(s.at-p.at)<1.25));
  assert.ok(!INTERSECTIONS.some(j=>Math.abs(j.at-p.at)<1.65));
 }
});


test("vehicles receive a restrained warm accent only inside a lamp pool",()=>{
 assert.equal(dawnVehicleTint(0),DAWN.ambient);
 assert.ok((dawnVehicleTint(DAWN.intensity)>>16)>(DAWN.ambient>>16));
 assert.equal(dawnVehicleTint(1),dawnVehicleTint(100));
});


test("streetlight overhang extends toward the sidewalk but only base is collidable",()=>{
 const left=lampPose(150,300),right=lampPose(490,300);
 assert.ok(left.headX>=160&&left.headX<205);
 assert.ok(right.headX<=480&&right.headX>435);
 assert.ok(DAWN.headHeight>=49);
});

test("scenery fixture and canopy layers share ground-anchor ordering, including the emitter",async()=>{
 const {lampDepths}=await import("./lighting.ts");
 const {sceneryGroundDepth,sceneryOverlayDepth}=await import("./oaks.ts");
 for(const [far,near] of [[100,180],[500,540],[-1400,-1300],[850,940]]){
  const back=lampDepths(far),front=lampDepths(near);
  assert.ok(back.fixture<sceneryGroundDepth(near));
  assert.ok(back.halo<sceneryGroundDepth(near));
  assert.ok(back.overlayHalo<sceneryOverlayDepth(near));
  assert.ok(front.fixture>sceneryGroundDepth(far));
  assert.ok(front.overlay>sceneryOverlayDepth(far));
  assert.ok(front.overlayHalo>front.overlay);
  assert.ok(front.pool<back.fixture);
 }
});
