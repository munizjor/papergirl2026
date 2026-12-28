from pathlib import Path
from PIL import Image,ImageDraw
import random
out=Path(__file__).resolve().parent.parent / "public" / "art"
palette={"ink":"#202a3b","dark":"#344454","navy":"#344b76","blue":"#416d9b","bluehi":"#9ac3c2","cream":"#f4e5c4","gold":"#eebc5e","clay":"#d58b69","brick":"#b76554","brickshadow":"#8a4e48","grass":"#79965c","grasslight":"#9eb474","grassdark":"#557653","road":"#4e5b68","roadlight":"#677480","silver":"#8e9da2","glass":"#59778e","glasshi":"#bdd3c2","shadow":"#22344166"}
def p(col):return palette.get(col,col)
def canvas(w=144,h=112): im=Image.new('RGBA',(w,h));return im,ImageDraw.Draw(im)
def poly(d,pts,col,outline=None):d.polygon(pts,fill=p(col),outline=p(outline)if outline else None)
def rect(d,b,col):d.rectangle(b,fill=p(col))
def line(d,pts,col,w=1):d.line(pts,fill=p(col),width=w)
def ellipse(d,b,col,outline=None):d.ellipse(b,fill=p(col),outline=p(outline)if outline else None)
def save(i,n):i.save(out/(n+'.png'))
def wall(d,left=8,top=48,right=97,bottom=89,backx=32,backy=-18,front='clay',side='brick'):
 poly(d,[(left,top),(right,top),(right,bottom),(left,bottom)],front,'ink')
 poly(d,[(right,top),(right+backx,top+backy),(right+backx,bottom+backy),(right,bottom)],side,'ink')
def roof(d,left,top,right,backx,backy,col='roadlight'):
 poly(d,[(left-3,top),(left+backx-3,top+backy),(right+backx+3,top+backy),(right+3,top)],'dark','ink')
 poly(d,[(left+2,top-2),(left+backx,top+backy+2),(right+backx-3,top+backy+2),(right-1,top-2)],col)
 line(d,[(left-3,top),(right+3,top)],'ink',3)
 line(d,[(left+backx,top+backy+1),(right+backx-3,top+backy+1)],'silver')
def window(d,x,y,w=15,h=14,frame='cream'):
 rect(d,(x-1,y-1,x+w,y+h), 'ink');rect(d,(x,y,x+w-1,y+h-1),frame)
 rect(d,(x+2,y+2,x+w-3,y+h-3),'glass');line(d,[(x+3,y+3),(x+5,y+3)],'glasshi',2)
 if w>=13:line(d,[(x+w//2,y+2),(x+w//2,y+h-3)],frame)
def sidewindow(d,x,y):
 poly(d,[(x,y),(x+10,y-6),(x+10,y+5),(x,y+11)],'cream','ink')
 poly(d,[(x+2,y+1),(x+8,y-2),(x+8,y+4),(x+2,y+8)],'glass')
def vents(d,x,y):
 poly(d,[(x,y),(x+10,y),(x+15,y-5),(x+5,y-5)],'silver','ink')
 rect(d,(x,y,x+10,y+5),'dark');line(d,[(x+2,y+1),(x+8,y+1)],'silver')
def bricklines(d,x0,y0,x1,y1,c='brickshadow'):
 for y in range(y0,y1,5):
  for x in range(x0+(y//5%2)*4,x1,10):
   line(d,[(x,y),(min(x+7,x1),y)],c)
# warehouse: corrugated steel, teal roof, loading bays, crate area; no parked cars to confuse moving traffic
i,d=canvas()
poly(d,[(4,86),(102,86),(137,66),(137,74),(106,100),(10,100)],'shadow')
poly(d,[(7,89),(98,89),(131,70),(137,73),(107,103),(7,103)],'#aab0a0','ink')
wall(d,9,40,99,86,31,-18,'#aeb5af','#798f91')
for x in range(12,98,6):line(d,[(x,43),(x,84)],'#8f9e9c')
for x in range(103,130,6):line(d,[(x,40-(x-99)//2),(x,85-(x-99)//2)],'#657a7f')
roof(d,9,40,99,31,-18,'#637c80')
for x in range(30,102,18):line(d,[(x,37),(x+25,24)],'#91a1a0')
for x in [15,46,77]:
 rect(d,(x,52,x+18,84),'ink');rect(d,(x+2,54,x+16,82),'roadlight')
 for y in range(56,80,4):line(d,[(x+3,y),(x+15,y)],'silver')
 rect(d,(x+3,49,x+15,50),'gold')
 rect(d,(x+3,86,x+15,87),'cream')
rect(d,(33,43,72,49),'navy');d.text((35,42),'PRESS CO.',fill=p('cream'))
for x in [19,46,73]:
 line(d,[(x,92),(x+8,92)],'cream')
line(d,[(98,88),(121,75)],'gold',2)
# utility windows
sidewindow(d,109,47);sidewindow(d,121,40)
vents(d,56,30)
save(i,'warehouse')
# strip mall: linked shops with colored signs, storefronts, broad paving.
i,d=canvas()
poly(d,[(3,79),(106,79),(139,61),(139,76),(107,104),(4,104)],'#acb7a8','ink')
wall(d,7,42,103,84,28,-18,'#e8cfa2','#ad9475')
roof(d,7,42,103,28,-18,'#6c7980')
vents(d,32,31);vents(d,70,31)
for x,col,sign in [(10,'brick','CAFE'),(42,'blue','BOOK'),(74,'grassdark','MART')]:
 rect(d,(x,46,x+27,57),col);d.text((x+1,47),sign,fill=p('cream'))
 poly(d,[(x-1,60),(x+27,60),(x+29,64),(x-3,64)],'cream','ink')
 for k in range(4):rect(d,(x+k*7,60,x+k*7+2,63),col)
 window(d,x+1,68,12,12)
 window(d,x+16,68,9,15)
 rect(d,(x+20,76,x+21,77),'gold')
line(d,[(10,87),(101,87)],'cream',3)
# parking lines, all empty
poly(d,[(10,92),(103,92),(120,83),(127,87),(105,104),(10,104)],'roadlight','ink')
for x in range(15,104,17):line(d,[(x,93),(x,103)],'cream')
line(d,[(10,103),(105,103)],'cream')
sidewindow(d,108,54);sidewindow(d,120,47)
save(i,'stripmall')
# apartment: tall brick structure, repeated lit windows, shrubs
i,d=canvas()
poly(d,[(3,87),(103,87),(136,68),(140,80),(106,105),(5,105)],'grassdark','ink')
poly(d,[(8,90),(101,89),(133,74),(106,101),(9,101)],'grasslight')
wall(d,13,23,95,88,30,-15,'#be7660','#935a52')
bricklines(d,16,27,92,85)
roof(d,13,23,95,30,-15,'#7d8190')
for x in [24,47,70]:
 for y in [31,49]:window(d,x,y,15,12)
window(d,25,68,13,13);window(d,70,68,13,13)
rect(d,(47,64,63,87),'ink');rect(d,(49,66,61,86),'navy');rect(d,(58,75,59,76),'gold')
poly(d,[(43,89),(65,89),(82,102),(40,102)],'cream','ink')
for x in [102,116]:
 for y in [39,59,74]:sidewindow(d,x,y-(x-95)//2)
vents(d,69,16)
for x in [20,32,83,96]:ellipse(d,(x-5,87,x+5,96),'grassdark','ink');ellipse(d,(x-3,88,x+3,91),'grasslight')
save(i,'apartments')
# corner diner: original turquoise/cream architecture, big awning and storefront
i,d=canvas()
poly(d,[(7,86),(100,86),(135,69),(139,82),(110,104),(10,104)],'#c8bc9e','ink')
wall(d,12,44,99,87,29,-18,'#d4cab0','#7c9f9d')
roof(d,12,44,99,29,-18,'#4e777e')
rect(d,(18,48,93,59),'navy');d.text((42,49),'DINER',fill=p('cream'))
poly(d,[(9,60),(99,60),(104,67),(5,67)],'brick','ink')
for x in range(10,100,10):rect(d,(x,60,x+4,66),'cream')
for x in (17,36,61,80):window(d,x,71,13,12)
rect(d,(50,70,59,87),'ink');rect(d,(52,72,57,85),'navy');rect(d,(55,80,56,81),'gold')
poly(d,[(11,91),(99,91),(122,78),(130,82),(106,101),(9,101)],'cream')
for x in (24,46,78):line(d,[(x,92),(x,101)],'clay')
sidewindow(d,105,55);sidewindow(d,117,48)
# roof AC
vents(d,53,34)
save(i,'cornerstore')
# taller industrial supply building, cream/steel, loading door on side
i,d=canvas()
poly(d,[(5,85),(96,85),(135,65),(139,80),(104,103),(5,103)],'#b9bdb1','ink')
wall(d,10,31,98,86,31,-18,'#d8c8a7','#a5a18d')
roof(d,10,31,98,31,-18,'#758995')
for x in range(13,98,9):line(d,[(x,36),(x,84)],'#bdac90')
rect(d,(17,35,91,45),'navy');d.text((29,34),'SUPPLY',fill=p('cream'))
for x in [18,38,58,78]:window(d,x,49,13,12)
rect(d,(43,66,65,86),'ink');rect(d,(45,68,63,85),'roadlight')
for y in range(71,85,4):line(d,[(46,y),(62,y)],'silver')
poly(d,[(102,53),(123,41),(123,65),(102,78)],'dark','ink')
for y in [56,61,66,71]:line(d,[(103,y),(122,y-11)],'silver')
for x in [16,78]:rect(d,(x,78,x+9,85),'brick')
line(d,[(9,91),(104,91)],'cream')
vents(d,49,20)
save(i,'supply')
