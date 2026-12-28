import {test} from "node:test";
import assert from "node:assert/strict";
import {nextOpening,previousOpening,readSound,saveSound,hudTime,SOUND_KEY,PAD_BUTTONS} from "./opening.ts";
test("the opening flow has three states and back returns one step",()=>{
 assert.equal(nextOpening("opening"),"city");assert.equal(nextOpening("city"),"briefing");
 assert.equal(nextOpening("briefing"),"route");assert.equal(previousOpening("briefing"),"city");
 assert.equal(previousOpening("city"),"opening");
});
test("sound preference is off by default, shared and safe with unavailable storage",()=>{
 const map=new Map<string,string>();const storage={getItem:(k:string)=>map.get(k)??null,setItem:(k:string,v:string)=>{map.set(k,v)}};
 assert.equal(readSound(storage),false);saveSound(true,storage);assert.equal(map.get(SOUND_KEY),"on");assert.equal(readSound(storage),true);
 saveSound(false,storage);assert.equal(readSound(storage),false);
 assert.equal(readSound({getItem(){throw Error("disabled")}}),false);
 assert.doesNotThrow(()=>saveSound(true,{setItem(){throw Error("disabled")}}));
});
test("HUD countdown keeps a stable seconds format; standard gamepad bindings reflect the briefing",()=>{
 assert.equal(hudTime(90),"1:30");assert.equal(hudTime(59.01),"1:00");assert.equal(hudTime(9),"0:09");assert.equal(hudTime(-1),"0:00");
 assert.equal(PAD_BUTTONS.jump,0);assert.equal(PAD_BUTTONS.throw,1);assert.equal(PAD_BUTTONS.forward,12);
});
