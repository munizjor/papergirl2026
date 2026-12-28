"""Extract the approved scooter cells and stopped frame with a fixed wheel anchor."""
import sys
from pathlib import Path
from PIL import Image
source=Image.open(sys.argv[1]).convert("RGBA")
stopped=Image.open(sys.argv[2]).convert("RGBA")
out=Path(__file__).resolve().parent.parent/"public"/"art"
def extract(im,name,anchor,height=34):
 im.putalpha(im.getchannel("A").point(lambda n:0 if n<80 else n))
 bbox=im.getbbox();crop=im.crop(bbox);scale=height/crop.height
 crop=crop.resize((round(crop.width*scale),height),Image.Resampling.NEAREST)
 canvas=Image.new("RGBA",(48,48))
 canvas.alpha_composite(crop,(round(24+(bbox[0]-anchor)*scale),46-height))
 canvas.save(out/f"tito-beni-{name}.png",optimize=True)
for i,(name,x) in enumerate([("foot",438),("push",403),("glide",354)]):
 extract(source.crop((724*i,0,724*(i+1),724)),name,x)
extract(stopped,"stopped",661)
