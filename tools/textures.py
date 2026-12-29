"""Surface textures: eleven CC0 normal maps from normals/ and one drawn ski-track layer, packed into game/data/surf.jpg."""
import os; os.chdir(os.path.dirname(os.path.abspath(__file__)))
OUT = os.environ.get('OUT', '../game')  # set OUT to write somewhere else and leave the game alone
import cv2, numpy as np
from PIL import Image
S=512; src=[10,2,6,1,5,4,11,21,14,28,26]
k=np.fft.fftfreq(S)*2*np.pi; KX,KY=np.meshgrid(k,k); D=KX**2+KY**2; D[0,0]=1
def poisson(gx,gy): # height from gradient, periodic
    F=(-1j*KX*np.fft.fft2(gx)-1j*KY*np.fft.fft2(gy))/D; F[0,0]=0; return np.real(np.fft.ifft2(F))
def curl(gx,gy): return np.abs((np.roll(gx,-1,0)-np.roll(gx,1,0))-(np.roll(gy,-1,1)-np.roll(gy,1,1))).mean()
def norm(h,lo=1,hi=99):
    a,b=np.percentile(h,[lo,hi]); return np.clip((h-a)/(b-a+1e-9),0,1)
def tile(g):
    B=96; t=np.clip(np.minimum(np.arange(S),S-1-np.arange(S))/B,0,1); w=t*t*(3-2*t)
    for ax in (1,0):
        W=w[None,:] if ax else w[:,None]; g=(g*W+np.roll(g,S//2,ax)*(1-W))/np.sqrt(W*W+(1-W)**2)
    return g
out=[]
for i in src:
    a=cv2.imread(f'normals/{i:02d}.webp')[...,::-1]; a=cv2.resize(a,(S,S),interpolation=cv2.INTER_AREA).astype(np.float64)/127.5-1
    a=a[::-1] # row 0 = v 0
    nz=np.maximum(a[...,2],.25); gx=-a[...,0]/nz; gy=-a[...,1]/nz; gx-=gx.mean(); gy-=gy.mean()
    c1,c2=curl(gx,gy),curl(gx,-gy)
    if c2<c1: gy=-gy
    gx=tile(gx); gy=tile(gy)
    h=norm(poisson(gx,gy)); e=max(np.abs(gx[:,0]-gx[:,-1]).mean(),np.abs(gx[0]-gx[-1]).mean()); inn=np.abs(gx[:,1:]-gx[:,:-1]).mean()
    sc=np.percentile(np.hypot(gx,gy),90); g=.62/sc; gx*=g; gy*=g; print(i,'curl %.3f %.3f'%(c1,c2),'seam %.3f inner %.3f'%(e,inn),'slope90 %.2f'%sc)
    l=np.sqrt(gx*gx+gy*gy+1); out.append(np.dstack([-gx/l,-gy/l,h*2-1]))
# ski tracks: pairs of carved arcs along v, tileable
r=np.random.default_rng(7); H=np.zeros((S,S)); yy=np.arange(S)/S; X=np.arange(S)
for n in range(17):
    x0=r.uniform(0,S); A=r.uniform(4,46); f=r.integers(1,3); p=r.uniform(0,6.28); gap=r.uniform(9,17); w=r.uniform(1.6,2.9); dep=r.uniform(.35,1)
    c=x0+A*np.sin(2*np.pi*f*yy+p)+A*.25*np.sin(2*np.pi*(f+1)*yy+p*2); slip=1+1.6*np.abs(np.sin(2*np.pi*f*yy+p))*A/46
    for sd in(-.5,.5):
        d=(X[None]-(c+sd*gap)[:,None]+S/2)%S-S/2; ww=(w*slip)[:,None]; g=np.exp(-(d/ww)**2); rim=np.exp(-((np.abs(d)-ww*1.9)/(ww*.7))**2)*.42
        H=H*(1-g*.75)-g*dep+rim*dep
H+=np.real(np.fft.ifft2(np.fft.fft2(r.standard_normal((S,S)))*np.exp(-D*.7)))*.18
H=np.real(np.fft.ifft2(np.fft.fft2(H)*np.exp(-D*.55)))
gx=(np.roll(H,-1,1)-np.roll(H,1,1))/2; gy=(np.roll(H,-1,0)-np.roll(H,1,0))/2; sc=np.percentile(np.hypot(gx,gy),95); gx*=.62/sc; gy*=.62/sc; l=np.sqrt(gx*gx+gy*gy+1); out.append(np.dstack([-gx/l,-gy/l,norm(H,.5,99.5)*2-1]))
os.makedirs(OUT+'/data',exist_ok=True); A=np.clip((np.concatenate(out)+1)*127.5+.5,0,255).astype(np.uint8); Image.fromarray(A).save(OUT+'/data/surf.jpg',quality=84,subsampling=0); print(A.shape)
