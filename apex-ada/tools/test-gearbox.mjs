// Otomatik vites: kuru/ıslak, tam/yarım gaz; hiçbir viteste takılmamalı, avlanmamalı, fren yapınca düşmeli
import fs from 'fs';import {loadWorld} from '../js/world.js';import {Vehicle,SPECS} from '../js/physics.js';
const get=async(f,t)=>{const b=fs.readFileSync(new URL('../'+f,import.meta.url));return t==='json'?JSON.parse(b):b.buffer.slice(b.byteOffset,b.byteOffset+b.length);};
const W=await loadWorld(get),flat=Object.create(W);flat.surface=(x,z,q)=>{q.y=0;q.type=0;q.road=null;return q;};flat.near=(x,z,q)=>{q.road=null;return q;};flat.tgrid=new Map();flat.houses=[];
const dt=1/60;let bad=0;for(const [k,s] of Object.entries(SPECS))for(const wet of[0,1])for(const thr of[1,.5]){const c=new Vehicle(flat,s);c.assist={abs:true,tcs:1,esc:1,steer:.75};c.wet=wet;c.reset(0,0,0,0);c.inp.thr=thr;let g=1,red=0,mr=0,hunt=0,last=-9,ld=0;const sh=[];
  for(let i=0;i<60*22;i++){c.step(dt);if(c.gear<s.gears.length&&c.rpm>s.red*.93){red+=dt;mr=Math.max(mr,red);}else red=0;if(c.gear!==g){const d=c.gear-g;if(d!==ld&&ld&&i/60-last<1.2)hunt++;ld=d;last=i/60;sh.push(`${c.gear}@${(c.speed*3.6).toFixed(0)}`);g=c.gear;}}
  const top=g;c.inp={steer:0,thr:0,brk:1,hand:0};let t=0;while(c.speed>3&&t<15&&!c.reverse){c.step(dt);t+=dt;}const okk=top>=4&&hunt===0&&mr<1.0&&c.gear<=2;if(!okk)bad++;
  console.log((okk?'  ✓ ':'  ✗ ')+`${s.name} ${wet?'ıslak':'kuru '} gaz ${thr}: ${sh.join(' ')} · kırmızıda en uzun ${mr.toFixed(2)}s · gidip gelme ${hunt} · durunca ${c.gear}`);}
console.log(bad?'BAŞARISIZ '+bad:'TÜMÜ GEÇTİ');process.exit(bad?1:0);
