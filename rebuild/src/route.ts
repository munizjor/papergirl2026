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
