// Kodla üretilen gövdeler: kas arabası, hatchback, SUV ve açık tekerlekli Formula aracı.
// Birim metre, y yerden yükseklik, +z ileri, +x sol. Cam, far, panel çizgisi gibi keskin ayrıntılar gölgelendiricide maskelenir.
import * as THREE from 'three';
import {mergeGeometries} from '../lib/jsm/BufferGeometryUtils.js';
import {clamp,lerp,smooth} from './util.js';
const V=(x,y,z)=>new THREE.Vector3(x,y,z);
// monoton kübik eğri: K=[[z,değer]...] z artan
function curve(K){const n=K.length,m=[];const s=i=>(K[i+1][1]-K[i][1])/(K[i+1][0]-K[i][0]);for(let i=0;i<n;i++){if(i===0||i===n-1){m.push(i?s(n-2):s(0));continue;}const a=s(i-1),b=s(i);m.push(a*b<=0?0:2*a*b/(a+b));}
  return z=>{if(z<=K[0][0])return K[0][1];if(z>=K[n-1][0])return K[n-1][1];let i=0;while(z>K[i+1][0])i++;const h=K[i+1][0]-K[i][0],t=(z-K[i][0])/h,t2=t*t,t3=t2*t;return(2*t3-3*t2+1)*K[i][1]+(t3-2*t2+t)*h*m[i]+(-2*t3+3*t2)*K[i+1][1]+(t3-t2)*h*m[i+1];};}
function geo(P,I,S,C){const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(P,3));g.setIndex(I);if(S)g.setAttribute('aS',new THREE.Float32BufferAttribute(S,2));if(C)g.setAttribute('color',new THREE.Float32BufferAttribute(C,3));g.computeVertexNormals();return g;}
// kapalı halka kesitleri birleştir; uçlara kapak
function loft(R,S,cap=true){const n=R[0].length,P=[],T=[],I=[];R.forEach((r,k)=>r.forEach((p,i)=>{P.push(...p);T.push(...S(k,i));}));
  for(let k=0;k<R.length-1;k++)for(let i=0;i<n;i++){const a=k*n+i,b=k*n+(i+1)%n;I.push(a,b,a+n,b,b+n,a+n);}
  if(cap)for(const [k,f] of[[0,1],[R.length-1,0]]){const c=R[k].reduce((s,p)=>[s[0]+p[0]/n,s[1]+p[1]/n,s[2]+p[2]/n],[0,0,0]);const o=P.length/3;R[k].forEach((p,i)=>{P.push(...p);T.push(...S(k,i));});P.push(...c);T.push(S(k,0)[0],99);for(let i=0;i<n;i++)f?I.push(o+n,o+(i+1)%n,o+i):I.push(o+n,o+i,o+(i+1)%n);}
  return geo(P,I,T);}
const col=(g,c)=>{const n=g.attributes.position.count,a=new Float32Array(n*3);for(let i=0;i<n;i++)a.set(c,i*3);g.setAttribute('color',new THREE.BufferAttribute(a,3));for(const k of['uv','aS'])g.deleteAttribute(k);if(!g.index)g.setIndex([...Array(n).keys()]);return g;};
const sid=(g,z,v)=>{const n=g.attributes.position.count,p=g.attributes.position,a=new Float32Array(n*2);for(let i=0;i<n;i++)a.set([z??p.getZ(i),v],i*2);g.setAttribute('aS',new THREE.BufferAttribute(a,2));g.deleteAttribute('uv');if(!g.index)g.setIndex([...Array(n).keys()]);return g;};
const box=(a,b,c,x,y,z,rx=0,ry=0,rz=0)=>{const g=new THREE.BoxGeometry(a,b,c);if(rx)g.rotateX(rx);if(rz)g.rotateZ(rz);if(ry)g.rotateY(ry);g.translate(x,y,z);return g;};
const tube=(p,r,n=12,k=6)=>new THREE.TubeGeometry(new THREE.CatmullRomCurve3(p.map(a=>V(...a))),n,r,k);
const arch=(R,r,x,y,z,n)=>{const g=new THREE.TorusGeometry(R,r,6,n,Math.PI*1.06);g.rotateZ(-.03*Math.PI);g.rotateY(Math.PI/2);g.translate(x,y,z);return g;};
const MAT=(name,o)=>{const m=new THREE.MeshStandardMaterial(o);m.name=name;return m;};
const DARK=MAT('GenDark',{vertexColors:true,roughness:.5,metalness:.15,side:THREE.DoubleSide}),TYRE=MAT('GenTyre',{vertexColors:true,roughness:.72}),BRK=MAT('Brakelight',{});
const K0=[.012,.012,.014],K1=[.03,.031,.034],MET=[.34,.35,.37];

// ---------- yol araçları
export const ROAD={
  panter:{ // uzun burun, kısa kuyruk
    z:[-2.38,2.44],bow:[.10,.17],S:[[-2.38,.42],[-2.1,.24],[-1.6,.20],[1.9,.18],[2.44,.26]],W:[[-2.38,.86],[-2.0,.935],[-1.38,.965],[-.3,.915],[.8,.915],[1.45,.955],[2.1,.92],[2.44,.84]],
    B:[[-2.38,.90],[-1.9,.985],[-1.3,1.0],[-.2,.93],[.7,.93],[1.6,.90],[2.2,.83],[2.44,.70]],T:[[-2.38,.95],[-2.2,1.045],[-1.75,1.065],[-1.2,1.20],[-.75,1.315],[-.2,1.345],[.1,1.31],[.78,1.0],[1.1,1.0],[1.7,.965],[2.2,.89],[2.44,.73]],X:[[-2.38,.72],[-1.8,.72],[-1.1,.60],[-.4,.575],[.1,.60],[.8,.74],[2.44,.70]],sh:.925,
    ws:[.08,.74],rs:[-1.62,-.86],sw:[-1.12,.56],bp:-.42,door:[.72,-.50],R:.415,rim:.02,
    look:`float hy=vLP.y,hx=abs(vLP.x);
      if(sz>2.02&&nF){gr=AA(max(abs(hy-.63)-.085,hx-.70));float r=length(vec2(hx-.56,hy-.63));hd=AA(r-.058);gr=max(gr,AA(max(abs(hy-.36)-.07,hx-.62)));}
      if(sz<-2.0&&nB){dk=max(dk,AA(max(abs(hy-.80)-.085,hx-.76)));float s=max(abs(hy-.80)-.058,abs(fract((hx-.30)/.145)-.5)*.145-.052);tl=AA(max(s,max(.31-hx,hx-.72)));dk=max(dk,AA(max(hy-.48,hx-.7)));}
      if(sv>6.4&&(sz>.86||sz<-1.72||sz>-.80&&sz<.02)){acc=AA(abs(hx-.20)-.105);}
      if(sz>1.&&sz<1.75&&sv>6.){dk=max(dk,AA(max(abs(sz-1.42)-.2,abs(hx-.0)-.24))*step(.5,fract(sz*16.))*0.);}`,acc:[.012,.012,.014]},
  pire:{ // kısa, dik kuyruk
    z:[-1.94,2.02],bow:[.09,.19],S:[[-1.94,.40],[-1.7,.24],[-1.2,.19],[1.5,.17],[2.02,.24]],W:[[-1.94,.80],[-1.6,.87],[-1.27,.895],[-.3,.865],[.7,.865],[1.30,.895],[1.7,.86],[2.02,.77]],
    B:[[-1.94,.86],[-1.6,1.0],[-.8,.985],[.6,.93],[1.3,.88],[1.75,.79],[2.02,.62]],T:[[-1.94,.95],[-1.88,1.10],[-1.66,1.36],[-1.3,1.445],[-.6,1.475],[.1,1.45],[.42,1.36],[1.06,.995],[1.4,.945],[1.8,.835],[2.02,.66]],X:[[-1.94,.64],[-1.5,.60],[-.6,.60],[.2,.60],[1.05,.70],[2.02,.62]],sh:.945,
    ws:[.40,1.02],rs:[-1.885,-1.60],sw:[-1.42,.82],bp:-.38,door:[.88,-.44],R:.41,rim:.016,
    look:`float hy=vLP.y,hx=abs(vLP.x);
      if(sz>1.55&&nF){gr=AA(max(abs(hy-.33)-.085,hx-.60+abs(hy-.33)*.8));gr=max(gr,AA(max(abs(hy-.585)-.03,hx-.42)));vec2 l=vec2(hx-.60,hy-.655-(hx-.6)*.18);hd=AA(max(abs(l.x)-.145,abs(l.y)-.047));dk=max(dk,AA(max(abs(l.x)-.165,abs(l.y)-.066)));}
      if(sz<-1.5&&(nB||sv<5.4)){vec2 l=vec2(hx-.655,hy-.90);tl=AA(max(abs(l.x)-.135,abs(l.y)-.07))*(1.-.75*AA(max(abs(l.x)-.09,abs(l.y)-.03)));dk=max(dk,AA(max(hy-.42,hx-.72)));}
      if(sv>6.05&&sz<.44&&sz>-1.7)dk=max(dk,1.);`,acc:[.9,.9,.9]},
  yayla:{ // yüksek, kutulu
    z:[-2.32,2.30],bow:[.10,.15],S:[[-2.32,.56],[-2.05,.42],[-1.5,.36],[1.7,.36],[2.30,.46]],W:[[-2.32,.88],[-2.0,.95],[-1.42,.985],[-.3,.955],[.8,.955],[1.43,.985],[2.0,.94],[2.30,.87]],
    B:[[-2.32,1.06],[-2.1,1.14],[-1,1.125],[.8,1.09],[1.5,1.08],[2.1,1.02],[2.30,.90]],T:[[-2.32,1.13],[-2.25,1.40],[-2.08,1.68],[-1.7,1.76],[-.6,1.80],[-.02,1.775],[.28,1.68],[.92,1.18],[1.3,1.17],[2.0,1.10],[2.2,1.04],[2.30,.93]],X:[[-2.32,.72],[-1.8,.70],[-.6,.69],[.1,.69],[.95,.78],[2.30,.76]],sh:.955,
    ws:[.22,.88],rs:[-2.27,-2.02],sw:[-1.88,.70],bp:-.30,bp2:-1.22,door:[.82,-.34,-1.26],R:.43,rim:.03,trim:1,
    look:`float hy=vLP.y,hx=abs(vLP.x);dk=max(dk,AA(hy-.545));
      if(sz>1.9&&nF){gr=AA(max(abs(hy-.80)-.115,hx-.50));gr*=1.-.0*hx;vec2 l=vec2(hx-.69,hy-.86);hd=AA(max(abs(l.x)-.14,abs(l.y)-.05));dk=max(dk,AA(max(abs(l.x)-.16,abs(l.y)-.075)));}
      if(sz<-1.95&&(nB||sv<5.6)){vec2 l=vec2(hx-.80,hy-1.02);tl=AA(max(abs(l.x)-.07,abs(l.y)-.16));dk=max(dk,AA(max(abs(hy-.80)-.018,hx-.62)));}`,acc:[.9,.9,.9]}
};
function sectionOf(D){const S=curve(D.S),W=curve(D.W),B=curve(D.B),T=curve(D.T),X=curve(D.X);return z=>{const s=S(z),w=W(z),b=B(z),t=Math.max(T(z),b+.015),x=Math.min(X(z),w*.86),g=smooth(.06,.3,t-b),d=b-s;
  return[[0,s],[w*.80,s],[w*.955,s+d*.13],[w*.995,s+d*.46],[w*.985,b-d*.17],[w*D.sh,b-.004],[lerp(w*.80,x,g),t-lerp(.018,.075,g)],[lerp(w*.5,x*.68,g),t-lerp(.004,.012,g)],[0,t]];};}
const CR=(a,b,c,d,t)=>.5*(2*b+(c-a)*t+(2*a-5*b+4*c-d)*t*t+(3*b-a-3*c+d)*t*t*t);
function shell(D,q){const sec=sectionOf(D),[z0,z1]=D.z,nz=[120,72,36][q],dv=[.2,.25,.5][q],vs=[];for(let v=0;v<1;v+=.5)vs.push(v);for(let v=1;v<8+1e-6;v+=dv)vs.push(Math.min(8,v));const full=[...vs.slice(),...vs.slice(1,-1).reverse().map(v=>-v)];
  const R=[],Z=[];for(let k=0;k<=nz;k++){const u=k/nz,e=.5-.5*Math.cos(Math.PI*u),z=lerp(z0,z1,lerp(u,e,.55));Z.push(z);const C=sec(z);R.push(full.map(v=>{const a=Math.abs(v),i=Math.min(7,a|0),t=a-i,g=j=>j<0?[-C[1][0],C[1][1]]:j>8?[-C[7][0],C[7][1]]:C[j];let x=CR(g(i-1)[0],C[i][0],C[i+1][0],g(i+2)[0],t),y=CR(g(i-1)[1],C[i][1],C[i+1][1],g(i+2)[1],t);x=Math.max(0,x);
      const f=smooth(z1-1,z1,z),r=smooth(z0+.9,z0,z),n=Math.min(1,x/.95)**2.2;return[v<0?-x:x,y,z-D.bow[1]*f*n+D.bow[0]*r*n];}));}
  // uç yüzler: kavisli tampon, soldan sağa ızgara
  const G=[loft(R,(k,i)=>[Z[k],Math.abs(full[i])],false)],nx=[14,10,6][q],h=vs.length;for(const e of[0,1]){const P=[],T=[],I=[],r=R[e?nz:0],z=e?z1:z0;for(let k=0;k<h;k++){const [x,y]=r[k];for(let i=0;i<=nx;i++){const u=x*(i/nx*2-1);P.push(u,y,z+(e?-D.bow[1]:D.bow[0])*Math.min(1,Math.abs(u)/.95)**2.2);T.push(z,99);}}
    for(let k=0;k<h-1;k++)for(let i=0;i<nx;i++){const a=k*(nx+1)+i,b=a+nx+1;e?I.push(a,a+1,b,a+1,b+1,b):I.push(a,b,a+1,a+1,b,b+1);}G.push(geo(P,I,T));}
  return mergeGeometries(G);}
function road(key,q,wheels,steer){const D=ROAD[key],G=D.geo,P=[shell(D,q)],Dk=[],sec=sectionOf(D),W=curve(D.W),n=[22,14,8][q];const y0=.375;
  for(const zw of[G.zf,G.zr])for(const s of[-1,1]){const w=W(zw)*.992+.004;const a=arch(D.R+D.rim*.5,D.rim,s*w,y0,zw,n);D.trim?Dk.push(col(a,K1)):P.push(sid(a,null,2.4));
    // çamurluk içi
    const c=new THREE.CylinderGeometry(D.R+.012,D.R+.012,.34,n,1,true,-Math.PI*.58,Math.PI*1.16);c.rotateX(Math.PI/2);c.rotateX(-Math.PI/2);c.rotateZ(Math.PI/2);c.translate(s*(w-.19),y0,zw);Dk.push(col(c,K0));Dk.push(col(box(.02,D.R*.95,D.R*1.8,s*(w-.36),y0+D.R*.5,zw),K0));}
  const [z0,z1]=D.z,b=sec(-.2)[5][1],cw=D.ws[1],st=sec(-.2)[0][1];
  Dk.push(col(box(1.14,.34,z1-z0-.9,0,st+.24,(z0+z1)/2),K0));// taban/iç hacim
  if(q<2){Dk.push(col(box(1.52,.16,.5,0,b-.06,cw-.28,.12),K1));for(const s of[-1,1]){Dk.push(col(box(.48,.62,.14,s*.36,b-.02,-.36,.2),K1),col(box(.48,.14,.5,s*.36,b-.36,-.1),K1),col(box(.26,.18,.1,s*.36,b+.31,-.46,.15),K1));}}
  // aynalar
  for(const s of[-1,1]){const mz=D.ws[1]-.24,mx=W(mz);const m=new THREE.SphereGeometry(1,q>1?6:12,q>1?4:8);m.scale(.105,.068,.075);m.translate(s*(mx+.085),b+.085,mz);P.push(sid(m,null,2.4));Dk.push(col(box(.13,.025,.05,s*(mx+.01),b+.035,mz),K0));}
  if(key==='panter'){const g=box(1.60,.03,.2,0,1.085,-2.22,.16);P.push(sid(g,null,2.4));for(const x of[-.66,.66])P.push(sid(box(.05,.09,.13,x,1.05,-2.2),null,2.4));Dk.push(col(box(1.7,.03,.34,0,.175,2.2),K0));P.push(sid(box(.62,.055,.72,0,1.005,1.38,.045),null,8));Dk.push(col(box(.5,.04,.02,0,1.0,1.745),K0));}
  if(key==='pire'){P.push(sid(box(1.12,.035,.34,0,1.405,-1.70,-.12),null,2.4));Dk.push(col(box(1.5,.025,.3,0,.165,1.80),K0),col(box(1.0,.14,.1,0,.30,-1.86),K0));}
  if(key==='yayla'){for(const s of[-1,1]){Dk.push(col(tube([[s*.62,1.71,.0],[s*.625,1.79,-.15],[s*.625,1.80,-1.5],[s*.62,1.70,-1.76]],.018,16,5),K1));}Dk.push(col(box(1.5,.05,.16,0,.43,2.2),MET),col(box(1.4,.05,.12,0,.5,-2.27),MET));P.push(sid(box(1.26,.035,.30,0,1.70,-2.10,-.16),null,2.4));}
  const ex=key==='panter'?[.52,.62]:key==='pire'?[-.05,.05]:[.6];for(const x of ex)for(const s of key==='pire'?[1]:[-1,1]){const c=new THREE.CylinderGeometry(.043,.043,.14,10,1,true);c.rotateX(Math.PI/2);c.translate(s*x,key==='yayla'?.44:.30,z0+.0);Dk.push(col(c,MET));}
  return assemble(P,Dk,D,key,wheels,steer,{x:.36,y:b-.02,z:cw-.52});}
function assemble(P,Dk,D,key,wheels,steer,sp,extra=[]){const root=new THREE.Group(),B=new THREE.Group();B.name='Body';const pm=MAT('Paint 1',{});pm.userData.gen=key;B.add(new THREE.Mesh(mergeGeometries(P.map(g=>{g.deleteAttribute('uv');return g;})),pm));B.add(new THREE.Mesh(mergeGeometries(Dk),DARK));for(const [g,m] of extra){g.deleteAttribute('uv');B.add(new THREE.Mesh(g,m));}root.add(B);
  if(steer&&sp){const s=steer.clone(true);s.name='Steering';s.position.set(sp.x,sp.y,sp.z);root.add(s);}
  const G=D.geo;[['WheelFrontL',G.vf??G.xf+.075,G.zf],['WheelFrontR',-(G.vf??G.xf+.075),G.zf],['WheelRearL',G.vr??G.xr+.078,G.zr],['WheelRearR',-(G.vr??G.xr+.078),G.zr]].forEach(([n,x,z])=>{for(const w of wheels.filter(w=>w.name===n||w.name===n+'_Cal')){const c=w.clone(true);c.position.set(x,G.vy??.384,z);root.add(c);}});return root;}

// ---------- Formula
function ring(cx,cy,hw,hh,z,n,e=2.6){const r=[];for(let i=0;i<n;i++){const a=-Math.PI/2+i/n*Math.PI*2,c=Math.cos(a),s=Math.sin(a);r.push([cx+hw*Math.sign(c)*Math.abs(c)**(2/e),cy+hh*Math.sign(s)*Math.abs(s)**(2/e),z]);}return r;}
function spine(K,n,m,id,e){const c=[1,2,3,4].map(j=>curve(K.map(k=>[k[0],k[j]])));const a=K[0][0],b=K[K.length-1][0],R=[],Z=[];for(let k=0;k<=m;k++){const z=lerp(a,b,k/m);Z.push(z);R.push(ring(c[0](z),c[1](z),c[2](z),c[3](z),z,n,e));}return loft(R,k=>[Z[k],id]);}
// kanat elemanı: açıklık boyunca f(x)->[y,z,kord,açı]
function foil(x0,x1,n,f,th=.1){const R=[],S=[];const pr=[[0,0],[.12,.055],[.4,.075],[.75,.04],[1,.002],[.75,-.008],[.4,-.02],[.12,-.03]];for(let i=0;i<=n;i++){const x=lerp(x0,x1,i/n),[y,z,c,a]=f(x);const cs=Math.cos(a),sn=Math.sin(a);R.push(pr.map(([u,v])=>{const p=-u*c,q=-v*c*th*10;return[x,y-p*sn+q*cs,z+p*cs+q*sn];}));}return loft(R.map(r=>r.slice().reverse()),()=>[0,4]);}
function f1Wheel(w,r,q,s){const n=[40,26,14][q],G=[];const h=w/2,pts=[[.05,-h*.55],[.222,-h*.8],[.232,-h*.98],[.27,-h],[.335,-h*.95],[r-.006,-h*.80],[r,-h*.6],[r,h*.6],[r-.006,h*.80],[.335,h*.95],[.27,h],[.232,h*.98]].map(([a,b])=>new THREE.Vector2(a,b));
  const t=new THREE.LatheGeometry(pts,n);t.rotateZ(-Math.PI/2);G.push(col(t,[.016,.016,.017]));
  for(const [a,b,c] of[[.292,.306,[.75,.55,.02]]]){const g=new THREE.RingGeometry(a,b,n,1);g.rotateY(Math.PI/2);g.translate(h*.985+.004,0,0);G.push(col(g,c));const k=new THREE.RingGeometry(a,b,n,1);k.rotateY(-Math.PI/2);k.translate(-h*.985-.004,0,0);G.push(col(k,c));}
  const cv=new THREE.CylinderGeometry(.232,.225,.02,n);cv.rotateZ(-Math.PI/2);cv.translate(h*.86,0,0);G.push(col(cv,[.03,.031,.034]));for(let i=0;i<5;i++){const b=box(.01,.13,.035,h*.86+.012,.145,0);b.rotateX(i*Math.PI*.4);G.push(col(b,[.20,.21,.22]));}
  const nut=new THREE.CylinderGeometry(.035,.04,.05,8);nut.rotateZ(-Math.PI/2);nut.translate(h*.9,0,0);G.push(col(nut,[.55,.05,.03]));const g=mergeGeometries(G);if(s<0){g.rotateY(Math.PI);}return g;}
function formula(q,G0){const P=[],Dk=[],n=[28,20,12][q],m=[44,26,14][q];const D={geo:{...G0,vf:.835,vr:.79,vy:.374}};
  // burun + kokpit gövdesi  [z, cx, cy, hw, hh]
  P.push(spine([[-.62,0,.44,.36,.24],[-.2,0,.46,.37,.235],[.3,0,.455,.345,.225],[.75,0,.455,.285,.205],[1.2,0,.455,.225,.175],[1.7,0,.43,.18,.135],[2.2,0,.365,.145,.10],[2.6,0,.285,.12,.07],[2.86,0,.225,.10,.045],[2.93,0,.205,.075,.022]],n,m,1,2.9));
  // hava girişi + motor kapağı
  P.push(spine([[-2.2,0,.40,.05,.075],[-1.9,0,.43,.085,.12],[-1.4,0,.50,.14,.205],[-.95,0,.575,.185,.29],[-.6,0,.66,.175,.30],[-.42,0,.73,.14,.265],[-.30,0,.80,.115,.17]],n,m,2,2.4));
  for(const s of[-1,1]){P.push(spine([[-1.75,s*.20,.22,.085,.055],[-1.35,s*.29,.27,.14,.10],[-.8,s*.40,.335,.225,.15],[-.2,s*.475,.395,.275,.185],[.15,s*.485,.43,.265,.17],[.36,s*.475,.455,.225,.125]],n,m>>1,3,3.4));}
  // yüzgeç
  {const S=new THREE.Shape([[-.62,.93],[-1.2,.93],[-2.12,.84],[-2.12,.50],[-1.2,.62],[-.62,.86]].map(p=>new THREE.Vector2(...p)));const g=new THREE.ExtrudeGeometry(S,{depth:.012,bevelEnabled:false});g.rotateY(-Math.PI/2);g.translate(.006,0,0);P.push(sid(g,null,5));}
  // zemin
  {const S=new THREE.Shape();[[1.25,.16],[1.05,.34],[.62,.70],[.35,.79],[-1.12,.78],[-1.30,.58],[-1.95,.50]].forEach(([z,x],i)=>i?S.lineTo(x,z):S.moveTo(x,z));[[-1.95,-.50],[-1.30,-.58],[-1.12,-.78],[.35,-.79],[.62,-.70],[1.05,-.34],[1.25,-.16]].forEach(([z,x])=>S.lineTo(x,z));const g=new THREE.ExtrudeGeometry(S,{depth:.03,bevelEnabled:false});g.rotateX(Math.PI/2);g.translate(0,.105,0);Dk.push(col(g,K0));for(const s of[-1,1]){Dk.push(col(box(.012,.09,.9,s*.785,.12,-.35),K0));Dk.push(col(box(.012,.2,.5,s*.49,.17,-2.02,0),K0));}Dk.push(col(box(.98,.012,.5,0,.18,-2.0,.36),K0));for(const x of[-.25,0,.25])Dk.push(col(box(.01,.15,.44,x,.14,-2.02),K0));}
  // ön kanat
  const nw=[16,10,4][q];for(let e=0;e<(q>1?2:4);e++){const k=q>1?e*2:e;const f=x=>{const u=Math.abs(x)/.95,i=smooth(.12,.45,Math.abs(x));return[.085+k*(.018+.026*i)+u*u*.05,2.93-k*.125-u*u*.13,(q>1?.26:.165)*(k?lerp(.55,1,i):1),.10+k*.13*i];};for(const s of[-1,1])(e===3||e===0?P:Dk).push(e===3||e===0?foil(s*(e?.13:.0),s*.94,nw,f):col(foil(s*.13,s*.94,nw,f),K1));}
  for(const s of[-1,1]){const g=box(.014,.22,.52,s*.945,.17,2.52,0,s*-.05);P.push(sid(g,null,4));Dk.push(col(box(.09,.012,.46,s*.965,.065,2.52),K0));}
  // arka kanat
  P.push(foil(-.485,.485,nw,x=>[.865-.03*Math.cos(x*3),-2.06,.25,.16]));P.push(foil(-.485,.485,nw,x=>[.905,-2.27,.17,.72]));Dk.push(col(foil(-.45,.45,4,()=>[.46,-2.10,.17,.35]),K1));
  for(const s of[-1,1]){const S=new THREE.Shape([[-1.93,.86],[-1.98,.955],[-2.46,1.03],[-2.46,.72],[-2.34,.56],[-2.36,.22],[-2.1,.22],[-2.06,.60]].map(p=>new THREE.Vector2(...p)));const g=new THREE.ExtrudeGeometry(S,{depth:.012,bevelEnabled:false});g.rotateY(-Math.PI/2);g.translate(s*.49+.006,0,0);P.push(sid(g,null,6));Dk.push(col(tube([[s*.06,.42,-1.98],[s*.06,.66,-2.05],[s*.06,.83,-2.12]],.014,6,5),K0));}
  // halo
  const hr=.022,hq=[30,18,8][q];Dk.push(col(tube([[.36,.70,-.42],[.35,.80,-.22],[.32,.875,.05],[.2,.90,.33],[0,.905,.44],[-.2,.90,.33],[-.32,.875,.05],[-.35,.80,-.22],[-.36,.70,-.42]],hr,hq,7),K1),col(tube([[0,.905,.44],[0,.80,.58],[0,.655,.70]],.02,6,6),K1));
  // salıncaklar
  for(const s of[-1,1])for(const [zc,xi,xo,yi,yo] of[[G0.zf,.17,.70,.50,.52],[G0.zf,.19,.70,.33,.24],[G0.zr,.12,.62,.46,.50],[G0.zr,.14,.62,.26,.24]]){for(const d of[-.24,.2]){const g=tube([[s*xi,yi,zc+d],[s*xo,yo,zc]],.016,2,5);Dk.push(col(g,K1));}}
  for(const s of[-1,1])for(const zc of[G0.zf,G0.zr])Dk.push(col(box(.09,.3,.2,s*(zc>0?.66:.58),.375,zc),K0));
  // sürücü + kokpit
  const hl=new THREE.SphereGeometry(.135,q>1?8:18,q>1?6:14);hl.scale(1,1.02,1.14);hl.translate(0,.735,-.10);const hc=col(hl,[.75,.74,.70]);{const p=hc.attributes.position,c=hc.attributes.color;for(let i=0;i<p.count;i++){const y=p.getY(i)-.735,z=p.getZ(i)+.10;if(z>.03&&y>-.035&&y<.05)c.setXYZ(i,.01,.012,.02);else if(y>.085)c.setXYZ(i,.55,.03,.02);}}const HM=MAT('Helmet',{vertexColors:true,roughness:.22,metalness:.1});Dk.push(col(box(.44,.15,.5,0,.55,-.12),K0),col(box(.40,.12,.16,0,.70,-.34),K1));
  for(const s of[-1,1]){Dk.push(col(box(.17,.045,.03,s*.44,.735,.52),K0),col(box(.12,.012,.02,s*.36,.70,.52,0,0,s*.3),K0));P.push(sid(box(.18,.055,.05,s*.44,.735,.55),null,4));}
  P.push(sid(box(.03,.09,.07,0,1.0,-.42),null,5));Dk.push(col(box(.17,.045,.06,0,1.055,-.42),[.7,.55,.02]));
  const st=new THREE.Group();{const g=mergeGeometries([col(box(.21,.10,.03,0,0,0),K1),col(box(.035,.14,.04,.115,0,0),K0),col(box(.035,.14,.04,-.115,0,0),K0),col(box(.09,.045,.006,0,.012,-.018),[.05,.35,.3])]);st.add(new THREE.Mesh(g,DARK));}
  const wh=[['WheelFrontL',.30,1],['WheelFrontR',.30,-1],['WheelRearL',.385,1],['WheelRearR',.385,-1]].map(([nm,w,s])=>{const g=new THREE.Group();g.name=nm;g.add(new THREE.Mesh(f1Wheel(w,.362,q,s),TYRE));return g;});
  const bl=box(.10,.13,.03,0,.33,-2.29);bl.deleteAttribute('uv');return assemble(P,Dk,D,'formula',wh,q<2?st:null,{x:0,y:.635,z:.40},[[bl,BRK],[hc,HM]]);}
export function buildBody(key,lod,geo,src){const q=lod==='hi'?0:lod==='mid'?1:2;if(key==='formula')return formula(q,geo);ROAD[key].geo=geo;const s=src.children;return road(key,q,s.filter(c=>/^Wheel/.test(c.name)),s.find(c=>c.name==='Steering'));}

// ---------- boya gölgelendiricisi: maskeler
const AA='float AA(float d){return clamp(.5-d/max(fwidth(d),1e-4),0.,1.);}';
const f3=a=>`vec3(${a.map(v=>(+v).toFixed(4)).join(',')})`,F=v=>v<0?'('+(+v).toFixed(4)+')':(+v).toFixed(4);
export function paintShader(key,car){const vert='attribute vec2 aS;varying vec2 vS;varying vec3 vLP;varying vec3 vLN;',vmain='vS=aS;vLP=position;vLN=normal;';const frag0='varying vec2 vS;varying vec3 vLP;varying vec3 vLN;uniform float uIn,uBr,uHd;float gM,gHd,gTl,gGl;'+AA;const uni={uIn:car.uIn,uBr:car.uBr,uHd:car.uHd};
  if(key==='formula')return{key:'pF',vert,vmain,frag:frag0,uni,
    color:`float id=vS.y,z=vLP.z,y=vLP.y,ax=abs(vLP.x);gHd=gTl=gGl=0.;vec3 base=diffuseColor.rgb,wh=vec3(.82),cb=vec3(.012,.012,.014);float a=0.,k=0.;
      if(id<1.5){if(y>.57&&max(length(vec2(ax/.225,(z-.14)/.40)),0.)<1.)discard;a=AA(abs(y-.40-z*-.02)-.028)*step(-.4,z)*step(z,1.9);k=AA(y-.30+z*.02)*step(z,1.6);k=max(k,AA(length(vec2(ax/.225,(z-.14)/.40))*.3-.33)*step(.57,y));a=max(a,AA(2.62-z)*.0);}
      else if(id<2.5){k=AA(-.315-z)*step(-.33,z);k=max(k,step(-.312,z));a=AA(abs(y-.62+(z+.6)*-.22)-.03)*step(z,-.5);}
      else if(id<3.5){k=max(step(.352,z),AA(y-.26));a=AA(abs(y-.40-(z+.4)*.10)-.035);}
      else if(id<4.5){k=0.;a=AA(.62-ax)*0.;}
      else if(id<5.5){a=AA(abs(z+1.55)-.13);}
      else if(id<6.5){k=AA(y-.62);}
      else k=1.;
      diffuseColor.rgb=mix(mix(base,wh,a),cb,k);gM=max(k,a);if(!gl_FrontFacing)diffuseColor.rgb*=.3;`,
    rough:'roughnessFactor=mix(roughnessFactor,.42,gM);',emissive:'metalnessFactor*=1.-gM;'};
  const D=ROAD[key],G=D.geo,[r0,r1]=D.rs,[w0,w1]=D.ws,[s0,s1]=D.sw;
  return{key:'pR'+key,vert,vmain,frag:frag0,uni,color:`float sz=vS.x,sv=vS.y;bool cp=sv>9.;if(cp){sv=3.;}
     float ax=abs(vLP.x);if(ax>.5&&sv<7.9){for(int i=0;i<2;i++){vec2 q=vec2(vLP.z-(i==0?${F(G.zf)}:${F(G.zr)}),vLP.y-.375);if(length(q)<${F(D.R)}&&sv!=2.4)discard;}}
     float gl=0.,dk=0.,gr=0.,hd=0.,tl=0.,acc=0.,ln=0.;bool nF=vLN.z>.35||cp&&sz>0.,nB=vLN.z<-.35||cp&&sz<0.;
     if(sv!=2.4&&sv<8.5){
     float sd=max(max(5.14-sv,sv-5.90),max(sz-${F(s1)},${F(s0)}-sz));gl=AA(sd);dk=AA(sd-.06)*step(5.,sv);
     gl*=1.-AA(abs(sz-${F(D.bp)})-.035)${D.bp2?`*(1.-AA(abs(sz-${F(D.bp2)})-.035))`:''};
     gl=max(gl,AA(max(max(sz-${F(w1)},${F(w0)}-sz)*3.,6.22-sv)));gl=max(gl,AA(max(max(sz-${F(r1)},${F(r0)}-sz)*3.,6.3-sv)));dk=max(dk,AA(abs(sz-${F(w1+.03)})-.035)*step(6.1,sv));
     float vv=step(1.7,sv)*step(sv,5.0);${D.door.map(z=>`ln=max(ln,AA(abs(sz-${F(z)}-(vLP.y-.6)*.04)-.0035)*vv);`).join('')}ln=max(ln,AA(abs(vLP.y-(${F(curve(D.S)(0)+.09)}))-.003)*step(${F(D.door[D.door.length-1])},sz)*step(sz,${F(D.door[0])})*step(ax,1.2)*step(.6,ax));
     ln=max(ln,AA(abs(sv-5.45)*.2-.0025)*step(${F(w1+.06)},sz)*step(sz,${F(D.z[1]-.22)}));ln=max(ln,AA(abs(sz-${F(D.z[1]-.22)})-.003)*step(5.45,sv));
     vec2 dh=vec2(sz-${F(D.door[1]+.17)},vLP.y-${F(curve(D.B)(-.2)-.13)});float hn=max(abs(dh.x)-.085,abs(dh.y)-.013);ln=max(ln,(AA(hn-.006)-AA(hn))*step(.7,ax));
     ${D.look}}
     float ms=step(.5,fract(vLP.y*28.));vec3 bc=mix(diffuseColor.rgb,${f3(D.acc)},acc);bc=mix(bc,vec3(.012),max(dk,ln*.85));bc=mix(bc,vec3(.006+.02*ms),gr);bc=mix(bc,vec3(.012,.015,.018),gl);bc=mix(bc,vec3(.35),hd);bc=mix(bc,vec3(.16,.004,.004),tl);
     if(uIn>.5&&gl>.5)discard;gGl=gl;gHd=hd;gTl=tl;gM=max(max(max(dk,gr),max(gl,hd)),max(tl,acc));diffuseColor.rgb=bc;if(!gl_FrontFacing)diffuseColor.rgb*=.12;float gDk=max(dk,gr);gHd*=.4+.6*step(.45,fract(ax*24.));`,
    rough:'roughnessFactor=mix(mix(roughnessFactor,.5,gDk),.03,max(gGl,max(gHd,gTl)));',emissive:'metalnessFactor*=1.-gM;totalEmissiveRadiance+=vec3(.72,.86,1.)*gHd*uHd*.8+vec3(1.,.035,.02)*gTl*uBr;'};}
