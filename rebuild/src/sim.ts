import {BeniCameo,type BeniObstacle} from "./beni.ts";
import {RecoveryTraffic,overlapsRailBed,FALL_SECONDS,DOWN_SECONDS,GETUP_SECONDS,RECOVERY_GRACE,type RecoveryPhase,type TrackEntry} from "./recovery-traffic.ts";
import {NORMAL_LIVES} from "./run-config.ts";
import {findRepairSpot,REPAIR_DELAY,REPAIR_MAX_DELAY,REPAIR_MAX_HEARTS} from "./repair-kit.ts";
import { oakRootOverlapsRider } from "./oaks.ts";
import { trafficPose, carOverlapsRider, storyTrafficClearance, SUV_WIDTH, SUV_LENGTH } from "./traffic.ts";
import { TRAIN_STOP_LEAD, distinctTrainConsists, trainPoses, trainCleared, type FreightKind } from "./train.ts";
import {LAMP_POLE_HIT_X,LAMP_POLE_HIT_Y} from "./lighting.ts";
import { HOUSTON_ROUTE, BUILDINGS, EDGE_PROPS, BUNDLE_PICKUP_HALF_WIDTH, BUNDLE_PICKUP_HALF_DEPTH, refillBundleY, type Subscriber, type Hazard, type RefillBundle, EDITION_HAZARDS, createEditionHazard, editionHazardPose, railroadCrossingY, RAILROAD_CROSSINGS, STARTING_PAPERS, PAPER_CAPACITY, REFILL_YIELD, STORY_MILESTONES, canopyObscures, protectedRoad, type EditionHazard, type EditionHazardKind } from "./extended-route.ts";
export const PLAYER_Y = 315,
  STEP = 1 / 60,
  ROAD_SPEED = 90,
  MIN_X = 28,
  MAX_X = 612;
export const WALK_LEFT = 188, WALK_RIGHT = 452;
export const DELIVERY_RANGE = 25;
export const BOOST_FACTOR=1.35, JUMP_DURATION=1.10, JUMP_APEX=58, JUMP_VISUAL_SCALE=.2, CAR_CLEARANCE=31;
export function deliveryX(t: Subscriber) {
  return t.setback ? (t.side === "left" ? WALK_LEFT : WALK_RIGHT) : (t.side === "left" ? 245 : 395);
}
export function isAnimal(h: Hazard) { return h.kind === "cat" || h.kind === "dog"; }
export function isSidewalk(x: number) { return (x >= 160 && x <= 203) || (x >= 437 && x <= 480); }
export type Mode = "title" | "playing" | "paused" | "results" | "edition" | "story-stop" | "story-arrest" | "story-arrival";
export interface Input {
  left: boolean;
  right: boolean;
  throw: boolean;
  jump: boolean;
  forward?: boolean;
}
export type Signal = {
  kind: "delivery" | "miss" | "crash" | "bundle" | "repair" | "throw" | "jump" | "edition" | "story" | "rail";
  text: string;
  side?: "left" | "right";
  target?: string;
};
type StoryVehicle={stage:"pace"|"horn"|"lights"|"stop";x:number;y:number;velocity:number};
export type StoryPose={visible:boolean;x:number;y:number;angle:number;stage:StoryVehicle["stage"]|null;light:"red"|"blue"|null};
export class Simulation {
  mode: Mode = "title";
  time = 0;
  elapsedReal=0;
  speedFactor=1;
  x = 320;
  papers = STARTING_PAPERS;
  lives = NORMAL_LIVES;
  score = 0;
  delivered = new Set<string>();
  missed = new Set<string>();
  hit = new Set<string>();
  clearedCars = new Set<string>();
  collected = new Set<number>();
  repairKit:RefillBundle|null=null;
  readonly beni=new BeniCameo();
  recoveryPhase:RecoveryPhase|null=null;
  private recoveryPhaseElapsed=0;
  recoveryClock=0;
  private railTrafficClock=0;
  private railPreclear=false;
  droppedPapers:{at:number;x:number;born:number}[]=[];
  private recoveryTraffic=new RecoveryTraffic();
  get clockTime(){return this.time+this.recoveryClock;}
  private get motionTime(){return this.clockTime+this.railTrafficClock;}
  repairUsed=false;
  private repairElapsed:number|null=null;
  jump = 0;
  invuln = 0;
  reload = 0;
  reason = "";
  signals: Signal[] = [];
  animalX = new Map<string, number>();
  edition=1;
  totalDelivered=0;
  storyStageElapsed=0;
  private storyQueue: ("pace"|"horn"|"lights")[]=[];
  private warning: StoryVehicle | null=null;
  private convoy: StoryVehicle[]=[];
  private warningPhase: "approach"|"pace"|"leave"="approach";
  private warningHold=0;
  private formationHold=0;
  private finalRequested=false;
  private terminalLatched=false;
  private finalApproachElapsed=0;
  private attemptIndex=-1;
  private viewTop=-400;
  private viewBottom=580;
  private storyFired=new Set<number>();
  private order:EditionHazardKind[]=[...EDITION_HAZARDS];
  private rng:()=>number;
  private railCars:FreightKind[]=[];
  private railElapsed=0;
  private railCleared=new Set<number>();
  private railConsists:FreightKind[][]=[];
  private activeRail:EditionHazard|null=null;
  railWaiting=false;
  constructor(rng:()=>number=Math.random){this.rng=rng;}
  get editionHazard(){return createEditionHazard(this.order[Math.max(0,this.attemptIndex)%EDITION_HAZARDS.length]);}
  get railroadWarning(){return this.activeRail??RAILROAD_CROSSINGS.find(h=>!this.railCleared.has(h.at)&&this.time>=h.warningAt&&this.time<=h.at);}
  get completedCrossings(){return this.railCleared.size;}
  trainPoses(){return this.railWaiting&&!this.railPreclear&&this.activeRail?trainPoses(this.railCars,this.railElapsed,railroadCrossingY(this.activeRail,this.time)):[];}
  trafficCarPose(h:Hazard,time=this.time){
    const motion=time+this.recoveryClock+this.railTrafficClock;
    return this.recoveryTraffic.shifted(h.id,trafficPose(h,time,this.recoveryTraffic.phase(h.id,motion)));
  }
  private specialRaw(time=this.time,motion=time+this.recoveryClock+this.railTrafficClock){
    const h=this.editionHazard,phase=this.recoveryTraffic.phase("edition-hazard",motion);
    const p=editionHazardPose(h,phase);
    return {...p,y:p.y-(phase-time)*ROAD_SPEED};
  }
  editionPose(){
    const h=this.editionHazard,pose=h.kind==="train"?editionHazardPose(h,this.time):this.specialRaw();
    if(h.kind!=="train"){
      const p=this.recoveryTraffic.shifted("edition-hazard",{...pose,angle:pose.angle*180/Math.PI});
      return {...pose,x:p.x,angle:p.angle*Math.PI/180};
    }
    const engine=this.trainPoses()[0];
    return {...pose,x:engine?.x??pose.x,y:engine?.y??pose.y,visible:!!engine,warning:!!this.railroadWarning};
  }
  private moveTraffic(dt:number,blocked:number|null,railY:number|null=null,railRiderX:number|null=null){
    // No allocation or geometry changes on the untouched clean route.
    if(dt<=0)return;
    const entries:TrackEntry[]=HOUSTON_ROUTE.hazards.filter(h=>h.kind==="car").map(h=>({
      id:h.id,canSteer:!h.movement,pose:(phase)=>trafficPose(h,this.time,phase)
    }));
    const h=this.editionHazard;
    if(h.kind!=="train"&&this.specialRaw().visible&&!["ufo","birds","plane","helicopter","balloon"].includes(h.kind)){
      entries.push({id:"edition-hazard",canSteer:true,pose:(phase)=>{
        const p=editionHazardPose(h,phase);return {...p,y:p.y-(phase-this.time)*ROAD_SPEED,angle:p.angle*180/Math.PI,halfWidth:h.halfWidth,halfDepth:h.halfDepth};
      }});
    }
    this.recoveryTraffic.step(entries,this.motionTime,dt,blocked,railY,[this.warning,...this.convoy].filter((v):v is StoryVehicle=>!!v&&v.y>this.viewTop-180&&v.y<this.viewBottom+220),railRiderX);
  }
  start(startingLives=NORMAL_LIVES) {
    // Each attempt begins the same authored route. Rotate the existing surprise
    // obstacle between attempts, not between in-run editions.
    const previous=this.editionHazard.kind;this.attemptIndex++;
    if(this.attemptIndex>0&&this.attemptIndex%EDITION_HAZARDS.length===0){
      this.order=[...EDITION_HAZARDS];
      for(let i=this.order.length-1;i>0;i--){const j=Math.max(0,Math.min(i,Math.floor(this.rng()*(i+1))));[this.order[i],this.order[j]]=[this.order[j],this.order[i]];}
      if(this.order[0]===previous)[this.order[0],this.order[1]]=[this.order[1],this.order[0]];
    }
    this.edition=1;this.totalDelivered=0;this.elapsedReal=0;this.lives=startingLives===99?99:NORMAL_LIVES;this.score=0;
    this.resetRoute();
  }
  /** Coordinates remain in the shared scrolling game world; spawn and retire beyond the actual camera. */
  setStoryViewport(top:number,bottom:number){
    if(Number.isFinite(top)&&Number.isFinite(bottom)&&bottom>top){this.viewTop=top;this.viewBottom=bottom;}
  }
  get storyApproaching(){return this.finalRequested&&(this.mode==="playing"||this.mode==="paused");}
  storyPoses():StoryPose[]{
    if(!["playing","paused","story-stop"].includes(this.mode))return [];
    return [this.warning,...this.convoy].filter((v):v is StoryVehicle=>!!v).map(v=>({
      visible:true,x:v.x,y:v.y,angle:0,stage:v.stage,
      light:(v.stage==="lights"||v.stage==="stop")?(Math.floor(this.elapsedReal*3)%2?"red":"blue"):null
    }));
  }
  storyPose():StoryPose{return this.storyPoses()[0]??{visible:false,x:320,y:this.viewBottom+60,angle:0,stage:null,light:null};}
  private spawnStoryVehicle(stage:StoryVehicle["stage"],y=this.viewBottom+70):StoryVehicle{
    // Spawn outside the viewport and behind a vehicle already occupying that space.
    for(let pass=0;pass<4;pass++){
      for(const h of HOUSTON_ROUTE.hazards){
        if(h.kind!=="car")continue;
        const p=this.trafficCarPose(h),{hw,hd}=storyTrafficClearance(p);
        if(Math.abs(p.x-320)<hw&&Math.abs(p.y-y)<hd+15)y=p.y+hd+15;
      }
      const h=this.editionHazard,p=this.editionPose();
      if(p.visible&&Math.abs(p.x-320)<h.halfWidth+SUV_WIDTH/2&&Math.abs(p.y-y)<h.halfDepth+SUV_LENGTH/2+15)y=p.y+h.halfDepth+SUV_LENGTH/2+15;
    }
    return {stage,x:320,y,velocity:0};
  }
  private beginWarning(){
    if(this.terminalLatched||protectedRoad(this.time)||this.railWaiting||this.warning||this.recoveryPhase)return;
    const stage=this.storyQueue.shift();
    this.warning=stage?this.spawnStoryVehicle(stage):null;this.warningPhase="approach";this.warningHold=0;
    if(stage)this.signals.push({kind:"story",text:stage==="horn"?"SUV HORN!":stage==="lights"?"SUV LIGHTS!":"SUV APPROACHING"});
  }
  private beginStoryStop(){
    if(this.finalRequested||protectedRoad(this.time)||this.railWaiting)return;
    this.finalRequested=true;this.storyQueue=[];this.formationHold=0;this.finalApproachElapsed=0;
    // Reuse a warning that has not passed the lead position. Otherwise let it leave the screen naturally.
    if(this.warning&&this.warning.y>=PLAYER_Y-100&&this.warning.y<=this.viewBottom+120){const lead=this.warning;lead.stage="stop";this.warning=null;this.spawnConvoy(lead);}
    else if(this.warning&&this.warning.y>=this.viewTop-72&&this.warning.y<this.viewBottom+120)this.warningPhase="leave";
    else {this.warning=null;this.spawnConvoy();}
    this.signals.push({kind:"story",text:"SUVS APPROACHING"});
  }
  private spawnConvoy(lead=this.spawnStoryVehicle("stop")){
    const rear=this.spawnStoryVehicle("stop",Math.max(this.viewBottom+70,lead.y+145));
    this.convoy=[lead,rear];
  }
  /** Follow the center of the road, braking/yielding for crossing/turning traffic instead of teleporting. */
  private driveStory(v:StoryVehicle,target:number,dt:number,maxSpeed:number,minY=-Infinity,maxY=Infinity){
    const difference=target-v.y,speed=Math.max(-maxSpeed,Math.min(110,difference/dt));
    const desired=v.velocity+Math.max(-550*dt,Math.min(550*dt,speed-v.velocity));
    const options=[desired,speed,speed*.5,0,90,160,220,-maxSpeed,-maxSpeed*.5];
    const clearance=(y:number,t:number)=>{
      let min=Infinity;
      if(this.recoveryPhase){
        const blockedX=this.x-11,blockedY=PLAYER_Y-11;
        min=Math.min(min,Math.max(Math.abs(v.x-blockedX)-35-SUV_WIDTH/2,Math.abs(y-blockedY)-24-SUV_LENGTH/2));
      }
      if(this.railroadWarning&&v.stage!=="stop"&&v.y>=PLAYER_Y&&y<v.y){
        min=Math.min(min,Math.max(Math.abs(v.x-this.x)-SUV_WIDTH/2-10,y-PLAYER_Y-SUV_LENGTH/2-16));
      }
      for(const h of HOUSTON_ROUTE.hazards){
        if(h.kind!=="car")continue;
        const p=this.trafficCarPose(h,t),{hw,hd}=storyTrafficClearance(p);
        min=Math.min(min,Math.max(Math.abs(p.x-v.x)-hw,Math.abs(p.y-y)-hd));
      }
      const special=this.editionHazard,sp=editionHazardPose(special,t);
      if(special.kind!=="train"&&sp.visible)min=Math.min(min,Math.max(Math.abs(sp.x-v.x)-special.halfWidth-SUV_WIDTH/2,Math.abs(sp.y-y)-special.halfDepth-SUV_LENGTH/2));
      return min;
    };
    const projectedY=(candidate:number,seconds:number)=>{
      let y=v.y+candidate*seconds;
      if(difference<0&&y<target)y=target;
      if(difference>0&&y>target)y=target;
      return Math.max(minY,Math.min(maxY,y));
    };
    let chosen=0,best=-Infinity,emergency=0,emergencyGap=-Infinity;
    for(const candidate of options){
      const next=projectedY(candidate,dt);
      const immediate=clearance(next,this.time), t1=Math.min(HOUSTON_ROUTE.duration,this.time+.28*this.speedFactor),
        later=clearance(projectedY(candidate,.28),t1);
      const quality=Math.min(immediate,later);
      if(immediate>emergencyGap){emergencyGap=immediate;emergency=candidate;}
      if(immediate>=(v.stage==="stop"?4:1)&&quality>=(v.stage==="stop"?4:2)){chosen=candidate;best=quality;break;}
      if(quality>best&&immediate>=(v.stage==="stop"?4:0)){best=quality;chosen=candidate;}
    }
    const y=projectedY(best===-Infinity?emergency:chosen,dt);
    // An approaching crossing car may otherwise box the stationary SUV in; keep it visibly yielding.
    v.velocity=(y-v.y)/dt;v.y=y;
  }
  private stepStory(dt:number){
    if(this.terminalLatched&&!this.finalRequested&&!protectedRoad(this.time))this.beginStoryStop();
    if(!this.warning&&!this.finalRequested&&!this.terminalLatched&&this.storyQueue.length)this.beginWarning();
    if(this.finalRequested){
      this.finalApproachElapsed+=dt;
      if(this.finalApproachElapsed>=12){this.storyStageElapsed=0;this.mode="story-stop";this.speedFactor=1;this.jump=0;this.signals.push({kind:"story",text:"ROADSIDE STOP"});return;}
    }
    if(this.warning){
      const w=this.warning;
      const target=this.warningPhase==="leave"?this.viewTop-72:PLAYER_Y-3;
      this.driveStory(w,target,dt,this.warningPhase==="leave"?410:340);
      if(this.warningPhase==="approach"&&Math.abs(w.y-target)<2){this.warningPhase="pace";this.warningHold=0;}
      else if(this.warningPhase==="pace"){this.warningHold+=dt;if(this.warningHold>=.7)this.warningPhase="leave";}
      if(this.warningPhase==="leave"&&w.y<=this.viewTop-65){
        this.warning=null;
        if(this.finalRequested)this.spawnConvoy();else this.beginWarning();
      }
    }
    if(this.convoy.length===2){
      const [front,rear]=this.convoy, frontTarget=PLAYER_Y-100,rearTarget=PLAYER_Y+88;
      this.driveStory(front,frontTarget,dt,400,-Infinity,rear.y-110);
      this.driveStory(rear,Math.max(rearTarget,front.y+125),dt,380,front.y+110);
      if(Math.abs(front.y-frontTarget)<2&&Math.abs(rear.y-rearTarget)<2)this.formationHold+=dt;
      else this.formationHold=0;
      if(this.formationHold>=.65||this.finalApproachElapsed>=12){
        this.storyStageElapsed=0;this.mode="story-stop";this.speedFactor=1;this.jump=0;
        this.signals.push({kind:"story",text:"ROADSIDE STOP"});
      }
    }
  }
  private checkStory(){
    if(this.terminalLatched)return;
    const count=this.delivered.size;
    if(this.storyFired.has(count))return;
    if(count>=STORY_MILESTONES.stop){
      this.storyFired.add(STORY_MILESTONES.stop);this.terminalLatched=true;this.beni.cancel();this.repairElapsed=null;this.repairKit=null;this.storyQueue=[];
      this.beginStoryStop();return;
    }
    const cue=count===STORY_MILESTONES.pace?"pace":count===STORY_MILESTONES.horn?"horn":count===STORY_MILESTONES.lights?"lights":null;
    if(cue){this.storyFired.add(count);this.storyQueue.push(cue);if(!this.warning)this.beginWarning();}
  }
  private resetRoute() {
    this.warning=null;this.convoy=[];this.finalRequested=false;this.terminalLatched=false;this.finalApproachElapsed=0;this.formationHold=0;this.warningHold=0;this.storyQueue=[];this.storyStageElapsed=0;this.storyFired.clear();
    this.mode = "playing";
    this.railWaiting=false;this.railCleared.clear();this.activeRail=null;this.railElapsed=0;this.railCars=[];
    this.railConsists=distinctTrainConsists(this.rng);
    this.time = 0;
    this.speedFactor=1;
    this.x = 320;
    this.papers = STARTING_PAPERS;
    this.delivered.clear();
    this.missed.clear();
    this.hit.clear();
    this.clearedCars.clear();
    this.animalX.clear();
    this.collected.clear();
    this.repairKit=null;this.repairUsed=false;this.repairElapsed=null;
    this.recoveryPhase=null;this.recoveryPhaseElapsed=0;this.recoveryClock=0;this.railTrafficClock=0;this.railPreclear=false;this.droppedPapers=[];this.recoveryTraffic.reset();this.beni.reset();
    this.jump = 0;
    this.invuln = 0;
    this.reload = 0;
    this.reason = "";
    this.signals = [];
  }
  pause() {
    if (this.mode === "playing") this.mode = "paused";
    else if (this.mode === "paused") this.mode = "playing";
  }
  finish(reason: string) {
    this.repairKit=null;this.repairElapsed=null;this.recoveryPhase=null;this.beni.cancel();
    this.mode = "results";
    this.reason = reason;
  }
  side(): "left" | "right" | null {
    return this.x <= 276 ? "left" : this.x >= 364 ? "right" : null;
  }
  available(): Subscriber | undefined {
    if(this.terminalLatched)return undefined;
    return HOUSTON_ROUTE.subscribers.find(
      (t) =>
        !this.delivered.has(t.id) &&
        !this.missed.has(t.id) &&
        Math.abs(t.at - this.time) <= 1.1,
    );
  }
  y(at: number) {
    return PLAYER_Y + (this.time - at) * ROAD_SPEED;
  }
  canDeliver(t: Subscriber) {
    return Math.abs(this.x - deliveryX(t)) <= DELIVERY_RANGE &&
      (t.setback ? isSidewalk(this.x) : !isSidewalk(this.x));
  }
  hazardBaseX(h: Hazard) {
    return h.x ?? [WALK_LEFT, 245, 320, 395, WALK_RIGHT][h.lane];
  }
  hazardX(h: Hazard) {
    return h.kind === "car" ? this.trafficCarPose(h).x : this.animalX.get(h.id) ?? this.hazardBaseX(h);
  }
  hazardY(h: Hazard) {
    if (h.kind === "car") return this.trafficCarPose(h).y;
    const speed = ROAD_SPEED;
    if (isAnimal(h)) {
      const k = this.time - h.at;
      // Animals approach from ahead, match the rider briefly, then fall behind.
      return PLAYER_Y + (k < -0.7 ? (k + 0.7) * ROAD_SPEED - 19 :
        k < 0.9 ? -19 + (k + 0.7) * 13 : 2 + (k - 0.9) * 110);
    }
    return PLAYER_Y + (this.time - h.at) * speed;
  }
  chasing(h: Hazard) {
    return isAnimal(h) && this.time >= h.at - 0.7 && this.time <= h.at + 0.9;
  }
  jumpHeight(){ return this.jump>0 ? Math.sin(Math.PI*(1-this.jump/JUMP_DURATION))*JUMP_APEX : 0; }
  // Keep the existing arcade clearance window (including timed car dodges)
  // while drawing the much smaller, more believable bicycle hop.
  jumpVisualHeight(){return this.jumpHeight()*JUMP_VISUAL_SCALE;}
  /** Fixed-size substeps retain encounters at boosted speed even if a render supplies a larger delta. */
  tick(dt:number,input:Input){
    if(!Number.isFinite(dt)||dt<=0)return;
    if(this.mode==="story-stop"||this.mode==="story-arrest"||this.mode==="story-arrival"){
      const duration=this.mode==="story-stop"?1.5:this.mode==="story-arrest"?4:5;
      this.storyStageElapsed=Math.min(duration,this.storyStageElapsed+dt);
      if(this.storyStageElapsed>=duration-1e-9){
        this.storyStageElapsed=0;
        if(this.mode==="story-stop")this.mode="story-arrest";
        else if(this.mode==="story-arrest")this.mode="story-arrival";
        else this.finish("ROUTE INTERRUPTED");
      }
      return;
    }
    if(this.mode!=="playing")return;
    let remaining=dt,first=true;
    while(remaining>1e-9&&this.mode==="playing"){
      const step=Math.min(STEP,remaining);
      this.stepTick(step,first?input:{...input,throw:false,jump:false});
      this.beni.step(step,{progress:this.time*ROAD_SPEED,speed:this.railWaiting?0:this.speedFactor*ROAD_SPEED,viewTop:this.viewTop,viewBottom:this.viewBottom,waitingRail:this.activeRail?.at??null,trainPassing:this.railWaiting&&!this.railPreclear,playerX:this.x,obstacles:this.beniObstacles(),enabled:this.mode==="playing"&&!this.terminalLatched,interrupted:!!this.recoveryPhase});
      remaining-=step;first=false;
    }
  }
  private stepTick(dt: number, input: Input) {
    if(this.recoveryPhase){this.stepRecovery(dt);return;}
    if(this.railWaiting){
      this.elapsedReal+=dt;this.railTrafficClock+=dt;
      const rail=this.activeRail!,railY=railroadCrossingY(rail,this.time);
      this.moveTraffic(dt,null,railY,this.x);
      if(this.railPreclear){
        // Narrative traffic already on the ballast must finish crossing too.
        for(const v of [this.warning,...this.convoy])if(v&&overlapsRailBed({x:v.x,y:v.y,angle:0,halfWidth:SUV_WIDTH/2,halfDepth:SUV_LENGTH/2},railY))v.y-=140*dt;
        if(!this.railIsClear(railY))return;
        this.railPreclear=false;
      }
      this.railElapsed+=dt;
      if(trainCleared(this.railCars,this.railElapsed)){
        this.railWaiting=false;this.speedFactor=1;
        if(this.activeRail)this.railCleared.add(this.activeRail.at);this.activeRail=null;
        this.signals.push({kind:"rail",text:"TRACKS CLEAR! KEEP RIDING"});
      }
      return;
    }
    const target=input.forward?BOOST_FACTOR:1;
    const rate=input.forward?1.05:1.55;
    const previous=this.speedFactor;
    this.speedFactor=target>previous?Math.min(target,previous+rate*dt):Math.max(target,previous-rate*dt);
    this.elapsedReal+=dt;
    const nextTime=Math.min(HOUSTON_ROUTE.duration,this.time+dt*(previous+this.speedFactor)*.5);
    const rail=RAILROAD_CROSSINGS.find(h=>!this.railCleared.has(h.at)&&this.time<h.at-TRAIN_STOP_LEAD&&nextTime>=h.at-TRAIN_STOP_LEAD);
    if(rail){
      this.time=rail.at-TRAIN_STOP_LEAD;this.activeRail=rail;this.railWaiting=true;this.railElapsed=0;this.speedFactor=0;this.jump=0;
      this.railCars=this.railConsists[RAILROAD_CROSSINGS.indexOf(rail)];
      this.railPreclear=!this.railIsClear(railroadCrossingY(rail,this.time));
      this.signals.push({kind:"rail",text:"TRAIN CROSSING — WAIT"});
      return;
    }
    const advance=nextTime-this.time;this.time=nextTime;
    const gate=this.railroadWarning;this.moveTraffic(advance,null,gate?railroadCrossingY(gate,this.time):null,gate?this.x:null);
    this.invuln = Math.max(0, this.invuln - dt);
    this.reload = Math.max(0, this.reload - dt);
    this.jump = Math.max(0, this.jump - dt);
    const onCrossStreet=HOUSTON_ROUTE.intersections.some(j=>Math.abs(this.time-j.at)*ROAD_SPEED<58);
    this.x = Math.max(
      MIN_X,
      Math.min(
        MAX_X,
        this.x + ((input.right ? 1 : 0) - (input.left ? 1 : 0)) * (onCrossStreet ? 185 : isSidewalk(this.x) ? 150 : this.x<160 || this.x>480 ? 130 : 185) * dt,
      ),
    );
    this.updateRepair(dt);
    if (input.jump && this.jump === 0) {
      this.jump = JUMP_DURATION;
      this.signals.push({ kind: "jump", text: "JUMP!" });
    }
    if (input.throw && this.reload === 0 && !this.terminalLatched) {
      if (this.papers <= 0) {
        this.signals.push({ kind: "miss", text: "OUT OF PAPERS" });
        this.reload = 0.25;
      } else {
        this.reload = 0.35;
        const side = this.side(),
          target = this.available();
        this.papers--;
        this.signals.push({
          kind: "throw",
          text: "",
          side: side ?? "left",
          target: target && this.canDeliver(target) ? target.id : undefined,
        });
        if (target && this.canDeliver(target)) {
          this.delivered.add(target.id);
          this.totalDelivered++;
          this.score += 100;
          this.signals.push({
            kind: "delivery",
            text: "+100  DELIVERED!",
            side: target.side,
            target: target.id,
          });
          this.checkStory();
        } else {
          this.signals.push({
            kind: "miss",
            text: target ? (target.setback ? "RIDE ON THE SIDEWALK" : "MOVE TO THE MARKED ROAD LANE") : "WAIT FOR THE MAILBOX",
          });
        }
      }
    }
    for (const t of HOUSTON_ROUTE.subscribers) {
      if (
        this.time > t.at + 1.1 &&
        !this.delivered.has(t.id) &&
        !this.missed.has(t.id)
      ) {
        this.missed.add(t.id);
        this.signals.push({ kind: "miss", text: "MISSED SUBSCRIBER" });
      }
    }
    for (const h of HOUSTON_ROUTE.hazards) {
      if (isAnimal(h)) {
        const home = this.hazardBaseX(h), x = this.hazardX(h);
        const goal = this.chasing(h) && !this.hit.has(h.id)
          ? Math.max(home - 105, Math.min(home + 105, this.x))
          : home;
        const step = (h.kind === "dog" ? 73 : 92) * dt;
        this.animalX.set(h.id, x + Math.max(-step, Math.min(step, goal - x)));
      }
      if (this.hit.has(h.id)||this.clearedCars.has(h.id)) continue;
      const overlaps=h.kind === "car" ? carOverlapsRider(this.trafficCarPose(h),this.x)&&!canopyObscures(this.x,-this.time*ROAD_SPEED,9,15) :
         h.kind==="tree" ? oakRootOverlapsRider(h.id,this.hazardX(h),this.hazardY(h),this.edition,this.x,PLAYER_Y)&&!canopyObscures(this.x,-this.time*ROAD_SPEED,9,15,h.id) :
         (isAnimal(h) ? this.chasing(h) : Math.abs(this.hazardY(h) - PLAYER_Y) < 15) &&
         Math.abs(this.x - this.hazardX(h)) < (isAnimal(h) ? 20 : 19);
      if(!overlaps)continue;
      const altitude=this.jumpHeight();
      if(h.kind==="car"&&altitude>=CAR_CLEARANCE){
        // Arcade vault: once the bicycle visibly clears the roof, resolve this car's
        // single encounter. A slowly moving car cannot then hit the landing rider again.
        this.clearedCars.add(h.id);
        this.signals.push({kind:"jump",text:"JUMP CLEAR!"});
        continue;
      }
      const tall = h.kind === "car" || h.kind === "tree" || h.kind === "mailbox";
      if ((tall || altitude < 15) && this.invuln === 0&&!this.terminalLatched) {
        this.hit.add(h.id);
        this.beginRecovery(isAnimal(h)?"STARTLED":"BUMP");return;
      }
    }
    // Only moving warning SUVs collide. The terminal two-SUV narrative
    // formation is intentionally scripted and cannot interrupt its own ending.
    if(this.warning&&!this.terminalLatched){
      const w=this.warning,id="story-suv-"+w.stage;
      if(!this.hit.has(id)&&!this.clearedCars.has(id)&&carOverlapsRider({x:w.x,y:w.y,angle:0,halfWidth:SUV_WIDTH/2+7,halfDepth:SUV_LENGTH/2+6},this.x)&&!canopyObscures(this.x,-this.time*ROAD_SPEED,9,15)){
        if(this.jumpHeight()>=CAR_CLEARANCE){this.clearedCars.add(id);this.signals.push({kind:"jump",text:"JUMP CLEAR"});}
        else if(this.invuln===0){this.hit.add(id);this.beginRecovery("WATCH OUT SUV");return;}
      }
    }
    const special=this.editionHazard, pose=this.editionPose(), id="edition-hazard";
    if(special.kind!=="train"&&pose.visible&&!this.hit.has(id)&&!this.clearedCars.has(id)&&
       Math.abs(this.x-pose.x)<special.halfWidth+10&&
       Math.abs(PLAYER_Y-pose.y)<special.halfDepth+10&&
       (pose.altitude>0||!canopyObscures(this.x,-this.time*ROAD_SPEED,9,15))){
      if(this.jumpHeight()>=special.clearance){
        this.clearedCars.add(id);this.signals.push({kind:"jump",text:"JUMP CLEAR!"});
      }else if(this.invuln===0&&!this.terminalLatched){
        this.hit.add(id);this.beginRecovery("WATCH OUT "+special.name);return;
      }
    }
    // Buildings/props are static world geometry, shared with the renderer.
    if (this.invuln === 0&&!this.terminalLatched) {
      const building = BUILDINGS.find(b => !this.hit.has(b.id) && !canopyObscures(this.x,-this.time*ROAD_SPEED,9,15) &&
        Math.abs(this.x-b.x) < (b.halfWidth ?? 36*b.scale)+10 &&
        Math.abs(this.y(b.at)-PLAYER_Y-9) < (b.halfDepth ?? 20*b.scale)+8);
      const prop = EDGE_PROPS.find(p => p.solid && !this.hit.has(p.id) &&
        (p.kind==="tree" ? oakRootOverlapsRider(p.id,p.x,this.y(p.at),this.edition,this.x,PLAYER_Y)&&!canopyObscures(this.x,-this.time*ROAD_SPEED,9,15,p.id) :
        Math.abs(this.x-p.x) < (p.kind==="streetlamp"?LAMP_POLE_HIT_X:18) &&
        Math.abs(this.y(p.at)-PLAYER_Y) < (p.kind==="streetlamp"?LAMP_POLE_HIT_Y:17)));
      if (building || prop) {
        this.hit.add((building ?? prop)!.id);
        this.beginRecovery(building?"WATCH THE BUILDING":"WATCH THE YARD");return;
      }
    }
    // The visible folded stack and its collect zone share the exact same
    // sidewalk anchor. A nearby street rider cannot collect it.
    for (const [i, b] of HOUSTON_ROUTE.bundles.entries()) {
      if (!this.collected.has(i) && isSidewalk(this.x) &&
        Math.abs(refillBundleY(b,this.time)-PLAYER_Y)<=BUNDLE_PICKUP_HALF_DEPTH &&
        Math.abs(this.x-b.x)<=BUNDLE_PICKUP_HALF_WIDTH) {
        this.collected.add(i);
        this.papers = Math.min(PAPER_CAPACITY, this.papers + REFILL_YIELD);
        this.signals.push({ kind:"bundle", text:"+3 PAPERS" });
      }
    }
    if(this.clockTime>=HOUSTON_ROUTE.duration&&!this.terminalLatched){this.finish("TIME EXPIRED");return;}
    if(this.mode==="playing")this.stepStory(dt);
  }
  private beginRecovery(text:string){
    this.lives--;this.beni.interrupt();this.armRepair();this.recoveryPhase="fall";this.recoveryPhaseElapsed=0;
    this.jump=0;this.speedFactor=0;this.invuln=FALL_SECONDS+DOWN_SECONDS+GETUP_SECONDS+RECOVERY_GRACE;
    if(this.papers>0){this.papers--;this.droppedPapers.push({at:this.time,x:this.x,born:this.elapsedReal});}
    this.signals.push({kind:"crash",text});
  }
  private stepRecovery(dt:number){
    this.elapsedReal+=dt;this.recoveryClock+=dt;this.speedFactor=0;this.jump=0;
    const gate=this.railroadWarning;this.moveTraffic(dt,this.x,gate?railroadCrossingY(gate,this.time):null);
    // Scripted warning vehicles also move when safe and yield to the downed
    // bike. Animals (if enabled) retreat instead of pursuing a fallen rider.
    if(this.warning)this.stepStory(dt);
    for(const h of HOUSTON_ROUTE.hazards.filter(isAnimal)){const home=this.hazardBaseX(h),x=this.hazardX(h);this.animalX.set(h.id,x+Math.max(-70*dt,Math.min(70*dt,home-x)));}
    this.updateRepair(dt,false);
    this.recoveryPhaseElapsed+=dt;
    const duration=this.recoveryPhase==="fall"?FALL_SECONDS:this.recoveryPhase==="down"?DOWN_SECONDS:GETUP_SECONDS;
    if(this.recoveryPhaseElapsed+1e-9<duration)return;
    this.recoveryPhaseElapsed=0;
    if(this.recoveryPhase==="fall"){this.recoveryPhase="down";return;}
    if(this.recoveryPhase==="down"){
      if(this.lives<=0){this.finish("BIKE DOWN");return;}
      this.recoveryPhase="getup";return;
    }
    this.recoveryPhase=null;this.speedFactor=1;this.invuln=RECOVERY_GRACE;
    if(this.clockTime>=HOUSTON_ROUTE.duration){this.finish("TIME EXPIRED");return;}
  }
  beniObstacles():BeniObstacle[]{
    const beni=this.beni.pose(this.time*ROAD_SPEED);if(!beni)return [];
    const result:BeniObstacle[]=[];
    for(const h of HOUSTON_ROUTE.hazards){
      if(h.kind!=="car")continue;
      const p=this.trafficCarPose(h),world=this.time*ROAD_SPEED+PLAYER_Y-p.y;
      if(Math.abs(world-beni.world)>310)continue;
      const future=this.trafficCarPose(h,this.time+1.5),a=p.angle*Math.PI/180;
      const w=p.halfWidth??36,d=p.halfDepth??44;
      result.push({x:p.x,world,halfWidth:Math.abs(Math.cos(a))*w+Math.abs(Math.sin(a))*d,
        halfDepth:Math.abs(Math.sin(a))*w+Math.abs(Math.cos(a))*d,futureX:future.x,futureWorld:(this.time+1.5)*ROAD_SPEED+PLAYER_Y-future.y});
    }
    for(const p of this.storyPoses()){
      const world=this.time*ROAD_SPEED+PLAYER_Y-p.y;
      if(Math.abs(world-beni.world)<310)result.push({x:p.x,world,halfWidth:SUV_WIDTH/2,halfDepth:SUV_LENGTH/2});
    }
    const special=this.editionPose();
    if(special.visible&&this.editionHazard.kind!=="train"&&special.altitude<1)result.push({x:special.x,world:this.time*ROAD_SPEED+PLAYER_Y-special.y,halfWidth:this.editionHazard.halfWidth,halfDepth:this.editionHazard.halfDepth});
    return result;
  }
  private railIsClear(y:number){
    if(HOUSTON_ROUTE.hazards.some(h=>h.kind==="car"&&overlapsRailBed(this.trafficCarPose(h),y)))return false;
    if([this.warning,...this.convoy].some(v=>v&&overlapsRailBed({x:v.x,y:v.y,angle:0,halfWidth:SUV_WIDTH/2,halfDepth:SUV_LENGTH/2},y)))return false;
    return true;
  }
  private armRepair(){
    if(!this.repairUsed&&this.repairElapsed===null&&this.lives>0&&this.lives<REPAIR_MAX_HEARTS&&!this.terminalLatched)this.repairElapsed=0;
    if(this.lives<=0){this.repairElapsed=null;this.repairKit=null;}
  }
  private updateRepair(dt:number,allowCollect=true){
    if(this.terminalLatched||this.lives<=0||this.lives>=REPAIR_MAX_HEARTS){
      this.repairElapsed=null;this.repairKit=null;return;
    }
    if(this.repairKit){
      const k=this.repairKit,y=refillBundleY(k,this.time);
      if(allowCollect&&isSidewalk(this.x)&&Math.abs(this.x-k.x)<=BUNDLE_PICKUP_HALF_WIDTH&&Math.abs(y-PLAYER_Y)<=BUNDLE_PICKUP_HALF_DEPTH){
        this.lives=Math.min(REPAIR_MAX_HEARTS,this.lives+1);this.repairKit=null;
        this.signals.push({kind:"repair",text:"BIKE REPAIRED +1"});
      }else if(y>PLAYER_Y+BUNDLE_PICKUP_HALF_DEPTH+30)this.repairKit=null;
    }
    if(this.repairElapsed===null||this.repairUsed)return;
    this.repairElapsed+=dt;
    if(this.repairElapsed<5)return;
    // Prefer seven seconds; if the projected seven-second position has no
    // safe visible pocket, allow an earlier appearance in the requested window.
    if(this.repairElapsed+1e-8<REPAIR_DELAY&&findRepairSpot(this.time+(REPAIR_DELAY-this.repairElapsed)*this.speedFactor,this.x,this.viewTop))return;
    const spot=findRepairSpot(this.time,this.x,this.viewTop);
    if(spot){this.repairKit=spot;this.repairUsed=true;this.repairElapsed=null;}
    else if(this.repairElapsed>=REPAIR_MAX_DELAY)this.repairElapsed=null;
  }
}
