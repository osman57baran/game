// Kodla üretilen açık tekerlekli Formula aracı.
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

function assemble(P,Dk,D,wheels,steer,sp,extra=[]){const root=new THREE.Group(),B=new THREE.Group();B.name='Body';const pm=MAT('Paint 1',{});pm.userData.gen=1;B.add(new THREE.Mesh(mergeGeometries(P.map(g=>{g.deleteAttribute('uv');return g;})),pm));B.add(new THREE.Mesh(mergeGeometries(Dk),DARK));for(const [g,m] of extra){g.deleteAttribute('uv');B.add(new THREE.Mesh(g,m));}root.add(B);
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
  const bl=box(.10,.13,.03,0,.33,-2.29);bl.deleteAttribute('uv');return assemble(P,Dk,D,wh,q<2?st:null,{x:0,y:.635,z:.40},[[bl,BRK],[hc,HM]]);}
export function buildBody(lod,geo){return formula(lod==='hi'?0:lod==='mid'?1:2,geo);}

// ---------- boya gölgelendiricisi: maskeler
const AA='float AA(float d){return clamp(.5-d/max(fwidth(d),1e-4),0.,1.);}';
const f3=a=>`vec3(${a.map(v=>(+v).toFixed(4)).join(',')})`,F=v=>v<0?'('+(+v).toFixed(4)+')':(+v).toFixed(4);
export function paintShader(car){const vert='attribute vec2 aS;varying vec2 vS;varying vec3 vLP;varying vec3 vLN;',vmain='vS=aS;vLP=position;vLN=normal;';const frag0='varying vec2 vS;varying vec3 vLP;varying vec3 vLN;uniform float uIn,uBr,uHd;float gM,gHd,gTl,gGl;'+AA;const uni={uIn:car.uIn,uBr:car.uBr,uHd:car.uHd};
  return{key:'pF',vert,vmain,frag:frag0,uni,
    color:`float id=vS.y,z=vLP.z,y=vLP.y,ax=abs(vLP.x);gHd=gTl=gGl=0.;vec3 base=diffuseColor.rgb,wh=vec3(.82),cb=vec3(.012,.012,.014);float a=0.,k=0.;
      if(id<1.5){if(y>.57&&max(length(vec2(ax/.225,(z-.14)/.40)),0.)<1.)discard;a=AA(abs(y-.40-z*-.02)-.028)*step(-.4,z)*step(z,1.9);k=AA(y-.30+z*.02)*step(z,1.6);k=max(k,AA(length(vec2(ax/.225,(z-.14)/.40))*.3-.33)*step(.57,y));a=max(a,AA(2.62-z)*.0);}
      else if(id<2.5){k=AA(-.315-z)*step(-.33,z);k=max(k,step(-.312,z));a=AA(abs(y-.62+(z+.6)*-.22)-.03)*step(z,-.5);}
      else if(id<3.5){k=max(step(.352,z),AA(y-.26));a=AA(abs(y-.40-(z+.4)*.10)-.035);}
      else if(id<4.5){k=0.;a=AA(.62-ax)*0.;}
      else if(id<5.5){a=AA(abs(z+1.55)-.13);}
      else if(id<6.5){k=AA(y-.62);}
      else k=1.;
      diffuseColor.rgb=mix(mix(base,wh,a),cb,k);gM=max(k,a);if(!gl_FrontFacing)diffuseColor.rgb*=.3;`,
    rough:'roughnessFactor=mix(roughnessFactor,.42,gM);',emissive:'metalnessFactor*=1.-gM;'};}
