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
