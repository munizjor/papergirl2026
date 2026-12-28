"""Pack the 43 PNGs embedded in Tito's Houston Building Sprites document.
Convert the supplied .doc to .docx with LibreOffice before running.
Usage: python tools/building_art.py /path/to/buildings.docx
The original document is not distributed with the game.
"""
from docx import Document
from docx.oxml.ns import qn
from PIL import Image
from pathlib import Path
import io, re, sys

doc = Document(sys.argv[1])
assets = {}
for b in doc._element.xpath(".//a:blip"):
    part = doc.part.related_parts[b.get(qn("r:embed"))]
    n = int(re.search(r"image(\d+)", str(part.partname)).group(1))
    assets[n] = Image.open(io.BytesIO(part.blob)).convert("RGBA")
assert set(assets) == set(range(1, 44)), "Expected all 43 images"
w, h, columns = 96, 144, 8
sheet = Image.new("RGBA", (columns * w, 6 * h))
for n in sorted(assets):
    art = assets[n].crop(assets[n].getbbox())
    art.thumbnail((w, h), Image.Resampling.NEAREST)
    x, y = (n - 1) % columns * w, (n - 1) // columns * h
    sheet.paste(art, (x + (w - art.width) // 2, y + h - art.height))
sheet.save(Path(__file__).resolve().parents[1]/"public/art/houston-buildings.png", optimize=True)
