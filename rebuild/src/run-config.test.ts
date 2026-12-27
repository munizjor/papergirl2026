import assert from 'node:assert/strict';
import {test} from 'node:test';
import {runConfig,formatLives} from './run-config.ts';
import {Simulation,STEP} from './sim.ts';
const idle={left:false,right:false,throw:false,jump:false};
test('only exact case-sensitive secret query enables 99 starting lives',()=>{
 for(const query of ['', '?v=c0001be','?secret=UpUpDownDownLRLRB','?secret=upupdowndownlrlrba','?Secret=UpUpDownDownLRLRBA','?secret=UpUpDownDownLRLRBAx']) assert.equal(runConfig(query).startingLives,3,query);
 for(const query of ['?secret=UpUpDownDownLRLRBA','?v=c0001be&secret=UpUpDownDownLRLRBA','?secret=UpUpDownDownLRLRBA&v=c0001be']) assert.equal(runConfig(query).startingLives,99,query);
 assert.notEqual(runConfig('').bestScoreKey,runConfig('?secret=UpUpDownDownLRLRBA').bestScoreKey);
});
test('99 lives use compact HUD and carry over, restart replenishes; normal stays three',()=>{
 const sim=new Simulation();sim.start(99);assert.equal(sim.lives,99);assert.equal(formatLives(sim.lives),'♥ 99');sim.lives=98;sim.time=89.999;sim.tick(STEP,idle);assert.equal(sim.mode,'playing');for(let i=0;i<1800&&sim.mode==='playing';i++)sim.tick(STEP,idle);assert.equal(sim.mode,'story-stop');sim.tick(1.5,idle);sim.tick(4,idle);sim.tick(5,idle);assert.equal(sim.mode,'edition');sim.tick(2.5,idle);assert.equal(sim.edition,2);assert.equal(sim.lives,98);sim.start(99);assert.equal(sim.lives,99);sim.start();assert.equal(sim.lives,3);assert.equal(formatLives(sim.lives),'♥ ♥ ♥');assert.equal(formatLives(1),'♥ ♡ ♡');
});
