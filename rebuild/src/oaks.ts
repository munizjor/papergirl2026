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
const EXPANDED_CANOPIES=Array.from({length:10},(_,i)=>"canopy-expansion-"+i*3);
export const RAIL_PERCH_OAK_IDS=["prop-18-left","extended-oak-7","prop-41-left","canopy-expansion-19"] as const;
export const STREET_CANOPY_IDS=["prop-0-left","prop-6-right","prop-9-right","prop-16-right","prop-17-left","prop-20-left","prop-36-right","prop-41-left","prop-45-right","prop-53-left","oak-extra-left-9","oak-extra-right-46","oak-extra-right-89",...EXPANDED_CANOPIES,"prop-18-left","extended-oak-7","canopy-expansion-19"] as const;
export function streetCanopy(id:string){return (STREET_CANOPY_IDS as readonly string[]).includes(id);}

export function oakVisual(id:string,x:number,edition:number){
 let hash=0;
 for(const ch of id)hash=(Math.imul(hash,31)+ch.charCodeAt(0))>>>0;
 const giant=id===GIANT_OAK_ID, railPerch=(RAIL_PERCH_OAK_IDS as readonly string[]).includes(id), broad=EXPANDED_CANOPIES.includes(id)||railPerch;
 const frame=giant||broad?1:(hash+Math.max(0,edition-1))%5;
 // A native asymmetrical oak frame has its trunk near one edge, allowing
 // a deep road canopy with roots safely on the grass.
 const width=giant?GIANT_OAK_WIDTH:railPerch?260:broad?260+(hash%3)*14:OAK_WIDTH;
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


// Ground-level silhouette of each atlas frame, measured from the visible
// flared roots (not branches or shadows). The root strip is mirrored and
// vertically cropped exactly as the rendered sprite is.
const ROOT_STRIPS=[
 {left:24,right:75,top:70,bottom:75},
 {left:12,right:41,top:67,bottom:74},
 {left:44,right:58,top:66,bottom:71},
 {left:42,right:70,top:68,bottom:75},
 {left:36,right:58,top:68,bottom:74},
] as const;
export function oakRootBounds(id:string,x:number,y:number,edition:number){
 const v=oakVisual(id,x,edition),r=ROOT_STRIPS[v.frame],scale=v.width/OAK_FRAME_WIDTH;
 const left=v.flip?OAK_FRAME_WIDTH-r.right:r.left;
 const right=v.flip?OAK_FRAME_WIDTH-r.left:r.right;
 const spriteLeft=x-v.origin*v.width;
 const spriteTop=y+v.groundOffset-v.height;
 return {left:spriteLeft+left*scale,right:spriteLeft+right*scale,
   top:spriteTop+r.top*scale,
   bottom:spriteTop+Math.min(r.bottom,OAK_FRAME_HEIGHT-v.rootCrop)*scale};
}
export function oakRootOverlapsRider(id:string,x:number,y:number,edition:number,riderX:number,riderY:number){
 const r=oakRootBounds(id,x,y,edition);
 // Bicycle ground contact tolerances; the canopy is never a collider.
 return riderX+9>r.left&&riderX-9<r.right&&riderY+15>r.top&&riderY-15<Math.max(r.bottom,y);
}

// Sort houses and tree trunks by the same projected ground point. Lower
// (closer) objects draw in front, while roots and shadows remain grounded.
export function sceneryGroundDepth(y:number){
 return 2+.8*Math.atan(y/500)/Math.PI;
}

// Road/sidewalk overhangs preserve the same ground-anchor ordering above traffic.
export function sceneryOverlayDepth(y:number){return 8+(sceneryGroundDepth(y)-1.6)*.8;}

// Conservative leafy envelope, derived from the original atlas's upper 58
// rows. It deliberately ends above the ground-level collision strips. The
// artwork, root crop, flip and trunk anchors remain completely unchanged.
const LEAF_TOP=[19,3,16,7,10] as const;
export function oakCanopyBounds(id:string,x:number,y:number,edition=1){
 const v=oakVisual(id,x,edition),scale=v.width/OAK_FRAME_WIDTH;
 const spriteTop=y+v.groundOffset-v.height;
 const left=x-v.origin*v.width;
 return {left,right:left+v.width,top:spriteTop+LEAF_TOP[v.frame]*scale,bottom:spriteTop+58*scale};
}
