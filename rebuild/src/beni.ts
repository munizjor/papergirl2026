/** One entirely cosmetic scooter cameo, driven by the same active fixed-step
 * route clock. The NPC never enters simulation collision or scoring sets. */
import {HOUSTON_ROUTE,EDGE_PROPS,RAILROAD_CROSSINGS,protectedRoad} from "./extended-route.ts";
import {TRAIN_STOP_LEAD} from "./train.ts";
const ROAD=90,PLAYER=315;
type Stage="scheduled"|"entry"|"greeting"|"gap"|"reply"|"companion"|"exit"|"behind"|"rail-return"|"done";
type Speech="Hi paper girl!"|"Hi Beni!"|"♥";
export type BeniFrame="foot"|"push"|"glide"|"stopped";
export type BeniInput={progress:number;speed:number;viewTop:number;viewBottom:number;waitingRail:number|null;enabled:boolean;interrupted?:boolean;playerX?:number;trainPassing?:boolean};
export type BeniPose={x:number;y:number;world:number;speed:number;frame:BeniFrame;speech:Speech|null;speaker:"beni"|"paper"};
const toward=(x:number,target:number,amount:number)=>x+Math.max(-amount,Math.min(amount,target-x));
function sidewalkX(world:number){
 const t=world/ROAD;
 if(HOUSTON_ROUTE.hazards.some(h=>h.kind==="mailbox"&&Math.abs(h.at-t)<.75&&(h.x??[188,245,320,395,452][h.lane])>437))return 469;
 if(HOUSTON_ROUTE.subscribers.some(s=>s.side==="right"&&!s.setback&&Math.abs(s.at-t)<.85))return 467;
 if(HOUSTON_ROUTE.subscribers.some(s=>s.side==="right"&&s.setback&&Math.abs(s.at-t)<.8)||EDGE_PROPS.some(p=>p.solid&&p.x>=477&&p.x<=495&&Math.abs(p.at-t)<.55))return 447;
 return 459;
}
export class BeniCameo{
 status:Stage="scheduled";
 private active=0;private world=0;private x=459;private speed=0;
 private exitRate=45;private phaseElapsed=0;private deferred=0;private cycle=0;private fit=true;
 private stoppedRail:number|null=null;private previousRail:number|null=null;private firstRailDone=false;private heartShown=false;private heartTime=0;private afterRail=0;
 reset(){this.status="scheduled";this.exitRate=45;this.active=0;this.world=0;this.x=459;this.speed=0;this.phaseElapsed=0;this.deferred=0;this.cycle=0;this.fit=true;this.stoppedRail=null;this.previousRail=null;this.firstRailDone=false;this.heartShown=false;this.heartTime=0;this.afterRail=0;}
 cancel(){this.status="done";this.heartTime=0;this.stoppedRail=null;}
 interrupt(){this.heartTime=0;if(["entry","greeting","gap","reply","companion"].includes(this.status)&&!this.firstRailDone)this.enterStage("exit");}
 setSpeechFits(fits:boolean){this.fit=fits;}
 private enterStage(stage:Stage){if(stage==="exit")this.exitRate=Math.max(25,this.speed-45);this.status=stage;this.phaseElapsed=0;this.deferred=0;this.fit=true;}
 pose(progress:number):BeniPose|null{
  if(this.status==="scheduled"||this.status==="done")return null;
  const speech:Speech|null=this.heartTime>0?"♥":this.status==="greeting"?"Hi paper girl!":this.status==="reply"?"Hi Beni!":null;
  const cycle=this.cycle%.57,frame:BeniFrame=this.stoppedRail!==null||this.speed<3?"stopped":cycle<.12?"foot":cycle<.27?"push":"glide";
  return {x:this.x,y:PLAYER+progress-this.world,world:this.world,speed:this.speed,frame,speech,speaker:speech==="Hi Beni!"?"paper":"beni"};
 }
 step(dt:number,i:BeniInput){
  if(!i.enabled){this.cancel();return;}if(this.status==="done")return;
  const firstRail=RAILROAD_CROSSINGS[0].at;
  if(i.interrupted)this.interrupt();
  if(i.waitingRail===null)this.active+=dt;
  if(this.status==="scheduled"){
   if(this.active+1e-8<7||i.waitingRail!==null||i.interrupted)return;
   const world=i.progress-(i.viewBottom+35-PLAYER);
   // Entry can wait briefly for an authored rail/intersection opening.
   if(protectedRoad(world/ROAD)){if(this.active>12){this.world=world;this.x=sidewalkX(world);this.speed=Math.max(0,i.speed);this.enterStage("behind");}return;}
   this.world=world;this.x=sidewalkX(world);this.speed=Math.min(210,Math.max(65,i.speed+45));this.enterStage("entry");return;
  }
  const stop=i.waitingRail===null?null:(i.waitingRail-TRAIN_STOP_LEAD)*ROAD;
  // The same scooter drifts out after the early greeting, keeps traveling
  // offscreen, then catches up before the FIRST crossing. Never respawn or
  // re-greet. Even a boosted rider leaves 14 route seconds of approach.
  if(!this.firstRailDone&&(this.status==="behind"||this.status==="exit")&&(i.progress>=((firstRail-14)*ROAD)||i.waitingRail===firstRail))this.enterStage("rail-return");
  if(this.previousRail===firstRail&&i.waitingRail!==firstRail){
   this.firstRailDone=true;this.stoppedRail=null;this.heartTime=0;this.afterRail=1.5;this.cycle=.12;
   this.enterStage("companion");this.phaseElapsed=2;
  }else if(this.stoppedRail!==null&&i.waitingRail!==this.stoppedRail){
   this.stoppedRail=null;this.heartTime=0;this.afterRail=1.5;this.cycle=.12;
   if(this.status==="exit")this.enterStage("companion");
  }
  this.previousRail=i.waitingRail;
  // Pure test or skipped crossing: no later railroad cameo.
  if(!this.firstRailDone&&i.progress>(firstRail+1.5)*ROAD&&i.waitingRail===null){this.firstRailDone=true;if(["behind","rail-return"].includes(this.status))this.enterStage("exit");}
  if(this.heartTime>0&&this.fit)this.heartTime=Math.max(0,this.heartTime-dt);
  const desired=i.progress-(this.status==="behind"?i.viewBottom+90-PLAYER:20),diff=desired-this.world;
  const railApproach=stop!==null&&this.world<stop;
  const target=this.stoppedRail!==null?0:railApproach?Math.max(35,Math.min(170,(stop-this.world)*1.8)):
    this.status==="exit"&&this.afterRail<=0?45:Math.max(0,Math.min(210,i.speed+diff*1.35));
  this.speed=toward(this.speed,target,(this.status==="exit"?this.exitRate:155)*dt);
  let next=this.world+this.speed*dt;
  if(this.world<=i.progress)next=Math.min(next,i.progress);
  if(stop!==null&&this.world<=stop&&next>=stop){next=stop;this.speed=0;this.stoppedRail=i.waitingRail;}
  this.world=next;const nearbyRider=i.playerX!==undefined&&i.playerX>=437&&i.playerX<=480&&Math.abs(i.progress-this.world)<65;const walkX=nearbyRider?(i.playerX!<=459?469:447):sidewalkX(this.world);this.x=toward(this.x,walkX,62*dt);this.cycle+=dt*Math.max(.5,this.speed/90);
  const y=PLAYER+i.progress-this.world,visible=y>i.viewTop+32&&y<i.viewBottom-6;
  if(this.status==="entry"&&!i.interrupted&&visible&&Math.abs(y-PLAYER)<75)this.enterStage("greeting");
  if(this.status==="greeting"||this.status==="reply"){
   if(this.fit)this.phaseElapsed+=dt;else this.deferred+=dt;
   if(this.phaseElapsed+1e-8>=1.3||this.deferred>=.8)this.enterStage(this.status==="greeting"?"gap":"companion");
  }else if(this.status==="gap"){
   this.phaseElapsed+=dt;if(this.phaseElapsed+1e-8>=.2)this.enterStage("reply");
  }else if(this.status==="companion"&&this.stoppedRail===null&&i.waitingRail===null){
   this.phaseElapsed+=dt;if(this.afterRail>0)this.afterRail=Math.max(0,this.afterRail-dt);
   if(this.phaseElapsed+1e-8>=3.5&&this.afterRail<=0)this.enterStage("exit");
  }
  if(this.stoppedRail!==null&&visible&&i.waitingRail===this.stoppedRail&&i.trainPassing!==false&&!this.heartShown&&["companion","exit","rail-return","behind"].includes(this.status)){
   this.heartShown=true;this.heartTime=1.2;
  }
  if(this.status==="exit"&&this.stoppedRail===null&&y>i.viewBottom+55){if(this.firstRailDone)this.cancel();else this.enterStage("behind");}
 }
}

export type Rect={x:number;y:number;w:number;h:number};
const intersects=(a:Rect,b:Rect)=>a.x<b.x+b.w&&a.x+a.w>b.x&&a.y<b.y+b.h&&a.y+a.h>b.y;
export function chooseBubbleBox(anchor:{x:number;y:number},size:{w:number;h:number},safe:Rect,avoid:Rect[]):Rect|null{
 // Keep the bubble above the speaker with a short tail. Shift horizontally
 // or vertically only within a reasonable distance; omit optional speech if
 // it can't fit alongside a higher-priority gameplay cue.
 for(const dy of [5,10,21,36])for(const dx of [0,-size.w*.45,size.w*.45,-size.w*.8,size.w*.8]){
  const x=Math.max(safe.x,Math.min(safe.x+safe.w-size.w,anchor.x-size.w/2+dx));
  const y=anchor.y-size.h-dy,box={x,y,w:size.w,h:size.h};
  if(y<safe.y||y+size.h>safe.y+safe.h||anchor.x<x-10||anchor.x>x+size.w+10)continue;
  if(!avoid.some(r=>intersects(box,r)))return box;
 }
 return null;
}
