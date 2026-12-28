"""Crop the four approved individual native-resolution PNGs without resampling."""
import sys
from pathlib import Path
from PIL import Image
root=Path(sys.argv[1])
repo=Path(__file__).resolve().parent.parent
out=repo/"public"/"art"
entries=[]
for name,anchor in [("foot",401.5),("push",401.5),("glide",397.5),("stopped",661.0)]:
 im=Image.open(root/f"{name}.png").convert("RGBA")
 # Discard faint isolated transparent-edge noise when locating the crop;
 # retain the original native pixels inside the bounding rectangle.
 bbox=im.getchannel("A").point(lambda n:255 if n>=80 else 0).getbbox()
 crop=im.crop(bbox)
 crop.save(out/f"tito-beni-{name}.png",optimize=True)
 entries.append(f'  {name}:{{width:{crop.width},height:{crop.height},originX:{(anchor-bbox[0])/crop.width:.8f}}},')
(repo/"src"/"beni-art.ts").write_text('''// Native crop bounds and wheel anchors from Tito's approved individual PNGs.
import {RIDER_SCALE} from "./traffic.ts";
import type {BeniFrame} from "./beni.ts";
export const BENI_VISIBLE_HEIGHT=39*RIDER_SCALE;
export const BENI_ART={
'''+ '\n'.join(entries)+'''
} as const;
export function beniVisual(frame:BeniFrame){
 const art=BENI_ART[frame],scale=BENI_VISIBLE_HEIGHT/art.height;
 return {width:art.width*scale,height:BENI_VISIBLE_HEIGHT,originX:art.originX,originY:1};
}
''')
