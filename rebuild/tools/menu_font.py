"""Build a small original five-by-seven arcade display face for live UI text."""
from fontTools.fontBuilder import FontBuilder
from fontTools.pens.ttGlyphPen import TTGlyphPen
from pathlib import Path
# Each glyph uses seven five-bit rows, leftmost pixel first.
rows={
'A':[14,17,17,31,17,17,17],'B':[30,17,17,30,17,17,30],'C':[14,17,16,16,16,17,14],
'D':[30,17,17,17,17,17,30],'E':[31,16,16,30,16,16,31],'F':[31,16,16,30,16,16,16],
'G':[14,17,16,23,17,17,15],'H':[17,17,17,31,17,17,17],'I':[31,4,4,4,4,4,31],
'J':[7,2,2,2,18,18,12],'K':[17,18,20,24,20,18,17],'L':[16,16,16,16,16,16,31],
'M':[17,27,21,21,17,17,17],'N':[17,25,21,19,17,17,17],'O':[14,17,17,17,17,17,14],
'P':[30,17,17,30,16,16,16],'Q':[14,17,17,17,21,18,13],'R':[30,17,17,30,20,18,17],
'S':[15,16,16,14,1,1,30],'T':[31,4,4,4,4,4,4],'U':[17,17,17,17,17,17,14],
'V':[17,17,17,17,17,10,4],'W':[17,17,17,21,21,27,17],'X':[17,17,10,4,10,17,17],
'Y':[17,17,10,4,4,4,4],'Z':[31,1,2,4,8,16,31],
'0':[14,17,19,21,25,17,14],'1':[4,12,4,4,4,4,14],'2':[14,17,1,2,4,8,31],
'3':[30,1,1,14,1,1,30],'4':[2,6,10,18,31,2,2],'5':[31,16,16,30,1,1,30],
'6':[14,16,16,30,17,17,14],'7':[31,1,2,4,8,8,8],'8':[14,17,17,14,17,17,14],
'9':[14,17,17,15,1,1,14],'/':[1,1,2,4,8,16,16],':':[0,4,4,0,4,4,0],
',':[0,0,0,0,0,4,8],'.':[0,0,0,0,0,0,4],'-':[0,0,0,31,0,0,0],
' ':[0]*7,'‹':[0,2,4,8,4,2,0],'♥':[0,10,31,31,14,4,0],'♡':[0,10,21,17,10,4,0],
'Ⅱ':[0,10,10,10,10,10,0],'▶':[0,16,24,28,24,16,0]}
# Lowercase and instruction punctuation keep the entire briefing as true
# selectable, accessible text rather than mixing the pixel and system faces.
rows.update({
 'a':[0,0,14,1,15,17,15],'b':[16,16,30,17,17,17,30],'c':[0,0,14,17,16,17,14],
 'd':[1,1,15,17,17,17,15],'e':[0,0,14,17,31,16,14],'f':[6,9,8,28,8,8,8],
 'g':[0,0,15,17,15,1,14],'h':[16,16,30,17,17,17,17],'i':[4,0,12,4,4,4,14],
 'j':[2,0,6,2,2,18,12],'k':[16,16,18,20,24,20,18],'l':[12,4,4,4,4,4,14],
 'm':[0,0,26,21,21,21,21],'n':[0,0,30,17,17,17,17],'o':[0,0,14,17,17,17,14],
 'p':[0,30,17,17,30,16,16],'q':[0,15,17,17,15,1,1],'r':[0,0,22,25,16,16,16],
 's':[0,0,15,16,14,1,30],'t':[8,8,28,8,8,9,6],'u':[0,0,17,17,17,19,13],
 'v':[0,0,17,17,17,10,4],'w':[0,0,17,17,21,21,10],'x':[0,0,17,10,4,10,17],
 'y':[0,17,17,15,1,1,14],'z':[0,0,31,2,4,8,31],
 '←':[0,4,8,31,8,4,0],'→':[0,4,2,31,2,4,0],'↑':[4,14,21,4,4,4,0],
 '↓':[0,4,4,4,21,14,4],'·':[0,0,0,4,0,0,0],'•':[0,0,14,14,14,0,0],
 '!':[4,4,4,4,4,0,4],'?':[14,17,1,2,4,0,4],'%':[17,2,4,8,16,17,0],
 '(':[2,4,8,8,8,4,2],')':[8,4,2,2,2,4,8],'+':[0,4,4,31,4,4,0],
 '—':[0,0,0,31,0,0,0],'’':[4,4,8,0,0,0,0],"'":[4,4,8,0,0,0,0],
})
font=FontBuilder(800,isTTF=True); names=['.notdef']+[f'u{ord(c):04X}' for c in rows];font.setupGlyphOrder(names)
glyphs={};metrics={}
def glyph(pattern):
 p=TTGlyphPen(None)
 edges=set()
 for y,row in enumerate(pattern):
  for x in range(5):
   if row & (1<<(4-x)):
    a=x*100;b=(6-y)*100
    ring=[(a,b),(a,b+100),(a+100,b+100),(a+100,b),(a,b)]
    for start,end in zip(ring,ring[1:]):
     if (end,start) in edges:edges.remove((end,start))
     else:edges.add((start,end))
 # Trace the exterior and counter contours, eliminating seams between pixels.
 def turn(prev,at,nxt):
  u=(at[0]-prev[0],at[1]-prev[1]);v=(nxt[0]-at[0],nxt[1]-at[1])
  cross=u[0]*v[1]-u[1]*v[0];dot=u[0]*v[0]+u[1]*v[1]
  return 0 if cross<0 else 1 if dot>0 else 2 if cross>0 else 3
 while edges:
  start,at=min(edges);edges.remove((start,at));p.moveTo(start);p.lineTo(at);prev=start
  while at!=start:
   options=[b for a,b in edges if a==at]
   nxt=min(options,key=lambda o:turn(prev,at,o))
   edges.remove((at,nxt));p.lineTo(nxt);prev,at=at,nxt
  p.closePath()
 return p.glyph()
glyphs['.notdef']=glyph([31,17,17,17,17,17,31]);metrics['.notdef']=(600,0)
for c,r in rows.items():
 n=f'u{ord(c):04X}';glyphs[n]=glyph(r);metrics[n]=(600,0)
font.setupGlyf(glyphs);font.setupHorizontalMetrics(metrics);font.setupHorizontalHeader(ascent=750,descent=-50)
font.setupCharacterMap({ord(c):f'u{ord(c):04X}' for c in rows});font.setupNameTable({'familyName':'Papergirl Arcade','styleName':'Regular','uniqueFontIdentifier':'Papergirl Arcade 1','fullName':'Papergirl Arcade','psName':'PapergirlArcade'})
font.setupOS2(sTypoAscender=750,sTypoDescender=-50,usWinAscent=750,usWinDescent=50);font.setupPost();font.font.flavor='woff'
font.save(Path(__file__).resolve().parents[1]/'public/art/menu-arcade-v2.woff')
