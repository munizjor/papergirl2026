"""Optimized gameplay sprites from the user-provided Houston concept sheets.
Usage: python tools/tito_art.py /path/to/source-dir
"""
from PIL import Image, ImageDraw
import numpy as np
from scipy import ndimage
from pathlib import Path
import sys
source=Path(sys.argv[1])
out=Path(__file__).resolve().parents[1]/'public/art'
N=Image.Resampling.NEAREST
# The rider sheet contains a painted blue-gray background, not real transparency.
# Pull the light garment, skin, hair, and bike pixels, then recover the nearby
# dark ink outlines; remove the soft cast shadow and preserve the wheel holes.
sheet=Image.open(source/'bike.png').convert('RGBA')
frames=[]
for row,(state,yr) in enumerate([('straight',(55,330)),('left',(370,635)),('right',(685,940))]):
    for col,cx in enumerate([450,805,1155]):
        im=sheet.crop((cx-110,yr[0],cx+110,yr[1]))
        a=np.array(im); r,g,b=np.moveaxis(a[:,:,:3],-1,0).astype(int)
        # Distinguish bright blue/pink and warm cream from smoky background.
        bright=((r>75)&(g>65)) | ((b>101)&(g>78)&(b-r>30)) | ((r>80)&(r-g>12))
        dark=(r<35)&(g<51)&(b<73)
        mask=bright | (ndimage.binary_dilation(bright,iterations=7)&dark)
        mask=ndimage.binary_closing(mask,iterations=1)
        labels,n=ndimage.label(mask)
        sizes=np.bincount(labels.ravel()); sizes[0]=0
        # Keep the rider and adjoining component detached by at most a few pixels.
        main=labels==sizes.argmax()
        mask=mask & ndimage.binary_dilation(main,iterations=8)
        a[:,:,3]=np.where(mask,255,0)
        im=Image.fromarray(a)
        bbox=im.getbbox(); print(state,col,bbox)
        im=im.crop(bbox)
        frames.append((state,col,im))
# Straight poses' median height drives common scale. Crop padding is uniform.
scale=39/np.median([i.height for s,c,i in frames if s=='straight'])
for state,col,im in frames:
    small=im.resize((round(im.width*scale),round(im.height*scale)),N)
    # Ground anchor is rear wheel, not geometric center, for the diagonal poses.
    aa=np.array(small)[:,:,3]
    bottom=aa[max(0,small.height-5):]
    xx=np.where(bottom>0)[1]
    ax=round(np.median(xx)) if len(xx) else small.width//2
    canvas=Image.new('RGBA',(48,48))
    canvas.alpha_composite(small,(24-ax,46-small.height))
    canvas.save(out/f'tito-rider-{state}-{col}.png',optimize=True)
# Genuine alpha already supplied on the car and landmark sheets.
sw=Image.open(source/'swangas.png').convert('RGBA')
for color,x in [('burgundy',(0,768)),('gold',(768,1536))]:
    im=sw.crop((x[0],0,x[1],sw.height))
    alpha=np.array(im.getchannel('A')); alpha[alpha<128]=0; im.putalpha(Image.fromarray(alpha))
    im=im.crop(im.getbbox())
    im.thumbnail((56,56),N)
    canvas=Image.new('RGBA',(64,64)); canvas.alpha_composite(im,((64-im.width)//2,61-im.height)); canvas.save(out/f'tito-swanga-{color}.png',optimize=True)
lm=Image.open(source/'landmarks.png').convert('RGBA')
for name,x,wh in [('astrodome',(0,820),(240,150)),('monument',(820,1360),(126,200)),('space-center',(1360,2172),(220,150))]:
    im=lm.crop((x[0],0,x[1],lm.height)); a=np.array(im.getchannel('A')); a[a<128]=0;im.putalpha(Image.fromarray(a));im=im.crop(im.getbbox());im.thumbnail(wh,N);im.save(out/f'tito-{name}.png',optimize=True)
Image.open(source/'opening.png').convert('RGB').save(out/'tito-opening.jpg',quality=92,optimize=True)
for scene in ('stop','detention'):
    im=Image.open(source/f'{scene}.png').convert('RGB')
    im.save(out/f'tito-{scene}.webp',quality=90,method=6)
# Original low-res rear/up-screen warning SUV to match existing vehicle family.
# Keep the dark body and distinct light bar readable at mobile scale.
im=Image.new('RGBA',(48,56));d=ImageDraw.Draw(im)
d.rectangle((9,10,38,51),fill='#131f30')
d.rectangle((5,17,42,29),fill='#121b29')
d.rectangle((5,36,42,48),fill='#121b29')
d.polygon([(13,3),(34,3),(40,9),(44,46),(39,53),(8,53),(3,46),(7,9)],fill='#172337')
d.polygon([(14,5),(33,5),(38,11),(41,45),(36,50),(11,50),(6,45),(9,11)],fill='#edf0df')
d.rectangle((10,9,37,17),fill='#3c5469')
d.rectangle((13,10,34,13),fill='#7590a0')
d.rectangle((11,18,36,31),fill='#d5d9d0')
d.rectangle((6,20,10,43),fill='#23374b');d.rectangle((37,20,41,43),fill='#23374b')
d.rectangle((11,32,36,40),fill='#263a50');d.rectangle((14,33,32,35),fill='#849cac')
d.rectangle((10,41,37,48),fill='#b3c0b6');d.rectangle((9,45,14,48),fill='#e14447');d.rectangle((33,45,38,48),fill='#e14447')
d.rectangle((18,45,29,47),fill='#263a50')
d.rectangle((8,19,39,24),fill='#101b2c')
d.rectangle((10,20,22,23),fill='#3567cb');d.rectangle((25,20,37,23),fill='#d54448')
d.rectangle((12,20,20,21),fill='#86c5fa');d.rectangle((27,20,35,21),fill='#ffbc9d')
im.save(out/'tito-suv.png',optimize=True)

# Tito’s newer transparent SUV can be provided alongside the original sheets.
new_suv=source/'v14'/'new-suv.png'
if new_suv.exists():
    im=Image.open(new_suv).convert('RGBA')
    alpha=im.getchannel('A').point(lambda value:255 if value>=128 else 0)
    im.putalpha(alpha); im=im.crop(alpha.getbbox())
    im=im.resize((round(im.width*66/im.height),66),N)
    im.save(out/'tito-suv.png',optimize=True)

# Optional V15 replacement regular traffic artwork. Preserve existing 40x52
# sprite boxes and center alignment, and leave both swangas untouched.
traffic_sources = source/'v15'
for index, color in enumerate(('blue', 'green', 'red')):
    path = traffic_sources/f'{color}.png'
    if path.exists():
        im = Image.open(path).convert('RGBA')
        alpha = im.getchannel('A').point(lambda value: 255 if value >= 128 else 0)
        im.putalpha(alpha)
        im = im.crop(alpha.getbbox())
        im.thumbnail((33,46), N)
        canvas = Image.new('RGBA',(40,52))
        canvas.alpha_composite(im,((40-im.width)//2,(52-im.height)//2))
        canvas.save(out/f'car{index}.png',optimize=True)

# V16 matching front artwork, natively facing downscreen. Keep the same
# canvas and scale as the rear views; renderer compensates for native heading.
front_sources = source/'v16'
for index, color in enumerate(('blue', 'green', 'red')):
    path = front_sources/f'{color}.png'
    if path.exists():
        im = Image.open(path).convert('RGBA')
        alpha = im.getchannel('A').point(lambda value: 255 if value >= 128 else 0)
        im.putalpha(alpha)
        im = im.crop(alpha.getbbox())
        im.thumbnail((33,46), N)
        canvas = Image.new('RGBA',(40,52))
        canvas.alpha_composite(im,((40-im.width)//2,(52-im.height)//2))
        canvas.save(out/f'car-front{index}.png',optimize=True)

# V17 horizontal views, native left/right heading. Use the same 46-pixel
# vehicle length limit, centered so the world/collision anchor does not shift.
for index, color in enumerate(('blue', 'green', 'red')):
    for direction in ('left', 'right'):
        path = source/'v17'/f'{color}-{direction}.png'
        if path.exists():
            im = Image.open(path).convert('RGBA')
            alpha = im.getchannel('A').point(lambda value: 255 if value >= 128 else 0)
            im.putalpha(alpha)
            im = im.crop(alpha.getbbox())
            im.thumbnail((46,33), N)
            canvas = Image.new('RGBA',(52,40))
            canvas.alpha_composite(im,((52-im.width)//2,(40-im.height)//2))
            canvas.save(out/f'car-{direction}{index}.png',optimize=True)

# V17 dedicated three-quarter turn frames: front and rear, both directions.
# Balance the diagonal footprint against the existing 46px body length.
for index, color in enumerate(('blue', 'green', 'red')):
    for direction, basename in (('down-right','downright'), ('down-left','turn3'),
                                ('up-right','turn-right'), ('up-left','turn-left')):
        path = source/'v17'/f'{color}-{basename}.png'
        if path.exists():
            im = Image.open(path).convert('RGBA')
            alpha = im.getchannel('A').point(lambda value: 255 if value >= 128 else 0)
            im.putalpha(alpha)
            im = im.crop(alpha.getbbox())
            im.thumbnail((44,44), N)
            canvas = Image.new('RGBA',(52,52))
            canvas.alpha_composite(im,((52-im.width)//2,(52-im.height)//2))
            canvas.save(out/f'car-{direction}{index}.png',optimize=True)

# V20 DeLorean family supplied in all eight directional views; match ordinary car lengths.
for direction in ('rear','front','left','right','up-left','up-right','down-left','down-right'):
    path=source/'v20'/f'{direction}.png'
    if path.exists():
        im=Image.open(path).convert('RGBA')
        alpha=im.getchannel('A').point(lambda v:255 if v>=128 else 0)
        im.putalpha(alpha);im=im.crop(alpha.getbbox())
        if direction in ('rear','front'): canvas_size,limit=(40,52),(33,46)
        elif direction in ('left','right'): canvas_size,limit=(52,40),(46,33)
        else: canvas_size,limit=(52,52),(44,44)
        im.thumbnail(limit,N)
        canvas=Image.new('RGBA',canvas_size)
        canvas.alpha_composite(im,((canvas.width-im.width)//2,(canvas.height-im.height)//2))
        canvas.save(out/f'delorean-{direction}.png',optimize=True)
