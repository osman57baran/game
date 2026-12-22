// Fiziksel atmosfer + hacimsel bulut ışın yürütme -> üst yarımküre panorama (sqrt kodlu)
#include <stdio.h>
#include <stdlib.h>
#include <math.h>
#include <string.h>
#include <omp.h>
#define PI 3.14159265f
typedef struct{float x,y,z;}V;static inline V v(float x,float y,float z){V r={x,y,z};return r;}
static inline V add(V a,V b){return v(a.x+b.x,a.y+b.y,a.z+b.z);}static inline V mul(V a,float s){return v(a.x*s,a.y*s,a.z*s);}static inline V mm(V a,V b){return v(a.x*b.x,a.y*b.y,a.z*b.z);}
static inline float dot(V a,V b){return a.x*b.x+a.y*b.y+a.z*b.z;}static inline V ex(V a){return v(expf(-a.x),expf(-a.y),expf(-a.z));}
static inline float cl(float x,float a,float b){return x<a?a:x>b?b:x;}static inline float ss(float a,float b,float x){x=cl((x-a)/(b-a),0,1);return x*x*(3-2*x);}
static inline float h3(int x,int y,int z){unsigned h=(unsigned)x*374761393u+(unsigned)y*668265263u+(unsigned)z*2147483647u*3u+(unsigned)z*1274126177u;h=(h^(h>>13))*1274126177u;return((h^(h>>16))&0xffffff)/16777216.f;}
static float n3(V p){int i=floorf(p.x),j=floorf(p.y),k=floorf(p.z);float a=p.x-i,b=p.y-j,c=p.z-k;a=a*a*(3-2*a);b=b*b*(3-2*b);c=c*c*(3-2*c);
#define L(p,q,t) ((p)+((q)-(p))*(t))
 return L(L(L(h3(i,j,k),h3(i+1,j,k),a),L(h3(i,j+1,k),h3(i+1,j+1,k),a),b),L(L(h3(i,j,k+1),h3(i+1,j,k+1),a),L(h3(i,j+1,k+1),h3(i+1,j+1,k+1),a),b),c);}
static float fb(V p,int o){float s=0,a=.5,n=0;for(int i=0;i<o;i++){s+=a*n3(p);n+=a;a*=.5;p=v(p.x*2.02f+11.3f,p.y*2.03f+7.1f,p.z*2.01f+3.7f);}return s/n;}
static const float Rg=6360e3,Rt=6420e3;static const V bR={5.802e-6,13.558e-6,33.1e-6};static const V bO={.65e-6,1.881e-6,.085e-6};float bM=4e-6,mieG=.8;
static float hit(V o,V d,float R){float b=dot(o,d),c=dot(o,o)-R*R,D=b*b-c;return D<0?-1:-b+sqrtf(D);}static float hitn(V o,V d,float R){float b=dot(o,d),c=dot(o,o)-R*R,D=b*b-c;if(D<0)return -1;float t=-b-sqrtf(D);return t;}
static V od(V p,V d,float t,int n){V s=v(0,0,0);float dt=t/n;for(int i=0;i<n;i++){V q=add(p,mul(d,(i+.5f)*dt));float h=sqrtf(dot(q,q))-Rg;float r=expf(-h/8000),m=expf(-h/1200),o=fmaxf(0,1-fabsf(h-25e3)/15e3);s=add(s,v((bR.x*r+bM*1.1f*m+bO.x*o)*dt,(bR.y*r+bM*1.1f*m+bO.y*o)*dt,(bR.z*r+bM*1.1f*m+bO.z*o)*dt));}return s;}
static V sunT(V p,V sd){float g=hitn(p,sd,Rg);if(g>0)return v(0,0,0);return ex(od(p,sd,hit(p,sd,Rt),20));}
static V atmo(V d,V sd,float tmax){V o=v(0,Rg+60,0);float t=hit(o,d,Rt);float g=hitn(o,d,Rg);if(g>0)t=g;if(tmax>0&&tmax<t)t=tmax;int n=40;float mu=dot(d,sd),pr=3/(16*PI)*(1+mu*mu),pm=3/(8*PI)*((1-mieG*mieG)*(1+mu*mu))/((2+mieG*mieG)*powf(1+mieG*mieG-2*mieG*mu,1.5f));V S=v(0,0,0),T=v(0,0,0);float pt=0;
 for(int i=0;i<n;i++){float u=(i+1.f)/n;float e=u*u*t,dt=e-pt,m=(e+pt)*.5f;pt=e;V q=add(o,mul(d,m));float h=sqrtf(dot(q,q))-Rg,r=expf(-h/8000),mi=expf(-h/1200),oz=fmaxf(0,1-fabsf(h-25e3)/15e3);V st=v(bR.x*r+bM*1.1f*mi+bO.x*oz,bR.y*r+bM*1.1f*mi+bO.y*oz,bR.z*r+bM*1.1f*mi+bO.z*oz);T=add(T,mul(st,dt*.5f));V a=mm(ex(T),sunT(q,sd));T=add(T,mul(st,dt*.5f));
  float ms=.12f; /* çoklu saçılma yaklaşımı */
  V tr=mm(ex(T),v(.95f,.98f,1.3f));S=add(S,v(dt*(a.x*(bR.x*r*pr+bM*mi*pm)+tr.x*ms*(bR.x*r+bM*mi)*fmaxf(.0f,sd.y+.12f)),dt*(a.y*(bR.y*r*pr+bM*mi*pm)+tr.y*ms*(bR.y*r+bM*mi)*fmaxf(.0f,sd.y+.12f)),dt*(a.z*(bR.z*r*pr+bM*mi*pm)+tr.z*ms*(bR.z*r+bM*mi)*fmaxf(.0f,sd.y+.12f))));}
 return S;}
float cov=.5,dens=1,c0=1400,c1=3400,seedx=0;int over=0;
static float cloud(V p,int q){float h=(sqrtf(p.x*p.x+(p.y)*(p.y)+p.z*p.z)-Rg-c0)/(c1-c0);if(h<0||h>1)return 0;V a=v(p.x/5200+seedx,h*.6f,p.z/5200);float b=fb(a,4);float c=ss(1-cov,1-cov+.28f,b*1.25f-.05f);if(c<=0)return 0;
 float prof=ss(0,.12f,h)*ss(1,.25f+c*.55f,h);if(over)prof=ss(0,.2f,h)*ss(1,.6f,h);float base=c*prof;if(base<=.01f)return 0;V e=v(p.x/900+seedx,(p.y-Rg)/900,p.z/900);float d=fb(e,q?6:3);base=base-(1-base)*.0f-(1-d)*.62f*(1-.35f*c)+.12f;return cl(base*3.2f,0,1)*.045f*dens;}
int main(int c,char**a){ // out W H sunEl sunAz cov dens over expo mie seed night
 int W=atoi(a[2]),HH=atoi(a[3]);float el=atof(a[4])*PI/180,az=atof(a[5])*PI/180;cov=atof(a[6]);dens=atof(a[7]);over=atoi(a[8]);float E=atof(a[9]);bM*=atof(a[10]);seedx=atof(a[11]);int night=atoi(a[12]);if(over){c0=900;c1=2400;}
 V sd=v(cosf(el)*sinf(az),sinf(el),cosf(el)*cosf(az));unsigned char*im=malloc(W*HH*3);float si=20;V gT=sunT(v(0,Rg+c1,0),sd);
 V amb=v(0,0,0);{int n=0;for(int i=0;i<8;i++)for(int j=1;j<4;j++){float t=j*.35f,p=i*PI/4;amb=add(amb,atmo(v(cosf(t)*sinf(p),sinf(t),cosf(t)*cosf(p)),sd,0));n++;}amb=mul(amb,si/n);}
 V hz=mul(atmo(v(sinf(az+1.5f),.03f,cosf(az+1.5f)),sd,0),si);V st0=mul(sunT(v(0,Rg+100,0),sd),1);
 printf("{\"sun\":[%.4f,%.4f,%.4f],\"sunCol\":[%.4f,%.4f,%.4f],\"amb\":[%.4f,%.4f,%.4f],\"hor\":[%.4f,%.4f,%.4f]}\n",sd.x,sd.y,sd.z,st0.x*E*si,st0.y*E*si,st0.z*E*si,amb.x*E,amb.y*E,amb.z*E,hz.x*E,hz.y*E,hz.z*E);
 #pragma omp parallel for schedule(dynamic,4)
 for(int y=0;y<HH;y++)for(int x=0;x<W;x++){float ph=((x+.5f)/W)*2*PI-PI,t=1-(y+.5f)/HH;float th=t*t*PI/2; // ufukta daha çok çözünürlük
  V d=v(cosf(th)*sinf(ph),sinf(th),cosf(th)*cosf(ph));V L=mul(atmo(d,sd,0),si);
  V o=v(0,Rg+60,0);float t0=hit(o,d,Rg+c0),t1=hit(o,d,Rg+c1);float T=1;V C=v(0,0,0);float dist=0,dw=0;float mu=dot(d,sd);
  float ph1=.7f*(1-.36f)/powf(1.36f-1.2f*mu,1.5f)*.5f+.35f*(1-.09f)/powf(1.09f+.6f*mu,1.5f)*.5f+.1f*(1-.81f)/powf(1.81f-1.8f*mu,1.5f)*.5f;
  if(t0<90e3){int n=110;float len=fminf(t1-t0,16e3),dt=len/n,j=h3(x,y,7);
   for(int i=0;i<n&&T>.01f;i++){float tt=t0+(i+j)*dt;V p=add(o,mul(d,tt));float s=cloud(p,1);if(s<=0)continue;float od=0,ls=70;V lp=p;for(int k=0;k<7;k++){lp=add(lp,mul(sd,ls));od+=cloud(lp,k<3)*ls;ls*=1.55f;}
    float h=cl((sqrtf(dot(p,p))-Rg-c0)/(c1-c0),0,1);float be=expf(-od)*.75f+expf(-od*.25f)*.22f+expf(-od*.07f)*.07f;float pw=1-expf(-s*dt*2.f-.35f);V sl=mul(gT,si*be*ph1*2.1f*(.4f+.6f*pw)*.55f);V al=mul(amb,(.35f+.75f*h)*(over?.9f:1));
    float a=expf(-s*dt);float wt=T*(1-a);C=add(C,mul(add(sl,al),wt));dist+=tt*wt;dw+=wt;T*=a;}}
  if(dw>0){dist/=dw;float f=1-expf(-dist/(over?26e3f:42e3f));V in=mul(atmo(d,sd,dist),si);(void)in;V bg=L;L=add(mul(bg,T),add(mul(C,1-f),mul(bg,(1-T)*f)));}
  if(night){float r=h3(x*3,y*5,99);if(r>.9985f&&T>.6f){float m=powf(h3(x,y,5),6)*2.2f+.12f;float cc=h3(x,y,31);L=add(L,mul(v(.8f+.3f*cc,.9f,1.2f-.3f*cc),m*T*ss(0,.15f,d.y)/E));}
   float mw=fb(v(d.x*2+4,d.y*2,d.z*2),5),band=expf(-powf((d.x*.6f+d.y*.35f-d.z*.72f)*3.2f,2));L=add(L,mul(v(.75f,.8f,1.f),band*powf(mw,2.5f)*.1f*T*ss(0,.3f,d.y)/E));}
  float q=(h3(x,y,3)-.5f);float*Lp=&L.x;for(int k=0;k<3;k++){float s=sqrtf(fmaxf(0,Lp[k]*E)/4.f)*255;im[(y*W+x)*3+k]=(unsigned char)cl(s+q+.5f,0,255);}}
 FILE*f=fopen(a[1],"wb");fprintf(f,"P6 %d %d 255\n",W,HH);fwrite(im,1,W*HH*3,f);return 0;}
