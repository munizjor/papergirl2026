import assert from "node:assert/strict";
import { test } from "node:test";
import { Simulation, STEP } from "./sim.ts";
import { HOUSTON_ROUTE } from "./route.ts";
const idle = { left: false, right: false, throw: false, jump: false };
function advance(s: Simulation, until: number) {
  while (s.time + STEP < until && s.mode === "playing") s.tick(STEP, idle);
}
test("route is authored and first three delivery stops are safe", () => {
  assert.equal(HOUSTON_ROUTE.duration, 90);
  assert.equal(HOUSTON_ROUTE.subscribers.length, 12);
  assert.ok(HOUSTON_ROUTE.hazards.every((h) => h.at >= 21));
  assert.equal(new Set(HOUSTON_ROUTE.subscribers.map((t) => t.id)).size, 12);
});
test("pause freezes the simulation; restart resets state", () => {
  const s = new Simulation();
  s.start();
  advance(s, 5);
  s.pause();
  const time = s.time;
  s.tick(STEP, { ...idle, right: true, throw: true });
  assert.equal(s.time, time);
  assert.equal(s.papers, 16);
  s.pause();
  s.tick(STEP, { ...idle, right: true });
  assert.ok(s.x > 320);
  s.start();
  assert.equal(s.time, 0);
  assert.equal(s.x, 320);
  assert.equal(s.lives, 3);
});
test("delivery awards once and a missed delivery never removes a life", () => {
  const s = new Simulation();
  s.start();
  const a = HOUSTON_ROUTE.subscribers[0];
  s.x = a.side === "left" ? 240 : 400;
  advance(s, a.at);
  s.tick(STEP, { ...idle, throw: true });
  assert.equal(s.delivered.size, 1);
  assert.equal(s.score, 100);
  advance(s, a.at + 0.4);
  s.tick(STEP, { ...idle, throw: true });
  assert.equal(s.delivered.size, 1);
  assert.equal(s.score, 100);
  advance(s, HOUSTON_ROUTE.subscribers[1].at + 1.3);
  assert.equal(s.lives, 3);
  assert.ok(s.missed.has(HOUSTON_ROUTE.subscribers[1].id));
});
test("perfect route can be completed, scoring gold and 1200", () => {
  const s = new Simulation();
  s.start();
  let thrown = new Set<string>();
  while (s.mode === "playing") {
    const t = HOUSTON_ROUTE.subscribers.find(
      (a) => !thrown.has(a.id) && Math.abs(a.at - s.time) < 0.12,
    );
    const h = HOUSTON_ROUTE.hazards.find((a) => Math.abs(a.at - s.time) < 0.45);
    if (h) {
      s.x = s.hazardX(h) < 320 ? 400 : 240;
    } else if (t) {
      s.x = t.side === "left" ? 240 : 400;
    } else s.x = 320;
    const fire = Boolean(t);
    if (t) thrown.add(t.id);
    s.tick(STEP, { ...idle, throw: fire });
  }
  assert.equal(s.delivered.size, 12);
  assert.equal(s.reason, "ROUTE COMPLETE");
  assert.equal(s.rating(), "GOLD");
  assert.equal(s.score, 1200);
});
test("all 12 can be delivered via steering inputs and visible openings", () => {
  const s = new Simulation();
  s.start();
  while (s.mode === "playing") {
    let goal = 320;
    const n = HOUSTON_ROUTE.subscribers.find(
      (t) =>
        !s.delivered.has(t.id) &&
        !s.missed.has(t.id) &&
        t.at - s.time <= 2 &&
        t.at - s.time >= -1.1,
    );
    const hazard = HOUSTON_ROUTE.hazards.find(
      (h) => Math.abs(h.at - s.time) < 1.4,
    );
    if (n) goal = n.side === "left" ? 240 : 400;
    else if (hazard) goal = hazard.lane === 0 ? 400 : 240;
    const ready = s.available();
    const fire =
      !!ready && ready.side === s.side() && !s.delivered.has(ready.id);
    s.tick(STEP, {
      left: s.x > goal + 2,
      right: s.x < goal - 2,
      throw: fire,
      jump: false,
    });
  }
  assert.equal(s.reason, "ROUTE COMPLETE");
  assert.equal(s.delivered.size, 12);
  assert.equal(s.rating(), "GOLD");
  assert.equal(s.lives, 3);
  assert.equal(s.score, 1200);
  assert.equal(s.collected.size, 2);
  assert.equal(s.papers, 10);
});
test("cars require steering even when jumping", () => {
  const s = new Simulation();
  s.start();
  const car = HOUSTON_ROUTE.hazards.find((h) => h.kind === "car")!;
  s.time = car.at - 0.01;
  s.x = s.hazardX(car);
  s.jump = 0.38;
  s.tick(STEP, idle);
  assert.equal(s.lives, 2);
});
