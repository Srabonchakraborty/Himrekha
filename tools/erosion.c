#include <math.h>
#include <stdlib.h>
#include <string.h>
static unsigned rs=12345; static inline float rf(){rs^=rs<<13;rs^=rs>>17;rs^=rs<<5;return (rs&0xffffff)/16777216.f;}
/* droplet erosion on n*n heights in cell units */
void erode(float*h,float*flow,const float*hard,int n,int drops){
  const float inertia=.06f,cap=5.f,mincap=.008f,dep=.28f,ero=.32f,evap=.018f,grav=4.f;
  for(int d=0;d<drops;d++){float x=rf()*(n-3)+1,y=rf()*(n-3)+1,dx=0,dy=0,v=1,w=1,s=0;
    for(int k=0;k<70;k++){int i=(int)x,j=(int)y;float u=x-i,t=y-j;int o=j*n+i;
      float a=h[o],b=h[o+1],c=h[o+n],e=h[o+n+1];
      float gx=(b-a)*(1-t)+(e-c)*t,gy=(c-a)*(1-u)+(e-b)*u;float H=a*(1-u)*(1-t)+b*u*(1-t)+c*(1-u)*t+e*u*t;
      dx=dx*inertia-gx*(1-inertia);dy=dy*inertia-gy*(1-inertia);float l=sqrtf(dx*dx+dy*dy);if(l<1e-6f)break;dx/=l;dy/=l;
      x+=dx;y+=dy;if(x<1||y<1||x>=n-2||y>=n-2)break;
      int i2=(int)x,j2=(int)y;float u2=x-i2,t2=y-j2;int p=j2*n+i2;
      float H2=h[p]*(1-u2)*(1-t2)+h[p+1]*u2*(1-t2)+h[p+n]*(1-u2)*t2+h[p+n+1]*u2*t2;float dh=H2-H;
      flow[o]+=w;
      float C=fmaxf(-dh,mincap)*v*w*cap;
      if(s>C||dh>0){float q=dh>0?fminf(dh,s):(s-C)*dep;s-=q;h[o]+=q*(1-u)*(1-t);h[o+1]+=q*u*(1-t);h[o+n]+=q*(1-u)*t;h[o+n+1]+=q*u*t;}
      else{float q=fminf((C-s)*ero,-dh)*hard[o];s+=q;
        /* brush radius 1 */
        static const float K[9]={.06f,.11f,.06f,.11f,.32f,.11f,.06f,.11f,.06f};
        int m=0;for(int jj=-1;jj<=1;jj++)for(int ii=-1;ii<=1;ii++)h[o+jj*n+ii]-=q*K[m++];}
      v=sqrtf(fmaxf(0,v*v-dh*grav));w*=1-evap;}
  }}
void thermal(float*h,int n,float tal,int it){float*d=malloc(n*n*4);for(int k=0;k<it;k++){memset(d,0,n*n*4);
  for(int j=1;j<n-1;j++)for(int i=1;i<n-1;i++){int o=j*n+i;int nb[4]={o-1,o+1,o-n,o+n};for(int q=0;q<4;q++){float df=h[o]-h[nb[q]];if(df>tal){float m=(df-tal)*.12f;d[o]-=m;d[nb[q]]+=m;}}}
  for(int o=0;o<n*n;o++)h[o]+=d[o];}free(d);}
static inline float S(const float*h,int n,float x,float y){if(x<0||y<0||x>=n-1||y>=n-1)return -1e9f;int i=x,j=y;float u=x-i,t=y-j;int o=j*n+i;return (h[o]*(1-u)+h[o+1]*u)*(1-t)+(h[o+n]*(1-u)+h[o+n+1]*u)*t;}
/* soft sun visibility; dir grid units, h in cell units; tan of angular softness */
void sunvis(const float*h,float*out,int n,float dx,float dy,float dz,float soft){float l=sqrtf(dx*dx+dy*dy);dx/=l;dy/=l;dz/=l;
  for(int j=0;j<n;j++)for(int i=0;i<n;i++){float H=h[j*n+i]+.06f,v=1;float st=1.2f;for(float t=1.2f;t<420;t+=st){st=1.f+t*.03f;float q=S(h,n,i+dx*t,j+dy*t);if(q<-1e8f)break;float c=(H+dz*t-q)/(t*soft+.15f);float k=.5f+.5f*c;if(k<v)v=k;if(v<=0){v=0;break;}}out[j*n+i]=v<0?0:v>1?1:v;}}
void ambient(const float*h,float*out,int n){for(int j=0;j<n;j++)for(int i=0;i<n;i++){float s=0;for(int a=0;a<12;a++){float A=a*.5235988f,dx=cosf(A),dy=sinf(A),m=0;for(float t=1.5f;t<60;t*=1.45f){float q=S(h,n,i+dx*t,j+dy*t);if(q<-1e8f)break;float e=(q-h[j*n+i])/t;if(e>m)m=e;}s+=1-m/sqrtf(1+m*m);}out[j*n+i]=s/12;}}
