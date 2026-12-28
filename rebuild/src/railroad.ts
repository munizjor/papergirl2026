import type Phaser from "phaser";
import { railroadCrossingY, railroadSigns, railroadSignY, type EditionHazard } from "./extended-route.ts";

/** Paint the unbroken rail corridor in world coordinates, including the sidewalks. */
export function drawRailroad(g:Phaser.GameObjects.Graphics, hazards:readonly EditionHazard[], time:number, viewTop:number, viewBottom:number, width:number) {
  g.clear();
  for(const hazard of hazards){
  if(hazard.kind!=="train") continue;
  const y=Math.round(railroadCrossingY(hazard,time));
  if(y>=viewTop-36&&y<=viewBottom+36){
    // Gravel bed, timber sleepers, and double steel rails continue across the entire scene.
    g.fillStyle(0x494c48).fillRect(0,y-33,width,66);
    g.fillStyle(0x827f70).fillRect(0,y-29,width,58);
    g.fillStyle(0x9b9380);
    for(let x=3;x<width;x+=15) g.fillRect(x,y-27+(x%5),5,4).fillRect(x+7,y+23-(x%5),4,4);
    // Rubber crossing panels interrupt the ballast where the road meets the tracks.
    g.fillStyle(0x3d474b).fillRect(205,y-24,230,48);
    for(let x=3;x<width;x+=24){
      g.fillStyle(0x4c3d33).fillRect(x,y-26,13,52);
      g.fillStyle(0x917259).fillRect(x+2,y-24,10,47);
      g.fillStyle(0x5e4b3c).fillRect(x+9,y-24,3,48);
    }
    for(const dy of [-15,15]){
      g.fillStyle(0x343d42).fillRect(0,y+dy-3,width,9);
      g.fillStyle(0xb7c1ba).fillRect(0,y+dy,width,4);
      g.fillStyle(0xe5dfd1).fillRect(0,y+dy,width,2);
    }
  }
}
}

/** Three roadside signs are separate scenery, not baked into the rail bed.
 * The bottom of each post is the anchor; the bases never touch the road,
 * sidewalk, or ties. Draw them above near-ground scenery for legibility. */
export function drawRailroadSigns(g:Phaser.GameObjects.Graphics,hazards:readonly EditionHazard[],time:number,viewTop:number,viewBottom:number){
 g.clear();
 for(const hazard of hazards)for(const sign of railroadSigns(hazard)){
  const x=sign.x,y=Math.round(railroadSignY(sign,time));
  if(y<viewTop-4||y>viewBottom+sign.height)continue;
  g.fillStyle(0x23342d,.35).fillEllipse(x,y+1,17,6);
  if(sign.kind==="crossbuck"){
   g.fillStyle(0x252c30).fillRect(x-2,y-42,4,42);
   g.fillStyle(0x8d9290).fillRect(x-1,y-42,2,41);
   g.lineStyle(7,0x273438).lineBetween(x-13,y-50,x+13,y-24).lineBetween(x+13,y-50,x-13,y-24);
   g.lineStyle(4,0xf2e6c7).lineBetween(x-13,y-50,x+13,y-24).lineBetween(x+13,y-50,x-13,y-24);
  }else{
   const cy=y-29;
   g.fillStyle(0x263233).fillRect(x-2,cy,4,30);
   g.fillStyle(0x899493).fillRect(x-1,cy,2,29);
   g.fillStyle(0x263233).fillCircle(x,cy,18);
   g.fillStyle(0xf1cb63).fillCircle(x,cy,15);
   g.lineStyle(3,0x263233).lineBetween(x-9,cy-9,x+9,cy+9).lineBetween(x+9,cy-9,x-9,cy+9);
   for(const dx of [-12,8]){
     g.fillStyle(0x263233).fillRect(x+dx,cy-4,1,9).fillRect(x+dx,cy-4,4,1).fillRect(x+dx+3,cy-3,1,3).fillRect(x+dx,cy,4,1);
     g.fillRect(x+dx+2,cy+1,1,2).fillRect(x+dx+3,cy+3,1,2);
   }
  }
 }
}

import { TRAIN_SCALE, type TrainPose } from "./train.ts";

/** Pixel-art freight cars, drawn at the same world position as the moving locomotive.
 * Native horizontal profiles match the twin rails; couplers keep the consist continuous. */
export function drawFreightCars(g:Phaser.GameObjects.Graphics, poses:readonly TrainPose[], width:number){
  g.clear();
  for(const car of poses){
    if(car.kind==="engine"||car.x < -90||car.x > width+90)continue;
    const x=Math.round(car.x), y=Math.round(car.y);
    const box=(dx:number,dy:number,w:number,h:number,color:number)=>g.fillStyle(color).fillRect(Math.round(x+dx*TRAIN_SCALE),Math.round(y+dy*TRAIN_SCALE),Math.round(w*TRAIN_SCALE),Math.round(h*TRAIN_SCALE));
    // Bogies, running gear, and couplers (same dimensions for each car).
    box(-50,-2,100,4,0x252e35);
    box(-44,-12,88,24,0x26323a);
    for(const dx of [-35,24]){box(dx,-15,12,30,0x131e26);box(dx+2,-14,8,3,0x7f8988);box(dx+2,11,8,3,0x7f8988);}
    box(-46,-11,92,22,0x35424a);
    switch(car.kind){
      case "boxcar":
        box(-43,-13,86,26,0x873e35);box(-41,-11,82,22,0xb96d4d);
        box(-41,-11,82,3,0xf2ab78);box(-41,8,82,3,0x6b302c);
        for(let dx=-38;dx<40;dx+=8)box(dx,-8,2,16,0x8f4b3c);
        box(-12,-10,24,20,0x774333);box(-10,-8,20,16,0xc28b63);box(7,-3,3,6,0xefd2a4);
        break;
      case "tanker":
        box(-35,-11,70,22,0x93a9a1);
        g.fillStyle(0x879e95).fillEllipse(x-35*TRAIN_SCALE,y,21*TRAIN_SCALE,22*TRAIN_SCALE).fillEllipse(x+35*TRAIN_SCALE,y,21*TRAIN_SCALE,22*TRAIN_SCALE);
        box(-35,-10,70,4,0xd9e0c3);box(-35,6,70,4,0x617d77);
        for(const dx of [-22,19])box(dx,-11,4,22,0x566c69);
        box(-6,-5,12,10,0x526b6a);box(-3,-4,6,6,0xc8d5c8);
        break;
      case "hopper":
        box(-42,-13,84,26,0x48575c);box(-39,-10,78,20,0x947d62);
        for(let dx=-39;dx<32;dx+=25){box(dx,-9,23,18,0x584d40);box(dx+2,-7,19,14,0x777065);for(let n=0;n<3;n++)box(dx+4+n*5,-4+(n%2)*4,3,3,0xb7afa0);}
        box(-42,-12,84,2,0xccb99a);box(-42,10,84,2,0x766352);
        break;
      case "container":
        box(-44,-12,88,24,0x425a67);
        for(const [dx,col,hi] of [[-41,0x497a91,0x8fbaca],[1,0x6c8159,0xb8c59a]] as const){
          box(dx,-10,40,20,col);box(dx,-10,40,2,hi);
          for(let n=3;n<38;n+=5)box(dx+n,-7,1,14,0x344c55);
        }
        break;
    }
  }
}
