import { trafficPose, carOverlapsRider } from "./traffic.ts";
import { HOUSTON_ROUTE, BUILDINGS, EDGE_PROPS, type Subscriber, type Hazard, EDITION_HAZARDS, createEditionHazard, editionHazardPose, type EditionHazardKind } from "./route.ts";
export const PLAYER_Y = 315,
  STEP = 1 / 60,
  ROAD_SPEED = 90,
  MIN_X = 28,
  MAX_X = 612;
export const WALK_LEFT = 188, WALK_RIGHT = 452;
export const DELIVERY_RANGE = 25;
export const BOOST_FACTOR=1.35, JUMP_DURATION=1.10, JUMP_APEX=58, CAR_CLEARANCE=31;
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
  kind: "delivery" | "miss" | "crash" | "bundle" | "throw" | "jump" | "edition" | "story";
  text: string;
  side?: "left" | "right";
  target?: string;
};
export class Simulation {
  mode: Mode = "title";
  time = 0;
  elapsedReal=0;
  speedFactor=1;
  x = 320;
  papers = 16;
  lives = 3;
  score = 0;
  delivered = new Set<string>();
  missed = new Set<string>();
  hit = new Set<string>();
  clearedCars = new Set<string>();
  collected = new Set<number>();
  jump = 0;
  invuln = 0;
  reload = 0;
  reason = "";
  signals: Signal[] = [];
  animalX = new Map<string, number>();
  edition=1;
  completedEditions=0;
  totalDelivered=0;
  lastEditionDelivered=0;
  lastEditionRating="TRY AGAIN";
  editionCountdown=0;
  storyStageElapsed=0;
  private storyQueue: ("pace"|"horn"|"lights")[]=[];
  private storyWarning: "pace"|"horn"|"lights"|null=null;
  private warningX=395;
  private stopFrom={x:395,y:PLAYER_Y+180};
  private storyFired=new Set<number>();
  private order:EditionHazardKind[]=[...EDITION_HAZARDS];
  private rng:()=>number;
  constructor(rng:()=>number=Math.random){this.rng=rng;}
  get editionHazard(){return createEditionHazard(this.order[(this.edition-1)%EDITION_HAZARDS.length]);}
  editionPose(){return editionHazardPose(this.editionHazard,this.time);}
  start(startingLives=3) {
    this.edition=1;this.completedEditions=0;this.totalDelivered=0;this.lastEditionDelivered=0;this.lastEditionRating="TRY AGAIN";this.editionCountdown=0;
    this.order=[...EDITION_HAZARDS];
    this.elapsedReal=0;this.lives=startingLives===99?99:3;this.score=0;
    this.resetRoute();
  }
  storyPose():{visible:boolean;x:number;y:number;angle:number;stage:"pace"|"horn"|"lights"|"stop"|null;light:"red"|"blue"|null} {
    const t=this.storyStageElapsed;
    if(this.mode==="story-stop"){
      const f=Math.min(1,t/1.5), u=f*f*(3-2*f);
      const x=this.x<320?395:245;
      return {visible:true,x:this.stopFrom.x+(x-this.stopFrom.x)*u,y:this.stopFrom.y+(PLAYER_Y-25-this.stopFrom.y)*u,angle:0,stage:"stop",light:Math.floor(t*2)%2?"red":"blue"};
    }
    if(!this.storyWarning||this.edition!==1||!(this.mode==="playing"||this.mode==="paused"))
      return {visible:false,x:395,y:PLAYER_Y+180,angle:0,stage:null,light:null};
    const y=t<1?PLAYER_Y+180-180*t:t<2.5?PLAYER_Y:PLAYER_Y-(t-2.5)*180;
    return {visible:true,x:this.warningX,y,angle:0,stage:this.storyWarning,light:this.storyWarning==="lights"&&t>=1&&t<2.5?(Math.floor(t*2)%2?"red":"blue"):null};
  }
  private beginWarning(){
    this.storyWarning=this.storyQueue.shift()??null;this.storyStageElapsed=0;
    this.warningX=this.x<320?395:245;
    if(this.storyWarning)this.signals.push({kind:"story",text:this.storyWarning==="horn"?"SUV HORN!":this.storyWarning==="lights"?"SUV LIGHTS!":"SUV APPROACHING"});
  }
  private beginStoryStop(){
    const pose=this.storyPose();
    this.stopFrom=pose.visible?{x:pose.x,y:pose.y}:{x:this.x<320?395:245,y:PLAYER_Y+180};
    this.storyFired.add(10);this.storyQueue=[];this.storyWarning=null;this.storyStageElapsed=0;
    this.mode="story-stop";this.speedFactor=1;this.jump=0;this.signals.push({kind:"story",text:"ROADSIDE STOP"});
  }
  private checkStory(){
    if(this.edition!==1)return;
    const count=this.delivered.size;
    if(this.storyFired.has(count))return;
    if(count===10){this.beginStoryStop();return;}
    const cue=({3:"pace",5:"horn",8:"lights"} as const)[count as 3|5|8];
    if(cue){this.storyFired.add(count);this.storyQueue.push(cue);if(!this.storyWarning)this.beginWarning();}
  }
  private resetRoute() {
    this.storyWarning=null;this.storyQueue=[];this.storyStageElapsed=0;this.storyFired.clear();
    this.mode = "playing";
    this.time = 0;
    this.speedFactor=1;
    this.x = 320;
    this.papers = 16;
    this.delivered.clear();
    this.missed.clear();
    this.hit.clear();
    this.clearedCars.clear();
    this.animalX.clear();
    this.collected.clear();
    this.jump = 0;
    this.invuln = 0;
    this.reload = 0;
    this.reason = "";
    this.signals = [];
  }
  private completeEdition(){
    this.completedEditions++;
    this.lastEditionDelivered=this.delivered.size;
    this.lastEditionRating=this.routeRating();
    const previous=this.editionHazard.kind;
    this.edition++;
    if((this.edition-1)%EDITION_HAZARDS.length===0){
      this.order=[...EDITION_HAZARDS];
      for(let i=this.order.length-1;i>0;i--){
        const j=Math.max(0,Math.min(i,Math.floor(this.rng()*(i+1))));
        [this.order[i],this.order[j]]=[this.order[j],this.order[i]];
      }
      if(this.order[0]===previous)[this.order[0],this.order[1]]=[this.order[1],this.order[0]];
    }
    this.mode="edition";
    this.editionCountdown=2.5;
    this.signals.push({kind:"edition",text:"EDITION "+this.edition});
  }
  pause() {
    if (this.mode === "playing") this.mode = "paused";
    else if (this.mode === "paused") this.mode = "playing";
  }
  finish(reason: string) {
    this.mode = "results";
    this.reason = reason;
  }
  side(): "left" | "right" | null {
    return this.x <= 276 ? "left" : this.x >= 364 ? "right" : null;
  }
  available(): Subscriber | undefined {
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
    return h.kind === "car" ? trafficPose(h,this.time).x : this.animalX.get(h.id) ?? this.hazardBaseX(h);
  }
  hazardY(h: Hazard) {
    if (h.kind === "car") return trafficPose(h,this.time).y;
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
        else this.completeEdition();
      }
      return;
    }
    if(this.mode==="edition"){
      this.editionCountdown=Math.max(0,this.editionCountdown-dt);
      if(this.editionCountdown<=1e-9)this.resetRoute();
      return;
    }
    if(this.mode!=="playing")return;
    let remaining=dt,first=true;
    while(remaining>1e-9&&this.mode==="playing"){
      const step=Math.min(STEP,remaining);
      this.stepTick(step,first?input:{...input,throw:false,jump:false});
      remaining-=step;first=false;
    }
  }
  private stepTick(dt: number, input: Input) {
    if(this.storyWarning){this.storyStageElapsed+=dt;if(this.storyStageElapsed>=3.5)this.beginWarning();}
    const target=input.forward?BOOST_FACTOR:1;
    const rate=input.forward?1.05:1.55;
    const previous=this.speedFactor;
    this.speedFactor=target>previous?Math.min(target,previous+rate*dt):Math.max(target,previous-rate*dt);
    this.elapsedReal+=dt;
    this.time = Math.min(HOUSTON_ROUTE.duration, this.time + dt*(previous+this.speedFactor)*.5);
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
    if (input.jump && this.jump === 0) {
      this.jump = JUMP_DURATION;
      this.signals.push({ kind: "jump", text: "JUMP!" });
    }
    if (input.throw && this.reload === 0) {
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
          if(this.mode==="story-stop")return;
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
      const overlaps=h.kind === "car" ? carOverlapsRider(trafficPose(h,this.time),this.x) :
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
      if ((tall || altitude < 15) && this.invuln === 0) {
        this.hit.add(h.id);
        this.lives--;
        this.invuln = 1.6;
        this.signals.push({ kind: "crash", text: isAnimal(h) ? "STARTLED!  KEEP RIDING" : "BUMP!  KEEP RIDING" });
        if (this.lives <= 0) {
          this.finish("BIKE DOWN");
          return;
        }
      }
    }
    const special=this.editionHazard, pose=this.editionPose(), id="edition-hazard";
    if(pose.visible&&!this.hit.has(id)&&!this.clearedCars.has(id)&&
       Math.abs(this.x-pose.x)<special.halfWidth+10&&
       Math.abs(PLAYER_Y-pose.y)<special.halfDepth+10){
      if(this.jumpHeight()>=special.clearance){
        this.clearedCars.add(id);this.signals.push({kind:"jump",text:"JUMP CLEAR!"});
      }else if(this.invuln===0){
        this.hit.add(id);this.lives--;this.invuln=1.6;
        this.signals.push({kind:"crash",text:"WATCH OUT! "+special.name});
        if(this.lives<=0){this.finish("BIKE DOWN");return;}
      }
    }
    // Buildings/props are static world geometry, shared with the renderer.
    if (this.invuln === 0) {
      const building = BUILDINGS.find(b => !this.hit.has(b.id) &&
        Math.abs(this.x-b.x) < (b.halfWidth ?? 36*b.scale)+10 &&
        Math.abs(this.y(b.at)-PLAYER_Y-9) < (b.halfDepth ?? 20*b.scale)+8);
      const prop = EDGE_PROPS.find(p => p.solid && !this.hit.has(p.id) &&
        Math.abs(this.x-p.x) < (p.kind==="tree"?23:18) &&
        Math.abs(this.y(p.at)-PLAYER_Y) < 17);
      if (building || prop) {
        this.hit.add((building ?? prop)!.id);
        this.lives--;
        this.invuln=1.6;
        this.signals.push({kind:"crash",text:building?"WATCH THE BUILDING!":"WATCH THE YARD!"});
        // A hit rebounds toward the road; one collision cannot trap the rider.
        const towardsRoad = this.x<320?1:-1;
        this.x=Math.max(MIN_X,Math.min(MAX_X,this.x+towardsRoad*25));
        if(this.lives<=0) { this.finish("BIKE DOWN"); return; }
      }
    }
    // Authored bundles are fixed middle-lane opportunities; proximity is forgiving.
    for (const [i, raw] of HOUSTON_ROUTE.bundles.entries()) {
      const b = typeof raw === "number" ? raw : raw.at;
      if (
        !this.collected.has(i) &&
        Math.abs(b - this.time) < 0.45 &&
        Math.abs(this.x - 320) < 38
      ) {
        this.collected.add(i);
        this.papers = Math.min(24, this.papers + 3);
        this.signals.push({ kind: "bundle", text: "+3 PAPERS" });
      }
    }
    if (this.time >= HOUSTON_ROUTE.duration) {
      if (this.edition===1) this.beginStoryStop();
      else this.completeEdition();
    }
  }
  rating() { return this.mode==="edition"?this.lastEditionRating:this.routeRating(); }
  private routeRating() {
    const n = this.delivered.size;
    return n >= (this.edition===1?10:12)
        ? "GOLD"
        : n >= 10
          ? "SILVER"
          : n >= 8
            ? "BRONZE"
            : "TRY AGAIN";
  }
}
