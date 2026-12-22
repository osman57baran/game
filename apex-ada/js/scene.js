// Dünyanın görsel tarafı
import * as THREE from 'three';
import {mergeGeometries} from './../lib/jsm/BufferGeometryUtils.js';
import {U,patch,shaderMat} from './gfx.js';
import {N,CELL,HALF,SIZE,SH,PLAZA} from './world.js';
import {clamp,lerp,smooth,rng,fbm} from './util.js';
const V3=THREE.Vector3;
export function boxG(w,h,d,x,y,z,ry=0){const g=new THREE.BoxGeometry(w,h,d);if(ry)g.rotateY(ry);g.translate(x,y,z);return g;}
export function tint(g,c){const n=g.attributes.position.count,a=new Float32Array(n*3),k=new THREE.Color(c);for(let i=0;i<n;i++)a.set([k.r,k.g,k.b],i*3);g.setAttribute('color',new THREE.BufferAttribute(a,3));return g;}
export async function loadTex(url,{srgb=true,rep=true,an=4,flip=false}={}){const t=await new THREE.TextureLoader().loadAsync(url);t.colorSpace=srgb?THREE.SRGBColorSpace:THREE.NoColorSpace;if(rep)t.wrapS=t.wrapT=THREE.RepeatWrapping;t.anisotropy=an;t.flipY=flip;return t;}
export class Scenery{
  constructor(world,scene,tex,q){this.w=world;this.s=scene;this.t=tex;this.q=q;this.group=new THREE.Group();scene.add(this.group);
    this.bio=({ada:0,kanyon:1,kar:2,sehir:3})[world.map]||0;U.uBio.value=this.bio;this.dataTextures();this.terrain();this.water();this.roads();this.plaza();this.veg();this.grass();this.rails();this.houses();this.lamps();this.signs();}
  dispose(){this.s.remove(this.group);const M=new Set();this.group.traverse(o=>{if(o.geometry){o.geometry.dispose();o.dispose?.();const l=Array.isArray(o.material)?o.material:[o.material];l.forEach(m=>M.add(m));}});const keep=new Set(Object.values(this.t));for(const m of M){for(const k of['map','emissiveMap'])if(m[k]&&!keep.has(m[k]))m[k].dispose();m.dispose();}for(const k of['uHgt','uT1','uDepth','uVis']){U[k].value?.dispose();U[k].value=null;}}
  add(m,cast=false,recv=true){m.castShadow=cast;m.receiveShadow=recv;m.matrixAutoUpdate=false;m.updateMatrix();this.group.add(m);return m;}
  dataTextures(){const w=this.w,H=w.H,n=N*N;
    const h=U.uHgt.value=new THREE.DataTexture(H,N,N,THREE.RedFormat,THREE.FloatType);h.needsUpdate=true;
    const RD=new Float32Array(n).fill(99);for(const r of w.roads)for(let k=0;k<r.n;k+=2){const ci=(r.x[k]+HALF)/CELL,cj=(r.z[k]+HALF)/CELL;for(let j=Math.max(0,ci*0+cj-9|0);j<cj+9;j++)for(let i=ci-9|0;i<ci+9;i++){const m=j*N+i,d=Math.hypot(i-ci,j-cj)*CELL-r.half;if(d<RD[m])RD[m]=d;}}
    const F=new Float32Array(n);for(let k=0;k<w.nTrees;k++){const t=w.items[k*4+2]&15;if(t>3)continue;const ci=(w.items[k*4]/8+HALF)/CELL|0,cj=(w.items[k*4+1]/8+HALF)/CELL|0;for(let b=-2;b<=2;b++)for(let a=-2;a<=2;a++)F[(cj+b)*N+ci+a]+=.42/(1+a*a+b*b);}
    this.RD=RD;const T=new Uint8Array(n*4),D=new Uint8Array(n);
    for(let j=0;j<N;j++)for(let i=0;i<N;i++){const k=j*N+i,l=H[k-(i>0)],r=H[k+(i<N-1)],u=H[k-(j>0?N:0)],d=H[k+(j<N-1?N:0)];const nx=(l-r)/8,nz=(u-d)/8,q=1/Math.hypot(nx,1,nz);const x=i*CELL-HALF,z=j*CELL-HALF;
      const pd=Math.max(Math.abs(x-PLAZA.x)-PLAZA.hx,Math.abs(z-PLAZA.z)-PLAZA.hz);T[k*4]=(nx*q*.5+.5)*255;T[k*4+1]=(nz*q*.5+.5)*255;T[k*4+2]=clamp(Math.min(RD[k],pd)/40,0,1)*255;T[k*4+3]=clamp(F[k],0,1)*255;D[k]=clamp(-H[k]/14+.15,0,1)*255;}
    const mk=(a,f)=>{const t=new THREE.DataTexture(a,N,N,f,THREE.UnsignedByteType);t.magFilter=THREE.LinearFilter;t.minFilter=THREE.LinearMipmapLinearFilter;t.generateMipmaps=true;t.needsUpdate=true;t.anisotropy=4;return t;};
    U.uT1.value=mk(T,THREE.RGBAFormat);U.uDepth.value=mk(D,THREE.RedFormat);}
  // güneşe bağlı pişirme: R arazi gölgesi, G ağaç/ev gölgesi, B lamba ışığı, A ortam örtüşmesi
  bake(sun){const w=this.w,H=w.H,M=this.q.vis||2048,k=M/N;const el=Math.max(sun.y,.05),hl=Math.hypot(sun.x,sun.z),dx=sun.x/hl,dz=sun.z/hl,sl=el/hl;
    const R=new Float32Array(N*N);for(let j=0;j<N;j++)for(let i=0;i<N;i++){const m=j*N+i;let h=H[m]+.6,s=1,d=1.6;if(H[m]<-3){R[m]=1;continue;}for(let e=0;e<34;e++){const x=i+dx*d|0,y=j+dz*d|0;if(x<0||y<0||x>=N||y>=N)break;const c=h+d*CELL*sl;if(c>w.hmax+4)break;const o=(c-H[y*N+x])/(d*CELL)*16+.5;if(o<s){s=o;if(s<=0){s=0;break;}}d=d*1.12+.55;}R[m]=s;}
    const cv=()=>{const c=document.createElement('canvas');c.width=c.height=M;const g=c.getContext('2d',{willReadFrequently:true});return g;};
    const sp=(col,p)=>{const c=document.createElement('canvas');c.width=c.height=64;const g=c.getContext('2d'),r=g.createRadialGradient(32,32,2,32,32,32);p.forEach(([o,a])=>r.addColorStop(o,`rgba(${col},${a})`));g.fillStyle=r;g.fillRect(0,0,64,64);return c;};
    const g=cv(),a=cv(),b=cv();g.fillStyle=a.fillStyle='#fff';g.fillRect(0,0,M,M);a.fillRect(0,0,M,M);b.fillStyle='#000';b.fillRect(0,0,M,M);
    const S=sp('0,0,0',[[0,.95],[.55,.75],[1,0]]),A=sp('0,0,0',[[0,.62],[.5,.32],[1,0]]),L=sp('255,255,255',[[0,1],[.18,.72],[.5,.2],[1,0]]);const px=x=>(x+HALF)/SIZE*M,PX=M/SIZE;const ang=Math.atan2(-dz,-dx);
    const TH=[9,12,9.5,10,1.3],TR=[4.6,3.2,5,3.4,1.5];
    for(let i=0;i<w.nTrees;i++){const t=w.items[i*4+2]&15,s=w.items[i*4+3]/1000,x=w.items[i*4]/8,z=w.items[i*4+1]/8;if(t>4)continue;const r=TR[t]*s,h=TH[t]*s*.62,len=Math.min(h/sl,46);
      g.save();g.translate(px(x-dx*len),px(z-dz*len));g.rotate(ang);const rl=r*(1+Math.min(1.4,.5/sl)*.6);g.globalAlpha=t===4?.7:1;g.drawImage(S,-rl*PX,-r*PX,2*rl*PX,2*r*PX);g.restore();a.drawImage(A,px(x)-r*1.35*PX,px(z)-r*1.35*PX,2.7*r*PX,2.7*r*PX);}
    for(const h of w.houses){const c=Math.cos(h[2]),s=Math.sin(h[2]);for(const [G,o,al] of[[g,(h[5]*3+1)*.5/sl,.85],[a,0,.5]]){const tw=h[5]>3,mxo=tw?75:24,st=G===g?(tw?14:6):1;for(let e=0;e<st;e++){const f=G===g?(e+1)/st*2*Math.min(o,mxo):0;G.save();G.translate(px(h[0]-dx*f),px(h[1]-dz*f));G.rotate(-h[2]);G.globalAlpha=al;G.fillStyle='#000';for(const [p,q] of G===g?[[0,al]]:[[4.2,.14],[2.6,.2],[1.1,.26]]){G.globalAlpha=q;G.fillRect(-(h[3]+p)*PX,-(h[4]+p)*PX,2*(h[3]+p)*PX,2*(h[4]+p)*PX);}G.restore();}}}
    b.globalCompositeOperation='lighter';b.globalAlpha=this.bio===3?.5:1;for(const l of w.lamps){const r=17;b.drawImage(L,px(l[0]+l[3]*2.2)-r*PX,px(l[1]+l[4]*2.2)-r*PX,2*r*PX,2*r*PX);}
    for(const [x,z] of this.floods||[]){b.globalAlpha=.9;b.drawImage(L,px(x)-60*PX,px(z)-60*PX,120*PX,120*PX);}b.globalAlpha=1;
    const gd=g.getImageData(0,0,M,M).data,ad=a.getImageData(0,0,M,M).data,bd=b.getImageData(0,0,M,M).data,o=new Uint8Array(M*M*4);
    for(let j=0;j<M;j++){const y=Math.min(N-1.001,j/k),y0=y|0,fy=y-y0,y1=Math.min(N-1,y0+1);for(let i=0;i<M;i++){const x=Math.min(N-1.001,i/k),x0=x|0,fx=x-x0,x1=Math.min(N-1,x0+1);const q=(j*M+i)*4;const r=(R[y0*N+x0]*(1-fx)+R[y0*N+x1]*fx)*(1-fy)+(R[y1*N+x0]*(1-fx)+R[y1*N+x1]*fx)*fy;o[q]=clamp(r,0,1)*255;o[q+1]=gd[q];o[q+2]=bd[q];o[q+3]=ad[q];}}
    this.visData=o;this.visM=M;const t=new THREE.DataTexture(o,M,M,THREE.RGBAFormat,THREE.UnsignedByteType);t.magFilter=THREE.LinearFilter;t.minFilter=THREE.LinearMipmapLinearFilter;t.generateMipmaps=true;t.anisotropy=4;t.needsUpdate=true;U.uVis.value?.dispose();U.uVis.value=t;}
  vis(x,z){const M=this.visM,i=clamp((x+HALF)/SIZE*M|0,0,M-1),j=clamp((z+HALF)/SIZE*M|0,0,M-1),k=(j*M+i)*4,o=this.visData;return[o[k]/255,o[k+1]/255,o[k+2]/255,o[k+3]/255];}
  terrain(){const t=this.t;const m=new THREE.MeshStandardMaterial({roughness:.95,metalness:0});
    m.defines={...m.defines,BIO:this.bio};patch(m,{key:'terrain'+this.bio,uni:{tA:{value:t.asphalt},tG:{value:t.grass},tR:{value:t.rock},tD:{value:t.dirt},nR:{value:t.rockN},nD:{value:t.dirtN}},
      vert:'attribute vec4 aC;uniform highp sampler2D uHgt;uniform sampler2D uT1;',
      vnormal:'vec2 gx=aC.xy+position.xz*aC.z;ivec2 gi=ivec2(clamp(gx,vec2(0.),vec2(1023.)));vec4 tt=texture2D(uT1,(gx+.5)/1024.);vec2 nn=tt.xy*2.-1.;objectNormal=vec3(nn.x,sqrt(max(.05,1.-dot(nn,nn))),nn.y);',
      vmain:'transformed=vec3(gx.x*4.-2048.,texelFetch(uHgt,gi,0).r-position.y*aC.z*3.,gx.y*4.-2048.);',
      frag:`uniform sampler2D uT1,tG,tR,tD,nR,nD,tA;vec3 tn;float gRough,gWetT;`,
      color:`vec2 P=vWP.xz;vec4 t1=texture2D(uT1,(P+2050.)/4096.);vec2 n2=t1.xy*2.-1.;tn=normalize(vec3(n2.x,sqrt(max(.05,1.-dot(n2,n2))),n2.y));
        float dist=distance(vWP,cameraPosition);float sl=1.-tn.y;float m1=vn(P*.021),m2=vn(P*.13+7.),m3=vn(P*.0043+3.);
        float nf=smoothstep(140.,30.,dist)*uDet;vec3 px=dFdx(vWP),py=dFdy(vWP);
        vec3 g1=texture2D(tG,P*.27).rgb,g2=texture2D(tG,P.yx*.043+.3).rgb;vec3 d1=texture2D(tD,P*.33).rgb;vec3 dt=d1;float gl=dot(g1,vec3(.33));
        #if BIO==1
        vec3 gr=mix(vec3(.60,.315,.165),vec3(.72,.47,.27),smoothstep(.25,.75,m1*.6+m3*.4))*(.50+dt.g*1.9);float rip=sin((P.x*.8+P.y*.5+vn(P*.11)*7.)*2.6);gr*=1.+.07*rip*nf*smoothstep(.12,.03,sl);gr=mix(gr,gr*vec3(.72,.62,.55),smoothstep(.55,.8,m2)*.5);
        #elif BIO==2
        vec3 gr=vec3(.72,.77,.86)*(.86+.12*m1+.08*m2)*(.93+.14*gl);
        #else
        vec3 gr=mix(g2,g1,.35+.4*nf)*vec3(.86,.78,.66);gr*=.55+gr.g*2.6;gr*=.96+.42*m1;
        vec3 dry=vec3(dot(gr,vec3(.34,.5,.16)))*vec3(1.62,1.24,.66);float dq=smoothstep(.34,.80,m1*.38+m3*.42+m2*.22+(vn(P*.9)-.5)*.16);gr=mix(gr,dry,dq*.85);gr*=.72+.5*m2*.6+.22*m1;
        #endif
        float wr=smoothstep(.16,.30,sl+(m2-.5)*.13+(gl-.2)*.12);
        #if BIO==1
        wr=smoothstep(.10,.22,sl+(m2-.5)*.08);
        #endif
        float wd=smoothstep(.55,.95,t1.a+(m2-.5)*.5)*.62+smoothstep(.09,.2,sl+(m2-.5)*.1)*.5+smoothstep(.155,.02,t1.b+(vn(P*.6)-.5)*.13+(gl-.2)*.1)*.8;
        dt=mix(dt,dt*vec3(.72,.60,.42),t1.a);
        #if BIO==1
        dt=gr*vec3(.86,.80,.76);
        #elif BIO==2
        wd=smoothstep(.10,.02,t1.b+(vn(P*.6)-.5)*.10)*.55;dt=mix(vec3(.42,.43,.46),dt,.45);
        #endif
        vec3 col=mix(gr,dt,clamp(wd,0.,1.));
        #if BIO==3
        float pv=smoothstep(.055,.03,sl)*smoothstep(1420.,1330.,length(P))*smoothstep(.68,.63,vn(P*.0065+5.))*step(5.,vWP.y);if(pv>0.){vec3 pc=texture2D(tA,P*.21).rgb*(1.35+.35*m2)*vec3(1.02,1.,.96);vec2 jt=abs(fract(P*.4)-.5);vec2 aw=fwidth(P*.4)+.012;float jl=max(smoothstep(.5-aw.x,.5,jt.x),smoothstep(.5-aw.y,.5,jt.y));pc*=1.-.35*jl*nf;pc*=.85+.25*h21(floor(P*.4+.5))*nf+.1*(1.-nf);col=mix(col,pc,pv);}
        #endif
        #if BIO!=1
        float sa=smoothstep(4.6,2.6,vWP.y+(m2-.5)*2.4);if(sa>0.){vec3 sand=vec3(.60,.49,.33)*(.78+.4*texture2D(tD,P*.11).g+.15*vn(P*3.));sand*=mix(.52,1.,smoothstep(.15,1.3,vWP.y));
        #if BIO==2
        sand=mix(vec3(.16,.17,.19),vec3(.30,.31,.33),m2);
        #endif
        col=mix(col,sand,sa);}
        #else
        float sa=0.;
        #endif
        vec2 dn=(texture2D(nD,P*.33).xy*2.-1.)*.55*nf;
        if(wr>.01){vec3 bw=pow(abs(tn),vec3(7.));bw/=bw.x+bw.y+bw.z;
          // tek eksen: komşu eksenler gürültüyle karışır, zamansal birikim yumuşatır (3 yerine 1 okuma)
          float br=ign(gl_FragCoord.xy);int ax=br<bw.x?0:br<bw.x+bw.y?1:2;vec2 rq=ax==0?vWP.zy:ax==1?vWP.xz:vWP.xy,rx=ax==0?px.zy:ax==1?px.xz:px.xy,ry=ax==0?py.zy:ax==1?py.xz:py.xy;
          #define TR(S,k) textureGrad(S,rq*k,rx*k,ry*k).rgb
          vec3 rk=TR(tR,.055);if(nf>.01)rk=mix(rk,TR(tR,.31)*1.25*rk*3.3,.45*nf);
          #if BIO==1
          float bb=vWP.y*.15+vn(P*.011)*2.2+vn(P*.06)*.5,s1=vn(vec2(bb*1.6,3.)),s2=vn(vec2(bb*5.3,9.)),s3=vn(vec2(vWP.y*2.1,vn(P*.09)*2.));rk=vec3(dot(rk,vec3(.33)))*4.1*mix(vec3(.46,.165,.085),vec3(.74,.45,.27),smoothstep(.3,.7,s1))*(.72+.5*s2)*(.86+.28*s3);
          #elif BIO==2
          rk*=vec3(.62,.66,.74);
          #else
          rk*=mix(vec3(1.),vec3(1.12,1.,.86),vn(vWP.xy*.05+vWP.z*.03));
          #endif
          col=mix(col,rk,wr);if(uDet>.5)dn=mix(dn,(textureGrad(nR,rq*.055,rx*.055,ry*.055).xy*2.-1.)*1.1,wr);
          #if BIO==2
          col=mix(col,vec3(.72,.77,.86)*(.9+.15*m2),smoothstep(.36,.24,sl+(m2-.5)*.16+(vn(P*.7)-.5)*.10)*wr);
          #endif
        }
        gWetT=uWet*(1.-wr*.4);col*=1.-.38*gWetT;diffuseColor.rgb=col;gRough=mix(BIO==2?.62:.95,.55,gWetT*.8);
        tn=normalize(tn+vec3(dn.x,0.,-dn.y)*mix(BIO==2?.35:.7,.9,wr)+(gl-.25)*vec3(.5,0.,.5)*nf*(1.-wr)*(1.-sa)*(BIO==2?.25:1.));`,
      rough:'roughnessFactor=gRough;',normal:'normal=normalize((viewMatrix*vec4(tn,0.)).xyz);'});
    const mk=st=>{const n=32/st,P=[],I=[];const id=(i,j)=>j*(n+1)+i;for(let j=0;j<=n;j++)for(let i=0;i<=n;i++)P.push(i*st,0,j*st);
      for(let j=0;j<n;j++)for(let i=0;i<n;i++){const a=id(i,j),b=id(i+1,j),c=id(i,j+1),d=id(i+1,j+1);I.push(a,c,b,b,c,d);}
      const ed=[];for(let i=0;i<=n;i++)ed.push([id(i,0),i,0]);const sk=(list,fl)=>{const b=P.length/3;for(const[k]of list)P.push(P[k*3],st,P[k*3+2]);for(let i=0;i<list.length-1;i++){const a=list[i][0],c=list[i+1][0],e=b+i,f=b+i+1;fl?I.push(a,e,c,c,e,f):I.push(a,c,e,c,f,e);}};
      sk(ed,false);sk(Array.from({length:n+1},(_,i)=>[id(i,n)]),true);sk(Array.from({length:n+1},(_,i)=>[id(0,i)]),true);sk(Array.from({length:n+1},(_,i)=>[id(n,i)]),false);
      const g=new THREE.InstancedBufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(P,3));g.setAttribute('normal',new THREE.Float32BufferAttribute(P.map((_,i)=>i%3===1?1:0),3));g.setIndex(I);const a=new THREE.InstancedBufferAttribute(new Float32Array(1024*4),4);a.setUsage(THREE.DynamicDrawUsage);g.setAttribute('aC',a);g.instanceCount=0;return g;};
    m.side=THREE.DoubleSide;this.tl=[1,2,4,8].map(st=>{const me=new THREE.Mesh(mk(st),m);me.frustumCulled=false;me.renderOrder=1;this.add(me);return me;});
    const H=this.w.H;this.ch=[];for(let j=0;j<32;j++)for(let i=0;i<32;i++){let a=1e9,b=-1e9;for(let y=0;y<=32;y++)for(let x=0;x<=32;x++){const h=H[Math.min(N-1,j*32+y)*N+Math.min(N-1,i*32+x)];if(h<a)a=h;if(h>b)b=h;}if(b<-9)continue;this.ch.push({i,j,s:new THREE.Sphere(new V3(i*128-HALF+64,(a+b)/2,j*128-HALF+64),Math.hypot(91,(b-a)/2))});}
    this.fr=new THREE.Frustum();this.mt=new THREE.Matrix4();}
  water(){const m=shaderMat({uniforms:{nM:{value:this.t.water},uOff:{value:new THREE.Vector2()}},vertexShader:'varying vec3 vWP;void main(){vWP=(modelMatrix*vec4(position,1.)).xyz;gl_Position=projectionMatrix*viewMatrix*vec4(vWP,1.);}',
      fragmentShader:`uniform sampler2D nM,uDepth,uSky;
      vec3 skyC(vec3 n){n.y=abs(n.y);float t=sqrt(asin(clamp(n.y,0.,1.))/1.5707963);vec3 c=textureLod(uSky,vec2(atan(n.x,n.z)/6.2831853+.5,clamp(t,.01,.99)),3.).rgb;return c*c*4.;}
      void main(){vec2 P=vWP.xz;float dist=distance(vWP,cameraPosition);float dp=(any(greaterThan(abs(P),vec2(2040.)))?1.:texture2D(uDepth,(P+2050.)/4096.).r)*14.-2.1;
        vec3 a=texture2D(nM,P*.055+uTime*vec2(.022,.013)).xyz+texture2D(nM,P*.021-uTime*vec2(.009,.012)).xyz+texture2D(nM,P*.0061+uTime*vec2(.003,-.002)).xyz-1.5;a.xy*=mix(.62,.16,smoothstep(20.,900.,dist));vec3 n=normalize(vec3(a.x,1.15,a.y));
        vec3 V=normalize(cameraPosition-vWP);float F=.02+.98*pow(1.-max(dot(n,V),0.),5.);F=mix(F,F*.7,smoothstep(100.,2000.,dist));vec3 R=reflect(-V,n);vec3 refl=skyC(R);
        float lit=.35+.65*max(uSun.y,0.);vec3 deep=vec3(.004,.028,.045),sh=vec3(.05,.27,.27);vec3 body=mix(sh,deep,1.-exp(-max(dp,0.)*.36));body=body*(uSunCol*lit*.35+uAmbUp*1.4);
        vec3 h=normalize(V+uSun);float sp=pow(max(dot(n,h),0.),420.)*9.+pow(max(dot(n,h),0.),60.)*.12;
        vec3 c=mix(body,refl,F)+uSunCol*sp;float w=sin(dp*2.6-uTime*.9+vn(P*.09)*5.)*.5+.5;float fo=smoothstep(1.5,.0,dp)*(.35+.65*w)*smoothstep(.25,.75,vn(P*1.3+uTime*.2)*.55+vn(P*.34)*.6);c=mix(c,(uSunCol*lit*.3+uAmbUp)*.85,clamp(fo,0.,1.)*.85);
        if(uBio>.5&&uBio<1.5)c=vec3(.62,.36,.2)*(uSunCol*max(uSun.y,.05)*.32+uAmbUp);gl_FragColor=vec4(applyFog(c,vWP),1.);}`});
    const g=new THREE.RingGeometry(1,9000,48,10);g.rotateX(-Math.PI/2);const q=new THREE.PlaneGeometry(18000,18000,8,8);q.rotateX(-Math.PI/2);this.sea=this.add(new THREE.Mesh(q,m),false,false);this.sea.renderOrder=1.6;this.sea.position.y=.0;this.sea.updateMatrix();}
  roadMat(plaza){const t=this.t;const m=new THREE.MeshStandardMaterial({roughness:.9,metalness:0});if(plaza)m.defines={...m.defines,PLAZA:1};
    return patch(m,{key:'road'+(plaza?'P':''),uni:{tA:{value:t.asphalt},nA:{value:t.asphaltN},tD:{value:t.dirt},tG:{value:t.grass}},
      vert:'attribute vec4 aR;varying vec4 vR;attribute vec3 aT;varying vec3 vT;',vmain:'vR=aR;vT=aT;',
      frag:`uniform sampler2D tA,nA,tD,tG;varying vec4 vR;varying vec3 vT;float gR,gRef;vec3 gN;
        float ln(float x,float c,float w){float a=fwidth(x)*.75+.004;return smoothstep(w+a,w-a,abs(x-c));}`,
      color:`float d=vR.x,s=vR.y,hw=vR.z,ad=abs(d);vec2 P=vWP.xz;float dist=distance(vWP,cameraPosition);float nf=smoothstep(90.,15.,dist);
        vec2 uv=P*.25;vec3 a1=texture2D(tA,uv).rgb,a2=texture2D(tA,P.yx*.071+.4).rgb;vec4 nt=texture2D(nA,uv);
        #ifdef PLAZA
        float big=vn(P*.05)*.6+vn(P*.31)*.4;vec3 as=mix(a1,a2,.35)*(.8+.4*big);float edge=0.;
        float rub=smoothstep(.5,.8,vn(vec2(length(P-vec2(-38.,1112.))*1.1,3.)))*smoothstep(26.,20.,length(P-vec2(-38.,1112.)))*smoothstep(8.,12.,length(P-vec2(-38.,1112.)));as*=1.-.45*rub;
        float L=length(P-vec2(-38.,1112.));float mk=ln(L,8.,.09)+ln(L,24.,.09)*step(.5,fract(atan(P.y-1112.,P.x+38.)*9.));vec2 e=P-vec2(52.,1086.);if(abs(e.x)<34.&&abs(e.y)<11.){float gx=abs(fract(e.x/3.+.5)-.5)*3.;mk+=smoothstep(.09,.05,gx)*step(5.,abs(e.y))+ln(abs(e.y),11.,.06);}mk=clamp(mk,0.,1.);vec3 lc=vec3(.72);
        #else
        float big=vn(vec2(s*.031,d*.22))*.6+vn(vec2(s*.17,d*.6))*.4;vec3 as=mix(a1,a2,.35)*(.78+.42*big);
        float tr=smoothstep(.62,.0,abs(abs(ad-hw*.5)-.78));as*=1.-.17*tr;as=mix(as,as*vec3(.55),smoothstep(.72,.8,vn(vec2(s*.045,floor(d*.7)*3.)))*.35);
        float cr=abs(vn(vec2(s*.8,d*1.3))-.5);cr=smoothstep(.012,.0,cr)*smoothstep(.55,.8,vn(vec2(s*.02,d*.1+4.)));float seam=ln(d+.06*vn(vec2(s*.3,1.)),.22,.018)*.7;as*=1.-.55*max(cr,seam)*nf;
        float edge=smoothstep(hw-.32,hw+.12,ad+(vn(P*2.3)-.5)*.5+(vn(P*9.)-.5)*.16);
        float wear=.35+.65*smoothstep(.28,.5,vn(P*5.)*.5+vn(P*1.1)*.5+.12);
        float mk=ln(ad,hw-.42,.075)*(d>0.?vT.y:vT.x);float sol=vT.z;float da=step(.62,fract(s/12.));float dw=clamp(12./max(fwidth(s),1e-3)*.02,0.,1.);da=mix(.38,da,dw);mk=max(mk,mix(ln(d,0.,.07)*da,max(ln(d,-.13,.06),ln(d,.13,.06)),sol)*vT.x);mk*=wear;vec3 lc=mix(vec3(.74,.73,.69),vec3(.74,.73,.69),0.);
        #endif
        as=mix(as,lc,mk*.9);vec3 gv=texture2D(tD,P*.42).rgb*vec3(.95,.93,.9);vec3 gg=texture2D(tG,P*.3).rgb*vec3(.8,.74,.62);float so=smoothstep(hw+1.1,hw+3.,ad+(vn(P*1.1)-.5)*1.7+(gg.g-.2)*.8);if(uBio>.5){if(uBio<1.5){gv=mix(vec3(.62,.35,.19),vec3(.70,.45,.26),big)*(.5+gv.g*1.5);gg=gv;as=mix(as,gv,smoothstep(.52,.80,vn(P*.21)*.6+vn(P*1.3)*.2+smoothstep(hw-2.2,hw,ad)*.35)*.62);}else if(uBio<2.5){vec3 sn=vec3(.70,.75,.84)*(.9+.15*vn(P*1.7));gv=mix(gv*.7,sn,.62+.3*vn(P*.8));gg=sn;as=mix(as*.82,sn*.86,smoothstep(.55,.82,vn(P*.19)*.5+vn(P*.9)*.22+smoothstep(hw-1.6,hw,ad)*.42)*.8);}else{gv=vec3(.27)*(.8+.4*vn(P*2.));gg=gv*1.05;}}
        gv=mix(gv,gg,so);
        vec3 col=mix(as,gv,edge);
        float pud=smoothstep(.60,.70,vn(P*.16)*.55+vn(P*.47)*.3+.17*(1.-abs(abs(ad-hw*.5)-.78))*.8+vn(P*2.)*.06)*(1.-edge);float w=uWet;
        col*=mix(1.,mix(.42,.7,edge),w);gR=mix(mix(.62+.36*nt.b,.96,edge),mix(mix(.22,.05,pud),.6,edge),w);if(w<.01)gR=mix(gR,.55,mk*.4*(1.-edge));
        gRef=w*(1.-edge)*mix(.42,1.,pud);
        diffuseColor.rgb=col;vec2 nn=(nt.xy*2.-1.)*mix(.55,.8,edge)*nf*mix(1.,mix(.35,.0,pud),w*(1.-edge));gN=vec3(nn.x,0.,-nn.y);
        #ifdef RIPPLE
        {vec2 rp=P*3.5;vec2 ri=floor(rp),rf=fract(rp)-.5;float rt=fract(uTime*1.7+h21(ri));float rl=length(rf-(vec2(h21(ri+2.),h21(ri+9.))-.5)*.5);float rr=sin((rl-rt*.45)*50.)*smoothstep(.07,.0,abs(rl-rt*.45))*(1.-rt);gN.xz+=normalize(rf+1e-3)*rr*.22*gRef*smoothstep(26.,6.,dist);}
        #endif
        `,
      rough:'roughnessFactor=gR;',normal:'normal=normalize(normal+(viewMatrix*vec4(gN,0.)).xyz);',
      end:'gl_FragColor.a=1.-gRef*.8*step(vWP.y+.2,cameraPosition.y);'});}
  roads(){this.rm=this.roadMat(false);const w=this.w;for(let ri=0;ri<w.roads.length;ri++){const r=w.roads[ri],o=w.roads[1-ri],n=r.n,seg=64;const cr=[-1,-.0,0,0,0,0,0];
      const L=[-(r.half+SH),-(r.half+SH*.5),-r.half,-r.half*.5,0,r.half*.5,r.half,r.half+SH*.5,r.half+SH];
      const nearO=new Float32Array(n);for(let i=0;i<n;i++){let m=1e9;const ks=ri?null:[0,o.n-1];if(ri)m=Math.min(i,n-1-i)*2;else for(const k of ks)m=Math.min(m,Math.hypot(r.x[i]-o.x[k],r.z[i]-o.z[k]));nearO[i]=m;}
      for(let a=0;a<(r.closed?n:n-1);a+=seg){const P=[],Nn=[],R=[],T=[],I=[];const m=Math.min(seg,(r.closed?n:n-1)-a);
        for(let k=0;k<=m;k++){const i=w.idx(r,a+k),i1=w.idx(r,i+1),i0=w.idx(r,i-1);const sl=(r.h[i1]-r.h[i0])/(2*r.step);
          for(const d of L){const ad=Math.abs(d),dd=clamp(d,-r.half,r.half);let y=r.h[i]+r.bank[i]*dd-dd*dd*.0012;if(ad>r.half){const t=(ad-r.half)/SH;y-=.02+t*t*.55;}
            if(ri)y-=.035*smooth(26,12,nearO[i]);P.push(r.x[i]-r.tz[i]*d,y,r.z[i]+r.tx[i]*d);const b=r.bank[i]-2*dd*.0012-(ad>r.half?Math.sign(d)*.2:0);let nx=-(sl*r.tx[i]-b*r.tz[i]),nz=-(sl*r.tz[i]+b*r.tx[i]);const l=1/Math.hypot(nx,1,nz);Nn.push(nx*l,l,nz*l);
            R.push(d,(a+k)*2,r.half,0);let ml=1,mr=1;if(ri){ml=mr=smooth(9,14,nearO[i]);}else if(nearO[i]<13){const dx=o.x[nearO[i]===Math.hypot(r.x[i]-o.x[0],r.z[i]-o.z[0])?6:o.n-7]-r.x[i],dz=o.z[nearO[i]===Math.hypot(r.x[i]-o.x[0],r.z[i]-o.z[0])?6:o.n-7]-r.z[i];(-dx*r.tz[i]+dz*r.tx[i])>0?mr=smooth(6,8,nearO[i]):ml=1;if((-dx*r.tz[i]+dz*r.tx[i])<=0)ml=smooth(6,8,nearO[i]);}
            T.push(ml,mr,smooth(.0045,.0075,Math.abs(r.curv[i])));}}
        const q=L.length;for(let k=0;k<m;k++)for(let e=0;e<q-1;e++){const b=k*q+e;I.push(b,b+1,b+q,b+1,b+q+1,b+q);}
        const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(P,3));g.setAttribute('normal',new THREE.Float32BufferAttribute(Nn,3));g.setAttribute('aR',new THREE.Float32BufferAttribute(R,4));g.setAttribute('aT',new THREE.Float32BufferAttribute(T,3));g.setIndex(I);this.add(new THREE.Mesh(g,this.rm)).renderOrder=-3;}}}
  plaza(){this.pm=this.roadMat(true);const P=PLAZA,g=new THREE.PlaneGeometry(P.hx*2,P.hz*2,24,16);g.rotateX(-Math.PI/2);g.translate(P.x,this.w.plazaH-.015,P.z);const n=g.attributes.position.count,R=new Float32Array(n*4),T=new Float32Array(n*3);for(let i=0;i<n;i++)R[i*4+2]=1e4;g.setAttribute('aR',new THREE.BufferAttribute(R,4));g.setAttribute('aT',new THREE.BufferAttribute(T,3));this.add(new THREE.Mesh(g,this.pm)).renderOrder=-3;}
  veg(){const t=this.t,w=this.w,meta=t.treeMeta,bin=t.treeBin;const sway='float hh=max(transformed.y,0.);';
    const geo=e=>{const g=new THREE.InstancedBufferGeometry();g.setAttribute('position',new THREE.BufferAttribute(new Float32Array(bin,e.p[0],e.p[1]),3));const nr=new Int8Array(bin,e.n[0],e.n[1]);g.setAttribute('normal',new THREE.BufferAttribute(nr,3,true));g.setAttribute('uv',new THREE.BufferAttribute(new Float32Array(bin,e.u[0],e.u[1]),2));g.setAttribute('aAo',new THREE.BufferAttribute(new Uint8Array(bin,e.a[0],e.a[1]),1,true));g.setIndex(new THREE.BufferAttribute(new Uint16Array(bin,e.i[0],e.i[1]),1));return g;};
    const FADE='float fd=distance(vWP.xz,cameraPosition.xz);if(smoothstep(uLod*.86,uLod,fd)>ign(gl_FragCoord.xy))discard;';
    this.lod={value:this.q.treeLod};
    const lm=new THREE.MeshLambertMaterial({map:t.leaf,alphaTest:.42,side:THREE.DoubleSide});lm.alphaToCoverage=false;
    patch(lm,{key:'leaf',lam:true,uni:{uLod:this.lod},vert:'attribute float aAo;varying float vAo;varying float vTi;uniform float uTime,uWind;',
      vmain:`vAo=aAo;vec3 ip=vec3(instanceMatrix[3]);vTi=fract(ip.x*.37+ip.z*.71);{float a=uTime*1.7+ip.x*.3+ip.z*.2;transformed.xz+=vec2(sin(a),cos(a*.83))*transformed.y*transformed.y*.0011*uWind;transformed+=normal*sin(uTime*5.+position.x*3.+position.z*2.+ip.x)*.035*uWind;}`,
      frag:'varying float vAo,vTi;uniform float uLod;',pre:FADE,
      color:'if(uBio>1.5&&uBio<2.5)diffuseColor.rgb=mix(diffuseColor.rgb*.8,vec3(.78,.83,.92),smoothstep(-.05,.55,vN0.y+(vTi-.5)*.3)*.86);else diffuseColor.rgb*=mix(vec3(.80,.86,.78),vec3(1.06,.93,.80),vTi)*.80;diffuseColor.rgb=mix(vec3(dot(diffuseColor.rgb,vec3(.3,.6,.1))),diffuseColor.rgb,.82);',
      normal:'normal=normalize((viewMatrix*vec4(vN0,0.)).xyz);',
      maps:'{vec3 Vd=normalize(cameraPosition-vWP);float tl=pow(max(dot(-Vd,uSun),0.),3.)*.9+.22;reflectedLight.directDiffuse+=diffuseColor.rgb*(uBio>1.5&&uBio<2.5?vec3(.5,.55,.62):vec3(1.05,1.05,.42))*uSunCol*tl*gVis.r*gVis.g*vAo*.27;reflectedLight.directDiffuse*=mix(.45,1.,vAo);}',aoMul:'vAo'});
    // yaprak normalini yüzey yönünden bağımsız kullan
    const ob=lm.onBeforeCompile;lm.onBeforeCompile=s=>{ob(s);s.vertexShader=s.vertexShader.replace('void main() {','varying vec3 vN0;\nvoid main() {').replace('#include <project_vertex>','vN0=normalize(mat3(instanceMatrix)*normal);\n#include <project_vertex>');s.fragmentShader='varying vec3 vN0;\n'+s.fragmentShader;};
    const bm=c=>patch(new THREE.MeshLambertMaterial({map:t.bark,color:c}),{key:'bark',lam:true,uni:{uLod:this.lod},vert:'attribute float aAo;uniform float uTime,uWind;',vmain:'{vec3 ip=vec3(instanceMatrix[3]);float a=uTime*1.7+ip.x*.3+ip.z*.2;transformed.xz+=vec2(sin(a),cos(a*.83))*transformed.y*transformed.y*.0011*uWind;}',frag:'uniform float uLod;',pre:FADE});
    const bark=bm(0xffffff),birch=bm(0xffffff);birch.map=t.barkW;const cap=this.q.treeMax;
    this.near=meta.map((e,k)=>{const mk=(g,m)=>{const i=new THREE.InstancedMesh(g,m,cap);i.count=0;i.frustumCulled=false;i.instanceMatrix.setUsage(THREE.DynamicDrawUsage);i.castShadow=true;i.receiveShadow=true;i.renderOrder=.5;i.castN=0;i.onBeforeShadow=function(){this._c=this.count;this.count=this.castN;};i.onAfterShadow=function(){this.count=this._c;};i.matrixAutoUpdate=false;this.group.add(i);return i;};return[mk(geo(e.leaf),lm),mk(geo(e.bark),k===3?birch:bark)];});
    // kayalar
    {const g=new THREE.IcosahedronGeometry(1,2);const p=g.attributes.position;const s=1;for(let i=0;i<p.count;i++){const v=new V3().fromBufferAttribute(p,i);const n=fbm(v.x*1.3+v.z*2.1+5,v.y*1.4-v.z*.8,3)*.55+fbm(v.x*3+9,v.y*3+v.z*3,2)*.16;v.multiplyScalar(1+n);v.y*=.72;p.setXYZ(i,v.x,v.y,v.z);}g.computeVertexNormals();const h=g;h.deleteAttribute('uv');
      const m=patch(new THREE.MeshStandardMaterial({roughness:.93}),{key:'rock',uni:{tR:{value:t.rock}},frag:'uniform sampler2D tR;varying vec3 vOb;',vert:'varying vec3 vOb;',vmain:'vOb=vec3(instanceMatrix*vec4(transformed,0.));',color:'vec3 gn=abs(normalize(cross(dFdx(vWP),dFdy(vWP))));gn=pow(gn,vec3(3.));gn/=gn.x+gn.y+gn.z;vec3 rc=texture2D(tR,vWP.zy*.22).rgb*gn.x+texture2D(tR,vWP.xz*.22).rgb*gn.y+texture2D(tR,vWP.xy*.22).rgb*gn.z;rc*=.55+.55*smoothstep(-.4,.9,vOb.y);diffuseColor.rgb=mix(rc,vec3(.13,.16,.05),smoothstep(.45,.9,vOb.y+vn(vWP.xz*2.)*.5-.3)*.55)*(1.-.35*uWet);if(uBio>.5&&uBio<1.5)diffuseColor.rgb=vec3(dot(rc,vec3(.33)))*4.*mix(vec3(.50,.20,.11),vec3(.68,.40,.24),vn(vWP.xy*1.7+vWP.z));else if(uBio>1.5&&uBio<2.5)diffuseColor.rgb=mix(rc*.7,vec3(.72,.77,.86),smoothstep(.15,.5,vOb.y+vn(vWP.xz*2.)*.4-.2));'});
      this.rock=new THREE.InstancedMesh(h,m,220);this.rock.count=0;this.rock.frustumCulled=false;this.rock.castShadow=this.rock.receiveShadow=true;this.rock.matrixAutoUpdate=false;this.group.add(this.rock);}
    this.cactus=null;if(this.bio===1){const G=[],rib=(r0,h,x,y,z,rx=0,rz=0)=>{const g=new THREE.CapsuleGeometry(r0,h,5,22),p=g.attributes.position;for(let i=0;i<p.count;i++){const a=Math.atan2(p.getZ(i),p.getX(i)),k=1+.13*Math.cos(a*11);p.setX(i,p.getX(i)*k);p.setZ(i,p.getZ(i)*k);}g.rotateX(rx);g.rotateZ(rz);g.translate(x,y,z);return g;};G.push(rib(.27,3.7,0,2.0,0),rib(.17,.5,.5,1.75,0,0,Math.PI/2),rib(.18,1.2,.86,2.5,0),rib(.16,.4,-.45,2.3,.05,0,Math.PI/2),rib(.17,.8,-.76,2.85,.05));const g=mergeGeometries(G);g.computeVertexNormals();
      const m=patch(new THREE.MeshStandardMaterial({color:0x53703a,roughness:.85}),{key:'cactus',color:'diffuseColor.rgb*=.75+.5*vn(vWP.xz*3.+vWP.y);'});this.cactus=new THREE.InstancedMesh(g,m,260);this.cactus.count=0;this.cactus.frustumCulled=false;this.cactus.castShadow=this.cactus.receiveShadow=true;this.cactus.matrixAutoUpdate=false;this.group.add(this.cactus);}
    // uzak ağaç kartları
    const im=shaderMat({uniforms:{tC:{value:t.impC},tN:{value:t.impN},uLod:this.lod,uH:{value:meta.map(e=>new THREE.Vector2(e.r,e.h))}},side:THREE.DoubleSide,
      vertexShader:`attribute vec4 aP;attribute vec4 aQ;uniform vec2 uH[5];uniform float uTime,uWind;varying vec3 vWP;varying vec2 vU;varying vec4 vQ;varying vec3 vRt,vFw;varying vec3 vB;
        void main(){int k=int(aQ.x+.5);float r=uH[k].x*aP.w;vec3 c=aP.xyz;vec3 dv=cameraPosition-c;dv.y=0.;vec3 f=normalize(dv);vec3 rt=vec3(f.z,0.,-f.x);float th=atan(f.x,f.z)-aQ.y;float a=th/6.2831853*8.;float cell=floor(a+.5);
          vec3 p=c+rt*position.x*r+vec3(0.,1.,0.)*position.y*2.*r;p+=rt*sin(uTime*1.6+c.x)*position.y*position.y*.12*uWind;
          vWP=p;float cl=mod(cell,8.);vU=vec2((cl+position.x*.496+.5)/8.,1.-(float(k)+1.-position.y*.992-.004)/5.);vU.y=(float(k)+1.-position.y*.99-.005)/5.;vQ=aQ;vRt=rt;vFw=f;vB=vec3(position.x,position.y,0.);gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);}`,
      fragmentShader:`uniform sampler2D tC,tN;uniform float uLod;varying vec2 vU;varying vec4 vQ;varying vec3 vRt,vFw,vB;
        void main(){float fd=distance(vWP.xz,cameraPosition.xz);float lo=vQ.x>3.5?uLod*.62:uLod;if(smoothstep(uLod*.86,uLod,fd)<=ign(gl_FragCoord.xy))discard;vec4 c=texture2D(tC,vU);float at=mix(.45,.24,smoothstep(60.,420.,fd));if(c.a<at){if(vQ.x>3.5||vB.y>.42||abs(vB.x)>max(.022,fwidth(vB.x)*.55))discard;c=vec4(vQ.x>2.5?vec3(.62,.60,.54):vec3(.34,.29,.24),1.);}gVis=readVis(vWP);vec3 al=c.rgb*c.rgb;al=pow(c.rgb,vec3(2.2))*.86*mix(vec3(.80,.86,.78),vec3(1.06,.93,.80),vQ.z);al=mix(vec3(dot(al,vec3(.3,.6,.1))),al,.82);
          vec3 n=texture2D(tN,vU).xyz*2.-1.;n=normalize(vRt*n.x+vec3(0.,1.,0.)*n.y+vFw*n.z);if(uBio>1.5&&uBio<2.5)al=mix(al*.85,vec3(.72,.77,.86),smoothstep(-.05,.55,n.y+(vQ.z-.5)*.3)*.8);vec3 V=normalize(cameraPosition-vWP);float nl=max(dot(n,uSun),0.);float ht=clamp(vB.y*1.3,0.,1.);float sv=gVis.r*mix(.45,1.,smoothstep(.15,.8,ht+n.y*.3));
          vec3 L=uSunCol*(nl*.32+(pow(max(dot(-V,uSun),0.),3.)*.29+.07)*vec3(1.1,1.15,.5))*sv;L+=ambSH(n)*mix(.5,1.,ht);L+=uLamp*gVis.b*uNight*.8*(1.-ht*.6);gl_FragColor=vec4(applyFog(al*L,vWP),1.);}`});
    const g=new THREE.InstancedBufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute([-1,0,0,1,0,0,1,1,0,-1,1,0],3));g.setIndex([0,1,2,0,2,3]);const n=w.nTrees;this.iA=new THREE.InstancedBufferAttribute(new Float32Array(n*4),4).setUsage(THREE.DynamicDrawUsage);this.iB=new THREE.InstancedBufferAttribute(new Float32Array(n*4),4).setUsage(THREE.DynamicDrawUsage);g.setAttribute('aP',this.iA);g.setAttribute('aQ',this.iB);g.instanceCount=0;
    this.imp=new THREE.Mesh(g,im);this.imp.renderOrder=1.3;this.imp.frustumCulled=false;this.imp.matrixAutoUpdate=false;this.group.add(this.imp);
    // hücreler (128 m)
    const cells=new Map();const R=[];for(let i=0;i<n;i++){const x=w.items[i*4]/8,z=w.items[i*4+1]/8,b=w.items[i*4+2],t=b&15,rot=(b>>4)/64*Math.PI*2,s=w.items[i*4+3]/1000;const y=w.ground(x,z)-(t===5?.25*s:.12);const k=Math.floor((z+HALF)/128)*32+Math.floor((x+HALF)/128);let c=cells.get(k);if(!c)cells.set(k,c={x:(k%32)*128-HALF+64,z:Math.floor(k/32)*128-HALF+64,y0:1e9,y1:-1e9,l:[],P:[],Q:[],BP:[],BQ:[]});c.y0=Math.min(c.y0,y);c.y1=Math.max(c.y1,y);const e={x,y,z,t,rot,s,h:((i*7919)%997)/997};c.l.push(e);if(t<4){c.P.push(x,y,z,s);c.Q.push(t,rot,e.h,0);}else if(t===4){c.BP.push(x,y,z,s);c.BQ.push(t,rot,e.h,0);}}
    this.cells=[...cells.values()].map(c=>({...c,nT:c.P.length/4,P:new Float32Array([...c.P,...c.BP]),Q:new Float32Array([...c.Q,...c.BQ]),s:new THREE.Sphere(new V3(c.x,(c.y0+c.y1)/2+7,c.z),Math.hypot(91,(c.y1-c.y0)/2+9)),d:0}));}
  grass(){const n=this.bio>1?0:this.q.grass;if(!n){return;}const side=Math.round(Math.sqrt(n)),sp=this.q.grassSp,g=new THREE.InstancedBufferGeometry();const P=[],Uv=[],I=[];for(let k=0;k<3;k++){const a=k*Math.PI/3+.4,c=Math.cos(a)*.5,s=Math.sin(a)*.5,b=k*4;P.push(-c,0,-s,c,0,s,c,1,s,-c,1,-s);Uv.push(0,1,1,1,1,0,0,0);I.push(b,b+1,b+2,b,b+2,b+3);}
    g.setAttribute('position',new THREE.Float32BufferAttribute(P,3));g.setAttribute('uv',new THREE.Float32BufferAttribute(Uv,2));g.setIndex(I);const a=new Float32Array(side*side*2);{const o=[];for(let j=0;j<side;j++)for(let i=0;i<side;i++)o.push([i-side/2,j-side/2]);o.sort((p,q)=>Math.max(Math.abs(p[0]),Math.abs(p[1]))-Math.max(Math.abs(q[0]),Math.abs(q[1])));o.forEach((e,i)=>a.set(e,i*2));}g.setAttribute('aI',new THREE.InstancedBufferAttribute(a,2));g.instanceCount=side*side;
    this.gcen={value:new THREE.Vector2()};const m=shaderMat({side:THREE.DoubleSide,uniforms:{tT:{value:this.t.tuft},uCen:this.gcen,uSp:{value:sp},uRad:{value:side*sp*.5}},
      vertexShader:`attribute vec2 aI;uniform vec2 uCen;uniform float uSp,uRad,uTime,uWind;uniform highp sampler2D uHgt;uniform sampler2D uT1;varying vec3 vWP;varying vec2 vU;varying vec3 vC;varying float vF;
        float hs(vec2 p){p=fract(p*vec2(.1031,.1030));p+=dot(p,p.yx+33.33);return fract((p.x+p.y)*p.x);}
        uniform sampler2D uNoi;uniform float uBio;float vz(vec2 p){vec2 i=floor(p),f=p-i;f=f*f*(3.-2.*f);return textureLod(uNoi,(i+f+.5)*.00390625,0.).r;}
        float ht(vec2 p){vec2 u=(p+2048.)/4.;ivec2 i=ivec2(u);vec2 f=u-vec2(i);float a=texelFetch(uHgt,i,0).r,b=texelFetch(uHgt,i+ivec2(1,0),0).r,c=texelFetch(uHgt,i+ivec2(0,1),0).r,d=texelFetch(uHgt,i+ivec2(1,1),0).r;return f.x+f.y<1.?a+(b-a)*f.x+(c-a)*f.y:d+(c-d)*(1.-f.x)+(b-d)*(1.-f.y);}
        void main(){vec2 c=floor(uCen/uSp)+aI;float r1=hs(c),r2=hs(c+37.),r3=hs(c+91.);vec2 p=(c+vec2(r1,r2))*uSp;vec4 t=texture2D(uT1,(p+2050.)/4096.);float y=ht(p);vec2 nn=t.xy*2.-1.;float sl=dot(nn,nn);
          float ok=step(.075+r3*.06,t.b)*step(sl,.28)*step(4.6+r3,y)*step(t.a*.8,r3+.25);if(uBio>.5)ok*=step(.90,r3);float d=distance(p,cameraPosition.xz);float fa=1.-smoothstep(uRad*.6,uRad*.98,d);float s=(.55+.75*r3)*fa*ok;float w=s*(1.25+.7*r1);
          float a=r2*6.283;mat2 R=mat2(cos(a),sin(a),-sin(a),cos(a));vec3 q=position;q.xz=R*q.xz*w;q.y*=s*(.30+.38*r3*r3);vec3 P=vec3(p.x+q.x,y-.04+q.y,p.y+q.z);float wv=sin(uTime*2.1+p.x*.35+p.y*.27)*.6+sin(uTime*4.3+p.x)*.25;P.xz+=wv*.11*uWind*position.y*s;
          if(s<.02)P=vec3(0.,-999.,0.);vWP=P;vU=uv;vF=position.y;float n1=vz(p*.021),n2=vz(p*.13+7.),n3=vz(p*.0043+3.);float dq=smoothstep(.34,.80,n1*.38+n3*.42+n2*.22);vC=mix(vec3(.085,.125,.028),vec3(.25,.205,.085),clamp(dq*.85+(r1-.5)*.35,0.,1.))*(.75+.5*r2);if(uBio>.5)vC=mix(vec3(.34,.25,.11),vec3(.22,.20,.08),r1);gl_Position=projectionMatrix*viewMatrix*vec4(P,1.);}`,
      fragmentShader:`uniform sampler2D tT;varying vec2 vU;varying vec3 vC;varying float vF;void main(){vec4 c=texture2D(tT,vU);if(c.a<.36)discard;gVis=readVis(vWP);vec3 V=normalize(cameraPosition-vWP);vec3 al=vC*(.35+.95*vF)*(.6+c.r*.6);float nl=max(uSun.y,0.)*.75+.25;vec3 L=uSunCol*(nl*.30+pow(max(dot(-V,uSun),0.),3.)*.35*vF)*gVis.r*gVis.g+ambSH(vec3(0.,.8,0.))*mix(.5,1.,vF)*gVis.a;L+=uLamp*gVis.b*uNight*.8;gl_FragColor=vec4(applyFog(al*L*(1.-.2*uWet),vWP),1.);}`});
    this.gr=new THREE.Mesh(g,m);this.gr.frustumCulled=false;this.gr.renderOrder=.7;this.grN=side*side;this.gr.matrixAutoUpdate=false;this.group.add(this.gr);}
  setGrass(n){if(!this.gr)return;this.gr.geometry.instanceCount=n*n;this.gr.material.uniforms.uRad.value=Math.max(1,n)*this.q.grassSp*.5;}
  rails(){const w=this.w,G=[],prof=[[0,.44],[.0,.50],[.075,.54],[.075,.59],[.0,.635],[.075,.68],[.075,.73],[0,.79],[0,.82]];const PG=[];
    for(const r of w.roads)for(const side of[-1,1]){const bit=side>0?2:1;let run=[];const flush=()=>{if(run.length>6){for(let a=0;a<run.length-1;a+=40){const seg=run.slice(a,a+41),P=[],I=[],N0=[];seg.forEach((i,k)=>{const L=(r.half+1.3)*side,ex=k+a===0||k+a===run.length-1;const x=r.x[i]-r.tz[i]*L,z=r.z[i]+r.tx[i]*L,y=r.h[i]+r.bank[i]*r.half*side-.12-(ex?.62:0);prof.forEach(([o,h],e)=>{P.push(x+r.tz[i]*side*o,y+h,z-r.tx[i]*side*o);const p0=prof[Math.max(0,e-1)],p1=prof[Math.min(prof.length-1,e+1)];const dh=p1[1]-p0[1],dq=p1[0]-p0[0],l=Math.hypot(dh,dq);N0.push(r.tz[i]*side*dh/l,-dq/l,-r.tx[i]*side*dh/l);});
              if((k+a)%2===0&&!ex){const g=new THREE.BoxGeometry(.1,1.1,.14);g.rotateY(Math.atan2(r.tx[i],r.tz[i]));g.translate(x-r.tz[i]*side*.09,y+.24,z+r.tx[i]*side*.09);PG.push(g);}});
            const q=prof.length;for(let k=0;k<seg.length-1;k++)for(let e=0;e<q-1;e++){const b=k*q+e;I.push(b,b+1,b+q,b+1,b+q+1,b+q);}
            const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(P,3));g.setAttribute('normal',new THREE.Float32BufferAttribute(N0,3));g.setIndex(I);G.push(g);}}run=[];};
        for(let i=0;i<r.n;i++){if(r.flags[i]&bit)run.push(i);else flush();}flush();}
    const m=patch(new THREE.MeshStandardMaterial({color:0x9ea3a6,metalness:.85,roughness:.42,side:THREE.DoubleSide}),{key:'rail',color:'float rn=vn(vWP.xz*1.7+vWP.y*3.);diffuseColor.rgb*=.72+.35*rn;diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.22,.11,.05),smoothstep(.72,.95,vn(vWP.xz*.9+vWP.y*6.))*.5);',rough:'roughnessFactor=.34+.35*vn(vWP.xz*3.+vWP.y*9.);'});
    const chunk=(arr,mt,cast)=>{const M=new Map();for(const g of arr){g.computeBoundingSphere();const c=g.boundingSphere.center,k=Math.floor(c.x/320)+','+Math.floor(c.z/320);(M.get(k)||M.set(k,[]).get(k)).push(g);}for(const l of M.values())this.add(new THREE.Mesh(mergeGeometries(l.map(g=>{g.deleteAttribute('uv');return g.index?g:g;})),mt),cast);};this.chunk=chunk;
    chunk(G,m,true);chunk(PG,m,false);}
  houses(){const w=this.w,R=rng(11),C=document.createElement('canvas');C.width=1024;C.height=1024;const g=C.getContext('2d'),E=document.createElement('canvas');E.width=E.height=1024;const e=E.getContext('2d');e.fillStyle='#000';e.fillRect(0,0,1024,1024);
    // 4 duvar (256x192 pencere birimi) + çatı kiremidi + kapı
    const pal=['#e9dfcb','#dcc3a0','#efe9dd','#d8a88a'];g.fillStyle='#888';g.fillRect(0,0,1024,1024);
    for(let k=0;k<4;k++)for(let v=0;v<2;v++){const X=v*256,Y=k*192;g.fillStyle=pal[k];g.fillRect(X,Y,256,192);for(let i=0;i<2600;i++){g.fillStyle=`rgba(${R()<.5?'60,45,30':'255,250,240'},${R()*.05})`;const s=2+R()*16;g.fillRect(X+R()*(256-s),Y+R()*(192-s*.5),s,s*.5);}
      const gr=g.createLinearGradient(0,Y,0,Y+192);gr.addColorStop(0,'rgba(40,30,20,.16)');gr.addColorStop(.12,'rgba(0,0,0,0)');gr.addColorStop(.85,'rgba(0,0,0,0)');gr.addColorStop(1,'rgba(50,35,20,.2)');g.fillStyle=gr;g.fillRect(X,Y,256,192);
      const x=X+88,y=Y+44,W=80,H=104;const sh=['#3f6b6a','#5b3a26','#35506e','#6d7f5a'][k];if(v===0){g.fillStyle='rgba(0,0,0,.28)';g.fillRect(x-6,y-6,W+14,H+16);g.fillStyle='#f3eee4';g.fillRect(x-8,y-8,W+16,H+16);const gl=g.createLinearGradient(x,y,x+W,y+H);gl.addColorStop(0,'#2a3540');gl.addColorStop(.5,'#182028');gl.addColorStop(1,'#34424e');g.fillStyle=gl;g.fillRect(x,y,W,H);g.fillStyle='#ece6da';g.fillRect(x+W/2-3,y,6,H);g.fillRect(x,y+H*.42,W,5);
        for(const s of[-1,1]){const sx=s<0?x-52:x+W+12;g.fillStyle='rgba(0,0,0,.25)';g.fillRect(sx+4,y-2,40,H+10);g.fillStyle=sh;g.fillRect(sx,y-6,40,H+12);g.fillStyle='rgba(0,0,0,.25)';for(let i=0;i<14;i++)g.fillRect(sx+4,y+i*7.6,32,2.4);}g.fillStyle='#cfc6b4';g.fillRect(x-12,y+H+8,W+24,8);
        if(k!==2){const a=e.createLinearGradient(x,y,x,y+H);a.addColorStop(0,'#ffcf85');a.addColorStop(1,'#d98f3e');e.fillStyle=a;e.fillRect(x,y,W,H);e.fillStyle='#000';e.fillRect(x+W/2-3,y,6,H);e.fillRect(x,y+H*.42,W,5);}}
      else{ // kapı katı
        g.fillStyle='#f0ebe0';g.fillRect(x-8,y-2,W+16,Y+192-y);g.fillStyle=sh;g.fillRect(x,y+6,W,Y+192-y-6);g.fillStyle='rgba(0,0,0,.3)';g.fillRect(x+W/2-1,y+6,3,140);for(const q of[8,46])for(const p of[14,70]){g.strokeStyle='rgba(0,0,0,.35)';g.lineWidth=3;g.strokeRect(x+q,y+p+6,26,p<20?44:56);}}}
    for(let y=0;y<16;y++)for(let x=0;x<16;x++){const X=512+x*32,Y=y*32;const v=R();g.fillStyle=`rgb(${150+v*55|0},${72+v*34|0},${44+v*22|0})`;g.fillRect(X,Y,32,32);const l=g.createLinearGradient(X,0,X+32,0);l.addColorStop(0,'rgba(0,0,0,.5)');l.addColorStop(.45,'rgba(255,220,190,.18)');l.addColorStop(1,'rgba(0,0,0,.5)');g.fillStyle=l;g.fillRect(X,Y,32,32);g.fillStyle='rgba(0,0,0,.4)';g.fillRect(X,Y+27,32,5);}
    g.fillStyle='#b9b2a5';g.fillRect(512,512,512,512);for(let i=0;i<3000;i++){g.fillStyle=`rgba(${R()<.5?'50,45,40':'230,225,215'},${R()*.12})`;g.fillRect(512+R()*500,512+R()*500,2+R()*22,2+R()*9);}
    const T=new THREE.CanvasTexture(C);T.colorSpace=THREE.SRGBColorSpace;T.anisotropy=4;T.flipY=false;const Et=new THREE.CanvasTexture(E);Et.colorSpace=THREE.SRGBColorSpace;Et.flipY=false;
    const L=new Map();for(const h of w.houses){if(h[5]>3)continue;const [x,z,ry,hx,hz,fl,y1,y0,rnd]=h;const P=[],Nn=[],Uv=[],I=[];const quad=(a,b,c,d,n,u)=>{const o=P.length/3;P.push(...a,...b,...c,...d);for(let i=0;i<4;i++)Nn.push(...n);Uv.push(...u);I.push(o,o+1,o+2,o,o+2,o+3);};const k=rnd*4|0,H=3.05,cell=(v,k)=>[v*.25,k*.1875];const top=y1+fl*H;
      const R2=rng(rnd*1e6|0);const wall=(ax,az,bx,bz,nx,nz,front)=>{const len=Math.hypot(bx-ax,bz-az),n=Math.max(1,Math.round(len/3.3));quad([ax,y0,az],[bx,y0,bz],[bx,y1,bz],[ax,y1,az],[nx,0,nz],[.52,.99,.98,.99,.98,.8,.52,.8]);
        for(let f=0;f<fl;f++)for(let i=0;i<n;i++){const a=i/n,b=(i+1)/n,door=front&&f===0&&i===(n>>1);const [cu,cv]=cell(door?1:0,k);const blank=!door&&R2()<.18;const u0=blank?cu+.004:cu+.002,u1=blank?cu+.03:cu+.248,v0=cv+.002,v1=cv+.1855;quad([ax+(bx-ax)*a,y1+f*H,az+(bz-az)*a],[ax+(bx-ax)*b,y1+f*H,az+(bz-az)*b],[ax+(bx-ax)*b,y1+(f+1)*H,az+(bz-az)*b],[ax+(bx-ax)*a,y1+(f+1)*H,az+(bz-az)*a],[nx,0,nz],[u0,v1,u1,v1,u1,v0,u0,v0]);}};
      wall(-hx,hz,hx,hz,0,1,true);wall(hx,-hz,-hx,-hz,0,-1,false);wall(hx,hz,hx,-hz,1,0,false);wall(-hx,-hz,-hx,hz,-1,0,false);
      const o=.5,rh=hz*.52,s=Math.hypot(hz+o,rh),ny=(hz+o)/s,nz=rh/s;const ru=(hx+o)/8,rv=s/8;const rq=[.5,.5*Math.min(1,rv),.5+.5*Math.min(1,ru*2),.5*Math.min(1,rv),.5+.5*Math.min(1,ru*2),0,.5,0];
      quad([-hx-o,top-.1,hz+o],[hx+o,top-.1,hz+o],[hx+o,top+rh,0],[-hx-o,top+rh,0],[0,ny,nz],rq);quad([hx+o,top-.1,-hz-o],[-hx-o,top-.1,-hz-o],[-hx-o,top+rh,0],[hx+o,top+rh,0],[0,ny,-nz],rq);
      const pc=[.02,k*.1875+.01,.02,k*.1875+.01,.02,k*.1875+.01,.02,k*.1875+.01];for(const q of[-1,1]){const O=P.length/3;P.push(q*hx,top,hz,q*hx,top,-hz,q*hx,top+rh*.92,0);for(let i=0;i<3;i++)Nn.push(q,0,0);Uv.push(...pc.slice(0,6));q>0?I.push(O,O+1,O+2):I.push(O+1,O,O+2);}
      const bx=(a,b,c,x,y,z,uv)=>{const g=boxG(a,b,c,x,y,z);const O=P.length/3;P.push(...g.attributes.position.array);Nn.push(...g.attributes.normal.array);for(let i=0;i<24;i++)Uv.push(uv[0],uv[1]);for(const i of g.index.array)I.push(O+i);};
      bx(.7,1.9,.7,hx*.45,top+rh*.75,-hz*.4,[.02,k*.1875+.02]);bx(2*hx+.9,.16,2*hz+.9,0,top-.1,0,[.6,.6]);if(fl>1&&rnd>.35){bx(Math.min(4.4,hx*1.2),.16,1.3,0,y1+H,hz+.6,[.7,.6]);for(let i=0;i<=8;i++)bx(.05,.95,.05,-Math.min(2.1,hx*.58)+i*Math.min(2.1,hx*.58)/4,y1+H+.5,hz+1.18,[.5,.99]);bx(Math.min(4.4,hx*1.2),.06,.07,0,y1+H+1,hz+1.18,[.5,.99]);}
      const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(P,3));g.setAttribute('normal',new THREE.Float32BufferAttribute(Nn,3));g.setAttribute('uv',new THREE.Float32BufferAttribute(Uv,2));g.setIndex(I);g.rotateY(ry);g.translate(x,0,z);const key=Math.floor(x/260)+','+Math.floor(z/260);(L.get(key)||L.set(key,[]).get(key)).push(g);}
    const m=patch(new THREE.MeshStandardMaterial({map:T,emissiveMap:Et,emissive:0xffffff,roughness:.85,side:THREE.DoubleSide}),{key:'house',emissive:'totalEmissiveRadiance*=uNight*1.6*step(.42,h21(floor(vWP.xz*.23)+floor(vWP.y*.31)));',color:'diffuseColor.rgb*=1.-.25*uWet;if(uBio>.5){vec3 fn=normalize(cross(dFdx(vWP),dFdy(vWP)));if(uBio<1.5)diffuseColor.rgb*=vec3(1.05,.80,.60);else diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.74,.79,.88),smoothstep(.35,.6,abs(fn.y)));}',rough:'if(diffuseColor.b>diffuseColor.r&&diffuseColor.r<.06)roughnessFactor=.08;'});
    for(const l of L.values())this.add(new THREE.Mesh(mergeGeometries(l),m),true);if(this.bio===3)this.towers();}
  // gökdelenler: cephe tümüyle gölgelendiricide (kat/pencere ızgarası, cam yansıması, gece ışıkları)
  towers(){const w=this.w,L=new Map(),Ne=[];const pal=[0xb9b4aa,0x8d8f92,0xcfc6b6,0x6d7378,0xa88f78,0xdedbd4,0x4d565e];const FH=3.4;
    for(const [x,z,ry,hx,hz,fl,y1,y0,rnd] of w.houses){if(fl<=3)continue;const R=rng(rnd*1e6|0),P=[],Nn=[],Uv=[],C=[],I=[],sty=fl>16?(R()<.62?1:2):(R()<.6?0:2),c=new THREE.Color(pal[R()*pal.length|0]);
      const face=(a,b,y,Y,nx,nz,len,s)=>{const o=P.length/3;P.push(a[0],y,a[1],b[0],y,b[1],b[0],Y,b[1],a[0],Y,a[1]);for(let i=0;i<4;i++){Nn.push(nx,0,nz);C.push(c.r,c.g,c.b);}const n=Math.max(2,Math.round(len/3.2)),v0=(y-y1)/FH,v1=(Y-y1)/FH,sd=s+rnd*.999;Uv.push(0,v0,sd,n,v0,sd,n,v1,sd,0,v1,sd);I.push(o,o+1,o+2,o,o+2,o+3);};
      const box=(cx,cz,a,b,y,Y,s,roof=9)=>{face([cx-a,cz+b],[cx+a,cz+b],y,Y,0,1,2*a,s);face([cx+a,cz-b],[cx-a,cz-b],y,Y,0,-1,2*a,s);face([cx+a,cz+b],[cx+a,cz-b],y,Y,1,0,2*b,s);face([cx-a,cz-b],[cx-a,cz+b],y,Y,-1,0,2*b,s);const o=P.length/3;P.push(cx-a,Y,cz+b,cx+a,Y,cz+b,cx+a,Y,cz-b,cx-a,Y,cz-b);for(let i=0;i<4;i++){Nn.push(0,1,0);C.push(.3,.3,.3);Uv.push(0,0,roof);}I.push(o,o+1,o+2,o,o+2,o+3);};
      let top=y1+fl*FH;if(fl>14){const p=y1+FH*(2+R()*3|0);box(0,0,hx,hz,y0,p,3);const k=.72+R()*.16;let a=hx*k,b=hz*k;if(fl>24&&R()<.7){const m=y1+Math.round(fl*(.55+R()*.2))*FH;box(0,0,a,b,p,m,sty);a*=.76;b*=.76;box(0,0,a,b,m,top,sty);}else box(0,0,a,b,p,top,sty);box((R()-.5)*a*.6,(R()-.5)*b*.6,a*.4,b*.4,top,top+3.2,9);if(fl>26){box(0,0,.22,.22,top,top+10+R()*12,9);Ne.push([x,top+3.6,z,.35,.5,.35,0xff2010,0]);}}
      else{box(0,0,hx,hz,y0,top,sty);box((R()-.5)*hx,(R()-.5)*hz,2.2,1.8,top,top+2.4,9);box((R()-.5)*hx,(R()-.5)*hz,1.2,1.6,top,top+1.3,9);}
      if(R()<.42){const col=[0xff2d6a,0x18c8ff,0xffa21a,0x7a4dff,0x2dff9a,0xff4a2a][R()*6|0],hh=6+R()*10,cy=y1+9+hh/2;const sx=R()<.5?-1:1,ox=hx*(fl>14?.72:1)*sx*.0+sx*(hx-.6),oz=hz+.35;const cs=Math.cos(ry),sn=Math.sin(ry);if(fl<=14)Ne.push([x+ox*cs+oz*sn,cy,z-ox*sn+oz*cs,1.1,hh,.35,col,ry]);}
      const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(P,3));g.setAttribute('normal',new THREE.Float32BufferAttribute(Nn,3));g.setAttribute('aF',new THREE.Float32BufferAttribute(Uv,3));g.setAttribute('color',new THREE.Float32BufferAttribute(C,3));g.setIndex(I);g.rotateY(ry);g.translate(x,0,z);const key=Math.floor(x/300)+','+Math.floor(z/300);(L.get(key)||L.set(key,[]).get(key)).push(g);}
    const m=patch(new THREE.MeshStandardMaterial({vertexColors:true,roughness:.8,metalness:0}),{key:'tower',vert:'attribute vec3 aF;varying vec3 vF;',vmain:'vF=aF;',frag:'varying vec3 vF;float gW,gLit;vec3 gLc;',
      color:`{float st=floor(vF.z+.0005),sd=fract(vF.z)*97.;gW=0.;gLit=0.;gLc=vec3(1.,.72,.42);if(st<8.){vec2 fw=max(fwidth(vF.xy),1e-4);vec2 c=floor(vF.xy),f=vF.xy-c;vec2 lo=st<.5?vec2(.22,.26):st<1.5?vec2(.035,.10):st<2.5?vec2(.0,.34):vec2(.05,.12),hi=st<.5?vec2(.78,.86):st<1.5?vec2(.965,.97):st<2.5?vec2(1.,.88):vec2(.95,.86);
          vec2 e=smoothstep(lo-fw,lo+fw,f)*smoothstep(hi+fw,hi-fw,f);float w=e.x*e.y,av=(hi.x-lo.x)*(hi.y-lo.y);float far=smoothstep(.35,.9,max(fw.x,fw.y));w=mix(w,av,far)*step(0.,vF.y);
          float r=h21(c+sd),r2=h21(c*1.7+sd+3.);float fl0=step(vF.y,1.)*step(0.,vF.y);gW=w;vec3 wall=diffuseColor.rgb*(.82+.25*vn(vWP.xy*.35+vWP.z*.3))*(1.-.18*smoothstep(.06,.0,f.y)*(1.-far));vec3 gl=mix(vec3(.018,.03,.042),vec3(.06,.075,.085),r*r)*(st>.5&&st<1.5?vec3(.8,1.05,1.2):vec3(1.));gl=mix(gl,vec3(.35,.31,.26),step(.8,r2)*(1.-far)*.6*step(st,.5));gl*=mix(.55+.45*smoothstep(.0,.06,abs(fract(f.x*(st>1.5?3.:2.))-.5)),1.,far);diffuseColor.rgb=mix(wall,gl,w);
          gLc=mix(vec3(1.,.66,.34),vec3(.75,.88,1.),step(.72,h21(vec2(c.y,sd)))*step(.5,st));float on=step(st>.5?.68:.72,r);vec2 q=(f-lo)/max(hi-lo,vec2(.01));float cr=smoothstep(.0,.05,abs(fract(q.x*(st>1.5?3.:2.)+.5)-.5)-.0);float inn=(.28+.9*q.y*q.y)*mix(.55,1.,step(r2*.6,q.y))*mix(.35,1.,cr);on*=mix(inn,.6,far);on=mix(on,.2,far);on=max(on,fl0);gLit=w*on*(.35+.65*r2)*mix(1.,1.7,fl0);}
        else diffuseColor.rgb*=.8+.4*vn(vWP.xz*.6);diffuseColor.rgb*=1.-.2*uWet;}`,rough:'roughnessFactor=mix(.82,.07,gW);',emissive:'totalEmissiveRadiance+=gLc*gLit*max(uNight-.1,0.)*.34;'});
    for(const l of L.values())this.add(new THREE.Mesh(mergeGeometries(l),m),true).renderOrder=-2;
    if(Ne.length){const nm=patch(new THREE.MeshStandardMaterial({vertexColors:true,roughness:.5}),{key:'neon',emissive:'totalEmissiveRadiance+=diffuseColor.rgb*(uNight*2.2+.12);'});this.add(new THREE.Mesh(mergeGeometries(Ne.map(([x,y,z,a,b,c,col,ry])=>{const g=boxG(a,b,c,0,0,0);g.deleteAttribute('uv');g.rotateY(ry);g.translate(x,y,z);return tint(g,col);})),nm));}}
  lamps(){const w=this.w,P=[],Gl=[];for(const [x,z,y,dx,dz] of w.lamps){const a=Math.atan2(dx,dz);const g=new THREE.CylinderGeometry(.055,.1,7.2,8);g.translate(x,y+3.6,z);P.push(g);const h=boxG(.07,.07,2.2,0,0,1.1);h.rotateX(-.12);h.rotateY(a);h.translate(x,y+7.1,z);P.push(h);const k=boxG(.24,.1,.62,0,0,0);k.rotateY(a);k.translate(x+dx*2.3,y+7.36,z+dz*2.3);P.push(k);const q=boxG(.18,.03,.5,0,0,0);q.rotateY(a);q.translate(x+dx*2.3,y+7.3,z+dz*2.3);Gl.push(q);}
    this.metal=patch(new THREE.MeshStandardMaterial({color:0x3c4044,metalness:.6,roughness:.5}),{key:'metal'});this.chunk(P,this.metal,true);
    const gm=patch(new THREE.MeshStandardMaterial({color:0x999999,emissive:0xffb469,roughness:.4}),{key:'glow',emissive:'totalEmissiveRadiance*=uNight*14.;'});this.chunk(Gl,gm,false);
    const n=w.lamps.length+4,g=new THREE.InstancedBufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute([-1,-1,0,1,-1,0,1,1,0,-1,1,0],3));g.setIndex([0,1,2,0,2,3]);const a=new Float32Array(n*4);w.lamps.forEach((l,i)=>a.set([l[0]+l[3]*2.3,l[2]+7.25,l[1]+l[4]*2.3,1.5],i*4));this.halo=a;g.setAttribute('aP',new THREE.InstancedBufferAttribute(a,4));
    const m=shaderMat({transparent:true,depthWrite:false,blending:THREE.CustomBlending,blendSrc:THREE.OneFactor,blendDst:THREE.OneFactor,blendSrcAlpha:THREE.ZeroFactor,blendDstAlpha:THREE.OneFactor,vertexShader:'attribute vec4 aP;varying vec2 v;varying vec3 vWP;void main(){v=position.xy;vec4 p=viewMatrix*vec4(aP.xyz,1.);vWP=aP.xyz;p.xyz+=normalize(-p.xyz)*.6;p.xy+=position.xy*aP.w;gl_Position=projectionMatrix*p;}',fragmentShader:'varying vec2 v;void main(){float l=length(v);float a=exp(-l*l*7.)*.5+exp(-l*3.)*.18*(1.-l);gl_FragColor=vec4(uLamp*max(a,0.)*uNight*2.2*(1.+uWet),0.);}'});this.haloM=this.add(new THREE.Mesh(g,m),false,false);this.haloM.frustumCulled=false;this.haloM.renderOrder=9;}
  signs(){const w=this.w,B=[],Wh=[],Red=[],S=[];this.statics={m:new Map(),add(x,z,r,k){const q=Math.floor(x/16)+','+Math.floor(z/16);(this.m.get(q)||this.m.set(q,[]).get(q)).push([x,z,r,k]);},near(x,z){const o=[];const a=Math.floor(x/16),b=Math.floor(z/16);for(let i=-1;i<=1;i++)for(let j=-1;j<=1;j++){const l=this.m.get((a+i)+','+(b+j));if(l)o.push(...l);}return o;}};w.statics=this.statics;
    for(const l of w.lamps)this.statics.add(l[0],l[1],.12,2);
    const C=document.createElement('canvas');C.width=C.height=128;const c=C.getContext('2d');c.fillStyle='#b3121b';c.fillRect(0,0,128,128);c.fillStyle='#fff';c.beginPath();for(const [x,y] of[[30,6],[72,6],[112,64],[72,122],[30,122],[70,64]])c.lineTo(x,y);c.fill();const T=new THREE.CanvasTexture(C);T.colorSpace=THREE.SRGBColorSpace;
    for(const r of w.roads){for(let i=0;i<r.n;i+=11){for(const s of[-1,1]){if(r.flags[i]&(s>0?2:1))continue;const o=(r.half+1.5)*s,x=r.x[i]-r.tz[i]*o,z=r.z[i]+r.tx[i]*o;if(Math.abs(x-PLAZA.x)<PLAZA.hx+6&&Math.abs(z-PLAZA.z)<PLAZA.hz+20)continue;let skip=false;for(const q of w.roads)if(q!==r){for(const k of q.closed?[]:[0,q.n-1])if(Math.hypot(q.x[k]-x,q.z[k]-z)<16)skip=true;if(!r.closed&&(i<9||i>r.n-10))skip=true;}if(skip)continue;const y=r.h[i]+r.bank[i]*r.half*s-.2,a=Math.atan2(r.tx[i],r.tz[i]);Wh.push(boxG(.11,.98,.06,0,.49,0).rotateY(a).translate(x,y,z));B.push(boxG(.115,.2,.065,0,.76,0).rotateY(a).translate(x,y,z));Red.push(boxG(.06,.13,.075,0,.76,0).rotateY(a).translate(x,y,z));}}
      let last=-99;for(let i=0;i<r.n;i++){const k=r.curv[i];if(Math.abs(k)<.0105||i-last<8)continue;last=i;const s=k>0?-1:1,o=(r.half+2.1)*s,x=r.x[i]-r.tz[i]*o,z=r.z[i]+r.tx[i]*o,y=r.h[i]+r.bank[i]*r.half*s-.3;
        for(const f of[1,-1]){const g=new THREE.PlaneGeometry(.95,.95);if((k>0)===(f>0))0;else{const u=g.attributes.uv;for(let e=0;e<4;e++)u.setX(e,1-u.getX(e));}g.rotateY(Math.atan2(-r.tx[i]*f+r.tz[i]*s*.35,-r.tz[i]*f-r.tx[i]*s*.35));g.translate(x-r.tx[i]*f*.03,y+1.55,z-r.tz[i]*f*.03);S.push(g);}
        const p=new THREE.CylinderGeometry(.035,.035,1.7,6);p.translate(x,y+.85,z);B.push(p);this.statics.add(x,z,.08,2);}}
    const pm=patch(new THREE.MeshStandardMaterial({color:0xe8e8e4,roughness:.6}),{key:'pw'}),bm=patch(new THREE.MeshStandardMaterial({color:0x1b1c1e,roughness:.6}),{key:'pw'}),rm=patch(new THREE.MeshStandardMaterial({color:0xff7a1a,emissive:0xff5a10,emissiveIntensity:.25,roughness:.3}),{key:'pw'});this.chunk(Wh,pm,false);this.chunk(B,bm,false);this.chunk(Red,rm,false);
    const sm=patch(new THREE.MeshStandardMaterial({map:T,roughness:.45,side:THREE.DoubleSide,emissiveMap:T,emissive:0xffffff}),{key:'sign',emissive:'totalEmissiveRadiance*=.02+.12*uNight;'});const M=new Map();for(const g of S){g.computeBoundingSphere();const c=g.boundingSphere.center,k=Math.floor(c.x/500)+','+Math.floor(c.z/500);(M.get(k)||M.set(k,[]).get(k)).push(g);}for(const l of M.values())this.add(new THREE.Mesh(mergeGeometries(l),sm),true);
    // --- festival alanı
    const y=w.plazaH,cont=[],col=[0xa33a20,0x1f4f7a,0xd0a020,0x3d6b46,0xb8b8b8];const R=rng(5);
    const ct=(x,z,ry,yy,c)=>{const g=boxG(2.5,2.6,6.1,0,1.3,0);const rib=[];for(let i=0;i<20;i++)for(const s of[-1,1])rib.push(boxG(.06,2.3,.14,s*1.26,1.3,-2.8+i*.295));const m=mergeGeometries([g,...rib]);m.deleteAttribute('uv');m.rotateY(ry);m.translate(x,yy,z);cont.push(tint(m,c));if(yy<y+.5)for(const o of[-2,0,2])this.statics.add(x+Math.sin(ry)*o,z+Math.cos(ry)*o,1.4,2);};
    for(let i=0;i<13;i++){const x=-86+i*6.7;ct(x,PLAZA.z-53,Math.PI/2,y,col[R()*5|0]);if(R()<.6)ct(x,PLAZA.z-53,Math.PI/2,y+2.6,col[R()*5|0]);}for(let i=0;i<5;i++){ct(-91,PLAZA.z-44+i*6.5,0,y,col[R()*5|0]);}
    // lastik duvar
    const ty=new THREE.TorusGeometry(.29,.15,7,12);ty.rotateX(Math.PI/2);const tyres=[];for(let i=0;i<26;i++){const a=i/26*Math.PI*2,x=-38+Math.cos(a)*3.2,z=1112+Math.sin(a)*3.2;for(let k=0;k<3;k++)tyres.push(tint(ty.clone().translate(x,y+.15+k*.28,z),(i+k)%4?0x141414:0xdddddd));}this.statics.add(-38,1112,3.4,2);
    // projektör kuleleri
    this.floods=[[-86,1160],[86,1160],[86,1064],[-20,1064]];const tw=[],em=[];this.floods.forEach(([x,z],i)=>{for(const s of[[-.5,-.5],[.5,-.5],[.5,.5],[-.5,.5]])tw.push(boxG(.09,14,.09,x+s[0],y+7,z+s[1]));for(let k=0;k<13;k++){tw.push(boxG(1,.05,.05,x,y+k*1.1+.5,z-.5),boxG(1,.05,.05,x,y+k*1.1+.5,z+.5),boxG(.05,.05,1,x-.5,y+k*1.1+.5,z),boxG(.05,.05,1,x+.5,y+k*1.1+.5,z));}const a=Math.atan2(PLAZA.x-x,PLAZA.z-z);for(let q=0;q<6;q++){const b=boxG(.8,.6,.25,(q%3-1)*.95,14+(q>2?.8:0),0).rotateX(.35).rotateY(a);const e=boxG(.7,.5,.05,(q%3-1)*.95,14+(q>2?.8:0),.14).rotateX(.35).rotateY(a);b.translate(x,y-4.8*0,z);e.translate(x,y,z);tw.push(b);em.push(e);}this.statics.add(x,z,.8,2);const h=this.halo,n=w.lamps.length+i;h.set([x+Math.sin(a)*.4,y+14.4,z+Math.cos(a)*.4,5],n*4);});this.haloM.geometry.attributes.aP.needsUpdate=true;
    this.add(new THREE.Mesh(mergeGeometries(tw.map(g=>{g.deleteAttribute('uv');return g;})),this.metal),true);const fl=patch(new THREE.MeshStandardMaterial({color:0xaaaaaa,emissive:0xdfeaff,roughness:.3}),{key:'glow2',emissive:'totalEmissiveRadiance*=uNight*16.;'});this.add(new THREE.Mesh(mergeGeometries(em),fl));
    const pt=patch(new THREE.MeshStandardMaterial({vertexColors:true,roughness:.55,metalness:.25}),{key:'paint'});this.add(new THREE.Mesh(mergeGeometries([...cont]),pt),true);this.add(new THREE.Mesh(mergeGeometries(tyres.map(g=>{g.deleteAttribute('uv');return g;})),patch(new THREE.MeshStandardMaterial({vertexColors:true,roughness:.9}),{key:'tyre'})),true);
    this.gates=[];this.gate(w.roads[0],8,'APEX ADA','START · FİNİŞ');this.gate(w.roads[1],26,'ZİRVE GEÇİŞİ','START');this.gate(w.roads[1],w.roads[1].n-30,'ZİRVE GEÇİŞİ','FİNİŞ');}
  gate(r,i,a,b){const G=[],L=r.half+2.2,H=6.6,yaw=Math.atan2(r.tx[i],r.tz[i]);const truss=(x0,y0,x1,y1)=>{const l=Math.hypot(x1-x0,y1-y0),n=Math.round(l/.8),an=Math.atan2(y1-y0,x1-x0);for(const [p,q] of[[-.3,-.3],[.3,-.3],[.3,.3],[-.3,.3]]){const g=boxG(l,.08,.08,l/2,p,q);g.rotateZ(an);g.translate(x0,y0,0);G.push(g);}for(let k=0;k<n;k++)for(const q of[-.3,.3]){const g=boxG(.045,.98,.045,0,0,0);g.rotateZ(k&1?.9:-.9);g.translate((k+.5)*l/n,0,q);g.rotateZ(an);g.translate(x0,y0,0);G.push(g);}};
    truss(-L,-.4,-L,H);truss(L,-.4,L,H);truss(-L-.3,H,L+.3,H);const T=(g)=>{g.rotateY(yaw+Math.PI);g.translate(r.x[i],r.h[i]-.1,r.z[i]);return g;};this.add(new THREE.Mesh(T(mergeGeometries(G)),patch(new THREE.MeshStandardMaterial({color:0xc4c8cc,metalness:.9,roughness:.35}),{key:'metal'})),true);
    const C=document.createElement('canvas');C.width=1024;C.height=160;const c=C.getContext('2d');const gr=c.createLinearGradient(0,0,1024,0);gr.addColorStop(0,'#e4322b');gr.addColorStop(.55,'#f0702a');gr.addColorStop(1,'#f6b73c');c.fillStyle=gr;c.fillRect(0,0,1024,160);c.fillStyle='#101418';c.beginPath();c.moveTo(0,0);c.lineTo(620,0);c.lineTo(560,160);c.lineTo(0,160);c.fill();c.fillStyle='#fff';c.font='italic 800 92px Arial,sans-serif';c.textBaseline='middle';c.fillText(a,36,84,500);c.fillStyle='#101418';c.font='800 52px Arial,sans-serif';c.fillText(b,640,84,360);
    const t=new THREE.CanvasTexture(C);t.colorSpace=THREE.SRGBColorSpace;const bm=patch(new THREE.MeshStandardMaterial({map:t,emissiveMap:t,emissive:0xffffff,roughness:.7}),{key:'banner',emissive:'totalEmissiveRadiance*=.03+.35*uNight;'});for(const f of[0,Math.PI]){const g=new THREE.PlaneGeometry(L*2-.6,L*.3);g.translate(0,H+.05,.42);g.rotateY(f);this.add(new THREE.Mesh(T(g),bm),true);}
    for(const s of[-1,1])this.statics.add(r.x[i]-r.tz[i]*L*s,r.z[i]+r.tx[i]*L*s,.4,2);}
  update(cam,focus){const fr=this.fr;this.mt.multiplyMatrices(cam.projectionMatrix,cam.matrixWorldInverse);fr.setFromProjectionMatrix(this.mt);const cx=cam.position.x,cz=cam.position.z,cy=cam.position.y;
    const c=[0,0,0,0],LD=this.terLod||this.q.terLod;const arr=this.tl.map(m=>m.geometry.attributes.aC.array);
    for(const h of this.ch){if(!fr.intersectsSphere(h.s))continue;const d=Math.max(0,Math.hypot(h.s.center.x-cx,h.s.center.z-cz)-64);const l=d<LD?0:d<LD*2.4?1:d<LD*5.5?2:3;arr[l].set([h.i*32,h.j*32,1,0],c[l]*4);c[l]++;}
    this.tl.forEach((m,i)=>{m.geometry.instanceCount=c[i];m.visible=c[i]>0;m.geometry.attributes.aC.clearUpdateRanges();m.geometry.attributes.aC.addUpdateRange(0,c[i]*4);m.geometry.attributes.aC.needsUpdate=true;});
    // ağaçlar: liste, kamera 3 m / ~4° oynayınca genişletilmiş görüş alanıyla yenilenir
    const cv=this._cv??=new V3(),dv=this._dv??=new V3(),lp=this._lp??=new V3(1e9,0,0),ld=this._ld??=new V3();dv.set(0,0,-1).applyQuaternion(cam.quaternion);cv.copy(cam.position);
    if(this.dirty||cv.distanceToSquared(lp)>9||dv.dot(ld)<.9975||cam.fov!==this._fo&&Math.abs(cam.fov-this._fo)>3){this.dirty=false;lp.copy(cv);ld.copy(dv);this._fo=cam.fov;const pc=this._pc??=new THREE.PerspectiveCamera();pc.fov=Math.min(120,cam.fov+12);pc.aspect=cam.aspect*1.08;pc.near=.1;pc.far=9000;pc.updateProjectionMatrix();this.mt.multiplyMatrices(pc.projectionMatrix,cam.matrixWorldInverse);const fr=this._fr2??=new THREE.Frustum();fr.setFromProjectionMatrix(this.mt);
    let n=0;const A=this.iA.array,B=this.iB.array,lod=this.lod.value+3.2,cnt=[0,0,0,0,0],cs=[0,0,0,0,0],cap=Math.min(this.q.treeMax,this.capN||1e9);let rc=0,kc=0;const vis=this._vis??=[];vis.length=0;
    for(const e of this.cells){e.d=Math.hypot(e.x-cx,e.z-cz);e.v=fr.intersectsSphere(e.s);if(e.v||e.d<lod+92)vis.push(e);}vis.sort((a,b)=>a.d-b.d);const M=this._m??=new THREE.Matrix4(),Q=this._q??=new THREE.Quaternion(),S=this._s??=new V3(),P=this._p??=new V3(),Y=this._y??=new V3(0,1,0),sp=this._sp??=new THREE.Sphere(new V3(),10);const far=this.far||this.q.treeFar,sR=Math.min(lod,this.q.shR*.86),lo=[];
    for(const e of vis){if(e.d>far)break;if(e.v){const k=(e.d>330?e.nT:e.P.length/4)*4;A.set(k===e.P.length?e.P:e.P.subarray(0,k),n*4);B.set(k===e.Q.length?e.Q:e.Q.subarray(0,k),n*4);n+=k/4;}
      if(e.d<lod+92)for(const t of e.l){const dx=t.x-cx,dz=t.z-cz,d=dx*dx+dz*dz;if(t.t>4||d>lod*lod)continue;const fx=t.x-focus.x,fz=t.z-focus.z,ca=fx*fx+fz*fz<sR*sR;sp.center.set(t.x,t.y+5*t.s,t.z);if(!ca&&!fr.intersectsSphere(sp))continue;t.D=d;t.ca=ca;lo.push(t);}
      if(e.d<420&&e.v)for(const t of e.l){if(t.t<5)continue;if(t.t===5){if(rc>=220||e.d>270)continue;Q.setFromAxisAngle(Y,t.rot);S.set(t.s*1.3,t.s*(.8+t.h*.6),t.s*(1+t.h*.5));P.set(t.x,t.y,t.z);this.rock.setMatrixAt(rc++,M.compose(P,Q,S));}else if(this.cactus&&kc<260){Q.setFromAxisAngle(Y,t.rot);S.setScalar(t.s*(.7+t.h*.6));P.set(t.x,t.y,t.z);this.cactus.setMatrixAt(kc++,M.compose(P,Q,S));}}}
    // gölge düşürenler listenin başında: gölge geçişinde yalnız onlar çizilir
    lo.sort((a,b)=>b.ca-a.ca||a.D-b.D);for(const t of lo){if(cnt[t.t]>=cap)continue;Q.setFromAxisAngle(Y,t.rot);S.setScalar(t.s);P.set(t.x,t.y,t.z);M.compose(P,Q,S);this.near[t.t][0].setMatrixAt(cnt[t.t],M);this.near[t.t][1].setMatrixAt(cnt[t.t],M);cnt[t.t]++;if(t.ca)cs[t.t]=cnt[t.t];}
    const g=this.imp.geometry;g.instanceCount=n;for(const a of[this.iA,this.iB]){a.clearUpdateRanges();a.addUpdateRange(0,n*4);a.needsUpdate=true;}
    this.near.forEach((p,i)=>p.forEach(m=>{m.count=cnt[i];m.castN=cs[i];m.visible=cnt[i]>0;m.instanceMatrix.clearUpdateRanges();m.instanceMatrix.addUpdateRange(0,cnt[i]*16);m.instanceMatrix.needsUpdate=true;}));this.rock.count=rc;this.rock.visible=rc>0;this.rock.instanceMatrix.needsUpdate=true;if(this.cactus){this.cactus.count=kc;this.cactus.visible=kc>0;this.cactus.instanceMatrix.needsUpdate=true;}
    this.stats={n,near:cnt.reduce((a,b)=>a+b,0)};}
    if(this.gr){const f=new V3(0,0,-1).applyQuaternion(cam.quaternion);const l=Math.hypot(f.x,f.z)||1,k=this.gr.material.uniforms.uRad.value*.62;this.gcen.value.set(cx+f.x/l*k,cz+f.z/l*k);}}
}
