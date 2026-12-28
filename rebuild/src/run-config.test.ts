import assert from 'node:assert/strict';
import {test} from 'node:test';
import {runConfig,formatLives} from './run-config.ts';
import {Simulation,STEP} from './sim.ts';
const idle={left:false,right:false,throw:false,jump:false};
test('only exact case-sensitive secret query enables 99 starting lives',()=>{
 for(const query of ['', '?v=c0001be','?secret=UpUpDownDownLRLRB','?secret=upupdowndownlrlrba','?Secret=UpUpDownDownLRLRBA','?secret=UpUpDownDownLRLRBAx']) assert.equal(runConfig(query).startingLives,5,query);
 for(const query of ['?secret=UpUpDownDownLRLRBA','?v=c0001be&secret=UpUpDownDownLRLRBA','?secret=UpUpDownDownLRLRBA&v=c0001be']) assert.equal(runConfig(query).startingLives,99,query);
 assert.notEqual(runConfig('').bestScoreKey,runConfig('?secret=UpUpDownDownLRLRBA').bestScoreKey);
 assert.equal(runConfig('').bestScoreKey,'papergirl_houston_interrupted_best_v1');
});
test('99 lives use compact HUD and carry over, restart replenishes; normal starts with five',()=>{
 const sim=new Simulation();sim.start(99);assert.equal(sim.lives,99);assert.equal(formatLives(sim.lives),'♥ 99');sim.lives=98;sim.time=149.999;sim.tick(STEP,idle);assert.equal(sim.mode,"results");assert.equal(sim.lives,98);sim.start(99);assert.equal(sim.lives,99);sim.start();assert.equal(sim.lives,5);assert.equal(formatLives(sim.lives),'♥ ♥ ♥ ♥ ♥');assert.equal(formatLives(1),'♥ ♡ ♡ ♡ ♡');
});
