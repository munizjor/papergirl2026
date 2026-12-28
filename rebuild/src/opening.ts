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
