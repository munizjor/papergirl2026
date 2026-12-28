from PIL import Image, ImageDraw
from pathlib import Path
import random, math, json
out=Path('/tmp/papergirl-art')
P=dict(ink='#202a3b',dark='#344454',navy='#344b76',blue='#416d9b',cap='#527ecf',caplight='#9ac3f3',pink='#db527a',pinklight='#f994a4',cream='#f4e5c4',white='#fff3d9',skin='#df936c',skinlight='#ffd5a3',gold='#eebc5e',goldshadow='#b97c3d',brick='#b76554',clay='#d58b69',grass='#79965c',grasslight='#9eb474',grassdark='#557653',road='#4e5b68',roadlight='#677480',shadow='#283b4c')
def canvas(w,h):
 im=Image.new('RGBA',(w,h)); return im,ImageDraw.Draw(im)
def poly(d,pts,fill,outline=None):d.polygon(pts,fill=P.get(fill,fill),outline=P.get(outline,outline) if outline else None)
def rect(d,box,c):d.rectangle(box,fill=P.get(c,c))
def line(d,pts,c,w=1):d.line(pts,fill=P.get(c,c),width=w)
def ellipse(d,box,c,outline=None):d.ellipse(box,fill=P.get(c,c),outline=P.get(outline,outline) if outline else None)
def save(im,n):im.save(out/(n+'.png'))
# Rider, upward-facing with visible rear wheel, messenger satchel and characteristic ponytail/pink bike.
# Fixed 48x48, floor anchor center at (24,45), no root motion.
for frame in range(4):
 im,d=canvas(48,48)
 bob=frame%2
 # contact shadow
 ellipse(d,(10,37,37,46),'#24384666')
 # two wheels in projected three-quarter pose
 ellipse(d,(15,19,27,34),'ink'); ellipse(d,(18,22,24,31),'roadlight');ellipse(d,(20,24,22,29),'cream')
 ellipse(d,(25,29,38,45),'ink');ellipse(d,(28,32,35,42),'roadlight');ellipse(d,(30,34,33,40),'cream')
 # frame
 line(d,[(21,27),(29,31),(23,37),(21,27)],'pinklight',3)
 line(d,[(23,37),(31,36),(29,31)],'pink',3)
 line(d,[(30,37),(31,25)],'ink',2)
 line(d,[(26,25),(36,25)],'pink',3)
 # legs and shoes
 if bob:
  line(d,[(23,26),(18,32),(20,37)],'skin',4)
  line(d,[(27,27),(31,31),(30,35)],'skinlight',4)
  rect(d,(17,36,23,39),'ink');rect(d,(28,34,33,37),'blue')
 else:
  line(d,[(23,26),(19,30),(19,34)],'skinlight',4)
  line(d,[(27,27),(30,33),(27,38)],'skin',4)
  rect(d,(17,33,23,36),'blue');rect(d,(25,37,31,40),'ink')
 # jacket and shoulder
 poly(d,[(17,17-bob),(24,15-bob),(31,17-bob),(32,24),(27,29),(20,27),(15,23)],'navy','ink')
 poly(d,[(18,19-bob),(24,17-bob),(29,18-bob),(29,21),(20,23)],'cap')
 # arm to handlebars
 line(d,[(29,19-bob),(33,20),(35,25)],'ink',5)
 line(d,[(29,19-bob),(32,21),(35,24)],'skinlight',3)
 line(d,[(18,20-bob),(17,25),(21,27)],'ink',4)
 line(d,[(18,21-bob),(18,24),(21,26)],'skin',2)
 # messenger bag
 poly(d,[(13,19),(18,18),(22,22),(21,29),(14,28),(12,25)],'cream','ink')
 rect(d,(14,21,19,23),'gold');line(d,[(15,19),(19,17),(23,17)],'ink',2)
 rect(d,(15,23,18,24),'ink')
 # hair, cap. facing up-right
 poly(d,[(20,10-bob),(16,13-bob),(13,15-bob),(8,15-bob),(10,20-bob),(15,21-bob),(19,16-bob),(23,15-bob)],'gold','ink')
 line(d,[(11,17-bob),(16,17-bob),(20,13-bob)],'skinlight',2)
 poly(d,[(20,9-bob),(26,8-bob),(31,11-bob),(31,16-bob),(27,19-bob),(21,17-bob),(18,13-bob)],'skinlight','ink')
 rect(d,(28,13-bob,29,14-bob),'ink')
 poly(d,[(17,8-bob),(21,4-bob),(27,4-bob),(32,7-bob),(32,12-bob),(25,12-bob),(18,11-bob)],'cap','ink')
 poly(d,[(20,6-bob),(25,5-bob),(29,6-bob),(30,8-bob),(21,9-bob)],'caplight')
 poly(d,[(29,10-bob),(35,11-bob),(36,13-bob),(30,14-bob),(27,12-bob)],'navy','ink')
 save(im,'rider'+str(frame))
# horizontal sheet
sheet=Image.new('RGBA',(48*4,48))
for i in range(4):sheet.alpha_composite(Image.open(out/f'rider{i}.png'),(i*48,0))
save(sheet,'rider-sheet')
# two house variants, ground anchor (48,86), porch marker at (48,76)
for idx in range(3):
 im,d=canvas(96,96); shade=['#b76554','#658194','#b2a276'][idx]; light=['#d58b69','#8ca6ac','#d7c69d'][idx]
 # ground shadow and lawn plot
 poly(d,[(11,76),(64,57),(91,72),(43,94)],'#344a4966')
 poly(d,[(6,69),(61,49),(91,67),(38,92)],'grass','grassdark')
 poly(d,[(11,73),(61,56),(85,68),(38,87)],'grasslight')
 # house wall perspective
 poly(d,[(12,40),(55,40),(55,76),(12,61)],light,'ink')
 poly(d,[(55,40),(82,28),(82,64),(55,76)],shade,'ink')
 # front wall bricks
 for y in (49,54,59,64,69):
  for x in range(15+(y%2)*4,53,9):
   if y<61+(x-12)*.35:line(d,[(x,y),(min(x+6,53),y+2)],shade)
 # roof silhouette and pitched roof planes
 poly(d,[(7,40),(29,12),(63,6),(88,25),(56,44)],'ink')
 poly(d,[(11,39),(30,16),(54,23),(53,41)],'dark','ink')
 poly(d,[(30,16),(63,9),(84,26),(54,23)],'roadlight','ink')
 poly(d,[(54,23),(84,26),(57,40)],'navy','ink')
 for n in range(3):
  line(d,[(33+n*7,15-n),(53+n*8,20+n*2)],'shadow')
 # front window
 poly(d,[(18,44),(29,48),(29,59),(18,55)],'cream','ink');poly(d,[(20,47),(27,49),(27,56),(20,54)],'blue');line(d,[(23,48),(23,55)],'cream')
 # porch and entry
 poly(d,[(39,50),(50,54),(50,71),(39,67)],'cream','ink')
 poly(d,[(41,53),(48,55),(48,69),(41,66)],'navy')
 rect(d,(46,61,47,62),'gold')
 poly(d,[(36,69),(51,74),(57,73),(42,82),(29,77)],'cream','ink')
 # side window
 for x in (61,72):
  poly(d,[(x,47),(x+7,44),(x+7,53),(x,56)],'cream','ink')
  poly(d,[(x+2,48),(x+5,47),(x+5,52),(x+2,53)],'blue')
 # walkway from front porch toward curb
 poly(d,[(38,79),(48,76),(73,87),(63,92)],'#e0c9a0')
 line(d,[(47,82),(55,79)],'clay');line(d,[(56,87),(65,84)],'clay')
 # shrubs
 for x,y in [(15,67),(25,71),(73,69),(82,65)]:
  ellipse(d,(x-4,y-4,x+4,y+3),'grassdark','ink');ellipse(d,(x-3,y-3,x+1,y),'grasslight')
 # chimney
 poly(d,[(65,9),(72,6),(76,8),(69,12)],'ink');poly(d,[(65,9),(69,12),(69,24),(65,21)],shade);poly(d,[(69,12),(76,8),(76,20),(69,24)],light)
 save(im,'house'+str(idx))
# sedan front-up orientation, 40x52
for idx,(base,hi) in enumerate([('#537db0','#92c5e8'),('#b85857','#e98a70'),('#72966e','#bad0a2')]):
 im,d=canvas(40,52)
 ellipse(d,(4,34,36,49),'#22344177')
 for x in (6,27):
  rect(d,(x,20,x+7,29),'ink');rect(d,(x,35,x+7,44),'ink')
 poly(d,[(11,4),(27,4),(34,16),(34,40),(30,47),(10,47),(6,40),(6,16)],base,'ink')
 poly(d,[(11,7),(27,7),(31,16),(9,16)],hi,'ink')
 poly(d,[(12,19),(28,19),(30,27),(10,27)],'navy','ink')
 poly(d,[(12,19),(27,19),(23,21),(12,22)],'caplight')
 rect(d,(11,29,29,35),hi);poly(d,[(10,36),(30,36),(29,42),(11,42)],'navy','ink')
 line(d,[(9,17),(9,38)],hi,2);line(d,[(31,18),(31,38)],'dark',2)
 rect(d,(9,43,14,44),'pinklight');rect(d,(26,43,31,44),'pinklight')
 rect(d,(17,44,23,46),'cream')
 line(d,[(12,48),(28,48)],'roadlight',2)
 save(im,'car'+str(idx))
# dog, side-on run: four frames
for idx in range(4):
 im,d=canvas(40,28)
 ellipse(d,(5,20,35,26),'#22344155')
 # legs alternating
 for n,x in enumerate((13,19,27,31)):
  offset=[-3,0,3,0][(idx+n)%4];line(d,[(x,16),(x+offset,23),(x+offset+3,24)],'ink',4);line(d,[(x,16),(x+offset,22)],'goldshadow',2)
 poly(d,[(13,10),(21,8),(30,10),(34,15),(29,20),(18,19),(10,16)],'goldshadow','ink')
 poly(d,[(14,10),(21,9),(29,11),(30,15),(18,16)],'gold')
 poly(d,[(30,13),(35,10),(36,5),(39,5),(39,12),(34,16)],'gold','ink')
 poly(d,[(5,10),(6,4),(10,3),(13,8),(16,4),(19,7),(18,15),(13,20),(6,18),(2,14)],'gold','ink')
 poly(d,[(4,13),(8,12),(13,14),(12,19),(6,17)],'cream');rect(d,(3,13,5,14),'ink');rect(d,(8,10,9,11),'ink')
 line(d,[(14,15),(17,17)],'pink',2)
 save(im,'dog'+str(idx))
sheet=Image.new('RGBA',(160,28))
for i in range(4):sheet.alpha_composite(Image.open(out/f'dog{i}.png'),(i*40,0))
save(sheet,'dog-sheet')
# Decorative tree / bin / hydrant / newspaper / porch marker
im,d=canvas(48,64)
ellipse(d,(8,50,40,60),'#24384655');poly(d,[(21,28),(28,27),(28,53),(22,57),(19,53)],'goldshadow','ink');line(d,[(24,37),(24,53)],'gold')
for box,col in [((5,20,25,42),'grassdark'),((20,16,42,41),'grassdark'),((5,11,31,37),'grass'),((19,7,43,33),'grass'),((11,3,33,24),'grasslight')]:ellipse(d,box,col,'ink')
for x,y in [(13,14),(27,18),(17,8),(32,12),(9,28),(27,30)]:rect(d,(x,y,x+3,y+1),'grasslight')
save(im,'tree')
im,d=canvas(22,28);ellipse(d,(2,22,20,27),'#24384666');poly(d,[(4,7),(18,7),(16,24),(6,24)],'dark','ink');rect(d,(3,5,18,8),'roadlight');rect(d,(7,10,8,22),'blue');rect(d,(13,9,14,21),'roadlight');rect(d,(8,3,14,4),'ink');save(im,'bin')
im,d=canvas(20,24);ellipse(d,(3,19,17,23),'#24384666');rect(d,(7,5,13,20),'ink');rect(d,(8,6,12,18),'brick');rect(d,(5,7,15,12),'pink');rect(d,(8,4,12,6),'pinklight');rect(d,(7,10,9,12),'cream');save(im,'hydrant')
im,d=canvas(18,14);poly(d,[(1,4),(12,1),(16,5),(14,12),(3,13)],'cream','ink');line(d,[(4,5),(12,3)],'dark',2);line(d,[(4,8),(12,6)],'roadlight');line(d,[(5,11),(11,9)],'roadlight');rect(d,(12,7,14,9),'gold');save(im,'paper')
for done in (0,1):
 im,d=canvas(24,18)
 ellipse(d,(0,0,23,17),'#24384688');ellipse(d,(2,2,21,15),'#3e755d' if done else '#eebc5e','ink')
 if done:line(d,[(7,9),(10,12),(16,5)],'white',2)
 else:poly(d,[(8,5),(16,5),(12,12)],'ink')
 save(im,'target-done' if done else 'target')
# Layered urban skyline, opaque horizontally seamless tile (320x100)
im,d=canvas(320,100)
for y in range(100):rect(d,(0,y,319,y), '#91bdcc' if y<43 else ('#bbd3c9' if y<70 else '#edc9a0'))
ellipse(d,(255,15,291,51),'#f5d79d')
for x,y,w,h in [(4,46,36,3),(51,25,37,3),(91,49,28,4),(145,15,23,3),(186,34,41,3),(285,44,29,4)]:
 rect(d,(x,y,x+w,y+h),'#e9dfc6')
rng=random.Random(2026)
for x in range(0,320,20):
 h=rng.randint(18,43);rect(d,(x,100-h,x+17,99),'#6d8d98')
for x,w,h in [(5,22,44),(31,18,34),(52,29,53),(87,16,42),(108,35,65),(148,22,39),(175,35,48),(215,29,36),(249,23,57),(277,34,38)]:
 y=100-h;rect(d,(x,y,x+w,99),'#426777');line(d,[(x,y),(x+w,y)],'dark')
 for wx in range(x+4,x+w-2,6):
  for wy in range(y+5,99,9):rect(d,(wx,wy,wx+2,wy+3),'#9ebabc')
rect(d,(122,25,125,35),'dark');rect(d,(116,34,132,36),'dark')
save(im,'skyline')
# repeated terrain tiles 32x32, small restrained texture
for name,c in [('grass-tile','grass'),('road-tile','road'),('walk-tile','cream')]:
 im,d=canvas(32,32);rect(d,(0,0,31,31),c)
 rng=random.Random(12)
 if name=='grass-tile':
  for _ in range(14):
   x,y=rng.randrange(32),rng.randrange(32);rect(d,(x,y,min(x+1,31),y),'grasslight' if _%2 else 'grassdark')
 elif name=='road-tile':
  for _ in range(18):
   x,y=rng.randrange(32),rng.randrange(32);rect(d,(x,y,x,y),'roadlight' if _%2 else 'dark')
 else:
  line(d,[(0,0),(31,0)],'clay');line(d,[(0,0),(0,31)],'clay')
  for _ in range(7):
   x,y=rng.randrange(2,31),rng.randrange(2,31);rect(d,(x,y,x,y),'goldshadow')
 save(im,name)
# contact sheet for review -- not required in game
items=['rider-sheet','dog-sheet','house0','house1','house2','car0','car1','tree','bin','hydrant','paper','target','target-done','skyline','grass-tile','road-tile','walk-tile']
preview=Image.new('RGB',(600,430),'#36495b');pd=ImageDraw.Draw(preview)
positions=[(12,12),(225,12),(10,90),(110,90),(210,90),(320,120),(365,120),(418,105),(470,140),(500,140),(527,140),(550,140),(575,140),(12,210),(350,240),(390,240),(430,240)]
for n,(x,y) in zip(items,positions):
 tile=Image.open(out/(n+'.png'));preview.paste(tile,(x,y+12),tile);pd.text((x,y),n,fill='#f4e5c4')
preview.resize((1200,860),Image.Resampling.NEAREST).save(out/'preview.png')
im,d=canvas(18,25)
ellipse(d,(2,20,16,24),'#24384666')
rect(d,(7,8,10,22),'ink');rect(d,(8,10,9,21),'goldshadow')
poly(d,[(1,6),(4,2),(12,2),(15,5),(15,12),(1,12)],'blue','ink')
poly(d,[(3,5),(6,3),(11,3),(13,6),(4,6)],'caplight')
rect(d,(2,8,7,10),'navy');line(d,[(12,8),(12,2),(15,2)],'pink',2)
save(im,'mailbox')
