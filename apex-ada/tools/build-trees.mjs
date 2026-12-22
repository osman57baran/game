import {createRequire} from 'module';import fs from 'fs';import {spawn} from 'child_process';const require=createRequire('/');const {chromium}=require('playwright');
const [,,tmp,out]=process.argv;const sv=spawn('node',['tools/serve.mjs','.','8123']);await new Promise(r=>sv.stdout.once('data',r));
const b=await chromium.launch({args:['--use-gl=angle','--use-angle=swiftshader','--ignore-gpu-blocklist']});const p=await b.newPage();p.on('console',m=>console.log('>',m.text().slice(0,200)));p.on('pageerror',e=>console.log('ERR',e.message));
await p.goto('http://localhost:8123/tools/trees.html');await p.waitForFunction('window.ready');const r=await p.evaluate('run()');await b.close();sv.kill();
const w=(f,d)=>fs.writeFileSync(`${tmp}/${f}`,Buffer.from(d.split(',')[1],'base64'));w('imp_c.png',r.shots[0]);w('imp_n.png',r.shots[1]);w('leaf.png',r.leaf);
const bufs=[];let o=0;const add=a=>{const B=Buffer.from(a.buffer);const pad=(4-B.length%4)%4;const q=[o,a.length];bufs.push(B,Buffer.alloc(pad));o+=B.length+pad;return q;};
const meta=r.lods.map(l=>{const e=g=>({p:add(new Float32Array(g.P)),n:add(new Int8Array(g.N.map(x=>Math.round(x*127)))),u:add(new Float32Array(g.U)),a:add(new Uint8Array(g.O.map(x=>Math.round(Math.min(1,Math.max(0,x))*255)))),i:add(new Uint16Array(g.I))});console.log(l.name,'yaprak üçgen',l.leaf.I.length/3,'gövde',l.bark.I.length/3,'r',l.r.toFixed(1));return{name:l.name,h:l.h,r:l.r,w:l.w,leaf:e(l.leaf),bark:e(l.bark)};});
fs.writeFileSync(out+'/tree_mesh.bin',Buffer.concat(bufs));fs.writeFileSync(out+'/tree_mesh.json',JSON.stringify(meta));
