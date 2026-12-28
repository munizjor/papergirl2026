"""Pack Tito's five supplied oak sprites, oak1.png...oak5.png, into the game sheet."""
from pathlib import Path
from PIL import Image, ImageOps
import sys
root=Path(sys.argv[1])
sheet=Image.new("RGBA",(128*10,80))
for i in range(1,6):
    im=Image.open(root/f"oak{i}.png").convert("RGBA")
    im=im.crop(im.getbbox())
    im.thumbnail((128,80),Image.Resampling.NEAREST)
    frame=Image.new("RGBA",(128,80))
    frame.paste(im,((128-im.width)//2,80-im.height))
    sheet.paste(frame,((i-1)*128,0))
    sheet.paste(ImageOps.mirror(frame),((i+4)*128,0))
sheet.save(Path(__file__).resolve().parents[1]/"public/art/houston-oaks.png",optimize=True)
