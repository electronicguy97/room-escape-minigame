"""The eight rooms, 400x200 cells each. Every flag changes one thing, so build.py can cut it out as a sprite."""
from px import *
import px
def new(amb=.17): px.size(200); return C(amb)
G=lambda: np.mgrid[0:200,0:400]
def pool(c,x,y,rx,ry,i,z=60,r=70):
    yy,xx=G(); c.light(x,y-30,z,r,i,np.clip(1.2-np.hypot((xx-x)/rx,(yy-y)/ry),0,1))
def pendant(c,x,l,mat,i=1.1,r=80,w=11):
    c.rect(x,14,1,l,'dkwood',0,e=1); y=14+l
    c.poly([(x-2,y),(x+2,y),(x+w,y+8),(x-w,y+8)],mat,.7,z=20); c.rect(x-w+2,y+9,2*w-3,1,'yellow',0,e=6); c.rect(x-3,y+10,7,2,'yellow',0,e=6)
    yy,xx=G(); c.light(x,y+14,34,r,i,np.clip((yy-y-6)/8,0,1))
def door(c,x,y,w,h,mat='wood',gap=0):
    c.shadow(c.mask([(x+w+5,y),(x+w+9,y+4),(x+w+9,y+h),(x+w+5,y+h)]),.6)
    c.rect(x-5,y-5,w+10,h+5,'dkwood',.5,z=2,edge=.8); c.rect(x-1,y-1,w+2,h+1,'dkwood',-1.5,z=1); c.rect(x,y,w,h-gap,mat,-.35,z=1,edge=.7)
    pw=(w-14)//2
    for a,b,hh in ((5,6,int(h*.31)),(9+pw,6,int(h*.31)),(5,int(h*.48),int(h*.40)),(9+pw,int(h*.48),int(h*.40))):
        X,Y=x+a,y+b; c.rect(X,Y,pw,hh,mat,-.9,z=1); c.rect(X,Y,pw,1,mat,-1.8,z=1); c.rect(X,Y,1,hh,mat,-1.6,z=1); c.rect(X,Y+hh-1,pw,1,mat,.7,z=1); c.rect(X+pw-1,Y,1,hh,mat,.4,z=1); c.rect(X+3,Y+3,pw-6,hh-6,mat,-.45,z=1)
    c.blob(x+w-4,y+h*.51,2.2,2.2,'yellow',.8,6); c.rect(x+w-5,y+int(h*.51)+5,2,3,'dkwood',0,e=0)
def desk(c,x0,x1,T,F,mat='wood'):
    c.shell((x0+x1)/2,F,(x1-x0)/2+8,5,.45); c.shadow(c.mask([(x0,T+6),(x1,T+6),(x1,F-6),(x0,F-6)]),.4)
    for x in (x0,x1-5): c.rect(x,T+5,5,F-T-5,mat,-.3,z=8,edge=.6)
    c.poly([(x0+4,T-6),(x1-5,T-6),(x1+2,T+1),(x0-3,T+1)],mat,.1,FL,8); c.rect(x0-3,T+1,x1-x0+6,4,mat,.2,z=10); c.rect(x0-3,T+1,x1-x0+6,1,mat,1.4,z=10); c.rect(x0-3,T+4,x1-x0+6,1,mat,-1.2,z=10)
def counter(c,x0,x1,T,B,mat='wood',front=True):
    c.shell((x0+x1)/2,B,(x1-x0)/2+9,5,.45); c.rect(x0,T,x1-x0,B-T,mat,-.35,z=14)
    if front:
        n=max(1,round((x1-x0)/30)); w=(x1-x0-4)/n
        for i in range(n): X=int(x0+4+i*w); q=int(w-4); c.rect(X,T+9,q,B-T-14,mat,-.8,z=14); c.rect(X,T+9,q,1,mat,-1.7,z=14); c.rect(X,T+9,1,B-T-14,mat,-1.4,z=14); c.rect(X,B-6,q,1,mat,.6,z=14); c.rect(X+q-1,T+9,1,B-T-14,mat,.3,z=14)
    c.rect(x0-3,T-1,x1-x0+6,5,mat,.4,z=16); c.rect(x0-3,T-1,x1-x0+6,1,mat,1.5,z=16); c.rect(x0-3,T+4,x1-x0+6,1,mat,-1.4,z=14); c.rect(x0,B-2,x1-x0,2,'dkwood',-.4,z=14)
def window(c,x,y,w,h,cur='green'):
    c.rect(x-4,y-4,w+8,h+8,'wood',.2,z=3,edge=.9)
    for j in range(h): c.rect(x,y+j,w,1,'blue',0,e=1+1.3*j/h)
    r=random.Random(x); [c.px([(x+r.randrange(w),y+r.randrange(h//2))],'white',0,e=5) for _ in range(8)]
    X=0
    while X<w-3: b=min(r.choice((8,10,13)),w-X); hh=r.randrange(h//4,h//2); c.rect(x+X,y+h-hh,b,hh,'blue',0,e=0); [c.rect(x+X+2+i*4,y+h-hh+3+j*5,2,2,'yellow',0,e=4) for i in range((b-2)//4) for j in range((hh-4)//5) if r.random()<.3]; X+=b
    c.rect(x+w//2-1,y,3,h,'wood',.1,z=3); c.rect(x,y+h//2,w,2,'wood',.2,z=3); c.rect(x-6,y+h+3,w+12,3,'wood',.9,z=5)
    if cur:
        for i in range(9): v=(-.7,.1,.7,.2,-.6,-.2,.6,.2,-.6)[i]; c.rect(x-7+i,y-5,1,h+11,cur,v,z=5); c.rect(x+w-1+i,y-5,1,h+11,cur,v,z=5)
        c.rect(x-10,y-6,w+20,2,'dkwood',1,z=6)
def frame(c,x,y,w,h,mat='blue',kind=0):
    c.shadow(c.mask([(x+2,y+2),(x+w+2,y+2),(x+w+2,y+h+2),(x+2,y+h+2)]),.6); c.rect(x,y,w,h,'dkwood',.7,z=2,edge=.8); c.rect(x+2,y+2,w-4,h-4,mat,.2,z=1)
    if kind==0: c.poly([(x+2,y+h-3),(x+w*.35,y+h*.45),(x+w*.6,y+h-3)],'teal',-.4,z=1); c.poly([(x+w*.4,y+h-3),(x+w*.7,y+h*.55),(x+w-3,y+h-3)],'teal',.3,z=1); c.blob(x+w*.75,y+h*.3,1.8,1.8,'yellow',1)
def clock(c,x,y,r=9,h=10,m=9):
    c.blob(x,y,r+1.6,r+1.6,'dkwood',.8,5); c.blob(x,y,r,r,'paper',.9,5,flat=2)
    for a in range(12): c.px([(round(x+(r-1.6)*math.sin(a*math.pi/6)),round(y-(r-1.6)*math.cos(a*math.pi/6)))],'dkwood',0,e=1)
    c.line(x,y,x-4,y-3,'dkwood',0,1,e=0); c.line(x,y,x+4,y-5,'dkwood',0,1,e=0); c.px([(x,y)],'red',0,e=4)
def chair(c,cx,y,mat='red',k=1,back=True):
    """Front view, feet at y."""
    c.shell(cx,y,17,3.4,.5)
    for a,b in ((-11,0),(9,0),(-8,-6),(6,-6)): c.rect(cx+a,y-24,3,24+b,'dkwood',-1.2,z=14)
    if back: [c.rect(cx+a,y-50,3,27,'wood',.3,z=13) for a in (-10,8)]; [c.rect(cx-9,y-48+i*8,19,4,'wood',.4,z=13,edge=.7) for i in range(3)]
    c.poly([(cx-13,y-23),(cx+13,y-23),(cx+10,y-29),(cx-10,y-29)],mat,.4,FL,15); c.rect(cx-13,y-23,27,3,mat,-.4,z=16)

# ------------------------------------------------------------------ 1
def runaway():
    c=new(.2); F=82; paper(c,14,F,'teal',0); beam(c); skirting(c,F,62,'green'); boards(c,F,'floor',200,20,26.)
    door(c,34,24,36,F-24,'wood'); window(c,322,24,44,32,'green'); clock(c,290,36,9)
    # finish banner and trophies: somebody has chased this button before
    c.rect(108,22,56,26,'paper',.1,z=2,edge=.6); c.line(113,42,124,33,'red',.3); c.line(124,33,134,38,'red',.3); c.line(134,38,148,27,'red',.3); c.line(148,27,144,27,'red',.3); c.line(148,27,148,31,'red',.3); [c.rect(112,24+i*5,48,1,'paper',-1.2,z=2) for i in range(5)]
    c.rect(182,46,62,3,'wood',.9,z=8); c.rect(182,49,62,1,'wood',-1.4)
    for i,x in enumerate((190,206,222,236)):
        h=(12,9,13,8)[i]; m=('yellow','metal','yellow','orange')[i]; c.rect(x-3,43,7,3,'dkwood',.4,z=9); c.rect(x,46-h+4,1,h-6,m,.4,z=9); c.blob(x,46-h,3.6,3.6,m,.4,9); c.rect(x-4,46-h-4,9,2,m,1,z=9)
    plant(c,88,F+4,1.1); plant(c,306,F+4,1.0); c.shell(388,F+9,9,2.4,.5); c.rect(380,F-14,16,22,'metal',0,z=9,edge=.8); c.rect(379,F-16,18,3,'metal',.8,z=9)
    # lanes on the floor
    yy,xx=G(); dep=(yy-F+26)/26.
    for l in (-3,-1,1,3): k=(yy>=F+3)&(np.abs((xx-200)/np.maximum(dep,.01)-l*24)<.8); c.m[k]=IDX['paper']; c.b[k]=-.4
    for x in (94,258): pendant(c,x,3,'yellow',.75,100)
    pool(c,200,130,190,70,.8,90,110); return c.out()
def legs(pose):
    """Button legs on an empty picture; the hips are at (60,60)."""
    px.size(200); c=new(1); P={'stand':((-9,-10,-10),(9,10,10)),'run1':((-9,-15,-20),(9,16,13)),'run2':((-9,-13,-8),(9,10,18)),'tired':((-9,-19,-22),(9,19,22))}[pose]
    h=(0,3,6) if pose=='tired' else ((0,6,10) if pose=='run1' else (0,5,12) if pose=='run2' else (0,6,12))
    for q in P:
        s=1 if q[0]>0 else -1
        c.line(60+q[0],60,60+q[1],60+h[1],'dkwood',0,2,e=1); c.line(60+q[1],60+h[1],60+q[2],60+h[2],'dkwood',0,2,e=1); d=1 if pose.startswith('run') else s
        c.rect(60+q[2]-(2 if d>0 else 4),60+h[2],7,3,'red',0,e=4); c.rect(60+q[2]-(2 if d>0 else 4),60+h[2]+3,7,1,'white',0,e=4)
    return c
# ------------------------------------------------------------------ 2
def consent(first=0,sale=0,boss=0,vote=0,cat=0):
    c=new(.18); F=132; paper(c,14,F,'purple',1); beam(c); skirting(c,F,104,'wood'); tiles(c,F,'paper','brick',90,24)
    window(c,330,30,44,40,'red')
    # bread shelves
    for j,y in enumerate((44,64)):
        c.shadow(c.mask([(8,y+4),(104,y+4),(104,y+8),(8,y+8)]),.6); c.rect(6,y,98,3,'wood',.9,z=9); c.rect(6,y+3,98,1,'wood',-1.5,z=2)
        for i in range(7):
            x=14+i*14; r=(i*3+j*5)%4
            if r==0: c.blob(x,y-5,6,5,'orange',-.2,8); [c.px([(x-3+q*3,y-7),(x-2+q*3,y-6)],'yellow',.8) for q in range(3)]
            elif r==1: c.blob(x,y-4,5,4,'orange',.4,8); c.blob(x,y-6,2.4,1.6,'yellow',.9,8)
            elif r==2: c.rect(x-6,y-8,12,8,'orange',-.1,z=8,edge=.8); c.rect(x-6,y-8,12,2,'floor',.6,z=8)
            else: c.blob(x-3,y-4,3.4,3.4,'orange',.2,8); c.blob(x+3,y-4,3.4,3.4,'orange',.1,8); c.blob(x,y-6,3,3,'orange',.5,8)
    # boss portrait-size bot behind the counter, sale flag, oven
    c.shadow(c.mask([(116,30),(150,30),(150,72),(116,72)]),.8)
    robot(c,92,121,'metal','look' if boss else 'shut','chef','red',12,boss)
    c.rect(118,28,34,24,'wood',.3,z=3,edge=.9); c.rect(121,31,28,18,'red' if sale else 'dkwood',-1.6 if sale else -1.2,z=3); text(c,*words((126,33,'SALE'),(124,33,'할인')),('yellow' if sale else 'metal'),0,6 if sale else 2,8); c.rect(124,44,22,1,'paper',-.6,z=4)
    if sale: [c.px([(119+i*6,29),(119+i*6,50)],'yellow',0,e=6) for i in range(6)]
    counter(c,8,166,98,142,'wood',False)
    # glass case
    c.rect(14,106,104,28,'dkwood',0,e=1); c.rect(14,120,104,2,'wood',.8,z=15)
    for i in range(8):
        c.blob(22+i*13,116,5,3.8,'orange',(.3,-.3,.5)[i%3],14); c.px([(20+i*13,114),(23+i*13,114)],'yellow',.6)
        c.rect(17+i*13,126,10,7,('brick','floor','orange')[i%3],.5,z=14,edge=.8)
    c.rect(13,105,106,1,'metal',1.4,z=17); c.rect(13,134,106,1,'metal',.2,z=17); c.rect(13,105,1,30,'metal',1,z=17); c.rect(118,105,1,30,'metal',.4,z=17); c.line(24,130,34,108,'white',0,1,e=3); c.line(27,130,37,108,'white',0,1,e=2)
    # first bread, fresh from the oven, on the counter
    c.rect(20,95,32,2,'metal',.6,z=17); c.blob(36,89,12,6.6,'orange',.5 if first else -.4,17); [c.line(29+q*6,86,32+q*6,90,'yellow',.8 if first else -.8,1,18) for q in range(3)]
    if first: [c.px([(28+q*8+round(1.6*math.sin(j*1.1+q)),80-j)],'white',0,e=4 if j<6 else 3) for q in range(3) for j in range(9)]
    # vote box
    c.rect(124,78,26,20,'blue',.3 if vote else -.3,z=18,edge=.9); c.rect(130,80,14,2,'dkwood',0,e=0); text(c,*words((127,85,'VOTE'),(129,85,'투표')),'white',0,6 if vote else 3,8)
    if vote: c.rect(132,70,11,11,'paper',0,e=6); c.rect(134,73,6,1,'red',0,e=4); c.rect(134,76,4,1,'dkwood',0,e=2); c.rect(130,81,14,1,'dkwood',0,e=0)
    # cat on the floor beside the counter
    if cat: cat_sit(c,182,152,1.25)
    else: cat_ball(c,184,150,1.0)
    for on,x,y in ((first,56,72),(sale,154,24),(boss,112,66),(vote,152,64),(cat,204,112)):
        if on: bell(c,x,y)
    for x in (110,): pendant(c,x,2,'red',.5,70)
    c.light(60,80,70,100,.66); pool(c,184,146,60,30,.9); pool(c,280,150,130,60,.5,90,110); return c.out()
def bell(c,x,y):
    """A ringing-notice bubble."""
    c.rect(x,y+1,15,12,'white',0,e=6); c.rect(x+1,y,13,14,'white',0,e=6); c.px([(x+1,y+14),(x+2,y+14),(x+1,y+15)],'white',0,e=6)
    c.rect(x+5,y+3,5,5,'red',0,e=4); c.rect(x+4,y+7,7,2,'red',0,e=4); c.rect(x+7,y+2,1,1,'red',0,e=4); c.rect(x+7,y+10,1,1,'red',0,e=3); c.px([(x+2,y+4),(x+2,y+6),(x+12,y+4),(x+12,y+6)],'orange',0,e=4)
def cat_sit(c,x,y,k=1):
    s=Scaled(c,x,y,k); s.shell(x,y,13,3,.45)
    for i in range(16): t=i/15; s.blob(x+9+t*9,y-3-9*t*t,2,2,'orange',(-.6 if (i//4)%2 else .2),8)
    s.blob(x,y-8,9,9,'white',0,8); s.blob(x+4,y-9,5.4,6.6,'orange',0,8); s.blob(x-1,y-15,6,6,'white',.1,8); s.blob(x-4,y-1.6,3.2,2,'white',.6,9); s.blob(x+3,y-1.6,3.2,2,'white',.6,9)
    s.blob(x,y-23,8,7,'orange',.7,10); s.poly([(x-7,y-26),(x-7,y-34),(x-1,y-29)],'orange',.3,10); s.poly([(x+7,y-26),(x+7,y-34),(x+1,y-29)],'orange',.3,10); s.blob(x,y-20,4.6,3.4,'white',1.2,10)
    fx,fy=round(s.X(x)),round(s.Y(y-24)); 
    for d in (-5,4): c.rect(fx+d,fy,2,3,'dkwood',0,e=0); c.px([(fx+d,fy)],'white',0,e=6)
    c.px([(fx-1,fy+4),(fx,fy+4),(fx,fy+5)],'red',0,e=4); c.rect(fx-3,fy+7,6,3,'dkwood',0,e=1)
def cat_ball(c,x,y,k=1):
    s=Scaled(c,x,y,k); s.shell(x,y+1,19,4,.45); s.blob(x,y-8,17,9.6,'white',0,8); s.blob(x+4,y-13,10,4.4,'orange',.1,9); s.blob(x+11,y-8,5,4,'orange',0,9)
    for i in range(26): t=i/25; a=-.25+t*2.7; s.blob(x+1+16*math.cos(a),y-6+7*math.sin(a),2.4,2.2,'orange',(-.6 if (i//4)%2 else .3),10)
    s.blob(x-9,y-7,7,5.8,'orange',.7,11); s.poly([(x-15,y-9),(x-15,y-15),(x-10,y-11)],'orange',.3,11); s.poly([(x-7,y-11),(x-3,y-15),(x-3,y-8)],'orange',.3,11); s.blob(x-10,y-4.6,4,2.8,'white',1.2,11)
    fx,fy=round(s.X(x-9)),round(s.Y(y-7))
    for d in (-5,2): c.px([(fx+d,fy),(fx+d+1,fy+1),(fx+d+2,fy)],'dkwood',0,e=0)
    c.px([(fx-1,fy+3),(fx,fy+3)],'red',0,e=4)
# ------------------------------------------------------------------ 3
def disguise(eyes='look',mat='flat',shake=0):
    c=new(.19); F=140; paper(c,14,F,'orange',1); beam(c); skirting(c,F); boards(c,F,'floor',310,20,26.)
    c.rect(8,18,246,F-22,'dkwood',-.3,z=2,edge=.9); c.rect(12,22,238,F-30,'wood',-1.1,z=0); [c.rect(12+i*17,22,1,F-30,'wood',-2,z=0) for i in range(1,14)]
    # top row of oddments, then two bare boards for the wares
    r=random.Random(4)
    for i in range(12):
        x=20+i*19; m=r.choice(('teal','blue','red','yellow','purple','green','metal')); q=i%4
        if q==0: c.blob(x+4,32,5,5,m,.2,6); c.rect(x+2,25,5,3,m,.8,z=6)
        elif q==1: c.rect(x,27,12,11,m,-.1,z=6,edge=.8); c.rect(x+4,29,4,3,'paper',.2,z=6)
        elif q==2: books(c,x-1,x+13,38,11,i+3,6)
        else: c.rect(x+2,29,8,9,m,.1,z=6,edge=.8); c.blob(x+6,27,3,2,m,.7,6)
    # quiet stock between the wares, and a soft lamp so the shelf is not a black hole
    for y,xs in ((84,(91,171,240)),(130,(91,171,16))):
        for i,x in enumerate(xs):
            q=(i+y)%3
            if q==0: c.rect(x-8,y-13,16,13,'floor',-1.2,z=5,edge=.7); c.rect(x-1,y-13,3,13,'floor',-.5,z=5)
            elif q==1: c.blob(x-4,y-5,4.4,5,'teal',-1.1,5); c.rect(x-6,y-12,5,3,'teal',-.6,z=5); c.blob(x+5,y-4,3.6,4,'purple',-.9,5); c.rect(x+3,y-9,4,2,'purple',-.5,z=5)
            else: c.rect(x-8,y-5,16,5,'blue',-1.3,z=5,edge=.6); c.rect(x-6,y-10,13,5,'red',-1.3,z=5,edge=.6); c.rect(x-7,y-14,12,4,'green',-1.1,z=5,edge=.6)
    c.light(131,84,60,110,.55,np.pad(np.ones((F-30,238)),((22,200-22-F+30),(12,150))))
    for y in (38,84,130): c.rect(10,y,242,4,'wood',.7,z=9); c.rect(10,y,242,1,'wood',1.6,z=9); c.rect(10,y+4,242,2,'dkwood',0,e=0)
    for x in (10,250): c.rect(x-1,20,3,F-24,'wood',.4,z=9)
    d=shake; door(c,284+d,34,46,F-34,'wood'); c.rect(284+d+36,34+50,10,12,'wood',-.35,z=6); c.rect(290+d,42,34,30,'blue',0,e=1.4,z=3); [c.px([(293+d+(i*11)%28,45+(i*7)%20)],'white',0,e=5) for i in range(7)]; c.line(296+d,68,310+d,46,'blue',0,2,e=3); c.rect(306+d,42,2,30,'wood',.3,z=4); c.rect(289+d,41,36,1,'wood',1,z=4); c.rect(289+d,72,36,1,'wood',1,z=4)
    # umbrella stand and plant
    c.shell(268,F+7,8,2,.5); c.rect(262,F-12,12,19,'blue',.1,z=9,edge=.8); c.line(266,F-12,263,F-34,'red',.4,3,8); c.line(271,F-12,273,F-30,'green',.5,3,8); c.line(263,F-34,266,F-37,'dkwood',.8,1,8)
    robot(c,368,F+22,'teal',eyes,None,'paper'); plant(c,346,F+6,1.0)
    m={'flat':0,'loose':1,'press':2}[mat]; doormat(c,309,F+14,m)
    pendant(c,128,2,'red',.8,90); pendant(c,350,4,'red',.7,80); pool(c,309,F+14,66,30,1.0,70,80); return c.out()
def doormat(c,x,y,m):
    dy=(0,-3,1)[m]; tl,tr=((0,0),(-7,2),(1,1))[m]
    P=[(x-32,y-7+dy+(0,4,1)[m]),(x+32,y-7+dy-(0,3,-1)[m]),(x+40,y+8+dy-(0,3,0)[m]),(x-40,y+8+dy+(0,5,0)[m])]
    if m!=2: c.shadow(c.mask([(a+2,b+4) for a,b in P]),.4)
    c.poly(P,'red',.2,FL,6); I=[(x+(a-x)*.9,y+dy+(b-y-dy)*.72) for a,b in P]; c.poly(I,'yellow',-.6,FL,6); I=[(x+(a-x)*.87,y+dy+(b-y-dy)*.60) for a,b in P]; c.poly(I,'red',-.3 if m!=2 else -1,FL,6)
    text(c,*words((x-27,y-4+dy,'STEP OUTSIDE'),(x-24,y-4+dy,'안녕히 가세요')),'yellow',0,6,8)
    for i in range(-38,40,3): c.rect(x+i,round(P[3][1]+(P[2][1]-P[3][1])*(i+40)/80)+0,1,3,'yellow',-.8,z=6)
# ------------------------------------------------------------------ 4
def confirm(lamps=0,eyes='look'):
    c=new(.18); F=132; paper(c,14,F,'blue',2); beam(c); skirting(c,F,100,'teal'); tiles(c,F,'blue','teal',90,24)
    door(c,96,34,42,F-34,'red')
    c.rect(98,17,40,11,'dkwood',0,e=0,z=5); text(c,101,18,words('WAY OUT','나가는 문'),'yellow',0,5,8)
    # six bolts beside the door, one per question
    c.rect(148,34,16,F-40,'metal',-.5,z=5,edge=.9)
    for i in range(6):
        y=F-19-i*14; on=i<lamps; c.blob(156,y+3,4.8,4.8,'dkwood',-1,6); c.blob(156,y+3,3.6,3.6,'yellow' if on else 'metal',0,6,e=6 if on else 1); c.px([(155,y+1)],'white',0,e=6 if on else 3)
    window(c,336,30,40,38,'blue')
    clock(c,48,34,9); robot(c,46,106,'metal',eyes,'cap',None); counter(c,6,86,98,146,'wood')
    c.rect(10,86,18,11,'paper',.3,z=17); [c.rect(10+(i%2),95-i*2,18,1,'paper',(-.8,.8)[i%2],z=17) for i in range(6)]; c.rect(66,91,12,6,'metal',.4,z=17,edge=.8); c.blob(72,89,3,2.2,'red',.9,18)
    plant(c,176,F+8,1.1)
    pool(c,118,F+8,70,30,.9,60,80); c.light(56,60,60,90,1.0); c.light(130,16,40,80,.6); pool(c,290,150,120,60,.5,90,110); return c.out()
# ------------------------------------------------------------------ 5
def progress(stack=0,eyes='look'):
    c=new(.18); F=130; paper(c,14,F,'green',0); beam(c); skirting(c,F,102,'green'); boards(c,F,'floor',80,20,26.)
    frame(c,18,26,30,24,'blue',0); c.rect(84,24,36,32,'paper',.1,z=2,edge=.6); [c.rect(87+i*6,52-h,5,h,('red','orange','teal','blue','purple')[i],.3,z=2) for i,h in enumerate((8,15,11,21,24))]; c.rect(86,52,32,1,'dkwood',0,e=1)
    door(c,128,40,34,F-40,'wood')
    chair(c,72,F+34,'red'); robot(c,28,F+18,'green',eyes,None,None,arm=0); c.rect(36,F-6,14,17,'wood',.6,z=20,edge=.8); c.rect(38,F-4,10,13,'paper',.8,z=20); [c.rect(40,F-1+i*3,6,1,'dkwood',0,e=1) for i in range(3)]
    desk(c,104,158,F-14,F+24)
    c.rect(108,F-27,16,11,'metal',.3,z=17,edge=.8); c.rect(110,F-25,12,7,'teal',0,e=3)
    n=(2,7,13,20,28,37)[stack]
    for i in range(n): c.rect(131+((i*7)%3),F-16-i,19,1,'paper',(.9,-.5)[i%2],z=17)
    pendant(c,66,8,'orange',.85,70); pool(c,72,F+32,60,26,1.3,60,70); c.light(134,60,50,70,.6); pool(c,290,150,120,60,.5,90,110); return c.out()
# ------------------------------------------------------------------ 6
def switch(hall=0,fan=0,floor=0,speaker=0,look=None):
    c=new(.17); F=100; paper(c,14,F,'wall',0); beam(c); skirting(c,F,74,'wall2'); boards(c,F,'floor',200,17,26.); yy,xx=G()
    # bookcase
    x,y,w,h=8,22,40,80; c.shadow(c.mask([(x+w,y+4),(x+w+7,y+10),(x+w+7,F),(x+w,F)]),.45); c.rect(x,y,w,h,'dkwood',-.2,z=3,edge=.8); s=19
    for i in range(4): c.rect(x+3,y+3+i*s,w-6,s-3,'dkwood',-1.5,z=1); c.rect(x+3,y+i*s+s,w-6,1,'dkwood',1.3,z=4)
    b=y+s; books(c,x+4,x+w-14,b,12,3); c.blob(x+w-9,b-4,4,4,'teal',.4); b+=s; c.rect(x+5,b-9,15,9,'paper',-.6,edge=.7,z=4); c.rect(x+5,b-6,15,1,'orange',.2,z=4); books(c,x+22,x+w-4,b,11,8); b+=s; books(c,x+4,x+20,b,12,11); c.rect(x+23,b-8,12,8,'red',-.2,edge=.7,z=4); b+=s; c.rect(x+4,b-10,16,10,'wood',.1,edge=.8,z=4); c.rect(x+22,b-12,13,12,'metal',-.2,edge=.7,z=4)
    dx,dy,dw=66,21,40; door(c,dx,dy,dw,F-dy,'wood',3); c.rect(dx,F-3,dw,3,'yellow',0,e=6 if hall else 0)
    if hall:
        p=np.zeros((200,400))
        for yy0 in range(F,F+26): t=(yy0-F)/26; p[yy0,int(dx-1-t*13):int(dx+dw+1+t*13)]=(1-t)**1.1
        c.light(dx+dw/2,F-14,26,46,2.4,np.where(p>0,.35+.65*p,0))
    vx,vy=172,18; c.rect(vx,vy,40,21,'metal',.9,z=3,edge=.9); c.rect(vx+3,vy+3,34,15,'metal',0,e=0)
    for i in range(5): c.rect(vx+3,vy+4+i*3,34,1,'metal',.9,z=3); c.rect(vx+3,vy+5+i*3,34,1,'metal',-.8,z=2)
    for i,(sx,l) in enumerate(((5,26),(12,31),(19,24),(26,30),(33,27))):
        for k in range(l):
            if fan: X=vx+sx+k; Y=vy+19+round(k*(.98-.21*i)+1.5*math.sin(k*.36+.5*i)*min(1,k/8)); c.rect(X,Y,1,3,'red',.6+.8*math.sin(k*.36+.5*i+1),z=5); c.px([(X,Y)],'red',1.5,z=5)
            else: o=round(math.sin(k*.22+i*1.7)*.9*(k/l)); c.rect(vx+sx+o,vy+18+k,3,1,'red',.5+.8*math.sin(k*.4+i),z=5); c.px([(vx+sx+o,vy+18+k)],'red',1.5+.6*math.sin(k*.4+i),z=5)
    if fan: [c.rect(vx+44+i*3,vy+4+i*5,12-i*2,1,'white',0,e=2) for i in range(3)]
    c.rect(125,22,20,29,'paper',.2,z=2); c.rect(125,22,20,11,'blue',.2,z=2); c.blob(139,26,2.2,2.2,'yellow',1); c.poly([(125,32),(131,27),(136,30),(141,27),(144,32)],'teal',-.6,z=2); [c.px([(127+k*3,37+r*3)],'red' if k==0 else 'paper',-2.2 if k else .2,z=2) for r in range(4) for k in range(6)]
    window(c,342,24,46,38,'green')
    X0,X1,T=252,338,72; c.shadow(c.mask([(X0-4,F+16),(X1+4,F+16),(X1+14,F+27),(X0+6,F+27)]),.42); c.shadow(c.mask([(X0,T+6),(X1,T+6),(X1,F+3),(X0,F+3)]),.35)
    c.rect(X0+3,T+5,26,39,'wood',-.4,z=8,edge=.7); [(c.rect(X0+5,T+8+i*12,22,10,'wood',.1,z=9,edge=.8),c.rect(X0+13,T+12+i*12,6,1,'yellow',.3,z=10)) for i in range(3)]; c.rect(X1-7,T+5,5,39,'wood',-.3,z=8,edge=.6)
    c.poly([(X0+4,T-5),(X1-5,T-5),(X1+2,T+1),(X0-3,T+1)],'wood',.1,FL,8); c.rect(X0-3,T+1,X1-X0+6,4,'wood',.2,z=10); c.rect(X0-3,T+1,X1-X0+6,1,'wood',1.4,z=10); c.rect(X0-3,T+4,X1-X0+6,1,'wood',-1.2,z=10)
    c.blob(326,T-3,7,2,'red',0,9); c.line(326,T-4,332,T-16,'metal',.4,1,9); c.line(332,T-16,318,T-29,'metal',.4,1,9); c.poly([(318,T-33),(323,T-29),(311,T-19),(304,T-25)],'red',.5,z=10); c.line(305,T-24,310,T-20,'yellow',0,2,e=6)
    books(c,290,306,T-3,11,21,9); c.poly([(290,T-2),(305,T-2),(308,T+1),(289,T+1)],'paper',.4,FL,9); c.rect(311,T-8,5,6,'teal',.2,z=9,edge=.6); c.line(312,T-9,311,T-13,'yellow',.4)
    gx,gy=264,T-1; c.shell(gx+9,gy,8,1.6,.55); c.rect(gx-7,gy-19,15,19,'wall',.4,z=8); wl=gy-12
    c.rect(gx-6,wl,13,12,'blue',.9,z=10); c.rect(gx-4,wl+3,2,7,'blue',0,e=5.4)
    if speaker:
        c.rect(gx-6,wl-1,13,3,'wall',.4,z=8)
        for i in range(13): Y=wl+round(2.6*math.sin(i*1.05)); c.rect(gx-6+i,Y,1,wl+4-Y,'blue',.9,z=10); c.px([(gx-6+i,Y)],'blue',0,e=6)
        for a,b in ((-5,-26),(1,-31),(6,-25),(-1,-23)): c.rect(gx+a,gy+b,2,3,'blue',0,e=5); c.px([(gx+a,gy+b)],'blue',0,e=6)
        for s in (-1,1): [c.px([(gx+s*(11+q*3)+(0 if abs(v)>2 else s),gy-9+v) for v in range(-3-q,4+q)],'white',0,e=5) for q in range(2)]
    else: c.rect(gx-6,wl,13,1,'blue',0,e=6)
    c.rect(gx-7,gy-19,1,19,'white',0,e=4); c.rect(gx+7,gy-19,1,19,'white',0,e=3); c.rect(gx-7,gy-1,15,1,'white',0,e=4); c.rect(gx-7,gy-19,4,1,'white',0,e=5); c.rect(gx+4,gy-19,4,1,'white',0,e=5)
    # chair, plant, extinguisher, box, boots
    cx=298; c.shell(cx+12,F+31,20,3.5,.5); [c.rect(a,F+4,2,b-F-4,'metal',.2,z=14) for a,b in ((cx,F+30),(cx+20,F+30),(cx+4,F+22),(cx+17,F+22))]; c.poly([(cx-2,F+2),(cx+24,F+2),(cx+22,F-3),(cx+1,F-3)],'red',.2,FL,14); c.rect(cx-2,F+2,26,3,'red',-.5,z=15); c.rect(cx,F-22,2,22,'metal',.3,z=15); c.rect(cx+20,F-22,2,22,'metal',.1,z=15); c.rect(cx-1,F-25,24,11,'red',.1,z=16,edge=.9)
    plant(c,238,F+9,1.0); c.shell(124,F+4,7,2,.5); c.blob(122,F-9,4.6,12,'red',.3,6,clip=lambda x,y:y<F+3); c.rect(118,F-7,9,6,'paper',-.2,z=8); c.rect(120,F-23,5,4,'dkwood',0,z=8); c.line(125,F-21,129,F-10,'dkwood',.3,1,z=8)
    c.shell(371,F+22,20,4,.5); c.rect(354,F-2,32,23,'orange',-.9,z=9,edge=.6); c.poly([(354,F-2),(386,F-2),(380,F-8),(359,F-8)],'orange',-.5,FL,9); c.rect(367,F-2,5,9,'paper',-.5,z=10)
    for bx in (20,31): c.shell(bx+5,F+21,8,2,.5); c.rect(bx,F+4,7,13,'green',0,z=8,edge=.7); c.rect(bx,F+15,11,5,'green',-.1,z=9,edge=.6); c.rect(bx,F+19,11,1,'dkwood',-.5,z=9)
    if floor:
        cat_long(c,142,F+24,6,1.4)
        for q,X in enumerate((168,190,212)): [c.rect(X+round(1.6*math.sin(j*.8+q)),F+9-j,2,1,'orange',0,e=4 if j<7 else 3) for j in range(11)]
    else: cat_ball(c,188,F+40,1.25)
    c.light(188,-40,120,150,.86); c.light(190,F-30,60,70,.9,np.clip(1.15-np.hypot((xx-188)/88,(yy-(F+32))/40),0,1))
    c.light(300,T-22,24,38,1.5,np.clip(1.25-np.hypot((xx-296)/62,(yy-(T+2))/40),0,1)*np.clip((yy-(T-34))/14,0,1)); c.light(192,-6,60,60,.45)
    if look: ring(c,*{'hall':(86,F+4,36,19),'fan':(204,42,46,25),'floor':(190,F+31,60,20),'speaker':(264,60,26,28)}[look])
    return c.out()
def ring(c,x,y,rx,ry):
    yy,xx=G(); d=np.hypot((xx-x)/rx,(yy-y)/ry); w=1/min(rx,ry)
    for lo,hi,m,e in ((1-1.6*w,1+3.6*w,'dkwood',0),(1,1+2*w,'white',6)): k=(d>=lo)&(d<=hi); ys,xs=np.nonzero(k); c._put(ys,xs,m,0,(0,0,1),30,e)
# ------------------------------------------------------------------ 7
def form(eyes='look',tilt=0):
    c=new(.19); F=146; paper(c,14,F,'yellow',1); 
    c.m[14:F]=IDX['orange']; c.b[14:F]-=.9; beam(c); skirting(c,F); boards(c,F,'floor',185,20,26.)
    # the long luggage shelf; the seven pieces stand on it as buttons
    c.rect(6,17,388,64,'dkwood',-1.5,z=0); c.rect(4,16,3,68,'wood',.4,z=9); c.rect(393,16,3,68,'wood',.4,z=9); [c.rect(6+i*55+54,17,2,64,'wood',-.2,z=5) for i in range(6)]
    c.rect(3,80,394,4,'wood',.7,z=9); c.rect(3,80,394,1,'wood',1.6,z=9); c.shadow(c.mask([(4,84),(396,84),(396,91),(4,91)]),.5)
    robot(c,240,F+1,'orange',eyes,'cap',None); counter(c,112,258,130,172,'wood')
    # scale: plate, column and dial
    c.rect(140,124,72,6,'metal',.2,z=18,edge=.9); c.rect(168,116,16,8,'metal',-.2,z=17); c.rect(130,112,92,4,'metal',.7,z=19,edge=.9); c.rect(128,111,96,1,'metal',1.6,z=19)
    c.blob(176,146,13,13,'metal',.3,18); c.blob(176,146,11,11,'paper',.9,18,flat=2); [c.px([(round(176+9*math.sin(a)),round(146-9*math.cos(a)))],'dkwood',0,e=1) for a in [i*math.pi/5 for i in range(-4,5)]]
    a=-2.4+tilt*1.2; c.line(176,146,176+7*math.sin(a),146-7*math.cos(a),'red',0,1,e=4); c.blob(176,146,1.4,1.4,'dkwood',0,e=0)
    pool(c,180,110,110,60,1.0,60,90); c.light(200,10,70,170,.75); pool(c,200,170,190,40,.5,90,110); return c.out()
# ------------------------------------------------------------------ 8
def sofa(c,x0,x1,y,mat='yellow',seats=2):
    """Front view, feet at y; the arms are part of the width."""
    w=x1-x0; c.shell((x0+x1)/2,y,w/2+8,4.6,.4); c.shadow(c.mask([(x1,y-26),(x1+6,y-20),(x1+6,y-2),(x1,y-2)]),.6)
    for x in (x0+4,x1-8): c.rect(x,y-3,4,3,'dkwood',-.6,z=9)
    s=(w-14)//seats
    c.rect(x0+5,y-37,w-10,24,mat,-.5,z=8,edge=.9)
    for i in range(seats): X=x0+7+i*s; c.rect(X,y-36,s-1,19,mat,0,z=9,edge=.8); c.px([(X,y-36),(X+s-2,y-36)],mat,-1.6,z=9); c.px([(X+s//2,y-28)],mat,-1.8,z=9)
    c.poly([(x0+8,y-19),(x1-9,y-19),(x1-7,y-13),(x0+6,y-13)],mat,.3,FL,14); c.rect(x0+6,y-13,w-12,10,mat,-.5,z=14); c.rect(x0+6,y-13,w-12,1,mat,1,z=15); c.rect(x0+6,y-8,w-12,1,mat,-1.4,z=14)
    for i in range(1,seats): c.rect(x0+6+i*s,y-19,1,11,mat,-1.6,z=15)
    for x in (x0,x1-9): c.rect(x,y-23,9,20,mat,-.1,z=16,edge=.8); c.blob(x+4,y-23,4.8,3.6,mat,.6,17)
def away(door='shut',lamp=0):
    """The lounge nobody looks after. lamp: 0 off, 1 in use, 2 empty."""
    c=new(.18); F=122; paper(c,14,F,'white',1); c.b[14:F]-=1.3; beam(c); skirting(c,F,94,'wood'); boards(c,F,'floor',110,20,26.)
    # the way out, with the lamp that says whether the lounge is in use
    globals()['door'](c,16,36,36,F-36,'teal')
    if door=='ajar': # night on the roof behind it
        c.rect(16,36,36,F-36,'blue',0,e=1)
        for j in range(F-36): c.rect(16,36+j,36,1,'blue',0,e=1+1.4*j/(F-36))
        [c.px([(28+(i*7)%23,39+(i*17)%44)],'white',0,e=(6,4)[i%2]) for i in range(9)]
        c.rect(16,F-20,36,20,'blue',0,e=0); c.rect(16,F-21,36,1,'metal',0,e=2); [c.rect(18+i*8,F-20,1,16,'metal',0,e=2) for i in range(4)]; c.rect(16,F-4,36,4,'metal',0,e=3)
        c.poly([(16,36),(26,41),(26,F+4),(16,F)],'teal',-.2,z=6); c.line(26,41,26,F+4,'teal',1.2,1,7); c.poly([(18,43),(24,46),(24,70),(18,68)],'teal',-1.1,z=7); c.poly([(18,80),(24,82),(24,F-3),(18,F-6)],'teal',-1.1,z=7); c.blob(23,81,1.6,1.8,'yellow',.8,9)
    c.rect(24,20,20,9,'dkwood',-.6,z=6,edge=.8); on=('metal','red','green')[lamp]
    c.rect(26,22,16,5,on,0,e=(1,4,5)[lamp]); c.rect(27,22,14,1,on,0,e=(2,5,6)[lamp])
    yy,xx=G(); near=np.clip(1.3-np.hypot(xx-34,yy-70)/80,0,1) # what changes stays by the door
    if lamp: c.light(34,24,16,26,(0,.5,.8)[lamp],near)
    # self-service screen on the wall: an eye and three keys
    c.shadow(c.mask([(64,58),(85,58),(85,88),(64,88)]),.6); c.rect(62,55,21,31,'metal',.2,z=6,edge=.9); c.rect(64,57,17,14,'dkwood',0,e=0)
    c.blob(72,64,4.4,4.4,'teal',0,7,e=4 if lamp==1 else 2); c.blob(72,64,1.8,1.8,'white',0,7,e=6 if lamp==1 else 3)
    [c.rect(65+i*5,75,4,3,m,.5,z=7) for i,m in enumerate(('red','yellow','green'))]; c.rect(66,81,13,2,'dkwood',0,e=0)
    frame(c,92,36,34,24,'blue',0); frame(c,133,39,18,20,'orange',1); c.blob(142,48,4,5,'red',.6,3); c.rect(138,54,9,1,'dkwood',0,z=3)
    # counter nobody stands behind: coffee machine, bell and the cap that was left there
    clock(c,178,33,9); counter(c,162,206,88,F+10,'wood')
    c.rect(166,63,19,25,'metal',.2,z=17,edge=.9); c.rect(169,66,13,5,'teal',0,e=3); c.px([(170,68),(172,68)],'white',0,e=6); c.rect(169,74,13,11,'dkwood',0,e=0); c.rect(173,74,5,3,'metal',.6,z=18); c.rect(172,80,6,5,'paper',.8,z=18,edge=.6); c.rect(168,85,15,2,'metal',1,z=18)
    c.rect(189,82,14,4,'blue',.6,z=18,edge=.6); c.blob(195,82,6,4.4,'blue',.4,18,clip=lambda x,y:y<83); c.rect(200,85,7,2,'blue',-.2,z=19)
    # sofa, cushions and the low table with a cup that is still warm
    c.poly([(66,F+20),(164,F+20),(176,F+50),(54,F+50)],'purple',-.1,FL,1); c.poly([(70,F+22),(160,F+22),(170,F+47),(60,F+47)],'orange',-.3,FL,1); c.poly([(72,F+24),(158,F+24),(166,F+45),(64,F+45)],'purple',.1,FL,1)
    sofa(c,68,154,F+17,'red'); c.poly([(80,F-14),(92,F-18),(96,F-5),(84,F-2)],'yellow',.3,z=18); c.line(80,F-14,92,F-18,'yellow',1.3,1,18); c.poly([(131,F-17),(143,F-13),(139,F-2),(127,F-6)],'white',-.2,z=18); c.line(131,F-17,143,F-13,'white',1,1,18)
    T=F+28; c.shell(112,T+15,36,4,.4); [c.rect(x,T+3,3,11,'dkwood',.3,z=20,edge=.5) for x in (84,138)]; c.poly([(84,T-6),(138,T-6),(144,T),(78,T)],'wood',.3,FL,20); c.rect(78,T,67,4,'wood',.2,z=22); c.rect(78,T,67,1,'wood',1.5,z=22); c.rect(78,T+3,67,1,'wood',-1.2,z=22)
    c.rect(118,T-10,8,7,'white',.6,z=24,edge=.7); c.rect(126,T-9,2,4,'white',-.2,z=24); c.rect(119,T-10,6,1,'dkwood',0,z=24); [c.px([(120+q*4+round(1.3*math.sin(j*1.1+q)),T-13-j)],'white',0,e=4 if j<4 else 3) for q in range(2) for j in range(7)]
    c.poly([(88,T-5),(102,T-5),(100,T-2),(85,T-2)],'red',.4,FL,23); c.poly([(92,T-7),(106,T-7),(104,T-4),(90,T-4)],'teal',.6,FL,24); c.rect(94,T-6,6,1,'white',.4,z=24)
    plant(c,57,F+8,1.1)
    # the far end: armchair, reading lamp and a rack of papers
    window(c,330,28,42,38,'purple'); sofa(c,268,306,F+15,'red',1); plant(c,322,F+7,1.2)
    c.shell(252,F+12,9,2.4,.5); c.rect(251,F-44,2,55,'metal',.4,z=9); c.rect(246,F+10,12,2,'metal',.6,z=9); c.poly([(247,F-56),(257,F-56),(262,F-44),(242,F-44)],'orange',.8,z=20); c.rect(244,F-43,17,1,'yellow',0,e=6)
    c.rect(352,F-32,34,42,'dkwood',-.2,z=9,edge=.8); [(c.rect(354,F-28+i*13,30,9,'dkwood',-1.4,z=8),[c.rect(355+q*10,F-29+i*13,8,9,('paper','red','blue','teal','orange')[(q+i*2)%5],-.1,z=10,edge=.7) for q in range(3)],c.rect(353,F-20+i*13,32,3,'wood',.4,z=11)) for i in range(3)]; c.shell(369,F+11,20,3,.5)
    pendant(c,112,3,'teal',.8,80); pool(c,112,F+34,70,30,.9,60,80); c.light(184,60,50,60,.4); c.light(34,60,50,50,.35 if door=='shut' else .7,near); c.light(252,F-36,30,40,.6,np.clip((yy-F+48)/8,0,1)); pool(c,290,150,120,60,.5,90,110); return c.out()
def item(name):
    """One piece of luggage, 30x30 cells, standing on row 29."""
    c=new(.44); x,y=60,89
    if name=='umbrella':
        for i in range(-12,13): h=round(math.sqrt(max(0,1-(i/12.5)**2))*13); c.rect(x+i,y-12-h,1,h+ (0 if abs((i%8)-4)>2 else 1),('red' if ((i+12)//5)%2 else 'yellow'),.2-.05*i,z=5)
        c.rect(x,y-28,1,3,'dkwood',.8,z=5); c.rect(x,y-12,1,11,'dkwood',1,z=5); c.px([(x-1,y),(x-2,y),(x-3,y-1),(x-3,y-2)],'dkwood',1); c.px([(x,y-1)],'dkwood',1)
    elif name=='plant': plant(c,x,y,1.12)
    elif name=='cat': cat_sit(c,x-2,y,.84)
    elif name=='glove':
        c.rect(x-7,y-7,14,7,'red',.3,z=5,edge=.8); c.rect(x-7,y-7,14,2,'white',.5,z=5); c.blob(x,y-13,7.4,7,'red',.2,5); [c.blob(x-5+i*3.6,y-21+(1.6 if i in(0,3) else 0),2.2,5,'red',.4,5) for i in range(4)]; c.line(x-7,y-11,x-11,y-16,'red',.3,4,5,round_=True); c.rect(x-3,y-13,6,1,'white',.6,z=6)
    elif name=='books':
        for i,(w,h,m,o) in enumerate(((26,8,'blue',0),(22,7,'red',1),(24,8,'green',-1))): Y=y-sum((8,7,8)[:i+1])+1; c.rect(x-w//2+o,Y,w,h,m,.1,z=5,edge=.9); c.rect(x+w//2+o-3,Y+1,3,h-2,'paper',.6,z=5); c.rect(x-w//2+o+3,Y,2,h,'yellow',.2,z=5)
    elif name=='radio':
        c.rect(x-14,y-17,28,18,'wood',.4,z=5,edge=1); c.rect(x-11,y-13,11,10,'dkwood',-.6,z=5); [c.rect(x-10,y-12+i*2,9,1,'dkwood',1,z=5) for i in range(4)]; c.blob(x+7,y-7,4,4,'metal',.7,6); c.rect(x+3,y-14,9,3,'yellow',.6,z=6); c.line(x-9,y-17,x+9,y-27,'metal',.7,1); c.px([(x+9,y-27)],'red',1.5)
    elif name=='kettle':
        c.blob(x-1,y-9,11,9.6,'teal',.5,5); c.rect(x-9,y-2,17,3,'teal',-.6,z=5); c.line(x+8,y-9,x+14,y-16,'teal',.6,3,5); c.line(x-9,y-18,x-6,y-24,'dkwood',.8,2,5); c.line(x-6,y-24,x+4,y-24,'dkwood',.8,2,5); c.line(x+4,y-24,x+7,y-18,'dkwood',.8,2,5); c.rect(x-6,y-19,11,2,'teal',1,z=6); c.blob(x-1,y-20,2,1.6,'yellow',.8,6); c.blob(x-5,y-11,2.4,3,'teal',1.6,6)
    c.light(x-20,y-50,60,90,.3); k=(c.z>0)&(c.sh>.99)
    im=np.dstack([np.array(c.out()),k.astype(np.uint8)*255]); im[im[...,3]==0]=0; return Image.fromarray(im[y-29:y+1,x-15:x+15])
