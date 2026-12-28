import {PLAYER_LINE,type TrafficPose} from "./traffic.ts";
export const FALL_SECONDS=.25,DOWN_SECONDS=2,GETUP_SECONDS=.35,RECOVERY_GRACE=1.35;
export type RecoveryPhase="fall"|"down"|"getup";
type Track={delay:number;offset:number;steering:number};
export type TrackEntry={id:string;canSteer:boolean;pose:(phase:number)=>TrafficPose};
const moveToward=(from:number,to:number,d:number)=>from+Math.max(-d,Math.min(d,to-from));
function bounds(p:TrafficPose){
 const a=p.angle*Math.PI/180,w=p.halfWidth??36,h=p.halfDepth??44;
 return {w:Math.abs(Math.cos(a))*w+Math.abs(Math.sin(a))*h,h:Math.abs(Math.sin(a))*w+Math.abs(Math.cos(a))*h};
}
export function overlapsDownedRider(p:TrafficPose,x:number){
 const b=bounds(p);
 // The supplied fall art extends to the rider's left. Protect the full bike,
 // not just the original upright rider anchor.
 return p.x+b.w>x-46&&p.x-b.w<x+24&&p.y+b.h>PLAYER_LINE-35&&p.y-b.h<PLAYER_LINE+12;
}
export function overlapsRailBed(p:TrafficPose,railY:number){const b=bounds(p);return p.x+b.w>0&&p.x-b.w<640&&Math.abs(p.y-railY)<33+b.h+5;}
function overlapsCar(a:TrafficPose,b:TrafficPose){const x=bounds(a),y=bounds(b);return Math.abs(a.x-b.x)<x.w+y.w+4&&Math.abs(a.y-b.y)<x.h+y.h+4;}
export class RecoveryTraffic{
 private tracks=new Map<string,Track>();
 reset(){this.tracks.clear();}
 private track(id:string){let s=this.tracks.get(id);if(!s){s={delay:0,offset:0,steering:0};this.tracks.set(id,s);}return s;}
 phase(id:string,motion:number){return motion-(this.tracks.get(id)?.delay??0);}
 shifted(id:string,p:TrafficPose){const s=this.tracks.get(id);return s?{...p,x:p.x+s.offset,angle:p.angle+s.steering}:p;}
 pose(e:TrackEntry,motion:number){return this.shifted(e.id,e.pose(this.phase(e.id,motion)));}
 step(entries:TrackEntry[],motion:number,dt:number,riderX:number|null,railY:number|null=null){
  // Past traffic delay is retained so vehicles don't snap to their original
  // trajectories when recovery ends. Return lateral offsets smoothly.
  for(const entry of entries){
   const state=this.track(entry.id),phase=motion-state.delay;
   const raw=entry.pose(phase),prevRaw=entry.pose(phase-dt);
   const prev={...prevRaw,x:prevRaw.x+state.offset};
   const ahead={...raw,x:raw.x+state.offset};
   if(railY!==null&&Math.abs(ahead.y-railY)<250){
    // A car already in the crossing must clear it; never stop inside the
    // ballast. New arrivals and following cars queue on the safe approach.
    const crossing=overlapsRailBed(ahead,railY),wasCrossing=overlapsRailBed(prev,railY);
    const queue=!wasCrossing&&entries.some(e=>e.id!==entry.id&&(()=>{const p=this.pose(e,motion);return overlapsCar(ahead,p)&&!overlapsCar(prev,p);})());
    if((crossing&&!wasCrossing)||queue){state.delay+=dt;continue;}
   }
   if(riderX===null&&!state.offset&&!state.steering)continue;
   if(riderX===null){
    const others=entries.filter(e=>e.id!==entry.id).map(e=>this.pose(e,motion));
    const offset=moveToward(state.offset,0,dt*80);
    const candidate={...raw,x:raw.x+offset};
    if(!others.some(o=>!overlapsCar(ahead,o)&&overlapsCar(candidate,o)))state.offset=offset;
    state.steering=moveToward(state.steering,0,dt*160);
    continue;
   }
   const near=Math.abs(ahead.y-PLAYER_LINE)<180;
   const b=bounds(ahead),lateralRisk=ahead.x+b.w>riderX-60&&ahead.x-b.w<riderX+38;
   if(!near||!lateralRisk&&!state.offset){state.steering=moveToward(state.steering,0,dt*160);continue;}
   const others=entries.filter(e=>e.id!==entry.id).map(e=>this.pose(e,motion));
   let target=state.offset;
   if(entry.canSteer&&lateralRisk){
    const lanes=[245,320,395].sort((a,b)=>Math.abs(a-ahead.x)-Math.abs(b-ahead.x));
    const clear=lanes.find(x=>!overlapsDownedRider({...ahead,x,y:PLAYER_LINE},riderX)&&
      !others.some(o=>overlapsCar({...ahead,x},o)&&!overlapsCar(ahead,o)));
    if(clear!==undefined)target=clear-raw.x;
   }
   const offset=moveToward(state.offset,target,dt*145),candidate={...raw,x:raw.x+offset};
   const blocked=overlapsDownedRider(candidate,riderX);
   const queue=others.some(o=>overlapsCar(candidate,o)&&!overlapsCar(prev,o));
   if(blocked||queue){
    // Hold the longitudinal phase before entering an occupied area. A car
    // already touching at the impact may move sideways out of that area.
    state.delay+=dt;
   }
   if(!queue||Math.abs(offset-state.offset)<.01)state.offset=offset;
   const dx=offset-(ahead.x-raw.x);
   state.steering=moveToward(state.steering,Math.abs(dx)>.05?(raw.angle===180?-1:1)*Math.sign(dx)*25:0,dt*180);
  }
 }
}
