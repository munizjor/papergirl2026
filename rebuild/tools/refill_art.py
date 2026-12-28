"""Create the small ivory folded-newspaper refill sprite; thrown paper is unchanged."""
from PIL import Image,ImageDraw
from pathlib import Path
im=Image.new("RGBA",(26,19));d=ImageDraw.Draw(im)
d.ellipse((1,13,25,18),fill=(19,34,35,100))
# Stack outline, offset page layers and upper folded sheet.
d.polygon([(1,4),(3,1),(22,1),(24,4),(24,15),(2,15),(0,12),(0,6)],fill="#20303a")
d.rectangle((2,5,23,14),fill="#a19880")
d.rectangle((3,12,22,13),fill="#e9dfc5")
d.line((3,14,22,14),fill="#615d50")
d.rectangle((3,10,22,11),fill="#cfc4a9")
d.polygon([(3,3),(21,3),(23,5),(23,10),(2,10),(2,5)],fill="#f3e9cf")
d.rectangle((3,3,21,4),fill="#fffae7")
d.line((2,10,23,10),fill="#696759")
# Headline and little column rules read at one logical pixel.
d.rectangle((4,5,10,6),fill="#3f4b51")
d.line((4,8,10,8),fill="#717874")
d.line((4,9,8,9),fill="#9a9683")
d.rectangle((15,5,20,6),fill="#69716c")
d.line((15,8,21,8),fill="#797e73")
d.line((16,9,20,9),fill="#969684")
# One tan twine band wraps both sheets and the visible layered edge.
d.rectangle((12,2,13,15),fill="#ae8556")
d.line((12,2,12,15),fill="#e1be83")
d.point((13,4),fill="#8c6945")
im.save(Path(__file__).resolve().parents[1]/"public/art/refill-bundle.png",optimize=True)
