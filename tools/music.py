"""All four pieces of music, synthesised from scratch: plucks, flute, strings, pads, drums. Needs ffmpeg for the mp3 step."""
import os; os.chdir(os.path.dirname(os.path.abspath(__file__)))
OUT = os.environ.get('OUT', '../game')  # set OUT to write somewhere else and leave the game alone
import numpy as np, subprocess, sys
from scipy.signal import lfilter, butter, sosfilt, fftconvolve
SR=44100; rng=np.random.default_rng(5)
mtof=lambda m:440*2**((m-69)/12)
def env(n,a,d,s,r,hold):
    t=np.arange(n)/SR; e=np.minimum(t/max(a,1e-4),1); e*=np.where(t<a,1,s+(1-s)*np.exp(-(t-a)/max(d,1e-4))); return e*np.where(t>hold,np.exp(-(t-hold)/max(r,1e-4)),1)
def lp(x,f,o=2): return sosfilt(butter(o,min(f,20000)/(SR/2),output='sos'),x)
def hp(x,f,o=2): return sosfilt(butter(o,f/(SR/2),'high',output='sos'),x)
def bp(x,a,b): return sosfilt(butter(2,[a/(SR/2),b/(SR/2)],'band',output='sos'),x)
def pluck(m,dur,bright=.5,body=1.):  # Karplus-Strong, stretched
    f=mtof(m); n=int(SR*dur); P=SR/f-.5; N=int(P); fr=P-N; b=rng.uniform(-1,1,N); b=lfilter([1-.75*(1-bright),],[1,-.75*(1-bright)],b); b-=b.mean()
    x=np.zeros(n); x[:N]=b; g=.996**(220/max(f,80)) ; g=min(.9995,.994+.004*min(1,440/f)); a=np.zeros(N+3); a[0]=1; a[N]=-g*.5*(1-fr); a[N+1]=-g*.5; a[N+2]=-g*.5*fr; y=lfilter([1],a,x); y=y/(np.abs(y).max()+1e-9); e=np.ones(n); r=min(n,int(.06*SR)); e[-r:]=np.linspace(1,0,r); return y*e
def saws(m,n,det=(-.09,-.04,0,.05,.1),ph=None):
    t=np.arange(n)/SR; s=0
    for d in det: f=mtof(m+d); p=rng.random(); s=s+(2*((t*f+p)%1)-1)
    return s/len(det)
def pad(notes,dur,cut=1400,a=.9,r=1.4):
    n=int(SR*(dur+r*3)); L=sum(saws(m,n) for m in notes); R=sum(saws(m,n) for m in notes); e=env(n,a,9,1,r,dur); out=[]
    for x in(L,R): x=lp(x,cut,2); t=np.arange(n)/SR; out.append(x*e*(1+.06*np.sin(t*5.1)))
    return np.array(out)/len(notes)
def strings(m,dur,cut=2600,a=.12,r=.35,vib=.12):
    n=int(SR*(dur+r*4)); t=np.arange(n)/SR; v=vib*np.minimum(t/.5,1)*np.sin(2*np.pi*5.4*t); ph=np.cumsum(mtof(m+v))/SR; s=sum(2*((ph*k+q)%1)-1 for k,q in((1,.1),(1.003,.4),(.997,.7)))/3; s=lp(s,cut)+.3*bp(s,900,1500); return s*env(n,a,6,.85,r,dur)
def flute(m,dur,a=.07,gl=0,br=.10):
    n=int(SR*(dur+.5)); t=np.arange(n)/SR; v=.16*np.clip((t-.25)/.5,0,1)*np.sin(2*np.pi*5.1*t)+gl*np.exp(-t/.05); ph=2*np.pi*np.cumsum(mtof(m+v))/SR; s=np.sin(ph)+.32*np.sin(2*ph+.3)+.12*np.sin(3*ph)+.04*np.sin(4*ph); nz=bp(rng.normal(0,1,n),mtof(m)*.9,mtof(m)*2.4)*br*(1+3*np.exp(-t/.04)); return (s*.6+nz)*env(n,a,4,.8,.12,dur)
def bell(m,dur): n=int(SR*dur); t=np.arange(n)/SR; f=mtof(m); return sum(a*np.sin(2*np.pi*f*k*t)*np.exp(-t*d) for k,a,d in((1,1,2.2),(2.01,.5,3.5),(3.02,.22,5),(5.4,.12,8)))*np.minimum(t/.002,1)
def bass(m,dur,cut=420,sub=.8): n=int(SR*(dur+.12)); t=np.arange(n)/SR; s=lp(saws(m,n,(-.03,.03)),cut)+sub*np.sin(2*np.pi*mtof(m)*t); return s*env(n,.006,.5,.75,.05,dur)
def kick(p=50,d=.32,cl=.5): n=int(SR*.6); t=np.arange(n)/SR; ph=2*np.pi*(p*t+ (110*.035)*(1-np.exp(-t/.035))); return np.sin(ph)*np.exp(-t/d*2.2)+cl*hp(rng.normal(0,1,n),2500)*np.exp(-t/.006)*.4
def drum(p=72,d=.55): n=int(SR*1.2); t=np.arange(n)/SR; ph=2*np.pi*(p*t+p*.6*.06*(1-np.exp(-t/.06))); return np.sin(ph)*np.exp(-t/d*1.6)+.5*np.sin(ph*1.59)*np.exp(-t/.14)+.35*lp(rng.normal(0,1,n),900)*np.exp(-t/.03)
def snare(): n=int(SR*.4); t=np.arange(n)/SR; return .7*hp(rng.normal(0,1,n),1300)*np.exp(-t/.075)+.5*np.sin(2*np.pi*190*t)*np.exp(-t/.05)
def clap(): n=int(SR*.35); t=np.arange(n)/SR; e=sum(np.where(t>o,np.exp(-(t-o)/.012),0) for o in(0,.011,.023))+np.exp(-t/.09)*.6; return bp(rng.normal(0,1,n),800,4200)*e
def hat(d=.03): n=int(SR*(d*6+.02)); t=np.arange(n)/SR; return hp(rng.normal(0,1,n),7500)*np.exp(-t/d)
def shaker(): n=int(SR*.12); t=np.arange(n)/SR; return bp(rng.normal(0,1,n),4500,11000)*np.sin(np.pi*np.clip(t/.09,0,1))**2
class Mix:
    def __init__(s,bpm,bars): s.b=60/bpm; s.n=int(round(bars*4*s.b*SR)); s.dry=np.zeros((2,s.n)); s.wet=np.zeros((2,s.n)); s.duck=np.ones(s.n)
    def add(s,x,beat,g=.5,pan=0,rv=.2,bus=None):
        x=np.atleast_2d(x); x=np.vstack([x[0],x[-1]])*np.array([[np.cos((pan+1)*np.pi/4)],[np.sin((pan+1)*np.pi/4)]])*g*1.414
        i=int(beat*s.b*SR); idx=(i+np.arange(x.shape[1]))%s.n
        for c in(0,1): np.add.at(s.dry[c],idx,x[c]); np.add.at(s.wet[c],idx,x[c]*rv)
    def side(s,beats,depth=.55,rel=.16):
        d=np.ones(s.n); t=np.arange(int(rel*4*SR))/SR; e=1-depth*np.exp(-t/rel)
        for b in beats: i=int(b*s.b*SR); idx=(i+np.arange(len(e)))%s.n; d[idx]=np.minimum(d[idx],e)
        s.dry*=d; s.wet*=d
    def out(s,name,rt=2.6,wet=.9,gain=1.):
        n=int(SR*rt*1.4); t=np.arange(n)/SR; ir=np.array([lp(hp(rng.normal(0,1,n),180),6500)*np.exp(-t*6.9/rt)*np.minimum(t/.02,1) for _ in(0,1)]); ir/=np.sqrt((ir**2).sum(1,keepdims=True))
        w=np.array([fftconvolve(np.concatenate([s.wet[c],s.wet[c]]),ir[c])[s.n:2*s.n] for c in(0,1)]); m=s.dry+w*wet
        m=np.array([hp(np.concatenate([m[c],m[c]]),28)[s.n:] for c in(0,1)]); m/=np.sqrt((m**2).mean())*1/.135; m=np.tanh(m*1.15*gain)*.86
        pre=int(.25*SR); post=int(.6*SR); f=np.concatenate([m[:,-pre:],m,m[:,:post]],1); print(name,'loop %.4f s'%(s.n/SR),'peak %.2f rms %.3f'%(np.abs(m).max(),np.sqrt((m**2).mean())))
        raw=(np.clip(f.T,-1,1)*32767).astype('<i2').tobytes(); subprocess.run(['ffmpeg','-y','-loglevel','error','-f','s16le','-ar',str(SR),'-ac','2','-i','-','-c:a','libmp3lame','-b:a','128k',f'{OUT}/music/{name}.mp3'],input=raw,check=True); return s.n/SR
LEN={}; os.makedirs(OUT+'/music',exist_ok=True)
# ---- lobby: slow river song. D minor pentatonic with a raised sixth, plucks, bamboo flute, low drum
def lobby():
    M=Mix(76,24); ch=[[50,57,62,65],[46,53,58,65],[48,55,60,64],[50,57,62,69],[43,50,58,62],[46,53,60,65],[48,55,62,64],[45,52,57,62]]
    for b in range(24):
        c=ch[b%8]; M.add(pad([c[0]+12,c[1],c[2],c[3]],4*M.b*.98,900+300*np.sin(b/24*6.28),1.2,1.2),b*4,.20,0,.7); M.add(bass(c[0]-12,3.4*M.b,240,1.),b*4,.20,0,.1)
        ar=[c[0]+12,c[1]+12,c[2]+12,c[3]+12,c[2]+12,c[1]+12]; 
        for k,(o,i) in enumerate([(0,0),(.5,1),(1,2),(1.5,3),(2.25,2),(3,1),(3.5,2)]): M.add(pluck(ar[i],2.6,.42),b*4+o+rng.normal(0,.008),.20*(1 if k%3==0 else .72),-.35+.12*i,.55)
    mel=[(4,1.5,74),(5.5,.5,72),(6,1,69),(7,1,72),(8,3,74),(12,1,77),(13,1,76),(14,1.5,74),(15.5,.5,72),(16,2.5,69),(19,1,67),(20,1,69),(21,1,72),(22,2,74),(24,3.5,69),(32,1.5,81),(33.5,.5,79),(34,1,77),(35,1,79),(36,3,76),(40,1,74),(41,1,77),(42,2,76),(44,1,74),(45,1,72),(46,2,74),(48,3.5,69),(56,1.5,74),(57.5,.5,76),(58,1,77),(59,1,79),(60,3,81),(64,1,79),(65,1,77),(66,1.5,76),(67.5,.5,74),(68,3,72),(72,1,69),(73,1,72),(74,2,74),(76,1,72),(77,1,69),(78,2,67),(80,4,69),(88,2,74),(90,1,72),(91,1,69),(92,3,74)]
    for b,d,m in mel: M.add(flute(m,d*M.b*.94,.06,-.6 if rng.random()<.5 else 0),b,.17,.18,.9)
    for b in range(8,24):
        for o,g,p in((0,.5,62),(2.5,.26,62),(3,.34,78)): M.add(drum(p,.5),b*4+o,g*.55,-.1,.35)
        for o in np.arange(0,4,.5): M.add(shaker(),b*4+o,.045*(1.3 if o%1 else .8),.4,.2)
    for b in(0,8,16): M.add(bell(86,4),b*4,.06,.5,1); M.add(bell(81,4),b*4+2,.04,-.5,1)
    LEN['lobby']=M.out('lobby',3.2,1.)
def sun():
    M=Mix(100,32); ch=[[48,55,64,67],[43,55,62,71],[45,57,64,72],[41,53,60,69]]*2; ch[6]=[50,57,65,69]; ch[7]=[43,55,60,65]
    for b in range(32):
        c=ch[b%8]; hi=b>=8; M.add(pad([c[0]+12,c[1],c[2],c[3]],4*M.b,1100+1700*(b%16)/16,.4,.9),b*4,.18,0,.6)
        for o in(0,1.5,2.5): M.add(bass(c[0]-12,.9*M.b,360),b*4+o,.24,0,.05)
        seq=[c[1]+12,c[2]+12,c[3]+12,c[2]+12,c[3]+12,c[2]+24,c[3]+12,c[2]+12]
        for i,m in enumerate(seq): M.add(pluck(m,1.6,.6),b*4+i*.5,.19*(1.2 if i%4==0 else .8),(-1)**i*.35,.4)
        if hi:
            for o in(0,2): M.add(kick(48,.3,.4),b*4+o,.55,0,.05)
            M.add(kick(48,.3,.3),b*4+2.75,.32,0,.05)
            for o in(1,3): M.add(clap(),b*4+o,.20,.05,.4)
            for o in np.arange(0,4,.5): M.add(shaker(),b*4+o,.10*(1.3 if o%1 else .7),.35,.1)
        if b>=16 and b%8<7:
            for o in(0,.75,1.5,2.5,3.25): M.add(drum(96,.3),b*4+o,.16,-.3,.3)
    mel=[(0,1.5,76),(1.5,.5,79),(2,2,84),(4,1.5,83),(5.5,.5,81),(6,2,79),(8,1,76),(9,1,79),(10,1.5,81),(11.5,.5,79),(12,3,76),(16,1.5,76),(17.5,.5,79),(18,2,84),(20,1.5,86),(21.5,.5,84),(22,2,83),(24,1,81),(25,1,84),(26,2,81),(28,3.4,79)]
    for r in(8,24):
        for b,d,m in mel: M.add(strings(m,d*M.b*.95),r*4+b,.12,.12,.7); M.add(flute(m,d*M.b*.9),r*4+b,.10,-.2,.7)
    for r in(16,):
        for b,d,m in mel: M.add(strings(m-12,d*M.b*.95,1800),r*4+b,.12,-.15,.7)
    M.side([b*4+o for b in range(8,32) for o in(0,2)],.35,.13); LEN['sun']=M.out('sun',2.4,.8)
def day():
    M=Mix(126,40); ch=[[45,57,60,64],[41,53,60,65],[48,55,60,64],[43,55,59,62]]
    for b in range(40):
        c=ch[(b//2)%4] if b<32 else ch[b%4]; dr=8<=b<36; M.add(pad([c[1],c[2],c[3],c[3]+7 if False else c[2]+12],4*M.b,700+2600*((b%16)/16)**1.5,.05,.5),b*4,.20,0,.4)
        ar=[c[1]+12,c[2]+12,c[3]+12,c[1]+24,c[3]+12,c[2]+12,c[3]+12,c[2]+24]
        if b>=4:
            for i in range(16): n=int(SR*.22); x=lp(saws(ar[i%8],n,(-.06,.06)),1200+2600*(.5+.5*np.sin(b/6+i*.4)))*env(n,.003,.07,.1,.03,.1); M.add(x,b*4+i*.25,.17,(-1)**i*.4,.35)
        for i,o in enumerate((0,.75,1.5,2.5,3,3.5)): M.add(bass(c[0]-12+(12 if i in(2,5) else 0),.42*M.b,520),b*4+o,.27,0,.02)
        if dr:
            for o in range(4): M.add(kick(50,.26,.6),b*4+o,.62,0,.02); M.add(hat(.045),b*4+o+.5,.16,.2,.05)
            for o in(1,3): M.add(clap(),b*4+o,.28,0,.25); M.add(snare(),b*4+o,.14,0,.15)
            for i in range(16): M.add(hat(.014),b*4+i*.25,.06*(1.3 if i%4==2 else .8),-.25,.04)
        if b%8==7:
            for i in range(8): M.add(snare(),b*4+2+i*.25,.05+.022*i,0,.2)
    mel=[(0,.75,76),(.75,.75,79),(1.5,1.5,81),(3.5,.5,79),(4,1.5,76),(6,1,74),(7,1,72),(8,.75,76),(8.75,.75,79),(9.5,1.5,84),(11.5,.5,83),(12,2,79),(14,2,74),(16,.75,76),(16.75,.75,79),(17.5,1.5,81),(19.5,.5,84),(20,1.5,86),(22,1,84),(23,1,81),(24,1,79),(25,1,81),(26,1,84),(27,1,83),(28,3.5,81)]
    for r in(16,24,32):
        for b,d,m in mel:
            if r*4+b<160: M.add(strings(m,d*M.b*.9,4200,.02,.12,.08),r*4+b,.13,.1,.5); M.add(bell(m+12,1.2),r*4+b,.05,-.3,.6)
    M.side([b*4+o for b in range(8,36) for o in range(4)],.5,.10); LEN['day']=M.out('day',1.8,.7,1.05)
def night():
    M=Mix(92,28); ch=[[45,57,60,67],[41,53,60,67],[50,57,62,65],[40,52,59,62]]
    for b in range(28):
        c=ch[b%4]; M.add(pad([c[0]+12,c[1],c[2],c[3],c[2]+12],4*M.b,520+520*np.sin(b/28*6.28*2)**2,.8,1.2),b*4,.24,0,.8)
        for o,d in((0,1.2),(1.5,.4),(2.5,1.2)): M.add(bass(c[0]-12,d*M.b,300,1.),b*4+o,.27,0,.05)
        for i,o in enumerate((0,.75,1.5,2.25,3,3.5)): M.add(bell([c[2],c[3],c[2]+12,c[3],c[1]+12,c[2]+12][i]+12,2.2),b*4+o,.085,(-1)**i*.5,.9)
        if b>=4:
            M.add(kick(46,.42,.35),b*4,.60,0,.08); M.add(kick(46,.42,.3),b*4+1.75,.36,0,.08); M.add(snare(),b*4+2,.30,0,.55); M.add(clap(),b*4+2,.16,0,.6)
            for i in range(8): M.add(hat(.02 if i%2==0 else .035),b*4+i*.5,.075,.25,.12)
            if b%2: M.add(hat(.02),b*4+3.75,.06,-.3,.1); M.add(drum(84,.3),b*4+3.5,.14,-.4,.4)
    mel=[(0,2.5,76),(3,1,74),(4,2.5,72),(7,1,69),(8,2,74),(10,1,77),(11,1,76),(12,3.5,71),(16,2.5,76),(19,1,79),(20,2.5,81),(23,1,79),(24,1.5,77),(25.5,1.5,76),(27,1,74),(28,3.5,76)]
    for r in(8,18):
        for b,d,m in mel: M.add(flute(m,d*M.b*.95,.09,-.4,.14),r*4+b,.17,.1,1.); 
    for b,d,m in mel: M.add(strings(m-12,d*M.b,1500,.3,.5),18*4+b,.10,-.2,.8)
    M.side([b*4 for b in range(4,28)]+[b*4+1.75 for b in range(4,28)],.35,.14); LEN['night']=M.out('night',3.,.95)
for f in(lobby,sun,day,night): f()
import json; json.dump(LEN,open(OUT+'/music/loops.json','w'))
