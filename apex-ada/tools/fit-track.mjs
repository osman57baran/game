// TUMFTM racetrack-database (LGPL-3.0) orta çizgilerini dünya koordinatına oturtur: node tools/fit-track.mjs <tracks klasörü> > tools/tracks.json
// Koşul: x eksenine paralel bir düzlük ve onun -z tarafında paddock için boş alan.
import fs from 'fs';const dir=process.argv[2],out={};
for(const [k,f] of[['spa','Spa'],['monza','Monza'],['silverstone','Silverstone']]){const T=fs.readFileSync(`${dir}/${f}.csv`,'utf8').trim().split('\n').slice(1).map(l=>l.split(',').map(Number));
  const P=T.map(t=>[t[0],-t[1]]),n=P.length; // z = -kuzey: üstten bakışta doğru yön
  const half=T.reduce((s,t)=>s+t[2]+t[3],0)/n/2;const cum=[0];for(let i=1;i<=n;i++)cum.push(cum[i-1]+Math.hypot(P[i%n][0]-P[i-1][0],P[i%n][1]-P[i-1][1]));
  let best=null;for(let i=0;i<n;i++){const a=P[(i-3+n)%n],b=P[(i+3)%n],an=Math.atan2(b[1]-a[1],b[0]-a[0]);
    for(const fl of[0,Math.PI]){const c=Math.cos(-an+fl),s=Math.sin(-an+fl);const Q=P.map(p=>{const x=p[0]-P[i][0],z=p[1]-P[i][1];return[x*c-z*s,x*s+z*c];});
      let ok=true,dev=0;const X=Q.map(q=>q[0]),Z=Q.map(q=>q[1]);const cx=(Math.min(...X)+Math.max(...X))/2,cz=(Math.min(...Z)+Math.max(...Z))/2,mx=Math.max(Math.max(...X)-cx,Math.max(...Z)-cz);
      for(let j=0;j<n;j++){const [x,z]=Q[j];const d=Math.min(Math.abs(cum[j]-cum[i]),cum[n]-Math.abs(cum[j]-cum[i]));if(d<112)dev=Math.max(dev,Math.abs(z));else if(d>150&&Math.abs(x)<118&&z>-146&&z<20)ok=false;}
      if(!ok||dev>3||mx>1700)continue;const cost=Math.min(cum[i],cum[n]-cum[i])+dev*60;if(!best||cost<best.cost)best={cost,i,Q:Q.map(q=>[q[0]-cx,q[1]-cz]),mx,dev,pz:[-cx,-cz-68]};}}
  if(!best){console.error(k,'yer yok');continue;}console.error(k,(cum[n]|0)+' m','yarı genişlik',half.toFixed(2),'paddock',(cum[best.i]|0)+' m','uç',best.mx|0,'sapma',best.dev.toFixed(1),best.pz.map(Math.round));
  out[k]={half:+half.toFixed(2),pad:best.i,len:cum[n]|0,plaza:best.pz.map(Math.round),p:best.Q.map(q=>q.map(v=>+v.toFixed(2)))};}
console.log(JSON.stringify(out));
