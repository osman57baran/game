// Kontrol yerleşimi: her parça taşınabilir, boyutlanabilir; düzen ekran oranından bağımsız saklanır
import {clamp} from './util.js';
const $=i=>document.getElementById(i);
export const ITEMS={wheel:['Direksiyon',1],track:['Sürgü',1],'b-l':['Sol ok',1],'b-r':['Sağ ok',1],'b-gas':['Gaz',1],'b-brk':['Fren',1],'b-hand':['El freni',1],'b-rew':['Geri sar'],'b-cam':['Kamera'],'b-pause':['Duraklat'],speed:['Hız göstergesi'],map:['Harita']};
const BASE={speed:'translateX(-50%) '},MIN=.5,MAX=2.2;
export class Layout{
  constructor(size,rotated){this.size=size;this.rotated=rotated;this.L={items:{},all:1,op:1};this.editing=false;this.sel=null;
    const hud=$('hud'),P=new Map();const pick=e=>{const el=e.target.closest(Object.keys(ITEMS).map(i=>'#'+i).join());return el?.id;};
    const xy=e=>this.rotated()?[e.clientY,-e.clientX]:[e.clientX,e.clientY];let g=null;
    const grab=()=>{const v=[...P.values()];if(!this.sel||!v.length){g=null;return;}const c=this.box(this.sel);g={x:c.x,y:c.y,s:c.s,p:v.map(a=>[...a])};};
    const tool=e=>e.target.closest('#edit');
    hud.addEventListener('pointerdown',e=>{if(!this.editing||tool(e))return;e.preventDefault();e.stopPropagation();if(!P.size)this.select(pick(e)||null);if(P.size<2){P.set(e.pointerId,xy(e));try{hud.setPointerCapture(e.pointerId);}catch{}}grab();},true);
    hud.addEventListener('pointermove',e=>{if(!this.editing||!P.has(e.pointerId))return;P.set(e.pointerId,xy(e));if(!g)return;const v=[...P.values()];const mid=a=>a.length>1?[(a[0][0]+a[1][0])/2,(a[0][1]+a[1][1])/2]:a[0],m=mid(v),m0=mid(g.p);let s=g.s;if(v.length>1)s=clamp(g.s*Math.hypot(v[0][0]-v[1][0],v[0][1]-v[1][1])/Math.max(20,Math.hypot(g.p[0][0]-g.p[1][0],g.p[0][1]-g.p[1][1])),MIN,MAX);
      this.put(this.sel,g.x+m[0]-m0[0],g.y+m[1]-m0[1],s);$('edit').classList.add('drag');this.bar();});
    const up=e=>{if(!P.delete(e.pointerId))return;$('edit').classList.remove('drag');grab();};for(const n of['pointerup','pointercancel','lostpointercapture'])hud.addEventListener(n,up);
    hud.addEventListener('click',e=>{if(this.editing&&!tool(e)){e.preventDefault();e.stopPropagation();}},true);
    $('e-size').oninput=e=>{const v=+e.target.value/100;if(this.sel){const b=this.box(this.sel);this.put(this.sel,b.x,b.y,v);}else this.scaleAll(v);this.bar();};
    $('e-op').oninput=e=>{this.L.op=+e.target.value/100;this.apply();this.bar();};
    $('e-mir').onclick=()=>{const[w]=this.size();const B=this.vis().filter(i=>ITEMS[i][1]).map(i=>[i,this.box(i)]);for(const[i,b]of B)this.put(i,w-b.x,b.y,b.s);const l=this.L.items['b-l'],r=this.L.items['b-r'];if(l&&r&&l.x>r.x){[l.x,r.x]=[r.x,l.x];[l.y,r.y]=[r.y,l.y];}this.apply();};
    $('e-res').onclick=()=>{this.L={items:{},all:1,op:1};this.select(null);this.apply();};
    $('e-ok').onclick=()=>this.done();}
  load(l){if(l&&typeof l==='object'&&l.items)this.L={items:{...l.items},all:+l.all||1,op:+l.op||1};}
  vis(){return Object.keys(ITEMS).filter(i=>$(i).offsetWidth>0);}
  // dönüşümden bağımsız varsayılan merkez
  def(i){const e=$(i);let x=0,y=0,o=e;while(o&&o.id!=='hud'){x+=o.offsetLeft;y+=o.offsetTop;o=o.offsetParent;}return{x:x+(BASE[i]?0:e.offsetWidth/2),y:y+e.offsetHeight/2,w:e.offsetWidth,h:e.offsetHeight};}
  box(i){const d=this.def(i),o=this.L.items[i],[w,h]=this.size();const s=o?.s||1;let x=o?o.x*w:d.x,y=o?o.y*h:d.y;const mx=Math.min(d.w*s/2,w/2),my=Math.min(d.h*s/2,h/2);return{x:clamp(x,mx,w-mx),y:clamp(y,my,h-my),s,d};}
  put(i,x,y,s){const[w,h]=this.size();this.L.items[i]={x:x/w,y:y/h,s};const b=this.box(i);this.L.items[i]={x:+(b.x/w).toFixed(4),y:+(b.y/h).toFixed(4),s:+s.toFixed(3)};this.one(i);}
  scaleAll(v){const[w,h]=this.size(),k=v/this.L.all;this.L.all=v;const B=this.vis().filter(i=>ITEMS[i][1]).map(i=>[i,this.box(i)]);for(const[i,b]of B){const cx=b.x>w/2?w:0;this.put(i,cx+(b.x-cx)*k,h+(b.y-h)*k,clamp(b.s*k,.4,2.6));}}
  one(i){const e=$(i);if(!e.offsetWidth)return;const o=this.L.items[i];if(i==='track')$('pad').classList.toggle('free',!!o);if(!o)e.style.transform='';else{const b=this.box(i);e.style.transform=`translate(${(b.x-b.d.x).toFixed(1)}px,${(b.y-b.d.y).toFixed(1)}px) ${BASE[i]||''}scale(${b.s})`;}
    if(ITEMS[i][1])e.style.opacity=this.L.op;}
  apply(){for(const i in ITEMS)this.one(i);if(this.editing)this.bar();}
  select(i){this.sel=i;for(const k in ITEMS)$(k).classList.toggle('sel',k===i);this.bar();}
  bar(){if(this.sel){const b=this.box(this.sel),[w,h]=this.size();$('edit').classList.toggle('low',b.y<h*.58&&Math.abs(b.x-w/2)<w*.21+b.d.w*b.s/2);}else $('edit').classList.remove('low');const s=this.sel?this.box(this.sel).s:this.L.all;$('e-name').textContent=this.sel?ITEMS[this.sel][0]:'Tüm kontroller';$('e-size').value=Math.round(s*100);$('e-sv').textContent=Math.round(s*100)+'%';$('e-op').value=Math.round(this.L.op*100);$('e-ov').textContent=Math.round(this.L.op*100)+'%';}
  edit(cb){this.cb=cb;this.editing=true;$('edit').hidden=false;$('hud').classList.add('editing');this.apply();this.select(null);}
  done(){if(!this.editing)return;this.editing=false;$('edit').hidden=true;$('hud').classList.remove('editing');for(const k in ITEMS)$(k).classList.remove('sel');this.cb?.(this.L);}
}
