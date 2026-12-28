import Phaser from "phaser";
import "./styles.css";
import { nextOpening, previousOpening, readSound, saveSound, hudTime, routeResultRows, PAD_BUTTONS, type OpeningStage } from "./opening.ts";
import { TitleAudio, type MusicCue } from "./title-audio.ts";
import { drawRailroad, drawRailroadSigns, drawFreightCars } from "./railroad.ts";
import { runConfig, formatLives } from "./run-config.ts";
import { ControlState, bindControlButtons, type ControlRole } from "./controls.ts";
import { HOUSTON_ROUTE, BUILDINGS, EDGE_PROPS, EDITION_HAZARDS, RAILROAD_CROSSINGS, refillBundleY, railroadCrossingY, type Building } from "./route.ts";
import { DAWN,dawnEnabled,dawnVisible,lampPose,poolPixels,lightWeight,dawnVehicleTint } from "./lighting.ts";
import { oakVisual,sceneryGroundDepth,OAK_FRAME_WIDTH,OAK_FRAME_HEIGHT } from "./oaks.ts";
import { buildingFrame, buildingLandmarkName, buildingDisplayWidth, buildingWalkway, walkwayPoints, walkwayOutline, BUILDING_FRAME_WIDTH, BUILDING_FRAME_HEIGHT } from "./buildings.ts";
import { trafficPose, trafficVisual, editionTraffic, trafficScale, RIDER_SCALE, RIDER_MULTIPLIER, SUV_WIDTH, SUV_LENGTH, CAR_MULTIPLIER } from "./traffic.ts";
import { gameplayCameraLayout, portraitScrollLeft, WORLD_WIDTH, BASE_BOTTOM, WORLD_TOP, WORLD_BOTTOM } from "./layout.ts";
import { Simulation, STEP, PLAYER_Y, ROAD_SPEED, BOOST_FACTOR, deliveryX, DELIVERY_RANGE, isAnimal, type Input, type Mode } from "./sim.ts";
const W = WORLD_WIDTH,
  H = BASE_BOTTOM,
  WORLD_HEIGHT = WORLD_BOTTOM - WORLD_TOP,
  sim = new Simulation();
let cameraBottom=BASE_BOTTOM, cameraLeft=0, portraitCamera=false;
const get = <T extends HTMLElement>(id: string) =>
  document.getElementById(id) as T;
const panel = get("panel"),
  overlay = get("overlay"),
  notice = get("notice"),
  pause = get<HTMLButtonElement>("pause"),
  hint = get("hint"),
  controlPanel = get("control-panel");
const audio = new TitleAudio();
let storage: Storage | undefined;
try { storage=window.localStorage; } catch {}
audio.enabled=readSound(storage);
let menuStage: OpeningStage = "opening";
let routeReady=false;
const artBase = import.meta.env.BASE_URL + "art/";
const speaker = (enabled:boolean) => `<svg viewBox="0 0 20 16" aria-hidden="true"><path d="M2 6h4l5-4v12l-5-4H2z"/>${enabled?'<path d="M14 4l3 4-3 4"/>':'<path d="m14 5 5 6m0-6-5 6"/>'}</svg>`;
function paintSound(){
 const button=document.getElementById("sound-toggle");
 if(!button)return;
 button.innerHTML=speaker(audio.enabled)+(audio.enabled?"SOUND ON":"SOUND OFF");
 button.setAttribute("aria-pressed",String(audio.enabled));
}
function toggleSound(){
 audio.enabled=!audio.enabled;saveSound(audio.enabled,storage);paintSound();
 if(audio.enabled)void audio.start("title").catch(()=>{});else audio.stop(true);
}
function menuPrimary(){return get<HTMLButtonElement>(menuStage==="opening"?"continue":menuStage==="city"?"city-houston":"start");}
function menuAdvance(){
 if(sim.mode!=="title")return;
 const next=nextOpening(menuStage);
 if(next==="route"){start();return;}
 showOpening(next);if(audio.enabled)void audio.start("title").catch(()=>{});
}
function menuBack(){if(sim.mode==="title"&&menuStage!=="opening")showOpening(previousOpening(menuStage));}
function showOpening(stage:OpeningStage){
 menuStage=stage;
 document.body.classList.add("opening-mode");
 overlay.classList.remove("hidden","story-overlay");overlay.classList.add("opening-overlay");
 panel.classList.remove("story-panel");panel.classList.add("opening-panel");
 const utility='<button id="sound-toggle" class="menu-sound" type="button" aria-label="Sound"></button>';
 if(stage==="opening")panel.innerHTML=`<section class="opening-title" aria-label="Papergirl 2026"><div class="story-frame title-frame"><picture><source media="(max-width:700px) and (orientation:portrait)" srcset="${artBase}title-mobile.webp"><img src="${artBase}title-desktop.webp" alt="Papergirl 2026 title artwork, the paper girl with her pink bicycle and newspapers"></picture><span class="title-original-start" aria-hidden="true"></span><span class="title-original-sound" aria-hidden="true"></span><span class="year-shine" aria-hidden="true"></span><button id="continue" type="button" class="menu-primary press-start"><i class="menu-cursor" aria-hidden="true"></i>PRESS START</button>${utility}</div></section>`;
 else if(stage==="city")panel.innerHTML=`<section class="opening-content city-content"><h1>SELECT CITY</h1><div class="city-list"><button id="city-houston" type="button" class="menu-primary city-row"><i class="menu-cursor" aria-hidden="true"></i><span>HOUSTON, TX</span></button><button type="button" class="city-row future" disabled><span>MINNEAPOLIS, MN</span><small>COMING SOON</small></button><button type="button" class="city-row future" disabled><span>LOS ANGELES, CA</span><small>COMING SOON</small></button></div><button id="menu-back" class="menu-back" type="button">‹ BACK</button></section>${utility}`;
 else panel.innerHTML=`<section class="opening-content briefing-content"><div class="opening-kicker">HOUSTON / 6:00 AM</div><h1>THE MORNING ROUTE</h1><div class="briefing-story"><p>The streetlights are still on.<br>ICE is out before sunrise. So are you.</p><p>Hit marked mailboxes before time runs out.<br>Grab paper bundles on the sidewalk.</p><dl class="briefing-controls"><div><dt>HOLD UP</dt><dd>Pedal</dd></div><div><dt>LEFT / RIGHT</dt><dd>Steer</dd></div><div><dt>A</dt><dd>Jump</dd></div><div><dt>B</dt><dd>Throw</dd></div></dl><p class="keyboard-help">KEYBOARD: ← → or A/D steer · ↑/W pedal · J/↓ jump · SPACE throw · P pause</p></div><button id="start" type="button" class="menu-primary" ${routeReady?"":"aria-busy='true'"}><i class="menu-cursor" aria-hidden="true"></i>START ROUTE</button><button id="menu-back" class="menu-back" type="button">BACK</button></section>${utility}`;
 get("sound-toggle").onclick=toggleSound;paintSound();
 menuPrimary().onclick=menuAdvance;
 document.getElementById("menu-back")?.addEventListener("click",menuBack);
 menuPrimary().focus({preventScroll:true});
}
function opening(play=false){
 showOpening("opening");
 if(play&&audio.enabled)void audio.start("title").catch(()=>{});
}
function resetPanelStyle() {
 document.body.classList.remove("opening-mode","edition-interstitial");
 overlay.classList.remove("story-overlay","opening-overlay");panel.classList.remove("story-panel","opening-panel");
}
function cutscene(mode: "story-arrest" | "story-arrival") {
  clearInput(); notice.textContent = "";
  const arrest = mode === "story-arrest";
  panel.classList.add("story-panel");
  overlay.classList.add("story-overlay");
  panel.innerHTML = `<div class="story-frame cutscene-frame ${arrest?"arrest-frame":"arrival-frame"}"><img src="${artBase}${arrest?"tito-stop":"tito-detention"}.webp" alt="${arrest?"Illustrated roadside encounter; the bicycle and newspapers lie beside the stopped delivery rider.":"Illustrated arrival at Dilley, Texas; the rider is escorted to the facility."}">${arrest?'<span class="roof-light blue" aria-hidden="true"></span><span class="roof-light red" aria-hidden="true"></span><span class="loose-paper" aria-hidden="true"></span>':'<span class="flag-ripple flag-us" aria-hidden="true"></span><span class="flag-ripple flag-tx" aria-hidden="true"></span>'}</div><div class="scene-caption" role="status">${arrest?"HOUSTON • ROADSIDE STOP":"DILLEY • ARRIVAL"}</div>`;
  overlay.classList.remove("hidden");
}

const config = runConfig(window.location.search);
let best = 0;
try {
  best = Number(localStorage.getItem(config.bestScoreKey) || 0) || 0;
} catch {}
const controls = new ControlState();
bindControlButtons(document, controls, () => sim.mode === "playing");
function clearInput() { controls.clear(); }
function text(id: string, value: string) {
  const el = get(id);
  if (el.textContent !== value) el.textContent = value;
}
function hud() {
 const title=sim.mode==="title";
 const delivered=title?0:sim.delivered.size;
 const goal=HOUSTON_ROUTE.subscribers.length;
 const papers=title?16:sim.papers;
 const secs=title?HOUSTON_ROUTE.duration:Math.max(0,Math.ceil(HOUSTON_ROUTE.duration-sim.time));
 const lives=title?config.startingLives:sim.lives;
 const score=title?0:sim.score;
 text("delivered",String(delivered).padStart(2,"0")+"/"+goal);
 text("papers",String(papers));text("time",hudTime(secs));
 text("lives",formatLives(lives).replace(/ /g,""));text("score",String(score).padStart(4,"0"));
 const labels:Record<string,string>={"delivery-group":`Delivered ${delivered} of ${goal}`,"papers-group":`${papers} papers remaining`,"time-group":`${secs} seconds remaining`,"lives-group":`${lives} bike lives remaining`,"score-group":`${score} points`};
 for(const [id,label] of Object.entries(labels)){const el=get(id);if(el.getAttribute("aria-label")!==label)el.setAttribute("aria-label",label);}
 controlPanel.inert=sim.mode!=="playing"||sim.railWaiting;
 pause.disabled=sim.mode!=="playing"&&sim.mode!=="paused";
 pause.textContent=sim.mode==="paused"?"▶":"Ⅱ";
 pause.setAttribute("aria-label",sim.mode==="paused"?"Resume game":"Pause game");
}
function start() {
 if(!routeReady || !(sim.mode==="title"&&menuStage==="briefing"||sim.mode==="results"))return;
 (document.activeElement as HTMLElement|null)?.blur();
 clearInput();audio.stop();resetPanelStyle();
 sim.start(config.startingLives);
 void audio.start("route").catch(()=>{});
 overlay.classList.add("hidden");notice.textContent="";
 requestAnimationFrame(adaptViewport);
 hint.textContent="First stop: follow the gold subscriber marker. Hold FORWARD to pedal faster; release to coast.";
 hud();
}
function showTitle() {
  clearInput();
  saveBest();
  sim.mode = "title";
  opening(true);
  overlay.classList.remove("hidden");
  notice.textContent = "";
  hud();
}
function setPaused() {
  if (sim.mode === "playing") {
    sim.pause();
    audio.stop();
    clearInput();
    resetPanelStyle();
    overlay.classList.add("opening-overlay");panel.classList.add("opening-panel");
    panel.innerHTML = '<section class="opening-content pause-content"><h1>PAUSED</h1><button id="resume" type="button" class="menu-primary pause-choice"><i class="menu-cursor" aria-hidden="true"></i>RESUME</button><button id="return" type="button" class="menu-primary pause-choice"><i class="menu-cursor" aria-hidden="true"></i>RETURN TO TITLE</button></section>';
    overlay.classList.remove("hidden");
    get("resume").onclick=setPaused;
    get("return").onclick=showTitle;
    get<HTMLButtonElement>("resume").focus({preventScroll:true});
  } else if (sim.mode === "paused") {
    (document.activeElement as HTMLElement | null)?.blur();
    clearInput();
    sim.pause();resetPanelStyle();
    overlay.classList.add("hidden");
  }
  hud();
}
function saveBest() {
  if (sim.score > best) {
    best = sim.score;
    try {localStorage.setItem(config.bestScoreKey, String(best));} catch {}
  }
}
function editionBreak() {
 resetPanelStyle();clearInput();saveBest();
 document.body.classList.add("edition-interstitial");
 overlay.classList.add("opening-overlay");panel.classList.add("opening-panel");
 panel.innerHTML = `<section class="opening-content edition-summary edition-break"><div class="opening-kicker">HOUSTON / NEXT EDITION</div><h1>EDITION ${sim.edition}</h1><p>Edition ${sim.edition-1}: ${sim.lastEditionDelivered}/${HOUSTON_ROUTE.subscribers.length} papers delivered.</p><p class="rating-stamp">${sim.lastEditionRating}</p><p><strong>${sim.totalDelivered} total deliveries · ${sim.score} points</strong></p><p>Bike lives carried over. Fresh papers loaded.<br>Get ready for the next route!</p><div class="edition-progress" role="progressbar" aria-label="Next edition starts automatically"><i id="edition-progress"></i></div></section>`;
 overlay.classList.remove("hidden");notice.textContent="";
}
function results() {
 resetPanelStyle();clearInput();saveBest();
 overlay.classList.add("opening-overlay");panel.classList.add("opening-panel");
 const rows=routeResultRows({edition:sim.edition,delivered:sim.delivered.size,totalDelivered:sim.totalDelivered,score:sim.score,completedEditions:sim.completedEditions,best,speedFactor:sim.speedFactor,goal:HOUSTON_ROUTE.subscribers.length});
 panel.innerHTML=`<section class="opening-content pause-content results-content"><div class="opening-kicker">HOUSTON / EDITION ${sim.edition}</div><h1>ROUTE ENDED</h1><dl class="results-stats">${rows.map(([label,value])=>`<div><dt>${label}</dt><dd>${value}</dd></div>`).join("")}</dl><button id="retry" type="button" class="menu-primary pause-choice"><i class="menu-cursor" aria-hidden="true"></i>RIDE AGAIN</button><button id="return" type="button" class="menu-primary pause-choice"><i class="menu-cursor" aria-hidden="true"></i>RETURN TO TITLE</button></section>`;
 overlay.classList.remove("hidden");
 get("retry").onclick=start;get("return").onclick=showTitle;get<HTMLButtonElement>("retry").focus({preventScroll:true});
 notice.textContent="";hud();
}
const map: Record<string, ControlRole> = {
  ArrowLeft: "left",
  a: "left",
  A: "left",
  ArrowRight: "right",
  d: "right",
  D: "right",
  ArrowUp: "forward",
  w: "forward",
  W: "forward",
  ArrowDown: "jump",
  j: "jump",
  J: "jump",
  " ": "throw",
};
function menuFocus(delta:number){
 const focusable=Array.from(panel.querySelectorAll<HTMLButtonElement>("button:not(:disabled)"));
 const i=focusable.indexOf(document.activeElement as HTMLButtonElement);
 focusable[(i<0?0:(i+delta+focusable.length)%focusable.length)]?.focus({preventScroll:true});
}
window.addEventListener("keydown",e=>{
 if((sim.mode==="paused"||sim.mode==="results")&&(e.key==="ArrowUp"||e.key==="ArrowDown")){e.preventDefault();if(!e.repeat)menuFocus(e.key==="ArrowUp"?-1:1);return;}
 if(sim.mode==="title"){
  if(e.key==="Escape"){e.preventDefault();if(!e.repeat)menuBack();return;}
  if(e.key==="ArrowUp"||e.key==="ArrowDown"){e.preventDefault();if(!e.repeat)menuFocus(e.key==="ArrowUp"?-1:1);return;}
  if(e.key==="Enter"||e.key===" "){
   e.preventDefault();
   if(!e.repeat)(document.activeElement instanceof HTMLButtonElement&&panel.contains(document.activeElement)?document.activeElement:menuPrimary()).click();
   return;
  }
  return;
 }
 if(e.key==="p"||e.key==="P"||e.key==="Escape"){
  if(sim.mode==="playing"||sim.mode==="paused"){e.preventDefault();if(!e.repeat)setPaused();}return;
 }
 const role=map[e.key];
 if(!role||sim.mode!=="playing"||(e.target instanceof HTMLButtonElement&&e.key===" "))return;
 e.preventDefault();if(!e.repeat)controls.pressKey(role,e.code||e.key.toLowerCase());
});
window.addEventListener("keyup", (e) => {
  controls.release(`key:${e.code || e.key.toLowerCase()}`);
});
window.addEventListener("blur", () => {
  if (sim.mode === "playing") setPaused();
  else clearInput();
});
document.addEventListener("visibilitychange", () => {
  if (document.hidden) {
    if(sim.mode==="playing")setPaused();
    audio.stop();
  }else if(sim.mode==="title")void audio.start("title").catch(()=>{});
  else if(sim.mode==="story-arrest"||sim.mode==="story-arrival")void audio.start("sad").catch(()=>{});
  else if(sim.mode==="story-stop")void audio.start("pursuit").catch(()=>{});
});
window.addEventListener("pagehide", ()=>{clearInput();audio.stop();});
window.addEventListener("orientationchange", clearInput);
const full=get<HTMLButtonElement>("fullscreen");
const shell=document.querySelector<HTMLElement>(".shell")!;
function immersive(active:boolean) {
  document.body.classList.toggle("immersive",active);
  full.setAttribute("aria-pressed",String(active));
  full.setAttribute("aria-label",active?"Exit expanded game":"Expand game");
  full.title=active?"Exit expanded game":"Expand game";
  clearInput();
}
let nativeFullscreen=false;
full.onclick=async()=>{
  if(document.body.classList.contains("immersive")) {
    immersive(false);
    if(document.fullscreenElement) try { await document.exitFullscreen(); } catch {}
  } else {
    immersive(true);
    if(shell.requestFullscreen && document.fullscreenEnabled) {
      try { await shell.requestFullscreen(); nativeFullscreen=true; } catch { /* Safari CSS expansion remains usable */ }
    }
  }
};
document.addEventListener("fullscreenchange",()=>{
  if(document.fullscreenElement===shell){ nativeFullscreen=true;immersive(true); }
  else if(nativeFullscreen){ nativeFullscreen=false;immersive(false); }
});
let padPrevious=new Set<string>(), padBlocked=new Set<string>();
function pollGamepad(){
 const pad=Array.from(navigator.getGamepads?.()??[]).find(p=>p?.connected&&p.mapping==="standard");
 const held=new Set<string>();
 if(pad&&!document.hidden){
  const pressed=(index:number)=>!!pad.buttons[index]?.pressed;
  const axes=pad.axes;
  for(const [role,index] of Object.entries({left:PAD_BUTTONS.left,right:PAD_BUTTONS.right,forward:PAD_BUTTONS.forward,jump:PAD_BUTTONS.jump,throw:PAD_BUTTONS.throw,down:PAD_BUTTONS.down,pause:PAD_BUTTONS.pause}))if(pressed(index))held.add(role);
  if((axes[0]??0)<-.55)held.add("left");if((axes[0]??0)>.55)held.add("right");
  if((axes[1]??0)<-.55)held.add("forward");if((axes[1]??0)>.55)held.add("down");
 }
 for(const role of padBlocked)if(!held.has(role))padBlocked.delete(role);
 const edge=(role:string)=>held.has(role)&&!padPrevious.has(role)&&!padBlocked.has(role);
 if(sim.mode==="title"){
  if(edge("forward"))menuFocus(-1);
  if(edge("down"))menuFocus(1);
  if(edge("throw"))menuBack();
  if(edge("jump")||edge("pause")){
   const active=document.activeElement;
   (active instanceof HTMLButtonElement&&panel.contains(active)?active:menuPrimary()).click();
   for(const role of held)padBlocked.add(role);
  }
 }else if(sim.mode==="results"){
  if(edge("forward"))menuFocus(-1);
  if(edge("down"))menuFocus(1);
  if(edge("jump")||edge("pause")){
   const active=document.activeElement;
   (active instanceof HTMLButtonElement&&panel.contains(active)?active:get<HTMLButtonElement>("retry")).click();
   for(const role of held)padBlocked.add(role);
  }
 }else if(sim.mode==="paused"||sim.mode==="playing"){
  if(sim.mode==="paused"){
   if(edge("forward"))menuFocus(-1);
   if(edge("down"))menuFocus(1);
   if(edge("jump")){
    const active=document.activeElement;
    (active instanceof HTMLButtonElement&&panel.contains(active)?active:get<HTMLButtonElement>("resume")).click();
    for(const role of held)padBlocked.add(role);
   }else if(edge("throw")){setPaused();for(const role of held)padBlocked.add(role);}
  }
  if(edge("pause")){setPaused();for(const role of held)padBlocked.add(role);}
  if(sim.mode==="playing")for(const role of ["left","right","forward","jump","throw"] as const){
    if(held.has(role)&&!padBlocked.has(role))controls.press("pad:"+role,role);else controls.release("pad:"+role);
  }else for(const role of ["left","right","forward","jump","throw"])controls.release("pad:"+role);
 }
 padPrevious=held;requestAnimationFrame(pollGamepad);
}
requestAnimationFrame(pollGamepad);
opening();
pause.onclick = setPaused;
class RouteScene extends Phaser.Scene {
  private player!: Phaser.GameObjects.Sprite;
  private shadow!: Phaser.GameObjects.Ellipse;
  private paceFX!: Phaser.GameObjects.Graphics;
  private road!: Phaser.GameObjects.TileSprite;
  private grass!: Phaser.GameObjects.TileSprite;
  private walkway: Phaser.GameObjects.TileSprite[] = [];
  private stripes!: Phaser.GameObjects.Graphics;
  private marker!: Phaser.GameObjects.Graphics;
  private paths!: Phaser.GameObjects.Graphics;
  private lots!: Phaser.GameObjects.Graphics;
  private junctionMarkings!: Phaser.GameObjects.Graphics;
  private railroad!: Phaser.GameObjects.Graphics;
  private railroadSigns!:Phaser.GameObjects.Graphics;
  private freight!: Phaser.GameObjects.Graphics;
  private railEngine!: Phaser.GameObjects.Image;
  private lastRailWaiting=false;
  private junctions: { at:number; road:Phaser.GameObjects.TileSprite }[] = [];
  private props: { sprite: Phaser.GameObjects.Image; at:number; id:string; tree:boolean }[] = [];
  private oakShadows!:Phaser.GameObjects.Graphics;
  private dawnAmbient!:Phaser.GameObjects.Rectangle;
  private dawnWasLit=false;
  private readonly dawnOn=dawnEnabled(import.meta.env.DEV,new URLSearchParams(location.search).get("lighting"));
  private lamps:{at:number;x:number;pool:Phaser.GameObjects.Image;overhang:Phaser.GameObjects.Image;halo:Phaser.GameObjects.Image;bulb:Phaser.GameObjects.Rectangle}[]=[];
  private createLightTexture(key:string,rx:number,ry:number,color:number,intensity:number){
    if(this.textures.exists(key))return;
    const p=poolPixels(rx,ry,color,intensity),texture=this.textures.createCanvas(key,p.w,p.h);
    if(!texture)throw Error("Unable to create dawn light texture");
    const pixels=texture.context.createImageData(p.w,p.h);pixels.data.set(p.rgba);
    texture.context.putImageData(pixels,0,0);texture.refresh();texture.setFilter(Phaser.Textures.FilterMode.NEAREST);
  }

  private streetCanopies=new Map<string,Phaser.GameObjects.Image>();
  private styleOak(sprite:Phaser.GameObjects.Image,id:string,x:number,y=0){
    const v=oakVisual(id,x,sim.edition);
    if(sprite.texture.key!=="houston-oaks"||Number(sprite.frame.name)!==v.atlasFrame) sprite.setTexture("houston-oaks",v.atlasFrame);
    sprite.setDisplaySize(v.width,v.height).setOrigin(v.origin,1).setFlipX(false).setDepth(sceneryGroundDepth(y));
    if(v.rootCrop)sprite.setCrop(0,0,OAK_FRAME_WIDTH,OAK_FRAME_HEIGHT-v.rootCrop);
    else sprite.setCrop();
    sprite.setY(Math.round(y+v.groundOffset));
    return v;
  }
  private oakShadow(id:string,x:number,y:number){
    const v=oakVisual(id,x,sim.edition);
    this.oakShadows.fillStyle(0x263b2d,.09).fillEllipse(v.shadowX,y-14,v.shadowWidth,40);
    this.oakShadows.fillStyle(0x263b2d,.12).fillEllipse(v.shadowX,y-11,v.shadowWidth*.86,28);
  }
  private scenery: { sprite: Phaser.GameObjects.Image; at: number; building: Building; landmarkLabel?: Phaser.GameObjects.Text }[] = [];
  private buildingEdition = 0;
  private houseVisual(sprite:Phaser.GameObjects.Image,b:Building) {
    const frame=buildingFrame(b,sim.edition);
    if(frame!==undefined) sprite.setTexture("houston-buildings",frame).setDisplaySize(buildingDisplayWidth(b),buildingDisplayWidth(b)*BUILDING_FRAME_HEIGHT/BUILDING_FRAME_WIDTH).setOrigin(.5,1);
  }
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
  private storySUVs: Phaser.GameObjects.Image[]=[];
  private storyLabels: Phaser.GameObjects.Text[]=[];
  private musicCue: MusicCue|null=null;
  private storyLights!: Phaser.GameObjects.Graphics;
  private lastStoryStage: string | null = null;
  private special!: Phaser.GameObjects.Image;
  private specialShadow!: Phaser.GameObjects.Ellipse;
  private specialWarning!: Phaser.GameObjects.Text;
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
      "newsbox",
      "mailbox",
      "target",
      "target-done",
      "car0",
      "car1",
      "car2",
      "car-front0",
      "car-front1",
      "car-front2",
      "car-left0", "car-left1", "car-left2",
      "car-right0", "car-right1", "car-right2",
      ...["rear","front","left","right","up-right","down-right","down-left","up-left"].map(direction=>"delorean-"+direction),
      ...["up-right","down-right","down-left","up-left"].flatMap(direction=>[0,1,2].map(i=>"car-"+direction+i)),
      "bin",
      "hydrant",
      "paper",
      "refill-bundle",
      ...(["dog","cat"] as const).filter(kind=>HOUSTON_ROUTE.hazards.some(h=>h.kind===kind)).flatMap(kind=>[0,1,2,3].map(i=>kind+i)),
      "rider0",
      "rider1",
      "rider2",
      "rider3",
    ])
      this.load.image(k, base + k + ".png" + (/^car(?:-(?:front|left|right|up-right|down-right|up-left|down-left))?[0-2]$/.test(k) ? "?v=traffic-v17" : ""));
    this.load.spritesheet("dawn-streetlights",base+"dawn-streetlights.png",{frameWidth:DAWN.lampWidth,frameHeight:DAWN.lampHeight});
    this.load.spritesheet("houston-oaks",base+"houston-oaks.png",{frameWidth:OAK_FRAME_WIDTH,frameHeight:OAK_FRAME_HEIGHT});
    this.load.spritesheet("houston-buildings",base+"houston-buildings.png",{frameWidth:BUILDING_FRAME_WIDTH,frameHeight:BUILDING_FRAME_HEIGHT});
    this.load.image("tito-rider-wait",artBase+"tito-rider-wait.png");
    for (const k of ["swanga-burgundy", "swanga-gold", "landmark-astrodome", "landmark-monument", "landmark-space-center", "story-suv", ...Array.from({length:9},(_,i)=>"tito-rider"+i)]) {
      const file = k.startsWith("swanga-") ? "tito-"+k : k.startsWith("landmark-") ? k.replace("landmark-","tito-") : k==="story-suv" ? "tito-suv" : "tito-rider-"+(["straight","left","right"][Math.floor(Number(k.at(-1))/3)])+"-"+(Number(k.at(-1))%3);
      this.load.image(k, base+file+".png");
    }
    for (const kind of EDITION_HAZARDS) this.load.image("edition-"+kind, base+"edition-"+kind+".png");
  }
  create() {
    this.grass = this.add.tileSprite(0, WORLD_TOP, W, WORLD_HEIGHT, "grass-tile").setOrigin(0);
    this.road = this.add.tileSprite(205, WORLD_TOP, 230, WORLD_HEIGHT, "road-tile").setOrigin(0);
    this.walkway = [
      this.add.tileSprite(160, WORLD_TOP, 41, WORLD_HEIGHT, "walk-tile").setOrigin(0),
      this.add.tileSprite(439, WORLD_TOP, 41, WORLD_HEIGHT, "walk-tile").setOrigin(0),
    ];
    const curb = this.add.graphics();
    curb.fillStyle(0xf2d0a0).fillRect(201, WORLD_TOP, 4, WORLD_HEIGHT).fillRect(435, WORLD_TOP, 4, WORLD_HEIGHT);
    curb.fillStyle(0x1f2629).fillRect(205, WORLD_TOP, 3, WORLD_HEIGHT).fillRect(432, WORLD_TOP, 3, WORLD_HEIGHT);
    this.stripes = this.add.graphics();
    this.lots = this.add.graphics().setDepth(.25);
    this.paths = this.add.graphics().setDepth(0.5);
    this.oakShadows = this.add.graphics().setDepth(.97);
    this.createLightTexture("dawn-pool",DAWN.radiusX,DAWN.radiusY,DAWN.lamp,DAWN.intensity);
    this.createLightTexture("dawn-halo",7,6,DAWN.lamp,.36);
    // Grade the terrain, cross streets, rails, and walks before local
    // amber pools. World sprites share the same grade via tint; UI does not.
    // This keeps the lamps bright without painting light through rooftops.
    this.dawnAmbient=this.add.rectangle(W/2,(WORLD_TOP+WORLD_BOTTOM)/2,W,WORLD_HEIGHT,DAWN.ambient)
      .setBlendMode(Phaser.BlendModes.MULTIPLY).setDepth(.91).setVisible(false);

    // Mask canopy overlays to both public sidewalks and asphalt. The original depth-sorted tree
    // remains in its yard; the road portion draws above the moving rider and
    // passing traffic without changing any collision geometry.
    const canopyMaskGraphics=this.make.graphics({x:0,y:0},false);
    canopyMaskGraphics.fillStyle(0xffffff).fillRect(160,WORLD_TOP,320,WORLD_HEIGHT);
    const canopyMask=canopyMaskGraphics.createGeometryMask();
    for(const j of HOUSTON_ROUTE.intersections) {
      const road=this.add.tileSprite(0,0,W,116,"road-tile").setOrigin(0,.5).setDepth(.65);
      this.junctions.push({at:j.at,road});
    }
    this.junctionMarkings=this.add.graphics().setDepth(.8);
    this.railroad=this.add.graphics().setDepth(.9);
    this.railroadSigns=this.add.graphics().setDepth(3.2);
    this.marker = this.add.graphics().setDepth(9.05);
    for (const prop of EDGE_PROPS) {
      const tree=prop.kind==="tree",lamp=prop.kind==="streetlamp";
      const sprite=this.add.image(prop.x,0,tree?"houston-oaks":lamp?"dawn-streetlights":prop.kind,tree?0:lamp?lampPose(prop.x,0).frame:undefined)
        .setOrigin(.5,.9).setScale(.9).setDepth(1);
      if(lamp){
        const p=lampPose(prop.x,0);
        sprite.setOrigin(p.originX,p.originY).setScale(1).setDepth(2.9);
        this.lamps.push({at:prop.at,x:prop.x,
          pool:this.add.image(p.groundX,0,"dawn-pool").setDepth(.92).setVisible(false),
          // The arm, head and upper end of the pole render over cars and
          // rider, while the slender pole remains grounded in the world.
          overhang:this.add.image(prop.x,0,"dawn-streetlights",p.frame).setOrigin(p.originX,p.originY)
            .setCrop(0,0,DAWN.lampWidth,17).setDepth(8.5).setVisible(false),
          halo:this.add.image(p.headX,0,"dawn-halo").setDepth(8.51).setVisible(false),
          bulb:this.add.rectangle(p.headX,0,5,2,DAWN.emitter).setDepth(8.52).setVisible(false)});
      }
      if(tree){
        this.styleOak(sprite,prop.id,prop.x);
        const overlay=this.add.image(prop.x,0,"houston-oaks",0).setMask(canopyMask);
        this.styleOak(overlay,prop.id,prop.x);
        overlay.setDepth(8.7).setVisible(false);
        this.streetCanopies.set(prop.id,overlay);
      }
      this.props.push({sprite,at:prop.at,id:prop.id,tree});
    }
    for (const building of BUILDINGS.filter(b=>!b.subscriber)) {
      const frame=buildingFrame(building,sim.edition);
      const sprite=this.add.image(building.x,0,frame===undefined?building.art!:"houston-buildings",frame)
        .setScale(building.scale).setOrigin(.5,1).setDepth(1.5);
      this.houseVisual(sprite,building);
      // Roadside signs remain entirely within their plot, even when the plate extends beyond the camera.
      const name=buildingLandmarkName(building);
      const landmarkLabel=name?this.add.text(building.x<320?78:562,0,name,{fontFamily:"monospace",fontSize:"13px",color:"#f5e7bf",backgroundColor:"#29413a",padding:{x:4,y:2}}).setOrigin(.5,.5).setDepth(3).setVisible(false):undefined;
      this.scenery.push({sprite,at:building.at,building,landmarkLabel});
    }
    for (const [i, t] of HOUSTON_ROUTE.subscribers.entries()) {
      const building=BUILDINGS.find(b=>b.id===t.id)!;
      const left = t.side === "left",
        x = building.x,
        boxX = t.setback ? (left ? 153 : 487) : (left ? 201 : 439);
      this.houses.set(t.id, {
        house: this.add
          .image(x, 0, "houston-buildings",buildingFrame(building,sim.edition))
          .setDisplaySize(buildingDisplayWidth(building),buildingDisplayWidth(building)*BUILDING_FRAME_HEIGHT/BUILDING_FRAME_WIDTH)
          .setOrigin(0.5, 1)
          .setDepth(2),
        box: this.add
          .image(boxX, 0, "mailbox")
          .setOrigin(0.5, 0.85)
          .setDepth(3),
        tag: this.add.image(boxX, 0, "target").setDepth(9.1),
        label: this.add
          .text(boxX, 0, `#${String(i + 1).padStart(2, "0")}`, {
            fontSize: "11px",
            fontFamily: "monospace",
            color: "#f8e2ae",
            backgroundColor: "#26372b",
            padding: { x: 3, y: 1 },
          })
          .setOrigin(0.5)
          .setDepth(9.2),
      });
    }
    for (const [i, h] of HOUSTON_ROUTE.hazards.entries()) {
      const key =
        h.kind === "car" ? trafficVisual(editionTraffic(h,sim.edition,sim.editionHazard.kind),i,trafficPose(h,0).angle).key : isAnimal(h) ? h.kind + "0" : h.kind === "trash" ? "bin" : h.kind==="tree"?"houston-oaks":h.kind;
      this.hazards.set(h.id, {
        sprite: this.add
          .image(sim.hazardX(h), 0, key,h.kind==="tree"?0:undefined)
          .setOrigin(0.5, h.kind === "car" ? 0.5 : 0.8)
          .setScale(h.kind === "car" ? trafficScale(h) : h.kind === "tree" ? 0.8 : h.kind === "cat" ? 0.8 : 0.9)
          .setAngle(h.kind === "car" ? trafficVisual(editionTraffic(h,sim.edition,sim.editionHazard.kind),i,trafficPose(h,0).angle).angle : 0)
          .setDepth(5),
        warning: this.add
          .text(sim.hazardX(h), 0, "!", {
            fontFamily: "monospace",
            fontSize: h.kind==="car"?"13px":"21px",
            color: "#ffd360",
            backgroundColor: "#533936",
            padding: { x: h.kind==="car"?2:4, y: 1 },
          })
          .setOrigin(0.5)
          .setDepth(9.1),
      });
      if(h.kind==="tree"){
        const x=sim.hazardX(h),overlay=this.add.image(x,0,"houston-oaks",0).setMask(canopyMask);
        this.styleOak(overlay,h.id,x);
        overlay.setDepth(8.7).setVisible(false);
        this.streetCanopies.set(h.id,overlay);
      }
    }
    this.storySUVs=Array.from({length:3},()=>this.add.image(0,0,"story-suv").setDisplaySize(SUV_WIDTH,SUV_LENGTH).setDepth(6.6).setVisible(false));
    this.storyLabels=Array.from({length:3},()=>this.add.text(0,0,"ICE",{fontFamily:"monospace",fontSize:"13px",color:"#fff5da",backgroundColor:"#24323f",padding:{x:3,y:1}}).setOrigin(.5,1).setDepth(7.1).setVisible(false));
    this.storyLights = this.add.graphics().setDepth(6.7);
    this.specialShadow = this.add.ellipse(0,0,1,1,0x132d2d,.42).setDepth(4.7).setVisible(false);
    this.special = this.add.image(0,0,"edition-gullwing").setDepth(5.5).setVisible(false);
    this.freight=this.add.graphics().setDepth(5.4);
    this.specialWarning = this.add.text(0,0,"", {fontFamily:"monospace",fontSize:"9px",color:"#fff5af",backgroundColor:"#6f3934",padding:{x:5,y:3}}).setOrigin(.5).setDepth(9.1).setVisible(false);
    for (const b of HOUSTON_ROUTE.bundles)
      this.bundles.push(this.add.image(b.x,0,"refill-bundle").setOrigin(.5,.5).setDepth(3));
    this.paceFX = this.add.graphics().setDepth(7);
    this.shadow = this.add
      .ellipse(320, PLAYER_Y, 30*RIDER_MULTIPLIER, 12*RIDER_MULTIPLIER, 0x132d2d, 0.5)
      .setDepth(7);
    this.player = this.add
      .sprite(320, PLAYER_Y, "tito-rider0")
      .setOrigin(0.5, 0.96)
      .setScale(RIDER_SCALE)
      .setDepth(8);
    this.railEngine=this.add.image(0,0,"edition-train").setDisplaySize(48,192).setRotation(Math.PI/2).setDepth(5.5).setVisible(false);
    this.paper = this.add
      .image(320, PLAYER_Y, "paper")
      .setScale(0.8)
      .setDepth(11)
      .setVisible(false);
    routeReady=true;
    if(sim.mode==="title"&&menuStage==="briefing")document.getElementById("start")?.removeAttribute("aria-busy");
    hud();
  }
  update(_time: number, dtMs: number) {
    sim.setStoryViewport(cameraBottom-this.scale.gameSize.height,cameraBottom);
    if (
      sim.mode === "playing" &&
      (this.lastMode === "title" || this.lastMode === "results")
    ) {
      this.noticeUntil = 0;
      this.toss = 0;
      this.accumulator = 0;
      this.paper.setVisible(false);
    }
    if ((sim.mode === "playing" || sim.mode === "edition" || sim.mode.startsWith("story-")) && !document.hidden) {
      this.accumulator += Math.min(0.12, dtMs / 1000);
      while (this.accumulator >= STEP) {
        const inp: Input = controls.sample();
        const previous: Mode=sim.mode;
        sim.tick(STEP, inp);
        this.accumulator -= STEP;
        if (previous !== sim.mode) { this.accumulator=0; break; }
      }
      for (const e of sim.signals.splice(0)) {
        if (e.kind === "throw") {
          this.toss = 0.45;
          this.tossX = sim.x + (controls.active("left") ? -7 : controls.active("right") ? 7 : 0);
          this.tossSide = e.side ?? "left";
          const target = HOUSTON_ROUTE.subscribers.find(s => s.id === e.target);
          this.tossAt = target?.at;
          this.tossDest = target?.setback ? (target.side === "left" ? 153 : 487) : (this.tossSide === "left" ? 201 : 439);
        } else if (e.kind !== "edition") {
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
    if (sim.mode === "story-stop" && this.lastMode !== "story-stop") {
      clearInput(); notice.textContent = "ROADSIDE STOP"; this.toss = 0;
    }
    if ((sim.mode === "story-arrest" || sim.mode === "story-arrival") && this.lastMode !== sim.mode) cutscene(sim.mode);
    if (sim.mode === "edition") {
      if (this.lastMode !== "edition") {
        editionBreak();
        this.noticeUntil = 0;
        this.toss = 0;
        this.paper.setVisible(false);
      }
      get("edition-progress").style.transform = `scaleX(${Math.max(0,sim.editionCountdown/2.5)})`;
    } else if (sim.mode === "playing" && this.lastMode === "edition") {
      clearInput();resetPanelStyle();
      overlay.classList.add("hidden");requestAnimationFrame(adaptViewport);
      notice.textContent = "";
      this.noticeUntil=0;
    }
    if (sim.mode === "results" && this.lastMode !== "results") results();
    // Music is opt-in from the title gesture, and changes with the actual story phase.
    if(sim.mode!=="title"){
      const next:MusicCue|null=document.hidden?null:sim.mode==="story-arrest"||sim.mode==="story-arrival"?"sad":sim.mode==="story-stop"||sim.mode==="playing"&&sim.storyApproaching?"pursuit":sim.mode==="playing"?"route":null;
      if(next!==this.musicCue){this.musicCue=next;if(next)void audio.start(next).catch(()=>{});else audio.stop();}
    }else this.musicCue=null;
    this.lastMode = sim.mode;
    const waiting=sim.railWaiting&&sim.mode!=="title";
    if(waiting!==this.lastRailWaiting){clearInput();this.lastRailWaiting=waiting;}
    hud();
    const viewHeight=this.scale.gameSize.height;
    const viewBottom=cameraBottom;
    const viewTop=viewBottom-viewHeight;
    const viewWidth=this.scale.gameSize.width;
    const desiredLeft=portraitCamera?portraitScrollLeft(viewWidth,sim.x):0;
    cameraLeft=portraitCamera?cameraLeft+(desiredLeft-cameraLeft)*Math.min(1,dtMs/95):0;
    if(this.cameras.main.height!==viewHeight||this.cameras.main.width!==viewWidth) this.cameras.main.setSize(viewWidth,viewHeight);
    this.cameras.main.setScroll(Math.round(cameraLeft),viewTop);
    const t = sim.mode === "title" ? 0 : sim.time,
      scroll = t * ROAD_SPEED;
    this.road.tilePositionY = -scroll;
    this.grass.tilePositionY = -scroll;
    for (const a of this.walkway) a.tilePositionY = -scroll;
    this.stripes.clear().fillStyle(0xe4c370, 0.85);
    for (let y = Math.floor(viewTop/64)*64 - 40 + (scroll % 64); y < viewBottom; y += 64)
      this.stripes.fillRect(317, y, 6, 28);
    this.stripes.fillStyle(0x9db0a0, 0.65);
    for (let y = Math.floor(viewTop/96)*96 - 96 + scroll % 96; y < viewBottom; y += 96) {
      this.stripes.fillRect(209, y, 5, 18);
      this.stripes.fillRect(426, y, 5, 18);
    }
    // Continuous grass under homes and landmarks, with paving only for commercial parking and walkways.
    this.lots.clear();
    this.paths.clear();
    for (const b of BUILDINGS) {
      const y=PLAYER_Y+(t-b.at)*ROAD_SPEED;
      if(y<viewTop-48 || y>viewBottom+260) continue;
      const left=b.x<320, lotX=left?4:484, lotWidth=152;
      if(b.art&&!buildingLandmarkName(b)) {
        const padY=y-52;
        this.lots.fillStyle(0x63747a,.96).fillRect(lotX,padY,lotWidth,108);
        this.lots.lineStyle(1,0xe0d6a8,.9);
        for(let slot=0;slot<5;slot++) {
          const x=lotX+12+slot*24;
          this.lots.lineBetween(x,y+20,x,y+48);
        }
      }
      // One continuous, material-matched path from the actual front
      // landing to a flush joint at the public sidewalk, beneath the house.
      const walk=buildingWalkway(b,sim.edition), points=walkwayPoints(walk);
      const world=(pts:{x:number;y:number}[])=>pts.map(p=>({x:p.x,y:y+p.y}));
      this.paths.fillStyle(walk.paving.edge).fillPoints(world(walkwayOutline(points,walk.width+1.8)),true);
      this.paths.fillStyle(walk.paving.fill).fillPoints(world(walkwayOutline(points,walk.width)),true);
      // Slab joints/brick courses follow the curve instead of extending
      // across the lawn. Brick gets an alternating staggered center seam.
      let distance=0,last=points[0],row=0;
      const step=walk.paving.brick?6:13, half=walk.width/2-.5;
      this.paths.lineStyle(1,walk.paving.joint,.85);
      for(const p of points.slice(1,-1)){
        distance+=Math.hypot(p.x-last.x,p.y-last.y);last=p;
        if(distance<step)continue;
        distance-=step;
        this.paths.lineBetween(p.x+p.nx*half,y+p.y+p.ny*half,p.x-p.nx*half,y+p.y-p.ny*half);
        if(walk.paving.brick){
          const off=(row++%2?.24:-.24)*walk.width;
          this.paths.lineBetween(p.x+p.nx*off,y+p.y+p.ny*off,p.x+p.nx*off+p.ny*2.8,y+p.y+p.ny*off-p.nx*2.8);
        }
      }
    }
    // Cross streets move with the neighborhood and visually interrupt the curb/sidewalk.
    this.junctionMarkings.clear();
    for(const j of this.junctions) {
      const y=PLAYER_Y+(t-j.at)*ROAD_SPEED;
      const visible=y>viewTop-65&&y<viewBottom+65;
      j.road.setY(y).setVisible(visible);
      if(!visible) continue;
      this.junctionMarkings.fillStyle(0x34434a,.75).fillRect(0,y-59,W,2).fillRect(0,y+57,W,2);
      this.junctionMarkings.fillStyle(0xe4c370,.9);
      for(let x=9;x<195;x+=54) this.junctionMarkings.fillRect(x,y-2,29,4);
      for(let x=447;x<W;x+=54) this.junctionMarkings.fillRect(x,y-2,29,4);
      this.junctionMarkings.fillStyle(0xeff0d7,.9);
      // Zebra crossings north/south of the junction and at the side street mouths.
      for(let x=212;x<430;x+=22) {
        this.junctionMarkings.fillRect(x,y-55,11,15);
        this.junctionMarkings.fillRect(x,y+40,11,15);
      }
      for(let yy=y-38;yy<y+36;yy+=18) {
        this.junctionMarkings.fillRect(173,yy,18,9);
        this.junctionMarkings.fillRect(449,yy,18,9);
      }
    }
    if(sim.mode==="title"){this.railroad.clear();this.railroadSigns.clear();}else{drawRailroad(this.railroad,RAILROAD_CROSSINGS,t,viewTop,viewBottom,W);drawRailroadSigns(this.railroadSigns,RAILROAD_CROSSINGS,t,viewTop,viewBottom);}
    this.oakShadows.clear();
    for (const p of this.props) {
      const y=PLAYER_Y+(t-p.at)*ROAD_SPEED;
      const visible=y>viewTop-95 && y<viewBottom+(p.tree?140:100);
      p.sprite.setY(Math.round(y)).setVisible(visible);
      if(p.tree&&visible){this.styleOak(p.sprite,p.id,p.sprite.x,y);this.oakShadow(p.id,p.sprite.x,y);}
      const canopy=this.streetCanopies.get(p.id);
      if(canopy){
        canopy.setVisible(visible);
        if(visible){this.styleOak(canopy,p.id,p.sprite.x,y);canopy.setDepth(8.7);}
      }
    }
    if(this.buildingEdition!==sim.edition){
      this.buildingEdition=sim.edition;
      for(const s of this.scenery)this.houseVisual(s.sprite,s.building);
      for(const [id,a] of this.houses)this.houseVisual(a.house,BUILDINGS.find(b=>b.id===id)!);
    }
    for (const s of this.scenery) {
      const y = PLAYER_Y + (t - s.at) * ROAD_SPEED;
      s.sprite.setY(Math.round(y)).setDepth(sceneryGroundDepth(y)).setVisible(y > viewTop-s.sprite.displayHeight && y < viewBottom + s.sprite.displayHeight);
      s.landmarkLabel?.setY(Math.round(y+36)).setVisible(y+36>viewTop&&y+36<viewBottom);
    }
    const lit=dawnVisible(sim.mode,this.dawnOn);
    this.dawnAmbient.setVisible(lit);
    if(this.dawnWasLit!==lit){
      this.dawnWasLit=lit;
      for(const object of this.children.list){
        if(object instanceof Phaser.GameObjects.Image && object.depth<8.8 &&
          !["dawn-pool","dawn-halo"].includes(object.texture.key)){
          if(lit)object.setTint(DAWN.ambient);else object.clearTint();
        }
      }
    }
    for(const lamp of this.lamps){
      const y=PLAYER_Y+(t-lamp.at)*ROAD_SPEED,p=lampPose(lamp.x,y);
      const groundVisible=lit&&p.groundY>viewTop-DAWN.radiusY&&p.groundY<viewBottom+DAWN.radiusY;
      lamp.pool.setPosition(Math.round(p.groundX),Math.round(p.groundY)).setVisible(groundVisible);
      // Only emit the bright post-grade lens where no building or oak
      // occludes it. The underlying baked lens still renders in world order.
      const headInView=p.headY>viewTop-8&&p.headY<viewBottom+8;
      lamp.overhang.setPosition(lamp.x,Math.round(y)).setVisible(headInView);
      const headVisible=lit&&headInView;
      const occluded=headVisible&&(
        this.scenery.some(b=>b.sprite.visible&&b.sprite.getBounds().contains(p.headX,p.headY))||
        this.props.some(b=>b.tree&&b.sprite.visible&&b.sprite.getBounds().contains(p.headX,p.headY))||
        [...this.houses.values()].some(b=>b.house.visible&&b.house.getBounds().contains(p.headX,p.headY))
      );
      lamp.halo.setPosition(Math.round(p.headX),Math.round(p.headY)).setVisible(headVisible&&!occluded);
      lamp.bulb.setPosition(Math.round(p.headX),Math.round(p.headY)).setVisible(headVisible&&!occluded);
    }
    const next = HOUSTON_ROUTE.subscribers.find(
      (s) =>
        !sim.delivered.has(s.id) && !sim.missed.has(s.id) && s.at + 1.1 >= t,
    );
    const available = sim.available();
    this.marker.clear();
    for (const s of HOUSTON_ROUTE.subscribers) {
      const a = this.houses.get(s.id)!;
      const y = PLAYER_Y + (t - s.at) * ROAD_SPEED,
        visible = y > viewTop-90 && y < viewBottom + a.house.displayHeight;
      const delivered = sim.delivered.has(s.id),
        on = available?.id === s.id;
      const boxX = s.setback ? (s.side === "left" ? 153 : 487) : (s.side === "left" ? 201 : 439);
      for (const obj of Object.values(a)) obj.setVisible(visible);
      if (!visible) continue;
      a.house.setY(y).setDepth(sceneryGroundDepth(y));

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
    for (const [i,h] of HOUSTON_ROUTE.hazards.entries()) {
      const a = this.hazards.get(h.id)!;
      const pose=h.kind==="car"?trafficPose(h,t):null;
      const x = pose?.x ?? sim.hazardX(h), y = pose?.y ?? sim.hazardY(h),
        visible = x>-80 && x<W+80 && y > viewTop-80 && y < viewBottom + (h.kind==="tree"?140:80);
      a.sprite.setVisible(visible).setPosition(x, y);
      if(h.kind==="tree"){
        const canopy=this.streetCanopies.get(h.id);
        canopy?.setVisible(visible);
        if(visible){
          this.styleOak(a.sprite,h.id,x,y);this.oakShadow(h.id,x,y);
          if(canopy){this.styleOak(canopy,h.id,x,y);canopy.setDepth(8.7);}
        }
      }
      if(pose) {
        const visual=trafficVisual(editionTraffic(h,sim.edition,sim.editionHazard.kind),i,pose.angle);
        if(a.sprite.texture.key!==visual.key) a.sprite.setTexture(visual.key);
        a.sprite.setAngle(visual.angle);
        if(visible&&lit){
          // Strongest nearby pool only; traffic silhouettes stay crisp.
          let weight=0;
          for(const lamp of this.lamps)if(lamp.pool.visible){
            const dx=(x-lamp.pool.x)/DAWN.radiusX,dy=(y-lamp.pool.y)/DAWN.radiusY;
            if(Math.abs(dx)<1&&Math.abs(dy)<1)weight=Math.max(weight,lightWeight(Math.hypot(dx,dy)));
          }
          a.sprite.setTint(dawnVehicleTint(weight));
        }
      }
      if (isAnimal(h)) {
        a.sprite.setTexture(h.kind + (Math.floor(t * (sim.chasing(h) ? 12 : 5)) % 4));
        a.sprite.setFlipX(sim.x > x);
      }
      const aheadTime=h.at-t;
      // Junction vehicles are telegraphed by the street itself and actual approach
      // position, not the turn apex time. The warning can remain after merging.
      const junctionAhead=h.intersectionAt!==undefined ? h.intersectionAt-t : Infinity;
      const enteringJunction=!!h.movement && h.movement!=="straight" && junctionAhead>-.35 && junctionAhead<2.6;
      const approachingCar=!!pose && y<PLAYER_Y && y>PLAYER_Y-(h.direction==="same"?45:154)*2.6;
      const warning = enteringJunction || approachingCar || (aheadTime>-.25 && aheadTime<2.6);
      const warningVisible = visible || (enteringJunction && y>viewTop-65 && y<viewBottom+60);
      a.warning
        .setText(isAnimal(h) && sim.chasing(h) ? "CHASE!" : h.movement==="cross" ? "CROSS!" : h.movement==="turn" ? "TURN!" : "!")
        .setVisible(warningVisible && !sim.hit.has(h.id) && !sim.clearedCars.has(h.id) && (warning || sim.chasing(h)))
        .setPosition(Math.max(cameraLeft+35,Math.min(cameraLeft+viewWidth-35,x)), Math.max(viewTop+25, y - (h.kind === "tree" ? 118 : h.kind==="car"?60:45)));
    }
    const story = sim.storyPose(), storyPoses=sim.storyPoses();
    this.storyLights.clear();
    for(const [i,suv] of this.storySUVs.entries()){
      const p=storyPoses[i];
      const visible=!!p&&p.y>viewTop-SUV_LENGTH/2-10&&p.y<viewBottom+SUV_LENGTH/2+10;
      suv.setVisible(visible);const label=this.storyLabels[i].setVisible(visible);if(!p)continue;
      suv.setPosition(p.x,p.y).setAngle(p.angle);label.setPosition(p.x,p.y-SUV_LENGTH/2-3);
      if(visible&&p.light&&!matchMedia("(prefers-reduced-motion: reduce)").matches)
        this.storyLights.fillStyle(p.light==="blue"?0x76c8ff:0xf36754,.95).fillRect(p.x+(p.light==="blue"?-10:2)*CAR_MULTIPLIER,p.y-11*CAR_MULTIPLIER,8*CAR_MULTIPLIER,3*CAR_MULTIPLIER);
    }
    if (story.stage === "horn" && this.lastStoryStage !== "horn") audio.horn();
    this.lastStoryStage = story.stage;
    const surprise=sim.editionHazard, special=sim.editionPose();
    const specialVisible=sim.mode!=="title" && surprise.kind!=="train" && special.visible && special.x > -150 && special.x < W+150 && special.y > viewTop-125 && special.y < viewBottom+125;
    this.special.setVisible(specialVisible).setTexture(surprise.kind==="gullwing"?"delorean-front":"edition-"+surprise.kind)
      .setDisplaySize(special.width,special.height).setRotation(surprise.kind==="gullwing"?0:special.angle)
      .setPosition(special.x,special.y-special.altitude);
    const train=waiting?sim.trainPoses():[];
    const engine=train[0];
    this.railEngine.setVisible(!!engine&&engine.x>-150&&engine.x<W+150);
    if(engine)this.railEngine.setPosition(engine.x,engine.y);
    drawFreightCars(this.freight,train,W);
    this.specialShadow.setVisible(specialVisible&&surprise.kind!=="train").setPosition(special.x,special.y)
      .setDisplaySize(Math.max(12,special.width*.7),Math.max(8,special.height*.27));
    const railWarning=!!sim.railroadWarning&&sim.mode!=="title";
    this.specialWarning.setVisible(railWarning||(specialVisible&&special.warning))
      .setFontSize(railWarning?15:9).setText(railWarning?(waiting?"TRAIN PASSING • WAIT":"RAILROAD CROSSING AHEAD!"):surprise.name.toUpperCase()+"!")
      .setPosition(railWarning?cameraLeft+viewWidth/2:Math.max(cameraLeft+100,Math.min(cameraLeft+viewWidth-100,special.x)),railWarning?Math.max(viewTop+40,Math.min(viewBottom-50,railroadCrossingY(sim.railroadWarning!,t)-65)):Math.max(viewTop+30,special.y-special.altitude-special.height/2-19));
    for (const [i, b] of HOUSTON_ROUTE.bundles.entries()) {
      const y=refillBundleY(b,t);
      this.bundles[i].setPosition(b.x,Math.round(y))
        .setVisible(!sim.collected.has(i)&&y>viewTop-20&&y<viewBottom+20);
    }
    const altitude = sim.jumpHeight();
    this.paceFX.clear();
    if (sim.mode==="playing" && sim.speedFactor>1.04 && !matchMedia("(prefers-reduced-motion: reduce)").matches) {
      const strength=Math.min(1,(sim.speedFactor-1)/(BOOST_FACTOR-1));
      this.paceFX.lineStyle(2,0xf4d48a,.35+strength*.35);
      for(const offset of [-16,16]){
        this.paceFX.lineBetween(sim.x+offset,PLAYER_Y+7,sim.x+offset,PLAYER_Y+16+strength*16);
      }
    }
    this.player
      .setX(Math.round(sim.x))
      .setY(Math.round(PLAYER_Y - altitude))
      .setTexture(waiting?"tito-rider-wait":"tito-rider" + ((controls.active("left") ? 3 : controls.active("right") ? 6 : 0) + (Math.floor(t * 10) % 3)))
      .setAlpha(sim.invuln > 0 && Math.floor(t * 12) % 2 === 0 ? 0.45 : 1);
    this.shadow.setX(sim.x).setScale(Math.max(.35,1 - altitude / 110));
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
          Phaser.Math.Linear(PLAYER_Y - 30, this.tossAt === undefined ? PLAYER_Y - 30 : sim.y(this.tossAt) - 11, k) - Math.sin(Math.PI * k) * 28,
        )
        .setAngle(k * 360);
    } else this.paper.setVisible(false);
    if (sim.mode === "playing") {
      if(waiting){
        notice.textContent="TRAIN PASSING • WAIT";
        hint.textContent="Wait for the last train car to clear. Your route timer is paused.";
        return;
      }
      if (sim.time >= this.noticeUntil) {
        const junction=HOUSTON_ROUTE.intersections.find(j=>j.at-t>0&&j.at-t<2.2);
        notice.textContent = available
          ? sim.canDeliver(available) ? `THROW ${available.side.toUpperCase()}!` : `${available.side.toUpperCase()} ${available.setback ? "SIDEWALK" : "ROAD LANE"}!`
          : railWarning ? "RAILROAD CROSSING AHEAD!" : special.warning ? "SURPRISE • "+surprise.name.toUpperCase()+"!" : junction ? "INTERSECTION • CHECK CROSS TRAFFIC" : next
            ? `NEXT: ${next.side.toUpperCase()} ${next.setback ? "SIDEWALK" : "ROAD"} IN ${Math.max(0, Math.ceil(next.at - t))}s`
            : "FINISH THE ROUTE";
      }
      hint.textContent =
        sim.time < 18
          ? "Hold FORWARD to pedal faster. Ride to the gold subscriber marker, release to coast, then throw."
          : "Jump before reaching a car; steer around buildings and animals. Hold FORWARD to speed up, release near deliveries.";
    }
  }
}
const game = new Phaser.Game({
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

const gameParent=get("game");
const coarsePointer=matchMedia("(pointer: coarse)");
function adaptViewport() {
  const rect=gameParent.getBoundingClientRect();
  if(rect.width<1||rect.height<1||!game.scale) return;
  const pad=document.querySelector<HTMLElement>(".dpad")!.getBoundingClientRect();
  const action=document.querySelector<HTMLElement>(".action-pad")!.getBoundingClientRect();
  const padHeight=Math.max(pad.height,action.height,rect.bottom-pad.top,rect.bottom-action.top);
  const padExtent=Math.max(pad.right-rect.left,rect.right-action.left);
  if(sim.mode==="title"||sim.mode==="edition")return;
  // Retain the original standard-camera clearance after compacting the control art.
  // The portrait-only camera still uses the actual current touch targets.
  const isPortrait=coarsePointer.matches&&rect.width<=600&&rect.width<rect.height;
  const shortLandscape=matchMedia("(orientation:landscape) and (max-height:500px)").matches;
  const oldUnit=innerWidth<=360||shortLandscape?44:46, oldBottom=innerWidth<=360?8:12, oldSide=innerWidth<=360?7:12;
  const layout=gameplayCameraLayout(rect.width,rect.height,isPortrait?padHeight:Math.max(padHeight,oldUnit*2.55+oldBottom),isPortrait?padExtent:Math.max(padExtent,oldUnit*3+oldSide),coarsePointer.matches);
  if(layout.portrait!==portraitCamera)cameraLeft=layout.portrait?portraitScrollLeft(layout.width,sim.x):0;
  portraitCamera=layout.portrait;cameraBottom=layout.bottom;
  document.querySelector<HTMLElement>(".stage")!.style.setProperty("--pad-height",`${Math.ceil(padHeight)}px`);
  if(game.scale.gameSize.height!==layout.height||game.scale.gameSize.width!==layout.width)game.scale.setGameSize(layout.width,layout.height);
}
const observer=new ResizeObserver(adaptViewport);
observer.observe(gameParent);
coarsePointer.addEventListener("change",adaptViewport);
window.addEventListener("orientationchange",()=>requestAnimationFrame(adaptViewport));
game.events.once(Phaser.Core.Events.READY,adaptViewport);
