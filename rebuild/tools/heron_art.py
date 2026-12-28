"""Extract the four approved branch-free poses from the supplied 52883 screenshot.
All use the same source-pixel scale; body/foot anchors are common between frames.
No new drawing, no branch baked into the art.
"""
from pathlib import Path
import sys
from PIL import Image
import numpy as np

source=Image.open(sys.argv[1]).convert("RGB")
out=Path(__file__).resolve().parent.parent/"public"/"art"
# Anchor coordinates measured against the original screenshot crop.
specs={
 "up":((0,900,260,1250),(132,201)),
 "out":((260,900,550,1250),(146,204)),
 "down":((550,900,810,1250),(133,204)),
 "perch":((780,1240,1080,1510),(147,200)),
}
for name,(bounds,anchor) in specs.items():
 a=np.array(source.crop(bounds))
 alpha=np.where(a.max(axis=2)>16,255,0).astype("uint8")
 im=Image.fromarray(np.dstack((a,alpha)),"RGBA")
 bbox=im.getbbox()
 assert bbox
 crop=im.crop(bbox)
 # 0.16 output pixels per screenshot pixel, 0.5 game units per output pixel.
 # Area filtering at preprocessing retains the fine pale plumes and ochre feet;
 # runtime sprite sampling is nearest-neighbor.
 k=.16
 img=crop.resize(tuple(max(1,round(v*k)) for v in crop.size),Image.Resampling.BOX)
 dims=(26,30) if name=="perch" else (44,44)
 ax,ay=(13,29) if name=="perch" else (22,22)
 x=round(ax-(anchor[0]-bbox[0])*k);y=round(ay-(anchor[1]-bbox[1])*k)
 canvas=Image.new("RGBA",dims)
 canvas.alpha_composite(img,(x,y))
 canvas.save(out/f"tito-heron-{name}.png",optimize=True)
 print(name,bbox,crop.size,img.size,(x,y),canvas.getbbox())
