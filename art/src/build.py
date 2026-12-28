"""Draws every picture and writes ../art.js. Needs Python with numpy and Pillow, and Galmuri7.ttf in $PXFONT.
   python art/src/build.py [preview folder]"""
import sys,os,io,base64,json; sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)))
import numpy as np
from PIL import Image
import rooms as R, px
from px import diff
def png(im):
    a=np.array(im.convert('RGBA')).reshape(-1,4); u,inv=np.unique(a,axis=0,return_inverse=True); assert len(u)<=256
    p=Image.fromarray(inv.reshape(im.size[1],im.size[0]).astype(np.uint8)); p=p.convert('P'); p.putpalette(u[:,:3].astype(np.uint8).tobytes()); f=io.BytesIO()
    k={'transparency':bytes(u[:,3].astype(np.uint8).tolist())} if (u[:,3]<255).any() else {}
    p.save(f,'PNG',optimize=True,**k); return 'data:image/png;base64,'+base64.b64encode(f.getvalue()).decode()
OUT={}; KEEP={}; TAG=''
def add(name,im,x=0,y=0):
    v=[x,y,im.size[0],im.size[1],png(im)]
    if OUT.get(name)!=v: OUT[name+TAG]=v; KEEP[name+TAG]=(x,y,im)
def cut(name,base,other): x,y,im=diff(base,other); add(name,im,x,y)
def loose(name,c):
    k=c.m!=0; k|=c.e>=0; ys,xs=np.nonzero(k); im=np.dstack([np.array(c.out()),k.astype(np.uint8)*255]); im[~k]=0
    x0,x1,y0,y1=xs.min(),xs.max()+1,ys.min(),ys.max()+1; add(name,Image.fromarray(im[y0:y1,x0:x1]))
b=R.runaway(); add('runaway',b)
def legs_im(p):
    # all poses share one 48x18 box so they swap without jumping
    c=R.legs(p); k=c.e>=0; im=np.dstack([np.array(c.out()),k.astype(np.uint8)*255]); im[~k]=0
    for y in range(66,77): # dithered shadow on the floor under the feet
        for x in range(36,84):
            if im[y,x,3]==0 and ((x-60)/23)**2+((y-73.5 if p!='tired' else y-68)/2.6)**2<=1 and (x+y)%2==0: im[y,x]=(38,26,51,255)
    add('runaway/legs-'+p,Image.fromarray(im[60:78,36:84]))
for p in ('stand','run1','run2','tired'): legs_im(p)
d=np.zeros((7,5,4),np.uint8)
for y,row in enumerate(('..o..','..o..','.obo.','.obo.','obbwo','obbbo','.ooo.')):
    for x,q in enumerate(row):
        if q!='.': d[y,x]={'o':(33,58,114,255),'b':(74,146,184,255),'w':(210,239,220,255)}[q]
add('runaway/drop',Image.fromarray(d))
# rooms with words in the picture: the Korean ones are named <picture>:ko, and only where they differ
def worded():
    b=R.consent(); add('consent',b)
    for q in ('first','sale','boss','vote','cat'): cut('consent/'+q,b,R.consent(**{q:1}))
    b=R.disguise(); add('disguise',b); cut('disguise/eyes-down',b,R.disguise('down')); cut('disguise/mat-loose',b,R.disguise(mat='loose')); cut('disguise/mat-press',b,R.disguise(mat='press')); cut('disguise/door-shake',b,R.disguise(shake=2))
    b=R.confirm(); add('confirm',b); prev=b
    for i in range(1,7): n=R.confirm(i); cut(f'confirm/lamp-{i}',prev,n); prev=n
    cut('confirm/eyes-shut',b,R.confirm(eyes='shut'))
worded(); px.LANG='ko'; TAG=':ko'; worded(); px.LANG='en'; TAG=''
b=R.progress(); add('progress',b)
for i in range(1,6): cut(f'progress/stack-{i}',b,R.progress(i))
cut('progress/eyes-side',b,R.progress(eyes='side'))
b=R.switch(); add('switch',b)
for q in ('hall','fan','floor','speaker'): cut('switch/'+q,b,R.switch(**{q:1})); cut('switch/look-'+q,b,R.switch(look=q))
b=R.form(); add('form',b); cut('form/eyes-down',b,R.form('down'))
for i in range(1,5): cut(f'form/dial-{i}',b,R.form(tilt=i))
for q in ('umbrella','plant','cat','glove','books','radio','kettle'): add('form/'+q,R.item(q))
b=R.away(); add('away',b); cut('away/busy',b,R.away(lamp=1)); cut('away/gone',b,R.away('ajar',2))
import building as B
b=B.building(); add('building',b); add('building/dawn',B.building(dawn=True))
for q in B.ORDER: cut('building/off-'+q,b,B.building(off=(q,)))
js=open(os.path.join(os.path.dirname(os.path.abspath(__file__)),'art.template.js'),encoding='utf-8').read()
rows=',\n'.join(f'    {json.dumps(k)}: {json.dumps(v,separators=(",",":"))}' for k,v in OUT.items())
open(os.path.join(os.path.dirname(os.path.abspath(__file__)),'..','art.js'),'w',encoding='utf-8',newline='\n').write(js.replace('/*PICTURES*/',rows))
print(len(OUT),'pictures',sum(len(v[4]) for v in OUT.values())//1024,'KB')
for k,v in OUT.items():
    if '/' in k: print(k,v[:4])
if len(sys.argv)>1:
    for n in ('runaway','consent','disguise','confirm','progress','switch','form','away','building'):
        im=KEEP[n][2].convert('RGBA'); 
        for k,(x,y,i) in KEEP.items():
            if k.startswith(n+'/') and k in ('consent/first','consent/sale','consent/boss','consent/vote','consent/cat','disguise/mat-loose','disguise/eyes-down','confirm/lamp-1','confirm/lamp-2','confirm/eyes-shut','progress/stack-3','switch/fan','switch/speaker','switch/floor','switch/look-fan','form/dial-2'): im.alpha_composite(i.convert('RGBA'),(x,y))
        im.save(f'{sys.argv[1]}/v_{n}.png')
    s=Image.new('RGBA',(7*32,30),(37,48,74,255)); [s.alpha_composite(KEEP['form/'+q][2],(1+i*32,0)) for i,q in enumerate(('umbrella','plant','cat','glove','books','radio','kettle'))]; s.save(f'{sys.argv[1]}/v_items.png')
    s=Image.new('RGBA',(4*52,30),(192,127,77,255)); [s.alpha_composite(KEEP['runaway/legs-'+q][2],(1+i*52,0)) for i,q in enumerate(('stand','run1','run2','tired'))]; s.save(f'{sys.argv[1]}/v_legs.png')
