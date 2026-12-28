/** All five Houston oaks keep their actual trunk at the route collision point.
 * Flip the canopy out toward the yard, allowing branches onto the sidewalk. */
export const OAK_FRAME_WIDTH=128, OAK_FRAME_HEIGHT=80;
export const OAK_WIDTH=144*1.15*1.10;
// Actual bottom-trunk centers measured in the 128px atlas frames.
const TRUNK_X=[51,25,51,56,49].map(x=>x/OAK_FRAME_WIDTH);
export const GIANT_OAK_ID="prop-17-left";
export const GIANT_OAK_WIDTH=220;
// A few selected curbside oaks stretch toward the street. Their trunk
// locations and collision footprints stay in the yard.
export const STREET_CANOPY_IDS=["prop-0-left","prop-6-right","prop-9-right","prop-16-right","prop-17-left","prop-20-left","prop-36-right","prop-41-left","prop-45-right","prop-53-left","oak-extra-left-9","oak-extra-right-46","oak-extra-right-89"] as const;
export function streetCanopy(id:string){return (STREET_CANOPY_IDS as readonly string[]).includes(id);}

export function oakVisual(id:string,x:number,edition:number){
 let hash=0;
 for(const ch of id)hash=(Math.imul(hash,31)+ch.charCodeAt(0))>>>0;
 const giant=id===GIANT_OAK_ID;
 const frame=giant?1:(hash+Math.max(0,edition-1))%5;
 const width=giant?GIANT_OAK_WIDTH:OAK_WIDTH;
 const trunk=TRUNK_X[frame],left=x<320;
 const flip=streetCanopy(id)?(left?trunk>.5:trunk<.5):(left?trunk<.5:trunk>.5);
 const origin=flip?1-trunk:trunk;
 // Cut the very bottom root strip when the roots reach the public
 // sidewalk; compensate vertically so the visible trunk still meets ground.
 const rootCrop=x>=145&&x<=200||x>=440&&x<=495?7:0;
 // The mirror is pre-baked in the atlas, so Phaser never shifts the
 // apparent ground contact around its display origin when flipping.
 return {frame,atlasFrame:flip?frame+5:frame,flip,origin,width,height:width*OAK_FRAME_HEIGHT/OAK_FRAME_WIDTH,rootCrop,
   groundOffset:rootCrop*width/OAK_FRAME_WIDTH,
   shadowX:x+(.5-origin)*width,shadowWidth:width*.89};
}


// Sort houses and tree trunks by the same projected ground point. Lower
// (closer) objects draw in front, while roots and shadows remain grounded.
export function sceneryGroundDepth(y:number){
 return 2+Math.max(-.45,Math.min(.85,y/1000));
}
