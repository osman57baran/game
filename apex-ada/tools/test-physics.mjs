// Fizik doğrulama: hızlanma, fren, viraj, drift, YZ turu
import fs from 'fs';import {loadWorld,World} from '../js/world.js';import {Vehicle,SPECS} from '../js/physics.js';import {Line,Driver,F1LINE} from '../js/ai.js';
const get=async(f,t)=>{const b=fs.readFileSync(new URL('../'+f,import.meta.url));return t==='json'?JSON.parse(b):b.buffer.slice(b.byteOffset,b.byteOffset+b.length);};
const MAP=process.argv[2]||'ada';const W=await loadWorld(get,MAP);
const flat=Object.create(W);flat.surface=(x,z,q)=>{q.y=0;q.type=0;q.road=null;return q;};flat.near=(x,z,q)=>{q.road=null;return q;};flat.tgrid=new Map();flat.houses=[];
const dt=1/60;const bad=[];const ok=(n,c,x)=>{console.log((c?'  ✓ ':'  ✗ ')+n,x??'');if(!c)bad.push(n);};
for(const [k,s] of Object.entries(SPECS)){console.log(s.name);const c=new Vehicle(flat,s);c.assist={abs:true,tcs:1,esc:1,steer:.75};c.reset(0,0,0,0);for(let i=0;i<60;i++)c.step(dt);
  ok('durağan',Math.hypot(...c.v)<.05&&Math.abs(c.p[1]-c.cg)<.08,`y=${c.p[1].toFixed(3)}`);
  c.inp.thr=1;let t=0,t100,t200;while(t<40){c.step(dt);t+=dt;const v=c.speed*3.6;if(!t100&&v>100)t100=t;if(!t200&&v>200)t200=t;}
  ok('0-100',t100>(s.f1?1.5:2)&&t100<(s.drift?5.6:s.f1?3.4:s.body?6.2:4.6),t100?.toFixed(2)+'s');ok('0-200',t200<(s.body?19:13),t200?.toFixed(1)+'s');ok('son hız',c.speed*3.6>(s.body?225:280)&&c.speed*3.6<380,(c.speed*3.6).toFixed(0)+' km/h vites '+c.gear+' x sapma '+c.p[0].toFixed(2));
  c.reset(0,0,0,0);c.v=[0,0,27.8];c.wheels.forEach(w=>w.w=27.8/w.r);c.inp={steer:0,thr:0,brk:1,hand:0};const z=c.p[2];t=0;while(c.speed>.5&&t<8){c.step(dt);t+=dt;}ok('100-0 fren',c.p[2]-z<48&&c.p[2]-z>(s.f1?12:28),(c.p[2]-z).toFixed(1)+' m');
  c.reset(0,0,0,0);c.v=[0,0,25];c.wheels.forEach(w=>w.w=25/w.r);c.gear=3;let g=0,b=0;for(let i=0;i<360;i++){c.inp={steer:1,thr:c.speed<25?.6:0,brk:0,hand:0};c.step(dt);if(i>120){g=Math.max(g,Math.abs(c.ay)/9.81);b=Math.max(b,Math.abs(c.beta));}}
  ok('sabit viraj',g>.85&&g<(s.f1?2.6:1.6)&&b<.75,g.toFixed(2)+'g kayma '+(b*57.3).toFixed(0)+'°');}
{console.log('Drift');const c=new Vehicle(flat,SPECS.kaze);c.assist={abs:true,tcs:0,esc:0,steer:.85};c.reset(0,0,0,0);c.v=[0,0,20];c.wheels.forEach(w=>w.w=20/w.r);c.gear=2;let ang=0,n=0,sp=0,mn=9;
 for(let i=0;i<600;i++){const t=i/60;const b=Math.abs(c.beta);c.inp={steer:t<.4?1:.7,thr:t<.35?.3:1,brk:0,hand:t>.15&&t<.6?1:0};c.step(dt);if(t>2){ang+=b;n++;sp+=Math.hypot(...c.v);mn=Math.min(mn,b);}}
 {let ex=9;for(let i=0;i<180;i++){c.inp={steer:0,thr:.4,brk:0,hand:0};c.step(dt);if(Math.abs(c.beta)>.12)ex=i/60;}ok('driftten çıkış',ex<1.4,ex.toFixed(1)+'s');}
 ok('sürekli drift',ang/n>.3&&ang/n<1.1,(ang/n*57.3).toFixed(0)+'° ort, min '+(mn*57.3).toFixed(0)+'°, hız '+(sp/n*3.6).toFixed(0));}
for(const [ri,k] of[[0,'apex'],[0,'storm'],[1,'apex'],...(W.track?[[0,'formula']]:[[0,'panter']]),[0,'pire']]){const l=new Line(W,ri,k==='formula'?F1LINE:{}),r=W.roads[ri];const c=new Vehicle(W,SPECS[k]);const i0=ri?8:0;c.reset(l.x[i0],r.h[i0],l.z[i0],Math.atan2(r.tx[i0],r.tz[i0]));const d=new Driver(c,l,.95);let t=0,mx=0,off=0,hits=0,prev=0,lap=0,sum=0;const T0=performance.now();
 while(t<330){d.update(dt,[]);c.step(dt);t+=dt;if(c.hits.length){hits+=c.hits.length;c.hits.length=0;}const q=d.q;if(q.road){const dl=q.s-prev;if(Math.abs(dl)<50)sum+=dl;prev=q.s;if(Math.abs(q.d)>r.half+1)off+=dt;}mx=Math.max(mx,c.speed);if(sum>r.len-40){lap=t;break;}if(d.stuck>4){console.log('  takıldı',q.s,c.p,q.d);break;}}
 ok(`YZ ${r.name} ${k}`,lap>0&&off<3&&hits<4,`${lap.toFixed(0)}s ort ${(r.len/lap*3.6).toFixed(0)} maks ${(mx*3.6).toFixed(0)} km/h, yol dışı ${off.toFixed(1)}s çarpma ${hits} cpu ${((performance.now()-T0)/t/60*1000).toFixed(0)}µs/kare`);}
console.log(bad.length?'BAŞARISIZ: '+bad.join(', '):'TÜMÜ GEÇTİ');
