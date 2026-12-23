// Oyun akışı: yükleme, menü, modlar (serbest / yarış / drift), kamera, HUD
import * as THREE from 'three';
import {loadWorld,PLAZA} from './world.js';
import {Vehicle,SPECS,carCar} from './physics.js';
import {Line,Driver,F1LINE} from './ai.js';
import {U,Sky,Post} from './gfx.js';
import {Scenery,loadTex} from './scene.js';
import {CarFactory,PAINTS,setPaint,syncCar} from './car.js';
import {FX} from './fx.js';
import {Sound} from './audio.js';
import {Input} from './input.js';
import {Layout} from './layout.js';
import {clamp,lerp,smooth,damp,angDiff} from './util.js';
const $=i=>document.getElementById(i),V3=THREE.Vector3;
const P=new URLSearchParams(location.search);
const store={get(k,d){try{return JSON.parse(localStorage.getItem('apex.'+k))??d;}catch{return d;}},set(k,v){try{localStorage.setItem('apex.'+k,JSON.stringify(v));}catch{}}};
const mobile=matchMedia('(pointer:coarse)').matches||/Android|iPhone|iPad/i.test(navigator.userAgent);
// px: ekran (çıkış) pikseli, rs: iç çizim ölçeği; aradaki fark zamansal birikimle kapatılır
const QUAL={
  low:{name:'Düşük',px:1200*554,rs:.8,shadow:1024,shR:38,treeLod:24,treeMax:24,treeFar:900,grass:0,grassSp:1,mblur:false,ssr:8,vis:1024,parts:90,skids:500,rain:500,lods:['mid','low'],terLod:110,ripple:false,an:2},
  med:{name:'Orta',px:1440*665,rs:.8,shadow:1024,shR:42,treeLod:32,treeMax:38,treeFar:1500,grass:3600,grassSp:.6,mblur:true,ssr:11,vis:2048,parts:150,skids:900,rain:900,lods:['mid','low'],terLod:140,ripple:false,an:4},
  high:{name:'Yüksek',px:1640*757,rs:.8,shadow:1536,shR:48,treeLod:42,treeMax:60,treeFar:2400,grass:8100,grassSp:.52,mblur:true,ssr:14,vis:2048,parts:220,skids:1400,rain:1400,lods:['hi','mid','low'],terLod:180,ripple:true,an:4},
  ultra:{name:'Ultra',px:1920*886,rs:.8,shadow:2048,shR:54,treeLod:56,treeMax:90,treeFar:4000,grass:16900,grassSp:.46,mblur:true,ssr:18,vis:2048,parts:300,skids:2000,rain:2200,lods:['hi','mid','low'],terLod:240,ripple:true,an:8}};
// cihaz yetişemezse sırayla kısılanlar (kullanıcının seçtiği kalite adı değişmez)
const TIER=[{sh:1,lod:1,gr:1,far:1,out:1,mb:1,det:1},{sh:2,lod:.82,gr:.6,far:.75,out:1,mb:1,det:1},{sh:2,lod:.66,gr:.3,far:.55,out:.86,mb:0,det:0},{sh:2,lod:.54,gr:0,far:.42,out:.72,mb:0,det:0},{sh:3,lod:.45,gr:0,far:.33,out:.56,mb:0,det:0},{sh:4,lod:.38,gr:0,far:.26,out:.42,mb:0,det:0}];
const MAPS={ada:{name:'Ada',tod:'g',alb:[.15,.15,.10]},kanyon:{name:'Kanyon',ex:.86,tod:'g',alb:[.42,.24,.13]},kar:{name:'Kar',ex:.5,tod:'d',alb:[.62,.66,.74]},sehir:{name:'Şehir',tod:'n',alb:[.16,.16,.15]},spa:{name:'Spa',tod:'d',alb:[.12,.15,.09]},monza:{name:'Monza',tod:'g',alb:[.13,.15,.09]},silverstone:{name:'Silverstone',tod:'d',alb:[.13,.16,.09]}};
const TOD={d:{name:'Gün',exp:.86,sun:1,wet:0,night:0,fog:.00026,wind:.6,vig:.45,tint:[1.02,1,.98],up:1.1,dn:1.1,sat:1.05},
  g:{name:'Gün batımı',exp:1.12,sun:1,wet:0,night:.12,fog:.00036,wind:.4,vig:.6,tint:[1.05,1,.95],up:1.45,dn:1.1,sat:1.05},
  r:{name:'Yağmur',exp:.66,sun:.035,wet:1,night:.3,fog:.00085,wind:1.3,vig:.8,tint:[.96,1,1.04],up:1.25,dn:.5,sat:.92},
  n:{name:'Gece',exp:7,sun:1,wet:.0,night:1,fog:.0003,wind:.35,vig:1.2,tint:[.95,.98,1.08],up:1.5,dn:1,sat:1.05}};
const cfg=Object.assign({map:'ada',q:mobile?'med':'high',tod:'g',car:'apex',paint:0,ctl:'pad',sens:1,assist:'full',auto:false,vol:.8,cam:0,fps:false,blur:false,rate:'auto',unit:'km/h'},store.get('cfg',{}));if(!cfg.v){cfg.v=2;cfg.blur=false;}
if(!QUAL[cfg.q])cfg.q='med';if(!TOD[cfg.tod])cfg.tod='g';if(!SPECS[cfg.car])cfg.car='apex';for(const k of['q','tod','car','map'])if(P.get(k))cfg[k]=P.get(k);if(!MAPS[cfg.map])cfg.map='ada';
let q={...QUAL[cfg.q]};const save=()=>store.set('cfg',cfg);
let W,R,scene,cam,post,sky,scn,fac,fx,sun,spot,skyJ,tex,input,snd=new Sound(),lines={};
let lay,state='load',mode='menu',player,cars=[],race=null,drift=null,time=0,rotated=false,vw=1,vh=1;
const prog=(p,t)=>{$('lbar').style.width=p*100+'%';if(t)$('ltxt').textContent=t;};
async function get(u,t){for(let i=0;;i++){try{const r=await fetch(u);if(!r.ok)throw new Error(u+' '+r.status);return await r[t]();}catch(e){if(i>1)throw e;await new Promise(r=>setTimeout(r,500));}}}
const tick=()=>new Promise(r=>setTimeout(r,16));

async function boot(){
  try{R=new THREE.WebGLRenderer({canvas:$('gl'),antialias:false,powerPreference:'high-performance',stencil:false,depth:false});}catch(e){throw new Error('Bu tarayıcı WebGL2 desteklemiyor. Chrome veya Safari’nin güncel sürümüyle dene.');}
  R.info.autoReset=true;R.shadowMap.enabled=true;R.shadowMap.type=THREE.BasicShadowMap;R.shadowMap.autoUpdate=false;R.outputColorSpace=THREE.LinearSRGBColorSpace;R.toneMapping=THREE.NoToneMapping;R.setClearColor(0,1);
  $('gl').addEventListener('webglcontextlost',e=>{e.preventDefault();if(state==='play')pause();$('lerr').textContent='';info('Grafik belleği doldu. Sayfayı yenile; tekrar ederse kaliteyi düşür.',9);});
  scene=new THREE.Scene();cam=new THREE.PerspectiveCamera(60,1,.12,9000);
  prog(.05,'Ada haritası yükleniyor…');
  const wp=loadWorld(get,cfg.map);const an=Math.min(q.an,R.capabilities.getMaxAnisotropy());
  const L=(n,o)=>loadTex('assets/'+n,{an,...o});const names={grass:['grass.jpg'],rock:['rock.jpg'],rockN:['rock_n.jpg',{srgb:false}],dirt:['dirt.jpg'],dirtN:['dirt_n.jpg',{srgb:false}],asphalt:['asphalt.jpg'],asphaltN:['asphalt_n.jpg',{srgb:false}],water:['water_n.jpg',{srgb:false}],leaf:['leaf.webp',{flip:true,rep:false}],bark:['bark.jpg'],barkW:['bark_w.jpg'],impC:['imp_c.webp',{srgb:false,rep:false}],impN:['imp_n.webp',{srgb:false,rep:false}],gravel:['gravel.jpg'],tuft:['tuft.webp',{srgb:false,rep:false}]};
  tex={};let done=0;const keys=Object.keys(names);const tp=Promise.all(keys.map(async k=>{tex[k]=await L(...names[k]);prog(.08+.4*(++done/keys.length));}));
  const mp=get('assets/tree_mesh.json','json').then(j=>tex.treeMeta=j),bp=get('assets/tree_mesh.bin','arrayBuffer').then(b=>tex.treeBin=b),sp=get('assets/sky.json','json').then(j=>skyJ=j);
  fac=new CarFactory();const cp=fac.load(l=>`assets/wheel_${l}.glb`,q.lods,get);
  W=await wp;await Promise.all([tp,mp,bp,sp]);prog(.55,'Araçlar hazırlanıyor…');await cp;prog(.68,'Orman ve köyler kuruluyor…');await tick();
  sky=new Sky(R,scene);post=new Post(R);post.scale=q.rs;loadPerf();fx=new FX(scene,q);
  sun=new THREE.DirectionalLight(0xffffff,1);sun.castShadow=true;sun.shadow.mapSize.set(q.shadow,q.shadow);sun.shadow.bias=-.0004;sun.shadow.normalBias=.035;scene.add(sun,sun.target);
  spot=new THREE.SpotLight(0xdfe9ff,0,170,.62,.75,1.25);spot.visible=false;scene.add(spot,spot.target);
  await buildWorld();
  player=mkCar(cfg.car,PAINTS[cfg.paint]||PAINTS[0]);cars=[player];
  input=new Input();input.rot=()=>rotated;input.mode=cfg.ctl;lay=new Layout(()=>[vw,vh],()=>rotated);lay.load(cfg.lay);input.sens=cfg.sens;input.autoGas=cfg.auto;snd.vol=cfg.vol;
  buildUI();resize();addEventListener('resize',()=>{resize();setTimeout(resize,300);});document.addEventListener('visibilitychange',()=>{if(document.hidden&&state==='play')pause();});
  prog(.96,'Gölgelendiriciler derleniyor…');await tick();
  toMenu();updateCam(0,true);scn.update(cam,cam.position);try{await R.compileAsync(scene,cam);}catch{}
  last=performance.now();requestAnimationFrame(loop);prog(1);$('load').style.opacity=0;setTimeout(()=>$('load').hidden=true,650);
  window.G={place,hud,snapCam(){camSnap=true;},get W(){return W;},toMenu,get player(){return player;},get cars(){return cars;},get race(){return race;},get drift(){return drift;},start,cfg,cam,get scn(){return scn;},U,R,setTod,step:sim,frame,post,input,scene,get stats(){return stats;},setMap,adapt,AD,TIER,loadPerf,forceTier:setTier,lock30,get tier(){return tier;},set auto(v){autoDrive=v;},get state(){return state;}};window.ready=true;
}
// yalnız Kanyon'da kullanılan kaya duvarı, gerekince yüklenir
async function rocks(){const k=cfg.map==='kanyon';if(!tex.rock0){tex.rock0=tex.rock;tex.rockN0=tex.rockN;}if(k&&!tex.cliff)[tex.cliff,tex.cliffN]=await Promise.all([loadTex('assets/cliff.jpg',{an:4}),loadTex('assets/cliff_n.jpg',{an:4,srgb:false})]);tex.rock=k?tex.cliff:tex.rock0;tex.rockN=k?tex.cliffN:tex.rockN0;}
async function buildWorld(){await rocks();scn?.dispose();scn=new Scenery(W,scene,tex,q);prog(.8,'Işık hesaplanıyor…');await tick();await setTod(cfg.tod);prog(.9,'Yarış çizgisi hesaplanıyor…');await tick();
  lines.r0=new Line(W,0);lines.r1=new Line(W,1);lines.a=new Line(W,0,{lane:2.8,dir:1});lines.b=new Line(W,0,{lane:-2.8,dir:-1});lines.c=new Line(W,1,{lane:2.2,dir:1});lines.d=new Line(W,1,{lane:-2.2,dir:-1});traps.s=null;lines.f=[];buildMap();applyTier();}
let mapBusy=false;
async function setMap(k){if(mapBusy||k===cfg.map&&W.map===k)return;mapBusy=true;const L=$('load');L.hidden=false;L.style.opacity=1;$('lerr').textContent='';prog(.1,MAPS[k].name+' yükleniyor…');await tick();try{const w=await loadWorld(get,k);prog(.5,'Dünya kuruluyor…');await tick();W=w;cfg.map=k;cfg.tod=MAPS[k].tod;save();clearCars();for(const c of[player,...pool]){c.w=W;c.near={road:null};c._n=undefined;}
    await buildWorld();todUI();toMenu();updateCam(0,true);scn.update(cam,cam.position);try{await R.compileAsync(scene,cam);}catch{}prog(1);}catch(e){console.error(e);$('lerr').textContent='Harita yüklenemedi: '+e.message;await new Promise(r=>setTimeout(r,2500));}
  mapBusy=false;AD.skip=2;mapUI();L.style.opacity=0;setTimeout(()=>{if(!mapBusy)L.hidden=true;},650);last=performance.now();}
let vid=0;
function mkCar(spec,paint){const v=new Vehicle(W,SPECS[spec]);v.id=vid++;dress(v,paint);v.blob=fx.blob();v.rp=[0,0,0];return v;}
const pool=[];
// araca kasasını giydir (kasa değişmediyse aynı model kalır)
function dress(v,paint){const b=v.s.body;if(v.cv?.body===b){setPaint(v.cv,paint);return;}if(v.cv)v.cv.g.visible=false;const M=v.cvs||(v.cvs={});if(!M[b]){M[b]=fac.make(paint,q.lods,v.s);scene.add(M[b].g);}v.cv=M[b];setPaint(v.cv,paint);v.cv.g.visible=true;glassH=null;}
function takeCar(spec,paint){const bd=SPECS[spec].body,pi=pool.findIndex(c=>c.cv.body===bd);const v=pi<0?null:pool.splice(pi,1)[0];if(!v)return mkCar(spec,paint);v.setSpec(SPECS[spec]);dress(v,paint);v.cv.g.visible=v.blob.visible=true;v.hits.length=0;v.boost=1;v.parked=false;return v;}
function clearCars(){for(const c of cars)if(c!==player){c.cv.g.visible=c.blob.visible=false;pool.push(c);}cars=[player];}
async function setTod(k){cfg.tod=k;const t=TOD[k],j=skyJ[k];U.uSun.value.set(...j.sun).normalize();U.uSunCol.value.setRGB(...j.sunCol).multiplyScalar(t.sun);const am=new THREE.Color(...j.amb),ho=new THREE.Color(...j.hor);U.uHor.value.copy(ho).multiplyScalar(.92);U.uAmbUp.value.copy(am).multiplyScalar(.62).add(ho.clone().multiplyScalar(.38)).multiplyScalar(t.up);
  const gl=U.uSunCol.value.clone().multiplyScalar(Math.max(U.uSun.value.y,0)/Math.PI).add(U.uAmbUp.value).multiply(new THREE.Color(...MAPS[cfg.map].alb));U.uAmbDn.value.copy(gl).multiplyScalar(t.dn);U.uWet.value=t.wet;U.uNight.value=t.night;U.uFog.value=t.fog;U.uWind.value=t.wind;U.uLamp.value.setRGB(1,.62,.3).multiplyScalar(k==='n'?.42:.9);
  const s=await loadTex('assets/sky_'+k+'.jpg',{srgb:false,rep:false,an:1});s.wrapS=THREE.RepeatWrapping;s.generateMipmaps=true;s.flipY=true;U.uSky.value?.dispose();U.uSky.value=s;
  U.uCloud.value=k==='d'?.72:k==='g'?.55:0;R.shadowMap.needsUpdate=true;if(k==='r')U.uHor.value.multiplyScalar(.8);sky.mat.uniforms.uDisk.value=k==='r'?0:k==='n'?14:1;sky.setEnv(gl);scene.environmentIntensity=t.up;scn.bake(U.uSun.value);U.uShR.value=q.shR;
  sun.color.copy(U.uSunCol.value);const sc=sun.shadow.camera;sc.left=sc.bottom=-q.shR;sc.right=sc.top=q.shR;sc.near=1;sc.far=420;sc.updateProjectionMatrix();sun.shadow.radius=(k==='r'?4:1.5)*q.shadow/1536;
  spot.visible=k==='n'||k==='r';spot.intensity=k==='n'?310*.42:60;const u=post.fin.uniforms;u.exp_.value=t.exp*(k==='n'?1:MAPS[cfg.map].ex||1);u.vig.value=t.vig;u.tint.value.setRGB(...t.tint);u.sat.value=t.sat;u.wet.value=t.wet;u.bl.value=k==='n'?.12:.075;u.sunC.value.copy(U.uSunCol.value).multiplyScalar(k==='n'?.3:k==='r'?0:.16);u.drops.value=t.wet;fx.rain.visible=t.wet>.5;
  postCfg();for(const m of[scn.rm,scn.pm]){m.defines=m.defines||{};if(t.wet>.5&&q.ripple)m.defines.RIPPLE=1;else delete m.defines.RIPPLE;const k0=m===scn.pm?'roadP':'road';m.customProgramCacheKey=()=>k0+(m.defines.RIPPLE?'R':'');m.needsUpdate=true;}}

function postCfg(){post.config({mblur:q.mblur&&cfg.blur&&!!TIER[tier].mb,rain:U.uWet.value>.5,ssr:q.ssr});}
function resize(){const w=innerWidth,h=innerHeight;rotated=mobile&&h>w*1.05;const r=$('root');if(rotated){r.style.width=h+'px';r.style.height=w+'px';r.style.transform=`translate(${w}px,0) rotate(90deg)`;vw=h;vh=w;}else{r.style.width=w+'px';r.style.height=h+'px';r.style.transform='';vw=w;vh=h;}
  applyRes();cam.aspect=vw/vh;cam.updateProjectionMatrix();lay?.apply();}
function applyRes(){const dpr=Math.min(devicePixelRatio||1,3),w=vw*dpr,h=vh*dpr,k=Math.min(1,Math.sqrt(Math.min(q.px*TIER[tier].out,[9e9,9e9,12e5,9e5,6e5,36e4][tier])/(w*h)));const cw=Math.max(320,Math.round(w*k/2)*2),ch=Math.max(160,Math.round(h*k/2)*2);if(R.domElement.width!==cw||R.domElement.height!==ch)R.setSize(cw,ch,false);post.size(cw,ch,q.rs);}
let tier=0;const shMap=()=>tier>2?Math.min(q.shadow,1024):q.shadow;function applyTier(){const t=TIER[tier];U.uDet.value=t.det;if(sun){const z=shMap();if(sun.shadow.mapSize.x!==z){sun.shadow.mapSize.set(z,z);sun.shadow.map?.dispose();sun.shadow.map=null;R.shadowMap.needsUpdate=true;}}if(scn){scn.lod.value=q.treeLod*t.lod;scn.far=q.treeFar*t.far;scn.terLod=q.terLod*(.5+.5*t.lod);scn.dirty=true;if(scn.gr){scn.gr.visible=t.gr>0;const n=Math.round(Math.sqrt(scn.grN*t.gr));scn.setGrass?.(n);}}if(post){postCfg();}}
// Kare hızı: 60 tutuyorsa 60; tutmuyorsa düzgün aralıklı 30'a kilit. 30 da tutmuyorsa önce ayrıntı, sonra çözünürlük kısılır.
const AD={t:0,n:0,bad:0,good:0,skip:3,lock:false,tried:false};let lastR=0;
const perfKey=()=>'perf3.'+cfg.q;function loadPerf(){const v=store.get(perfKey(),{});tier=clamp(v.t|0,0,TIER.length-1);AD.lock=!!v.l;AD.tried=!!v.f;AD.bad=AD.good=0;AD.skip=3;}
const savePerf=()=>store.set(perfKey(),{t:tier,l:AD.lock,f:AD.tried});
const lock30=()=>cfg.rate==='30'||cfg.rate!=='60'&&AD.lock;
function setTier(n){tier=clamp(n,0,TIER.length-1);AD.skip=2;AD.bad=AD.good=0;applyTier();applyRes();savePerf();}
function adapt(raw){if(raw>1.5){AD.t=AD.n=0;return;}AD.t+=raw;AD.n++;if(AD.t<.5)return;const ms=AD.t/AD.n*1000;AD.ms=ms;AD.t=AD.n=0;
  if(cfg.fps)$('fps').textContent=`${(1000/ms).toFixed(0)} fps${lock30()?' (30 kilidi)':''}\n${post.w}×${post.h} (iç ${stats.lw}×${stats.lh})\nkademe ${tier} · ${stats.calls} çizim · ${(stats.tris/1000).toFixed(0)}b üçgen`;
  if(P.has('noscale'))return;if(AD.skip>0){AD.skip--;return;}
  if(!lock30()){if(ms>18.6){AD.good=0;if(++AD.bad>1||ms>30){AD.bad=0;if(cfg.rate==='60'&&ms<36){if(tier<3)setTier(tier+1);}else{AD.lock=true;AD.skip=1;if(ms>40)setTier(tier+(ms>70?2:1));savePerf();}}}else AD.bad=0;if(cfg.rate!=='60'||ms<36)return;}
  if(ms>36.5){AD.good=0;if(++AD.bad>1||ms>48){if(AD.up){AD.up=false;AD.tried=true;setTier(tier+1);}else if(tier<TIER.length-1)setTier(tier+(ms>70?3:ms>46?2:1));else if(post.scale>.62){post.scale=Math.max(.62,post.scale-.06);AD.bad=0;AD.skip=1;}}}
  else{AD.bad=0;if(++AD.good>12&&state==='menu'&&tier>0&&!AD.tried){setTier(tier-1);AD.up=true;}else if(AD.up&&AD.good>12)AD.up=false;}}

// ---------- UI
function seg(el,opts,val,cb){el.textContent='';for(const [k,n] of opts){const b=document.createElement('button');b.textContent=n;b.classList.toggle('on',k===val);b.setAttribute('aria-pressed',k===val);b.onclick=()=>{[...el.children].forEach(c=>{c.classList.toggle('on',c===b);c.setAttribute('aria-pressed',c===b);});snd.beep(520,.05,.06);cb(k);};el.append(b);}}
let sel={track:0,diff:'mid',dz:'pass'},busyTod=false;
function todUI(){seg($('tod'),Object.entries(TOD).map(([k,t])=>[k,t.name]),cfg.tod,async k=>{if(busyTod||mapBusy)return;busyTod=true;await tick();await setTod(k);busyTod=false;save();});}
function mapUI(){const g=$('maps');g.textContent='';for(const [k,m] of Object.entries(MAPS)){const b=document.createElement('button');b.style.backgroundImage=`url(assets/maps/${k}/thumb.jpg)`;b.setAttribute('aria-pressed',k===cfg.map);b.classList.toggle('on',k===cfg.map);const s=document.createElement('span');s.textContent=m.name;b.append(s);b.onclick=()=>{if(k!==cfg.map&&!busyTod)setMap(k);};g.append(b);}showBest();}
const rn=i=>W.roads[i].name,rk=i=>(W.roads[i].len/1000).toFixed(1).replace('.',',')+' km',bk=()=>cfg.map==='ada'?'best':'best.'+cfg.map;
// büyük harita: serbest sürüşte dokunulan yola ışınlar
function bigMap(){if(state!=='play'||lay.editing)return;state='pause';snd.mute(true);panel(MAPS[cfg.map].name+' haritası',b=>{const p=document.createElement('p');p.className='small';p.style.margin=0;p.textContent=mode==='free'?'Gitmek istediğin yola dokun.':'Turuncu işaret senin yerin.';const c=document.createElement('canvas');c.width=c.height=1024;c.className='bigmap';const x=c.getContext('2d');x.drawImage(mapC,0,0);x.font='700 34px Saira Condensed,sans-serif';x.textAlign='center';x.lineWidth=7;x.lineJoin='round';x.strokeStyle='#10161b';W.roads.forEach((r,i)=>{const k=i?r.n>>1:Math.round(r.n*.62),X=clamp((r.x[k]+HF)/4,150,874),Y=(r.z[k]+HF)/4-22;x.strokeText(r.name,X,Y);x.fillStyle='#fbf6ec';x.fillText(r.name,X,Y);});const d=(q,R,f)=>{x.beginPath();x.arc((q.p[0]+HF)/4,(q.p[2]+HF)/4,R,0,7);x.fillStyle=f;x.fill();x.lineWidth=4;x.stroke();};for(const o of cars)if(o!==player)d(o,9,'#9fc0c8');d(player,15,'#ff7a2e');
    c.onclick=e=>{if(mode!=='free')return;const wx=e.offsetX/c.clientWidth*4096-2048,wz=e.offsetY/c.clientHeight*4096-2048;let m=1e9,ri=0,k=0;W.roads.forEach((r,a)=>{for(let i=0;i<r.n;i+=2){const l=Math.hypot(r.x[i]-wx,r.z[i]-wz);if(l<m){m=l;ri=a;k=i;}}});if(m>260)return;$('panel').hidden=true;resume();place(player,ri,W.roads[ri].closed?k:clamp(k,16,W.roads[ri].n-16),2.6);camSnap=true;hist.length=0;loseSkill();for(const o of cars)if(o.traffic)traffic(o,true,cars.indexOf(o));};b.append(p,c);},[['Devam et',resume]]);}
function buildUI(){const gest=()=>{snd.start();};addEventListener('pointerdown',gest);addEventListener('keydown',gest,{once:true});
  todUI();mapUI();$('map').onclick=bigMap;
  const pr=$('paints');PAINTS.forEach((p,i)=>{const b=document.createElement('button');b.style.background='#'+new THREE.Color(p[1]).offsetHSL(0,0,.07).getHexString();b.setAttribute('aria-label',p[0]);b.title=p[0];b.classList.toggle('on',i===cfg.paint);b.onclick=()=>{cfg.paint=i;setPaint(player.cv,p);[...pr.children].forEach((c,j)=>c.classList.toggle('on',j===i));save();};pr.append(b);});
  const K=Object.keys(SPECS);const sh=()=>{const s=SPECS[cfg.car];$('cname').textContent=s.name;$('cdesc').textContent=s.desc;player.setSpec(s);dress(player,PAINTS[cfg.paint]);};const mv=d=>{cfg.car=K[(K.indexOf(cfg.car)+d+K.length)%K.length];sh();save();};$('cprev').onclick=()=>mv(-1);$('cnext').onclick=()=>mv(1);sh();
  document.querySelectorAll('#modes button').forEach(b=>b.onclick=()=>{const m=b.dataset.mode;if(m==='free')return start('free');sel.mode=m;$('modes').hidden=true;$('sub').hidden=false;const o=$('subo');o.textContent='';const add=(t,opts,v,cb)=>{const d=document.createElement('div');d.className='opt';const s=document.createElement('span');s.textContent=t;const g=document.createElement('div');g.className='seg';d.append(s,g);o.append(d);seg(g,opts,v,cb);};
    if(m==='race'){$('subt').textContent='Yarış';add('Parkur',[0,1].map(i=>[i,rn(i)+' '+rk(i)]),sel.track,v=>sel.track=v);add('Rakipler',[['easy','Acemi'],['mid','Usta'],['hard','Şampiyon']],sel.diff,v=>sel.diff=v);}
    else{$('subt').textContent='Drift';add('Alan',[['pass',rn(1)],['plaza','Festival Meydanı 90 sn']],sel.dz,v=>sel.dz=v);const p=document.createElement('p');p.className='small';p.style.margin=0;p.textContent='Viraja girerken el frenine kısa dokun, sonra gazı bırakma. Kaymayı otomatik karşı direksiyon dengeler. Drift için en uygun araç Apex Kaze.';o.append(p);}});
  $('subback').onclick=()=>{$('sub').hidden=true;$('modes').hidden=false;};$('go').onclick=()=>start(sel.mode,sel);
  $('bset').onclick=settings;$('bfs').hidden=P.has('app');$('bfs').onclick=fs;$('b-pause').onclick=()=>pause();$('b-cam').onclick=nextCam;$('b-rew').onclick=rewind;input.on('pause',()=>lay.editing?lay.done():state==='play'?pause():state==='pause'?resume():0);input.on('cam',nextCam);input.on('rewind',rewind);input.on('reset',()=>state==='play'&&respawn(player));showBest();hudMode();}
async function fs(){const d=document;try{if(d.fullscreenElement||d.webkitFullscreenElement)await(d.exitFullscreen||d.webkitExitFullscreen).call(d);else{const e=d.documentElement;await(e.requestFullscreen||e.webkitRequestFullscreen).call(e);await screen.orientation?.lock?.('landscape');}}catch{}setTimeout(resize,200);}
function hudMode(){const h=$('hud').classList;h.toggle('btn',cfg.ctl==='btn');h.toggle('tilt',cfg.ctl==='tilt');h.toggle('whl',cfg.ctl==='wheel');h.toggle('kb',!lay.editing&&!mobile&&!input.touch&&!P.has('touch'));lay.apply();}
// kontrolleri düzenleme ekranı (menüden ya da duraklatmadan açılır)
function editControls(fromPause){const inMenu=mode==='menu';input.clear();$('panel').hidden=true;$('menu').hidden=true;$('hud').hidden=false;if(inMenu)$('race').hidden=$('score').hidden=true;$('b-rew').hidden=false;state='pause';lay.editing=true;hudMode();lay.edit(L=>{cfg.lay=L;save();hudMode();if(inMenu){state='menu';$('hud').hidden=true;$('menu').hidden=false;}settings(fromPause);});}
function showBest(){const b=store.get(bk(),{});const f=[];if(b.r0)f.push(rn(0)+' '+tm(b.r0));if(b.r1)f.push(rn(1)+' '+tm(b.r1));if(b.pass)f.push('Drift '+b.pass.toLocaleString('tr'));$('best').textContent=f.length?'En iyi: '+f.join(' · '):`${MAPS[cfg.map].name}: ${rn(0)} ${rk(0)}, ${rn(1)} ${rk(1)}`;}
const tm=t=>{const m=t/60|0,s=t-m*60;return m+':'+s.toFixed(2).padStart(5,'0').replace('.',',');};
function nextCam(){cfg.cam=(cfg.cam+1)%4;save();camSnap=true;info(['Takip kamerası','Yakın takip','Kaput','Kokpit'][cfg.cam],1);}
let infoT;function info(t,s=2){const m=$('msg');m.textContent=t;m.classList.add('on');clearTimeout(infoT);infoT=setTimeout(()=>m.classList.remove('on'),s*1000);}
function panel(t,body,acts){$('pt').textContent=t;const b=$('pb');b.textContent='';typeof body==='function'?body(b):b.append(body);const a=$('pa');a.textContent='';for(const [n,f] of acts){const x=document.createElement('button');x.textContent=n;x.onclick=()=>{$('panel').hidden=true;f();};a.append(x);}$('panel').hidden=false;}
function pause(){if(state!=='play')return;state='pause';snd.mute(true);panel('Duraklatıldı',b=>{const p=document.createElement('p');p.className='small';p.style.margin=0;p.textContent=mobile?'Kontrol tipini, yerini ve boyutunu Ayarlar bölümünden değiştirebilirsin. Geri sar düğmesi son 6 saniyeyi geri alır.':'Yön tuşları/WASD sürüş, Boşluk el freni, C kamera, B geri sar, R yola dön.';b.append(p);},[['Devam et',resume],['Yola dön',()=>{resume();respawn(player);}],['Yeniden başla',()=>start(mode,sel)],['Ayarlar',()=>settings(true)],['Menü',toMenu]]);}
function resume(){input.clear();state='play';snd.mute(false);last=performance.now();}
function settings(fromPause){const back=()=>fromPause===true?(state='play',pause()):0;let reload=cfg.q!==QUAL.cur;panel('Ayarlar',b=>{const add=(t,opts,v,cb)=>{const d=document.createElement('div');d.className='opt';const s=document.createElement('span');s.textContent=t;const g=document.createElement('div');g.className='seg';d.append(s,g);b.append(d);seg(g,opts,v,k=>{cb(k);save();});};
    add('Grafik kalitesi (değişince oyun yeniden yüklenir)',Object.entries(QUAL).map(([k,x])=>[k,x.name]),cfg.q,k=>{reload=k!==QUAL.cur;cfg.q=k;});
    add('Direksiyon',[['wheel','Direksiyon'],['btn','Ok tuşları'],['pad','Sürgü'],['tilt','Telefonu eğ']],cfg.ctl,async k=>{cfg.ctl=input.mode=k;hudMode();if(k==='tilt'&&!(await input.enableTilt())){info('Eğim sensörüne erişilemiyor, sürgü kullanılıyor',3);cfg.ctl=input.mode='pad';hudMode();save();}});
    {const d=document.createElement('button');d.className='wide';d.textContent='Kontrollerin yerini ve boyutunu düzenle';d.onclick=()=>editControls(fromPause===true);b.append(d);}
    add('Direksiyon hassasiyeti',[[.75,'Düşük'],[1,'Normal'],[1.4,'Yüksek']],cfg.sens,k=>{cfg.sens=input.sens=k;});
    add('Sürüş desteği',[['full','Tam'],['sport','Sport'],['off','Simülasyon']],cfg.assist,k=>{cfg.assist=k;setAssist();});
    add('Otomatik gaz',[[false,'Kapalı'],[true,'Açık']],cfg.auto,k=>{cfg.auto=input.autoGas=k;});
    add('Kare hızı',[['auto','Otomatik'],['30','Sabit 30'],['60','60']],cfg.rate,k=>{cfg.rate=k;AD.lock=AD.tried=false;AD.skip=2;savePerf();});
    add('Hareket bulanıklığı',[[true,'Açık'],[false,'Kapalı']],cfg.blur,k=>{cfg.blur=k;postCfg();});
    add('Ses',[[0,'Kapalı'],[.4,'Kısık'],[.8,'Normal'],[1.2,'Yüksek']],cfg.vol,k=>{cfg.vol=snd.vol=k;if(state!=='pause')snd.mute(false);});
    add('Kare hızını göster',[[false,'Hayır'],[true,'Evet']],cfg.fps,k=>{cfg.fps=k;$('fps').textContent='';});
    const p=document.createElement('p');p.className='small';p.style.margin=0;p.textContent='Yol araçları: TORCS modelleri; Eric Espié, Jean-Christophe Durieu, Bernhard Wymann, Olaf Saßnick ve katkıcılar, Free Art License 1.3, artlibre.org (değiştirildi). Tekerlekler: “Car Concept”, Eric Chadwick / Darmstadt Graphics Group, CC BY 4.0 (değiştirildi). Gökyüzü ve zemin fotoğrafları: Poly Haven, CC0. Ağaçlar: EZ-Tree, MIT. Çim dokusu: OpenGameArt, CC BY 3.0. Spa, Monza, Silverstone pist çizgileri: TUM racetrack-database (LGPL-3.0), © OpenStreetMap katkıcıları (ODbL); yükselti ve çevre yaklaşıktır. Motor: Three.js, MIT.';b.append(p);},[['Tamam',()=>{if(reload){location.reload();return;}back();}]]);}
QUAL.cur=cfg.q;Object.defineProperty(QUAL,'cur',{enumerable:false});

// ---------- oyun başlangıcı
function setAssist(){const a=cfg.assist,d=player.s.drift||mode==='drift';player.assist={abs:a!=='off',tcs:d?(mode==='drift'?0:a==='full'?.6:0):a==='full'?1:a==='sport'?.5:0,esc:a==='full'&&!d?1:0,steer:a==='full'?(d?.86:.78):a==='sport'?.6:.28};}
function place(v,ri,i,lat,dir=1){const r=W.roads[ri];i=W.idx(r,Math.round(i));const x=r.x[i]-r.tz[i]*lat,z=r.z[i]+r.tx[i]*lat;v.reset(x,r.h[i],z,Math.atan2(r.tx[i]*dir,r.tz[i]*dir));}
const NAMES=['Deniz','Kerem','Asya','Mert','Ela','Kaan','Lara','Can','Ada'];
function start(m,o={}){AD.skip=Math.max(AD.skip,2);state='play';mode=m;$('menu').hidden=true;$('panel').hidden=true;$('hud').hidden=false;$('sub').hidden=true;$('modes').hidden=false;clearCars();fx.clear();hist.length=0;race=drift=null;skill.pts=0;skill.t=0;$('skill').classList.remove('on');$('cd').textContent='';$('cd').classList.remove('ters');$('race').hidden=$('score').hidden=true;$('b-rew').hidden=false;player.setSpec(SPECS[cfg.car]);player.parked=false;player.boost=1;setAssist();hudMode();snd.mute(false);time=0;
  if(m==='race'){const ri=o.track||0,r=W.roads[ri],ps=[...PAINTS.keys()].filter(i=>i!==cfg.paint),df={easy:[.80,.86],mid:[.88,.95],hard:[.95,1.03]}[o.diff||'mid'];const si=ri?26:8;
    race={ri,r,si,len:ri?(r.n-30-26)*2:r.len,cd:4.2,t:0,fin:[],o,done:false};const F=SPECS[cfg.car].f1,mix=['apex','storm','kaze','panter','pire'],ln=F?(lines.f[ri]||(lines.f[ri]=new Line(W,ri,F1LINE))):lines['r'+ri];const n=8,slot=4+(o.diff==='easy'?1:2);let a=0;for(let k=0;k<n;k++){const me=k===slot;const v=me?player:takeCar(F?'formula':mix[(k*2+1)%5],PAINTS[ps[a%ps.length]]);const back=ri?si-4-Math.floor(k/2)*4.6-(k&1)*2.3:si-5-k*4;place(v,ri,ri?Math.max(1,back):back,(k&1?1:-1)*(r.half-3));v.name=me?'Sen':NAMES[a%NAMES.length];v.lap=0;v.pr=0;v.ps=null;v.finT=0;if(!me){a++;v.assist={abs:true,tcs:1,esc:1,steer:.78};v.ai=new Driver(v,ln,lerp(df[1],df[0],k/(n-1))*(F&&!W.track?cfg.map==='kanyon'?.81:.9:1));v.ai.o=0;v.ai.hold=true;cars.push(v);}}
    $('race').hidden=false;}
  else if(m==='drift'){drift={dz:o.dz||'pass',pts:0,chain:0,mul:1,ct:0,t:o.dz==='plaza'?90:0,best:0,cd:2.2,done:false};if(drift.dz==='pass')place(player,1,20,0);else{player.reset(PLAZA.x+48,W.plazaH,PLAZA.z+18,2.2);const f=11;player.v=[player.R[2]*f,0,player.R[8]*f];player.wheels.forEach(w=>w.w=f/w.r);player.gear=2;}$('score').hidden=false;}
  else{place(player,0,6,2.8);for(let k=0;k<(cfg.q==='low'?3:5);k++){const v=takeCar(['storm','pire','panter','yayla','apex'][k%5],PAINTS[(cfg.paint+1+k*2)%PAINTS.length]);v.assist={abs:true,tcs:1,esc:1,steer:.78};v.ai=new Driver(v,lines.a,1);v.traffic=true;cars.push(v);traffic(v,true,k);}info('Haritaya dokunup istediğin yere git. Drift, yakın geçiş ve hız puan kazandırır.',4);}
  for(const c of cars)c.wet=U.uWet.value;camSnap=true;last=performance.now();}
function traffic(v,first,k=0){const n=W.near(player.p[0],player.p[2],{}),ri=n.road?n.ri:0,r=W.roads[ri];const dir=W.track||Math.random()<.5?1:-1;const off=(first?60+k*70:260+Math.random()*160)*(Math.random()<.75?1:-1)*(player.yaw!==undefined&&(player.R[2]*(n.tx||0)+player.R[8]*(n.tz||0))<0?-1:1);let i=(n.i||0)+off/2;if(!r.closed){if(i<20||i>r.n-20)return;}v.ai.l=ri?(dir>0?lines.c:lines.d):(dir>0?lines.a:lines.b);place(v,ri,i,v.ai.l.off[0],dir);v.ai.maxV=W.track&&!ri?42+Math.random()*26:17+Math.random()*9;const f=Math.min(v.ai.maxV,(v.ai.l.v[W.idx(r,Math.round(i))]||12)*.85);v.v=[v.R[2]*f,0,v.R[8]*f];v.wheels.forEach(w=>w.w=f/w.r);v.gear=3;v.nm=0;}
function toMenu(){state='menu';mode='menu';race=drift=null;$('hud').hidden=true;$('panel').hidden=true;$('menu').hidden=false;clearCars();fx.clear();player.reset(PLAZA.x-8,W.plazaH,PLAZA.z+16,2.45);player.inp={steer:0,thr:0,brk:1,hand:0};player.parked=true;snd.mute(true);showBest();camSnap=true;menuT=0;}
function respawn(v){const n=W.near(v.p[0],v.p[2],{});let ri=n.road?n.ri:-1,i=n.i;if(mode==='race')ri=race.ri;if(ri<0||mode==='race'){let m=1e9;W.roads.forEach((r,a)=>{if(mode==='race'&&a!==race.ri)return;for(let k=0;k<r.n;k+=3){const d=Math.hypot(r.x[k]-v.p[0],r.z[k]-v.p[2]);if(d<m){m=d;ri=a;i=k;}}});}const r=W.roads[ri];const dir=mode==='race'||v.ai&&!v.traffic?1:(v.R[2]*r.tx[i]+v.R[8]*r.tz[i])<0?-1:1;place(v,ri,i,dir*(mode==='free'?2.6:0),dir);if(v===player){camSnap=true;hist.length=0;loseSkill();if(drift){drift.chain=0;drift.mul=1;}}}
// geri sarma
const hist=[];let histT=0;
function snap(){return{t:time,rt:race?.t,c:cars.map(c=>({c,p:[...c.p],q:[...c.q],v:[...c.v],om:[...c.om],w:c.wheels.map(w=>w.w),g:c.gear,pr:c.pr,lap:c.lap,ps:c.ps,f:c.finT}))};}
function rewind(){if(state!=='play'||hist.length<4||(race&&(race.cd>0||race.done))||drift?.done)return;const h=hist[Math.max(0,hist.length-24)];hist.length=Math.max(0,hist.length-24);for(const s of h.c){if(!cars.includes(s.c))continue;const c=s.c;c.p=[...s.p];c.q=[...s.q];c.v=[...s.v];c.om=[...s.om];c.wheels.forEach((w,i)=>{w.w=s.w[i];w.nx=undefined;});c.gear=s.g;c.pr=s.pr;c.lap=s.lap;c.ps=s.ps;c.finT=s.f;c.rot();}if(race)race.t=h.rt;fx.last.clear();camSnap=true;loseSkill();if(drift){drift.chain=0;drift.mul=1;}info('Geri sarıldı',1);snd.beep(300,.2,.1,'triangle');}

// ---------- beceri puanı
const skill={pts:0,t:0,n:0,name:''};
function addSkill(name,p){if(mode!=='free'&&mode!=='race')return;skill.pts+=p;skill.t=2.6;if(name!==skill.name){skill.name=name;skill.n++;}const s=$('skill');s.className='on';$('sk1').textContent=Math.round(skill.pts).toLocaleString('tr');$('sk2').textContent=name+(skill.n>1?`  ×${Math.min(5,1+(skill.n>>1))}`:'');}
function loseSkill(){if(skill.pts>150){$('skill').className='on bad';$('sk2').textContent='Seri bozuldu';setTimeout(()=>{if(!skill.pts)$('skill').className='';},1200);}else $('skill').className='';skill.pts=0;skill.t=0;skill.n=0;skill.name='';}
function skills(dt){const v=player,sp=Math.hypot(v.v[0],v.v[2]);if(skill.t>0){skill.t-=dt;if(skill.t<=0&&skill.pts>0){const tot=Math.round(skill.pts*Math.min(5,1+(skill.n>>1)));const x=store.get('xp',0)+tot;store.set('xp',x);$('sk1').textContent='+'+tot.toLocaleString('tr');$('sk2').textContent='Toplam '+x.toLocaleString('tr');snd.beep(880,.14,.1);skill.pts=0;skill.n=0;skill.name='';setTimeout(()=>{if(!skill.pts)$('skill').className='';},1300);}}
  if(v.grounded>2&&sp>9&&Math.abs(v.beta)>.2&&Math.abs(v.beta)<1.4)addSkill('Drift',Math.abs(v.beta)*sp*dt*9);if(sp>66)addSkill('Yüksek hız',(sp-60)*dt*6);if(v.airT>.45)addSkill('Havada',160*dt);
  for(const c of cars){if(c===v)continue;const dx=c.p[0]-v.p[0],dz=c.p[2]-v.p[2],d=Math.hypot(dx,dz),rel=Math.hypot(c.v[0]-v.v[0],c.v[2]-v.v[2]);c.nm=(c.nm||0)-dt;if(d<3.3&&rel>13&&c.nm<=0){c.nm=2;c.nmT=.35;}if(c.nmT>0){c.nmT-=dt;if(c.nmT<=0&&!(c.hitT>time-.6))addSkill('Yakın geçiş',220);}}}
function traps(){ // hız tuzakları
  const s=traps.s??(traps.s=[[0,.19],[0,.44],[0,.71],[1,.5]].map(([r,f])=>({ri:r,i:Math.round(W.roads[r].n*f)})));if(mode!=='free')return;const n=player.near;if(!n.road)return;for(const t of s){if(n.ri===t.ri&&Math.abs(n.i-t.i)<3&&(t.last||0)<time-6&&time>1){t.last=time;const k=player.speed*3.6,key='trap'+(cfg.map==='ada'?'':cfg.map)+t.ri+'_'+t.i,b=store.get(key,0);info(`Hız tuzağı ${k.toFixed(0)} km/h`+(k>b?' · yeni rekor':` · rekor ${b.toFixed(0)}`),3);if(k>b)store.set(key,k);snd.beep(1200,.09,.14);}}}

// ---------- simülasyon
let autoDrive=null;
function sim(dt){time+=dt;const v=player;input.update(dt);const I=v.inp;I.steer=input.steer;I.thr=input.thr;I.brk=input.brk;I.hand=input.hand;if(autoDrive)autoDrive(v,dt);
  let hold=false;if(race){if(race.cd>0){const o=Math.ceil(race.cd-1);race.cd-=dt;const n=Math.ceil(race.cd-1);hold=race.cd>1;if(n!==o){$('cd').textContent=n>0?n:n===0?'Başla':'';snd.beep(n>0?520:1040,n>0?.14:.45,.22);if(n===0)for(const c of cars)if(c.ai)c.ai.hold=false;}if(race.cd<=0)$('cd').textContent='';}if(!hold&&!race.done)race.t+=dt;if(race.done){I.thr=0;I.brk=.35;I.hand=0;}}
  if(drift){if(drift.cd>0){drift.cd-=dt;hold=false;}else if(drift.dz==='plaza'&&!drift.done){drift.t-=dt;if(drift.t<=0)endDrift();}else if(!drift.done)drift.t+=dt;if(drift.done){I.thr=0;I.brk=.4;}}
  if(hold){v.parked=true;I.brk=0;const t=I.thr;v.rpm=lerp(v.rpm,900+t*5200,.15);I.thr=0;v.thr=0;}else v.parked=false;
  for(const c of cars){if(c.ai)c.ai.update(dt,cars);const hr=hold?v.rpm:0;if(hold&&c===v){c.step(dt);v.rpm=hr;}else c.step(dt);}
  for(let i=0;i<cars.length;i++)for(let j=i+1;j<cars.length;j++){if(carCar(cars[i],cars[j])>.5)cars[i].hitT=cars[j].hitT=time;}
  for(const c of cars){fx.wheels(c,dt,U.uWet.value);if(c.hits.length){for(const h of c.hits){if(c===v||Math.hypot(h.x-v.p[0],h.z-v.p[2])<60){if(h.v>1.5&&h.k!==1)fx.sparks(h.x,h.y,h.z,h.nx,h.nz,h.v,c.v);if(c===v&&(hitCd<=0||h.v>5)){snd.hit(h.v,h.k);hitCd=.12;shake=Math.max(shake,Math.min(1,h.v/12));if(h.v>4.5){loseSkill();if(drift&&drift.chain>0){drift.chain=0;drift.mul=1;txt('dinfo','Çarptın, seri bozuldu');}}}}}c.hits.length=0;}
    if(c.shifted){if(c===v)snd.shift();c.shifted=0;}
    if(c.p[1]<-.6||c.flip>2.2||(c.ai&&!c.ai.hold&&c.ai.stuck>4&&!c.finT)){respawn(c);if(c.ai)c.ai.stuck=0;c.flip=0;}
    if(c.ai&&!c.ai.hold){const n=c.ai.q,f=n.road?(c.R[2]*n.tx+c.R[8]*n.tz)*c.ai.l.dir:1;c.ters=f<-.25?(c.ters||0)+dt:0;c.uzak=!n.road||Math.abs(n.d)>18?(c.uzak||0)+dt:0;if(c.ters>1.1||c.uzak>2){respawn(c);c.ters=c.uzak=0;c.ai.stuck=0;}}
    if(c.traffic&&Math.hypot(c.p[0]-v.p[0],c.p[2]-v.p[2])>520)traffic(c);}
  hitCd-=dt;if(race)raceLogic(dt);if(drift)driftLogic(dt);skills(dt);traps();
  histT+=dt;if(histT>.25){histT=0;if(!(race&&race.cd>0)){hist.push(snap());if(hist.length>60)hist.shift();}}}
let hitCd=0,shake=0;
function raceLogic(dt){const {ri,r,si,len}=race;for(const c of cars){const n=W.near(c.p[0],c.p[2],c._n??(c._n={}),ri);if(!n.road)continue;let s=n.s-si*2;if(r.closed){s=((s%r.len)+r.len)%r.len;if(c.ps===null)c.lap=s>r.len*.5?-1:0;else{if(c.ps>r.len*.8&&s<r.len*.2)c.lap++;else if(c.ps<r.len*.2&&s>r.len*.8)c.lap--;}c.ps=s;c.pr=c.lap*r.len+s;}else c.pr=s;
    if(!c.finT&&c.pr>=len){c.finT=race.t;race.fin.push(c);if(c.ai)c.ai.done=true;if(c===player)endRace();}}
  // oyuncu çok gerideyken/önündeyken hafif tempo ayarı
  for(const c of cars)if(c.ai&&!c.finT){const g=c.pr-player.pr;c.boost=clamp(1-g/900,.86,1.07);}
  const ord=[...cars].sort((a,b)=>(a.finT||1e9)-(b.finT||1e9)||b.pr-a.pr);race.ord=ord;const k=ord.indexOf(player)+1;txt('pos',k);txt('lap',`${clamp(player.pr/1000,0,99).toFixed(1).replace('.',',')} / ${(len/1000).toFixed(1).replace('.',',')} km`);txt('time',tm(race.t));
  const n=player._n;if(n?.road&&!race.done&&race.cd<=0){const w=player.R[2]*n.tx+player.R[8]*n.tz;race.wr=w<-.3?(race.wr||0)+dt:0;const on=race.wr>.8;if(on!==!!race.wo){race.wo=on;$('cd').classList.toggle('ters',on);$('cd').textContent=on?'Ters yön':'';}if(race.wr>3.2){race.wr=0;respawn(player);}}}
function endRace(){race.done=true;const k=race.fin.indexOf(player)+1,key='r'+race.ri,b=store.get(bk(),{});const rec=!b[key]||race.t<b[key];if(rec){b[key]=race.t;store.set(bk(),b);}snd.beep(k===1?1040:700,.5,.2);setTimeout(()=>{if(!race?.done||state!=='play')return;state='pause';snd.mute(true);panel(k===1?'Kazandın':k+'. sırada bitirdin',B=>{const t=document.createElement('div');t.className='big';t.textContent=tm(player.finT);B.append(t);if(rec){const p=document.createElement('p');p.style.margin=0;p.textContent='Yeni kişisel rekor';B.append(p);}const g=document.createElement('div');g.className='res';race.ord.forEach((c,i)=>{const e=c.finT||player.finT+Math.max(.1,(race.len-c.pr)/46);[i+1,c.name,c.finT?tm(c.finT):'+'+(e-player.finT).toFixed(1).replace('.',',')+' sn'].forEach(x=>{const s=document.createElement('span');s.textContent=x;if(c===player)s.className='me';g.append(s);});});B.append(g);},[['Tekrar yarış',()=>start('race',race.o)],['Menü',toMenu]]);},2600);}
function driftLogic(dt){const d=drift,v=player;if(d.done)return;const sp=Math.hypot(v.v[0],v.v[2]),b=Math.abs(v.beta);const on=v.grounded>2&&v.onRoad&&sp>6&&b>.2&&b<1.7&&v.speed>-2;if(on){d.chain+=b*Math.min(sp,45)*dt*14*d.mul;d.ct=1.1;d.dur=(d.dur||0)+dt;d.mul=Math.min(5,1+Math.floor(d.dur/2.5)*.5);if(Math.sign(v.beta)!==d.sg){if(d.sg)d.dur+=1.2;d.sg=Math.sign(v.beta);}}
  else if(d.chain>0){d.ct-=dt;if(!v.onRoad&&sp>4)d.ct-=dt*1.5;if(d.ct<=0){d.pts+=Math.round(d.chain);d.best=Math.max(d.best,d.chain);info('+'+Math.round(d.chain).toLocaleString('tr'),1.2);snd.beep(880,.12,.12);d.chain=0;d.mul=1;d.dur=0;d.sg=0;}}
  txt('dpt',Math.round(d.pts).toLocaleString('tr'));const lim=d.dz==='plaza'?`${Math.ceil(Math.max(0,d.t))} sn`:`${Math.max(0,((W.roads[1].n-30-(v.near.ri===1?v.near.i:0))*2/1000)).toFixed(1).replace('.',',')} km kaldı`;txt('dinfo',d.chain>0?`${Math.round(b*57.3)}°  +${Math.round(d.chain).toLocaleString('tr')}  ×${d.mul.toFixed(1).replace('.',',')}`:lim);
  if(d.dz==='pass'&&v.near.road&&v.near.ri===1&&v.near.i>W.roads[1].n-31)endDrift();}
function endDrift(){const d=drift;d.pts+=Math.round(d.chain);d.best=Math.max(d.best,d.chain);d.chain=0;d.done=true;const b=store.get(bk(),{}),rec=d.pts>(b[d.dz]||0);if(rec){b[d.dz]=d.pts;store.set(bk(),b);}const T=d.dz==='pass'?[10000,20000,35000].map(t=>W.track?t/4:t):[5000,12000,24000];const m=d.pts>=T[2]?'Altın madalya':d.pts>=T[1]?'Gümüş madalya':d.pts>=T[0]?'Bronz madalya':'Bronz için '+Math.round(T[0]).toLocaleString('tr')+' puan gerekiyor';setTimeout(()=>{if(!drift?.done||state!=='play')return;state='pause';snd.mute(true);panel('Drift bitti',B=>{const t=document.createElement('div');t.className='big';t.textContent=d.pts.toLocaleString('tr');const p=document.createElement('p');p.style.margin=0;p.textContent=`${m}${rec?' · yeni rekor':''}. En iyi seri ${Math.round(d.best).toLocaleString('tr')}.`;B.append(t,p);},[['Tekrar dene',()=>start('drift',{dz:d.dz})],['Menü',toMenu]]);},1600);}

// ---------- kamera
let camSnap=true,cy=0,cp=0,fov=60,menuT=0,roll=0,cdist=5.4;const cq=new THREE.Quaternion(),e0=new THREE.Euler(),vA=new V3(),vB=new V3();
// kaput ve kokpit gözü (gövdeye göre)
const EYE={formula:[[0,.70,-.36],[0,.42,.06]],c1:[[0,0.61,1.45],[.43,0.61,.27]],c2:[[0,0.67,1.02],[.40,0.64,.02]],c4:[[0,0.60,1.30],[.37,0.62,-.42]],c6:[[0,0.57,1.80],[.27,0.61,.42]],c7:[[0,0.57,1.68],[.36,0.61,.30]],c8:[[0,0.65,1.15],[-.35,0.64,.18]]};
function updateCam(dt,snapNow){const v=player,p=v.rp,g=v.cv.g;
  if(state==='menu'||mode==='menu'){menuT+=dt;const a=2.45+.62+Math.sin(menuT*.13)*.5,d=v.s.f1?6.7:5.9;vA.set(p[0]+Math.sin(a)*d,p[1]+(v.s.f1?1.0:.62)+Math.sin(menuT*.09)*.22,p[2]+Math.cos(a)*d);cam.position.copy(vA);vB.set(p[0],p[1]-(v.s.f1?.95:v.s.body==='c8'?.75:.8),p[2]);cam.lookAt(vB);cam.translateX(-1.15);cam.fov=vw/vh>1.6?42:50;cam.updateProjectionMatrix();return;}
  const sp=Math.hypot(v.v[0],v.v[2]);shake=Math.max(0,shake-dt*2.4);const sh=(shake*.12+smooth(45,95,sp)*.012+(v.onRoad?0:smooth(5,30,sp)*.03));const T=time*37;const nx=(Math.sin(T*1.1)+Math.sin(T*2.3+1))*.5*sh,ny=(Math.sin(T*1.7+2)+Math.sin(T*2.9))*.5*sh;
  if(cfg.cam>=2){const hood=cfg.cam===2;vA.set(...EYE[v.s.body][hood?0:1]);vA.applyQuaternion(g.quaternion).add(g.position);cam.position.copy(vA);cam.position.y+=ny*.4;const look=v.beta*-0;vB.set(0,hood?.1:-.4,12).applyQuaternion(g.quaternion).add(g.position);cam.up.set(0,1,0).applyQuaternion(g.quaternion).lerp(new V3(0,1,0),.4).normalize();cam.lookAt(vB);cam.rotateY(clamp(v.beta*.55+v.steer*.25,-.6,.6)*(hood?.6:1));cam.up.set(0,1,0);fov=hood?64:62;cam.fov=fov+smooth(20,90,sp)*10;cam.near=.06;cam.updateProjectionMatrix();return;}
  const near=cfg.cam===1;const mv=sp>4&&v.speed>0?Math.atan2(v.v[0],v.v[2]):v.yaw;let ty=v.yaw+clamp(angDiff(mv,v.yaw),-1.1,1.1)*.62*smooth(4,12,sp);if(v.reverse&&v.speed<-2)ty=v.yaw;const f=Math.hypot(v.R[2],v.R[8]),pt=Math.atan2(v.R[5],f);
  if(camSnap||snapNow){cy=ty;cp=pt;camSnap=false;post.first=true;cdist=near?4.5:5.7;}cy+=angDiff(ty,cy)*(1-Math.exp(-dt*(5.2+sp*.05)));cp=damp(cp,pt,4,dt);const D=(near?4.35:5.55)+(v.s.f1?.6:0)+smooth(0,80,sp)*.55-clamp(v.ax*.022,-.35,.35)*-1;cdist=damp(cdist,D,5,dt);const h=near?1.02:1.38;const cpp=Math.cos(cp);
  vA.set(p[0]-Math.sin(cy)*cdist*cpp,p[1]-Math.sin(cp)*cdist+h,p[2]-Math.cos(cy)*cdist*cpp);const gy=W.surface(vA.x,vA.z,camQ).y+.38;if(vA.y<gy)vA.y=gy;cam.position.copy(vA);cam.position.x+=nx;cam.position.y+=ny;vB.set(p[0]+Math.sin(cy)*3.4,p[1]+(near?.46:.52)+Math.sin(cp)*3.4,p[2]+Math.cos(cy)*3.4);cam.lookAt(vB);roll=damp(roll,clamp(v.ay*.0022,-.03,.03),4,dt);cam.rotateZ(roll);fov=damp(fov,(near?60:57)+smooth(12,90,sp)*19,3,dt);cam.fov=fov;cam.near=.12;cam.updateProjectionMatrix();}
const camQ={},HF=2048;

// ---------- mini harita
let mapC,mctx;function buildMap(){const S=1024;mapC=document.createElement('canvas');mapC.width=mapC.height=S;const c=mapC.getContext('2d'),im=c.createImageData(S,S),H=W.H,T=U.uT1.value.image.data,bio=cfg.map;const G={ada:[84,112,62],kanyon:[196,132,84],kar:[206,214,226],sehir:[96,104,100]}[bio]||[84,118,62],RK={ada:[134,124,112],kanyon:[158,82,50],kar:[120,128,142],sehir:[126,120,112]}[bio]||[134,124,112];
  for(let i=0;i<S*S;i++){const h=H[i],n=H[Math.min(i+1025,S*S-1)],s=clamp(.88+(h-n)*.055,.5,1.32),dx=T[i*4]-128,dz=T[i*4+1]-128,st=smooth(38,70,Math.hypot(dx,dz)),f=T[i*4+3]/255*(bio==='kanyon'?0:.42);let k;if(h<0&&bio!=='kanyon'){const d=clamp(-h/16,0,1);k=[lerp(64,22,d),lerp(134,78,d),lerp(150,104,d)];}else{const e=h<3&&bio==='ada'?[214,194,142]:G;k=e.map((v,j)=>lerp(lerp(v,[42,74,40][j],f),RK[j],st)*s);}im.data.set([...k,255],i*4);}c.putImageData(im,0,0);
  c.fillStyle=bio==='sehir'?'#c9c4b8':'#8c4a34';for(const h of W.houses){c.save();c.translate((h[0]+2048)/4,(h[1]+2048)/4);c.rotate(-h[2]);c.fillRect(-h[3]/4,-h[4]/4,h[3]/2,h[4]/2);c.restore();}
  c.lineJoin='round';for(const [w,col] of[[9,'#10161b'],[5,'#fbf6ec']])W.roads.forEach((r,ri)=>{c.beginPath();for(let i=0;i<r.n;i+=3)c.lineTo((r.x[i]+2048)/4,(r.z[i]+2048)/4);if(r.closed)c.closePath();c.lineWidth=w;c.strokeStyle=ri&&w<9?'#ffc98f':col;c.stroke();});c.fillStyle='#fbf6ec';c.fillRect((PLAZA.x-PLAZA.hx+2048)/4,(PLAZA.z-PLAZA.hz+2048)/4,PLAZA.hx/2,PLAZA.hz/2);mctx=$('map').getContext('2d');}
function drawMap(){const c=mctx,S=300,v=player,z=race||drift?2.1:1.75;c.setTransform(1,0,0,1,0,0);c.clearRect(0,0,S,S);c.save();c.beginPath();c.arc(S/2,S/2,S/2,0,7);c.clip();c.fillStyle='#144a5c';c.fillRect(0,0,S,S);const a=cy;c.translate(S/2,S*.62);c.rotate(a+Math.PI);c.scale(z,z);const px=(v.p[0]+2048)/4,pz=(v.p[2]+2048)/4;c.drawImage(mapC,-px,-pz);const dot=(x,y,r,f)=>{c.beginPath();c.arc((x+2048)/4-px,(y+2048)/4-pz,r/z,0,7);c.fillStyle=f;c.fill();c.lineWidth=2/z;c.strokeStyle='#10161b';c.stroke();};if(mode==='free')for(const t of traps.s||[]){const r=W.roads[t.ri];dot(r.x[t.i],r.z[t.i],8,'#ffd36b');}if(race){const r=race.r,i=race.ri?r.n-30:race.si;dot(r.x[i],r.z[i],11,'#fff');}for(const o of cars)if(o!==v)dot(o.p[0],o.p[2],8,race?'#e0402b':'#9fc0c8');c.restore();c.save();c.translate(S/2,S*.62);c.rotate(-angDiff(v.yaw,a));c.beginPath();c.moveTo(0,-17);c.lineTo(12,13);c.lineTo(0,6);c.lineTo(-12,13);c.closePath();c.fillStyle='#ff7a2e';c.fill();c.lineWidth=3;c.strokeStyle='#10161b';c.stroke();c.restore();}

// ---------- kare
let last=0,fcount=0,stats={},hudN=0;const I4=new THREE.Matrix4();
let glassH=false;
function frame(dt){if(state==='play'){const n=Math.max(1,Math.ceil(dt/.0168));for(let i=0;i<n;i++)sim(dt/n);}else if(state==='menu'){player.step(dt);player.hits.length=0;}
  U.uTime.value=(U.uTime.value+dt)%3600;
  for(const c of cars){const a=c.acc;c.rp[0]=c.p[0]+c.v[0]*a;c.rp[1]=c.p[1]+c.v[1]*a;c.rp[2]=c.p[2]+c.v[2]*a;}
  updateCam(dt);cam.updateMatrixWorld();cam.matrixWorldInverse.copy(cam.matrixWorld).invert();
  const top=q.lods[0],mid=q.lods.includes('mid')?'mid':'low';for(const c of cars){const d=cam.position.distanceTo(vA.set(...c.rp));const lod=c===player?(tier>1&&mode!=='menu'?mid:top):d<16&&cfg.q==='ultra'?'hi':d<26?mid:'low';syncCar(c.cv,c,lod,c.brk>.05&&!c.reverse||c.inp.hand>0&&c===player);const vis=c===player||d<900;c.cv.g.visible=vis;const b=c.blob;b.visible=vis&&d<140;if(b.visible){const s=W.surface(c.rp[0],c.rp[2],camQ),h=c.p[1]-c.cg-s.y;b.position.set(c.rp[0],s.y+.018,c.rp[2]);b.quaternion.copy(c.cv.g.quaternion);b.visible=h<.6;}}
  {const ck=cfg.cam===3&&mode!=='menu',e=ck?({d:.2,g:.16,r:.09,n:.012})[cfg.tod]:0;for(const m of fac.inner||[])m.emissiveIntensity=e;if(player.cv.uIn)player.cv.uIn.value=ck?1:0;if(ck!==glassH){glassH=ck;player.cv.g.traverse(o=>{if(/^Glass$|^Helmet/.test(o.material?.name))o.visible=!ck;});}}
  // oyuncu kokpitteyken gövde camı görünümü bozmasın
  const p=player,S=U.uSun.value;const fwd=mode==='menu'?0:q.shR*.55;vB.set(p.rp[0]+Math.sin(cy)*fwd,p.rp[1],p.rp[2]+Math.cos(cy)*fwd);const tx=q.shR*2/shMap();const r1=vA.crossVectors(new V3(0,1,0),S).normalize().clone(),u1=new V3().crossVectors(S,r1);const a=Math.round(vB.dot(r1)/tx)*tx,b=Math.round(vB.dot(u1)/tx)*tx,d=vB.dot(S);vB.set(0,0,0).addScaledVector(r1,a).addScaledVector(u1,b).addScaledVector(S,d);sun.target.position.copy(vB);sun.position.copy(vB).addScaledVector(S,200);sun.target.updateMatrixWorld();U.uShC.value.copy(vB);
  const vs=scn.vis(p.p[0],p.p[2]);fac.treeD.value=damp(fac.treeD.value,clamp(.25+(1-vs[3])*2+(1-vs[1])*.8,0,1),2,dt);
  {const t=TOD[cfg.tod],ct=cfg.map==='sehir',e=t.exp*(cfg.tod==='d'||cfg.tod==='g'?lerp(1.75,1,vs[0])*lerp(ct?1.75:1.22,1,vs[1]):ct&&cfg.tod==='n'?.72:1);const ex=post.fin.uniforms.exp_;ex.value=camSnap||mode==='menu'||!ex.i?e:damp(ex.value,e,1.6,dt);ex.i=1;}
  if(spot.visible){vA.set(0,.12,2.1).applyQuaternion(p.cv.g.quaternion).add(p.cv.g.position);spot.position.copy(vA);vA.set(0,-1.1,24).applyQuaternion(p.cv.g.quaternion).add(p.cv.g.position);spot.target.position.copy(vA);spot.target.updateMatrixWorld();}
  fx.rv.value.set(...p.v);if(state!=='pause')fx.update(dt,cam);scn.update(cam,vB);
  const u=post.fin.uniforms,ck=cfg.cam>=2&&mode!=='menu';u.time.value=U.uTime.value%100;u.mb.value=state==='play'?clamp(.007/Math.max(dt,.008),.15,.6):0;u.drops.value=U.uWet.value*(cfg.cam>=2?1:.55);u.hit.value=0;
  p.cv.g.updateMatrixWorld();I4.copy(p.cv.g.matrixWorld).invert();R.shadowMap.needsUpdate=mode==='menu'||++shN%TIER[tier].sh===0;
  stats=post.render(scene,cam,I4,p.cv.g.matrixWorld,ck);fx.after();}
let shN=0;const TX=new Map(),txt=(i,v)=>{v=String(v);if(TX.get(i)!==v){TX.set(i,v);$(i).textContent=v;}};
function hud(dt){const v=player;const k=Math.abs(v.speed)*3.6;txt('kmh',k.toFixed(0));txt('gear',v.reverse?'R':k<1&&v.thr<.05?'N':'D'+v.gear);const x=clamp(v.rpm/v.s.red,0,1.02);const xr=Math.round(x*120);if(xr!==hud.x){hud.x=xr;$('rpm').style.strokeDasharray=xr/1.2+' 200';$('rpm').style.stroke=x>.93?'#ff5a3c':'';}txt('aids',(v.assist.tcs>0&&v.tc<.8?'TCS':'')+(v.escOn?' ESC':'')+(v.brk>.2&&v.wheels.some(w=>w.ab<.8)?' ABS':''));if(++hudN%3===0)drawMap();}
function loop(t){requestAnimationFrame(loop);if(mapBusy){last=t;return;}let dt=(t-last)/1000;if(dt<=0||state!=='pause'&&t-lastR<(lock30()?33.3:16.6)-4)return;lastR=last=t;const raw=dt;dt=Math.min(dt,.066);if(state==='pause'&&++fcount%3)return;frame(dt);if(state==='play')hud(dt);snd.on&&state==='play'&&snd.update(player,dt,U.uWet.value,cfg.cam===3,cars.filter(c=>c!==player),cam);
  if(state!=='pause'&&!mapBusy&&!busyTod&&!document.hidden)adapt(raw);else AD.t=AD.n=0;}
boot().catch(e=>{console.error(e);$('load').style.opacity=1;$('lerr').textContent='Yüklenemedi: '+e.message;});
