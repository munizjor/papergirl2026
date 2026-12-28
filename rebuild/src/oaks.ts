/** All five Houston oaks keep their actual trunk at the route collision point.
 * Flip the canopy out toward the yard, allowing branches onto the sidewalk. */
export const OAK_FRAME_WIDTH=128, OAK_FRAME_HEIGHT=80;
export const OAK_WIDTH=144*1.15*1.10;
const TRUNK_X=[.37,.19,.40,.56,.46];
// A few selected curbside oaks stretch toward the street. Their trunk
// locations and collision footprints stay in the yard.
export const STREET_CANOPY_IDS=["prop-0-left","prop-6-right","prop-9-right","prop-16-right","prop-17-left","prop-20-left","prop-36-right","prop-41-left","prop-45-right","prop-53-left"] as const;
export function streetCanopy(id:string){return (STREET_CANOPY_IDS as readonly string[]).includes(id);}

export function oakVisual(id:string,x:number,edition:number){
 let hash=0;
 for(const ch of id)hash=(Math.imul(hash,31)+ch.charCodeAt(0))>>>0;
 const frame=(hash+Math.max(0,edition-1))%5;
 const trunk=TRUNK_X[frame],left=x<320;
 const flip=streetCanopy(id)?(left?trunk>.5:trunk<.5):(left?trunk<.5:trunk>.5);
 const origin=flip?1-trunk:trunk;
 // Cut the very bottom root strip when the roots reach the public
 // sidewalk; compensate vertically so the visible trunk still meets ground.
 const rootCrop=x>=145&&x<=200||x>=440&&x<=495?7:0;
 return {frame,flip,origin,width:OAK_WIDTH,height:OAK_WIDTH*OAK_FRAME_HEIGHT/OAK_FRAME_WIDTH,rootCrop,
   groundOffset:rootCrop*OAK_WIDTH/OAK_FRAME_WIDTH,
   shadowX:x+(.5-origin)*OAK_WIDTH,shadowWidth:OAK_WIDTH*.89};
}


// Sort houses and tree trunks by the same projected ground point. Lower
// (closer) objects draw in front, while roots and shadows remain grounded.
export function sceneryGroundDepth(y:number){
 return 2+Math.max(-.45,Math.min(.85,y/1000));
}
