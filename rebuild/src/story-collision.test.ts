import assert from "node:assert/strict";
import {test} from "node:test";
import {Simulation,STEP,PLAYER_Y,deliveryX} from "./sim.ts";
import {HOUSTON_ROUTE} from "./extended-route.ts";
const idle={left:false,right:false,throw:false,jump:false};
function warning(s:Simulation){
 s.start();s.setStoryViewport(-400,480);
 for(const t of HOUSTON_ROUTE.subscribers.slice(0,2)){
  s.time=t.at-STEP;s.x=deliveryX(t);s.reload=0;s.invuln=100;s.tick(STEP,{...idle,throw:true});
 }
 assert.ok(s.storyPose().visible);
 s.x=320;
 for(let i=0;i<2000&&s.storyPose().y>PLAYER_Y+42;i++)s.tick(STEP,idle);
 assert.ok(s.storyPose().visible);s.invuln=0;s.x=320;
}
test("moving ICE warning SUV costs one heart and paper and triggers crash recovery",()=>{
 const s=new Simulation(()=>.42);warning(s);const papers=s.papers;
 for(let i=0;i<120&&!s.recoveryPhase;i++)s.tick(STEP,idle);
 assert.equal(s.recoveryPhase,"fall");assert.equal(s.lives,4);assert.equal(s.papers,papers-1);assert.ok([...s.hit].some(h=>h.startsWith("story-suv-")));
 s.tick(1,idle);assert.equal(s.lives,4);
});
test("a well-timed jump and safe opposite lane avoid the moving SUV",()=>{
 const s=new Simulation(()=>.42);warning(s);s.jump=.55;s.tick(STEP,idle);
 assert.equal(s.lives,5);assert.ok([...s.clearedCars].some(h=>h.startsWith("story-suv-")));
 const t=new Simulation(()=>.42);warning(t);t.x=245;t.tick(STEP,idle);assert.equal(t.lives,5);
});
