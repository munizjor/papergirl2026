import Phaser from "phaser";
import "./styles.css";
import { HOUSTON_ROUTE } from "./route.ts";
import { Simulation, STEP, PLAYER_Y, ROAD_SPEED, deliveryX, DELIVERY_RANGE, isAnimal, type Input } from "./sim.ts";
const W = 640,
  H = 420,
  sim = new Simulation();
const get = <T extends HTMLElement>(id: string) =>
  document.getElementById(id) as T;
const panel = get("panel"),
  overlay = get("overlay"),
  notice = get("notice"),
  pause = get<HTMLButtonElement>("pause"),
  hint = get("hint");
const initialPanel = panel.innerHTML;
let best = 0;
try {
  best = Number(localStorage.getItem("papergirl_houston_best_v1") || 0) || 0;
} catch {}
const held = new Set<string>(),
  pointers = new Map<number, string>();
let throwEdge = false,
  jumpEdge = false;
const active = (key: string) =>
  held.has(key) || Array.from(pointers.values()).includes(key);
function clearInput() {
  held.clear();
  pointers.clear();
  throwEdge = false;
  jumpEdge = false;
  document
    .querySelectorAll("[data-control]")
    .forEach((b) => b.classList.remove("active"));
}
function text(id: string, value: string) {
  const el = get(id);
  if (el.textContent !== value) el.textContent = value;
}
function hud() {
  text("delivered", `${String(sim.delivered.size).padStart(2, "0")} / 12`);
  text("papers", String(sim.papers));
  const secs = Math.max(0, Math.ceil(HOUSTON_ROUTE.duration - sim.time));
  text(
    "time",
    `${Math.floor(secs / 60)}:${String(secs % 60).padStart(2, "0")}`,
  );
  text(
    "lives",
    Array.from({ length: 3 }, (_, i) => (i < sim.lives ? "♥" : "♡")).join(" "),
  );
  text("best", `BEST: ${String(best).padStart(4, "0")}`);
  pause.disabled = sim.mode === "title" || sim.mode === "results";
  pause.textContent = sim.mode === "paused" ? "▶" : "Ⅱ";
  pause.setAttribute(
    "aria-label",
    sim.mode === "paused" ? "Resume game" : "Pause game",
  );
}
function start() {
  (document.activeElement as HTMLElement | null)?.blur();
  clearInput();
  sim.start();
  overlay.classList.add("hidden");
  notice.textContent = "";
  hint.textContent =
    "First stop: follow the gold subscriber marker. Steer into the marked lane, then throw when it flashes.";
  hud();
}
function showTitle() {
  clearInput();
  sim.mode = "title";
  panel.innerHTML = initialPanel;
  overlay.classList.remove("hidden");
  get("start").onclick = start;
  notice.textContent = "";
  hud();
}
function setPaused() {
  if (sim.mode === "playing") {
    sim.pause();
    clearInput();
    panel.innerHTML =
      '<div class="eyebrow">ON THE CURB</div><h1>PAUSED</h1><p>Take a breather. Your route timer is stopped.</p><button id="resume">RESUME ▶</button><button id="return" class="secondary">RETURN TO TITLE</button>';
    overlay.classList.remove("hidden");
    get("resume").onclick = setPaused;
    get("return").onclick = showTitle;
  } else if (sim.mode === "paused") {
    (document.activeElement as HTMLElement | null)?.blur();
    clearInput();
    sim.pause();
    overlay.classList.add("hidden");
  }
  hud();
}
function results() {
  clearInput();
  if (sim.score > best) {
    best = sim.score;
    try {
      localStorage.setItem("papergirl_houston_best_v1", String(best));
    } catch {}
  }
  panel.innerHTML = `<div class="eyebrow">HOUSTON • EDITION 01</div><h1>${sim.reason}<br>${sim.rating()}</h1><p><strong>${sim.delivered.size} / 12 deliveries • ${sim.score} points</strong></p><p class="small">${sim.reason === "ROUTE COMPLETE" ? "8 deliveries earns bronze, 10 silver, all 12 gold." : "Keep your distance from hazards or jump to avoid them."} Best: ${best}.</p><button id="retry">RIDE AGAIN ▶</button><button id="return" class="secondary">RETURN TO TITLE</button>`;
  overlay.classList.remove("hidden");
  get("retry").onclick = start;
  get("return").onclick = showTitle;
  notice.textContent = "";
  hud();
}
const map: Record<string, string> = {
  ArrowLeft: "left",
  a: "left",
  A: "left",
  ArrowRight: "right",
  d: "right",
  D: "right",
  ArrowUp: "jump",
  " ": "throw",
};
window.addEventListener("keydown", (e) => {
  if (e.key === "p" || e.key === "P" || e.key === "Escape") {
    if (sim.mode === "playing" || sim.mode === "paused") {
      e.preventDefault();
      if (!e.repeat) setPaused();
    }
    return;
  }
  if (e.key === "Enter" && sim.mode === "title") {
    e.preventDefault();
    start();
    return;
  }
  const role = map[e.key];
  if (
    !role ||
    sim.mode !== "playing" ||
    (e.target instanceof HTMLButtonElement && e.key === " ")
  )
    return;
  e.preventDefault();
  if (!e.repeat) {
    if (role === "throw") throwEdge = true;
    if (role === "jump") jumpEdge = true;
  }
  held.add(role);
});
window.addEventListener("keyup", (e) => {
  const role = map[e.key];
  if (role) held.delete(role);
});
window.addEventListener("blur", () => {
  if (sim.mode === "playing") setPaused();
  else clearInput();
});
document.addEventListener("visibilitychange", () => {
  if (document.hidden && sim.mode === "playing") setPaused();
});
for (const b of document.querySelectorAll<HTMLButtonElement>(
  "[data-control]",
)) {
  const role = b.dataset.control!;
  b.addEventListener("pointerdown", (e) => {
    e.preventDefault();
    if (sim.mode !== "playing") return;
    b.setPointerCapture(e.pointerId);
    pointers.set(e.pointerId, role);
    b.classList.add("active");
    if (role === "throw") throwEdge = true;
    if (role === "jump") jumpEdge = true;
  });
  const up = (e: PointerEvent) => {
    pointers.delete(e.pointerId);
    if (!Array.from(pointers.values()).includes(role))
      b.classList.remove("active");
  };
  b.addEventListener("pointerup", up);
  b.addEventListener("pointercancel", up);
  b.addEventListener("lostpointercapture", up);
}
get("start").onclick = start;
pause.onclick = setPaused;
class RouteScene extends Phaser.Scene {
  private player!: Phaser.GameObjects.Sprite;
  private shadow!: Phaser.GameObjects.Ellipse;
  private road!: Phaser.GameObjects.TileSprite;
  private grass!: Phaser.GameObjects.TileSprite;
  private walkway: Phaser.GameObjects.TileSprite[] = [];
  private stripes!: Phaser.GameObjects.Graphics;
  private marker!: Phaser.GameObjects.Graphics;
  private paths!: Phaser.GameObjects.Graphics;
  private props: Phaser.GameObjects.Image[] = [];
  private scenery: { sprite: Phaser.GameObjects.Image; at: number }[] = [];
  private houses = new Map<
    string,
    {
      house: Phaser.GameObjects.Image;
      box: Phaser.GameObjects.Image;
      tag: Phaser.GameObjects.Image;
      label: Phaser.GameObjects.Text;
    }
  >();
  private hazards = new Map<
    string,
    { sprite: Phaser.GameObjects.Image; warning: Phaser.GameObjects.Text }
  >();
  private bundles: Phaser.GameObjects.Image[] = [];
  private paper!: Phaser.GameObjects.Image;
  private toss = 0;
  private tossSide = "left";
  private tossX = 320;
  private tossDest = 201;
  private tossAt: number | undefined;
  private accumulator = 0;
  private noticeUntil = 0;
  private lastMode = "title";
  constructor() {
    super("route");
  }
  preload() {
    const base = import.meta.env.BASE_URL + "art/";
    for (const k of [
      "grass-tile",
      "road-tile",
      "walk-tile",
      "skyline",
      "house0",
      "house1",
      "house2",
      "house3",
      "house4",
      "newsbox",
      "streetlamp",
      "flowerbed",
      "tree",
      "mailbox",
      "target",
      "target-done",
      "car0",
      "car1",
      "car2",
      "bin",
      "hydrant",
      "paper",
      "dog0",
      "dog1",
      "dog2",
      "dog3",
      "cat0", "cat1", "cat2", "cat3",
      "rider0",
      "rider1",
      "rider2",
      "rider3",
    ])
      this.load.image(k, base + k + ".png");
  }
  create() {
    this.grass = this.add.tileSprite(0, 0, W, H, "grass-tile").setOrigin(0);
    this.road = this.add.tileSprite(205, 0, 230, H, "road-tile").setOrigin(0);
    this.walkway = [
      this.add.tileSprite(160, 0, 41, H, "walk-tile").setOrigin(0),
      this.add.tileSprite(439, 0, 41, H, "walk-tile").setOrigin(0),
    ];
    const curb = this.add.graphics();
    curb.fillStyle(0xf2d0a0).fillRect(201, 0, 4, H).fillRect(435, 0, 4, H);
    curb.fillStyle(0x1f2629).fillRect(205, 0, 3, H).fillRect(432, 0, 3, H);
    this.stripes = this.add.graphics();
    this.paths = this.add.graphics().setDepth(0.5);
    this.marker = this.add.graphics().setDepth(4);
    const banner = this.add
      .text(12, 8, "06:00 AM  /  HOUSTON", {
        fontFamily: "monospace",
        fontSize: "12px",
        color: "#ffe4a9",
        backgroundColor: "#203b3ad9",
        padding: { x: 7, y: 4 },
      })
      .setDepth(9);
    banner.setShadow(1, 1, "#182b31", 0, true, true);
    for (let i = 0; i < 12; i++) {
      const p = this.add
        .image(
          i % 2 ? 614 : 27,
          0,
          ["tree", "streetlamp", "flowerbed", "hydrant", "newsbox", "tree"][
            i % 6
          ],
        )
        .setOrigin(0.5, 0.9)
        .setScale(i % 3 === 0 ? 0.85 : 1)
        .setDepth(1);
      this.props.push(p);
    }
    for (let at = -2; at < 94; at += 2.8) {
      for (const side of ["left", "right"] as const) {
        if (
          HOUSTON_ROUTE.subscribers.some(
            (s) => s.side === side && Math.abs(s.at - at) < 2.3,
          )
        )
          continue;
        const i = Math.round(at / 2.8);
        if ((i + (side === "left" ? 0 : 1)) % 3 === 0) continue;
        const sprite = this.add
          .image(side === "left" ? 100 : 540, 0, "house" + ((i + 5) % 5))
          .setScale(1.04)
          .setOrigin(0.5, 0.9)
          .setTint(0xc3c9b4)
          .setDepth(1.5);
        this.scenery.push({ sprite, at });
      }
    }
    for (const [i, t] of HOUSTON_ROUTE.subscribers.entries()) {
      const left = t.side === "left",
        x = t.setback ? (left ? 66 : 574) : (left ? 105 : 535),
        boxX = t.setback ? (left ? 153 : 487) : (left ? 201 : 439);
      this.houses.set(t.id, {
        house: this.add
          .image(x, 0, "house" + (i % 5))
          .setScale(1.25)
          .setOrigin(0.5, 0.9)
          .setDepth(2),
        box: this.add
          .image(boxX, 0, "mailbox")
          .setOrigin(0.5, 0.85)
          .setDepth(3),
        tag: this.add.image(boxX, 0, "target").setDepth(5),
        label: this.add
          .text(boxX, 0, `#${String(i + 1).padStart(2, "0")}`, {
            fontSize: "11px",
            fontFamily: "monospace",
            color: "#f8e2ae",
            backgroundColor: "#26372b",
            padding: { x: 3, y: 1 },
          })
          .setOrigin(0.5)
          .setDepth(6),
      });
    }
    for (const [i, h] of HOUSTON_ROUTE.hazards.entries()) {
      const key =
        h.kind === "car" ? "car" + (i % 3) : isAnimal(h) ? h.kind + "0" : h.kind === "trash" ? "bin" : h.kind;
      this.hazards.set(h.id, {
        sprite: this.add
          .image(sim.hazardX(h), 0, key)
          .setOrigin(0.5, 0.8)
          .setScale(h.kind === "car" ? 1 : h.kind === "tree" ? 0.8 : h.kind === "cat" ? 0.8 : 0.9)
          .setAngle(h.kind === "car" && h.direction === "oncoming" ? 180 : 0)
          .setDepth(5),
        warning: this.add
          .text(sim.hazardX(h), 0, "!", {
            fontFamily: "monospace",
            fontSize: "21px",
            color: "#ffd360",
            backgroundColor: "#533936",
            padding: { x: 4, y: 1 },
          })
          .setOrigin(0.5)
          .setDepth(6),
      });
    }
    for (const _ of HOUSTON_ROUTE.bundles)
      this.bundles.push(
        this.add.image(320, 0, "paper").setScale(1.5).setDepth(3),
      );
    this.shadow = this.add
      .ellipse(320, PLAYER_Y, 30, 12, 0x132d2d, 0.5)
      .setDepth(7);
    this.player = this.add
      .sprite(320, PLAYER_Y, "rider0")
      .setOrigin(0.5, 0.94)
      .setScale(1.2)
      .setDepth(8);
    this.paper = this.add
      .image(320, PLAYER_Y, "paper")
      .setScale(0.8)
      .setDepth(11)
      .setVisible(false);
    hud();
  }
  update(_time: number, dtMs: number) {
    if (
      sim.mode === "playing" &&
      (this.lastMode === "title" || this.lastMode === "results")
    ) {
      this.noticeUntil = 0;
      this.toss = 0;
      this.accumulator = 0;
      this.paper.setVisible(false);
    }
    if (sim.mode === "playing") {
      this.accumulator += Math.min(0.12, dtMs / 1000);
      let first = true;
      while (this.accumulator >= STEP) {
        const inp: Input = {
          left: active("left"),
          right: active("right"),
          throw: first && throwEdge,
          jump: first && jumpEdge,
        };
        sim.tick(STEP, inp);
        if (first) {
          throwEdge = false;
          jumpEdge = false;
          first = false;
        }
        this.accumulator -= STEP;
      }
      for (const e of sim.signals.splice(0)) {
        if (e.kind === "throw") {
          this.toss = 0.45;
          this.tossX = sim.x;
          this.tossSide = e.side ?? "left";
          const target = HOUSTON_ROUTE.subscribers.find(s => s.id === e.target);
          this.tossAt = target?.at;
          this.tossDest = target?.setback ? (target.side === "left" ? 153 : 487) : (this.tossSide === "left" ? 201 : 439);
        } else {
          notice.textContent = e.text;
          this.noticeUntil = sim.time + 1.5;
          if (
            e.kind === "crash" &&
            !matchMedia("(prefers-reduced-motion: reduce)").matches
          )
            this.cameras.main.shake(90, 0.003);
        }
      }
    } else this.accumulator = 0;
    if (sim.mode === "results" && this.lastMode !== "results") results();
    this.lastMode = sim.mode;
    hud();
    const t = sim.mode === "title" ? 0 : sim.time,
      scroll = t * ROAD_SPEED;
    this.road.tilePositionY = -scroll;
    this.grass.tilePositionY = -scroll;
    for (const a of this.walkway) a.tilePositionY = -scroll;
    this.stripes.clear().fillStyle(0xe4c370, 0.85);
    for (let y = -40 + (scroll % 64); y < H; y += 64)
      this.stripes.fillRect(317, y, 6, 28);
    this.stripes.fillStyle(0x9db0a0, 0.65);
    for (let y = scroll % 96; y < H; y += 96) {
      this.stripes.fillRect(209, y, 5, 18);
      this.stripes.fillRect(426, y, 5, 18);
    }
    for (const [i, p] of this.props.entries()) {
      p.y = ((scroll * 0.99 + i * 111) % (H + 150)) - 80;
    }
    for (const s of this.scenery) {
      const y = PLAYER_Y + (t - s.at) * ROAD_SPEED;
      s.sprite.setY(y).setVisible(y > -95 && y < H + 100);
    }
    const next = HOUSTON_ROUTE.subscribers.find(
      (s) =>
        !sim.delivered.has(s.id) && !sim.missed.has(s.id) && s.at + 1.1 >= t,
    );
    const available = sim.available();
    this.marker.clear();
    this.paths.clear();
    for (const s of HOUSTON_ROUTE.subscribers) {
      const a = this.houses.get(s.id)!;
      const y = PLAYER_Y + (t - s.at) * ROAD_SPEED,
        visible = y > -90 && y < H + 70;
      const delivered = sim.delivered.has(s.id),
        on = available?.id === s.id;
      const boxX = s.setback ? (s.side === "left" ? 153 : 487) : (s.side === "left" ? 201 : 439);
      for (const obj of Object.values(a)) obj.setVisible(visible);
      if (!visible) continue;
      a.house.y = y;
      if (s.setback) {
        // Walk leading from the deeper porch to the outer sidewalk edge.
        const left = s.side === "left";
        this.paths.fillStyle(0xc9b28a, 0.7)
          .fillRect(left ? 82 : 487, y - 18, 71, 12);
      }
      a.box.y = y;
      a.tag.y = y - 34;
      a.label.y = y - 48;
      a.tag.setTexture(delivered ? "target-done" : "target");
      a.tag.setAlpha(delivered ? 0.75 : on ? 1 : 0.65);
      a.label.setColor(on ? "#fff57f" : "#e4e6bf");
      if (on) {
        this.marker.lineStyle(2, 0xf5ef80, 1).strokeCircle(boxX, y - 10, 17);
        const cx = deliveryX(s);
        const leftEdge = s.setback ? (s.side === "left" ? 170 : 438) : cx - DELIVERY_RANGE;
        const width = s.setback ? 35 : DELIVERY_RANGE * 2;
        this.marker
          .fillStyle(0x95f7b2, 0.25)
          .fillRect(leftEdge, PLAYER_Y - 34, width, 43);
        this.marker
          .lineStyle(2, 0xa0eea4, 0.9)
          .strokeRect(leftEdge, PLAYER_Y - 34, width, 43);
      }
    }
    for (const h of HOUSTON_ROUTE.hazards) {
      const a = this.hazards.get(h.id)!;
      const x = sim.hazardX(h), y = sim.hazardY(h),
        visible = y > -65 && y < H + 60;
      a.sprite.setVisible(visible).setPosition(x, y);
      if (isAnimal(h)) {
        a.sprite.setTexture(h.kind + (Math.floor(t * (sim.chasing(h) ? 12 : 5)) % 4));
        a.sprite.setFlipX(sim.x > x);
      }
      const warning = h.at - t > 0 && h.at - t < 2.6;
      a.warning
        .setText(isAnimal(h) && sim.chasing(h) ? "CHASE!" : "!")
        .setVisible(visible && !sim.hit.has(h.id) && (warning || sim.chasing(h)))
        .setPosition(x, Math.max(25, y - (h.kind === "tree" ? 62 : 45)));
    }
    for (const [i, b] of HOUSTON_ROUTE.bundles.entries()) {
      const at = typeof b === "number" ? b : b.at;
      this.bundles[i]
        .setY(PLAYER_Y + (t - at) * ROAD_SPEED)
        .setVisible(!sim.collected.has(i) && Math.abs(at - t) < 4);
    }
    const altitude =
      sim.jump > 0 ? Math.sin(Math.PI * (1 - sim.jump / 0.76)) * 42 : 0;
    this.player
      .setX(sim.x)
      .setY(PLAYER_Y - altitude)
      .setTexture("rider" + (Math.floor(t * 10) % 4))
      .setAlpha(sim.invuln > 0 && Math.floor(t * 12) % 2 === 0 ? 0.45 : 1);
    this.shadow.setX(sim.x).setScale(1 - altitude / 100);
    if (this.toss > 0 && sim.mode === "playing") {
      this.toss = Math.max(0, this.toss - dtMs / 1000);
      const k = 1 - this.toss / 0.45;
      this.paper
        .setVisible(this.toss > 0)
        .setPosition(
          Phaser.Math.Linear(
            this.tossX,
            this.tossDest,
            k,
          ),
          Phaser.Math.Linear(PLAYER_Y - 18, this.tossAt === undefined ? PLAYER_Y - 18 : sim.y(this.tossAt) - 11, k) - Math.sin(Math.PI * k) * 28,
        )
        .setAngle(k * 360);
    } else this.paper.setVisible(false);
    if (sim.mode === "playing") {
      if (sim.time >= this.noticeUntil) {
        notice.textContent = available
          ? sim.canDeliver(available) ? `THROW ${available.side.toUpperCase()}!` : `${available.side.toUpperCase()} ${available.setback ? "SIDEWALK" : "ROAD LANE"}!`
          : next
            ? `NEXT: ${next.side.toUpperCase()} ${next.setback ? "SIDEWALK" : "ROAD"} IN ${Math.max(0, Math.ceil(next.at - t))}s`
            : "FINISH THE ROUTE";
      }
      hint.textContent =
        sim.time < 18
          ? "Gold marker = subscriber. Ride into the highlighted road or sidewalk lane, then throw."
          : "Cars move on the road. Steer around trees and mailboxes; jump bins, outride pets. Setback houses need the sidewalk.";
    }
  }
}
new Phaser.Game({
  type: Phaser.AUTO,
  parent: "game",
  width: W,
  height: H,
  backgroundColor: "#315145",
  pixelArt: true,
  roundPixels: true,
  antialias: false,
  scale: { mode: Phaser.Scale.FIT, autoCenter: Phaser.Scale.CENTER_BOTH },
  scene: [RouteScene],
  audio: { noAudio: true },
});
