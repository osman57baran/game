// YZ sürüşünü izler: node tools/trace.mjs <harita> <araç> [beceri] — hız/hedef/kayma/yanal sapma
import fs from 'fs';import {loadWorld} from '../js/world.js';import {Vehicle,SPECS} from '../js/physics.js';import {Line,Driver,F1LINE} from '../js/ai.js';
const [,,map,k,sk="1"]=process.argv;const D=new URL('../',import.meta.url).pathname;
const W=await loadWorld(async(u,t)=>{const b=fs.readFileSync(D+u);return t==='json'?JSON.parse(b):b.buffer.slice(b.byteOffset,b.byteOffset+b.length);},map);
const l=new Line(W,0,SPECS[k].f1?F1LINE:{}),c=new Vehicle(W,SPECS[k]);const r=W.roads[0];c.reset(l.x[8],r.h[8],l.z[8],Math.atan2(r.tx[8],r.tz[8]));c.assist={abs:true,tcs:1,esc:1,steer:.78};c.ai=new Driver(c,l,+sk);
let buf=[],off=0;for(let t=0;t<240;t+=1/60){c.ai.update(1/60,[c]);c.step(1/60);const q=W.near(c.p[0],c.p[2],{});if(!q.road)break;const row=`${t.toFixed(1)}s ${(q.s|0)}m v${(c.speed*3.6)|0}/${(l.v[q.i]*3.6)|0} d${q.d.toFixed(1)}(${l.off[q.i].toFixed(1)}) y${(c.p[1]-q.h).toFixed(2)} b${(c.beta*57.3)|0} st${c.steer.toFixed(2)} thr${c.thr.toFixed(1)} brk${c.brk.toFixed(1)} yer${c.grounded} R${(1/Math.max(1e-4,Math.abs(r.curv[q.i])))|0} rho${c.maxRho.toFixed(2)}`;if((t*60|0)%12===0)buf.push(row);if(q.ad>r.half+.8&&!off){off=t;}if(off&&t>off+.6)break;}
console.log(off?'ÇIKTI':'temiz',buf.slice(-26).join('\n'));
