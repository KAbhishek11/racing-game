"""Draws the paper that is wrapped round the bottle rocket: python3 tools/blender/parts/prints/rocket.py"""
from PIL import Image, ImageDraw, ImageFont
import math, os
W,H=512,544; k=2; im=Image.new("RGB",(W*k,H*k),"#c4201c"); d=ImageDraw.Draw(im)
HERE=os.path.dirname(os.path.abspath(__file__)); F=next(p for p in (os.path.join(HERE,*[".."]*i,"node_modules/@fontsource/tektur/files/tektur-latin-900-normal.woff2") for i in range(10)) if os.path.exists(p))
f=lambda s: ImageFont.truetype(F,s*k)
def star(x,y,r,c,q=.45,n=5,t=0): d.polygon([(k*(x+math.sin(t+i*math.pi/n)*(r if i%2==0 else r*q)),k*(y-math.cos(t+i*math.pi/n)*(r if i%2==0 else r*q))) for i in range(2*n)],fill=c)
R=lambda a,b,c,e,col: d.rectangle([a*k,b*k,c*k,e*k],fill=col)
for i in range(-8,16): d.polygon([(k*(i*64+a),k*y) for a,y in ((0,70),(24,70),(24+300,474),(300,474))],fill="#d8402c")
for y in (0,484): R(0,y,W,y+60,"#1c4796"); R(0,y-6 if y else 60,W,y if y else 66,"#efe0b4")
for y in (30,514):
  for i in range(8): star(32+i*64,y,17,"#efe0b4")
cx=128
R(cx-104,120,cx+104,424,"#efe0b4"); d.rectangle([k*(cx-96),k*128,k*(cx+96),k*416],outline="#1c4796",width=4*k)
star(cx,232,88,"#e8a51a",.62,12); star(cx,232,62,"#c4201c",.5,5); 
def text(s,y,size,c):
  w=d.textlength(s,font=f(size))/k; d.text((k*(cx-w/2),k*y),s,font=f(size),fill=c)
text("SKY",320,44,"#1c4796"); text("WHISTLE",364,36,"#c4201c"); text("No.7",132,24,"#1c4796")
for x in (330,430): 
  for y in (140,272,404): star(x+(0 if y!=272 else 40),y,30,"#efe0b4")
im.resize((W,H),Image.LANCZOS).save(os.path.join(HERE,"rocket.png"),optimize=True)
