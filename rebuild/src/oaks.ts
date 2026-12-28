/** All five Houston oaks keep their actual trunk at the route collision point.
 * Flip the canopy out toward the yard, allowing branches onto the sidewalk. */
export const OAK_FRAME_WIDTH=128, OAK_FRAME_HEIGHT=80;
export const OAK_WIDTH=144*1.15*1.10;
const TRUNK_X=[.37,.19,.40,.56,.46];
export function oakVisual(id:string,x:number,edition:number){
 let hash=0;
 for(const ch of id)hash=(Math.imul(hash,31)+ch.charCodeAt(0))>>>0;
 const frame=(hash+Math.max(0,edition-1))%5;
 const trunk=TRUNK_X[frame],left=x<320;
 const flip=left?trunk<.5:trunk>.5;
 const origin=flip?1-trunk:trunk;
 return {frame,flip,origin,width:OAK_WIDTH,height:OAK_WIDTH*OAK_FRAME_HEIGHT/OAK_FRAME_WIDTH,
   shadowX:x+(.5-origin)*OAK_WIDTH,shadowWidth:OAK_WIDTH*.89};
}
