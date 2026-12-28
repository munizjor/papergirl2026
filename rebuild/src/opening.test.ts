import {test} from "node:test";
import assert from "node:assert/strict";
import {nextOpening,previousOpening,readSound,saveSound,hudTime,SOUND_KEY,PAD_BUTTONS,routeResultRows} from "./opening.ts";
test("the opening flow has three states and back returns one step",()=>{
 assert.equal(nextOpening("opening"),"city");assert.equal(nextOpening("city"),"briefing");
 assert.equal(nextOpening("briefing"),"route");assert.equal(previousOpening("briefing"),"city");
 assert.equal(previousOpening("city"),"opening");
});
test("sound preference is on by default, shared and safe with unavailable storage",()=>{
 const map=new Map<string,string>();const storage={getItem:(k:string)=>map.get(k)??null,setItem:(k:string,v:string)=>{map.set(k,v)}};
 assert.equal(readSound(storage),true);saveSound(true,storage);assert.equal(map.get(SOUND_KEY),"on");assert.equal(readSound(storage),true);
 saveSound(false,storage);assert.equal(readSound(storage),false);
 assert.equal(readSound({getItem(){throw Error("disabled")}}),true);
 assert.doesNotThrow(()=>saveSound(true,{setItem(){throw Error("disabled")}}));
});
test("HUD countdown keeps a stable seconds format; standard gamepad bindings reflect the briefing",()=>{
 assert.equal(hudTime(90),"1:30");assert.equal(hudTime(59.01),"1:00");assert.equal(hudTime(9),"0:09");assert.equal(hudTime(-1),"0:00");
 assert.equal(PAD_BUTTONS.jump,0);assert.equal(PAD_BUTTONS.throw,1);assert.equal(PAD_BUTTONS.forward,12);
});

test("results read final values, preserve edition and run deliveries, and do not hardcode mockup numbers",()=>{
 const first=routeResultRows({edition:1,delivered:7,totalDelivered:7,score:700,completedEditions:0,best:1500,speedFactor:1,goal:12});
 assert.deepEqual(first,[["DELIVERIES","7/12"],["POINTS","0700"],["EDITIONS","0"],["BEST","1500"],["PACE","100%"]]);
 assert.deepEqual(routeResultRows({edition:3,delivered:4,totalDelivered:26,score:2600,completedEditions:2,best:5000,speedFactor:1.35,goal:12}),[["DELIVERIES","4/12 · 26 total"],["POINTS","2600"],["EDITIONS","2"],["BEST","5000"],["PACE","135%"]]);
});
