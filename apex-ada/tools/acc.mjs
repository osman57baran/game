// TORCS .acc (AC3D) okuyucu: {ad, pos, nor, uv, tex} parçaları; oyun eksenlerine çevirir (z ileri, x sol)
import fs from 'fs';
export function acc(file){const L=fs.readFileSync(file,'latin1').split(/\r?\n/);let i=0;const out=[];
  const obj=(off)=>{const o={name:'',tex:null,loc:[0,0,0],v:[],s:[]};for(;i<L.length;){const l=L[i++].trim(),w=l.split(/\s+/);
      if(w[0]==='name')o.name=l.slice(5).replace(/"/g,'');else if(w[0]==='loc')o.loc=w.slice(1).map(Number);else if(w[0]==='texture'&&!o.tex)o.tex=l.match(/"(.*?)"/)[1];
      else if(w[0]==='numvert'){for(let k=+w[1];k--;)o.v.push(L[i++].trim().split(/\s+/).map(Number));}
      else if(w[0]==='SURF'){const s={f:parseInt(w[1]),r:[]};for(;;){const q=L[i++].trim().split(/\s+/);if(q[0]==='refs'){for(let k=+q[1];k--;)s.r.push(L[i++].trim().split(/\s+/).map(Number));break;}}o.s.push(s);}
      else if(w[0]==='kids'){const n=+w[1],q=o.loc.map((x,k)=>x+off[k]);if(o.v.length)out.push(conv(o,q));for(let k=0;k<n;k++){while(!L[i].startsWith('OBJECT'))i++;i++;obj(q);}return;}}};
  while(!L[i].startsWith('OBJECT'))i++;i++;obj([0,0,0]);return out;}
function conv(o,q){const pos=[],nor=[],uv=[];const e=r=>{const v=o.v[r[0]];pos.push(-(v[2]+q[2]),v[1]+q[1],v[0]+q[0]);nor.push(-(v[5]??0),v[4]??1,v[3]??0);uv.push(r[1]||0,r[2]||0);};
  for(const s of o.s){const r=s.r,t=s.f&15;if(t===4)for(let k=0;k+2<r.length;k++){const a=k&1?[r[k+1],r[k],r[k+2]]:[r[k],r[k+1],r[k+2]];if(a[0][0]===a[1][0]||a[1][0]===a[2][0]||a[0][0]===a[2][0])continue;a.forEach(e);}else for(let k=1;k+1<r.length;k++)[r[0],r[k],r[k+1]].forEach(e);}
  return{name:o.name,tex:o.tex,pos,nor,uv};}
