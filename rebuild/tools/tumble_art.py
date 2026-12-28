"""Extract the supplied three frame sheet and its independent dropped newspaper."""
import sys
from pathlib import Path
from PIL import Image
from PIL import ImageChops
src=Image.open(sys.argv[1]).convert("RGBA")
out=Path(__file__).resolve().parent.parent/"public"/"art"
assert src.size==(2172,724)
# Exact sheet panel dimensions, separate paper from each rider frame. Background
# alpha noise is discarded; sprite pixels remain, without inventing artwork.
for i,(name,cut,anchor) in enumerate([("fall",552,405),("down",552,443),("getup",495,376)]):
    panel=src.crop((i*724,0,i*724+cut,724))
    panel.putalpha(panel.getchannel("A").point(lambda n:0 if n<80 else n))
    bbox=panel.getbbox();image=panel.crop(bbox)
    scale=.115
    image=image.resize((round(image.width*scale),round(image.height*scale)),Image.Resampling.NEAREST)
    canvas=Image.new("RGBA",(112,48))
    canvas.alpha_composite(image,(round(56+(bbox[0]-anchor)*scale),46-image.height))
    canvas.save(out/f"tito-rider-{name}.png",optimize=True)
paper=src.crop((560,0,724,724));paper.putalpha(paper.getchannel("A").point(lambda n:0 if n<80 else n))
paper=paper.crop(paper.getbbox())
paper.thumbnail((12,10),Image.Resampling.NEAREST)
paper.save(out/"tito-dropped-paper.png",optimize=True)
