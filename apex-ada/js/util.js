// Ortak matematik yardımcıları (tarayıcı + node)
export const clamp=(x,a,b)=>x<a?a:x>b?b:x;
export const lerp=(a,b,t)=>a+(b-a)*t;
export const smooth=(a,b,x)=>{x=clamp((x-a)/(b-a),0,1);return x*x*(3-2*x);};
export const sign=x=>x<0?-1:1;
export const damp=(a,b,k,dt)=>b+(a-b)*Math.exp(-k*dt);
export const angDiff=(a,b)=>{let d=a-b;while(d>Math.PI)d-=2*Math.PI;while(d<-Math.PI)d+=2*Math.PI;return d;};
export function rng(seed){let s=seed>>>0;return()=>{s=(s+0x6D2B79F5)|0;let t=Math.imul(s^s>>>15,1|s);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296;};}
const h2=(x,y)=>{let h=Math.imul(x,374761393)+Math.imul(y,668265263)|0;h=Math.imul(h^h>>>13,1274126177);return((h^h>>>16)>>>0)/4294967296;};
export function noise(x,y){const i=Math.floor(x),j=Math.floor(y);let u=x-i,v=y-j;u=u*u*u*(u*(u*6-15)+10);v=v*v*v*(v*(v*6-15)+10);
  return lerp(lerp(h2(i,j),h2(i+1,j),u),lerp(h2(i,j+1),h2(i+1,j+1),u),v)*2-1;}
export function fbm(x,y,o=5,g=.5){let s=0,a=1,n=0;for(let i=0;i<o;i++){s+=a*noise(x,y);n+=a;a*=g;const t=x*.8-y*.6;y=(x*.6+y*.8)*2.03+17.3;x=t*2.03+5.1;}return s/n;}
export function ridged(x,y,o=6){let s=0,a=1,n=0,w=1;for(let i=0;i<o;i++){let r=1-Math.abs(noise(x,y));r*=r*w;w=clamp(r*1.6,0,1);s+=a*r;n+=a;a*=.5;const t=x*.8-y*.6;y=(x*.6+y*.8)*2.07+7.7;x=t*2.07+3.3;}return s/n;}
