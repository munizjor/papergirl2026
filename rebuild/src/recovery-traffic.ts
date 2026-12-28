import {PLAYER_LINE,storyTrafficClearance,type TrafficPose} from "./traffic.ts";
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
/** Oriented vehicle-to-vehicle footprints, with a small gap between body
 * panels. The player-collision margin is not added twice. */
export function roadVehiclesOverlap(a:TrafficPose,b:TrafficPose){
 if(Math.abs(a.x-b.x)>125||Math.abs(a.y-b.y)>145)return false;
 const ax=a.angle*Math.PI/180,bx=b.angle*Math.PI/180;
 const aw=Math.max(8,(a.halfWidth??36)-5),ad=Math.max(10,(a.halfDepth??44)-4);
 const bw=Math.max(8,(b.halfWidth??36)-5),bd=Math.max(10,(b.halfDepth??44)-4);
 for(const angle of [ax,ax+Math.PI/2,bx,bx+Math.PI/2]){
  const separation=Math.abs((b.x-a.x)*Math.cos(angle)+(b.y-a.y)*Math.sin(angle));
  const extent=aw*Math.abs(Math.cos(angle-ax))+ad*Math.abs(Math.sin(angle-ax))+bw*Math.abs(Math.cos(angle-bx))+bd*Math.abs(Math.sin(angle-bx))+2;
  if(separation>=extent)return false;
 }
 return true;
}
export class RecoveryTraffic{
 private tracks=new Map<string,Track>();
 reset(){this.tracks.clear();}
 private track(id:string){let s=this.tracks.get(id);if(!s){s={delay:0,offset:0,steering:0};this.tracks.set(id,s);}return s;}
 phase(id:string,motion:number){return motion-(this.tracks.get(id)?.delay??0);}
 shifted(id:string,p:TrafficPose){const s=this.tracks.get(id);return s?{...p,x:p.x+s.offset,angle:p.angle+s.steering}:p;}
 pose(e:TrackEntry,motion:number){return this.shifted(e.id,e.pose(this.phase(e.id,motion)));}
 step(entries:TrackEntry[],motion:number,dt:number,riderX:number|null,railY:number|null=null,storyReservations:readonly {x:number;y:number}[]=[],railRiderX:number|null=null){
  // Evaluate each car's previous world position in the current camera frame.
  // Reserve accepted poses in a stable order; through traffic has priority
  // over crossing/merging cars. Following traffic yields rather than overlaps.
  const snapshots=entries.map(entry=>{
   const state=this.track(entry.id),phase=motion-state.delay,raw=entry.pose(phase),prevRaw=entry.pose(phase-dt);
   const prev={...prevRaw,x:prevRaw.x+state.offset,angle:prevRaw.angle+state.steering};
   return {entry,state,raw,prevRaw,prev};
  });
  const accepted=new Map<string,TrafficPose>();
  for(const {entry,state,raw,prevRaw,prev} of snapshots){
   const ahead={...raw,x:raw.x+state.offset,angle:raw.angle+state.steering};
   const others=snapshots.filter(s=>s.entry.id!==entry.id).map(s=>accepted.get(s.entry.id)??s.prev);
   const storyGap=(p:TrafficPose)=>{const {hw,hd}=storyTrafficClearance(p);return Math.min(Infinity,...storyReservations.map(o=>Math.max(Math.abs(p.x-o.x)-hw,Math.abs(p.y-o.y)-hd)));};
   const prevStoryGap=storyGap(prev);
   const intersectsNew=(p:TrafficPose)=>others.some(o=>roadVehiclesOverlap(p,o)&&!roadVehiclesOverlap(prev,o))||
     (storyGap(p)<8&&storyGap(p)<prevStoryGap-.0001);
   let offset=state.offset,steer=state.steering,freeze=false;
   const wasOnRail=railY!==null&&overlapsRailBed(prev,railY);
   if(railY!==null&&!wasOnRail&&overlapsRailBed(ahead,railY))freeze=true;
   if(riderX===null){
    // Recover the nominal lane gradually; no lateral snap when the rider is upright.
    const nextOffset=moveToward(state.offset,0,dt*80);
    if(!intersectsNew({...raw,x:raw.x+nextOffset,angle:raw.angle+state.steering}))offset=nextOffset;
    steer=moveToward(state.steering,0,dt*160);
   }else{
    const near=Math.abs(ahead.y-PLAYER_LINE)<180,b=bounds(ahead);
    const lateralRisk=ahead.x+b.w>riderX-60&&ahead.x-b.w<riderX+38;
    if(near&&(lateralRisk||state.offset)){
     let target=state.offset;
     if(entry.canSteer&&lateralRisk){
      const lanes=[245,320,395].sort((a,b)=>Math.abs(a-ahead.x)-Math.abs(b-ahead.x));
      const clear=lanes.find(x=>!overlapsDownedRider({...ahead,x,y:PLAYER_LINE},riderX)&&
        !others.some(o=>roadVehiclesOverlap({...ahead,x},o)&&!roadVehiclesOverlap(ahead,o))&&
        // A brief evasive manoeuvre may use empty road, not a lane with
        // approaching opposing traffic already near the scooter/bicycle.
        !others.some(o=>Math.abs(Math.sin((o.angle-ahead.angle)*Math.PI/360))>.8&&Math.abs(o.x-x)<60&&Math.abs(o.y-ahead.y)<155));
      if(clear!==undefined)target=clear-raw.x;
     }
     offset=moveToward(state.offset,target,dt*145);
     const dx=offset-state.offset;
     steer=moveToward(state.steering,Math.abs(dx)>.05?(raw.angle===180?-1:1)*Math.sign(dx)*25:0,dt*180);
     if(overlapsDownedRider({...raw,x:raw.x+offset,angle:raw.angle+steer},riderX))freeze=true;
    }else steer=moveToward(state.steering,0,dt*160);
   }
   let candidate={...raw,x:raw.x+offset,angle:raw.angle+steer};
   if(intersectsNew(candidate))freeze=true;
   // A rider queued at the tracks has priority over same-direction traffic
   // approaching from behind. Reserve an upright bicycle clearance (not the
   // downed-rider detour); freeze the car's motion clock without changing lanes.
   if(railRiderX!==null&&!wasOnRail&&prev.y>=PLAYER_LINE&&candidate.y<prev.y){
    const b=bounds(candidate);
    if(Math.abs(candidate.x-railRiderX)<b.w+10&&candidate.y-PLAYER_LINE<b.h+12)freeze=true;
   }
   if(freeze){
     state.delay+=dt;
     candidate={...prevRaw,x:prevRaw.x+offset,angle:prevRaw.angle+steer};
     // A stopped car also must not shift sideways into another car.
     if(intersectsNew(candidate)){offset=state.offset;steer=state.steering;candidate=prev;}
   }
   state.offset=offset;state.steering=steer;
   accepted.set(entry.id,candidate);
  }
 }
}
