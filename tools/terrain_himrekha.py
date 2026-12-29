"""The first mountain, Himrekha: shape, erosion, the piste, and the light and shade baked for each time of day."""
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
# ---- course table, every 4 m from s=-400 to 3400
L=2800.; ds=4.; S=np.arange(-400,3400+ds,ds)
w=ss(40,260,S)*(1-ss(2560,2760,S))
cx=w*(62*np.sin(S/205+.5)+30*np.sin(S/88+2.1)+14*np.sin(S/47+.7)); cx=cx-np.interp(0,S,cx)
sl=.31+.075*np.sin(S/165+4.4)+.055*np.sin(S/67+1.2)+.16*np.exp(-((S-620)/90)**2)+.18*np.exp(-((S-1720)/110)**2)-.10*np.exp(-((S-1180)/80)**2)-.12*np.exp(-((S-2130)/70)**2)
sl=sl*ss(6,60,S)+.03*(1-ss(6,60,S)); sl=np.where(S<0,.02,sl); sl=sl*(1-ss(2620,2800,S))+.015*ss(2620,2800,S)
B=-np.cumsum(sl)*ds; B-=np.interp(0,S,B)
hw=19+5*np.sin(S/140+1)+4*np.sin(S/61); hw=np.where(S<30,16,hw); hw=hw+10*ss(2640,2740,S)
cur=np.gradient(np.gradient(cx,ds),ds)
print('drop',B[-1],'max slope',sl.max(),'minR',1/np.abs(cur).max())
os.makedirs(OUT+'/data',exist_ok=True); json.dump(dict(s0=-400,ds=ds,L=L,cx=[round(float(v),2) for v in cx],y=[round(float(v),3) for v in B],w=[round(float(v),2) for v in hw]),open(OUT+'/data/course.json','w'),separators=(',',':'))
# ---- terrain
ii=np.arange(N); X=X0+ii*CELL; Zs=Z0-ii*CELL; x,z=np.meshgrid(X,Zs); s=-z
floor=np.interp(s,S,B,left=0,right=B[-1]); 
floor=np.where(s<-60,(-60-s)*.42*ss(60,900,-s)+0,floor)
floor=np.where(s>3400,B[-1],floor)
c=np.interp(s,S,cx,left=0,right=0); t=x-c; at=np.abs(t)
wx=x+260*fbm(x/1700,z/1700,4); wz=z+260*fbm(x/1700+40,z/1700+9,4)
R=ridged(wx/3300+3.1,wz/3300+1.7,7); R2=ridged(wx/1150+13,wz/1150+5,6)
R=np.clip((R-.13)/.68,0,1.0); 
inflank=(1-ss(2700,3300,s))
A=inflank*(ss(70,1500,at)*760+ss(1200,3400,at)*620)
beyond=ss(4000,6200,s); A=A+beyond*1650
valley=ss(2850,3300,s)*(1-ss(3900,4700,s)); A=A+valley*(90+ss(900,4200,np.abs(x))*650)
A=A+ss(400,1800,-s)*500
R=R+.10*fbm(x/520+7,z/520,4)*R
h=floor+A*(.70*R**1.3+.30*R2*R**.5)
# the side drops away in two stretches so the view opens
drop=np.exp(-((s-1000)/260)**2)*ss(45,420,t)*190+np.exp(-((s-2050)/240)**2)*ss(45,420,-t)*170
h=h-drop
h=h+ss(30,220,at)*inflank*fbm(x/160,z/160,5)*26
h32=(h/CELL).astype(np.float32).copy(order='C'); flow=np.zeros_like(h32)
hard=(ss(40,260,at)*inflank+(1-inflank)).astype(np.float32).copy(order='C'); hard=np.maximum(hard,.02).astype(np.float32)
lib.thermal(h32,N,1.25,20)
h0=h32.copy(); lib.erode(h32,flow,hard,N,1100000)
h32=np.clip(h32,h0-9,h0+4).astype(np.float32); m=cv2.medianBlur(h32,3); h32=np.where(np.abs(h32-m)>1.2,m,h32).astype(np.float32).copy(order='C')
lib.thermal(h32,N,1.12,40)
H=h32*CELL
# snow fills the small stuff: light blur, less on steep
Hb=cv2.GaussianBlur(H,(0,0),1.0); H=H*.55+Hb*.45
# valley floor: flat lake & village shelf
fl=ss(3050,3300,s)*(1-ss(3900,4300,s))*(1-ss(500,1500,np.abs(x+300))); H=H*(1-fl*.85)+(B[-1]-6)*fl*.85
# corridor
bank=np.maximum(at-np.interp(s,S,hw),0)
prof=floor+np.where(s>-60,1,0)*(bank*.16*(1-np.exp(-bank/30))) - np.exp(-((s-1000)/260)**2)*ss(24,160,t)*46 - np.exp(-((s-2050)/240)**2)*ss(24,160,-t)*42
k=(1-ss(45,150,at))*np.where((s>-160),1,0)*ss(-160,-70,s)*(1-ss(3050,3350,s))
H=H*(1-k)+prof*k
H=H.astype(np.float32)
mn,mx=float(H.min()),float(H.max()); print('range',mn,mx)
q=np.round((H-mn)/(mx-mn)*65535).astype(np.uint16)
png=np.zeros((N,N,3),np.uint8); png[...,2]=q>>8; png[...,1]=q&255
# ---- light bakes. directions are toward the sun, world x,y,z
def bake(d,soft):
    o=np.zeros_like(H); lib.sunvis((H/CELL).astype(np.float32).copy(order='C'),o,N,d[0],-d[2],d[1],soft); return o
def dirv(az,el): # az degrees from -z (down the run) towards +x
    a,e=np.radians(az),np.radians(el); return (np.sin(a)*np.cos(e),np.sin(e),-np.cos(a)*np.cos(e))
best=json.loads(sys.argv[1]) if len(sys.argv)>1 else dict(sun=[-70,13],day=[-112,38],night=[-60,33])
cs=np.arange(0,2800,12.); cxs=np.interp(cs,S,cx)
def along(o): 
    j=((Z0+cs)/CELL).astype(int); i=((cxs-X0)/CELL).astype(int); return o[j,i]
if '--scan' in sys.argv:
    for el in (10,13,16):
        for az in range(-90,91,15): print(el,az,round(float((along(bake(dirv(az,el),.05))>.5).mean()),2),end=' | ')
        print()
V=[bake(dirv(*best[m]),{'sun':.03,'day':.02,'night':.03}[m]) for m in('sun','day','night')]
print('lit share on course',[round(float((along(v)>.5).mean()),2) for v in V])
lt=np.stack([V[2],V[1],V[0]],-1); lt=(lt*255).astype(np.uint8) # BGR order: R=sun G=day B=night
ao=np.zeros_like(H); lib.ambient((H/CELL).astype(np.float32).copy(order='C'),ao,N)
fl=np.clip(np.log1p(cv2.GaussianBlur(flow,(0,0),.8))/5,0,1)
gy,gx=np.gradient(H,CELL); slope=np.hypot(gx,gy)
tree=(1-ss(.62,.95,slope))*(1-ss(-330,-60,H))*ss(.25,.5,fbm(x/330,z/330,4)*.8+.55)
tree=tree*(1-k*ss(0,1,(60-at)/30))
tree*=1-.8*ss(2950,3150,s)*(1-ss(4000,4300,s))*(1-ss(900,1500,np.abs(x+300)))
mk=np.stack([tree,fl,ao],-1); mk=(np.clip(mk,0,1)*255).astype(np.uint8) # R=ao G=flow B=trees
os.makedirs(OUT+'/data',exist_ok=True)
cv2.imwrite(OUT+'/data/height.png',png); cv2.imwrite(OUT+'/data/light.jpg',lt,[cv2.IMWRITE_JPEG_QUALITY,92]); cv2.imwrite(OUT+'/data/mask.jpg',mk,[cv2.IMWRITE_JPEG_QUALITY,90])
json.dump(dict(n=N,cell=CELL,x0=X0,z0=Z0,min=mn,max=mx,dir={m:[round(float(v),4) for v in dirv(*best[m])] for m in best}),open(OUT+'/data/terrain.json','w'))
