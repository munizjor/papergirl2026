"""Two crisp, elevated curb-facing dawn streetlamp frames, 38x64 pixels."""
from PIL import Image, ImageDraw, ImageOps
from pathlib import Path
w,h=38,64
def lamp(left):
 im=Image.new("RGBA",(w,h));d=ImageDraw.Draw(im)
 d.ellipse((4,58,17,63),fill=(25,36,42,105))
 # Tall slim pole, short curved elbow, horizontal overhang above the rider.
 d.polygon([(8,60),(8,15),(9,9),(12,5),(28,5),(32,7),(32,11),(28,13),(13,13),(12,16),(12,60)],fill="#182630")
 d.polygon([(9,58),(9,15),(10,10),(13,7),(28,7),(30,8),(29,10),(13,10),(11,14),(11,58)],fill="#3d4c58")
 d.line([(10,57),(10,13),(11,10),(14,8),(28,8)],fill="#687984",width=1)
 d.rectangle((7,59,13,61),fill="#25343d")
 d.line([(8,59),(12,59)],fill="#586974")
 d.polygon([(27,9),(33,9),(36,11),(36,14),(27,14),(26,12)],fill="#1b2b37")
 d.line([(27,10),(33,10)],fill="#60727d")
 d.rectangle((27,12,35,14),fill="#b18758")
 d.rectangle((28,12,34,13),fill="#f6d7a1")
 d.line([(29,12),(33,12)],fill="#fff0c7")
 if not left:
  im=ImageOps.mirror(im);d=ImageDraw.Draw(im)
  d.line([(25,16),(25,57)],fill="#687984")
 return im
sheet=Image.new("RGBA",(w*2,h));sheet.paste(lamp(True),(0,0));sheet.paste(lamp(False),(w,0))
sheet.save(Path(__file__).resolve().parents[1]/"public/art/dawn-streetlights.png",optimize=True)
