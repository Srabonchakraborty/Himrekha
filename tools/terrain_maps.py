"""Everest, Matterhorn and Fuji. Run with a name to make one: python terrain_maps.py fuji. Shapes are modelled by hand on the real peaks; no survey data is used."""
import os; os.chdir(os.path.dirname(os.path.abspath(__file__)))
OUT = os.environ.get('OUT', '../game')  # set OUT to write somewhere else and leave the game alone
import numpy as np, ctypes, json, cv2, sys
def _lib():  # the slow loops are in C; built the first time, needs gcc or clang
    if not os.path.exists('erosion.so'):
        import subprocess; subprocess.run([os.environ.get('CC', 'cc'), '-O3', '-march=native', '-ffast-math', '-shared', '-fPIC', '-o', 'erosion.so', 'erosion.c', '-lm'], check=True)
    return ctypes.CDLL('./erosion.so')
N=1024; CELL=12.0; X0=-6144.0; Z0=2500.0
lib=_lib(); F=np.ctypeslib.ndpointer(np.float32,flags='C')
lib.erode.argtypes=[F,F,F,ctypes.c_int,ctypes.c_int]; lib.thermal.argtypes=[F,ctypes.c_int,ctypes.c_float,ctypes.c_int]
lib.sunvis.argtypes=[F,F,ctypes.c_int]+[ctypes.c_float]*4; lib.ambient.argtypes=[F,F,ctypes.c_int]
rng=np.random.default_rng(77)
perm=rng.permutation(512); ang=rng.uniform(0,2*np.pi,512); GX,GY=np.cos(ang),np.sin(ang)
def noise(x,y):
    xi=np.floor(x).astype(int); yi=np.floor(y).astype(int); u=x-xi; v=y-yi
    def g(ix,iy,dx,dy):
        k=perm[(perm[ix&511]+iy)&511]; return GX[k]*dx+GY[k]*dy
    f=lambda t:t*t*t*(t*(t*6-15)+10)
    a=g(xi,yi,u,v);b=g(xi+1,yi,u-1,v);c=g(xi,yi+1,u,v-1);d=g(xi+1,yi+1,u-1,v-1)
    U,V=f(u),f(v); return (a+(b-a)*U+(c-a)*V+(a-b-c+d)*U*V)*1.5
def fbm(x,y,o,l=2.03,g=.5):
    s=0;a=1;n=0
    for i in range(o): s=s+a*noise(x+i*17.3,y-i*9.1);n+=a;a*=g;x=x*l;y=y*l
    return s/n
def ridged(x,y,o,l=2.1,g=.52):
    s=0;a=1;n=0;w=1
    for i in range(o):
        r=1-np.abs(noise(x+i*31.7,y+i*11.9)); r=r*r*w; w=np.clip(r*1.8,0,1); s=s+a*r;n+=a;a*=g;x=x*l;y=y*l
    return s/n
ss=lambda a,b,x:(lambda t:t*t*(3-2*t))(np.clip((x-a)/(b-a),0,1))

import os, time
A2=lambda a,b:(a-b+np.pi)%(2*np.pi)-np.pi
smax=lambda a,b,k:.5*(a+b+np.sqrt((a-b)**2+k*k))
L=2800.; ds=4.; S=np.arange(-400,3400+ds,ds)
ii=np.arange(N); X=X0+ii*CELL; Zs=Z0-ii*CELL; x,z=np.meshgrid(X,Zs); s=-z
def cone(x0,s0,top,slope,ridges,conc=.93,warp=0,seed=0,bump=1.):
    wx=x+warp*fbm(x/900+seed,z/900,4); ws=s+warp*fbm(x/900+30+seed,z/900+7,4); dx=wx-x0; d=ws-s0; r=np.hypot(dx,d)+1; ph=np.arctan2(dx,-d); k=np.full_like(r,slope)
    for a,w,g in ridges: k=k-g*np.exp(-(A2(ph,np.radians(a))/np.radians(w))**2)
    rr=r**conc*(1000**(1-conc)); h=top-k*rr
    det=(ridged(x/520+seed,z/520,6)-.45)*210+(ridged(x/170+seed,z/170+3,5)-.45)*62; return h+det*bump*ss(0,380,r)*(1-.4*ss(2200,3600,r)),r,ph
def wall(p,q,top,slope,seed): # ridge line between two points (x,s,height)
    ax,as_,ah=p; bx,bs,bh=q; vx,vs=bx-ax,bs-as_; t=np.clip(((x-ax)*vx+(s-as_)*vs)/(vx*vx+vs*vs),0,1); r=np.hypot(x-ax-t*vx,s-as_-t*vs); crest=ah+(bh-ah)*t+(ridged(x/700+seed,z/700,4)-.4)*300; return crest-slope*r+((ridged(x/480+seed,z/480,6)-.45)*230+(ridged(x/150,z/150+seed,5)-.45)*60)*ss(0,300,r)
def everest(H,fl):
    e,r,_=cone(420,6700,2720,1.62,[(-98,24,.62),(74,22,.66),(172,30,.60),(-12,13,.20)],warp=120,seed=3,bump=.8); l,_,_=cone(2350,6950,1960,1.50,[(-88,24,.66),(95,26,.6),(10,18,.25)],warp=150,seed=9)
    n=wall((1500,5450,560),(4100,5150,1120),0,1.42,5); w=wall((-900,6300,1080),(-3600,5400,760),0,1.25,8); H=smax(smax(smax(smax(H,e,60),l,50),n,50),w,50); return H,dict(peak=[420,-6700,2720],band=[2150,2360],line=-9000)
def matter(H,fl):
    x0,s0,top=-420,5650,1840; lean=130*np.exp(-np.hypot(x-x0,s-s0)/260); dx=x-lean*.9-x0+60*fbm(x/500,z/500,3); d=s-s0+60*fbm(x/500+9,z/500,3); r=np.hypot(dx,d)+1; ph=np.arctan2(dx,-d); k=np.full_like(r,2.25)
    for a,w,g in [(14,17,.62),(-78,20,.60),(104,20,.62),(-166,22,.6)]: k=k-g*np.exp(-(A2(ph,np.radians(a))/np.radians(w))**2)
    h=top-k*760*(1-np.exp(-r/760))-.36*r+((ridged(x/300,z/300,6)-.45)*150+(ridged(x/90,z/90,4)-.45)*34)*ss(20,420,r); a=wall((2100,6900,1050),(4600,6400,1300),0,1.2,4); b=wall((-3000,7000,1150),(-5400,6200,980),0,1.15,12); H=smax(smax(smax(H,h,40),a,50),b,50); return H,dict(peak=[x0,-s0,top],band=[0,0],line=-9000)
def fuji(H,fl):
    x0,s0,top=260,7300,fl+2350; dx=x-x0; d=s-s0; r=np.hypot(dx,d)+1; ph=np.arctan2(dx,-d); g=(np.abs(noise(ph*9+3,r/2600+2))+.6*np.abs(noise(ph*23,r/1700))); h=top-2720*np.log1p(r/2600)-g*70*ss(150,900,r)*(1-ss(2600,3900,r)); rim=300; notch=34*noise(ph*2.2,.5)+22*noise(ph*6,3.1); lid=top-2720*np.log1p(rim/2600)+notch; h=np.where(r<rim*1.25,np.minimum(h,lid),h); h=h-ss(rim*.85,rim*.2,r)*120; ho=wall((x0+760,s0-120,fl+1180),(x0+780,s0-60,fl+1180),0,.95,2); H=smax(smax(H,h,60),np.where(np.hypot(x-x0-760,s-s0+120)<700,ho,-3000),40); return H,dict(peak=[x0,-s0,top],band=[0,0],line=fl+1050)
SPEC=dict(
 everest=dict(seed=5,cx=[(50,205,1.4),(36,96,.3),(16,51,2.2)],sl=(.345,.07,.06),bumps=[(520,80,.20),(1480,110,.18),(1010,70,-.12),(2080,70,-.13)],hw=(18,4,3),flank=(1180,760),behind=700,beyond=1000,valley=(140,900),tree=0,treeline=(-9000,-8900),drops=[[1250,240,-1,60]],kick=[[330,6,2.6,4.6,17],[840,-6,3.0,5,19],[1190,4,2.2,4.4,16],[1620,-7,2.6,4.6,18],[1930,6,3.2,5.2,20],[2388,-4,1.7,4.6,17]],roll=[[250,1.4,14],[1010,1.2,14],[688,1.2,17],[732,1.1,16],[1400,1.6,17],[1780,1.5,16],[2170,1.5,17],[2215,1.3,16]],lm=everest,sun=(-100,16),day=(-138,42),night=(-124,40)),
 matterhorn=dict(seed=23,cx=[(84,230,2.4),(34,101,.9),(10,49,1.7)],sl=(.30,.08,.05),bumps=[(700,90,.18),(1820,100,.19),(1240,80,-.10),(2200,70,-.12)],hw=(20,5,4),flank=(640,560),behind=420,beyond=520,valley=(80,520),tree=1.15,treeline=(-300,20),drops=[[900,240,1,46],[1980,250,-1,48]],kick=[[470,-6,2.0,4.4,16],[880,7,2.3,4.6,17],[1300,-6,2.4,4.6,17],[1570,5,1.9,4,15],[2020,-5,2.7,5,19],[2380,6,2.1,4.4,16]],roll=[[240,1.0,13],[285,1,13],[660,1.2,15],[1090,1.3,15],[1140,1.2,15],[1760,1.4,17],[2230,1.1,14]],lm=matter,sun=(-108,15),day=(-142,40),night=(-122,38)),
 fuji=dict(seed=61,cx=[(98,262,.9),(18,88,2.6),(6,45,.4)],sl=(.33,.05,.035),bumps=[(420,120,.12),(1500,140,.12),(2300,90,-.08)],hw=(24,5,3),flank=(380,300),behind=620,beyond=60,valley=(30,160),tree=1.0,treeline=(-360,40),drops=[[1300,300,1,30]],kick=[[410,8,2.2,5,17],[820,-9,2.4,5,18],[1240,0,2.8,5.6,19],[1660,9,2.2,5,17],[2040,-8,2.6,5.2,18],[2400,4,2.2,5,17]],roll=[[230,1.0,14],[560,1.2,16],[610,1.2,16],[1010,1.3,17],[1450,1.3,17],[1500,1.2,16],[1860,1.2,16],[2240,1.2,16]],lm=fuji,sun=(-96,13),day=(-138,40),night=(-124,38)))
def bake(H,d,soft):
    o=np.zeros_like(H); lib.sunvis((H/CELL).astype(np.float32).copy(order='C'),o,N,d[0],-d[2],d[1],soft); return o
def dirv(az,el): a,e=np.radians(az),np.radians(el); return (np.sin(a)*np.cos(e),np.sin(e),-np.cos(a)*np.cos(e))
def make(id):
    t0=time.time(); p=SPEC[id]; o=p['seed']*7.13; out=f'{OUT}/data/{id}'; os.makedirs(out,exist_ok=True)
    w=ss(40,260,S)*(1-ss(2560,2760,S)); cx=w*sum(a*np.sin(S/l+f) for a,l,f in p['cx']); cx=cx-np.interp(0,S,cx)
    a,b,c=p['sl']; sl=a+b*np.sin(S/165+p['seed'])+c*np.sin(S/67+p['seed']*2)+sum(g*np.exp(-((S-m)/q)**2) for m,q,g in p['bumps']); sl=np.maximum(sl,.10)
    sl=sl*ss(6,60,S)+.03*(1-ss(6,60,S)); sl=np.where(S<0,.02,sl); sl=sl*(1-ss(2620,2800,S))+.015*ss(2620,2800,S); B=-np.cumsum(sl)*ds; B-=np.interp(0,S,B)
    h0,h1,h2=p['hw']; hw=h0+h1*np.sin(S/140+p['seed'])+h2*np.sin(S/61); hw=np.where(S<30,16,hw); hw=hw+10*ss(2640,2740,S); cur=np.gradient(np.gradient(cx,ds),ds)
    print(id,'drop %.0f maxslope %.2f minR %.0f'%(B[-1],sl.max(),1/np.abs(cur).max()),end=' | ')
    json.dump(dict(s0=-400,ds=ds,L=L,cx=[round(float(v),2) for v in cx],y=[round(float(v),3) for v in B],w=[round(float(v),2) for v in hw],drops=p['drops'],kick=p['kick'],roll=p['roll']),open(out+'/course.json','w'),separators=(',',':'))
    floor=np.interp(s,S,B,left=0,right=B[-1]); floor=np.where(s<-60,(-60-s)*.42*ss(60,900,-s)+0,floor); floor=np.where(s>3400,B[-1],floor); t=x-np.interp(s,S,cx,left=0,right=0); at=np.abs(t)
    wx=x+260*fbm(x/1700+o,z/1700,4); wz=z+260*fbm(x/1700+40+o,z/1700+9,4); R=np.clip((ridged(wx/3300+3.1+o,wz/3300+1.7,7)-.13)/.68,0,1); R2=ridged(wx/1150+13+o,wz/1150+5,6)
    fk=1-ss(2700,3300,s); A=fk*(ss(70,1500,at)*p['flank'][0]+ss(1200,3400,at)*p['flank'][1])+ss(4000,6200,s)*p['beyond']; vl=ss(2850,3300,s)*(1-ss(3900,4700,s)); A=A+vl*(p['valley'][0]+ss(900,4200,np.abs(x))*p['valley'][1])+ss(400,1800,-s)*p['behind']
    R=R+.10*fbm(x/520+7,z/520,4)*R; h=floor+A*(.70*R**1.3+.30*R2*R**.5)
    for m,q,sd,dep in p['drops']: h=h-np.exp(-((s-m)/q)**2)*ss(45,420,t*sd)*dep*4
    h=h+ss(30,220,at)*fk*fbm(x/160,z/160,5)*26; h32=(h/CELL).astype(np.float32).copy(order='C'); flow=np.zeros_like(h32); hard=np.maximum(ss(40,260,at)*fk+(1-fk),.02).astype(np.float32).copy(order='C')
    lib.thermal(h32,N,1.25,20); hh=h32.copy(); lib.erode(h32,flow,hard,N,900000); h32=np.clip(h32,hh-9,hh+4).astype(np.float32); m=cv2.medianBlur(h32,3); h32=np.where(np.abs(h32-m)>1.2,m,h32).astype(np.float32).copy(order='C'); lib.thermal(h32,N,1.12,30); H=h32*CELL
    H=H*.55+cv2.GaussianBlur(H,(0,0),1.0)*.45; fl=ss(3050,3300,s)*(1-ss(3900,4300,s))*(1-ss(500,1500,np.abs(x+300))); H=H*(1-fl*.85)+(B[-1]-6)*fl*.85; H2,site=p['lm'](H,float(B[-1])); g=ss(3300,3900,s); H=H*(1-g)+H2*g
    bank=np.maximum(at-np.interp(s,S,hw),0); prof=floor+np.where(s>-60,1,0)*(bank*.16*(1-np.exp(-bank/30)))
    for m,q,sd,dep in p['drops']: prof=prof-np.exp(-((s-m)/q)**2)*ss(24,160,t*sd)*dep
    k=(1-ss(45,150,at))*np.where((s>-160),1,0)*ss(-160,-70,s)*(1-ss(3050,3350,s)); H=(H*(1-k)+prof*k).astype(np.float32); mn,mx=float(H.min()),float(H.max())
    q=np.round((H-mn)/(mx-mn)*65535).astype(np.uint16); png=np.zeros((N,N,3),np.uint8); png[...,2]=q>>8; png[...,1]=q&255
    cs=np.arange(0,2700,12.); cxs=np.interp(cs,S,cx); J=((Z0+cs)/CELL).astype(int); I=((cxs-X0)/CELL).astype(int); best={}; V=[]
    for m,soft in(('sun',.03),('day',.02),('night',.03)):
        az,el=p[m]; c=[]
        for da in(0,-14,14,-28,28,42):
            for de in(0,4): v_=bake(H,dirv(az+da,el+de),soft); lit=float((v_[J,I]>.5).mean()); c.append((lit-abs(da)*.004-de*.012 if lit<.86 else .9-abs(da)*.004-de*.012,az+da,el+de,lit,v_))
        c.sort(key=lambda q:-q[0]); best[m]=(c[0][1],c[0][2]); V.append(c[0][4]); print(m,best[m],'%.2f'%c[0][3],end=' ')
    lt=(np.stack([V[2],V[1],V[0]],-1)*255).astype(np.uint8); ao=np.zeros_like(H); lib.ambient((H/CELL).astype(np.float32).copy(order='C'),ao,N); fw=np.clip(np.log1p(cv2.GaussianBlur(flow,(0,0),.8))/5,0,1)
    gy,gx=np.gradient(H,CELL); slope=np.hypot(gx,gy); tr=(1-ss(.62,.95,slope))*(1-ss(p['treeline'][0],p['treeline'][1],H))*ss(.25,.5,fbm(x/330+o,z/330,4)*.8+.55)*p['tree']; tr=tr*(1-k*ss(0,1,(60-at)/30)); tr*=1-.8*ss(2950,3150,s)*(1-ss(4000,4300,s))*(1-ss(900,1500,np.abs(x+300)))
    cv2.imwrite(out+'/height.png',png,[cv2.IMWRITE_PNG_COMPRESSION,9]); cv2.imwrite(out+'/light.jpg',lt,[cv2.IMWRITE_JPEG_QUALITY,90]); cv2.imwrite(out+'/mask.jpg',(np.clip(np.stack([tr,fw,ao],-1),0,1)*255).astype(np.uint8),[cv2.IMWRITE_JPEG_QUALITY,88])
    json.dump(dict(n=N,cell=CELL,x0=X0,z0=Z0,min=mn,max=mx,dir={m:[round(float(v),4) for v in dirv(*best[m])] for m in best},site=site),open(out+'/terrain.json','w'))
    print('| %.0fs'%(time.time()-t0),[os.path.getsize(out+'/'+f)//1024 for f in('height.png','light.jpg','mask.jpg')],'range %.0f %.0f'%(mn,mx)); return H
if __name__=='__main__':
    for id in sys.argv[1:] or SPEC: make(id)
