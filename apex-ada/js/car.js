// Araç görselleri: malzemeler, tekerlekler, farlar, iç mekân
import * as THREE from 'three';
import {GLTFLoader} from '../lib/jsm/GLTFLoader.js';
import {U,patch} from './gfx.js';
import {clamp} from './util.js';
import {buildBody,paintShader} from './bodies.js';
import {mergeGeometries} from '../lib/jsm/BufferGeometryUtils.js';
const CEN={Body:[0,0,0],Steering:[0,.551,1.163],WheelFrontL:[.975,.384,1.486],WheelFrontR:[-.976,.384,1.484],WheelRearL:[.983,.384,-1.314],WheelRearR:[-.982,.384,-1.314]};
const OWN=/^Paint 1|Brakelight|Headlight|Glass/;
export const PAINTS=[['Kor Kırmızı',0x8e0509,.75,.32],['Gece Mavisi',0x05193f,.8,.3],['Ada Turkuazı',0x02545c,.7,.3],['Güneş Turuncusu',0xc23a02,.45,.34],['Kaya Grisi',0x2b2f33,.85,.32],['İnci Beyaz',0xc9ccce,.25,.36],['Asit Sarısı',0xb39a02,.4,.34],['Mat Siyah',0x08090a,.3,.62],['Orman Yeşili',0x04260f,.75,.3],['Mor Gece',0x24063f,.8,.3]];
// Boyada hareketli yansıma: yol kenarındaki ağaç/tepe silueti ve asfalt
const REFL=`
 vec3 reflMix(vec3 rad,vec3 r,vec3 wp,float ro){vec2 dir=normalize(r.xz+1e-4);vec2 q=wp.xz+dir*15.;float n=vn(q*.21)*.65+vn(q*.63)*.35;float h=.01+.5*n*n*uTreeD;float s=.05+ro*.5;float o=smoothstep(h+s,h-s,r.y)*uTreeD;vec3 tr=(uAmbUp*.32+uSunCol*.018*gVis.r)*vec3(.55,.72,.36)*(.4+n);
 float dn=smoothstep(.03+ro*.3,-.06-ro*.3,r.y);vec2 g=wp.xz+r.xz/max(-r.y,.06)*.6;float st=.8+.35*vn(g*1.4);vec3 gd=(uAmbUp*.11+uSunCol*max(uSun.y,0.)*.034*gVis.r*mix(.35,1.,gVis.g))*st*mix(.45,1.,smoothstep(-1.,-.2,r.y));vec3 c=mix(rad,tr,o);return mix(c,gd,dn);}`;
export class CarFactory{
  async load(url,lods){const L=new GLTFLoader();this.src={};await Promise.all(lods.map(async l=>{const g=await L.loadAsync(url(l));this.src[l]=this.norm(g.scene,l==='low');}));this.lods=lods;this.models={gt:{src:this.src,proxy:this.proxyOf(this.src)}};this.proxyM=new THREE.MeshBasicMaterial({colorWrite:false,depthWrite:false,side:THREE.DoubleSide});this.shared={};this.treeD={value:.5};}
  model(spec){const k=spec.body||'gt';if(!this.models[k]){const src={};for(const l of this.lods)src[l]=buildBody(k,l,spec.geo,this.src[l]);this.models[k]={src,proxy:this.proxyOf(src)};}return this.models[k];}
  proxyOf(src){const l=this.lods[this.lods.length-1],G=[];src[l].children.forEach(n=>n.children.forEach(m=>{if(m.material.name==='Glass')return;const g=new THREE.BufferGeometry();g.setAttribute('position',m.geometry.attributes.position.clone().applyMatrix4(new THREE.Matrix4().makeTranslation(n.position)));g.setIndex(m.geometry.index);G.push(g);}));return mergeGeometries(G);}
  // kuantize düğüm dönüşümlerini geometriye uygula, uzak seviyede parçaları köşe rengiyle birleştir
  norm(scene,low){const out=new THREE.Group();scene.updateMatrixWorld(true);for(const n of [...scene.children]){const base=n.name.replace('_Cal',''),c=CEN[base]||CEN.Body;if(low&&/_Cal|Steering/.test(n.name))continue;const g=new THREE.Group();g.name=n.name;g.position.set(...c);const dark=[];
      n.traverse(m=>{if(!m.isMesh)return;const s=m.geometry,q=new THREE.BufferGeometry(),P=s.attributes.position,N=s.attributes.normal,np=new Float32Array(P.count*3),nn=new Float32Array(P.count*3),v=new THREE.Vector3(),nm=new THREE.Matrix3().getNormalMatrix(m.matrixWorld);for(let i=0;i<P.count;i++){v.fromBufferAttribute(P,i).applyMatrix4(m.matrixWorld);np.set([v.x-c[0],v.y-c[1],v.z-c[2]],i*3);v.fromBufferAttribute(N,i).applyMatrix3(nm).normalize();nn.set([v.x,v.y,v.z],i*3);}
        q.setAttribute('position',new THREE.BufferAttribute(np,3));q.setAttribute('normal',new THREE.BufferAttribute(nn,3));q.setIndex(s.index);
        if(low&&!OWN.test(m.material.name)){const k=m.material.name,col=/Rim2|Disc/.test(k)?[.3,.31,.33]:/Tire/.test(k)?[.012,.012,.013]:/Brake/.test(k)?[.3,.02,.02]:/Interior 3/.test(k)?[.12,.01,.01]:[.01,.01,.012],a=new Float32Array(P.count*3);for(let i=0;i<P.count;i++)a.set(col,i*3);q.setAttribute('color',new THREE.BufferAttribute(a,3));dark.push(q);return;}
        if(!low)for(const a of['uv','uv1'])if(s.attributes[a])q.setAttribute(a,s.attributes[a]);const e=new THREE.Mesh(q,m.material);g.add(e);});
      if(dark.length){const m=new THREE.MeshStandardMaterial({vertexColors:true,roughness:.5,metalness:.1});m.name='LowDark';g.add(new THREE.Mesh(mergeGeometries(dark),m));}out.add(g);}return out;}
  material(src,car,lod){const n=src.name,k=n+lod;const own=/^Paint 1|Brakelight|Headlight/.test(n);if(!own&&this.shared[k])return this.shared[k];let m;const refl={frag:'uniform float uTreeD;'+REFL,uni:{uTreeD:this.treeD},
      maps:'{vec3 rr=inverseTransformDirection(reflect(-geometryViewDir,geometryNormal),viewMatrix);radiance=reflMix(radiance,rr,vWP,material.roughness);\n#ifdef USE_CLEARCOAT\nvec3 rc=inverseTransformDirection(reflect(-geometryViewDir,geometryClearcoatNormal),viewMatrix);clearcoatRadiance=reflMix(clearcoatRadiance,rc,vWP,0.);\n#endif\n}'};
    if(src.userData.gen){m=new THREE.MeshPhysicalMaterial({color:car.paint[1],metalness:car.paint[2],roughness:car.paint[3],clearcoat:car.paint[3]>.5?.15:1,clearcoatRoughness:.03,side:THREE.DoubleSide});patch(m,{...refl,...(g=>({...g,frag:refl.frag+g.frag,uni:{...refl.uni,...g.uni}}))(paintShader(src.userData.gen,car))});car.paintM.push(m);}
    else if(/^Paint 1/.test(n)){m=new THREE.MeshPhysicalMaterial({color:car.paint[1],metalness:car.paint[2],roughness:car.paint[3],clearcoat:car.paint[3]>.5?.15:1,clearcoatRoughness:.03,side:THREE.DoubleSide});if(src.normalMap&&lod!=='low'){m.normalMap=src.normalMap;m.normalScale.set(.22,.22);}patch(m,{key:'paint'+(m.normalMap?1:0)+(lod==='low'?'l':''),...refl,color:'if(!gl_FrontFacing)diffuseColor.rgb*=.15;'});car.paintM.push(m);}
    else if(/^Paint 2/.test(n)){m=new THREE.MeshPhysicalMaterial({color:0x090a0b,metalness:.2,roughness:.28,clearcoat:.8,clearcoatRoughness:.05,side:THREE.DoubleSide});patch(m,{key:'paint2',...refl});}
    else if(n==='Glass'){m=new THREE.MeshPhysicalMaterial({color:0x05080a,metalness:0,roughness:.02,transparent:true,opacity:lod==='low'?.9:.52,side:THREE.DoubleSide,depthWrite:false,blending:THREE.CustomBlending,blendSrc:THREE.SrcAlphaFactor,blendDst:THREE.OneMinusSrcAlphaFactor,blendSrcAlpha:THREE.ZeroFactor,blendDstAlpha:THREE.OneFactor});patch(m,{key:'glass',...refl,end:'{float fr=pow(1.-abs(dot(normalize(vViewPosition),normal)),4.);gl_FragColor.a=mix(diffuseColor.a,1.,fr*.8);}'});}
    else if(n==='Brakelight'){m=new THREE.MeshStandardMaterial({color:0x200000,emissive:0xff0a06,emissiveIntensity:1,roughness:.25});patch(m,{key:'std'});car.brakeM.push(m);}
    else if(n==='Headlight'){m=new THREE.MeshStandardMaterial({color:0x222222,emissive:0xcfe2ff,emissiveIntensity:1,roughness:.2});patch(m,{key:'std'});car.headM.push(m);}
    else{m=src.clone();m.name=n;if(m.isMeshPhysicalMaterial){const s=new THREE.MeshStandardMaterial();THREE.MeshStandardMaterial.prototype.copy.call(s,src);s.defines={STANDARD:''};m=s;}
      if(/Rim/.test(n)){m.metalness=1;m.roughness=.24;m.color.set(n==='Rim1'?0x0c0d0e:0x8f9498);}if(/Tire/.test(n)){m.color.multiplyScalar(n==='Tiretread'?2.4:1);m.roughness=.82;}if(n==='Disc'){m.metalness=1;m.roughness=.32;}if(n==='Trim'){m.color.set(0x0a0b0c);m.roughness=.55;}
      if(/^Interior|^Trim|^Hardware|^Mechanical/.test(n)&&lod!=='low'&&!m.emissiveMap){m.emissive.copy(m.color);m.emissiveMap=m.map;m.emissiveIntensity=0;(this.inner||=[]).push(m);}
      const kk='std'+['map','normalMap','aoMap','emissiveMap','metalnessMap','roughnessMap'].map(q=>m[q]?1:0).join('')+(m.normalMap?.channel??'')+(m.side);patch(m,{key:kk});}
    m.name=n;if(!own)this.shared[k]=m;return m;}
  make(paint,lods,spec={}){const M=this.model(spec);const car={body:spec.body||'gt',uIn:{value:0},uBr:{value:0},uHd:{value:0},paint,paintM:[],brakeM:[],headM:[],lod:{},g:new THREE.Group()};
    for(const l of lods){const s=M.src[l].clone(true),o={root:s,wheels:[],cal:[],steer:null};const mm=new Map();s.traverse(c=>{if(c.isMesh){const src=c.material;let m=mm.get(src);if(!m){m=this.material(src,car,l);mm.set(src,m);}c.material=m;c.castShadow=false;c.receiveShadow=l!=='low';if(m.name==='Glass')c.renderOrder=6;c.frustumCulled=false;}});
      // hi seviyede gölgeyi düşük çözünürlüklü gövde düşürür
      ['WheelFrontL','WheelFrontR','WheelRearL','WheelRearR'].forEach((n,i)=>{const f=k=>s.children.find(c=>c.name===k);o.wheels[i]=f(n);o.cal[i]=f(n+'_Cal');});o.steer=s.children.find(c=>c.name==='Steering');car.lod[l]=o;car.g.add(s);s.visible=false;}
    const px=new THREE.Mesh(M.proxy,this.proxyM);px.castShadow=true;px.frustumCulled=false;px.position.y=-.41;car.g.add(px);car.cur=null;car.lods=lods;return car;}
}
export function setPaint(car,p){car.paint=p;for(const m of car.paintM){m.color.set(p[1]);m.metalness=p[2];m.roughness=p[3];m.clearcoat=p[3]>.5?.15:1;}}
const qy=new THREE.Quaternion(),qx=new THREE.Quaternion(),X=new THREE.Vector3(1,0,0),Y=new THREE.Vector3(0,1,0);
export function syncCar(car,v,lod,braking){car.g.position.set(v.rp?v.rp[0]:v.p[0],v.rp?v.rp[1]:v.p[1],v.rp?v.rp[2]:v.p[2]);const q=v.rq||v.q;car.g.quaternion.set(q[0],q[1],q[2],q[3]);
  if(car.cur!==lod){for(const l of car.lods)car.lod[l].root.visible=l===lod;car.cur=lod;}
  for(const l of car.lods){const o=car.lod[l];if(!o.root.visible)continue;o.root.position.y=-v.cg-.012;
    for(let i=0;i<4;i++){const w=v.wheels[i],n=o.wheels[i];if(!n)continue;const y=(car.body==='formula'?.374:.384)+clamp(w.c-w.o,-.09,.1);n.position.y=y;qy.setFromAxisAngle(Y,w.steer);qx.setFromAxisAngle(X,w.ang%(Math.PI*2));n.quaternion.copy(qy).multiply(qx);const c=o.cal[i];if(c){c.position.y=y;c.quaternion.copy(qy);}}
    if(o.steer){qx.setFromAxisAngle(new THREE.Vector3(0,.38,.925),-v.steer*-4.2);o.steer.quaternion.copy(qx);}}
  car.uBr.value=braking?4.5:U.uNight.value*.7+.1;car.uHd.value=.7+U.uNight.value*14+U.uWet.value*4;const b=braking?9:U.uNight.value*1.6+.12;for(const m of car.brakeM)m.emissiveIntensity=b;for(const m of car.headM)m.emissiveIntensity=1.5+U.uNight.value*16+U.uWet.value*5;}
