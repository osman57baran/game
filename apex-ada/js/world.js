// Dünya verisi: yükseklik haritası, yollar, çarpışma. Three.js'e bağımlı değildir.
import {clamp,lerp,smooth} from './util.js';
export const SIZE=4096,N=1024,CELL=4,HALF=2048,SH=3.2; // SH: çakıl banket genişliği
export const PLAZA={x:0,z:1112,hx:95,hz:58};
export class World{
  constructor(h16,meta,items){
    this.map=meta.map||'ada';PLAZA.x=meta.plaza?meta.plaza.x:0;PLAZA.z=meta.plaza?meta.plaza.z:1112;this.track=meta.track||null;this.hmax=meta.hmax;this.H=new Float32Array(N*N);for(let i=0;i<N*N;i++)this.H[i]=h16[i]/65535*(meta.hmax-meta.hmin)+meta.hmin;
    this.roads=meta.roads.map(r=>({...r,n:r.x.length,step:2}));
    this.plazaH=meta.plazaH;this.houses=meta.houses;this.lamps=meta.lamps;
    this.items=items;this.nTrees=items.length/4;
    for(const r of this.roads){const n=r.n;r.tx=new Float32Array(n);r.tz=new Float32Array(n);
      for(let i=0;i<n;i++){const a=this.idx(r,i-1),b=this.idx(r,i+1);let x=r.x[b]-r.x[a],z=r.z[b]-r.z[a],l=Math.hypot(x,z)||1;r.tx[i]=x/l;r.tz[i]=z/l;}
      r.len=(r.closed?n:n-1)*r.step;}
    // yol örnekleri ızgarası
    this.gc=16;this.gn=SIZE/this.gc;this.grid=new Map();
    this.roads.forEach((r,ri)=>{for(let i=0;i<r.n;i+=2){const cx=Math.floor((r.x[i]+HALF)/this.gc),cz=Math.floor((r.z[i]+HALF)/this.gc);
      for(let a=-2;a<=2;a++)for(let b=-2;b<=2;b++){const k=(cz+b)*this.gn+cx+a;let l=this.grid.get(k);if(!l)this.grid.set(k,l=[]);l.push(ri,i);}}});
    this.tgrid=new Map();
    for(let i=0;i<this.nTrees;i++){const k=this.tk(items[i*4]/8,items[i*4+1]/8);let l=this.tgrid.get(k);if(!l)this.tgrid.set(k,l=[]);l.push(i);}
  }
  tk(x,z){return Math.floor((z+HALF)/12)*400+Math.floor((x+HALF)/12);}
  idx(r,i){return r.closed?((i%r.n)+r.n)%r.n:clamp(i,0,r.n-1);}
  ground(x,z){const u=clamp((x+HALF)/CELL,0,N-1.001),v=clamp((z+HALF)/CELL,0,N-1.001),i=u|0,j=v|0,a=u-i,b=v-j,H=this.H,k=j*N+i;
    // üçgen ızgarayla aynı köşegen
    return a+b<1?H[k]+(H[k+1]-H[k])*a+(H[k+N]-H[k])*b:H[k+N+1]+(H[k+N]-H[k+N+1])*(1-a)+(H[k+1]-H[k+N+1])*(1-b);}
  // en yakın yol noktası: {road,i(ondalıklı),d(sağ +),h,s}
  near(x,z,out={},only=-1){
    const l=this.grid.get(Math.floor((z+HALF)/this.gc)*this.gn+Math.floor((x+HALF)/this.gc));out.road=null;out.d=1e9;out.ad=1e9;if(!l)return out;
    let bd=1e9,br=-1,bi=0,m0=1e9,i0=-1;for(let k=0;k<l.length;k+=2){if(only>=0&&l[k]!==only)continue;const r=this.roads[l[k]],i=l[k+1],dx=x-r.x[i],dz=z-r.z[i];let d=dx*dx+dz*dz;
      d=Math.sqrt(d)-r.half*.001;if(l[k]===0&&d<m0){m0=d;i0=i;}if(d<bd){bd=d;br=l[k];bi=i;}}
    if(br<0)return out;const r=this.roads[br];
    if(only<0&&br&&m0<this.roads[0].half+1&&!r.closed&&(bi<12||bi>r.n-13)){this.refine(this.roads[0],0,i0,x,z,out);if(out.ad<this.roads[0].half)return out;} // kavşakta ana yol öncelikli
    return this.refine(r,br,bi,x,z,out);}
  refine(r,ri,i,x,z,out){
    for(let k=0;k<3;k++){const t=(x-r.x[i])*r.tx[i]+(z-r.z[i])*r.tz[i],m=Math.round(t/r.step);if(!m)break;i=this.idx(r,i+m);}
    const t=clamp(((x-r.x[i])*r.tx[i]+(z-r.z[i])*r.tz[i])/r.step,-.5,.5);
    const j=this.idx(r,i+(t<0?-1:1)),f=Math.abs(t);
    const cx=lerp(r.x[i],r.x[j],f),cz=lerp(r.z[i],r.z[j],f),tx=lerp(r.tx[i],r.tx[j],f),tz=lerp(r.tz[i],r.tz[j],f);
    out.road=r;out.ri=ri;out.i=i;out.s=(i+t)*r.step;out.tx=tx;out.tz=tz;
    out.d=-(x-cx)*tz+(z-cz)*tx; // + = gidiş yönünün sağı
    out.ad=Math.hypot(x-cx,z-cz);
    out.bank=lerp(r.bank[i],r.bank[j],f);out.h=lerp(r.h[i],r.h[j],f);return out;}
  // yüzey: yükseklik + tür (0 asfalt,1 banket,2 çim,3 kum,4 kaya)
  surface(x,z,q){
    const g=this.ground(x,z);let h=g,type=2;this.near(x,z,q);
    if(q.road&&q.ad<q.road.half+SH){const a=Math.abs(q.d),half=q.road.half;
      if(a<half){h=q.h+q.bank*q.d-a*a*.0012;type=0;}
      else{const e=q.h+q.bank*half*Math.sign(q.d)-half*half*.0012,t=(a-half)/SH;const sh=e-.02-t*t*.55;h=Math.max(g,sh);type=1;}
    }
    if(type&&Math.abs(x-PLAZA.x)<PLAZA.hx&&Math.abs(z-PLAZA.z)<PLAZA.hz){h=this.plazaH;type=0;}
    if(type===2){if(h<3.2)type=3;else if(q.road&&q.road.trap&&q.ad<q.road.half+SH+17&&q.road.trap[q.i]&(q.d>0?2:1))type=3;}
    q.y=h;q.type=type;return q;}
  rail(r,i,side){return (r.flags[i]>>(side>0?1:0))&1;}
}
export async function loadWorld(get,map='ada'){const d='assets/maps/'+map+'/';
  const [m,h,t]=await Promise.all([get(d+'world.json','json'),get(d+'height.bin','arrayBuffer'),get(d+'trees.bin','arrayBuffer')]);
  // delta kodlu yükseklik
  const lo=new Uint8Array(h),n=N*N,H=new Uint16Array(n);
  for(let j=0;j<N;j++){let p=0;for(let i=0;i<N;i++){const k=j*N+i;p=(p+(lo[k]|lo[n+k]<<8))&65535;H[k]=p;}}
  return new World(H,m,new Int16Array(t));}
