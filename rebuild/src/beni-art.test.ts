import assert from "node:assert/strict";
import {test} from "node:test";
import {readFileSync} from "node:fs";
import {BENI_ART,beniVisual,BENI_VISIBLE_HEIGHT} from "./beni-art.ts";
import {RIDER_SCALE} from "./traffic.ts";
test("four individual scooter textures preserve their native crop resolution and match Paper Girl's visible height",()=>{
 for(const frame of ["foot","push","glide","stopped"] as const){
  const art=BENI_ART[frame],b=readFileSync(new URL("../public/art/tito-beni-"+frame+".png",import.meta.url));
  assert.equal(b.readUInt32BE(16),art.width);assert.equal(b.readUInt32BE(20),art.height);
  assert.ok(art.height>=1000,"must retain native pixels, not a tiny pre-scaled texture");
  const v=beniVisual(frame);assert.equal(v.height,39*RIDER_SCALE);assert.equal(v.height,BENI_VISIBLE_HEIGHT);
  assert.equal(v.originY,1);assert.ok(v.originX>.35&&v.originX<.75);
  assert.ok(v.width<24,"child's scooter stays inside the sidewalk corridor");
 }
});
