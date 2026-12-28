/** Decorative, view-space wildlife. This controller has no dependency on the
 * game simulation, score, collisions, controls, or its random stream. */
export const HERON_CAP=2, HERON_WAIT_MIN=8, HERON_WAIT_MAX=16;
export const HERON_HOLD_MIN=3, HERON_HOLD_MAX=8;
export type PerchKind="tree"|"lamp"|"roof";
export type HeronFrame="up"|"out"|"down"|"perch";
export type HeronPerch={id:string;kind:PerchKind;x:number;y:number;depth:number};
type Bounds={left:number;right:number;top:number;bottom:number};
type Cue={x:number;y:number;w:number;h:number};
export type HeronContext={bounds:Bounds;perches:readonly HeronPerch[];scrollSpeed:number;spawning:boolean;avoid:readonly Cue[];railApproach?:number;railId?:number;railTargets?:readonly string[]};
export type HeronPose={id:number;frame:HeronFrame;x:number;y:number;direction:1|-1;depth:number;perchId?:string;perchKind?:PerchKind;stage:"flyby"|"approach"|"perched"|"depart";visible:boolean;rail?:number};
type Bird={id:number;stage:HeronPose["stage"];x:number;y:number;fromX:number;fromY:number;toX:number;toY:number;direction:1|-1;age:number;duration:number;flap:number;hold:number;perchId?:string;perchKind?:PerchKind;depth:number;rail?:number};
const FLIGHT=["up","out","down","out"] as const;
const FLIGHT_DEPTH=8.92, FOOT_OFFSET=7.2;
const clamp=(v:number,a:number,b:number)=>Math.max(a,Math.min(b,v));
const smooth=(v:number)=>v*v*(3-2*v);
const lerp=(a:number,b:number,t:number)=>a+(b-a)*t;
const inView=(p:{x:number;y:number},b:Bounds,m=0)=>p.x>=b.left+m&&p.x<=b.right-m&&p.y>=b.top+m&&p.y<=b.bottom-m;
const clear=(p:{x:number;y:number},avoid:readonly Cue[])=>!avoid.some(r=>p.x+12>r.x&&p.x-12<r.x+r.w&&p.y+12>r.y&&p.y-15<r.y+r.h);
export class HeronFlock{
 private birds:Bird[]=[];private next=0;private pair:{delay:number;direction:1|-1;duration:number}|null=null;private serial=0;
 private readonly rng:()=>number;
 private handledRails=new Set<number>();private preparedRail:number|undefined;
 private lastRailCount:1|2|undefined;private lastRailDirection:1|-1|undefined;
 private railSequence:{id:number;remaining:number;direction:1|-1;delay:number}|null=null;
 constructor(rng:()=>number=Math.random){this.rng=rng;this.reset();}
 private rand(a:number,b:number){return lerp(a,b,clamp(this.rng(),0,1));}
 reset(){this.birds=[];this.pair=null;this.serial=0;this.handledRails.clear();this.preparedRail=undefined;this.railSequence=null;this.next=this.rand(HERON_WAIT_MIN,HERON_WAIT_MAX);}
 get count(){return this.birds.length;}
 get reserved(){return new Set(this.birds.flatMap(b=>b.perchId?[b.perchId]:[]));}
 private makeBird(c:HeronContext,direction:1|-1,durationOverride?:number,forcedTarget?:HeronPerch,rail?:number){
  if(this.birds.length>=HERON_CAP)return null;
  const v=c.bounds;
  let fromX=direction===1?v.left-24:v.right+24,toX=direction===1?v.right+24:v.left-24;
  const span=v.bottom-v.top;
  let fromY=v.top+Math.max(30,span*this.rand(.16,.36));
  const travel=Math.abs(toX-fromX)/this.rand(150,190);
  // Choose a reachable, unoccupied authored anchor. Predict its scroll during
  // the approach; if the actual camera/anchor moves out later, continue flying.
  const reserved=this.reserved;
  let target:HeronPerch|undefined, duration=travel;
  if(forcedTarget){
   target=forcedTarget;duration=clamp(Math.abs(target.x-fromX)/205,.6,2.25);
   fromY=clamp(target.y-55,v.top+25,v.bottom-26);
  }else if(this.rng()<.68){
   const candidatesFrom=(origin:number)=>c.perches.filter(p=>{
    const d=durationOverride??clamp(Math.abs(p.x-origin)/195,.65,2.6);
    const future={x:p.x,y:p.y+c.scrollSpeed*d};
    return Math.abs(p.x-origin)/d<=260&&!reserved.has(p.id)&&inView(p,v,15)&&inView(future,v,34)&&clear(p,c.avoid)&&clear(future,c.avoid)&&Math.abs(future.y-fromY)<Math.max(180,span*.68);
   });
   let candidates=candidatesFrom(fromX);
   // A nearer side is more likely to reach a perch before scrolling carries
   // it away. Keep random flight direction when both sides work.
   if(!candidates.length&&!durationOverride){
    const other=direction===1?v.right+24:v.left-24,alternative=candidatesFrom(other);
    if(alternative.length){direction=direction===1?-1:1;fromX=other;toX=direction===1?v.right+24:v.left-24;candidates=alternative;}
   }
   if(candidates.length){
    // Give the three perch types comparable chances instead of favoring the
    // most numerous scenery category.
    const kinds=[...new Set(candidates.map(p=>p.kind))];
    const kind=kinds[Math.min(kinds.length-1,Math.floor(this.rng()*kinds.length))];
    const list=candidates.filter(p=>p.kind===kind);target=list[Math.min(list.length-1,Math.floor(this.rng()*list.length))];
    duration=durationOverride??clamp(Math.abs(target.x-fromX)/195,.65,2.6);
   }
  }
  const bird:Bird={id:++this.serial,stage:target?"approach":"flyby",x:fromX,y:fromY,fromX,fromY,toX,toY:fromY+this.rand(-24,24),direction,age:0,duration,flap:0,
   hold:this.rand(HERON_HOLD_MIN,HERON_HOLD_MAX),perchId:target?.id,perchKind:target?.kind,depth:FLIGHT_DEPTH,rail};
  this.birds.push(bird);return bird;
 }
 private leave(b:Bird,c:HeronContext,fromPerch=false){
  const v=c.bounds; if(fromPerch)b.y-=FOOT_OFFSET;
  b.stage="depart";b.perchId=undefined;b.perchKind=undefined;b.depth=FLIGHT_DEPTH;b.age=0;b.fromX=b.x;b.fromY=b.y;
  b.toX=b.direction===1?v.right+28:v.left-28;b.toY=clamp(b.y-35,v.top+25,v.bottom-35);
  b.duration=clamp(Math.abs(b.toX-b.x)/165,.4,4);
 }
 step(dt:number,c:HeronContext){
  if(!Number.isFinite(dt)||dt<=0)return;
  // On the approach to each railway, let any ambient birds fly out so
  // a dedicated tree landing can use the two-bird budget without popping.
  if(c.railApproach!==undefined&&c.railApproach!==this.preparedRail&&!this.handledRails.has(c.railApproach)){
   this.preparedRail=c.railApproach;this.pair=null;
   for(const b of this.birds){this.leave(b,c,b.stage==="perched");b.duration=Math.min(b.duration,1.95);}
  }
  if(c.railId!==undefined&&!this.handledRails.has(c.railId)){
   this.handledRails.add(c.railId);
   const count=this.lastRailCount===undefined?(this.rng()<.5?1:2):(this.lastRailCount===1?2:1);
   const direction=this.lastRailDirection===undefined?(this.rng()<.5?1:-1):(this.lastRailDirection===1?-1:1);
   this.lastRailCount=count;this.lastRailDirection=direction;
   this.railSequence={id:c.railId,remaining:count,direction,delay:0};this.pair=null;
  }
  if(this.railSequence){
   const r=this.railSequence;
   if(c.railId!==r.id)this.railSequence=null;
   else{
    r.delay-=dt;
    if(r.delay<=0&&this.birds.length<HERON_CAP){
     const reserved=this.reserved,origin=r.direction===1?c.bounds.left-24:c.bounds.right+24;
     const candidates=c.perches.filter(p=>p.kind==="tree"&&!reserved.has(p.id)&&inView(p,c.bounds,12)&&clear(p,c.avoid));
     const designated=candidates.filter(p=>c.railTargets?.includes(p.id)),choices=designated.length?designated:candidates;
     const target=choices.sort((a,b)=>Math.abs(a.x-origin)-Math.abs(b.x-origin))[0];
     if(target&&this.makeBird(c,r.direction,undefined,target,r.id)){
      r.remaining--;r.direction=r.direction===1?-1:1;r.delay=this.rand(.45,.60);
      if(!r.remaining)this.railSequence=null;
     }
    }
   }
  }
  if(c.spawning&&c.railApproach===undefined&&c.railId===undefined){
   this.next-=dt;
   if(this.next<=0){
    this.next=this.rand(HERON_WAIT_MIN,HERON_WAIT_MAX);
    if(this.birds.length<HERON_CAP&&!this.pair){
     const direction=this.rng()<.5?1:-1, b=this.makeBird(c,direction);
     if(b&&this.birds.length<HERON_CAP&&this.rng()<.23)this.pair={delay:this.rand(.45,.60),direction:b.direction,duration:b.duration};
    }
   }
  }
  if(this.pair){
   this.pair.delay-=dt;
   if(this.pair.delay<=0){if(c.spawning)this.makeBird(c,this.pair.direction,this.pair.duration);this.pair=null;}
  }
  const perches=new Map(c.perches.map(p=>[p.id,p]));
  this.birds=this.birds.filter(b=>{
   b.age+=dt;b.flap+=dt;
   if(b.stage==="perched"){
    const p=b.perchId?perches.get(b.perchId):undefined;
    if(!p||!inView(p,c.bounds,-20))return false;
    b.x=p.x;b.y=p.y;b.depth=p.depth;
    if(b.age>=b.hold||!clear(p,c.avoid))this.leave(b,c,true);
    return true;
   }
   if(b.stage==="approach"){
    const p=b.perchId?perches.get(b.perchId):undefined;
    if(!p||!inView(p,c.bounds,-8)||!clear(p,c.avoid)){this.leave(b,c);return true;}
    const q=clamp(b.age/b.duration,0,1);
    // Match the body anchor through every flap. Ease horizontally in the last
    // quarter while following the moving scenery anchor exactly at touchdown.
    const k=q>.75?.75+.25*(1-(1-(q-.75)/.25)**2):q;
    b.x=lerp(b.fromX,p.x,k);b.y=lerp(b.fromY,p.y-FOOT_OFFSET,smooth(q))-Math.sin(Math.PI*q)*22;
    if(q>=1){b.stage="perched";b.age=0;b.x=p.x;b.y=p.y;b.depth=p.depth;}
    return true;
   }
   const q=clamp(b.age/b.duration,0,1);
   b.x=lerp(b.fromX,b.toX,q);b.y=lerp(b.fromY,b.toY,q)-Math.sin(Math.PI*q)*(b.stage==="depart"?16:22);
   return q<1;
  });
 }
 poses(c:HeronContext):HeronPose[]{
  return this.birds.map(b=>({id:b.id,frame:b.stage==="perched"?"perch":FLIGHT[Math.floor(b.flap*9)%4],x:b.x,y:b.y,direction:b.direction,depth:b.depth,stage:b.stage,
   perchId:b.perchId,perchKind:b.perchKind,rail:b.rail,visible:inView(b,c.bounds,-15)&&clear(b,c.avoid)}));
 }
}
