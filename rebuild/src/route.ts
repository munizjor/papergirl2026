export type Subscriber = {
  id: string;
  at: number;
  side: "left" | "right";
  name: string;
};
export type Hazard = {
  id: string;
  at: number;
  lane: 0 | 1 | 2;
  kind: "dog" | "car" | "trash";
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
  })),
  hazards: [
    { id: "h1", at: 21, lane: 2, kind: "trash" },
    { id: "h2", at: 27, lane: 1, kind: "dog" },
    { id: "h3", at: 34, lane: 0, kind: "car" },
    { id: "h4", at: 42, lane: 2, kind: "dog" },
    { id: "h5", at: 48, lane: 1, kind: "trash" },
    { id: "h6", at: 55, lane: 0, kind: "car" },
    { id: "h7", at: 64, lane: 2, kind: "trash" },
    { id: "h8", at: 72, lane: 1, kind: "dog" },
    { id: "h9", at: 80, lane: 0, kind: "car" },
  ],
  bundles: [{ at: 36 }, { at: 66 }],
};
