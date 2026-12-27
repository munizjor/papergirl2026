import type Phaser from "phaser";
import { railroadCrossingY, type EditionHazard } from "./route.ts";

/** Paint the rail corridor and its roadside advance warning in world coordinates. */
export function drawRailroad(g:Phaser.GameObjects.Graphics, hazard:EditionHazard, time:number, viewTop:number, viewBottom:number, width:number) {
  g.clear();
  if(hazard.kind!=="train") return;
  const y=Math.round(railroadCrossingY(hazard,time));
  const warningY=Math.round(railroadCrossingY({...hazard,at:hazard.warningAt},time));
  if(y>=viewTop-24&&y<=viewBottom+24){
    // Gravel bed, timber sleepers, and double steel rails continue across the entire scene.
    g.fillStyle(0x494c48).fillRect(0,y-22,width,44);
    g.fillStyle(0x827f70).fillRect(0,y-19,width,38);
    g.fillStyle(0x9b9380);
    for(let x=3;x<width;x+=11) g.fillRect(x,y-18+(x%5),4,3).fillRect(x+5,y+15-(x%5),3,3);
    // Rubber crossing panels interrupt the ballast where the road meets the tracks.
    g.fillStyle(0x3d474b).fillRect(205,y-16,230,32);
    for(let x=3;x<width;x+=16){
      g.fillStyle(0x4c3d33).fillRect(x,y-17,9,34);
      g.fillStyle(0x917259).fillRect(x+1,y-16,7,31);
      g.fillStyle(0x5e4b3c).fillRect(x+6,y-16,2,32);
    }
    for(const dy of [-10,10]){
      g.fillStyle(0x343d42).fillRect(0,y+dy-2,width,6);
      g.fillStyle(0xb7c1ba).fillRect(0,y+dy,width,3);
      g.fillStyle(0xe5dfd1).fillRect(0,y+dy,width,1);
    }
    // Crossbuck signs at the actual crossing, immediately beside both curbs.
    for(const x of [184,456]){
      g.fillStyle(0x252c30).fillRect(x-2,y-28,4,28);
      g.fillStyle(0x8d9290).fillRect(x-1,y-28,2,27);
      g.lineStyle(7,0x273438).lineBetween(x-10,y-34,x+10,y-14).lineBetween(x+10,y-34,x-10,y-14);
      g.lineStyle(4,0xf2e6c7).lineBetween(x-10,y-34,x+10,y-14).lineBetween(x+10,y-34,x-10,y-14);
    }
  }
  if(warningY>=viewTop-18&&warningY<=viewBottom+54){
    const x=457, cy=warningY-29;
    // The yellow circle with black R / X / R is the familiar railroad advance sign.
    g.fillStyle(0x263233).fillRect(x-2,cy,4,30);
    g.fillStyle(0x899493).fillRect(x-1,cy,2,29);
    g.fillStyle(0x263233).fillCircle(x,cy,18);
    g.fillStyle(0xf1cb63).fillCircle(x,cy,15);
    g.lineStyle(3,0x263233).lineBetween(x-9,cy-9,x+9,cy+9).lineBetween(x+9,cy-9,x-9,cy+9);
    for(const dx of [-12,8]){
      // Tiny bitmap R glyphs, drawn sharply without scaled font antialiasing.
      g.fillStyle(0x263233).fillRect(x+dx,cy-4,1,9).fillRect(x+dx,cy-4,4,1).fillRect(x+dx+3,cy-3,1,3).fillRect(x+dx,cy,4,1);
      g.fillRect(x+dx+2,cy+1,1,2).fillRect(x+dx+3,cy+3,1,2);
    }
  }
}
