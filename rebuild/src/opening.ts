export type OpeningStage = "opening" | "city" | "briefing";
export function nextOpening(stage: OpeningStage): OpeningStage | "route" {
 return stage === "opening" ? "city" : stage === "city" ? "briefing" : "route";
}
export function previousOpening(stage: OpeningStage): OpeningStage {
 return stage === "briefing" ? "city" : "opening";
}
export const SOUND_KEY = "papergirl_sound_v1";
export function readSound(storage?: Pick<Storage,"getItem">) {
 try { return storage?.getItem(SOUND_KEY) !== "off"; } catch { return true; }
}
export function saveSound(enabled:boolean,storage?:Pick<Storage,"setItem">) {
 try { storage?.setItem(SOUND_KEY,enabled?"on":"off"); } catch { /* session state remains */ }
}
export function hudTime(seconds:number) {
 const n=Math.max(0,Math.ceil(seconds));return Math.floor(n/60)+":"+String(n%60).padStart(2,"0");
}
export const PAD_BUTTONS={jump:0,throw:1,back:1,confirm:0,pause:9,forward:12,left:14,right:15,down:13} as const;

export type RouteResultValues={edition:number;delivered:number;totalDelivered:number;score:number;completedEditions:number;best:number;speedFactor:number;goal:number};
export function routeResultRows(v:RouteResultValues):readonly (readonly [string,string])[]{
 const delivered=v.delivered+"/"+v.goal+(v.edition>1?" · "+v.totalDelivered+" total":"");
 return [["DELIVERIES",delivered],["POINTS",String(v.score).padStart(4,"0")],["EDITIONS",String(v.completedEditions)],["BEST",String(v.best).padStart(4,"0")],["PACE",Math.round(v.speedFactor*100)+"%"]];
}
