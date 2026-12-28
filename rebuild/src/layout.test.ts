import assert from "node:assert/strict";
import {test} from "node:test";
import {cameraLayout} from "./layout.ts";
test("portrait playfield fills the stage and keeps the rider above bottom controls",()=>{
  for(const [width,height] of [[308,455],[378,720],[420,810]]){
    const layout=cameraLayout(width,height,110,138);
    assert.ok(Math.abs(layout.height*layout.scale-height)<2);
    assert.ok(Math.abs(640*layout.scale-width)<2);
    const riderBottomGap=(layout.bottom-315)*layout.scale;
    assert.ok(riderBottomGap>=140);
    assert.ok(layout.height-(layout.bottom-315)>=170,"retain enough lookahead");
  }
});
test("wide view uses complete 640-wide road, keeps a safe reaction horizon and never crops the rider",()=>{
  for(const [width,height] of [[832,280],[1280,760]]) {
    const layout=cameraLayout(width,height,110,138);
    assert.ok(640*layout.scale<=width+1);
    assert.ok(layout.height*layout.scale<=height+1);
    assert.ok(layout.height-(layout.bottom-315)>=170);
    assert.ok(layout.bottom>315);
    assert.equal(layout.top+layout.height,layout.bottom);
  }
});
test("tiny or missing dimensions cannot break the camera",()=>{
  for(const [width,height] of [[0,0],[200,100],[1,1]]) {
    const layout=cameraLayout(width,height,110,138);
    assert.ok(Number.isFinite(layout.height));
    assert.ok(Number.isFinite(layout.scale)&&layout.scale>0);
    assert.ok(layout.bottom>315);
  }
});

import {gameplayCameraLayout,portraitScrollLeft,PORTRAIT_CORRIDOR} from "./layout.ts";
test("only coarse pointer phone portrait gets closer framing; desktop and landscape are unchanged",()=>{
 for(const [w,h,coarse] of [[390,790,true],[320,524,true],[430,850,true]] as const){
  const l=gameplayCameraLayout(w,h,118,138,coarse),base=cameraLayout(w,h,118,138);
  assert.ok(l.portrait);assert.equal(l.width,PORTRAIT_CORRIDOR);assert.ok(l.scale>base.scale*1.3&&l.scale<=base.scale*1.4+.002);
  assert.ok((l.bottom-315)*l.scale>=118+41);assert.ok(315-l.top>=170);
 }
 for(const [w,h,coarse] of [[390,790,false],[844,346,true],[768,1024,true],[1280,760,false]] as const){
  const base=cameraLayout(w,h,118,138);assert.deepEqual(gameplayCameraLayout(w,h,118,138,coarse),{...base,width:640,portrait:false});
 }
});
test("portrait center remains steady across road and both sidewalks and keeps extreme lawn rider visible",()=>{
 for(const x of [188,245,320,395,452])assert.equal(portraitScrollLeft(480,x),80);
 for(const x of [28,612]){
  const left=portraitScrollLeft(480,x);assert.ok(x>=left&&x<=left+480);
  assert.ok(left<=153&&left+480>=487);
 }
 assert.equal(portraitScrollLeft(640,28),0);
});
