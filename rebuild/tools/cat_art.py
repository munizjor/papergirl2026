from pathlib import Path
from PIL import Image,ImageDraw
out=Path(__file__).resolve().parent.parent / "public" / "art"
ink='#202a3b'; shadow='#24384666'; charcoal='#4f626d'; silver='#98aaa9'; light='#c4cdba'; white='#f4e5c4'; pink='#db527a'; green='#9eb474'
def save(im,n):im.save(out/(n+'.png'))
# 36×28: striped gray alley cat, left-facing, ground anchor (18,25).
for idx in range(4):
 im=Image.new('RGBA',(36,28));d=ImageDraw.Draw(im)
 d.ellipse((4,20,32,26),fill=shadow)
 # running gait, alternating fore and hind legs
 for j,x in enumerate([11,15,23,27]):
  dx=[-4,-1,4,1][(idx+j)%4]
  d.line([(x,16),(x+dx,21),(x+dx-1,23)],fill=ink,width=4)
  d.line([(x,17),(x+dx,21)],fill=charcoal,width=2)
  d.line([(x+dx-1,23),(x+dx+1,23)],fill=white,width=2)
 # long curved tail
 wag=[1,0,-1,0][idx]
 tail=[(27,13),(30,10),(33,5+wag),(34,2+wag)]
 d.line(tail,fill=ink,width=5)
 d.line(tail,fill=charcoal,width=3)
 d.line([(33,5+wag),(34,2+wag)],fill=silver,width=2)
 # sleek body
 d.polygon([(9,11),(15,8),(24,9),(29,12),(30,16),(26,19),(14,19),(8,16)],fill=charcoal,outline=ink)
 d.polygon([(13,10),(22,10),(27,13),(25,15),(15,15),(10,13)],fill=silver)
 for x in (17,21,25):d.line([(x,9),(x-1,13)],fill=ink,width=2)
 # pointed ears and face
 d.polygon([(2,11),(3,4),(5,3),(10,7),(14,3),(16,5),(16,12),(18,15),(14,20),(7,21),(3,18),(1,15)],fill=silver,outline=ink)
 d.polygon([(4,7),(5,5),(8,8)],fill=pink)
 d.polygon([(12,8),(14,5),(15,9)],fill=pink)
 d.polygon([(2,15),(5,13),(8,15),(12,13),(15,16),(13,19),(7,20),(3,18)],fill=white)
 d.rectangle((5,11,6,12),fill=green);d.point((5,12),fill=ink)
 d.rectangle((12,11,13,12),fill=green);d.point((12,12),fill=ink)
 d.point((3,15),fill=pink)
 d.line([(8,8),(9,9),(10,8)],fill=charcoal,width=1)
 d.line([(4,17),(1,17)],fill=ink,width=1)
 d.line([(4,19),(1,20)],fill=ink,width=1)
 save(im,'cat'+str(idx))
