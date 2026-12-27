export type Subscriber = {
  id: string;
  at: number;
  side: "left" | "right";
  name: string;
  setback: boolean;
};
export type Hazard = {
  id: string;
  at: number;
  lane: 0 | 1 | 2 | 3 | 4;
  x?: number;
  direction?: "oncoming" | "same";
  kind: "dog" | "cat" | "car" | "trash" | "mailbox" | "tree";
};
export const HOUSTON_ROUTE: {
  duration: number;
  subscribers: Subscriber[];
  hazards: Hazard[];
  bundles: { at: number }[];
} = {
  duration: 90,
  subscribers: [6, 12, 18, 24, 31, 38, 45, 52, 60, 68, 76, 84].map((at, i) => ({
    id: `house-${i + 1}`,
    at,
    side: i < 3 || i % 2 === 1 ? "left" : "right",
    name: `Subscriber ${i + 1}`,
    setback: [2, 4, 6, 9, 11].includes(i),
  })),
  hazards: [
    // Early road traffic remains on the opposite side from the first three subscribers.
    { id: "traffic-1", at: 4, lane: 3, kind: "car", direction: "same" },
    { id: "traffic-2", at: 11, lane: 3, kind: "car", direction: "same" },
    { id: "traffic-3", at: 18, lane: 3, kind: "car", direction: "same" },
    { id: "traffic-4", at: 24, lane: 3, kind: "car", direction: "same" },
    { id: "traffic-5", at: 31, lane: 1, kind: "car", direction: "oncoming" },
    { id: "traffic-6", at: 39, lane: 3, kind: "car", direction: "same" },
    { id: "traffic-7", at: 45, lane: 1, kind: "car", direction: "oncoming" },
    { id: "traffic-8", at: 52, lane: 3, kind: "car", direction: "same" },
    { id: "traffic-9", at: 61, lane: 1, kind: "car", direction: "oncoming" },
    { id: "traffic-10", at: 68, lane: 3, kind: "car", direction: "same" },
    { id: "traffic-11", at: 76, lane: 1, kind: "car", direction: "oncoming" },
    { id: "traffic-12", at: 85, lane: 3, kind: "car", direction: "same" },
    { id: "h1", at: 21, lane: 4, kind: "mailbox" },
    { id: "h2", at: 27, lane: 0, kind: "dog" },
    { id: "h3", at: 34, lane: 1, kind: "car", direction: "oncoming" },
    { id: "h4", at: 41, lane: 4, kind: "cat" },
    { id: "h5", at: 48, lane: 0, kind: "tree" },
    { id: "h6", at: 55, lane: 3, kind: "car", direction: "same" },
    { id: "h7", at: 64, lane: 4, kind: "trash" },
    { id: "h8", at: 72, lane: 4, kind: "dog" },
    { id: "h9", at: 80, lane: 1, kind: "car", direction: "oncoming" },
    { id: "h10", at: 30, lane: 1, kind: "trash" },
    { id: "h11", at: 50, lane: 4, kind: "mailbox" },
    { id: "h12", at: 58, lane: 1, kind: "trash" },
    { id: "h13", at: 70, lane: 0, kind: "tree" },
    { id: "h14", at: 82, lane: 4, kind: "mailbox" },
  ],
  bundles: [{ at: 36 }, { at: 66 }],
};

export const subscriberX = (s: Subscriber) => s.setback
  ? (s.side === "left" ? 66 : 574)
  : (s.side === "left" ? 105 : 535);
export type Building = { id: string; at: number; x: number; variant: number; scale: number; subscriber?: Subscriber };
// Shared ground footprints match the sprites' 0.9 vertical anchor and their visible base,
// not their roof silhouettes. All buildings (including non-subscribers) can be hit.
export const BUILDINGS: Building[] = HOUSTON_ROUTE.subscribers.map((s, i) => ({
  id: s.id, at: s.at, x: subscriberX(s), variant:i % 5, scale:1.25, subscriber:s
}));
for(let at=-2; at<94; at+=2.8) {
  for(const side of ["left","right"] as const) {
    if(HOUSTON_ROUTE.subscribers.some(s=>s.side===side && Math.abs(s.at-at)<2.3)) continue;
    const i=Math.round(at/2.8), offset=side==="left"?0:1;
    if((i+offset)%3===0) continue;
    BUILDINGS.push({id:`scenery-${side}-${i}`,at,x:side==="left"?100:540,variant:(i+5)%5,scale:1.04});
  }
}
export type EdgeProp = { id:string; at:number; x:number; kind:"tree"|"streetlamp"|"flowerbed"|"hydrant"|"newsbox"; solid:boolean };
export const EDGE_PROPS: EdgeProp[] = [];
for(let i=0; i<36; i++) {
  const at=1.5+i*2.5;
  for (const side of ["left","right"] as const) {
    const x=side==="left"?28:612;
    // Only place props where a building footprint will not overlap them.
    if(BUILDINGS.some(b=>Math.abs(b.x-x)<72 && Math.abs(b.at-at)<1.0)) continue;
    const offset=side==="left"?0:2;
    const kind=(["tree","streetlamp","flowerbed","hydrant","newsbox","tree"] as const)[(i+offset)%6];
    EDGE_PROPS.push({id:`prop-${i}-${side}`,at,x,kind,solid:kind!=="flowerbed"});
  }
}
