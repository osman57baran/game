// Araç dinamiği: 6 serbestlik dereceli gövde, 4 bağımsız süspansiyon, birleşik kaymalı lastik modeli,
// motor/şanzıman/diferansiyel, ABS/TCS/ESC. Three.js'siz saf matematik (node'da test edilir).
import {clamp,lerp,smooth,sign} from './util.js';
import {SH} from './world.js';
const G=9.81,H=1/240;
export const SPECS={
  apex:{name:'Apex GT',desc:'Dengeli · ortadan motorlu',body:'c1',geo:{xf:.9,xr:.9,zf:1.511,zr:-1.340},mass:1430,power:1,peakNm:610,red:8200,gears:[3.1,2.12,1.6,1.27,1.04,.86],final:3.55,front:0,cda:.66,cla:1.5,mu:1.16,rearMu:1.05,brake:1,brakeBias:.62},
  storm:{name:'Apex Storm',desc:'Dört çeker · en iyi tutuş',body:'c6',geo:{xf:.9,xr:.9,zf:1.603,zr:-1.421},mass:1560,power:1.08,peakNm:690,red:7800,gears:[3.0,2.1,1.58,1.24,1.0,.82],final:3.45,front:.38,cda:.69,cla:2.2,mu:1.22,rearMu:1.03,brake:1.05,brakeBias:.6},
  kaze:{name:'Apex Kaze',desc:'Drift ayarı · 700 bg',body:'c7',geo:{xf:.9,xr:.9,zf:1.488,zr:-1.320},mass:1340,power:1.15,peakNm:720,red:8400,gears:[2.9,2.05,1.58,1.28,1.06,.9],final:3.8,front:0,cda:.7,cla:1.0,mu:1.13,rearMu:.97,brake:.95,brakeBias:.66,drift:true},
  panter:{name:'Apex Panter',desc:'V8 kas arabası · uzun burun',body:'c4',mass:1720,power:1.12,peakNm:760,red:6900,gears:[2.75,1.9,1.42,1.12,.9,.74],final:3.35,front:0,cda:.78,cla:.7,mu:1.10,rearMu:1.05,brake:1,brakeBias:.62,geo:{xf:.9,xr:.9,zf:1.465,zr:-1.300}},
  pire:{name:'Apex Pire',desc:'Hafif coupé · çevik',body:'c2',mass:1190,power:.92,peakNm:430,red:7600,gears:[3.3,2.2,1.62,1.26,1.02,.84],final:3.75,front:.5,cda:.70,cla:.8,mu:1.15,rearMu:1.04,brake:1,brakeBias:.62,geo:{xf:.9,xr:.9,zf:1.351,zr:-1.198}},
  yayla:{name:'Apex Yayla',desc:'Dört çeker ralli · arazide güçlü',body:'c8',mass:1680,power:1.02,peakNm:700,red:6600,gears:[3.1,2.0,1.45,1.12,.88,.72],final:3.4,front:.45,cda:.80,cla:.8,mu:1.07,rearMu:1.04,brake:1.15,brakeBias:.6,off:1.3,geo:{xf:.9,xr:.9,zf:1.511,zr:-1.340}},
  formula:{name:'Apex Formula',desc:'F1 tarzı · 1000 bg, dev yere basma',body:'formula',f1:true,mass:800,power:1.12,peakNm:640,red:12500,gears:[3.2,2.52,2.06,1.74,1.48,1.28,1.12,.98],final:5,front:0,cda:1.12,cla:4.1,mu:1.52,rearMu:1.09,brake:1.75,brakeBias:.57,sh:.035,geo:{xf:.80,xr:.77,zf:1.86,zr:-1.70,k:165000,c:6400},box:[.98,2.75,-2.35]},
};
const SURF=[{mu:1,rr:.012,b:0},{mu:.72,rr:.05,b:.012},{mu:.58,rr:.075,b:.02},{mu:.5,rr:.14,b:.018},{mu:.7,rr:.05,b:.03}];
const curve=x=>x<.12?.45+x*2:x<.62?lerp(.69,1,smooth(.12,.62,x)):lerp(1,.8,smooth(.62,1.02,x));
const mf=r=>{ // tepe 1'de, sonra yumuşak düşüş
  return r<1?Math.sin(Math.PI/2*Math.pow(r,.86)*(1+.12*(1-r))):1-.17*(1-Math.exp(-(r-1)*.55));};
export class Vehicle{
  constructor(world,spec){this.w=world;this.setSpec(spec);
    this.p=[0,0,0];this.q=[0,0,0,1];this.v=[0,0,0];this.om=[0,0,0];
    this.R=[1,0,0,0,1,0,0,0,1];
    // 0 ön sol(+x),1 ön sağ,2 arka sol,3 arka sağ
    const h=.40;this.cg=h;
    this.wheels=[[.90,1.485],[-.90,1.485],[.905,-1.314],[-.905,-1.314]].map(([x,z],i)=>({x,z,y:.384-h,r:.362,w:0,ang:0,c:0,pc:0,load:0,sx:0,sy:0,rho:0,type:0,ground:0,contact:false,cx:0,cy:0,cz:0,front:i<2,steer:0,q:{},brT:0}));
    this.wheels.forEach(w=>{const zf=w.front;w.k=zf?62000:66000;w.cC=zf?4300:4600;w.cR=zf?5600:6000;});
    this.setSpec(spec);this.steer=0;this.gear=1;this.rpm=900;this.shift=0;this.thr=0;this.brk=0;this.inp={steer:0,thr:0,brk:0,hand:0};
    this.assist={abs:true,tcs:1,esc:1,steer:.75};this.wet=0;this.acc=0;this.speed=0;this.beta=0;this.onRoad=true;this.airT=0;this.hits=[];this.lsd=0;this.reverse=false;this.manual=false;this.limiter=0;this.near={road:null};this.tick=0;this.ax=0;this.ay=0;this.boost=1;this.parked=false;}
  setSpec(s){this.s=s;const m=this.m=s.mass;const g=this.g=s.geo||{xf:.9,xr:.905,zf:1.485,zr:-1.314};if(this.wheels)this.wheels.forEach((w,i)=>{w.x=(i<2?g.xf:g.xr)*(i&1?-1:1);w.z=i<2?g.zf:g.zr;w.k=g.k||(i<2?62000:66000)*Math.max(1,m/1560);w.cC=g.c||(i<2?4300:4600);w.cR=(g.c||(i<2?4300:4600))*1.3;w.o=g.k?m*2.45/g.k/.93:.055;});const b=s.box||[1.02,2.1,-1.8];this.cor=[[b[0],b[1]],[-b[0],b[1]],[b[0],b[2]],[-b[0],b[2]]];this.I=[m*1.28,m*1.45,m*.40];}
  reset(x,y,z,yaw){this.p=[x,y+this.cg+.05,z];this.q=[0,Math.sin(yaw/2),0,Math.cos(yaw/2)];this.v=[0,0,0];this.om=[0,0,0];this.wheels.forEach(w=>{w.w=0;w.c=w.pc=.05;w.nx=undefined;w.sx=w.sy=w.rho=w.slipV=0;});this.acc=0;this.airT=0;this.flip=0;this.ax=this.ay=0;this.shift=0;this.gear=1;this.steer=0;this.reverse=false;this.rot();
    // zemine yatır
    const q={};const f=this.w.surface(x+this.R[2]*1.4,z+this.R[8]*1.4,q).y,b=this.w.surface(x-this.R[2]*1.4,z-this.R[8]*1.4,q).y;const pitch=-Math.atan2(f-b,2.8);this.q=qmul(this.q,[Math.sin(pitch/2),0,0,Math.cos(pitch/2)]);this.p[1]=(f+b)/2+this.cg+.03;this.rot();}
  rot(){const[x,y,z,w]=this.q,R=this.R;R[0]=1-2*(y*y+z*z);R[1]=2*(x*y-z*w);R[2]=2*(x*z+y*w);R[3]=2*(x*y+z*w);R[4]=1-2*(x*x+z*z);R[5]=2*(y*z-x*w);R[6]=2*(x*z-y*w);R[7]=2*(y*z+x*w);R[8]=1-2*(x*x+y*y);}
  get yaw(){return Math.atan2(this.R[2],this.R[8]);}
  step(dt){this.acc+=Math.min(dt,.1);let n=0;while(this.acc>=H&&n<24){this.sub();this.acc-=H;n++;}if(n===24)this.acc=0;}
  sub(){
    const R=this.R,p=this.p,v=this.v,om=this.om,s=this.s,I=this.inp,dt=H;this.tick++;
    const fx=R[2],fy=R[5],fz=R[8],ux=R[1],uy=R[4],uz=R[7],lx=R[0],ly=R[3],lz=R[6];
    const vf=v[0]*fx+v[1]*fy+v[2]*fz,vl=v[0]*lx+v[1]*ly+v[2]*lz,sp=Math.hypot(v[0],v[1],v[2]);this.speed=vf;
    this.beta=sp>3?Math.atan2(vl,Math.abs(vf)):0;
    // --- girişler
    let thr=I.thr,brk=I.brk;
    if(this.reverse){if(vf>-.5&&thr>.05&&brk<.05){this.reverse=false;this.gear=1;}else{const t=thr;thr=brk;brk=t;}}
    else if(brk>.1&&vf<.6&&thr<.05){this.reverse=true;thr=brk;brk=0;}
    this.thr+=clamp(thr-this.thr,-dt*9,dt*6);this.brk+=clamp(brk-this.brk,-dt*14,dt*8);
    // --- direksiyon: hedef = hıza göre kayma açısı + otomatik karşı direksiyon
    const wr=om[0]*ux+om[1]*uy+om[2]*uz; // yaw hızı (sola +)
    const vfront=vl+wr*this.g.zf,bf=vf>2.5?Math.atan2(vfront,vf):0;
    const peak=.105+ (this.wet?.02:0),kT=this.assist.steer>.5?lerp(1,.36,smooth(.5,.95,this.thr)*smooth(2.5,6.5,Math.abs(vf))*smooth(17,11,Math.abs(vf))):1,maxA=lerp(.56,peak*1.18,smooth(3,34,Math.abs(vf)))*kT;
    const as=vf>4?this.assist.steer*smooth(4,11,vf):0;
    let tgt=I.steer*lerp(lerp(.56,.11,smooth(4,60,Math.abs(vf)))*kT,maxA,Math.max(as,.4))+bf*as*lerp(1,.96,Math.abs(I.steer));
    tgt=clamp(tgt,-.66,.66);this.steer+=clamp(tgt-this.steer,-dt*4.2,dt*4.2);
    // --- motor & şanzıman
    const W=this.wheels,ratio=(this.reverse?-3.2:s.gears[this.gear-1])*s.final;
    const wd=s.front>0?(W[0].w+W[1].w)*.5*s.front+(W[2].w+W[3].w)*.5*(1-s.front):(W[2].w+W[3].w)*.5;
    let rpmW=Math.abs(wd*ratio)*9.549;const launch=this.thr*lerp(4300,1200,smooth(2,14,Math.abs(vf)))*(this.gear===1||this.reverse?1:.4);
    const rt=Math.max(900,rpmW,launch+900*(1-this.thr));this.rpm+=(rt-this.rpm)*Math.min(1,dt*(this.shift>0?14:32));
    if(this.shift>0)this.shift-=dt;
    else if(!this.reverse&&!this.manual){const g=this.gear,vr=Math.abs(vf)/W[2].r*s.final*9.549;const slip=rpmW/(Math.max(vr*s.gears[g-1],600));
      const up=lerp(.5,s.drift&&Math.abs(this.beta)>.15?.95:.925,smooth(.2,.95,this.thr))*s.red;
      if(this.hold>0)this.hold-=dt;this.revT=rpmW>s.red*(s.drift&&Math.abs(this.beta)>.15?.95:.84)&&slip>1.05?(this.revT||0)+dt:0; // patinajda bile devir kesicide takılı kalma
      if(g<s.gears.length&&rpmW>up&&(slip<1.22||s.drift&&g<4&&slip<2.8&&rpmW>s.red*.975)&&this.airT<.1||g<s.gears.length&&this.revT>.35&&Math.abs(vf)>5&&vr*s.gears[g]>s.red*.4&&this.airT<.1){this.doShift(1);this.revT=0;this.hold=1.6;this.hv=Math.abs(vf);}
      else if(g>1){const dn=vr*s.gears[g-2];if(dn<lerp(.42,.80,Math.max(smooth(.3,.9,this.thr),this.brk*.85))*s.red*(this.thr>.8?1:.95)&&!I.hand&&!(this.hold>0&&this.brk<.1&&Math.abs(vf)>this.hv*.9)&&(Math.abs(this.beta)<.2||rpmW<s.red*.42))this.doShift(-1);}}
    let T=0;if(this.shift<=0){const x=this.rpm/s.red;T=curve(x)*s.peakNm*s.power*this.thr*this.boost;if(this.rpm>s.red*1.005){T=0;this.limiter=.05;}
      if(this.thr<.08)T-=(28+x*62)*(1-this.thr*12)*(this.rpm>1000?1:0);}
    if(this.limiter>0)this.limiter-=dt;
    // TCS
    const lowS=this.assist.tcs<=0&&this.assist.steer>.5&&sp<12;if((this.assist.tcs>0||lowS)&&T>0){let m=0;for(const w of W)if(!w.front||s.front>0)m=Math.max(m,w.sx*(this.reverse?-1:1));const lim=lowS?lerp(.45,1.8,smooth(4,10,sp)):s.drift?.13:.115;this.tc=lerp(this.tc??1,m>lim?clamp(1-(m-lim)*7,.12,1):1,.16);T*=lerp(1,this.tc,lowS?1:this.assist.tcs);}else this.tc=1;
    T*=ratio*.9*(1-I.hand); // el freni debriyajı ayırır
    if(this.reverse&&vf<-14)T=0;
    // ESC: savrulmada tek teker freni
    let escY=0;if(this.assist.esc>0&&vf>9&&!I.hand&&!s.drift){const lim=.13;const b=this.beta;if(Math.abs(b)>lim)escY=-clamp((Math.abs(b)-lim)*9,0,1)*sign(b)*this.assist.esc*this.m*4.2;}
    this.escOn=escY!==0;
    let Fx=0,Fy=-this.m*G,Fz=0,Tx=0,Ty=0,Tz=0;
    // --- süspansiyon
    const ph=this.tick&1;let grounded=0;
    for(let i=0;i<4;i++){const w=W[i];const ox=lx*w.x+ux*w.y+fx*w.z,oy=ly*w.x+uy*w.y+fy*w.z,oz=lz*w.x+uz*w.y+fz*w.z;
      w.ox=ox;w.oy=oy;w.oz=oz;const px=p[0]+ox,py=p[1]+oy,pz=p[2]+oz;
      // 120 Hz yüzey örneği (dönüşümlü)
      if((i&1)===ph||!w.nx&&w.nx!==0){const q=w.q;this.w.surface(px,pz,q);w.type=q.type;let gy=q.y;const e=.35,A=this.w._s1??(this.w._s1={});
        if(q.type===0&&q.road&&q.ad<q.road.half){const b=q.bank-2*q.d*.0012,r=q.road,j=this.w.idx(r,q.i+3),k=this.w.idx(r,q.i-3),sl=(r.h[j]-r.h[k])/(6*r.step);
            // normal: eğim (teğet yönü) + yatıklık (sağ yönü = (-tz,tx))
          w.nx=-(sl*q.tx-b*q.tz);w.nz=-(sl*q.tz+b*q.tx);}
        else if(q.type===0){w.nx=w.nz=0;}
        else{const a=this.w.surface(px+e,pz,A).y,b=this.w.surface(px,pz+e,A).y;w.nx=clamp(-(a-gy)/e,-1.2,1.2);w.nz=clamp(-(b-gy)/e,-1.2,1.2);}
        const l=1/Math.hypot(w.nx,1,w.nz);w.nx*=l;w.ny=l;w.nz*=l;w.gy=gy;w.gx=px;w.gz=pz;}
      const gy=w.gy-((px-w.gx)*w.nx+(pz-w.gz)*w.nz)/w.ny;w.ground=gy;
      const su=SURF[w.type];const bump=su.b?Math.sin(px*2.9+pz*1.3)*Math.sin(pz*3.7-px*.7)*su.b:0;
      const gap=(py-gy-bump)*w.ny; // merkez-zemin dik uzaklık
      const comp=(w.r-gap)+w.o;w.pc=w.c;w.c=clamp(comp,-.09,.2);w.contact=comp>-.09;
      if(!w.contact){w.load=0;w.cv=0;continue;}
      grounded++;
      const pvx=v[0]+om[1]*oz-om[2]*oy,pvy=v[1]+om[2]*ox-om[0]*oz,pvz=v[2]+om[0]*oy-om[1]*ox;const vn=pvx*w.nx+pvy*w.ny+pvz*w.nz;w.vx=pvx;w.vy=pvy;w.vz=pvz;w.vn=vn;
      let F=w.k*Math.max(0,comp)*.93-(vn<0?w.cC:w.cR)*vn;if(comp>.125)F+=(comp-.125)*420000-(vn<0?vn*9000:0);w.load=Math.max(0,F);}
    for(let a=0;a<4;a+=2){const d=(W[a].c-W[a+1].c)*(a?15000:24000);if(W[a].contact)W[a].load=Math.max(0,W[a].load+d);if(W[a+1].contact)W[a+1].load=Math.max(0,W[a+1].load-d);}
    this.airT=grounded?0:this.airT+dt;
    // --- diferansiyel kilidi
    const lsd=(a,b,k)=>clamp((W[b].w-W[a].w)*k,-1400,1400);
    const lr=lsd(2,3,s.drift?90:42),lf=s.front?lsd(0,1,18):0;
    // --- lastikler
    const wetMu=1-.27*this.wet;let maxRho=0,road=0;
    for(let i=0;i<4;i++){const w=W[i];const su=SURF[w.type];const dr=w.front?s.front/2:(1-s.front)/2;
      let TT=T*dr+(i===2?lr:i===3?-lr:i===0?lf:-lf);
      const hand=!w.front&&I.hand?I.hand*3300:0;const bias=w.front?s.brakeBias:1-s.brakeBias;let BT=this.brk*7200*s.brake*(s.f1?1+sp*sp*.0002:1)*bias*(w.front?1:1);
      if(this.assist.abs&&BT>0&&Math.abs(vf)>2.5){const l=-w.sx*sign(vf);w.ab=lerp(w.ab??1,l>.115?clamp(1-(l-.115)*9,.05,1):1,.25);BT*=w.ab;}else w.ab=1;
      BT+=hand;
      const inertia=1.5+(dr>0?.11*ratio*ratio*dr*(1-I.hand):0);
      const st=w.front?this.steer*(1+(w.x>0===this.steer>0?.06:-.04)*Math.min(1,Math.abs(this.steer)*3)):0;w.steer=st;
      if(!w.contact||w.load<=0){w.w+=dt*TT/inertia;const b=BT*dt/inertia;w.w-=clamp(w.w,-b,b);w.sx=0;w.sy=0;w.rho=0;w.w*=.9995;w.ang+=w.w*dt;continue;}
      if(w.type===0)road++;
      // teker eksenleri zemin düzleminde
      const c=Math.cos(st),sn=Math.sin(st);let dx=fx*c+lx*sn,dy=fy*c+ly*sn,dz=fz*c+lz*sn;const dn=dx*w.nx+dy*w.ny+dz*w.nz;dx-=dn*w.nx;dy-=dn*w.ny;dz-=dn*w.nz;let l=1/Math.hypot(dx,dy,dz);dx*=l;dy*=l;dz*=l;
      const sx=w.ny*dz-w.nz*dy,sy=w.nz*dx-w.nx*dz,sz=w.nx*dy-w.ny*dx; // sol yön
      // temas noktası hızı
      const rx=w.ox-w.nx*w.r,ry=w.oy-w.ny*w.r,rz=w.oz-w.nz*w.r;
      const cvx=v[0]+om[1]*rz-om[2]*ry,cvy=v[1]+om[2]*rx-om[0]*rz,cvz=v[2]+om[0]*ry-om[1]*rx;
      const vL=cvx*dx+cvy*dy+cvz*dz,vS=cvx*sx+cvy*sy+cvz*sz;
      const den=Math.max(Math.abs(vL),Math.abs(w.w*w.r)*.35,2.6),F0=this.m*G/4;
      const muB=s.mu*(w.front?1:s.rearMu)*(w.type?Math.min(1.1,su.mu*(s.off||1)*(s.f1?.62:1)):1)*(w.type===0?wetMu:1-.12*this.wet)*(1-.075*clamp(w.load/F0-1,-1,2.2));
      const px_=w.type===0?.1:.2,py_=(w.type===0?.125:.22);
      const kx=(w.w*w.r-vL)/den,ky=vS/den;w.sx=kx;w.sy=ky;
      let ax=kx/px_,ay=ky/py_;const rho=Math.hypot(ax,ay)+1e-6;const D=muB*w.load,m=mf(rho)*D/rho;
      let fL=m*ax,fS=-m*ay;
      // örtük teker entegrasyonu
      const Kx=(rho<1?1.55*D:m)/px_/den*w.r*w.r;const rr=su.rr*w.load*w.r*clamp(w.w*2,-1,1);
      let nw=w.w+dt*(TT-fL*w.r-rr)/(inertia+dt*Kx);
      if(BT>0){const b=BT*dt/(inertia+dt*Kx);nw-=clamp(nw,-b,b);}
      // sabit durma
      if(sp<.6&&(BT>200||this.parked||(this.thr<.02))){fL=clamp(-vL*this.m*3,-D*.8,D*.8)*(BT>200||this.parked?1:.15);fS=clamp(-vS*this.m*3,-D*.8,D*.8);if(BT>200||this.parked)nw=vL/w.r;}
      w.w=nw;w.ang+=nw*dt;w.rho=rho;w.fL=fL;w.fS=fS;w.slipV=Math.hypot(w.w*w.r-vL,vS);if(rho>maxRho)maxRho=rho;
      const X=dx*fL+sx*fS+w.nx*w.load,Y=dy*fL+sy*fS+w.ny*w.load,Z=dz*fL+sz*fS+w.nz*w.load;Fx+=X;Fy+=Y;Fz+=Z;
      // yan kuvvet kolu: yuvarlanma merkezi yüksekliği için hafif yukarı alınır
      const k=.80,ax_=rx*1,ay_=ry*k,az_=rz*1;Tx+=ay_*Z-az_*Y;Ty+=az_*X-ax_*Z;Tz+=ax_*Y-ay_*X;w.cx=p[0]+rx;w.cy=w.ground;w.cz=p[2]+rz;}
    this.maxRho=maxRho;this.onRoad=road>=2;this.grounded=grounded;
    // --- aero
    const q=.6*sp;Fx-=q*s.cda*v[0];Fy-=q*s.cda*v[1];Fz-=q*s.cda*v[2];
    if(grounded>1){const df=.6*sp*sp*s.cla;Fx-=ux*df;Fy-=uy*df;Fz-=uz*df;}
    Tx+=ux*escY;Ty+=uy*escY;Tz+=uz*escY;
    // drift dengeleyici: aşırı açıda dönmeyi yumuşat
    if(grounded>2&&vf>-4&&sp>4){const b=this.beta,ab=Math.abs(b),bd=wr-(this.ay/Math.max(sp,6));// bd: gövde, gidiş yönünden ne hızla ayrılıyor (sola +)
      const grow=-sign(b)*bd,sin=-I.steer*sign(b),hold=smooth(.35,.75,this.thr),lim=sin>0?lerp(lerp(.12,s.drift?.36:.26,hold),s.drift?.66:.54,sin):lerp(.12+.18*hold,.05,Math.min(1,-sin*1.5)),as=this.assist.steer,kI=this.I[1]*as*Math.min(1,sp/6);
      if(ab>Math.min(.12,lim)){let e=0;if(ab>lim)e+=Math.min(.5,ab-lim)*(s.drift?13:18);if(grow>0)e+=grow*smooth(.12,lim,ab)*(s.drift?3.4:4.5);e*=-sign(b)*-1;Tx+=ux*e*kI;Ty+=uy*e*kI;Tz+=uz*e*kI;}}
    if(!grounded){Tx-=om[0]*this.m*.25;Tz-=om[2]*this.m*.25;}
    // --- entegrasyon (gövde eylemsizliği)
    const im=1/this.m;const ovx=v[0],ovz=v[2];v[0]+=Fx*im*dt;v[1]+=Fy*im*dt;v[2]+=Fz*im*dt;
    this.ax=lerp(this.ax,((v[0]-ovx)*fx+(v[2]-ovz)*fz)/dt,.03);this.ay=lerp(this.ay,((v[0]-ovx)*lx+(v[2]-ovz)*lz)/dt,.03);
    const tl=(Tx*lx+Ty*ly+Tz*lz)/this.I[0],tu=(Tx*ux+Ty*uy+Tz*uz)/this.I[1],tf=(Tx*fx+Ty*fy+Tz*fz)/this.I[2];
    om[0]+=(lx*tl+ux*tu+fx*tf)*dt;om[1]+=(ly*tl+uy*tu+fy*tf)*dt;om[2]+=(lz*tl+uz*tu+fz*tf)*dt;
    const d=Math.exp(-dt*.12);om[0]*=d;om[1]*=d;om[2]*=d;
    p[0]+=v[0]*dt;p[1]+=v[1]*dt;p[2]+=v[2]*dt;
    const Q=this.q,a=om[0]*dt*.5,b=om[1]*dt*.5,e=om[2]*dt*.5;const n=[Q[0]+a*Q[3]+b*Q[2]-e*Q[1],Q[1]+b*Q[3]+e*Q[0]-a*Q[2],Q[2]+e*Q[3]+a*Q[1]-b*Q[0],Q[3]-a*Q[0]-b*Q[1]-e*Q[2]];
    const l=1/Math.hypot(...n);for(let i=0;i<4;i++)Q[i]=n[i]*l;this.rot();
    if(this.tick%2===0)this.collide(H*2);
  }
  doShift(d){this.gear=clamp(this.gear+d,1,this.s.gears.length);this.shift=this.s.sh||(d>0?.11:.09);this.shifted=d;}
  impulse(px,py,pz,nx,ny,nz,e,mu){ // dünya noktası, normal, geri sekme
    const rx=px-this.p[0],ry=py-this.p[1],rz=pz-this.p[2],v=this.v,o=this.om;const cx=v[0]+o[1]*rz-o[2]*ry,cy=v[1]+o[2]*rx-o[0]*rz,cz=v[2]+o[0]*ry-o[1]*rx;const vn=cx*nx+cy*ny+cz*nz;if(vn>=0)return 0;
    const cr=(rz*nx-rx*nz);const inv=1/this.m+cr*cr/this.I[1];const j=-(1+e)*vn/inv;
    const tx=cx-vn*nx,tz=cz-vn*nz,tl=Math.hypot(tx,tz)||1;const jt=Math.min(mu*j,tl/inv*.6);
    const jx=nx*j-tx/tl*jt,jz=nz*j-tz/tl*jt;v[0]+=jx/this.m;v[2]+=jz/this.m;v[1]+=ny*j/this.m*.5;o[1]+=(rz*jx-rx*jz)/this.I[1]*.75;return -vn;}
  collide(dt){const R=this.R,p=this.p,w=this.w,q=this.near;
    w.near(p[0],p[2],q);
    const corner=this.cor;
    if(q.road&&q.ad<q.road.half+7){const r=q.road,side=q.d>0?1:-1;if(w.rail(r,q.i,side)){const L=r.half+1.15;
      for(const c of corner){const x=p[0]+R[0]*c[0]+R[2]*c[1],z=p[2]+R[6]*c[0]+R[8]*c[1],y=p[1]+R[3]*c[0]+R[5]*c[1];
        const rd=-(x-r.x[q.i])*q.tz+(z-r.z[q.i])*q.tx;const inside=Math.abs(q.d)<L+.2;const pen=inside?rd*side-L:L+.25-rd*side;
        if(pen>0&&pen<2.2&&y<q.h+1.5){const s=inside?-side:side,nx=-q.tz*s,nz=q.tx*s;const f=Math.min(pen,.35)*.7;p[0]+=nx*f;p[2]+=nz*f;const h=this.impulse(x,y,z,nx,0,nz,.12,.18);if(h>.6)this.hits.push({k:0,v:h,x,y,z,nx,nz});}}}}
    // ağaç / kaya / direk
    const sp=Math.hypot(p[0],p[2]);const g0=Math.floor((p[2]+2048)/12),g1=Math.floor((p[0]+2048)/12);
    for(let a=-1;a<=1;a++)for(let b=-1;b<=1;b++){const l=w.tgrid.get((g0+a)*400+g1+b);if(!l)continue;for(const i of l){const it=w.items,t=it[i*4+2]&15;if(t===4)continue;const sc=it[i*4+3]/1000,rad=t===5?.85*sc:.3*sc;this.circle(it[i*4]/8,it[i*4+1]/8,rad,1);}}
    if(w.statics)for(const c of w.statics.near(p[0],p[2]))this.circle(c[0],c[1],c[2],c[3]);
    for(const h of w.houses){const dx=p[0]-h[0],dz=p[2]-h[1];const hr=h[3]+h[4]+4;if(dx*dx+dz*dz>hr*hr)continue;const c=Math.cos(h[2]),s=Math.sin(h[2]);
      for(const k of corner){const x=p[0]+R[0]*k[0]+R[2]*k[1]-h[0],z=p[2]+R[6]*k[0]+R[8]*k[1]-h[1];const u=x*c-z*s,v=x*s+z*c;const pu=h[3]-Math.abs(u),pv=h[4]-Math.abs(v);if(pu>0&&pv>0){let nu=0,nv=0,pen;if(pu<pv){nu=sign(u);pen=pu;}else{nv=sign(v);pen=pv;}const nx=nu*c+nv*s,nz=-nu*s+nv*c;p[0]+=nx*pen*.5;p[2]+=nz*pen*.5;const hv=this.impulse(x+h[0],p[1],z+h[1],nx,0,nz,.15,.3);if(hv>.6)this.hits.push({k:2,v:hv,x:x+h[0],y:p[1],z:z+h[1],nx,nz});}}}
    // takla koruması
    if(R[4]<.25&&Math.hypot(...this.v)<4){this.flip=(this.flip||0)+dt;}else this.flip=0;
    const gy=w.surface(p[0],p[2],this._q??(this._q={})).y;if(p[1]<gy+.18){p[1]=gy+.18;if(this.v[1]<0){if(this.v[1]<-3)this.hits.push({k:3,v:-this.v[1],x:p[0],y:gy,z:p[2],nx:0,nz:0});this.v[1]*=-.1;}this.v[0]*=.998;this.v[2]*=.998;}
  }
  circle(x,z,rad,kind){const R=this.R,p=this.p;if((x-p[0])**2+(z-p[2])**2>16)return;
    for(const o of[this.cor[0][1]-.75,.2,this.cor[2][1]+.8]){const cx=p[0]+R[2]*o,cz=p[2]+R[8]*o,dx=cx-x,dz=cz-z,d=Math.hypot(dx,dz),m=rad+.93-d;if(m>0){const nx=dx/(d||1),nz=dz/(d||1);p[0]+=nx*m*.6;p[2]+=nz*m*.6;const h=this.impulse(x+nx*rad,p[1],z+nz*rad,nx,0,nz,.1,.25);if(h>.6)this.hits.push({k:kind,v:h,x:x+nx*rad,y:p[1],z:z+nz*rad,nx,nz});}}}
}
export function carCar(a,b){const dx=b.p[0]-a.p[0],dz=b.p[2]-a.p[2];if(dx*dx+dz*dz>42||Math.abs(a.p[1]-b.p[1])>1.6)return 0;let best=0;
  for(const u of[a.cor[0][1]-.75,.1,a.cor[2][1]+.75])for(const w of[b.cor[0][1]-.75,.1,b.cor[2][1]+.75]){const ax=a.p[0]+a.R[2]*u,az=a.p[2]+a.R[8]*u,bx=b.p[0]+b.R[2]*w,bz=b.p[2]+b.R[8]*w;let nx=bx-ax,nz=bz-az;const d=Math.hypot(nx,nz)||1,pen=1.94-d;if(pen<=0)continue;nx/=d;nz/=d;const t=a.m+b.m;
    a.p[0]-=nx*pen*.35*b.m/t*2;a.p[2]-=nz*pen*.35*b.m/t*2;b.p[0]+=nx*pen*.35*a.m/t*2;b.p[2]+=nz*pen*.35*a.m/t*2;
    const mx=(ax+bx)/2,mz=(az+bz)/2,ra=[mx-a.p[0],mz-a.p[2]],rb=[mx-b.p[0],mz-b.p[2]];
    const vx=(b.v[0]+b.om[1]*rb[1])-(a.v[0]+a.om[1]*ra[1]),vz=(b.v[2]-b.om[1]*rb[0])-(a.v[2]-a.om[1]*ra[0]);const vn=vx*nx+vz*nz;if(vn>=0)continue;
    const ca=ra[1]*nx-ra[0]*nz,cb=rb[1]*nx-rb[0]*nz;const inv=1/a.m+1/b.m+ca*ca/a.I[1]+cb*cb/b.I[1],j=-1.15*vn/inv;
    a.v[0]-=nx*j/a.m;a.v[2]-=nz*j/a.m;b.v[0]+=nx*j/b.m;b.v[2]+=nz*j/b.m;a.om[1]-=ca*j/a.I[1]*.6;b.om[1]+=cb*j/b.I[1]*.6;
    if(-vn>best){best=-vn;const h={k:4,v:-vn,x:mx,y:a.p[1],z:mz,nx,nz};if(-vn>.7){a.hits.push(h);b.hits.push(h);}}}
  return best;}
function qmul(a,b){return[a[3]*b[0]+a[0]*b[3]+a[1]*b[2]-a[2]*b[1],a[3]*b[1]-a[0]*b[2]+a[1]*b[3]+a[2]*b[0],a[3]*b[2]+a[0]*b[1]-a[1]*b[0]+a[2]*b[3],a[3]*b[3]-a[0]*b[0]-a[1]*b[1]-a[2]*b[2]];}
