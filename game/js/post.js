// The picture: contact shadows, reflections on wet snow, lit fog, bloom, lens and shutter, exposure and grade.
import * as THREE from 'three';
import { FullScreenQuad } from 'three/addons/postprocessing/Pass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { COMMON, U } from './world.js';
import { course, centre, ground } from './terrain.js';
const v = x => ({ value: x }), N3 = (a, b, c) => new THREE.Vector3(a, b, c);
// shutter strength and the longest streak allowed (share of the screen)
export const BLURS = { off: ['Off', 0, 0], soft: ['Soft', .6, .03], cine: ['Cinematic', 1.0, .05], max: ['Extreme', 2.1, .11] };
// lift / gamma / gain per channel, shadow and highlight tint, contrast, saturation, vibrance, ink (0 colour, 1 ink with red kept), vignette, grain, halation
export const GRADES = {
  auto: { name: 'Cinematic', note: 'Changes with the time of day', sw: ['#24425c', '#e9a55c'], auto: 1, con: .38, sat: 1.06, vib: .18, vig: .24, gr: .018, hal: .10 },
  natural: { name: 'Natural', note: 'Closest to the eye', sw: ['#5f7f94', '#eef1ef'], con: .06, sat: 1, vib: .05, vig: .08, gr: .006, hal: 0 },
  golden: { name: 'Golden film', note: 'Warm stock, soft blacks', sw: ['#5a3a2a', '#ffd08a'], lift: [.040, .026, .018], gam: [1.03, 1.0, .97], gain: [1.03, .995, .945], sh: [1.03, .98, .97], hi: [1.03, 1.0, .945], con: .22, sat: 1.05, vib: .15, vig: .30, gr: .034, hal: .26 },
  glacier: { name: 'Glacier', note: 'Cold, clean and sharp', sw: ['#0f3f5c', '#d9f3fb'], lift: [0, .006, .018], gam: [.95, 1.0, 1.05], gain: [.94, 1.0, 1.06], sh: [.82, 1.0, 1.18], hi: [.97, 1.01, 1.04], con: .38, sat: .94, vib: .10, vig: .20, gr: .010, hal: 0 },
  neon: { name: 'Neon', note: 'Cyan shadows, hot highlights', sw: ['#0a6f8c', '#ff4f8e'], lift: [.010, .004, .030], gam: [1.0, 1.0, 1.02], gain: [1.03, .98, 1.02], sh: [.82, 1.03, 1.14], hi: [1.08, .965, 1.01], con: .40, sat: 1.14, vib: .28, vig: .34, gr: .020, hal: .22 },
  ink: { name: 'Ink wash', note: 'Brush-ink greys, red stays red', sw: ['#1b2126', '#c3261a'], lift: [.018, .020, .022], gam: [1.03, 1.02, 1.0], gain: [1.02, 1.0, .965], sh: [.97, 1.0, 1.05], hi: [1.02, 1.0, .96], con: .46, sat: 1, vib: 0, ink: 1, vig: .34, gr: .040, hal: 0 },
};

const VS = 'varying vec2 u;void main(){u=uv;gl_Position=vec4(position.xy,0.,1.);}';
const FX = `uniform sampler2D tDepth;uniform mat4 uInv,uVP;uniform vec3 uCam;uniform vec2 uNF,uPx;uniform float uAsp,uFoc;varying vec2 u;
float vz(float z){return uNF.x*uNF.y/(uNF.y-z*(uNF.y-uNF.x));}
vec3 wp(vec2 q,float z){vec4 w=uInv*vec4(vec3(q,z)*2.-1.,1.);return w.xyz/w.w;}
float ign(vec2 p){return fract(52.9829189*fract(dot(p,vec2(.06711056,.00583715))));}
vec3 nrm(vec2 q,float z,vec3 P,vec2 e){float l=texture2D(tDepth,q-vec2(e.x,0.)).r,r=texture2D(tDepth,q+vec2(e.x,0.)).r,b=texture2D(tDepth,q-vec2(0.,e.y)).r,t=texture2D(tDepth,q+vec2(0.,e.y)).r;
 vec3 dx=abs(l-z)<abs(r-z)?P-wp(q-vec2(e.x,0.),l):wp(q+vec2(e.x,0.),r)-P,dy=abs(b-z)<abs(t-z)?P-wp(q-vec2(0.,e.y),b):wp(q+vec2(0.,e.y),t)-P;return normalize(cross(dx,dy));}
`;
// crevices and feet touching the snow
const AO = n => `#define N ${n}
${FX}void main(){float z=texture2D(tDepth,u).r;if(z>.999995){gl_FragColor=vec4(1.);return;}vec3 P=wp(u,z);float D=distance(P,uCam);vec3 n=nrm(u,z,P,uPx);float R=max(min(.75,D*.15),D*.030),s=0.,r=clamp(R*uFoc/D,.004,.16),a0=ign(gl_FragCoord.xy)*6.2831853;
 for(int i=0;i<N;i++){float f=(float(i)+.6)/float(N),a=a0+float(i)*2.3999632;vec2 q=u+vec2(cos(a)/uAsp,sin(a))*r*f;vec3 v=wp(q,texture2D(tDepth,q).r)-P;float l=length(v)+1e-4;s+=max(dot(v,n)/l-.10,0.)*(1.-smoothstep(R*.55,R*1.5,l));}
 gl_FragColor=vec4(vec3(mix(clamp(1.-s*2.1/float(N),0.,1.),1.,smoothstep(110.,260.,D))),1.);}`;
// what the wet snow sees: walk the reflected ray through the depth buffer, fall back to the sky and peaks on screen
const SSR = n => `#define N ${n}
${FX}uniform sampler2D tS,uNoise;uniform float uTime,uMaxR;
void main(){vec4 c0=texture2D(tS,u);float wet=clamp((.6-c0.a)/.5,0.,1.),z=texture2D(tDepth,u).r;gl_FragColor=vec4(0.);if(wet<.03||z>.99999)return;
 vec3 P=wp(u,z);float D=distance(P,uCam);vec3 V=(P-uCam)/D,n=nrm(u,z,P,uPx*2.);if(n.y<.2)return;float j=ign(gl_FragCoord.xy),j2=ign(gl_FragCoord.yx*1.31+17.3),ro=mix(.115,.010,smoothstep(.25,.95,wet));
 vec2 w=vec2(texture2D(uNoise,P.xz*.42).a-.5,texture2D(uNoise,P.xz*.42+.37).a-.5);n=normalize(n+vec3((j-.5)*ro*.55+w.x*.010,0.,(j2-.5)*ro*2.1+w.y*.016));vec3 R=reflect(V,n);if(R.y<-.35)return;
 float F=mix(.08,.20,wet)+.80*pow(1.-max(dot(-V,n),0.),mix(4.,2.6,wet)),t=.10+D*.012,pt=0.,cf=0.;vec2 hq=vec2(0.);float g=pow(140./t,1./float(N));P+=n*(.02+D*.0012);
 for(int i=0;i<N;i++){vec4 c=uVP*vec4(P+R*t*(1.+(j-.5)*.18),1.);if(c.w<.05)break;vec2 q=c.xy/c.w*.5+.5;if(q.x<0.||q.x>1.||q.y<0.||q.y>1.)break;float d=c.w-vz(texture2D(tDepth,q).r);
  if(d>0.&&d<max(.30,(t-pt)*1.6)){float a=pt,b=t;for(int k=0;k<4;k++){float m=(a+b)*.5;c=uVP*vec4(P+R*m,1.);vec2 e=c.xy/c.w*.5+.5;if(c.w>vz(texture2D(tDepth,e).r)){b=m;q=e;}else a=m;}hq=q;cf=1.;break;}pt=t;t*=g;}
 if(cf<.5){vec4 c=uVP*vec4(R,0.);if(c.w>.01){hq=c.xy/c.w*.5+.5;if(hq.x>0.&&hq.x<1.&&hq.y>0.&&hq.y<1.&&vz(texture2D(tDepth,hq).r)>60.)cf=.92;}}
 vec2 e=smoothstep(vec2(0.),vec2(.10,.07),hq)*(1.-smoothstep(vec2(.90,.93),vec2(1.),hq));float k=min(F,.92)*cf*e.x*e.y*smoothstep(.0,.25,wet)*mix(.55,1.,wet);gl_FragColor=vec4(min(texture2D(tS,hq).rgb,vec3(uMaxR))*k,k);}`;
// haze with real shadows in it: sun through the trees, lamp cones, neon bleeding into the air
const VOL = n => `#define N ${n}
#include <packing>
${COMMON}${FX}uniform sampler2D tSh,uPath;uniform mat4 uShM;uniform vec4 uV;uniform vec3 uVA;
vec4 path(float s){float f=clamp((s+100.)/3500.,0.,1.)*1023.,i=floor(f);return mix(texelFetch(uPath,ivec2(int(i),0),0),texelFetch(uPath,ivec2(int(min(i+1.,1023.)),0),0),f-i);}
float vis(vec3 p,float h){float b=mix(smoothstep(.10,.75,dot(texture2D(uLight,muv(p.xz)).rgb,uMode)),1.,clamp((h-14.)/70.,0.,1.));vec4 c=uShM*vec4(p,1.);vec3 q=c.xyz/c.w;vec2 e=abs(q.xy-.5);float m=max(e.x,e.y);if(m<.495&&q.z<1.&&q.z>0.)b*=mix(step(q.z-.0006,unpackRGBAToDepth(texture2D(tSh,q.xy))),1.,smoothstep(.42,.49,m));return b;}
void main(){float z=texture2D(tDepth,u).r;vec3 d=wp(u,min(z,.999999))-uCam;float D=length(d);d/=D;float L=min(D,uV.z),j=ign(gl_FragCoord.xy),T=1.,c=dot(d,uSun);vec3 S=vec3(0.),amb=mix(uZen,uHor,.55)*uVA.x;float ph=uVA.y*(.10+.32*pow(max(c,0.),3.)+1.5*pow(max(c,0.),22.));
 for(int i=0;i<N;i++){float t0=L*pow(float(i)/float(N),1.7),t1=L*pow(float(i+1)/float(N),1.7),dt=t1-t0;vec3 p=uCam+d*mix(t0,t1,j);vec4 a=path(-p.z);float x=p.x-a.x,h=p.y-mix(a.z,a.w,clamp(x/(2.*a.y)+.5,-1.5,2.5));
  float n=texture2D(uNoise,p.xz*.0065+vec2(uTime*.0045,uTime*.0016)).r*.6+texture2D(uNoise,vec2(p.x+p.z*.7,p.y*2.2)*.019-uTime*.0065).r*.4;float dn=uV.x*(.45+n)+uV.y*exp(-max(h,0.)*uV.w)*smoothstep(.36,.70,n);
  vec3 l=amb+uSunCol*ph*vis(p,h);
  if(uFlood>0.){float s=-p.z,on=smoothstep(20.,60.,s)*smoothstep(2720.,2640.,s),ed=abs(x)-(a.y+1.5),eh=h-.15;l+=edgeC(s)*on*uVA.z*.55/(ed*ed+eh*eh+.45);
   for(int k=0;k<6;k++){vec3 q=uFl[k].xyz-p;float d2=dot(q,q);q*=inversesqrt(d2);float co=clamp(dot(q,normalize(vec3(sign(uFl[k].x-a.x)*.50,.86,0.))),0.,1.);l+=vec3(1.,.80,.56)*uFl[k].w*(pow(co,9.)*.55+.018)/(d2+9.)*uVA.z*.52;}}
  float e=exp(-dn*dt);S+=T*(1.-e)*l;T*=e;}
 if(uFlood>0.)for(int i=0;i<8;i++){vec3 o=uCam-uNe[i].xyz-vec3(0.,1.1,0.);float b=dot(o,d),h=sqrt(max(dot(o,o)-b*b,0.)+.10);if(h>30.)continue;S+=neonC(uNe[i].w)*(atan((L+b)/h)-atan(b/h))/h*uV.x*uVA.z*1.5;}
 gl_FragColor=vec4(S,T);}`;
const SOFT = `${FX}uniform sampler2D tA;uniform vec2 uR;void main(){float z=vz(texture2D(tDepth,u).r),W=0.;vec4 s=vec4(0.);for(int y=0;y<4;y++)for(int x=0;x<4;x++){vec2 q=u+(vec2(float(x),float(y))-1.5)*uPx*uR;float w=1./(.004+abs(vz(texture2D(tDepth,q).r)-z)/z);s+=texture2D(tA,q)*w;W+=w;}gl_FragColor=s/W;}`;
const MIX = q => `${FX}uniform sampler2D tS,tAO,tR,tV;uniform float uOn;
void main(){vec4 c=texture2D(tS,u);float d=vz(texture2D(tDepth,u).r),W=0.,ao=0.;vec4 r=vec4(0.),v=vec4(0.);vec2 g=u/uPx-.5,b=floor(g),f=g-b;
 for(int i=0;i<4;i++){vec2 o=vec2(i==1||i==3?1.:0.,i>1?1.:0.),p=(b+o+.5)*uPx;float w=(o.x>.5?f.x:1.-f.x)*(o.y>.5?f.y:1.-f.y)+.001;w/=.02+abs(vz(texture2D(tDepth,p).r)-d)/d;W+=w;v+=texture2D(tV,p)*w;
${q.ao ? 'ao+=texture2D(tAO,p).r*w;' : ''}${q.ssr ? 'r+=texture2D(tR,p)*w;' : ''}}
 v/=W;r/=W;vec3 k=c.rgb;${q.ao ? 'ao/=W;float lu=dot(k,vec3(.2126,.7152,.0722));k*=mix(vec3(1.),mix(vec3(ao)*vec3(.90,.96,1.08)+vec3(.02),vec3(1.),smoothstep(.0,2.6,lu)*.35),step(d,900.)*uOn);' : ''}
 r*=uOn;k=k*(1.-r.a*.62)+r.rgb;gl_FragColor=vec4(k*v.a+v.rgb,1.);}`;
const LOW = 'uniform sampler2D tA;uniform vec2 uPx;varying vec2 u;void main(){vec3 s=vec3(0.);for(int y=0;y<4;y++)for(int x=0;x<4;x++)s+=min(texture2D(tA,u+(vec2(float(x),float(y))-1.5)*uPx).rgb,vec3(6.));gl_FragColor=vec4(s/16.,1.);}';
const GAU = 'uniform sampler2D tA;uniform vec2 uD;varying vec2 u;void main(){vec3 s=texture2D(tA,u).rgb*.16;float w=.16;for(int i=1;i<7;i++){float k=.16*exp(-float(i*i)*.075);s+=(texture2D(tA,u+uD*float(i)).rgb+texture2D(tA,u-uD*float(i)).rgb)*k;w+=2.*k;}gl_FragColor=vec4(s/w,1.);}';
const EYE = 'uniform sampler2D tA,tP;uniform vec4 uE;varying vec2 u;void main(){float s=0.,W=0.;for(int y=0;y<8;y++)for(int x=0;x<10;x++){vec2 q=(vec2(float(x),float(y))+.5)/vec2(10.,8.);float w=1.-.55*length((q-vec2(.5,.42))*1.5);s+=log(max(dot(texture2D(tA,q).rgb,vec3(.2126,.7152,.0722)),1e-3))*w;W+=w;}float e=clamp(uE.x/exp(s/W),uE.y,uE.z);gl_FragColor=vec4(mix(texture2D(tP,vec2(.5)).r,e,uE.w),0.,0.,1.);}';
// haze: thin density, low-lying density, reach, how fast it thins with height; ambient, sun, neon. eye: target, range
export const AIR = { sun: { v: [.0012, .0062, 380, .085], a: [.8, .62, 0], e: [.34, .5, 1.5], s: [.07, .10] }, day: { v: [.00025, .0016, 420, .075], a: [.7, .5, 0], e: [.38, .5, 1.5], s: [.05, .08] }, night: { v: [.0028, .0100, 300, .080], a: [.32, .5, 2.2], e: [.045, .5, 1.3], s: [.08, .03] } };

export class Post {
  constructor(r, scene, cam, q, W) {
    this.r = r; this.q = q; this.scene = scene; this.W = W; const H = THREE.HalfFloatType, T = (o = {}) => new THREE.WebGLRenderTarget(4, 4, { type: H, depthBuffer: false, ...o }); const rt = this.rt = T({ depthBuffer: true, samples: q.msaa }); rt.depthTexture = new THREE.DepthTexture(4, 4); rt.depthTexture.type = THREE.UnsignedIntType; this.a = T(); this.vol = T(); this.b = T(); if (q.ao) { this.ao = T(); this.ao2 = T(); } if (q.ssr) { this.sr = T(); this.sr2 = T(); } this.l1 = T(); this.l2 = T(); this.e1 = new THREE.WebGLRenderTarget(1, 1, { type: H, depthBuffer: false, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter }); this.e2 = this.e1.clone();
    const pt = this.pt = new THREE.DataTexture(new Float32Array(4096), 1024, 1, THREE.RGBAFormat, THREE.FloatType); this.site(W);
    const X = this.X = { tDepth: v(null), uInv: v(new THREE.Matrix4), uVP: v(new THREE.Matrix4), uCam: v(N3(0, 0, 0)), uNF: v(new THREE.Vector2(.1, 1000)), uPx: v(new THREE.Vector2), uAsp: v(1), uFoc: v(1), tS: v(null), uNoise: U.uNoise, uTime: U.uTime }; const M = (f, u) => new THREE.ShaderMaterial({ vertexShader: VS, fragmentShader: f, uniforms: { ...X, ...u }, depthTest: false, depthWrite: false });
    this.mV = M(VOL(q.vol), { ...U, uPath: v(pt), tSh: v(null), uShM: v(new THREE.Matrix4), uV: v(new THREE.Vector4), uVA: v(N3(1, 1, 1)) }); if (q.ao) this.mA = M(AO(q.ao)); if (q.ssr) this.mR = M(SSR(q.ssr), { uMaxR: v(9) }); this.mS = M(SOFT, { tA: v(null), uR: v(new THREE.Vector2(1, 1)) }); this.mM = M(MIX(q), { tAO: v(this.ao2?.texture), tR: v(this.sr2?.texture), tV: v(this.b.texture), uOn: v(1) }); this.on = 1; this.fk = 1; this.mL = M(LOW, { tA: v(null), uPx: v(new THREE.Vector2) }); this.mG = M(GAU, { tA: v(null), uD: v(new THREE.Vector2) }); this.mE = M(EYE, { tA: v(null), tP: v(null), uE: v(new THREE.Vector4) }); this.fs = new FullScreenQuad();
    this.bloom = new UnrealBloomPass(new THREE.Vector2(256, 256), .22, .55, 1.15);
    const m = new THREE.ShaderMaterial({
      depthTest: false, depthWrite: false,
      uniforms: { tDiffuse: v(null), tDepth: X.tDepth, tLow: v(null), tEye: v(null), uDof: v(new THREE.Vector4(0, 5, 0, 0)), uSharp: v(.145), uSoft: v(new THREE.Vector2(.10, .22)), uRes: v(new THREE.Vector2(1, 1)), uInv: X.uInv, uPrev: v(new THREE.Matrix4), uMB: v(0), uML: v(.06), uPl: v(new THREE.Vector4(0, 0, 1, 0)), uNF: X.uNF, uRp: v([...Array(9)].map(() => new THREE.Vector4(0, -1e5, 0, 0))), uRd: v([...Array(9)].map(() => N3(0, 0, 0))), uLift: v(N3(0, 0, 0)), uGam: v(N3(1, 1, 1)), uGain: v(N3(1, 1, 1)), uGs: v(N3(1, 1, 1)), uGh: v(N3(1, 1, 1)), uP: v(new THREE.Vector4(.3, 1, .1, 0)), uP2: v(new THREE.Vector4(.2, .016, 0, 1)), uBoost: v(0), uCrash: v(0), uExp: v(1), uTint: v(new THREE.Color(1, 1, 1)), uSunP: v(new THREE.Vector3(0, 0, 0)), uShaft: v(0), uSunC: v(new THREE.Color), uSpeed: v(0), uAsp: X.uAsp, uT: v(0), uFade: v(0), uHit: v(0) },
      vertexShader: VS,
      fragmentShader: `#define MB ${q.blur}
uniform sampler2D tDiffuse,tDepth,tLow,tEye;uniform mat4 uInv,uPrev;uniform float uSharp,uMB,uML,uExp,uShaft,uSpeed,uAsp,uT,uFade,uHit,uBoost,uCrash;uniform vec2 uNF,uSoft,uRes;uniform vec4 uDof,uPl,uP,uP2,uRp[9];uniform vec3 uRd[9],uTint,uSunP,uSunC,uLift,uGam,uGain,uGs,uGh;varying vec2 u;
float h(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
float vz(float z){return uNF.x*uNF.y/(uNF.y-z*(uNF.y-uNF.x));}
vec3 aces(vec3 v){v=mat3(.59719,.076,.0284,.35458,.90834,.13383,.04823,.01566,.83777)*v;vec3 a=v*(v+.0245786)-.000090537,b=v*(.983729*v+.432951)+.238081;return clamp(mat3(1.60475,-.10208,-.00327,-.53108,1.10813,-.07276,-.07367,-.00605,1.07602)*(a/b),0.,1.);}
vec3 grab(vec2 q,vec2 ca){q=clamp(q,.001,.999);vec3 k=texture2D(tDiffuse,q).rgb;if(uBoost>.02){k.r=texture2D(tDiffuse,clamp(q+ca,.001,.999)).r;k.b=texture2D(tDiffuse,clamp(q-ca,.001,.999)).b;}return min(k,vec3(14.));}
float coc(float z){return clamp((z-uDof.y)/z*uDof.x,-.6*uDof.z,uDof.z);}
void main(){vec2 c=u-.5;float r=length(c*vec2(uAsp,1.));float ign=fract(52.9829*fract(dot(gl_FragCoord.xy,vec2(.06711,.00584))));vec2 ca=c*uBoost*smoothstep(.12,.8,r)*.010;vec3 col=grab(u,ca);
 if(uDof.x>0.){float c0=coc(vz(texture2D(tDepth,u).r));for(int i=0;i<4;i++){float k=coc(vz(texture2D(tDepth,u+uRes*vec2(i<2?1.:-1.,i==0||i==2?1.:-1.)).r));if(abs(k)<abs(c0))c0=k;}vec3 s=col;float n=1.;for(int i=0;i<46;i++){float f=sqrt((float(i)+.5)/46.),a=float(i)*2.39996;vec2 q=clamp(u+vec2(cos(a)/uAsp,sin(a))*f*uDof.z,.001,.999);float ci=coc(vz(texture2D(tDepth,q).r)),R=f*uDof.z;float w=smoothstep(R-.0012,R+.0012,min(abs(ci),ci>c0?abs(c0):1.));s+=min(texture2D(tDiffuse,q).rgb,vec3(6.))*w;n+=w;}col=s/n;}
 if(uMB>0.){float z=texture2D(tDepth,u).r,z0=z;
  // blur spills past the edge of whatever is close and moving, as a real shutter does
  for(int i=0;i<4;i++){vec2 o=vec2(i<2?(i==0?-1.:1.):0.,i>1?(i==2?-1.:1.):0.)*uRes*(5.+4.*ign);z=min(z,texture2D(tDepth,u+o).r);}
  vec4 w=uInv*vec4(u*2.-1.,z*2.-1.,1.);w/=w.w;
  // everything stands still in the world except the skiers, whose own step is taken out so they stay readable
  vec3 mv=vec3(0.);float own=0.;for(int i=0;i<9;i++){vec4 R=uRp[i];if(R.w<=0.)continue;vec3 d=w.xyz-R.xyz;float y=clamp(d.y,.22*R.w,1.6*R.w);float k=1.-smoothstep(.62*R.w+.12,.95*R.w+.12,length(d-vec3(0.,y,0.)));if(k>own){own=k;mv=uRd[i]*k;}}
  if(own>.0&&z<z0){w=uInv*vec4(u*2.-1.,z0*2.-1.,1.);w/=w.w;own=0.;mv=vec3(0.);for(int i=0;i<9;i++){vec4 R=uRp[i];if(R.w<=0.)continue;vec3 d=w.xyz-R.xyz;float y=clamp(d.y,.22*R.w,1.6*R.w);float k=1.-smoothstep(.62*R.w+.12,.95*R.w+.12,length(d-vec3(0.,y,0.)));if(k>own){own=k;mv=uRd[i]*k;}}}
  vec4 p=uPrev*vec4(w.xyz-mv,1.);vec2 V=p.w>0.?(u-(p.xy/p.w*.5+.5))*uMB:vec2(0.);V+=c*uSpeed*smoothstep(.26,.95,r)*(.010*uMB)*(1.-own);float L=length(V);V*=min(1.,uML/max(L,1e-5));
  if(L>.0006){vec3 s=vec3(0.);float n=0.;for(int i=0;i<MB;i++){vec2 q=clamp(u+V*((float(i)+ign)/float(MB)-.5),.001,.999);float k=1.;
#if MB > 8
   if(own<.5){float m=1.-smoothstep(uPl.z*.75,uPl.z*1.2,length((q-uPl.xy)*vec2(uAsp,1.)));k=1.-m*(1.-smoothstep(.7,1.6,abs(vz(texture2D(tDepth,q).r)-uPl.w)));k=max(k,.004);}
#endif
   s+=grab(q,ca)*k;n+=k;}col=s/n;}}
 if(uP2.z>0.){vec3 g=vec3(0.);for(int i=0;i<8;i++){float a=(float(i)+ign)*.7854;vec2 o=vec2(cos(a)/uAsp,sin(a))*(.006+.011*fract(ign+float(i)*.37));g+=max(min(texture2D(tDiffuse,clamp(u+o,.002,.998)).rgb,vec3(8.))-1.1,0.);}col+=g*.125*vec3(1.,.34,.12)*uP2.z*uP2.w;}
 if(uShaft>.001){vec2 d=(uSunP.xy-u)/24.;vec2 p=u+d*ign;float a=0.,w=1.;for(int i=0;i<24;i++){vec3 q=texture2D(tDiffuse,clamp(p,.002,.998)).rgb;a+=smoothstep(1.2,5.,dot(q,vec3(.33)))*w;w*=.945;p+=d;}col+=uSunC*a*uShaft*.012;}
 vec3 W=vec3(.2126,.7152,.0722);
 if(uMB<=0.&&uDof.x<=0.){float e=texture2D(tEye,vec2(.5)).r*1.5;
#define TQ(o) (grab(u+uRes*o,ca)*e/(1.+grab(u+uRes*o,ca)*e))
 vec3 a=TQ(vec2(1.,0.)),b=TQ(vec2(-1.,0.)),d=TQ(vec2(0.,1.)),f=TQ(vec2(0.,-1.)),q=col*e/(1.+col*e),mn=min(q,min(min(a,b),min(d,f))),mx=max(q,max(max(a,b),max(d,f)));vec3 w=sqrt(clamp(min(mn,1.-mx)/max(mx,1e-3),0.,1.))*-uSharp;q=clamp((q+(a+b+d+f)*w)/(1.+4.*w),0.,.985);col=q/(1.-q)/e;}
 // lens: a little light spreads through the glass. film: bright areas are held back and shaded areas opened up locally
 vec3 lo=texture2D(tLow,u).rgb;float ev=texture2D(tEye,vec2(.5)).r,ll=max(dot(lo,W),1e-3);col=mix(col,lo,uSoft.x);col*=ev*pow(clamp(uExp/(ll*ev),.25,4.),uSoft.y);
 col=aces(col*uTint*1.55);col=mix(col*12.92,1.055*pow(max(col,1e-5),vec3(1./2.4))-.055,step(.0031308,col));
 // the grade: balance, split tone, curve, colour
 float K=uP2.w;vec3 g=col*uGain+uLift*(1.-col);g=pow(max(g,0.),1./uGam);float l=dot(g,W);g*=mix(uGs,uGh,smoothstep(.12,.88,l));vec3 q=clamp(g,0.,1.);g=mix(q,q*q*(3.-2.*q),uP.x);l=dot(g,W);float mx=max(g.r,max(g.g,g.b)),mn=min(g.r,min(g.g,g.b));float sat=uP.y+uP.z*(1.-clamp((mx-mn)*1.6,0.,1.));sat*=1.+uBoost*.14;g=mix(vec3(l),g,sat);
 if(uP.w>0.){float red=smoothstep(.10,.34,g.r-max(g.g,g.b)*1.02);vec3 i=vec3(l)*uGain;i=mix(i,floor(i*7.+.5)/7.,.16);g=mix(g,mix(i,g*vec3(1.08,.86,.82),red),uP.w);}
 col=mix(col,g,K);col=mix(col,vec3(dot(col,W)),uCrash*.75);
 col*=1.-uP2.x*mix(.6,1.,K)*smoothstep(.42,1.2,r);col=mix(col,vec3(.93,.96,1.),uHit*smoothstep(.1,.9,r));float lu=dot(col,W);col+=(h(gl_FragCoord.xy+fract(uT)*91.)-.5)*uP2.y*(1.2-lu*.7);col=mix(col,vec3(.90,.94,.97),uFade);gl_FragColor=vec4(clamp(col,0.,1.),1.);}`
    }); this.g = { material: m, uniforms: m.uniforms }; this.pv = new THREE.Matrix4; this.v = new THREE.Vector3; this.lp = new THREE.Vector3(1e9, 0, 0); this.lt = -9;
  }
  site(W) { this.W = W; const P = this.pt.image.data; for (let i = 0; i < 1024; i++) { const s = i / 1023 * 3500 - 100, c = course(s), x = c.cx, w = c.w; P.set([x, w, ground(x - w, -s), ground(x + w, -s)], i * 4); } this.pt.needsUpdate = true; }
  size(w, h) { this.w = w; this.h = h; this.rt.setSize(w, h); this.a.setSize(w, h); const k = this.q.fx * this.fk, a = Math.max(2, Math.round(w * k)), b = Math.max(2, Math.round(h * k)); for (const t of [this.vol, this.b, this.ao, this.ao2, this.sr, this.sr2]) t?.setSize(a, b); const c = Math.max(2, Math.round(w / 8)), d = Math.max(2, Math.round(h / 8)); this.l1.setSize(c, d); this.l2.setSize(c, d); this.bloom.setSize(w, h); this.X.uPx.value.set(1 / a, 1 / b); this.mL.uniforms.uPx.value.set(2 / w, 2 / h); this.X.uAsp.value = w / h; this.g.uniforms.uRes.value.set(1 / w, 1 / h); }
  mode(m, id) { const u = this.g.uniforms, A = AIR[id]; this.m = m; this.id = id; u.uTint.value.copy(m.tint); u.uSunC.value.copy(m.sun); this.sh = id === 'sun' ? 1 : id === 'day' ? .32 : 0; this.bloom.strength = id === 'night' ? .46 : .13; this.bloom.threshold = id === 'night' ? .85 : 2.0; this.bloom.radius = id === 'night' ? .74 : .6; if (this.mR) this.mR.uniforms.uMaxR.value = id === 'night' ? .22 : 9; /* thin bright neon is mirrored analytically in the snow itself */ this.mV.uniforms.uV.value.set(...A.v); this.mV.uniforms.uVA.value.set(...A.a); u.uSoft.value.set(...A.s); this.lt = -9; this.look(); }
  look(o) { // {blur, grade, amount}
    const s = this.set = { blur: 'off', grade: 'auto', amount: 1, ...this.set, ...o }, u = this.g.uniforms, G = GRADES[s.grade] || GRADES.auto, m = this.m; if (!m) return; const V = (k, a) => u[k].value.set(...a); V('uLift', G.lift || [0, 0, 0]); V('uGam', G.gam || [1, 1, 1]); V('uGain', G.gain || [1, 1, 1]); const c = x => [x.r, x.g, x.b].map(y => Math.pow(y, .62)); V('uGs', G.auto ? c(m.sh) : G.sh || [1, 1, 1]); V('uGh', G.auto ? c(m.hi) : G.hi || [1, 1, 1]); u.uP.value.set(G.con, G.sat * (G.auto ? m.sat / 1.08 : 1), G.vib, G.ink || 0); u.uP2.value.set(G.vig, G.gr, G.hal, s.amount); this.bl = BLURS[s.blur] || BLURS.off; const id = this.id; if (id) u.uSoft.value.x = this.bl[1] ? AIR[id].s[0] : 0;
  }
  // blur follows the camera; R lists what moves by itself: [position, previous position, size], the player first
  track(R, cam, dt) {
    const u = this.g.uniforms, M = this.X.uVP.value, b = this.bl || BLURS.off; M.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse); this.X.uInv.value.copy(M).invert(); this.X.uNF.value.set(cam.near, cam.far); this.X.uCam.value.copy(cam.position); this.X.uFoc.value = .5 / Math.tan(cam.fov * .0087266); const cut = cam.position.distanceTo(this.lp) > 6; if (R && b[1] && !cut) { u.uMB.value = b[1] * Math.min(2, (1 / 60) / Math.max(dt, .004)) * .55; u.uML.value = b[2]; u.uPrev.value.copy(this.pv); for (let i = 0; i < 9; i++) { const q = R[i], P = u.uRp.value[i]; if (q) { P.set(q[0].x, q[0].y, q[0].z, q[2]); const d = u.uRd.value[i].subVectors(q[0], q[1]); if (d.lengthSq() > 9) d.set(0, 0, 0); } else P.set(0, -1e5, 0, 0); } const a = this.v.copy(R[0][0]); a.y += .85; const d = cam.position.distanceTo(a); a.applyMatrix4(cam.matrixWorldInverse); const z = -a.z; a.applyMatrix4(cam.projectionMatrix); u.uPl.value.set(a.x * .5 + .5, a.y * .5 + .5, 1.15 / (d * 2 * Math.tan(cam.fov * .00873)), z); } else u.uMB.value = 0; this.pv.copy(M); this.lp.copy(cam.position);
  }
  react(boost, crash, dt) { const u = this.g.uniforms, f = (k, x, s) => u[k].value += (x - u[k].value) * (1 - Math.exp(-dt * s)); f('uBoost', this.bl?.[1] ? boost : 0, 5); f('uCrash', crash, crash ? 9 : 1.6); if (u.uBoost.value < .01) u.uBoost.value = 0; }
  pass(m, to) { this.fs.material = m; this.r.setRenderTarget(to); this.fs.render(this.r); }
  soft(from, to, x = 1, y = 1) { this.mS.uniforms.tA.value = from.texture; this.mS.uniforms.uR.value.set(x, y); this.pass(this.mS, to); }
  render(cam, sunDir, speed, t) {
    const { r, q, X } = this, u = this.g.uniforms, ac = r.autoClear; r.autoClear = true; r.setRenderTarget(this.rt); r.render(this.scene, cam); r.autoClear = false; X.tDepth.value = this.rt.depthTexture; X.tS.value = this.rt.texture;
    const L = this.W.light.shadow, vu = this.mV.uniforms; vu.tSh.value = L.map?.texture || null; vu.uShM.value.copy(L.matrix); this.pass(this.mV, this.vol); this.soft(this.vol, this.b); const on = this.on; this.mM.uniforms.uOn.value = on; if (q.ao && on) { this.pass(this.mA, this.ao); this.soft(this.ao, this.ao2); } if (q.ssr && on) { this.pass(this.mR, this.sr); this.soft(this.sr, this.sr2, 1, 1.7); } this.pass(this.mM, this.a);
    this.mL.uniforms.tA.value = this.a.texture; this.pass(this.mL, this.l1); const g = this.mG.uniforms; for (const [k, a, b, x, y] of [[0, this.l1, this.l2, 1.6 / this.l1.width, 0], [1, this.l2, this.l1, 0, 1.6 / this.l1.height]]) { g.tA.value = a.texture; g.uD.value.set(x, y); this.pass(this.mG, b); }
    const E = AIR[this.id].e, dt = Math.abs(t - this.lt), e = this.mE.uniforms; this.lt = t; e.tA.value = this.l1.texture; e.tP.value = this.e1.texture; e.uE.value.set(E[0] * this.m.exp, E[1], E[2], dt > 1.5 ? 1 : 1 - Math.exp(-dt * 1.5)); this.pass(this.mE, this.e2);[this.e1, this.e2] = [this.e2, this.e1];
    if (q.bloom) this.bloom.render(r, null, this.a, 0, false);
    const p = this.v.copy(sunDir).multiplyScalar(1000).add(cam.position).project(cam); const vis = p.z < 1 && Math.abs(p.x) < 1.6 && Math.abs(p.y) < 1.6; u.uSunP.value.set(p.x * .5 + .5, p.y * .5 + .5, 0); u.uShaft.value = vis && q.shafts ? this.sh * Math.min(1, (1.6 - Math.max(Math.abs(p.x), Math.abs(p.y))) * 2) : 0; u.uSpeed.value = speed; u.uT.value = t % 97; u.tDiffuse.value = this.a.texture; u.tLow.value = this.l1.texture; u.tEye.value = this.e1.texture; u.uExp.value = E[0] * this.m.exp; this.pass(this.g.material, null); r.autoClear = ac;
  }
}
