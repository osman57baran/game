// Dokunmatik + klavye + oyun kolu + eğim
import {clamp} from './util.js';
export class Input{
  constructor(ui){this.ui=ui;this.k={};this.steer=0;this.thr=0;this.brk=0;this.hand=0;this.mode='pad';this.sens=1;this.t={l:0,r:0,g:0,b:0,h:0};this.pad=null;this.ev={};this.tilt=0;this.rot=()=>false;this.autoGas=false;
    const D={ArrowLeft:'l',KeyA:'l',ArrowRight:'r',KeyD:'r',ArrowUp:'g',KeyW:'g',ArrowDown:'b',KeyS:'b',Space:'h'};
    addEventListener('keydown',e=>{if(D[e.code]){this.k[D[e.code]]=1;this.touch=false;e.preventDefault();}else if(!e.repeat){const m={KeyC:'cam',KeyR:'reset',KeyB:'rewind',Escape:'pause',KeyP:'pause',KeyQ:'dn',KeyE:'up'}[e.code];if(m)this.fire(m);}});
    addEventListener('keyup',e=>{if(D[e.code])this.k[D[e.code]]=0;});addEventListener('blur',()=>{this.k={};});
    for(const [id,key] of[['b-gas','g'],['b-brk','b'],['b-hand','h'],['b-l','l'],['b-r','r']]){const el=document.getElementById(id);const P=new Set();const up=e=>{P.delete(e.pointerId);if(!P.size){this.t[key]=0;el.classList.remove('on');}};el.addEventListener('pointerdown',e=>{e.preventDefault();P.add(e.pointerId);try{el.setPointerCapture(e.pointerId);}catch{}this.t[key]=1;el.classList.add('on');this.touch=true;});el.addEventListener('pointerup',up);el.addEventListener('pointercancel',up);el.addEventListener('lostpointercapture',up);}
    const pad=document.getElementById('pad'),kn=document.getElementById('knob');const ax=e=>this.rot()?e.clientY:e.clientX;
    pad.addEventListener('pointerdown',e=>{e.preventDefault();if(this.pad)return;try{pad.setPointerCapture(e.pointerId);}catch{}this.pad={id:e.pointerId,x:ax(e),v:0};this.touch=true;kn.classList.add('on');});
    pad.addEventListener('pointermove',e=>{if(this.pad&&this.pad.id===e.pointerId){const R=62/this.sens;let d=ax(e)-this.pad.x;if(Math.abs(d)>R)this.pad.x+=d-Math.sign(d)*R;d=clamp(d,-R,R);this.pad.v=d/R;kn.style.transform=`translate(-50%,-50%) translateX(${this.pad.v*46}px)`;}});
    const pu=e=>{if(this.pad&&this.pad.id===e.pointerId){this.pad=null;kn.style.transform='translate(-50%,-50%)';kn.classList.remove('on');}};pad.addEventListener('pointerup',pu);pad.addEventListener('pointercancel',pu);pad.addEventListener('lostpointercapture',pu);
    // direksiyon: parmak merkez çevresinde döner, bırakınca toplanır
    const wh=document.getElementById('wheel');this.wr=document.getElementById('wrot');this.wa=0;this.wh=null;const an=e=>{const b=wh.getBoundingClientRect(),x=e.clientX-b.left-b.width/2,y=e.clientY-b.top-b.height/2;return[Math.atan2(y,x),Math.hypot(x,y)/b.width];};
    wh.addEventListener('pointerdown',e=>{e.preventDefault();if(this.wh)return;try{wh.setPointerCapture(e.pointerId);}catch{}this.wh={id:e.pointerId,a:an(e)[0]};this.touch=true;wh.classList.add('on');});
    wh.addEventListener('pointermove',e=>{if(this.wh?.id!==e.pointerId)return;const[a,r]=an(e);let d=a-this.wh.a;d-=Math.round(d/(2*Math.PI))*2*Math.PI;this.wh.a=a;if(r>.09)this.wa=clamp(this.wa+d,-this.wmax,this.wmax);});
    const wu=e=>{if(this.wh?.id===e.pointerId){this.wh=null;wh.classList.remove('on');}};for(const n of['pointerup','pointercancel','lostpointercapture'])wh.addEventListener(n,wu);
    addEventListener('deviceorientation',e=>{if(e.beta===null)return;this.hasTilt=true;const a=(screen.orientation?.angle??window.orientation??0);let t=a===90?e.beta:a===270||a===-90?-e.beta:e.gamma;if(this.rot())t=e.beta;this.tilt=clamp(t/24,-1,1);});
    document.addEventListener('contextmenu',e=>e.preventDefault());}
  get wmax(){return 1.9/this.sens;}
  clear(){for(const i in this.t)this.t[i]=0;this.pad=this.wh=null;this.wa=0;for(const i of['b-gas','b-brk','b-hand','b-l','b-r','wheel','knob'])document.getElementById(i).classList.remove('on');document.getElementById('knob').style.transform='translate(-50%,-50%)';}
  on(n,f){this.ev[n]=f;}fire(n){this.ev[n]?.();}
  async enableTilt(){try{if(typeof DeviceOrientationEvent!=='undefined'&&DeviceOrientationEvent.requestPermission)await DeviceOrientationEvent.requestPermission();}catch{}await new Promise(r=>setTimeout(r,700));return!!this.hasTilt;}
  update(dt){const k=this.k,t=this.t;let s=0,g=Math.max(k.g||0,t.g),b=Math.max(k.b||0,t.b),h=Math.max(k.h||0,t.h),an=false;const dg=(k.l||t.l?1:0)-(k.r||t.r?1:0); // sola +
    if(this.mode==='wheel'){if(!this.wh)this.wa*=Math.exp(-dt*9);const v=this.wa/this.wmax;if(!dg&&(this.wh||Math.abs(v)>.01)){s=-Math.sign(v)*Math.pow(Math.abs(v),1.15);an=true;}}
    if(dg)s=dg;else if(this.mode==='pad'&&this.pad){const v=this.pad.v;s=-Math.sign(v)*Math.pow(Math.abs(v),1.25);an=true;}else if(this.mode==='tilt'&&this.hasTilt){const v=Math.abs(this.tilt)<.04?0:this.tilt;s=-Math.sign(v)*Math.pow(Math.abs(v),1.2);an=true;}
    const gp=navigator.getGamepads?.()?.[0];if(gp?.connected){const x=gp.axes[0]||0;if(Math.abs(x)>.09){s=-Math.sign(x)*Math.pow((Math.abs(x)-.09)/.91,1.5);an=true;}g=Math.max(g,gp.buttons[7]?.value||0);b=Math.max(b,gp.buttons[6]?.value||0);h=Math.max(h,gp.buttons[0]?.value||0);const e=(i,n)=>{const p=gp.buttons[i]?.pressed;if(p&&!this['p'+i])this.fire(n);this['p'+i]=p;};e(3,'cam');e(9,'pause');e(1,'rewind');}
    if(this.autoGas&&!b&&!h)g=1;const r=an?16:s===0?6.5:Math.sign(s)!==Math.sign(this.steer)?7.5:3.6;this.steer+=clamp(s-this.steer,-r*dt,r*dt);this.thr=g;this.brk=b;this.hand=h;if(this.mode==='wheel')this.wr.setAttribute('transform',`rotate(${((this.wh?this.wa:-this.steer*this.wmax)*57.296).toFixed(1)})`);}
}
