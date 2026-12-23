// TORCS araç modelleri (Free Art License) -> oyun formatı: node tools/build-cars.mjs <torcs cars klasörü> <çıktı> <ad>
// Her araç: malzeme grupları (boya, cam, mercek, far, stop, koyu) + köşe AO; low seviyede iç mekân atılır ve sadeleştirilir.
import fs from 'fs';import {execSync} from 'child_process';import {acc} from './acc.mjs';import {MeshoptSimplifier} from 'meshoptimizer';await MeshoptSimplifier.ready;
export const K=1.08;const CARS={
  c1:['car1-trb1',1.22,-1.42,/^(MESH|CARBODY|FRONTAIRINL|REARBUMPER|BRAKECOOLIN|REARMIRROR|ROOFOUTSIDE|LICENSEPLAT|REARLIGHT|REAROUTLETH|FRONTINLET$|FRONLIGHTMO|MAINLIGHTFR)/],
  c2:['car2-trb1',1.22,-1.14,/^(\d*(RE)?A?R?WI(NG|NF)|MAINBODY|AIRINLETSTA|FRONTAIRINL|REARBUMPERT|FRONTWING|23FRONTLIGH|CARBODY$)/],
  c4:['car4-trb1',1.34,-1.22,/^(CARBODY|REARENDFRAM|REARWING|MIRRORCABIN|FRONTLIGHTR)/],
  c6:['car6-trb1',1.22,-1.58,/^(CARBODY|MIRRORS|REAR$|REARWING|REAREXHAUSTPLATE(SIDE|TOP))/],
  c7:['car7-trb1',1.16,-1.44,/^(MIRRORBODY|ROOF$|REARWING|REARAIRINLE|FRONTAIRINL|FRONTLIGHT[DR]|CARBODYREAR|CARBODYEXHA)/],
  c8:['car8-trb1',1.2697,-1.3703,/^(MIRRORCAB|MAINBODY|LICENCEPLATEF|SIDESKIRT|FRONTWING|REARWING|FRONTGRILL(OUT|BOT|TOP)|FGM)/]};
const [,,src,out,key]=process.argv,[dir,zf,zr,PAINT]=CARS[key];const wb=(zf-zr)*K,off=wb*.53-zf*K;
const im=execSync(`convert ${src}/${dir}/${dir}.rgb -depth 8 rgb:-`,{maxBuffer:1e8}),n=Math.round(Math.sqrt(im.length/3));
const px=(u,v)=>{const x=((u%1+1)%1*n|0),y=((1-(v%1+1)%1)*n|0)%n,q=(y*n+x)*3;return[im[q],im[q+1],im[q+2]];};const lin=c=>Math.pow(c/255,2.2);
const G={};const INNER=/INSID|CABIN|COCKPIT|CONS|SEAT|DRIVER|STEER|VOLANT|GIRTH|ROLLBAR|INNERFRAME|ENGINE|INSTRUMENT|OBJECT/;
const put=(g,o,t,col,inner)=>{const b=G[g]??={p:[],n:[],u:[],c:[],i:[]};let e1=[0,1,2].map(k=>o.pos[t*9+3+k]-o.pos[t*9+k]),e2=[0,1,2].map(k=>o.pos[t*9+6+k]-o.pos[t*9+k]);const f=[e1[1]*e2[2]-e1[2]*e2[1],e1[2]*e2[0]-e1[0]*e2[2],e1[0]*e2[1]-e1[1]*e2[0]];const A=Math.hypot(...f);if(A<1e-9)return;let d=0;for(let i=0;i<9;i++)d+=f[i%3]*o.nor[t*9+i];
  for(const v of d<0?[0,2,1]:[0,1,2]){const q=(t*3+v)*3;b.p.push(o.pos[q]*K,o.pos[q+1]*K,o.pos[q+2]*K+off);let N=[o.nor[q],o.nor[q+1],o.nor[q+2]],l=Math.hypot(...N);if(l<.1){N=f.map(x=>x/A*(d<0?-1:1));l=1;}b.n.push(...N.map(x=>x/l));b.u.push(o.uv[(t*3+v)*2],o.uv[(t*3+v)*2+1]);b.c.push(...col);}b.i.push(inner?1:0);};
for(const o of acc(`${src}/${dir}/${dir}.acc`)){const nm=o.name.replace(/_s_\d+$/,'');if(/^ANTENNA/.test(nm))continue;for(let t=0;t<o.pos.length/9;t++){let u=0,v=0;for(let k=0;k<3;k++){u+=o.uv[(t*3+k)*2]/3;v+=o.uv[(t*3+k)*2+1]/3;}const c=px(u,v),L=(c[0]+c[1]+c[2])/3,red=c[0]>90&&c[1]<75&&c[2]<75;let l=c.map(lin);
  const rearL=/REAR.*(LIGH|LI$|BUL|BR)|^WIREAREND/.test(nm),frontL=/FRONTL|FRONTLIGH|LIGHTBULP|MAINLIGHT/.test(nm)&&!rearL;
  if(rearL&&red)put('brake',o,t,l);else if(rearL&&c[0]>190&&c[1]>110&&c[2]<90)put('dark',o,t,[.75,.22,.01]);
  else if(PAINT.test(nm))put('paint',o,t,l);
  else if(/^WI/.test(nm)&&nm!=='WIPER')put(frontL||rearL?'lens':'glass',o,t,l);
  else if(frontL&&/BULB|BULP|INNERF|OUTERF|LIGHT1|LIGHT[OIB]$/.test(nm)&&L>80)put('head',o,t,l);
  else{const inn=INNER.test(nm);if(/EXHAUST/.test(nm)&&L>50)l=[.32,.32,.34];else if(/LICEN[CS]EPLAT|REARENDLICE/.test(nm)&&L>150)l=[.7,.7,.68];else if(/MIRROR/.test(nm))l=[.5,.53,.56];else if(/DRIVER2H|DRIVERPART2/.test(nm))l=L<70?[.01,.01,.014]:[.72,.72,.70];else if(/DRIVER/.test(nm))l=L<60?[.02,.02,.022]:[.10,.105,.12];else if(/SEAT/.test(nm))l=[.09,.008,.008];else if(/ROLLBAR/.test(nm))l=[.06,.062,.066];else l=l.map(x=>Math.min(x,.12)*.6+.004);put('dark',o,t,l,inn);}}}
// köşe AO: gövde + yer düzlemi, 40 ışın
const T=[];for(const k of['paint','dark','brake','head'])if(G[k])for(let i=0;i<G[k].p.length;i+=9)T.push(G[k].p.slice(i,i+9));
const C=.24,cell=new Map(),ck=(x,y,z)=>(x+40)*10000+(y+40)*100+z+40;T.forEach((t,i)=>{const a=[0,1,2].map(k=>Math.floor(Math.min(t[k],t[k+3],t[k+6])/C)),b=[0,1,2].map(k=>Math.floor(Math.max(t[k],t[k+3],t[k+6])/C));for(let x=a[0];x<=b[0];x++)for(let y=a[1];y<=b[1];y++)for(let z=a[2];z<=b[2];z++){const q=ck(x,y,z);(cell.get(q)||cell.set(q,[]).get(q)).push(i);}});
const hit=(o,d,max)=>{if(d[1]<0&&-o[1]/d[1]<max)return .55;let s=0;const seen=new Set();while(s<max){const p=o.map((x,k)=>Math.floor((x+d[k]*s)/C)),L=cell.get(ck(...p));if(L)for(const i of L){if(seen.has(i))continue;seen.add(i);const t=T[i],e1=[t[3]-t[0],t[4]-t[1],t[5]-t[2]],e2=[t[6]-t[0],t[7]-t[1],t[8]-t[2]],h=[d[1]*e2[2]-d[2]*e2[1],d[2]*e2[0]-d[0]*e2[2],d[0]*e2[1]-d[1]*e2[0]],a=e1[0]*h[0]+e1[1]*h[1]+e1[2]*h[2];if(Math.abs(a)<1e-9)continue;const f=1/a,q=[o[0]-t[0],o[1]-t[1],o[2]-t[2]],u=f*(q[0]*h[0]+q[1]*h[1]+q[2]*h[2]);if(u<0||u>1)continue;const r=[q[1]*e1[2]-q[2]*e1[1],q[2]*e1[0]-q[0]*e1[2],q[0]*e1[1]-q[1]*e1[0]],v=f*(d[0]*r[0]+d[1]*r[1]+d[2]*r[2]);if(v<0||u+v>1)continue;const w=f*(e2[0]*r[0]+e2[1]*r[1]+e2[2]*r[2]);if(w>.012&&w<max)return 1;}s+=C*.45;}return 0;};
const D=[];for(let i=0;i<40;i++){const y=1-(i+.5)/40*2,r=Math.sqrt(1-y*y),a=i*2.399963;D.push([Math.cos(a)*r,y,Math.sin(a)*r]);}
const memo=new Map();const ao=(p,n)=>{const k=[...p,...n].map(x=>Math.round(x*200)).join();if(memo.has(k))return memo.get(k);const o=p.map((x,i)=>x+n[i]*.015);let s=0,w=0;for(const d of D){const c=d[0]*n[0]+d[1]*n[1]+d[2]*n[2];if(c<.05)continue;w+=c;s+=c*hit(o,d,1.3);}const v=1-s/w;memo.set(k,v);return v;};
// yazma: köşe kaynağı + indeks
const bufs=[];let at=0;const add=a=>{const B=Buffer.from(a.buffer,a.byteOffset,a.byteLength),pad=(4-B.length%4)%4,r=[at,a.length];bufs.push(B,Buffer.alloc(pad));at+=B.length+pad;return r;};
const meta={wb,zf:wb*.53,zr:-wb*.47,lod:{hi:{},low:{}}};let tot=[0,0];
for(const lv of[0,1])for(const [g,b] of Object.entries(G)){if(lv&&g==='lens')continue;const P=[],N=[],U=[],Q=[],I=[],M=new Map();const col=g==='dark';for(let t=0;t<b.p.length/9;t++){if(lv&&b.i[t])continue;for(let v=0;v<3;v++){const i=t*3+v,p=b.p.slice(i*3,i*3+3),nn=b.n.slice(i*3,i*3+3),u=b.u.slice(i*2,i*2+2),c=b.c.slice(i*3,i*3+3);const k=[...p.map(x=>x.toFixed(4)),...nn.map(x=>x.toFixed(2)),...(g==='paint'?u.map(x=>x.toFixed(4)):[]),...(col?c.map(x=>x.toFixed(3)):[])].join();let j=M.get(k);if(j===undefined){j=P.length/3;M.set(k,j);P.push(...p);N.push(...nn.map(x=>Math.round(x*127)));U.push(...u);const a=ao(p,nn);Q.push(...(col?c:[1,1,1]).map(x=>Math.round(Math.sqrt(Math.min(1,x))*255)),Math.round(a*255));}I.push(j);}}
  if(!I.length)continue;let ix=new Uint32Array(I);if(lv){const s=MeshoptSimplifier.simplify(ix,new Float32Array(P),3,Math.floor(ix.length*(g==='paint'?.45:.3)/3)*3,.02);ix=s[0];if(!ix.length)continue;}tot[lv]+=ix.length/3;
  meta.lod[lv?'low':'hi'][g]={p:add(new Float32Array(P)),n:add(new Int8Array(N)),...(g==='paint'?{u:add(new Float32Array(U))}:{}),c:add(new Uint8Array(Q)),i:add(new Uint16Array(ix))};}
const js=Buffer.from(JSON.stringify(meta));const pad=(4-(js.length+4)%4)%4,h=Buffer.alloc(4);h.writeUInt32LE(js.length+pad);fs.mkdirSync(out,{recursive:true});fs.writeFileSync(`${out}/${key}.bin`,Buffer.concat([h,js,Buffer.alloc(pad,32),...bufs]));
// boya maskesi (gri): 1 boya, 0 siyah ayrıntı. İnce panel çizgileri ve büyük siyah bölgeler kalır, yazı/numara/logo silinir.
const base={c1:145,c2:80,c4:30,c6:60,c7:165,c8:120}[key],dk=new Uint8Array(n*n);const mk=new Float32Array(n*n).fill(1);for(let i=0;i<n*n;i++){const L=(im[i*3]+im[i*3+1]+im[i*3+2])/3;mk[i]=Math.min(1,Math.max(0,(L/base-.22)/.5));dk[i]=mk[i]<.6?1:0;}
if(key==='c4'){for(let i=0;i<n*n;i++){const L=(im[i*3]+im[i*3+1]+im[i*3+2])/3;mk[i]=L<14?0:1;dk[i]=L<14?1:0;}}
const thick=new Uint8Array(n*n);for(let y=2;y<n-2;y++)for(let x=2;x<n-2;x++){let a=1;for(let b=-1;b<=2&&a;b++)for(let c=-1;c<=2;c++)if(!dk[(y+b)*n+x+c]){a=0;break;}if(a)for(let b=-2;b<=3;b++)for(let c=-2;c<=3;c++){const q=(y+b)*n+x+c;if(q<n*n)thick[q]=1;}}
const seen=new Uint8Array(n*n);for(let s=0;s<n*n;s++)if(thick[s]&&!seen[s]){const st=[s],L=[];seen[s]=1;while(st.length){const q=st.pop();L.push(q);const x=q%n;for(const w of[x?q-1:-1,x<n-1?q+1:-1,q-n,q+n])if(w>=0&&w<n*n&&thick[w]&&!seen[w]){seen[w]=1;st.push(w);}}if(L.length<9000)for(const q of L)mk[q]=1;}
const o=Buffer.alloc(n*n);for(let i=0;i<n*n;i++)o[i]=mk[i]*255;fs.writeFileSync(`${out}/${key}.gray`,o);execSync(`convert -size ${n}x${n} -depth 8 gray:${out}/${key}.gray -quality 82 ${out}/${key}.webp`);fs.unlinkSync(`${out}/${key}.gray`);
console.log(key,'üçgen',tot.join(' / '),Object.entries(G).map(([k,b])=>k+':'+b.p.length/9).join(' '),'KB',(fs.statSync(`${out}/${key}.bin`).size/1024|0)+'+'+(fs.statSync(`${out}/${key}.webp`).size/1024|0));
