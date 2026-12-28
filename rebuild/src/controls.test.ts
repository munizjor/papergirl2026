import assert from 'node:assert/strict';
import { test } from 'node:test';
import { ControlState } from './controls.ts';
test('last directional press wins; releasing newer finger restores older hold',()=>{const c=new ControlState();c.press('touch:1','right');c.press('touch:2','left');assert.deepEqual(c.sample(),{left:true,right:false,throw:false,jump:false,forward:false});c.release('touch:2');assert.equal(c.sample().right,true);c.release('touch:1');assert.equal(c.sample().right,false);});
test('a canceled contact clears only itself, not another finger or simultaneous throw',()=>{const c=new ControlState();c.press('touch:1','right');c.press('touch:2','throw');c.release('touch:1');assert.deepEqual(c.sample(),{left:false,right:false,throw:true,jump:false,forward:false});assert.equal(c.sample().throw,false);c.release('touch:2');c.press('touch:3','left');assert.equal(c.sample().left,true);});
test('clear on interruption prevents stale direction, jump and throw on next frame',()=>{const c=new ControlState();c.press('pointer:1','right');c.press('touch:2','throw');c.pressKey('jump');c.clear();assert.deepEqual(c.sample(),{left:false,right:false,throw:false,jump:false,forward:false});c.pressKey('left');assert.equal(c.sample().left,true);c.releaseKey('left');assert.equal(c.sample().left,false);});
test('same touch identifier can slide from right to left and then release',()=>{const c=new ControlState();c.press('touch:1','right');c.press('touch:1','left');assert.deepEqual(c.sample(),{left:true,right:false,throw:false,jump:false,forward:false});c.release('touch:1');assert.equal(c.sample().left,false);});
test('holding throw samples one edge, re-press triggers another',()=>{const c=new ControlState();c.pressKey('throw');assert.equal(c.sample().throw,true);c.pressKey('throw');assert.equal(c.sample().throw,false);c.releaseKey('throw');c.pressKey('throw');assert.equal(c.sample().throw,true);});

test('touch reconciliation clears a missed release while ordinary keyboard stays held',()=>{const c=new ControlState();c.press('touch:17','right');c.pressKey('jump');c.reconcileTouches([18]);c.press('touch:18','left');assert.deepEqual(c.sample(),{left:true,right:false,throw:false,jump:true,forward:false});c.release('touch:18');assert.equal(c.sample().right,false);});

test("pedal is a hold, independent of steering, jumping and throwing",()=>{
 const c=new ControlState();c.press("touch:1","forward");c.press("touch:2","right");c.press("touch:3","jump");c.press("touch:4","throw");
 assert.deepEqual(c.sample(),{left:false,right:true,throw:true,jump:true,forward:true});
 assert.deepEqual(c.sample(),{left:false,right:true,throw:false,jump:false,forward:true});
 c.release("touch:1");assert.equal(c.sample().forward,false);assert.equal(c.sample().right,true);
});
test("missed touch release, cancel, keyboard aliases and clear cannot leave pedal on",()=>{
 const c=new ControlState();c.press("touch:1","forward");c.reconcileTouches([]);assert.equal(c.sample().forward,false);
 c.pressKey("forward","KeyW");c.pressKey("forward","ArrowUp");c.releaseKey("forward","KeyW");assert.equal(c.sample().forward,true);
 c.releaseKey("forward","ArrowUp");assert.equal(c.sample().forward,false);
 c.press("pointer:2","forward");c.clear();assert.equal(c.sample().forward,false);
});
