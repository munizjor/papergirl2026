"""Author the stopped rear-overhead rider using the supplied existing sprite.
The rear tire stays anchored on row 45; the bike and body lean together.
This pixel-authored pose is separate from the nine riding animation frames.
"""
from math import tan, radians
from pathlib import Path
from PIL import Image, ImageDraw
root=Path(__file__).resolve().parents[1]/'public/art'
src=Image.open(root/'tito-rider-straight-0.png').convert('RGBA')
# Remove the old pedaling right lower leg, leaving the pink shorts, bike and
# opposite foot intact. Shear the remaining body around the rear tire contact.
for y in range(32,38):
 for x in range(28,48):src.putpixel((x,y),(0,0,0,0))
out=Image.new('RGBA',(48,48))
for y in range(48):
 offset=max(0,round((45-y)*tan(radians(7))))
 out.alpha_composite(src.crop((0,y,48-offset,y+1)),(offset,y))
d=ImageDraw.Draw(out)
# A right leg contiguous with the shorts opening, bent gently toward the road.
# The left foot and both arms are retained from the source sprite.
outline=(20,33,49,255);skin=(244,187,137,255);shade=(201,137,91,255)
d.polygon([(30,31),(33,31),(34,34),(34,37),(34,40),(36,42),(37,44),(37,45),(31,45),(31,42),(31,39),(30,36),(29,34)],fill=outline)
d.polygon([(31,32),(32,32),(33,34),(32,36),(33,39),(33,41),(32,41),(32,38),(31,35),(30,34)],fill=skin)
d.line([(31,33),(31,35),(32,38),(32,40)],fill=shade,width=1)
d.rectangle((32,40,33,42),fill=(244,241,222,255))
d.rectangle((32,43,35,44),fill=(233,213,173,255))
d.point((36,44),fill=(209,188,151,255))
# Dark flat outsole and subtle contact shadow at the same ground level as tire.
d.line((32,45,36,45),fill=outline,width=1)
d.line((31,46,37,46),fill=(23,42,49,175),width=1)
out.save(root/'tito-rider-wait.png',optimize=True)
