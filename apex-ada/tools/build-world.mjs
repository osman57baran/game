// Ada üretimi: temel arazi -> yol profili -> erozyon -> yol oyma -> ağaç/ev yerleşimi
import fs from 'fs';import {clamp,lerp,smooth,rng,noise,fbm,ridged} from '../js/util.js';
import {SIZE,N,CELL,HALF,SH,PLAZA,World} from '../js/world.js';
const out=process.argv[2];const R=rng(7);
const A=[[0,1180],[350,1190],[700,1120],[960,960],[1100,740],[1330,600],[1480,360],[1420,90],[1250,-110],[1240,-330],[1400,-560],[1330,-830],[1080,-960],[860,-1120],[560,-1330],[220,-1290],[20,-1120],[-230,-1080],[-480,-1240],[-800,-1230],[-1020,-1020],[-1080,-760],[-1310,-560],[-1420,-280],[-1280,-20],[-1290,260],[-1460,480],[-1370,760],[-1120,880],[-900,1060],[-620,1210],[-300,1180]];
const B=[[-1280,-20],[-1130,-10],[-980,-90],[-860,-230],[-700,-330],[-600,-290],[-600,-200],[-720,-110],[-800,0],[-740,90],[-620,70],[-520,-60],[-430,-200],[-340,-250],[-270,-190],[-290,-80],[-360,60],[-310,150],[-200,140],[-110,20],[-20,-120],[90,-200],[210,-160],[280,-30],[380,60],[520,50],[590,-60],[560,-190],[620,-290],[760,-290],[860,-180],[940,-50],[1060,10],[1160,-60],[1250,-110]];
function curve(P,closed){const n=P.length,g=i=>closed?P[(i+n)%n]:P[clamp(i,0,n-1)],D=[];
  for(let i=0;i<(closed?n:n-1);i++){const p0=g(i-1),p1=g(i),p2=g(i+1),p3=g(i+2);
    const d=(a,b)=>Math.max(1e-3,Math.pow(Math.hypot(a[0]-b[0],a[1]-b[1]),.5));const t0=0,t1=t0+d(p0,p1),t2=t1+d(p1,p2),t3=t2+d(p2,p3);
    for(let k=0;k<200;k++){const t=lerp(t1,t2,k/200),L=(a,b,x,y)=>[0,1].map(c=>x===y?a[c]:((y-t)*a[c]+(t-x)*b[c])/(y-x));
      const a1=L(p0,p1,t0,t1),a2=L(p1,p2,t1,t2),a3=L(p2,p3,t2,t3),b1=L(a1,a2,t0,t2),b2=L(a2,a3,t1,t3);D.push(L(b1,b2,t1,t2));}}
  if(!closed)D.push(P[n-1]);else D.push(D[0]);
  const s=[0];for(let i=1;i<D.length;i++)s.push(s[i-1]+Math.hypot(D[i][0]-D[i-1][0],D[i][1]-D[i-1][1]));
  const L=s[s.length-1],m=Math.round(L/2),X=[],Z=[];let j=0;for(let i=0;i<m+(closed?0:1);i++){const t=i*L/m;while(j<s.length-2&&s[j+1]<t)j++;const f=clamp((t-s[j])/(s[j+1]-s[j]||1),0,1);X.push(lerp(D[j][0],D[j+1][0],f));Z.push(lerp(D[j][1],D[j+1][1],f));}
  return{x:X,z:Z,closed,n:X.length};}
const at=(r,i)=>r.closed?((i%r.n)+r.n)%r.n:clamp(i,0,r.n-1);
function blur(a,r,w,it){for(let k=0;k<it;k++){const P=new Float64Array(r.n);let s=0;for(let i=-w;i<=w;i++)s+=a[at(r,i)];for(let i=0;i<r.n;i++){P[i]=s/(2*w+1);s+=a[at(r,i+w+1)]-a[at(r,i-w)];}for(let i=0;i<r.n;i++)a[i]=P[i];}return a;}
const roads=[Object.assign(curve(A,true),{half:5.6,name:'Kıyı Halkası'}),Object.assign(curve(B,false),{half:4.6,name:'Zirve Geçişi'})];
const base=(x,z)=>{
  const a=Math.atan2(z,x),wr=fbm(Math.cos(a)*1.6+3,Math.sin(a)*1.6,3)*190+fbm(x/260,z/260,4)*70,d=Math.hypot(x,z)+wr;
  const m=smooth(1800,1520,d),mt=smooth(1180,150,Math.hypot((x-60)*.95,(z+330)*1.15));
  const nx=x+fbm(x/500,z/500,3)*120,nz=z+fbm(x/500+9,z/500,3)*120;
  const plain=9+fbm(x/420,z/420,5)*13+Math.max(0,fbm(x/900+4,z/900,3))*45;
  return m*plain+mt*mt*(ridged(nx/760,nz/760,7)*430+40)*m-(1-m)*22+m*mt*20
    +m*(Math.pow(smooth(620,60,Math.hypot(x+560,z+720)),1.3)*(90+ridged(nx/420+5,nz/420,6)*190)+Math.pow(smooth(560,40,Math.hypot(x-420,z-560)),1.3)*(40+ridged(nx/380+9,nz/380,6)*120)+Math.pow(smooth(480,40,Math.hypot(x+560,z-560)),1.3)*(35+ridged(nx/360+2,nz/360,6)*100)+Math.pow(smooth(420,40,Math.hypot(x-860,z+560)),1.3)*(30+ridged(nx/340+3,nz/340,6)*110));};
const H=new Float32Array(N*N);for(let j=0;j<N;j++)for(let i=0;i<N;i++)H[j*N+i]=base(i*CELL-HALF,j*CELL-HALF);
const gh=(x,z)=>{const u=clamp((x+HALF)/CELL,0,N-1.01),v=clamp((z+HALF)/CELL,0,N-1.01),i=u|0,j=v|0,a=u-i,b=v-j,k=j*N+i;return lerp(lerp(H[k],H[k+1],a),lerp(H[k+N],H[k+N+1],a),b);};
// --- yol yükseklik profili
const plazaH=11;
{const r=roads[0];r.h=Array.from({length:r.n},(_,i)=>clamp(gh(r.x[i],r.z[i]),7,75));blur(r.h,r,45,3);
 r.h=r.h.map((h,i)=>h+fbm(i/90,3.3,2)*4);blur(r.h,r,14,2);
 for(let i=0;i<r.n;i++){const d=Math.abs(r.x[i])<700&&r.z[i]>900?smooth(320,PLAZA.hx+25,Math.abs(r.x[i])):0;r.h[i]=lerp(r.h[i],plazaH+.02,d);}
 const b=roads[1],n=b.n,near=(x,z)=>{let m=1e9,k=0;for(let i=0;i<r.n;i++){const d=(r.x[i]-x)**2+(r.z[i]-z)**2;if(d<m){m=d;k=i;}}return k;};
 const h0=r.h[near(b.x[0],b.z[0])],h1=r.h[near(b.x[n-1],b.z[n-1])];
 b.h=Array.from({length:n},(_,i)=>{const t=i/(n-1);return lerp(h0,h1,t)+128*Math.pow(Math.sin(Math.PI*t),1.35)+fbm(i/70,8,2)*5*Math.sin(Math.PI*t);});
 blur(b.h,b,8,2);for(let i=0;i<n;i++){const e=smooth(34,8,Math.min(i,n-1-i));b.h[i]=lerp(b.h[i],i<n/2?h0:h1,e);}blur(b.h,b,4,1);}
for(const r of roads){r.curv=[];const tx=[],tz=[];for(let i=0;i<r.n;i++){const a=at(r,i-1),b=at(r,i+1),x=r.x[b]-r.x[a],z=r.z[b]-r.z[a],l=Math.hypot(x,z);tx.push(x/l);tz.push(z/l);}
  for(let i=0;i<r.n;i++){const a=at(r,i-3),b=at(r,i+3);r.curv.push((tx[a]*tz[b]-tz[a]*tx[b])/12);} // + = sağa dönüş
  blur(r.curv,r,4,2);r.bank=r.curv.map(k=>clamp(k*3.2,-.075,.075));blur(r.bank,r,10,2); // sağa dönüşte dış (sol) yüksek => d<0 yukarı
  r.bank=r.bank.map((b,i)=>-b*(r.closed?1-smooth(260,PLAZA.hx+20,Math.abs(r.x[i]))*(r.z[i]>900?1:0):smooth(6,30,Math.min(i,r.n-1-i))));
  let L=r.n*2,g=0;for(let i=1;i<r.n;i++)g=Math.max(g,Math.abs(r.h[i]-r.h[i-1])/2);console.log(r.name,L,'m; max eğim',(g*100).toFixed(1)+'%','min R',(1/Math.max(...r.curv.map(Math.abs))).toFixed(0),'h',Math.min(...r.h).toFixed(0),Math.max(...r.h).toFixed(0));}
// --- yol etki alanı
const W=new Float32Array(N*N),S=new Float32Array(N*N),D=new Float32Array(N*N).fill(1e9),Hn=new Float32Array(N*N);
roads.forEach((r,ri)=>{for(let k=0;k<r.n;k+=2){const ci=(r.x[k]+HALF)/CELL,cj=(r.z[k]+HALF)/CELL,q=ri?34:46;
  for(let j=Math.max(0,cj-q|0);j<Math.min(N,cj+q);j++)for(let i=Math.max(0,ci-q|0);i<Math.min(N,ci+q);i++){const dx=(i-ci)*CELL,dz=(j-cj)*CELL,d=Math.hypot(dx,dz);if(d>q*CELL)continue;const m=j*N+i,w=1/(d*d*d+30);W[m]+=w;S[m]+=w*r.h[k];if(d<D[m]){D[m]=d;Hn[m]=r.h[k]+r.bank[k]*(-dx*-0+0);}}}});
const plz=(x,z)=>Math.hypot(Math.max(0,Math.abs(x-PLAZA.x)-PLAZA.hx),Math.max(0,Math.abs(z-PLAZA.z)-PLAZA.hz));
// geniş harman (erozyondan önce)
for(let j=0;j<N;j++)for(let i=0;i<N;i++){const m=j*N+i;if(W[m]){const w=smooth(150,14,D[m]);H[m]=lerp(H[m],S[m]/W[m]+(H[m]-S[m]/W[m])*.06,w);}const p=plz(i*CELL-HALF,j*CELL-HALF);if(p<120)H[m]=lerp(H[m],plazaH,smooth(120,6,p));}
// --- hidrolik erozyon (damlacık)
{const T=performance.now(),br=[];for(let a=-2;a<=2;a++)for(let b=-2;b<=2;b++){const d=Math.hypot(a,b);if(d<2.4)br.push([a*N+b,2.4-d]);}const bs=br.reduce((s,b)=>s+b[1],0);br.forEach(b=>b[1]/=bs);
 const lock=m=>smooth(16,60,D[m]);
 for(let q=0;q<900000;q++){let x=3+R()*(N-7),y=3+R()*(N-7);if(H[(y|0)*N+(x|0)]<2){continue;}let dx=0,dy=0,v=1,w=1,s=0;
  for(let l=0;l<48;l++){const i=x|0,j=y|0,k=j*N+i,a=x-i,b=y-j,h00=H[k],h10=H[k+1],h01=H[k+N],h11=H[k+N+1];const gx=(h10-h00)*(1-b)+(h11-h01)*b,gy=(h01-h00)*(1-a)+(h11-h10)*a,h=h00*(1-a)*(1-b)+h10*a*(1-b)+h01*(1-a)*b+h11*a*b;
   dx=dx*.12-gx*.88;dy=dy*.12-gy*.88;const L=Math.hypot(dx,dy);if(L<1e-5)break;dx/=L;dy/=L;x+=dx;y+=dy;if(x<3||y<3||x>N-4||y>N-4)break;
   const i2=x|0,j2=y|0,k2=j2*N+i2,a2=x-i2,b2=y-j2,hn=H[k2]*(1-a2)*(1-b2)+H[k2+1]*a2*(1-b2)+H[k2+N]*(1-a2)*b2+H[k2+N+1]*a2*b2,dh=hn-h;
   const c=Math.max(-dh*.25,.01)*v*w*2.6;
   if(s>c||dh>0){const z=(dh>0?Math.min(dh,s):(s-c)*.3)*lock(k);s-=z;H[k]+=z*(1-a)*(1-b);H[k+1]+=z*a*(1-b);H[k+N]+=z*(1-a)*b;H[k+N+1]+=z*a*b;}
   else{const z=Math.min((c-s)*.28,-dh)*lock(k);for(const e of br)H[k+e[0]]-=z*e[1];s+=z;}
   v=Math.sqrt(Math.max(.05,v*v-dh*1.2));if(v>7)v=7;w*=.985;}}
 console.log('erozyon',((performance.now()-T)/1000).toFixed(1)+'s');}
// --- ince oyma: yol altı
const wtmp=new World(new Uint16Array(N*N),{hmin:0,hmax:1,roads:roads.map(r=>({...r,flags:[]})),plazaH,houses:[],lamps:[]},new Int16Array(0));const q={};
for(let j=0;j<N;j++)for(let i=0;i<N;i++){const m=j*N+i,x=i*CELL-HALF,z=j*CELL-HALF;
  H[m]+=fbm(x/22,z/22,3)*.35*smooth(14,40,D[m]);
  if(D[m]<40){wtmp.near(x,z,q);if(q.road){const h=q.road.half,a=Math.abs(q.d),e=q.h+q.bank*clamp(q.d,-h,h);
    const lo=e-.75;let t=smooth(h+30,h+SH+5,a);H[m]=lerp(H[m],clamp(H[m],e-.9-(a-h)*.5,e-.5+Math.max(0,a-h-SH-2)*.85),t);if(a<h+SH+3.2)H[m]=Math.min(H[m],lo);
  }}
  const p=plz(x,z);if(p<14)H[m]=lerp(H[m],plazaH-.6,smooth(14,5,p));}
// ikinci yolun geçtiği hücrelerde her iki yolun da altında kal
roads.forEach((r,ri)=>{for(let j=0;j<N;j++)for(let i=0;i<N;i++){const m=j*N+i;if(D[m]>14)continue;const x=i*CELL-HALF,z=j*CELL-HALF;wtmp.near(x,z,q,ri);if(q.road&&q.ad<r.half+5)H[m]=Math.min(H[m],q.h+q.bank*clamp(q.d,-r.half,r.half)-.6);}});
let mn=1e9,mx=-1e9;for(const h of H){mn=Math.min(mn,h);mx=Math.max(mx,h);}console.log('h',mn,mx);
const u=new Uint8Array(N*N*2);const H16=new Uint16Array(N*N);for(let j=0;j<N;j++){let p=0;for(let i=0;i<N;i++){const k=j*N+i,v=Math.round((H[k]-mn)/(mx-mn)*65535),d=(v-p)&65535;H16[k]=v;u[k]=d&255;u[N*N+k]=d>>8;p=v;}}
fs.writeFileSync(out+'/height.bin',u);
// --- korkuluklar
const gg=gh;
roads.forEach((r,ri)=>{r.flags=new Array(r.n).fill(0);const o=roads[1-ri];
  for(let i=0;i<r.n;i++){const a=at(r,i-1),b=at(r,i+1);let tx=r.x[b]-r.x[a],tz=r.z[b]-r.z[a],l=Math.hypot(tx,tz);tx/=l;tz/=l;
    for(const s of[-1,1]){let drop=0;for(const e of[9,14,20]){drop=Math.max(drop,r.h[i]-gg(r.x[i]-tz*s*(r.half+e),r.z[i]+tx*s*(r.half+e))-e*.16);}
      const out=r.curv[i]*s<-.008; if(drop>2.2||(out&&(ri||Math.abs(r.curv[i])>.009)))r.flags[i]|=s>0?2:1;}}
  // boşluk doldur / kısa parçaları sil
  for(const bit of[1,2]){const f=r.flags.map(x=>x&bit?1:0);const g=blur(f.slice(),r,10,1);for(let i=0;i<r.n;i++){let on=g[i]>.42;
      const x=r.x[i],z=r.z[i];if(plz(x,z)<30)on=false;let m=1e9;for(let k=0;k<o.n;k+=(ri?1:o.n-1))m=Math.min(m,Math.hypot(o.x[k]-x,o.z[k]-z));if(ri?m<17:m<16)on=false;
      r.flags[i]=(r.flags[i]&~bit)|(on?bit:0);}}});
// --- evler: iki köy
const houses=[],q2={};const occupied=(x,z,rad)=>houses.some(h=>Math.hypot(h[0]-x,h[1]-z)<rad+Math.max(h[3],h[4]));
const wr=wtmp;
const village=(r,s0,s1,rows)=>{for(let i=s0;i<s1;i+=9)for(const s of[-1,1])for(let w=0;w<rows;w++){if(R()<.18)continue;const k=at(r,i+(R()*4|0)),a=at(r,k-1),b=at(r,k+1);let tx=r.x[b]-r.x[a],tz=r.z[b]-r.z[a],l=Math.hypot(tx,tz);tx/=l;tz/=l;
  const hx=4.5+R()*2.8,hz=4+R()*2.2,off=r.half+10.5+hz+w*(19+R()*4),x=r.x[k]-tz*s*off,z=r.z[k]+tx*s*off,g=gg(x,z);if(g<4.5||occupied(x,z,7))continue;wr.near(x,z,q2);if(q2.road&&q2.ad<q2.road.half+hz+5)continue;
  let mnn=1e9,mxx=-1e9;for(const e of[-1,1])for(const f of[-1,1]){const y=gg(x+tx*hx*e-tz*hz*f,z+tz*hx*e+tx*hz*f);mnn=Math.min(mnn,y);mxx=Math.max(mxx,y);}if(mxx-mnn>4.5)continue;
  houses.push([x,z,Math.atan2(tx*0-tz*-s*0+(tz*s),-(tx*s)),hx,hz,1+(R()*2.4|0),mxx+.15,mnn-1.2,R()].map(v=>+v.toFixed(3)));}};
const find=(r,x,z)=>{let m=1e9,k=0;for(let i=0;i<r.n;i++){const d=Math.hypot(r.x[i]-x,r.z[i]-z);if(d<m){m=d;k=i;}}return k;};
{const r=roads[0],a=find(r,1130,720);village(r,a-70,a+150,3);const b=find(r,-1120,880);village(r,b-80,b+90,2);const c=find(r,560,-1330);village(r,c-70,c+60,2);}
// --- sokak lambaları
const lamps=[];{const r=roads[0];const seg=(x,z,p,n)=>{const c=find(r,x,z);for(let i=c-p;i<c+n;i+=17){const k=at(r,i),a=at(r,k-1),b=at(r,k+1);let tx=r.x[b]-r.x[a],tz=r.z[b]-r.z[a],l=Math.hypot(tx,tz);tx/=l;tz/=l;const s=(i/17&1)?1:-1,o=r.half+1.9;lamps.push([r.x[k]-tz*s*o,r.z[k]+tx*s*o,r.h[k]-.2,-(-tz*s),-(tx*s)].map(v=>+v.toFixed(2)));}};
 seg(1130,720,90,170);seg(-1120,880,100,110);seg(560,-1330,90,80);seg(0,1180,200,200);}
// --- ağaçlar: tür 0 meşe 1 çam 2 dişbudak 3 sarı kavak 4 çalı 5 kaya
const T=[];const occ=new Set();
for(let k=0;k<260000&&T.length<21000*4;k++){let x,z;const roadside=T.length<9500*4;
  if(roadside){const r=roads[R()<.68?0:1],i=R()*r.n|0,s=R()<.5?-1:1,o=r.half+5.5+Math.pow(R(),1.6)*70,a=at(r,i-1),b=at(r,i+1);let tx=r.x[b]-r.x[a],tz=r.z[b]-r.z[a],l=Math.hypot(tx,tz);x=r.x[i]-tz/l*s*o;z=r.z[i]+tx/l*s*o;}
  else{x=(R()*2-1)*1800;z=(R()*2-1)*1800;}
  const y=gg(x,z);if(y<4.6)continue;const sl=Math.hypot(gg(x+5,z)-gg(x-5,z),gg(x,z+5)-gg(x,z-5))/10;
  const f=fbm(x/330+20,z/330,4)+.12;let p=smooth(-.12,.3,f);if(y>150)p=Math.max(p,.5);if(y>270)p*=smooth(330,270,y);p*=smooth(.95,.6,sl);const bushy=R()<.2;
  if(R()>(bushy?.35+p*.4:p*.95+.02))continue;wr.near(x,z,q2);const isRock=R()<.05||(sl>.62&&R()<.5);
  if(q2.road&&q2.ad<q2.road.half+(bushy||isRock?5.2:6.5))continue;if(plz(x,z)<9)continue;if(occupied(x,z,5))continue;if(lamps.some(l=>Math.hypot(l[0]-x,l[1]-z)<4))continue;
  const key=(Math.floor(x/(bushy?3:5.2))+2000)*8000+Math.floor(z/(bushy?3:5.2));if(occ.has(key))continue;occ.add(key);
  const alt=y+fbm(x/200,z/200,2)*45;let t=isRock?5:bushy?4:alt>70?(R()<.88?1:3):R()<.13+smooth(.1,.4,fbm(x/160+70,z/160,2))*.75?3:alt<26&&R()<.55?2:R()<.72?0:1;
  const sc=.72+R()*.62;T.push(Math.round(x*8),Math.round(z*8),t|(Math.floor(R()*64)<<4),Math.round(sc*1000));}
fs.writeFileSync(out+'/trees.bin',new Int16Array(T));console.log('ağaç',T.length/4,'ev',houses.length,'lamba',lamps.length);
const f=(a,k)=>a.map(v=>+v.toFixed(k));
fs.writeFileSync(out+'/world.json',JSON.stringify({hmin:mn,hmax:mx,plazaH,houses,lamps,roads:roads.map(r=>({name:r.name,closed:r.closed,half:r.half,x:f(r.x,2),z:f(r.z,2),h:f(r.h,3),curv:f(r.curv,5),bank:f(r.bank,4),flags:r.flags}))}));
// --- önizleme
if(process.argv[3]){const P=Buffer.alloc(N*N*3);for(let j=0;j<N;j++)for(let i=0;i<N;i++){const m=j*N+i,h=H[m],dx=(H[Math.min(m+1,N*N-1)]-h),dz=(H[Math.min(m+N,N*N-1)]-h),s=clamp(.75-(dx*.6+dz*.6)/4,.2,1.3);let c=h<0?[30,70,110+h*2]:h<3?[190,175,130]:Math.hypot(dx,dz)>3?[120,110,100]:[80,110,55];if(D[m]<5)c=[230,80,60];for(let k=0;k<3;k++)P[m*3+k]=clamp(c[k]*(h<0?1:s),0,255);}
 for(let i=0;i<T.length;i+=4){const m=((T[i+1]/8+HALF)/4|0)*N+((T[i]/8+HALF)/4|0),t=T[i+2]&15;P.set([[20,60,20],[10,50,40],[40,80,20],[200,160,20],[70,120,40],[150,150,150]][t],m*3);}
 for(const h of houses){const m=((h[1]+HALF)/4|0)*N+((h[0]+HALF)/4|0);P.set([255,255,255],m*3);P.set([255,255,255],m*3+3);}
 fs.writeFileSync(process.argv[3],Buffer.concat([Buffer.from(`P6 ${N} ${N} 255\n`),P]));}
