import { HOUSTON_ROUTE, type Subscriber, type Hazard } from "./route.ts";
export const PLAYER_Y = 315,
  STEP = 1 / 60,
  ROAD_SPEED = 90,
  MIN_X = 175,
  MAX_X = 465;
export const WALK_LEFT = 188, WALK_RIGHT = 452;
export const DELIVERY_RANGE = 25;
export function deliveryX(t: Subscriber) {
  return t.setback ? (t.side === "left" ? WALK_LEFT : WALK_RIGHT) : (t.side === "left" ? 245 : 395);
}
export function isAnimal(h: Hazard) { return h.kind === "cat" || h.kind === "dog"; }
export function isSidewalk(x: number) { return x <= 203 || x >= 437; }
export type Mode = "title" | "playing" | "paused" | "results";
export interface Input {
  left: boolean;
  right: boolean;
  throw: boolean;
  jump: boolean;
}
export type Signal = {
  kind: "delivery" | "miss" | "crash" | "bundle" | "throw" | "jump";
  text: string;
  side?: "left" | "right";
  target?: string;
};
export class Simulation {
  mode: Mode = "title";
  time = 0;
  x = 320;
  papers = 16;
  lives = 3;
  score = 0;
  delivered = new Set<string>();
  missed = new Set<string>();
  hit = new Set<string>();
  collected = new Set<number>();
  jump = 0;
  invuln = 0;
  reload = 0;
  reason = "";
  signals: Signal[] = [];
  animalX = new Map<string, number>();
  start() {
    this.mode = "playing";
    this.time = 0;
    this.x = 320;
    this.papers = 16;
    this.lives = 3;
    this.score = 0;
    this.delivered.clear();
    this.missed.clear();
    this.hit.clear();
    this.animalX.clear();
    this.collected.clear();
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
    return [WALK_LEFT, 245, 320, 395, WALK_RIGHT][h.lane];
  }
  hazardX(h: Hazard) {
    return this.animalX.get(h.id) ?? this.hazardBaseX(h);
  }
  hazardY(h: Hazard) {
    const speed = h.kind === "car" ? (h.direction === "same" ? 45 : 154) : ROAD_SPEED;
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
  tick(dt: number, input: Input) {
    if (this.mode !== "playing") return;
    this.time = Math.min(HOUSTON_ROUTE.duration, this.time + dt);
    this.invuln = Math.max(0, this.invuln - dt);
    this.reload = Math.max(0, this.reload - dt);
    this.jump = Math.max(0, this.jump - dt);
    this.x = Math.max(
      MIN_X,
      Math.min(
        MAX_X,
        this.x + ((input.right ? 1 : 0) - (input.left ? 1 : 0)) * (isSidewalk(this.x) ? 142 : 185) * dt,
      ),
    );
    if (input.jump && this.jump === 0) {
      this.jump = 0.76;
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
          this.score += 100;
          this.signals.push({
            kind: "delivery",
            text: "+100  DELIVERED!",
            side: target.side,
            target: target.id,
          });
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
      if (this.hit.has(h.id)) continue;
      const tall = h.kind === "car" || h.kind === "tree" || h.kind === "mailbox";
      if (
        (isAnimal(h) ? this.chasing(h) : Math.abs(this.hazardY(h) - PLAYER_Y) < (h.kind === "car" ? 32 : 15)) &&
        Math.abs(this.x - this.hazardX(h)) < (h.kind === "car" ? 29 : isAnimal(h) ? 20 : 19) &&
        (tall ||
          this.jump === 0 ||
          Math.sin(Math.PI * (1 - this.jump / 0.76)) * 42 < 15) &&
        this.invuln === 0
      ) {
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
    if (this.time >= HOUSTON_ROUTE.duration) this.finish("ROUTE COMPLETE");
  }
  rating() {
    const n = this.delivered.size;
    return this.reason !== "ROUTE COMPLETE"
      ? "TRY AGAIN"
      : n === 12
        ? "GOLD"
        : n >= 10
          ? "SILVER"
          : n >= 8
            ? "BRONZE"
            : "TRY AGAIN";
  }
}
