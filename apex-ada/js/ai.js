// Yarış çizgisi ve sürücü yapay zekâsı. Oyuncuyla aynı fizik motorunu kullanır.
import {clamp,lerp,smooth,angDiff,sign} from './util.js';
export const F1LINE={grip:1.42,aero:.0042,brk:11};
export class Line{ // yol üzerinde en düz çizgi + hız profili; dir=+1/-1
  constructor(world,ri,{lane=null,dir=1,a=0,b=null,grip=1,aero=.0005,brk=7.6}={}){const r=this.r=world.roads[ri];this.w=world;this.ri=ri;this.dir=dir;const n=r.n;this.n=n;this.off=new Float32Array(n);
    const idx=i=>world.idx(r,i);
    if(lane!==null)this.off.fill(lane);else{const L=r.half-1.7;const o=this.off;
      for(const st of[16,8,4,2])for(let k=0;k<(st>4?260:160);k++)for(let i=(k*3)%st;i<n;i+=1){const a=idx(i-st),c=idx(i+st);if(a===i||c===i)continue;
        const ax=r.x[a]-r.tz[a]*o[a],az=r.z[a]+r.tx[a]*o[a],cx=r.x[c]-r.tz[c]*o[c],cz=r.z[c]+r.tx[c]*o[c];const mx=(ax+cx)/2-r.x[i],mz=(az+cz)/2-r.z[i];const t=-mx*r.tz[i]+mz*r.tx[i];o[i]=clamp(o[i]+(t-o[i])*.6,-L,L);}}
    this.x=new Float32Array(n);this.z=new Float32Array(n);for(let i=0;i<n;i++){this.x[i]=r.x[i]-r.tz[i]*this.off[i];this.z[i]=r.z[i]+r.tx[i]*this.off[i];}
    this.k=new Float32Array(n);for(let i=0;i<n;i++){const a=idx(i-6),c=idx(i+6);const x1=this.x[i]-this.x[a],z1=this.z[i]-this.z[a],x2=this.x[c]-this.x[i],z2=this.z[c]-this.z[i];const l=(Math.hypot(x1,z1)+Math.hypot(x2,z2))/2||1;this.k[i]=Math.abs(angDiff(Math.atan2(x2,z2),Math.atan2(x1,z1)))/l;}
    this.v=new Float32Array(n);const mu=.94*grip*9.81;for(let i=0;i<n;i++){let k=this.k[i];const kk=Math.max(k,1e-4);this.v[i]=Math.min(92,Math.sqrt(mu/Math.max(kk-aero,aero>.001?1.2e-4:3e-4)));}
    if(!r.closed){const e=dir>0?n-1:0;this.v[e]=lane!==null?10:92;}
    const br=brk*grip;for(let p=0;p<2;p++)for(let m=0;m<n;m++){const i=dir>0?n-1-m:m,j=idx(i+dir);if(j===i)continue;this.v[i]=Math.min(this.v[i],Math.sqrt(this.v[j]**2+2*(br+(aero>.001?this.v[j]**2*.0024:0))*r.step));}}
}
export class Driver{
  constructor(car,line,skill=1){this.c=car;this.l=line;this.skill=skill;this.o=0;this.avoid=0;this.q={};this.stuck=0;this.maxV=999;this.done=false;this.seed=Math.random()*9;this.t=0;}
  update(dt,others){const c=this.c,l=this.l,r=l.r,w=l.w,I=c.inp;this.t+=dt;w.near(c.p[0],c.p[2],this.q,l.ri);const q=this.q;if(!q.road){this.stuck+=dt;I.thr=.3;I.brk=0;return;}
    const V=Math.max(0,c.speed),dir=l.dir;this.s=q.s;
    // kaçınma
    let av=0,slow=999;for(const o of others){if(o===c)continue;const dx=o.p[0]-c.p[0],dz=o.p[2]-c.p[2],f=dx*c.R[2]+dz*c.R[8],s=dx*c.R[0]+dz*c.R[6];if(f>-4.5&&f<8+V*.75&&Math.abs(s)<2.9){const ov=o.v[0]*c.R[2]+o.v[2]*c.R[8];const d=q.d*dir;const pass=d>r.half*.35?-1:d<-r.half*.35?1:s>0?1:-1;if(f>4){av+=pass*2.9*smooth(8+V*.75,6,f);if(f<5+Math.max(0,V-ov)*1.1&&Math.abs(s)<1.9)slow=Math.min(slow,ov+(f-5.2)*1.2);}else av+=(s>0?1:-1)*1.4;}}
    this.avoid+=clamp(av-this.avoid,-dt*4.5,dt*4.5);
    const look=clamp(5+V*(c.s.f1?.5:.42),7,c.s.f1?50:38),k=w.idx(r,q.i+Math.round(dir*look/r.step));
    const o=clamp(l.off[k]*dir+this.avoid+this.o,-(r.half-1.4),r.half-1.4)*dir;
    const tx=r.x[k]-r.tz[k]*o,tz=r.z[k]+r.tx[k]*o;const e=angDiff(Math.atan2(tx-c.p[0],tz-c.p[2]),c.yaw);
    const need=2*Math.sin(clamp(e,-1.4,1.4))/look*(c.g.zf-c.g.zr);const mx=lerp(.56,.12,smooth(3,34,V));I.steer=clamp((Math.atan(need)*1.0+need*V*V*(c.s.f1?.0006:.0035))/mx*1.02-c.om[1]*(c.s.f1?.06:.035)*clamp(V/20,0,1),-1,1);
    const v0=l.v[w.idx(r,q.i+Math.round(dir*V*.12/r.step))]*this.skill;let tv=Math.min(v0,slow,this.maxV);if(this.done)tv=Math.min(tv,22);
    const dv=tv-V;I.thr=dv>0?clamp(dv*.5+.12,0,1):0;I.brk=dv<-.7?clamp(-dv*.22,0,1):0;if(Math.abs(c.beta)>.16)I.thr*=.45;I.hand=0;
    if(Math.abs(e)>1.9&&V<8)I.steer=sign(e);
    this.stuck=V<1.2&&!this.hold?this.stuck+dt:Math.max(0,this.stuck-dt*2);c.parked=!!this.hold;if(this.hold){I.thr=0;I.brk=0;}}
}
