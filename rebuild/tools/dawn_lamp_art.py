"""Two crisp curb-facing dawn streetlamp frames, 28x54 pixels each."""
from PIL import Image, ImageDraw, ImageOps
from pathlib import Path
w,h=28,54
def lamp(left):
 im=Image.new("RGBA",(w,h));d=ImageDraw.Draw(im)
 # Pole at x=10, arm toward roadway on the left curb.
 d.ellipse((4,48,17,53),fill=(25,36,42,105))
 d.polygon([(8,50),(8,13),(9,8),(12,5),(20,5),(23,7),(23,11),(20,13),(13,13),(12,16),(12,50)],fill="#182630")
 d.polygon([(9,48),(9,13),(10,9),(13,7),(20,7),(22,8),(21,10),(13,10),(11,14),(11,48)],fill="#3d4c58")
 d.line([(10,47),(10,13),(11,10),(14,8),(20,8)],fill="#687984",width=1)
 d.rectangle((7,49,13,51),fill="#25343d")
 d.line([(8,49),(12,49)],fill="#586974")
 d.polygon([(18,9),(23,9),(25,11),(25,14),(18,14),(17,12)],fill="#1b2b37")
 d.line([(18,10),(23,10)],fill="#60727d")
 d.rectangle((18,12,25,14),fill="#b18758")
 d.rectangle((19,12,24,13),fill="#f6d7a1")
 d.line([(20,12),(23,12)],fill="#fff0c7")
 if not left:
  im=ImageOps.mirror(im);d=ImageDraw.Draw(im)
  # Restore the same screen-left rim highlight after mirroring.
  d.line([(15,16),(15,47)],fill="#687984")
 return im
sheet=Image.new("RGBA",(w*2,h));sheet.paste(lamp(True),(0,0));sheet.paste(lamp(False),(w,0))
sheet.save(Path(__file__).resolve().parents[1]/"public/art/dawn-streetlights.png",optimize=True)
