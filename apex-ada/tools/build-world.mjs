// Ada üretimi: temel arazi -> yol profili -> erozyon -> yol oyma -> ağaç/ev yerleşimi
import fs from 'fs';import {clamp,lerp,smooth,rng,noise,fbm,ridged} from '../js/util.js';
import {SIZE,N,CELL,HALF,SH,PLAZA,World} from '../js/world.js';
// Kullanım: node tools/build-world.mjs çıktı_klasörü harita(ada|kanyon|kar|sehir|spa|monza|silverstone) [önizleme.ppm]
const out=process.argv[2],MAP=process.argv[3]||'ada';const R=rng({ada:7,kanyon:21,kar:33,sehir:45,spa:51,monza:52,silverstone:53}[MAP]);
// Gerçek pistler: orta çizgi tools/tracks.json; yükselti [mesafe m, yükseklik m] yaklaşık değerlerdir
const TRK={spa:{h:[[0,56],[330,59],[700,48],[1040,34],[1130,37],[1290,63],[1500,75],[2300,107],[2480,110],[2750,104],[3080,86],[3500,68],[3850,54],[4450,36],[5000,20],[5350,13],[5800,22],[6200,31],[6700,47],[7000,56]],b0:1650,B:[[190,-575],[290,-505],[280,-400],[150,-365],[60,-435],[-40,-480],[-130,-425],[-120,-335],[-70,-285]],b1:6330,name:'Spa-Francorchamps',hill:75,wood:1},
 monza:{h:[[0,14],[900,15],[1700,17],[2400,22],[2900,24],[3400,18],[4000,13],[4800,12],[5790,14]],b0:700,B:[[50,-490],[-10,-430],[-110,-450],[-220,-485],[-320,-435],[-290,-360],[-180,-350],[-145,-315]],b1:4300,name:'Monza',hill:16,wood:.9},
 silverstone:{h:[[0,18],[900,15],[1800,13],[2600,17],[3300,21],[4200,24],[5000,22],[5886,18]],b0:4400,B:[[240,-425],[320,-355],[425,-320],[430,-220],[330,-180],[240,-130],[265,-40],[330,20]],b1:230,name:'Silverstone',hill:9,wood:.3}}[MAP];
const RT={ada:{}};RT.ada.A=[[0,1180],[350,1190],[700,1120],[960,960],[1100,740],[1330,600],[1480,360],[1420,90],[1250,-110],[1240,-330],[1400,-560],[1330,-830],[1080,-960],[860,-1120],[560,-1330],[220,-1290],[20,-1120],[-230,-1080],[-480,-1240],[-800,-1230],[-1020,-1020],[-1080,-760],[-1310,-560],[-1420,-280],[-1280,-20],[-1290,260],[-1460,480],[-1370,760],[-1120,880],[-900,1060],[-620,1210],[-300,1180]];
RT.ada.B=[[-1280,-20],[-1130,-10],[-980,-90],[-860,-230],[-700,-330],[-600,-290],[-600,-200],[-720,-110],[-800,0],[-740,90],[-620,70],[-520,-60],[-430,-200],[-340,-250],[-270,-190],[-290,-80],[-360,60],[-310,150],[-200,140],[-110,20],[-20,-120],[90,-200],[210,-160],[280,-30],[380,60],[520,50],[590,-60],[560,-190],[620,-290],[760,-290],[860,-180],[940,-50],[1060,10],[1160,-60],[1250,-110]];
RT.kanyon={A:[[0,1180],[350,1190],[700,1120],[1000,900],[940,640],[1120,430],[1420,250],[1380,-120],[1130,-320],[1190,-640],[1000,-980],[620,-1060],[380,-840],[60,-760],[-260,-960],[-640,-1180],[-1040,-1080],[-1260,-720],[-1100,-380],[-1300,-60],[-1420,330],[-1220,640],[-1250,960],[-960,1190],[-620,1210],[-300,1180]],
 B:[[-1100,-380],[-920,-350],[-740,-200],[-560,-180],[-420,-20],[-460,180],[-300,320],[-90,270],[-40,60],[120,-60],[290,10],[360,210],[550,300],[710,190],[690,-20],[800,-190],[970,-250],[1130,-320]]};
RT.kar={A:[[0,1180],[350,1190],[700,1120],[1040,1020],[1340,820],[1460,480],[1270,220],[1040,40],[1060,-220],[1320,-420],[1440,-780],[1180,-1080],[820,-1180],[520,-1040],[220,-1130],[-120,-1300],[-460,-1160],[-660,-900],[-980,-890],[-1290,-1040],[-1480,-740],[-1360,-380],[-1140,-160],[-1240,160],[-1460,420],[-1400,760],[-1140,960],[-880,1080],[-620,1190],[-300,1180]],
 B:[[-1140,-160],[-980,-210],[-810,-110],[-710,60],[-810,230],[-730,400],[-560,420],[-460,260],[-490,60],[-370,-90],[-210,-50],[-150,140],[-10,260],[140,180],[130,-20],[250,-170],[420,-130],[470,60],[620,170],[810,110],[1040,40]]};
RT.sehir={A:[[0,1180],[320,1180],[610,1175],[750,1060],[775,820],[880,690],[1080,665],[1210,550],[1230,200],[1215,-140],[1100,-270],[910,-300],[790,-420],[770,-740],[650,-870],[300,-890],[10,-870],[-110,-750],[-130,-570],[-250,-450],[-600,-430],[-890,-430],[-1010,-310],[-1030,0],[-1030,400],[-1030,760],[-1015,1050],[-890,1170],[-600,1185],[-300,1180]],
 B:[[-1030,0],[-880,-5],[-720,15],[-610,130],[-590,370],[-470,490],[-290,480],[-175,370],[-160,150],[-40,25],[180,20],[300,130],[325,360],[440,480],[600,455],[700,330],[800,220],[980,195],[1230,200]]};
let TJ;if(TRK){TJ=JSON.parse(fs.readFileSync(new URL('./tracks.json',import.meta.url)))[MAP];const P=TJ.p,k=d=>P[Math.round(d/TJ.len*P.length)%P.length];RT[MAP]={A:P,B:[k(TRK.b0),...TRK.B,k(TRK.b1)]};PLAZA.x=TJ.plaza[0];PLAZA.z=TJ.plaza[1];}
const {A,B}=RT[MAP],BUMP={ada:128,kanyon:92,kar:165,sehir:7}[MAP]??3,LIM={ada:[7,75],kanyon:[8,60],kar:[7,110],sehir:[8,16]}[MAP]||[5,130],CITY=MAP==='sehir';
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
const roads=[Object.assign(curve(A,true),{half:TJ?Math.max(5.2,TJ.half):5.6,name:TRK?TRK.name:{ada:'Kıyı Halkası',kanyon:'Çöl Halkası',kar:'Fiyort Yolu',sehir:'Şehir Turu'}[MAP]}),Object.assign(curve(B,false),{half:4.6,name:TRK?'Servis Yolu':{ada:'Zirve Geçişi',kanyon:'Kızıl Geçit',kar:'Buzul Geçidi',sehir:'Merkez Sokakları'}[MAP]})];
const BASE={kanyon:(x,z)=>{const wx=x+fbm(x/260+4,z/260,4)*70,wz=z+fbm(x/260,z/260+7,4)*70,n=fbm(wx/560+11,wz/560+3,4)+.05*fbm(x/60,z/60,3),d=Math.max(Math.abs(x),Math.abs(z))+fbm(x/300,z/300,3)*160;
   const st=(a,b)=>smooth(a-.045,b-.045,n),rim=smooth(1480,1700,d);const mesa=st(.05,.085)*46+st(.13,.16)*40+st(.23,.26)*52+st(.34,.37)*40;const top=fbm(x/70,z/70,4)*5;
   return 13+fbm(x/420,z/420,5)*12+Math.max(0,fbm(x/140+3,z/140,3))*5+mesa*(1-rim)+rim*(150+ridged(x/500+4,z/500,6)*120)+top*st(.05,.2);},
 kar:(x,z)=>{const a=Math.atan2(z,x),d=Math.hypot(x,z)+fbm(Math.cos(a)*1.9+13,Math.sin(a)*1.9,3)*210+fbm(x/260+5,z/260,4)*80,m=smooth(1840,1540,d);const nx=x+fbm(x/500+3,z/500,3)*140,nz=z+fbm(x/500+19,z/500,3)*140;
   const pk=(cx,cz,r,h,s)=>Math.pow(smooth(r,40,Math.hypot(x-cx,z-cz)),1.25)*(h*.35+ridged(nx/520+s,nz/520,7)*h);
   return m*(10+fbm(x/420+7,z/420,5)*14+Math.max(0,fbm(x/800+9,z/800,3))*60)-(1-m)*24+m*(pk(60,-420,900,430,0)+pk(-900,380,620,300,5)+pk(760,520,620,290,9)+pk(-900,-600,520,260,2)+pk(150,700,420,150,3)+pk(1000,-700,480,280,7));},
 sehir:(x,z)=>{const a=Math.atan2(z,x),d=Math.hypot(x,z)+fbm(Math.cos(a)*1.4+23,Math.sin(a)*1.4,3)*150,m=smooth(1760,1560,d);const hill=smooth(700,150,Math.hypot(x+1050,z+1050))*(30+ridged(x/420,z/420,6)*200)+smooth(520,120,Math.hypot(x-1250,z+950))*(20+ridged(x/380+4,z/380,6)*130);
   return m*(11+fbm(x/500,z/500,4)*3.5+hill)-(1-m)*20;}};
const base=BASE[MAP]||((x,z)=>{
  const a=Math.atan2(z,x),wr=fbm(Math.cos(a)*1.6+3,Math.sin(a)*1.6,3)*190+fbm(x/260,z/260,4)*70,d=Math.hypot(x,z)+wr;
  const m=smooth(1800,1520,d),mt=smooth(1180,150,Math.hypot((x-60)*.95,(z+330)*1.15));
  const nx=x+fbm(x/500,z/500,3)*120,nz=z+fbm(x/500+9,z/500,3)*120;
  const plain=9+fbm(x/420,z/420,5)*13+Math.max(0,fbm(x/900+4,z/900,3))*45;
  return m*plain+mt*mt*(ridged(nx/760,nz/760,7)*430+40)*m-(1-m)*22+m*mt*20
    +m*(Math.pow(smooth(620,60,Math.hypot(x+560,z+720)),1.3)*(90+ridged(nx/420+5,nz/420,6)*190)+Math.pow(smooth(560,40,Math.hypot(x-420,z-560)),1.3)*(40+ridged(nx/380+9,nz/380,6)*120)+Math.pow(smooth(480,40,Math.hypot(x+560,z-560)),1.3)*(35+ridged(nx/360+2,nz/360,6)*100)+Math.pow(smooth(420,40,Math.hypot(x-860,z+560)),1.3)*(30+ridged(nx/340+3,nz/340,6)*110));});
if(TRK){const c=TRK.h,r=roads[0],K=[];r.h=Array.from({length:r.n},(_,i)=>{const d=i/r.n*c[c.length-1][0];let k=0;while(c[k+1][0]<d)k++;return lerp(c[k][1],c[k+1][1],(d-c[k][0])/(c[k+1][0]-c[k][0]));});blur(r.h,r,18,2);for(let i=0;i<r.n;i+=45)K.push([r.x[i],r.z[i],r.h[i]]);
 BASE[MAP]=(x,z)=>{let w=0,s=0,m=1e9;for(const [a,b,h] of K){const d=(a-x)**2+(b-z)**2,q=1/(d*d+4e7);w+=q;s+=q*h;if(d<m)m=d;}const d=Math.max(Math.abs(x),Math.abs(z))+fbm(x/300,z/300,3)*150,rim=smooth(1450,1950,d),far=smooth(120,700,Math.sqrt(m));return s/w+fbm(x/170,z/170,4)*4+far*(fbm(x/620+5,z/620,5)*TRK.hill+TRK.hill*.25)+rim*(35+ridged(x/600,z/600,6)*110);};}
const HB=BASE[MAP]||base;const H=new Float32Array(N*N);for(let j=0;j<N;j++)for(let i=0;i<N;i++)H[j*N+i]=Math.max(TRK?5:-1e9,HB(i*CELL-HALF,j*CELL-HALF));
const gh=(x,z)=>{const u=clamp((x+HALF)/CELL,0,N-1.01),v=clamp((z+HALF)/CELL,0,N-1.01),i=u|0,j=v|0,a=u-i,b=v-j,k=j*N+i;return lerp(lerp(H[k],H[k+1],a),lerp(H[k+N],H[k+N+1],a),b);};
// --- yol yükseklik profili
const plazaH=TRK?+roads[0].h[Math.round(TJ.pad/TJ.p.length*roads[0].n)%roads[0].n].toFixed(2):11;
{const r=roads[0];if(TRK){for(let i=0;i<r.n;i++)if(Math.abs(r.z[i]-PLAZA.z-68)<14)r.h[i]=lerp(r.h[i],plazaH+.02,smooth(250,118,Math.abs(r.x[i]-PLAZA.x)));blur(r.h,r,12,2);}else{r.h=Array.from({length:r.n},(_,i)=>clamp(gh(r.x[i],r.z[i]),LIM[0],LIM[1]));blur(r.h,r,45,3);
 r.h=r.h.map((h,i)=>h+fbm(i/90,3.3,2)*(CITY?1:4));blur(r.h,r,14,2);
 for(let i=0;i<r.n;i++){const d=Math.abs(r.x[i])<700&&r.z[i]>900?smooth(MAP==='ada'?320:690,PLAZA.hx+(MAP==='ada'?25:60),Math.abs(r.x[i])):0;r.h[i]=lerp(r.h[i],plazaH+.02,d);}
 if(MAP!=='ada'){for(let p=0;p<2;p++){for(let i=0;i<2*r.n;i++)r.h[i%r.n]=Math.min(r.h[i%r.n],r.h[at(r,i%r.n-1)]+.2);for(let i=2*r.n;i>0;i--)r.h[i%r.n]=Math.min(r.h[i%r.n],r.h[at(r,i%r.n+1)]+.2);}blur(r.h,r,20,2);}}
 const b=roads[1],n=b.n,near=(x,z)=>{let m=1e9,k=0;for(let i=0;i<r.n;i++){const d=(r.x[i]-x)**2+(r.z[i]-z)**2;if(d<m){m=d;k=i;}}return k;};
 const h0=r.h[near(b.x[0],b.z[0])],h1=r.h[near(b.x[n-1],b.z[n-1])];
 b.h=Array.from({length:n},(_,i)=>{const t=i/(n-1);return lerp(h0,h1,t)+BUMP*Math.pow(Math.sin(Math.PI*t),1.35)+fbm(i/70,8,2)*(CITY?1:5)*Math.sin(Math.PI*t);});
 blur(b.h,b,8,2);for(let i=0;i<n;i++){const e=smooth(34,8,Math.min(i,n-1-i));b.h[i]=lerp(b.h[i],i<n/2?h0:h1,e);}blur(b.h,b,4,1);}
for(const r of roads){r.curv=[];const tx=[],tz=[];for(let i=0;i<r.n;i++){const a=at(r,i-1),b=at(r,i+1),x=r.x[b]-r.x[a],z=r.z[b]-r.z[a],l=Math.hypot(x,z);tx.push(x/l);tz.push(z/l);}
  for(let i=0;i<r.n;i++){const a=at(r,i-3),b=at(r,i+3);r.curv.push((tx[a]*tz[b]-tz[a]*tx[b])/12);} // + = sağa dönüş
  blur(r.curv,r,4,2);r.bank=r.curv.map(k=>clamp(k*3.2,-.075,.075));blur(r.bank,r,10,2); // sağa dönüşte dış (sol) yüksek => d<0 yukarı
  r.bank=r.bank.map((b,i)=>-b*(r.closed?1-(TRK?smooth(200,PLAZA.hx+15,Math.abs(r.x[i]-PLAZA.x))*(Math.abs(r.z[i]-PLAZA.z-68)<14?1:0):0)-(TRK?0:1)*smooth(260,PLAZA.hx+20,Math.abs(r.x[i]))*(r.z[i]>900?1:0):smooth(6,30,Math.min(i,r.n-1-i))));
  let L=r.n*2,g=0;for(let i=1;i<r.n;i++)g=Math.max(g,Math.abs(r.h[i]-r.h[i-1])/2);console.log(r.name,L,'m; max eğim',(g*100).toFixed(1)+'%','min R',(1/Math.max(...r.curv.map(Math.abs))).toFixed(0),'h',Math.min(...r.h).toFixed(0),Math.max(...r.h).toFixed(0));}
// kavşakta servis yolu ana yolun eğimine yatar
if(TRK){const a=roads[0],b=roads[1],n=b.n;for(const e of[0,n-1]){let m=1e9,k=0;for(let i=0;i<a.n;i++){const d=(a.x[i]-b.x[e])**2+(a.z[i]-b.z[e])**2;if(d<m){m=d;k=i;}}const p=at(a,k-3),q=at(a,k+3),sl=(a.h[q]-a.h[p])/12,tx=(a.x[q]-a.x[p])/12,tz=(a.z[q]-a.z[p])/12,s=e?-1:1,u=b.x[e+s*3]-b.x[e],v=b.z[e+s*3]-b.z[e],l=Math.hypot(u,v)*s,bk=sl*(-v/l*tx+u/l*tz);for(let i=0;i<26;i++){const j=e?n-1-i:i;b.bank[j]=lerp(bk,b.bank[j],smooth(8,25,i));}}}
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
 for(let q=0;q<(TRK?160000:900000);q++){let x=3+R()*(N-7),y=3+R()*(N-7);if(H[(y|0)*N+(x|0)]<2){continue;}let dx=0,dy=0,v=1,w=1,s=0;
  for(let l=0;l<48;l++){const i=x|0,j=y|0,k=j*N+i,a=x-i,b=y-j,h00=H[k],h10=H[k+1],h01=H[k+N],h11=H[k+N+1];const gx=(h10-h00)*(1-b)+(h11-h01)*b,gy=(h01-h00)*(1-a)+(h11-h10)*a,h=h00*(1-a)*(1-b)+h10*a*(1-b)+h01*(1-a)*b+h11*a*b;
   dx=dx*.12-gx*.88;dy=dy*.12-gy*.88;const L=Math.hypot(dx,dy);if(L<1e-5)break;dx/=L;dy/=L;x+=dx;y+=dy;if(x<3||y<3||x>N-4||y>N-4)break;
   const i2=x|0,j2=y|0,k2=j2*N+i2,a2=x-i2,b2=y-j2,hn=H[k2]*(1-a2)*(1-b2)+H[k2+1]*a2*(1-b2)+H[k2+N]*(1-a2)*b2+H[k2+N+1]*a2*b2,dh=hn-h;
   const c=Math.max(-dh*.25,.01)*v*w*2.6;
   if(s>c||dh>0){const z=(dh>0?Math.min(dh,s):(s-c)*.3)*lock(k);s-=z;H[k]+=z*(1-a)*(1-b);H[k+1]+=z*a*(1-b);H[k+N]+=z*(1-a)*b;H[k+N+1]+=z*a*b;}
   else{const z=Math.min((c-s)*.28,-dh)*lock(k);for(const e of br)H[k+e[0]]-=z*e[1];s+=z;}
   v=Math.sqrt(Math.max(.05,v*v-dh*1.2));if(v>7)v=7;w*=.985;}}
 console.log('erozyon',((performance.now()-T)/1000).toFixed(1)+'s');}
// --- ince oyma: yol altı
const wtmp=new World(new Uint16Array(N*N),{plaza:TRK&&PLAZA,hmin:0,hmax:1,roads:roads.map(r=>({...r,flags:[]})),plazaH,houses:[],lamps:[]},new Int16Array(0));const q={};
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
// --- pist: çakıl havuzları, lastik duvarlar, tribünler
const track=TRK?{walls:[],stands:[]}:undefined;
if(TRK){roads.forEach(r=>r.flags.fill(0));const r=roads[0],q3={},clear=(x,z,m)=>{let ok=true;for(const o of roads)for(let k=0;k<o.n;k+=3)if(Math.hypot(o.x[k]-x,o.z[k]-z)<o.half+m){ok=false;break;}return ok&&plz(x,z)>6;};
 const C=blur(r.curv.slice(),r,6,1);r.trap=new Array(r.n).fill(0);for(const s of[-1,1]){const g=blur(C.map(c=>c*s<-.0062?1:0),r,14,2);for(let i=0;i<r.n;i++)if(g[at(r,i-10)]>.2&&plz(r.x[i],r.z[i])>45)r.trap[i]|=s>0?2:1;}
 for(const s of[-1,1])for(let i=0;i<r.n;i+=1){if(!(r.trap[i]&(s>0?2:1)))continue;const a=at(r,i-1),b=at(r,i+1);let tx=r.x[b]-r.x[a],tz=r.z[b]-r.z[a],l=Math.hypot(tx,tz);tx/=l;tz/=l;const o=(r.half+SH+18)*s,x=r.x[i]-tz*o,z=r.z[i]+tx*o;if(clear(x,z,15))track.walls.push([x,z,gh(x,z),Math.atan2(tx,tz),s].map(v=>+v.toFixed(2)));}
 const stand=(i,s,len,off)=>{i=at(r,i);const a=at(r,i-2),b=at(r,i+2);let tx=r.x[b]-r.x[a],tz=r.z[b]-r.z[a],l=Math.hypot(tx,tz);tx/=l;tz/=l;const o=(r.half+off)*s,x=r.x[i]-tz*o,z=r.z[i]+tx*o;for(const e of[-.5,-.25,0,.25,.5])for(const f of[0,13])if(!clear(x+tx*len*e-tz*s*f,z+tz*len*e+tx*s*f,f?16:off-4))return false;let y=-1e9,m=1e9;for(const e of[-.5,0,.5])for(const f of[0,13]){const h=gh(x+tx*len*e-tz*s*f,z+tz*len*e+tx*s*f);y=Math.max(y,h);m=Math.min(m,h);}track.stands.push([x,z,y,Math.atan2(tx,tz),s,len,m].map(v=>+v.toFixed(2)));return true;};
 const sd=r.x[at(r,5)]>r.x[0]?1:-1;for(const d of[-62,0,62])stand(d>>1,sd,56,15);
 const pk=[];for(let i=0;i<r.n;i++){const c=Math.abs(C[i]);if(c>.009&&c>=Math.abs(C[at(r,i-1)])&&c>Math.abs(C[at(r,i+1)])&&!pk.some(k=>Math.abs(k-i)<120))pk.push(i);}
 for(const i of pk){const s=C[i]>0?-1:1;for(const e of[20,-45,50,-80])if(stand(i+e,s,40,SH+26)||stand(i+e,-s,40,18))break;}
 console.log('duvar',track.walls.length,'tribün',track.stands.length);}
// --- evler: iki köy
const houses=[],q2={};const occupied=(x,z,rad)=>houses.some(h=>Math.hypot(h[0]-x,h[1]-z)<rad+Math.max(h[3],h[4]));
const wr=wtmp;
const village=(r,s0,s1,rows,skip=.18,tower=false)=>{const step=tower?16:9;for(let i=s0;i<s1;i+=step)for(const s of[-1,1])for(let w=0;w<rows;w++){if(R()<skip)continue;const k=at(r,i+(R()*4|0)),a=at(r,k-1),b=at(r,k+1);let tx=r.x[b]-r.x[a],tz=r.z[b]-r.z[a],l=Math.hypot(tx,tz);tx/=l;tz/=l;
  const hx=tower?9.5+R()*5:4.5+R()*2.8,hz=tower?9+R()*5:4+R()*2.2,off=r.half+(tower?8:10.5)+hz+w*(tower?33+R()*5:19+R()*4),x=r.x[k]-tz*s*off,z=r.z[k]+tx*s*off,g=gg(x,z);if(g<4.5||occupied(x,z,tower?hx+3:7)||plz(x,z)<hx+12)continue;wr.near(x,z,q2);if(q2.road&&q2.ad<q2.road.half+Math.hypot(hx,hz)*(tower?.85:0)+(tower?4:hz+5))continue;
  if(tower){let bad=false;for(const o of roads)for(let e=0;e<o.n;e+=3){const dx=o.x[e]-x,dz=o.z[e]-z;if(dx*dx+dz*dz<1600){const u=Math.abs(dx*tx+dz*tz)-hx,v=Math.abs(-dx*tz+dz*tx)-hz;if(Math.max(u,v)<o.half+5){bad=true;break;}}}if(bad)continue;}
  let mnn=1e9,mxx=-1e9;for(const e of[-1,1])for(const f of[-1,1]){const y=gg(x+tx*hx*e-tz*hz*f,z+tz*hx*e+tx*hz*f);mnn=Math.min(mnn,y);mxx=Math.max(mxx,y);}if(mxx-mnn>4.5)continue;
  const cen=smooth(1100,200,Math.hypot(x-60,z-150)),fl=tower?Math.round(5+R()*7+Math.pow(R(),2.2)*34*(.25+cen)+(w>0?R()*9:0)):1+(R()*2.4|0);
  houses.push([x,z,Math.atan2(tx*0-tz*-s*0+(tz*s),-(tx*s)),hx,hz,fl,mxx+.15,mnn-1.2,R()].map(v=>+v.toFixed(3)));}};
const find=(r,x,z)=>{let m=1e9,k=0;for(let i=0;i<r.n;i++){const d=Math.hypot(r.x[i]-x,r.z[i]-z);if(d<m){m=d;k=i;}}return k;};
if(MAP==='kanyon'){const r=roads[0],a=find(r,1150,420);village(r,a-45,a+60,2,.45);const b=find(r,-1220,640);village(r,b-40,b+50,1,.5);}
else if(MAP==='kar'){const r=roads[0],a=find(r,1340,820);village(r,a-80,a+90,3);const b=find(r,-1290,-1040);village(r,b-60,b+70,2);const c=find(r,220,-1130);village(r,c-60,c+70,2);const d=find(r,-1140,960);village(r,d-50,d+60,2);}
else if(CITY){village(roads[1],14,roads[1].n-14,2,.08,true);village(roads[0],0,roads[0].n,3,.12,true);
 for(let gx=-1200;gx<=1300;gx+=62)for(let gz=-820;gz<=1420;gz+=62){if(R()<.42)continue;const hx=11+R()*8,hz=11+R()*8,x=gx+(R()-.5)*14,z=gz+(R()-.5)*14,g=gg(x,z);if(g<6||g>17||occupied(x,z,hx+7)||plz(x,z)<34)continue;let bad=false;for(const o of roads)for(let e=0;e<o.n;e+=4)if(Math.max(Math.abs(o.x[e]-x)-hx,Math.abs(o.z[e]-z)-hz)<16){bad=true;break;}if(bad)continue;const cen=smooth(1100,200,Math.hypot(x-60,z-150));houses.push([x,z,0,hx,hz,Math.round(7+R()*10+Math.pow(R(),2)*38*(.2+cen)),g+.6,g-2,R()].map(v=>+v.toFixed(3)));}}
else if(TRK);
else{const r=roads[0],a=find(r,1130,720);village(r,a-70,a+150,3);const b=find(r,-1120,880);village(r,b-80,b+90,2);const c=find(r,560,-1330);village(r,c-70,c+60,2);}
// --- sokak lambaları
const lamps=[];{const r=roads[0];const seg=(x,z,p,n)=>{const c=find(r,x,z);for(let i=c-p;i<c+n;i+=17){const k=at(r,i),a=at(r,k-1),b=at(r,k+1);let tx=r.x[b]-r.x[a],tz=r.z[b]-r.z[a],l=Math.hypot(tx,tz);tx/=l;tz/=l;const s=(i/17&1)?1:-1,o=r.half+1.9;lamps.push([r.x[k]-tz*s*o,r.z[k]+tx*s*o,r.h[k]-.2,-(-tz*s),-(tx*s)].map(v=>+v.toFixed(2)));}};
 if(MAP==='ada'){seg(1130,720,90,170);seg(-1120,880,100,110);seg(560,-1330,90,80);}if(MAP==='kanyon'){seg(1150,420,50,65);seg(-1220,640,45,55);}if(MAP==='kar'){seg(1340,820,85,95);seg(-1290,-1040,65,75);seg(220,-1130,65,75);seg(-1140,960,55,65);}
 if(!CITY)seg(TRK?PLAZA.x:0,TRK?PLAZA.z+68:1180,TRK?90:200,TRK?90:200);else for(const r of roads)for(let i=r.closed?0:14;i<r.n-(r.closed?0:14);i+=17){const k=at(r,i),a=at(r,k-1),b=at(r,k+1);let tx=r.x[b]-r.x[a],tz=r.z[b]-r.z[a],l=Math.hypot(tx,tz);tx/=l;tz/=l;const s=(i/17&1)?1:-1,o=r.half+1.9,x=r.x[k]-tz*s*o,z=r.z[k]+tx*s*o;wr.near(x,z,q2);if(q2.road&&q2.ad<q2.road.half+1.2)continue;lamps.push([x,z,r.h[k]-.2,-(-tz*s),-(tx*s)].map(v=>+v.toFixed(2)));}}
// --- ağaçlar: tür 0 meşe 1 çam 2 dişbudak 3 sarı kavak 4 çalı 5 kaya
const T=[];const occ=new Set();
for(let k=0;k<260000&&T.length<({ada:21000,kanyon:9000,kar:21000,sehir:6500}[MAP]??(5000+15000*TRK.wood))*4;k++){let x,z;const roadside=T.length<({ada:9500,kanyon:5200,kar:9500,sehir:3600}[MAP]??(2500+6500*TRK.wood))*4;
  if(roadside){const r=roads[R()<.68?0:1],i=R()*r.n|0,s=R()<.5?-1:1,o=r.half+(TRK?27:5.5)+Math.pow(R(),1.6)*(TRK?110:70),a=at(r,i-1),b=at(r,i+1);let tx=r.x[b]-r.x[a],tz=r.z[b]-r.z[a],l=Math.hypot(tx,tz);x=r.x[i]-tz/l*s*o;z=r.z[i]+tx/l*s*o;}
  else if(TRK){const r=roads[0],i=R()*r.n|0,a=R()*6.283,o=40+Math.pow(R(),1.4)*620;x=r.x[i]+Math.cos(a)*o;z=r.z[i]+Math.sin(a)*o;}
  else{x=(R()*2-1)*1800;z=(R()*2-1)*1800;}
  const y=gg(x,z);if(y<4.6)continue;const sl=Math.hypot(gg(x+5,z)-gg(x-5,z),gg(x,z+5)-gg(x,z-5))/10;
  const f=fbm(x/330+20,z/330,4)+.12;let p=smooth(-.12,.3,f);if(y>150)p=Math.max(p,.5);if(y>270)p*=smooth(330,270,y);p*=smooth(.95,.6,sl);const bushy=R()<(MAP==='kanyon'?.45:.2);if(MAP==='kanyon')p=sl>.5?.1:.32;if(MAP==='kar'){p=Math.min(1,p*1.25+.08);if(y>230)p*=smooth(330,240,y);}if(CITY)p=y>24?.8:.45;if(TRK){p=clamp(p*1.3+(TRK.wood-.5)*.9,0,1)*smooth(.95,.6,sl);}
  if(R()>(bushy?.35+p*.4:p*.95+.02))continue;wr.near(x,z,q2);const isRock=R()<.05||(sl>.62&&R()<.5);
  if(q2.road&&q2.ad<q2.road.half+(TRK&&!(q2.ri)?25:bushy||isRock?5.2:6.5))continue;if(TRK&&track.stands.some(s=>Math.hypot(s[0]-x,s[1]-z)<38))continue;if(TRK&&track.walls.some(s=>Math.abs(s[0]-x)<4&&Math.abs(s[1]-z)<4))continue;if(plz(x,z)<9)continue;if(occupied(x,z,CITY?6:5))continue;if(lamps.some(l=>Math.hypot(l[0]-x,l[1]-z)<4))continue;
  const key=(Math.floor(x/(bushy?3:5.2))+2000)*8000+Math.floor(z/(bushy?3:5.2));if(occ.has(key))continue;occ.add(key);
  const alt=y+fbm(x/200,z/200,2)*45;let t=isRock?(TRK?4:5):bushy?4:alt>70?(R()<.88?1:3):R()<.13+smooth(.1,.4,fbm(x/160+70,z/160,2))*.75?3:alt<26&&R()<.55?2:R()<.72?0:1;
  if(MAP==='kanyon')t=isRock||R()<.22?5:bushy?4:6;if(MAP==='kar')t=isRock?5:bushy?4:R()<.93?1:3;if(CITY)t=isRock?4:bushy?4:R()<.5?2:R()<.7?0:3;
  const sc=.72+R()*.62;T.push(Math.round(x*8),Math.round(z*8),t|(Math.floor(R()*64)<<4),Math.round(sc*1000));}
fs.writeFileSync(out+'/trees.bin',new Int16Array(T));console.log('ağaç',T.length/4,'ev',houses.length,'lamba',lamps.length);
const f=(a,k)=>a.map(v=>+v.toFixed(k));
fs.writeFileSync(out+'/world.json',JSON.stringify({map:MAP,plaza:TRK?{x:PLAZA.x,z:PLAZA.z}:undefined,track,hmin:mn,hmax:mx,plazaH,houses,lamps,roads:roads.map(r=>({name:r.name,closed:r.closed,half:r.half,x:f(r.x,2),z:f(r.z,2),h:f(r.h,3),curv:f(r.curv,5),bank:f(r.bank,4),flags:r.flags,trap:r.trap}))}));
// --- önizleme
if(process.argv[4]){const P=Buffer.alloc(N*N*3);for(let j=0;j<N;j++)for(let i=0;i<N;i++){const m=j*N+i,h=H[m],dx=(H[Math.min(m+1,N*N-1)]-h),dz=(H[Math.min(m+N,N*N-1)]-h),s=clamp(.75-(dx*.6+dz*.6)/4,.2,1.3);let c=h<0?[30,70,110+h*2]:h<3?[190,175,130]:Math.hypot(dx,dz)>3?[120,110,100]:[80,110,55];if(D[m]<5)c=[230,80,60];for(let k=0;k<3;k++)P[m*3+k]=clamp(c[k]*(h<0?1:s),0,255);}
 for(let i=0;i<T.length;i+=4){const m=((T[i+1]/8+HALF)/4|0)*N+((T[i]/8+HALF)/4|0),t=T[i+2]&15;P.set([[20,60,20],[10,50,40],[40,80,20],[200,160,20],[70,120,40],[150,150,150],[60,120,40]][t],m*3);}
 for(const h of houses){const m=((h[1]+HALF)/4|0)*N+((h[0]+HALF)/4|0);P.set([255,255,255],m*3);P.set([255,255,255],m*3+3);}
 fs.writeFileSync(process.argv[4],Buffer.concat([Buffer.from(`P6 ${N} ${N} 255\n`),P]));}
