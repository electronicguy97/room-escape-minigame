import px
px.size(234)
from px import *
ORDER=['runaway','consent','confirm','disguise','progress','switch','form','away']
def building(off=(),dawn=False):
    c=C(.20); G=206; rnd=random.Random(5)
    # night sky, moon, stars, two ranks of rooftops
    sky=np.zeros((H,W)); yy,xx=np.mgrid[0:H,0:W]
    t=yy/G*3.0+.2-1.2*np.clip(1-np.hypot(xx-46,yy-34)/60,0,1)*-1.0
    DAWN=np.array([[58,74,128],[96,96,152],[156,116,160],[214,138,146],[244,172,132],[255,208,150]]); CELLK=[]; d=np.tile(B4,(H//4+1,W//4+1))[:H,:W]; SKY=np.array([[13,16,36],[20,24,54],[31,36,78],[52,50,102],[86,68,122],[140,92,130]]); skyi=np.clip(np.round(t+d*.7),0,5).astype(int)
    stars=[(rnd.randrange(W),rnd.randrange(110),rnd.random()) for _ in range(70)]
    def far(x,w,h,m,b): c.rect(x,G-h,w,h,m,0,e=b)
    sky_mask=np.ones((H,W),bool)
    def solid(x,y,w,h): sky_mask[max(0,y):y+h,max(0,x):x+w]=False
    FAR=[]
    for x,w,h in ((-4,30,62),(24,22,84),(44,34,58),(76,20,96),(94,30,70),(122,26,88),(146,30,66),(386,20,92)): FAR.append((x,w,h)); solid(x,G-h,w,h)
    for x,w,h in FAR:
        c.rect(x,G-h,w,h,'purple',0,e=1); c.rect(x,G-h,w,1,'purple',0,e=2)
        for i in range(3,w-4,6):
            for j in range(6,h-6,9):
                if rnd.random()<.16: c.rect(x+i,G-h+j,3,4,'yellow',0,e=rnd.choice((2,2,3)))
    for x,w,h,kind in ((-6,46,38,0),(38,40,50,1),(76,44,34,0),(118,36,46,1)):
        y=G-h; solid(x,y,w,h); c.rect(x,y,w,h,'blue',0,e=.0); c.rect(x-1,y,w+2,2,'purple',0,e=1.4)
        if kind: solid(x+8,y-8,14,8); c.rect(x+8,y-8,14,8,'blue',0,e=0); c.rect(x+7,y-9,16,2,'purple',0,e=1.2); solid(x+7,y-9,16,2)
        for i in range(5,w-7,11):
            for j in range(9,h-10,13):
                l=rnd.random()<.28; c.rect(x+i,y+j,6,7,'orange' if l else 'blue',0,e=3 if l else 1); c.rect(x+i+3,y+j,1,7,'blue',0,e=0)
    # building shell. three rooms per floor and two on the roof
    BX,CW,WL=170,70,4; FLR=[(104,46),(154,48)]; BW=CW*3+WL
    def bricks(x,y,w,h):
        c.rect(x,y,w,h,'brick',-.2)
        for j in range(0,h,4):
            c.rect(x,y+j,w,1,'brick',-1.1)
            for i in range((j//4%2)*4,w,8): c.rect(x+i,y+j,1,min(4,h-j),'brick',-1.0)
            for i in range(0,w-7,8):
                if rnd.random()<.18: c.rect(x+i+1+(j//4%2)*4,y+j+1,6,2,'brick',rnd.choice((-.5,.6)))
    bricks(BX-6,92,BW+12,G-92); solid(BX-6,92,BW+12,G)
    c.rect(BX-10,90,BW+20,5,'metal',-.2,z=4,edge=.8); solid(BX-10,90,BW+20,5)
    bricks(BX-6,80,BW+12,10); solid(BX-6,80,BW+12,10); c.rect(BX-8,78,BW+16,3,'metal',.4,z=4,edge=.6); solid(BX-8,78,BW+16,3)
    cells=[(BX+WL+i*CW,y,CW-WL,h) for y,h in ((98,46),(150,G-150))for i in range(3)]
    top=(BX+118,36,72,42); lounge=(BX+5,43,60,35)
    def cell(x,y,w,h,wall,floor='floor',pat=0):
        id_=ORDER[len(CELLK)]
        c.rect(x-2,y-2,w+4,h+4,'dkwood',.2,z=6,edge=.6); c.rect(x,y,w,h,wall,0,z=0)
        for i in range(0,w,6):
            if pat==0: c.rect(x+i,y,1,h-8,wall,-.5)
            elif pat==1: [c.px([(x+i+(j//6%2)*3,y+j)],wall,.8,z=0) for j in range(2,h-9,6)]
        if pat==2: [c.rect(x,y+j,w,1,wall,-.6) for j in range(4,h-8,5)]; [c.rect(x+i,y+j,1,5,wall,-.6) for j in range(4,h-10,5) for i in range((j%2)*4,w,8)]
        c.rect(x,y+h-8,w,1,'dkwood',.9,z=1); yy2,xx2=np.mgrid[y+h-7:y+h,x:x+w]; b=np.where((xx2+ (yy2-y-h)*((xx2-x-w/2)>0)*1)%9==0,-.8,0.); c._put(yy2.ravel(),xx2.ravel(),floor,b.ravel(),FL); c.rect(x,y,w,2,'dkwood',-1,z=3)
        k=np.zeros((H,W),bool); k[y:y+h,x:x+w]=True; CELLK.append((id_,k,None)); return k
    def lamp(x,y,l,k,i=1.5,m='red',r=30): 
        if CELLK[-1][0] in off: i=.0
        c.line(x,y,x,y+l,'dkwood',0,1,e=1); c.poly([(x-1,y+l),(x+1,y+l),(x+5,y+l+4),(x-5,y+l+4)],m,.8,z=8); c.rect(x-3,y+l+5,7,1,'yellow',0,e=6); c.light(x,y+l+8,20,r,i,k)
    def door(x,y,m='wood',h=26,w=15):
        c.rect(x-2,y-h-2,w+4,h+2,'dkwood',.4,z=2,edge=.5); c.rect(x,y-h,w,h,m,0,z=2,edge=.7); c.rect(x+3,y-h+4,w-6,8,m,-1,z=2); c.rect(x+3,y-h+15,w-6,8,m,-1,z=2); c.px([(x+w-3,y-12),(x+w-3,y-11)],'yellow',1.5,z=4)
    f=lambda q:q[1]+q[3]-6
    # 1 the button that runs, on legs, across a gym-like corridor
    q=cells[0]; k=cell(*q,'teal',pat=0); door(q[0]+48,f(q)); 
    c.rect(q[0]+7,q[1]+8,16,11,'paper',.2,z=2,edge=.6); c.line(q[0]+10,q[1]+16,q[0]+14,q[1]+12,'red',.3); c.line(q[0]+14,q[1]+12,q[0]+19,q[1]+14,'red',.3); plant(c,q[0]+6,f(q)+1,.62)
    bx,by=q[0]+22,f(q)-9; c.shell(bx+8,f(q)+3,10,1.6,.5); c.line(bx+5,by+5,bx+1,by+9,'dkwood',0,1,e=0); c.line(bx+1,by+9,bx-2,by+7,'dkwood',0,1,e=0); c.line(bx+12,by+5,bx+14,by+10,'dkwood',0,1,e=0); c.line(bx+14,by+10,bx+17,by+10,'dkwood',0,1,e=0)
    c.rect(bx,by-4,18,9,'red',.6,z=9,edge=1); c.rect(bx+4,by-1,10,1,'white',1,z=9); c.rect(bx+4,by+1,6,1,'white',1,z=9); [c.rect(bx-8-i*2,by-2+i*3,5,1,'white',.5,z=3) for i in range(3)]; lamp(q[0]+30,q[1],5,k,1.5,'yellow')
    # 2 the bakery that keeps writing to you
    q=cells[1]; k=cell(*q,'purple',pat=1)
    for j in range(2):
        y=q[1]+16+j*11; c.rect(q[0]+4,y,30,2,'wood',.9,z=4)
        for i in range(4): c.blob(q[0]+8+i*7,y-3,3.2,2.6,'orange',(.2,-.4,.5,0)[(i+j)%4],5); c.px([(q[0]+7+i*7,y-4),(q[0]+9+i*7,y-4)],'yellow',.6)
    c.rect(q[0]+37,q[1]+8,12,9,'paper',.4,z=2); c.rect(q[0]+39,q[1]+10,8,1,'red',.4,z=2); c.rect(q[0]+39,q[1]+13,6,1,'dkwood',0,z=2)
    c.rect(q[0]+4,f(q)-11,40,13,'wood',.1,z=9,edge=.9); c.rect(q[0]+7,f(q)-8,34,7,'yellow',-.6,z=9); [c.blob(q[0]+11+i*7,f(q)-4,2.8,2.4,'orange',.4,10) for i in range(5)]
    c.rect(q[0]+20,f(q)-24,9,7,'metal',.5,z=8,edge=.8); c.rect(q[0]+22,f(q)-22,5,3,'dkwood',0,e=0); c.px([(q[0]+23,f(q)-21),(q[0]+25,f(q)-21)],'teal',0,e=6); c.rect(q[0]+21,f(q)-17,7,6,'red',.3,z=7); c.rect(q[0]+20,f(q)-28,9,4,'white',.9,z=8)
    door(q[0]+50,f(q),'green',25,13); lamp(q[0]+26,q[1],3,k,1.4,'yellow')
    # 3 the arrows that point both ways
    q=cells[2]; k=cell(*q,'blue',pat=2); door(q[0]+5,f(q),'red',26,14); door(q[0]+47,f(q),'blue',26,14)
    sx=q[0]+33; c.rect(sx,q[1]+12,2,29,'wood',.2,z=8); c.poly([(sx-10,q[1]+13),(sx+7,q[1]+13),(sx+7,q[1]+19),(sx-10,q[1]+19),(sx-13,q[1]+16)],'yellow',.2,z=9); c.poly([(sx-5,q[1]+21),(sx+11,q[1]+21),(sx+14,q[1]+24),(sx+11,q[1]+27),(sx-5,q[1]+27)],'orange',.3,z=9)
    c.rect(sx-7,q[1]+16,10,1,'dkwood',0,e=0); c.rect(sx-1,q[1]+24,10,1,'dkwood',0,e=0); c.shell(sx+1,f(q)+2,7,1.5,.5); lamp(q[0]+33,q[1],2,k,1.5,'blue')
    # 4 the shop
    q=cells[3]; k=cell(*q,'orange',pat=0)
    for j,mats in enumerate((('red','blue','green','teal'),('yellow','purple','orange','red'))):
        y=q[1]+19+j*13; c.rect(q[0]+4,y,42,2,'wood',.9,z=4); c.rect(q[0]+4,y+2,42,1,'wood',-1.4,z=1)
        for i,m in enumerate(mats): x=q[0]+5+i*10; c.rect(x,y-6,9,6,m,.5,z=4,edge=1); c.rect(x+2,y-4,5,1,'white',.8,z=4)
    c.rect(q[0]+4,f(q)-8,34,10,'wood',0,z=9,edge=.9); c.rect(q[0]+4,f(q)-9,34,2,'wood',1.4,z=10); c.rect(q[0]+9,f(q)-15,9,6,'metal',.5,z=10,edge=.8); c.blob(q[0]+29,f(q)-12,3,3,'red',.6,10); door(q[0]+50,f(q)+0,'wood',28,13); c.rect(q[0]+47,f(q)+2,18,3,'red',.4,FL,9); lamp(q[0]+22,q[1],2,k,1.6,'red')
    # 5 survey room with a progress board
    q=cells[4]; k=cell(*q,'green',pat=1); c.rect(q[0]+6,q[1]+8,44,19,'metal',-.8,z=2,edge=.7); c.rect(q[0]+9,q[1]+18,38,5,'dkwood',0,e=0); c.rect(q[0]+10,q[1]+19,33,3,'green',0,e=5)
    c.rect(q[0]+10,q[1]+11,14,2,'white',0,e=4); c.rect(q[0]+38,q[1]+11,8,3,'yellow',0,e=5); c.rect(q[0]+14,f(q)-10,26,2,'wood',1,z=9); c.rect(q[0]+16,f(q)-8,2,9,'wood',-.4,z=8); c.rect(q[0]+36,f(q)-8,2,9,'wood',-.4,z=8); c.rect(q[0]+21,f(q)-19,12,9,'metal',.6,z=9,edge=.8); c.rect(q[0]+23,f(q)-17,8,5,'teal',0,e=4)
    c.rect(q[0]+52,f(q)-15,2,16,'wood',.6,z=7); c.rect(q[0]+52,f(q)-7,10,2,'wood',1,z=8); c.rect(q[0]+60,f(q)-5,2,6,'wood',.2,z=8); lamp(q[0]+28,q[1],1,k,1.3,'green')
    # 6 our room: hall light, streamers, cat, glass
    q=cells[5]; k=cell(*q,'wall',pat=0); door(q[0]+5,f(q),'wood',27,14); c.rect(q[0]+5,f(q)-1,14,1,'yellow',0,e=6); c.poly([(q[0]+4,f(q)),(q[0]+20,f(q)),(q[0]+23,f(q)+5),(q[0]+1,f(q)+5)],'yellow',0,e=4)
    c.rect(q[0]+25,q[1]+7,15,7,'metal',.8,z=3); [c.rect(q[0]+26,q[1]+8+i*2,13,1,'metal',0,e=0) for i in range(3)]; [c.rect(q[0]+27+i*4,q[1]+14,1,8-(i%2)*2,'red',0,e=4) for i in range(3)]
    c.rect(q[0]+42,f(q)-11,21,2,'wood',1,z=9); c.rect(q[0]+44,f(q)-9,2,10,'wood',-.3,z=8); c.rect(q[0]+59,f(q)-9,2,10,'wood',-.3,z=8); c.rect(q[0]+46,f(q)-16,4,5,'blue',0,e=5); cat_long(c,q[0]+24,f(q)-1,6,.36); lamp(q[0]+53,q[1],10,k,1.6,'red')
    # 7 roof room: scales and an umbrella
    q=top; c.rect(q[0]-5,q[1]-7,q[2]+10,q[3]+7,'brick',-.3); solid(q[0]-5,q[1]-7,q[2]+10,q[3]+7); c.rect(q[0]-9,q[1]-9,q[2]+18,4,'metal',.2,z=5,edge=.8); solid(q[0]-9,q[1]-9,q[2]+18,4)
    k=cell(*q,'yellow',pat=1); door(q[0]+5,f(q),'teal',26,14); c.rect(q[0]+27,f(q)-3,24,5,'metal',.4,z=9,edge=.8); c.rect(q[0]+37,f(q)-20,3,17,'metal',.1,z=8); c.blob(q[0]+38,f(q)-22,6.5,6.5,'white',.6,9); c.line(q[0]+38,f(q)-22,q[0]+42,f(q)-25,'red',0,1,e=3)
    ux=q[0]+61; c.rect(ux-3,f(q)-10,8,12,'blue',.2,z=9,edge=.8); c.line(ux,f(q)-10,ux-2,f(q)-24,'red',.5,3,8); c.line(ux-2,f(q)-24,ux-5,f(q)-26,'dkwood',.6,1,8); c.line(ux+3,f(q)-10,ux+5,f(q)-20,'green',.6,2,8); lamp(q[0]+30,q[1],3,k,1.4,'orange')
    # 8 the lounge on the roof that nobody looks after: sofa, coffee machine, lamp
    q=lounge; c.rect(q[0]-5,q[1]-7,q[2]+10,q[3]+7,'brick',-.3); solid(q[0]-5,q[1]-7,q[2]+10,q[3]+7); c.rect(q[0]-8,q[1]-9,q[2]+16,4,'metal',.2,z=5,edge=.8); solid(q[0]-8,q[1]-9,q[2]+16,4)
    k=cell(*q,'white',pat=0); door(q[0]+4,f(q),'teal',22,12); c.rect(q[0]+6,q[1]+3,8,2,'red',0,e=4)
    c.rect(q[0]+25,q[1]+9,12,8,'wood',-.6,z=2,edge=.6); c.rect(q[0]+26,q[1]+10,10,6,'blue',0,e=4); c.rect(q[0]+26,q[1]+14,10,2,'green',0,e=3); c.rect(q[0]+29,q[1]+13,3,1,'green',0,e=3)
    sx=q[0]+20; c.shell(sx+11,f(q)+3,13,1.6,.5); c.rect(sx+1,f(q)-11,20,9,'red',-.2,z=8,edge=.9); c.rect(sx+11,f(q)-10,1,6,'red',-1.4,z=8); c.rect(sx,f(q)-4,22,6,'red',.4,z=9,edge=.8); c.rect(sx-1,f(q)-7,3,9,'red',.6,z=10,edge=.6); c.rect(sx+20,f(q)-7,3,9,'red',.3,z=10,edge=.6)
    c.rect(q[0]+45,f(q)-8,13,10,'wood',0,z=9,edge=.9); c.rect(q[0]+44,f(q)-9,15,2,'wood',1.4,z=10); c.rect(q[0]+47,f(q)-16,7,7,'metal',.6,z=10,edge=.8); c.rect(q[0]+49,f(q)-13,3,3,'dkwood',0,e=0); c.rect(q[0]+55,f(q)-11,3,2,'blue',.8,z=11); lamp(q[0]+31,q[1],1,k,1.15,'teal',26)
    # roof: washing between the two rooms, tank on the lounge, aerial
    rx=q[0]+q[2]+5; n=top[0]-5-rx
    for i in range(n): y=50+round(4*math.sin(i/(n-1)*math.pi)); c.px([(rx+i,y)],'white',-.6); solid(rx+i,y,1,1)
    for x,w,h,m in ((5,10,15,'white'),(18,8,11,'yellow'),(29,10,17,'blue')):
        for i in range(w): y0=50+round(4*math.sin((x+i)/(n-1)*math.pi)); hh=h-(1 if i%5==2 else 0); c.rect(rx+x+i,y0,1,hh,m,(-.4,.2,.5,.1,-.2)[i%5],z=3); solid(rx+x+i,y0,1,hh)
    tx=q[0]+6; [(c.rect(tx+i,31,2,3,'metal',0,e=1 if dawn else 3),solid(tx+i,31,2,3)) for i in (2,16)]; c.rect(tx+2,32,16,1,'metal',0,e=1 if dawn else 2); solid(tx+2,32,16,1); c.rect(tx,22,20,9,'blue',-.2,z=6,edge=.8); c.rect(tx,26,20,1,'blue',-1.2); solid(tx,22,20,9); c.rect(tx-2,20,24,3,'blue',.6,z=6); solid(tx-2,20,24,3)
    ax=top[0]+58; c.rect(ax,10,1,18,'metal',.4); solid(ax,10,1,18); [ (c.rect(ax-6+i,12+i*3,13-2*i,1,'metal',.4), solid(ax-6+i,12+i*3,13-2*i,1)) for i in range(3)]
    # the street and lamp post
    c.rect(0,G,W,8,'metal',-.6,FL); [c.rect(x,G,1,8,'metal',-1.4) for x in range(3,W,17)]; c.rect(0,G,W,1,'metal',.7); c.rect(0,G+8,W,H-G-8,'wall2',-1.0,FL); c.rect(0,G+8,W,2,'wall2',-2); solid(0,G,W,H-G)
    lx=142; c.rect(lx,132,3,76,'metal',-.3,z=5); solid(lx,132,3,76); c.rect(lx-2,204,7,5,'metal',0,z=5); c.rect(lx,130,18,3,'metal',.2,z=5); solid(lx,130,18,3); c.poly([(lx+12,133),(lx+22,133),(lx+25,138),(lx+9,138)],'metal',.4,z=6); solid(lx+9,133,17,8); c.rect(lx+11,138,13,2,'yellow',0,e=6)
    halo=np.clip(1-np.hypot((xx-(lx+17))/30,(yy-172)/42),0,1); c.light(lx+17,140,26,52,1.7,np.clip((yy-137)/6,0,1)); 
    for x0,x1 in ((BX+WL,BX+WL+CW*3),): 
        for i in range(3):
            kk=c.mask([(x0+i*CW+6,G),(x0+i*CW+58,G),(x0+i*CW+66,H),(x0+i*CW-4,H)]); c.light(x0+i*CW+32,G-6,34,26,.0 if ORDER[3+i] in off else 1.1,kk)
    # street things: awning, bench, bike rack, bins, cat-free
    for i in range(13): c.rect(BX+4+i*5,146,5,5,'red' if i%2 else 'white',.6,z=12); c.rect(BX+4+i*5,151,5,2 if i%2 else 3,'red' if i%2 else 'white',-.2,z=12)
    c.rect(40,G-9,34,2,'wood',.8,z=8); c.rect(40,G-14,34,3,'wood',.5,z=8); c.rect(43,G-7,2,8,'metal',0,z=8); c.rect(69,G-7,2,8,'metal',0,z=8); solid(40,G-14,34,15)
    c.rect(104,G-16,12,17,'green',-.1,z=8,edge=.8); c.rect(103,G-18,14,3,'green',.7,z=8); solid(103,G-18,14,18); plant(c,92,G+2,.8); solid(78,G-26,28,28)
    for id_,kk,gl in CELLK:
        if id_ in off: c.sh[kk]*=.30; c.e[kk]=np.where(c.e[kk]>=0,np.minimum(c.e[kk],1.2),c.e[kk])
    im=np.array(c.out()); s=(DAWN if dawn else SKY)[np.clip(np.round(yy/G*6.4-.3+d*.7),0,5).astype(int) if dawn else skyi]
    if not dawn:
        for x,y,b in stars:
            if sky_mask[y,x]: s[y,x]=(150,150,190) if b<.7 else (250,240,220)
        moon=np.hypot(xx-46,yy-30); s[moon<=11]=(255,240,200); s[(moon<=11)&(np.hypot(xx-42,yy-27)>9.5)]=(228,196,170)
        for a,b,r in ((43,27,1.6),(50,33,2.1),(48,25,1.1)): s[np.hypot(xx-a,yy-b)<=r]=(228,196,170)
    else:
        sun=np.hypot(xx-110,yy-112); s[sun<=13]=(255,232,170)
    im[sky_mask]=s[sky_mask]; return Image.fromarray(im)

