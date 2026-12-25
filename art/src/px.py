import numpy as np, math, random
from PIL import Image
W,H=400,200
def size(h):
    global H
    H=h
RAMP={ # dark -> light, every ramp starts in the same cold shadows
'wall':'0f1226 1b1f3b 2a3352 3d4d63 5c6f6f 8a9478 bdb886','wall2':'0f1226 1a1c38 25304a 31465a 456360 65826a 97a57a',
'wood':'0f1226 261a33 45263a 6b3a3a 94553f c07f4d e6b169','dkwood':'0f1226 1c152b 331d33 4f2a35 6e3d38 935a42 bd8550',
'floor':'0f1226 231a35 43293f 6a3f42 95603f c38a4c ecc277','paper':'1b1f3b 3a3f5e 666a80 9a9690 cbbf9f ece0b8 fff6d8',
'metal':'0f1226 1b2140 303d5a 4c607a 748b9a a6b8b4 e0e6cc','red':'0f1226 2f1533 5e1b38 942a37 cb4036 ee6f42 ffb163',
'green':'0f1226 14233a 1c3d43 2b5e48 4b8446 85aa4b c8cf6c','blue':'0f1226 17204a 213a72 2f5f9a 4a92b8 86c5cb d2efdc',
'orange':'1b1f3b 4a2238 80363a b85a35 e3863b f7b255 ffdf8e','white':'2a3352 4a5273 757c96 a5a7ae d3cfbf f1e9cf fffbe8',
'brick':'0f1226 21182f 3b2136 5a2d38 7c403c 9f5b45 c98456','teal':'0f1226 13263f 18424f 21645f 3a8a73 70b487 bfdc9e',
'purple':'0f1226 211a42 3b2860 5c3c7c 855a94 b585a4 e6bdb6','yellow':'2f1533 5e3a35 94603a c98f3e f0c04c ffe07a fff5bd'}
IDX={k:i for i,k in enumerate(RAMP)}
PAL=np.array([[[int(h[j:j+2],16) for j in (0,2,4)] for h in v.split()] for v in RAMP.values()],np.uint8)
B4=(np.array([[0,8,2,10],[12,4,14,6],[3,11,1,9],[15,7,13,5]])+.5)/16-.5
class C:
    def __init__(s,amb=.18):
        s.m=np.zeros((H,W),int); s.b=np.zeros((H,W)); s.n=np.zeros((H,W,3)); s.n[...,2]=1; s.e=np.full((H,W),-1.); s.sh=np.ones((H,W)); s.L=[]; s.amb=np.full((H,W),amb); s.z=np.zeros((H,W))
    def _put(s,ys,xs,mat,b,n=(0,0,1),z=0,e=-1):
        ok=(ys>=0)&(ys<H)&(xs>=0)&(xs<W); ys,xs=ys[ok],xs[ok]; s.m[ys,xs]=IDX[mat]; s.b[ys,xs]=b if np.isscalar(b) else b[ok]; s.n[ys,xs]=n if isinstance(n,tuple) else n[ok]; s.e[ys,xs]=e; s.z[ys,xs]=z; s.sh[ys,xs]=1
    def rect(s,x,y,w,h,mat,b=0,n=(0,0,1),z=0,e=-1,edge=0):
        yy,xx=np.mgrid[int(y):int(y+h),int(x):int(x+w)]; bb=np.full(yy.shape,float(b))
        if edge and w>1 and h>1: bb[0,:]+=edge; bb[:,0]+=edge*.5; bb[-1,:]-=edge; bb[:,-1]-=edge*.7
        s._put(yy.ravel(),xx.ravel(),mat,bb.ravel(),n,z,e)
    def px(s,pts,mat,b=0,z=2,e=-1):
        a=np.array(pts,int); s._put(a[:,1],a[:,0],mat,b,(0,0,1),z,e)
    def line(s,x0,y0,x1,y1,mat,b=0,t=1,z=2,e=-1,round_=False):
        N=int(max(abs(x1-x0),abs(y1-y0),1))*2; 
        for i in range(N+1):
            x=x0+(x1-x0)*i/N; y=y0+(y1-y0)*i/N
            if round_: s.blob(x,y,t/2,t/2,mat,b,z)
            else: s.rect(round(x-(t-1)/2),round(y-(t-1)/2),t,t,mat,b,z=z,e=e)
    def blob(s,cx,cy,rx,ry,mat,b=0,z=4,flat=.35,clip=None,e=-1):
        yy,xx=np.mgrid[int(cy-ry-1):int(cy+ry+2),int(cx-rx-1):int(cx+rx+2)]; u=(xx-cx)/rx; v=(yy-cy)/ry; r=u*u+v*v; k=r<=1.0
        if clip is not None: k&=clip(xx,yy)
        nz=np.sqrt(np.clip(1-r,0,1))+flat; n=np.stack([u,v,nz],-1); n/=np.linalg.norm(n,axis=-1,keepdims=True); s._put(yy[k],xx[k],mat,b,n[k],z,e)
    def poly(s,pts,mat,b=0,n=(0,0,1),z=0,e=-1,only=None):
        k=s.mask(pts); ys,xs=np.nonzero(k); s._put(ys,xs,mat,b,n,z,e)
    def mask(s,pts):
        from PIL import ImageDraw
        i=Image.new('1',(W,H)); ImageDraw.Draw(i).polygon([tuple(p) for p in pts],fill=1); return np.array(i)
    def shadow(s,k,v=.45): s.sh[k]*=v
    def shell(s,cx,cy,rx,ry,v=.4):
        yy,xx=np.mgrid[0:H,0:W]; s.sh[((xx-cx)/rx)**2+((yy-cy)/ry)**2<=1]*=v
    def light(s,x,y,z,r,i,k=None): s.L.append((x,y,z,r,i,k))
    def out(s,dith=.36,scale=6.2):
        yy,xx=np.mgrid[0:H,0:W]; L=s.amb.copy()
        for x,y,z,r,i,k in s.L:
            d=np.stack([x-xx,y-yy,z-s.z],-1).astype(float); q=np.linalg.norm(d,axis=-1); nl=np.clip((d*s.n).sum(-1)/q,0,1); a=i*nl/(1+(q/r)**2)
            L+=a if k is None else a*k
        t=L*s.sh*scale+s.b; t=np.where(s.e>=0,s.e,t); d=np.tile(B4,(H//4+1,W//4+1))[:H,:W]*np.where(s.e>=0,0 if False else .5,dith); q=np.clip(np.round(t+d),0,6).astype(int)
        return Image.fromarray(PAL[s.m,q])
FL=(0,-.86,.5)
class Scaled:
    """Draws the cat at any size: positions and radii are scaled, pixels stay whole."""
    def __init__(o,c,x,y,k): o.c,o.x,o.y,o.k=c,x,y,k
    def X(o,x): return o.x+(x-o.x)*o.k
    def Y(o,y): return o.y+(y-o.y)*o.k
    def blob(o,cx,cy,rx,ry,m,b=0,z=4): o.c.blob(o.X(cx),o.Y(cy),rx*o.k,ry*o.k,m,b,z)
    def shell(o,cx,cy,rx,ry,v): o.c.shell(o.X(cx),o.Y(cy),rx*o.k,ry*o.k,v)
    def line(o,a,b,c,d,m,q,t,z,round_=True): o.c.line(o.X(a),o.Y(b),o.X(c),o.Y(d),m,q,t*o.k,z,round_=True)
    def poly(o,p,m,b,z): o.c.poly([(round(o.X(a)),round(o.Y(d))) for a,d in p],m,b,z=z)
    def px(o,p,m,b,e=-1): o.c.px([(round(o.X(a)),round(o.Y(d))) for a,d in p],m,b,e=e)
    def rect(o,x,y,w,h,m,b,z): o.c.rect(round(o.X(x)),round(o.Y(y)),round(w*o.k),round(h*o.k),m,b,z=z)
def cat_long(c,x,y,z=6,k=1):
    c=Scaled(c,x,y,k)
    c.shell(x+30,y+9,36,4,.45)
    # tail, hind legs, body, front legs, head
    for i in range(20): t=i/19; c.blob(x+52+t*17,y+4-5*math.sin(t*2.6),1.9,1.9,'orange',(-.6 if (i//4)%2 else .2),z)
    c.line(x+48,y+5,x+60,y+10,'white',-.6,4,z,round_=True); c.line(x+44,y+6,x+54,y+12,'white',.1,4,z,round_=True)
    c.blob(x+45,y+2,11,8.2,'white',0,z); c.blob(x+32,y+3,17,7.2,'white',0,z); c.blob(x+20,y+3,9,7,'white',0,z)
    c.blob(x+43,y-2,8,3.6,'orange',0,z); c.blob(x+27,y-1.5,5,2.4,'orange',0,z)
    c.line(x+18,y+7,x+7,y+12,'white',-.5,4,z,round_=True); c.line(x+24,y+8,x+15,y+13,'white',.1,4,z,round_=True)
    c.blob(x+9,y+1,7.6,6.4,'orange',.7,z)
    c.poly([(x+3,y-3),(x+3,y-9),(x+8,y-5)],'orange',.2,z=z); c.poly([(x+10,y-5),(x+15,y-9),(x+15,y-2)],'orange',.2,z=z); c.px([(x+4,y-5),(x+4,y-6),(x+13,y-5),(x+14,y-6)],'red',1.2)
    c.blob(x+8,y+3.6,4.2,3.2,'white',1.3,z); c.rect(x+8,y-3,1,3,'white',.6,z=z)
    face(c)
def face(o):
    # closed eyes, nose and mouth are placed pixel by pixel after scaling
    c=o.c; fx,fy=round(o.X(o.x+8)),round(o.Y(o.y+1)); big=o.k>1
    if o.k<.7: return
    for s in (-1,1):
        for i,(dx,dy) in enumerate(((3,0),(4,1),(5,1),(6,0))): c.px([(fx+s*dx,fy+dy)],'dkwood',0,e=0)
        if big: c.px([(fx+s*9,fy+4),(fx+s*10,fy+4),(fx+s*9,fy+6)],'white',0,e=5)
    c.px([(fx-1,fy+3),(fx,fy+3),(fx+1,fy+3),(fx,fy+4)],'red',0,e=4); c.px([(fx-2,fy+6),(fx-1,fy+6),(fx,fy+5),(fx+1,fy+6),(fx+2,fy+6)],'dkwood',0,e=1)
def plant(c,x,y,s=1,z=4):
    c.shell(x,y+1,9*s,2.2,.5)
    random.seed(x)
    for i in range(9):
        a=-math.pi*(i+.5)/9; l=(9+random.random()*6)*s; ex,ey=x+math.cos(a)*l,y-9*s+math.sin(a)*l; c.line(x,y-8*s,ex,ey,'green',-.6,1,z)
        c.blob(ex,ey,2.8*s,1.9*s,'green',random.choice((-.3,.2,.6)),z); c.blob((x+ex)/2,(y-8*s+ey)/2,2.2*s,1.6*s,'green',-.3,z)
    c.poly([(x-5*s,y-8*s),(x+5*s,y-8*s),(x+3.6*s,y),(x-3.6*s,y)],'brick',.6,z=z); c.rect(x-6*s,y-9*s,12*s,2,'brick',1.4,z=z)
def books(c,x0,x1,y,h=9,seed=1,z=3):
    r=random.Random(seed); x=x0
    while x<x1-1:
        w=r.choice((2,2,3,3,4)); w=min(w,x1-x); k=h-r.choice((0,0,1,2,3)); m=r.choice(('red','green','blue','paper','orange','teal','purple','dkwood'))
        if r.random()<.10: x+=w; continue
        c.rect(x,y-k,w,k,m,-.3,z=z); c.rect(x,y-k,1,k,m,.5,z=z)
        if w>2: c.rect(x+1,y-k+2,w-1,1,'yellow',-.4,z=z)
        x+=w

import sys as _s
LANG='en' # the language of the words painted into a picture
def words(en,ko): return ko if LANG=='ko' else en
def text(c,x,y,t,mat,b=0,e=-1,size=8,font='Galmuri7',z=9):
    """Bakes bitmap-font text into the picture, one font pixel per cell."""
    import os; from PIL import ImageDraw,ImageFont
    f=ImageFont.truetype(os.path.join(os.environ.get('PXFONT',''),font+'.ttf'),size); i=Image.new('1',(W,H)); ImageDraw.Draw(i).text((x,y),t,font=f,fill=1); ys,xs=np.nonzero(np.array(i)); c._put(ys,xs,mat,b,(0,0,1),z,e)
def robot(c,x,y,body='metal',eyes='look',hat=None,apron=None,z=12,arm=0,k=1):
    """A bot, feet at (x,y), about 24 wide and 46 tall."""
    c.shell(x,y+1,13,2.6,.5)
    for s in (-1,1): c.rect(x+s*5-2,y-9,4,8,'metal',-1,z=z-1); c.rect(x+s*5-3,y-2,6,3,'metal',-.4,z=z,edge=.7)
    c.rect(x-10,y-27,20,19,body,.1,z=z,edge=1); c.rect(x-9,y-28,18,1,body,.9,z=z); c.rect(x-9,y-8,18,1,body,-1.4,z=z)
    if apron: c.rect(x-6,y-22,12,14,apron,.5,z=z+1,edge=.5); c.rect(x-4,y-26,1,4,apron,.4,z=z+1); c.rect(x+3,y-26,1,4,apron,.4,z=z+1); c.rect(x-3,y-15,6,1,apron,-1,z=z+1)
    else: c.rect(x-6,y-23,12,8,body,-1.1,z=z); c.px([(x-4,y-20)],'red',0,e=5); c.px([(x-1,y-20)],'yellow',0,e=5); c.px([(x+2,y-20)],'green',0,e=6)
    c.line(x-11,y-23,x-14,y-13,'metal',.2,3,z,round_=True); c.blob(x-14,y-12,2.4,2.4,'metal',.6,z)
    ex,ey=(x+14,y-13) if not arm else (x+17,y-27); c.line(x+11,y-23,ex,ey,'metal',.2,3,z,round_=True); c.blob(ex,ey,2.4,2.4,'metal',.6,z)
    c.rect(x-2,y-30,4,3,'metal',-.8,z=z)
    c.rect(x-11,y-46,22,16,body,.4,z=z+1,edge=1); c.rect(x-12,y-41,1,6,'metal',.6,z=z); c.rect(x+11,y-41,1,6,'metal',-.2,z=z)
    c.rect(x-8,y-43,16,10,'dkwood',0,e=0)
    dy={'look':0,'down':3,'shut':1,'side':0}[eyes]; dx={'side':2}.get(eyes,0)
    for s in (-1,1):
        if eyes=='shut': c.rect(x+s*4-1+dx,y-38,3,1,'teal',0,e=6)
        else: c.rect(x+s*4-1+dx,y-41+dy,2,3 if eyes!='down' else 2,'teal',0,e=6)
    if hat=='chef': c.blob(x-5,y-51,5,4.4,'white',.8,z+1); c.blob(x+5,y-51,5,4.4,'white',.8,z+1); c.blob(x,y-53,5.4,4.6,'white',.9,z+1); c.rect(x-8,y-49,16,4,'white',.3,z=z+1)
    elif hat=='cap': c.rect(x-9,y-50,18,4,'blue',.6,z=z+1,edge=.6); c.rect(x+4,y-47,10,2,'blue',-.2,z=z+2)
    else: c.rect(x,y-51,1,5,'metal',.4,z=z); c.blob(x,y-52,1.6,1.6,'red',1.4,z)
def beam(c,mat='dkwood'):
    """Rows 0-13 stay a plain dark beam: the goal line is written there."""
    c.rect(0,0,W,13,mat,-.9,z=4); c.rect(0,12,W,1,mat,.8,z=4); c.rect(0,13,W,2,'dkwood',0,e=0)
def boards(c,F,mat='floor',cx=200,step=17,depth=26.):
    yy,xx=np.mgrid[F:H,0:W]; dep=(yy-F+depth)/depth; u=(xx-cx)/dep/step; pl=np.floor(u+100).astype(int); fr=(u+100)%1
    b=((pl*37)%5-2)*.16; b=np.where(fr<.054/dep**.2,-1.1,b); b=np.where((yy+pl*13)%31==0,-.9,b)
    g=np.random.default_rng(2).random(yy.shape); gr=np.repeat(g[:,::7],7,1)[:,:W]; b=np.where((gr>.93)&(b>-.5),b-.45,b); c._put(yy.ravel(),xx.ravel(),mat,b.ravel(),FL)
    m=np.zeros((H,W),bool); m[F:F+3]=1; c.shadow(m,.55)
def tiles(c,F,m1,m2,cx=200,step=22,depth=30.):
    yy,xx=np.mgrid[F:H,0:W]; dep=(yy-F+depth)/depth; u=(xx-cx)/dep/step; v=6.5*np.log(dep)*1.6; a=(np.floor(u+100)+np.floor(v+100)).astype(int)%2; fx=(u+100)%1; fy=(v+100)%1
    for k,m in ((0,m1),(1,m2)): q=a==k; b=np.where((fx<.05)|(fy<.06),-.6,0.); c._put(yy[q],xx[q],m,b[q],FL)
    m=np.zeros((H,W),bool); m[F:F+3]=1; c.shadow(m,.55)
def paper(c,y0,y1,mat,pat=0):
    c.rect(0,y0,W,y1-y0,mat,0)
    for x in range(0,W,12):
        if pat==0: c.rect(x,y0,1,y1-y0,mat,-.35); [c.px([(x+6,y),(x+5,y+1),(x+7,y+1),(x+6,y+2)],mat,.45,z=0) for y in range(y0+6+(x//12%2)*7,y1-4,14)]
        elif pat==1: c.rect(x,y0,6,y1-y0,mat,.35)
        elif pat==2: [c.rect(x,y,12,1,mat,-.6) for y in range(y0,y1,7)]; [c.rect(x+(j%2)*6,y0+j*7,1,min(7,y1-y0-j*7),mat,-.6) for j in range((y1-y0+6)//7)]
def skirting(c,F,rail=None,low=None):
    if low: 
        c.rect(0,rail,W,F-rail,low,-.1)
        for x in range(4,W,26): h=F-rail-11; c.rect(x,rail+6,20,h,low,-.2); c.rect(x,rail+6,20,1,low,-1); c.rect(x,rail+6,1,h,low,-.8); c.rect(x,rail+5+h,20,1,low,.8); c.rect(x+19,rail+6,1,h,low,.5)
        c.rect(0,rail-2,W,3,'dkwood',.5,z=1); c.rect(0,rail-2,W,1,'dkwood',1.4,z=1); c.rect(0,rail+1,W,1,low,-1.2)
    c.rect(0,F-4,W,4,'dkwood',.3,z=1); c.rect(0,F-4,W,1,'dkwood',1.2,z=1)
def diff(base,other):
    """The part of `other` that differs from `base`: (x, y, RGBA image)."""
    a,b=np.array(base),np.array(other); k=(a!=b).any(-1); ys,xs=np.nonzero(k); x0,x1,y0,y1=xs.min(),xs.max()+1,ys.min(),ys.max()+1
    r=np.dstack([b,k.astype(np.uint8)*255])[y0:y1,x0:x1]; r[r[...,3]==0]=0; return int(x0),int(y0),Image.fromarray(r)
