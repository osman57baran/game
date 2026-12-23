// Çizim çekirdeği: ortak uniformlar, malzeme yaması (sis, güneş görünürlüğü, ortam örtüşmesi), gökyüzü, son işlem.
import * as THREE from 'three';
// değer gürültüsü tablosu: tek doku okumasıyla 4 hash yerine
const NOI=(()=>{const n=256,d=new Uint8Array(n*n);let a=12345;for(let i=0;i<n*n;i++){a=(a*1103515245+12345)&0x7fffffff;d[i]=(a>>>16)&255;}const t=new THREE.DataTexture(d,n,n,THREE.RedFormat,THREE.UnsignedByteType);t.wrapS=t.wrapT=THREE.RepeatWrapping;t.magFilter=t.minFilter=THREE.LinearFilter;t.needsUpdate=true;return t;})();
// 4 örnekli döndürülmüş gölge süzgeci: zamansal birikim yumuşatır (PCFSoft yerine ~6 kat az doku)
{const C=THREE.ShaderChunk;let c=C.shadowmap_pars_fragment;const g=c.indexOf('float getShadow( sampler2D shadowMap'),a=c.indexOf('#if defined( SHADOWMAP_TYPE_PCF )',g),b=c.indexOf('#endif',a);if(g<0||a<0||b<0)console.error('gölge yaması tutmadı');
  c=c.slice(0,a)+`float an=6.2831853*fract(52.9829189*fract(dot(gl_FragCoord.xy+uFrm*5.588238,vec2(.06711056,.00583715))));vec2 rt=vec2(cos(an),sin(an))*shadowRadius/shadowMapSize;
    shadow=(texture2DCompare(shadowMap,shadowCoord.xy+rt*.45,shadowCoord.z)+texture2DCompare(shadowMap,shadowCoord.xy-rt*.8,shadowCoord.z)+texture2DCompare(shadowMap,shadowCoord.xy+vec2(-rt.y,rt.x)*1.05,shadowCoord.z)+texture2DCompare(shadowMap,shadowCoord.xy+vec2(rt.y,-rt.x)*1.3,shadowCoord.z))*.25;
    `+c.slice(b+6);
  C.shadowmap_pars_fragment='#ifndef FRM\n#define FRM\nuniform float uFrm;\n#endif\n'+c;}
export const U={uSun:{value:new THREE.Vector3(0,1,0)},uSunCol:{value:new THREE.Color()},uHor:{value:new THREE.Color()},uAmbUp:{value:new THREE.Color()},uAmbDn:{value:new THREE.Color()},
  uFog:{value:.00022},uTime:{value:0},uWet:{value:0},uNight:{value:0},uVis:{value:null},uShC:{value:new THREE.Vector3()},uHgt:{value:null},uT1:{value:null},uDepth:{value:null},uSky:{value:null},uLamp:{value:new THREE.Color(1,.62,.3)},uWind:{value:.5},uShR:{value:50},uNoi:{value:NOI},uFrm:{value:0},uBio:{value:0},uCloud:{value:0},uDet:{value:1},uTrk:{value:0}};
export const GL_COMMON=`
uniform vec3 uSun,uSunCol,uHor,uAmbUp,uAmbDn,uShC,uLamp;uniform float uFog,uTime,uWet,uNight,uShR,uBio,uCloud,uDet,uTrk;uniform sampler2D uVis,uNoi;
#ifndef FRM
#define FRM
uniform float uFrm;
#endif
varying vec3 vWP;
vec4 gVis;
float h21(vec2 p){p=fract(p*vec2(.1031,.1030));p+=dot(p,p.yx+33.33);return fract((p.x+p.y)*p.x);}
float vn(vec2 p){vec2 i=floor(p),f=p-i;f=f*f*(3.-2.*f);return textureLod(uNoi,(i+f+.5)*.00390625,0.).r;}
float ign(vec2 p){p+=uFrm*5.588238;return fract(52.9829189*fract(dot(p,vec2(.06711056,.00583715))));}
vec3 ambSH(vec3 n){return mix(uAmbDn,uAmbUp,n.y*.5+.5);}
vec4 readVis(vec3 p){vec4 v=texture2D(uVis,(p.xz+2048.)/4096.);float d=distance(p.xz,uShC.xz);v.g=mix(1.,v.g,smoothstep(uShR*.72,uShR*.95,d));if(uCloud>0.){vec2 q=p.xz*.0036+uTime*vec2(.011,.006);float c=vn(q)*.62+vn(q*2.7+9.)*.38;v.r*=mix(1.,smoothstep(.62,.46,c),uCloud);}return v;}
vec3 applyFog(vec3 c,vec3 wp){vec3 d=wp-cameraPosition;float L=length(d);d/=max(L,1e-3);
 float h=max(cameraPosition.y,0.),k=.0085;float dy=d.y*L*k;float ho=exp(-h*k)*(abs(dy)>1e-3?(1.-exp(-dy))/dy:1.);
 float f=1.-exp(-uFog*L*ho);float s=max(dot(d,uSun),0.);vec3 fc=uHor*(.82+.25*s)+uSunCol*(pow(s,10.)*.05+pow(s,80.)*.08)*(1.-uWet*.9);
 return mix(c,fc,clamp(f,0.,1.));}
`;
const LFB=THREE.ShaderChunk.lights_fragment_begin.replace('getDirectionalLightInfo( directionalLight, directLight );','getDirectionalLightInfo( directionalLight, directLight ); directLight.color*=gVis.r*gVis.g;');
if(!LFB.includes('gVis'))console.error('ışık yaması tutmadı');
// o: {vert (pars), vmain (begin_vertex sonrası), world (transformed dünya uzayında), frag (pars), color (map sonrası), normal, rough, emissive, end, lam, noShade, key, uni}
export function patch(m,o={}){
  m.onBeforeCompile=s=>{Object.assign(s.uniforms,U,o.uni||{});
    s.vertexShader='varying vec3 vWP;\n'+(o.vert||'')+'\n'+s.vertexShader;
    if(o.vnormal)s.vertexShader=s.vertexShader.replace('#include <beginnormal_vertex>','#include <beginnormal_vertex>\n'+o.vnormal);
    s.vertexShader=s.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\n'+(o.vmain||''));
    s.vertexShader=s.vertexShader.replace('#include <project_vertex>',`#include <project_vertex>
      {vec4 wp4=vec4(transformed,1.);
      #ifdef USE_INSTANCING
      wp4=instanceMatrix*wp4;
      #endif
      vWP=(modelMatrix*wp4).xyz;}`+(o.vend||''));
    let f=GL_COMMON+(o.frag||'')+'\n'+s.fragmentShader;
    f=f.replace('#include <map_fragment>','gVis=readVis(vWP);\n'+(o.pre||'')+'\n#include <map_fragment>\n'+(o.color||''));
    if(o.rough)f=f.replace('#include <roughnessmap_fragment>','#include <roughnessmap_fragment>\n'+o.rough);
    if(o.normal)f=f.replace('#include <normal_fragment_maps>','#include <normal_fragment_maps>\n'+o.normal);
    if(o.emissive)f=f.replace('#include <emissivemap_fragment>','#include <emissivemap_fragment>\n'+o.emissive);
    f=f.replace('#include <lights_fragment_begin>',LFB+(o.lam?'\n irradiance+=ambSH(inverseTransformDirection(geometryNormal,viewMatrix))*PI;':''));
    if(o.maps)f=f.replace('#include <lights_fragment_maps>','#include <lights_fragment_maps>\n'+o.maps);
    f=f.replace('#include <aomap_fragment>',`#include <aomap_fragment>
      {float gao=mix(.38,1.,gVis.a)${o.aoMul?'*'+o.aoMul:''};reflectedLight.indirectDiffuse*=gao;reflectedLight.indirectSpecular*=mix(gao,1.,.25);
      reflectedLight.indirectDiffuse+=diffuseColor.rgb*uLamp*gVis.b*uNight*${o.lampMul||'1.6'}*mix(.28,1.,clamp(inverseTransformDirection(normal,viewMatrix).y*1.1,0.,1.));}`);
    f=f.replace('#include <fog_fragment>',(o.end||'')+(o.noFog?'':'gl_FragColor.rgb=applyFog(gl_FragColor.rgb,vWP);'));
    s.fragmentShader=f;m.userData.sh=s;};
  m.customProgramCacheKey=()=>o.key||m.uuid;m.fog=false;return m;}
export function shaderMat(o){return new THREE.ShaderMaterial({...o,uniforms:{...U,...(o.uniforms||{})},fragmentShader:GL_COMMON+o.fragmentShader});}

export class Sky{
  constructor(r,scene){this.r=r;this.pm=new THREE.PMREMGenerator(r);this.scene=scene;
    this.mat=new THREE.ShaderMaterial({side:THREE.BackSide,depthWrite:false,uniforms:{...U,uDisk:{value:1},uEnv:{value:0},uGr:{value:new THREE.Color()}},
      vertexShader:'varying vec3 d;void main(){d=position;vec4 p=projectionMatrix*mat4(mat3(viewMatrix))*vec4(position,1.);gl_Position=p.xyww;}',
      fragmentShader:`uniform sampler2D uSky;uniform vec3 uSun,uSunCol,uGr,uHor;uniform float uDisk,uEnv,uTime,uWet;varying vec3 d;
      float hh(vec2 p){p=fract(p*vec2(.1031,.1030));p+=dot(p,p.yx+33.33);return fract((p.x+p.y)*p.x);}
      vec3 sky(vec3 n){float th=asin(clamp(n.y,0.,1.));float t=sqrt(th/1.5707963);vec2 uv=vec2(atan(n.x,n.z)/6.2831853+.5,clamp(t,.002,.998));
        vec2 gx=dFdx(uv),gy=dFdy(uv);if(abs(gx.x)>.5)gx.x=0.;if(abs(gy.x)>.5)gy.x=0.;vec3 c=textureGrad(uSky,uv,gx,gy).rgb;c+=(hh(gl_FragCoord.xy)-.5)/255.;return c*c*4.;}
      void main(){vec3 n=normalize(d);vec3 c=sky(n);float s=dot(n,uSun);
        if(uEnv>.5){float a=atan(n.x,n.z);float tr=.05+.07*abs(sin(a*9.+sin(a*23.)*1.3))+.035*abs(sin(a*41.));vec3 g=uGr*(.55+.6*smoothstep(-.02,-.7,n.y));vec3 tc=uGr*vec3(.5,.62,.3);c=mix(tc,c,smoothstep(tr-.02,tr+.02,n.y));c=mix(c,g,smoothstep(0.,-.03,n.y));}
        else{c=mix(c,uHor,smoothstep(.0,-.05,n.y));c+=uSunCol*uDisk*(smoothstep(.99985,.99993,s)*22.+pow(max(s,0.),1800.)*.7+pow(max(s,0.),160.)*.05);}
        gl_FragColor=vec4(c,1.);}`});
    this.dome=new THREE.Mesh(new THREE.SphereGeometry(1,48,32),this.mat);this.dome.frustumCulled=false;this.dome.renderOrder=5;scene.add(this.dome);}
  setEnv(grd){const s=new THREE.Scene();const m=this.mat.clone();m.uniforms={...this.mat.uniforms,uEnv:{value:1},uGr:{value:grd}};m.depthTest=false;const d=new THREE.Mesh(new THREE.SphereGeometry(10,48,32),m);s.add(d);
    const rt=this.pm.fromScene(s,0,.1,100,{size:256});if(this.rt)this.rt.dispose();this.rt=rt;this.scene.environment=rt.texture;d.geometry.dispose();m.dispose();}
}

const FSQ='varying vec2 v;void main(){v=uv;gl_Position=vec4(position.xy,0.,1.);}';
const UNP='vec3 unp(vec3 c){return c/max(1.-max(c.r,max(c.g,c.b)),.012);}';
// Zamansal yeniden kurulum: sahne düşük çözünürlükte, her karede kaydırılarak çizilir; önceki kareler ekran çözünürlüğünde birikir.
export class Post{
  constructor(r){this.r=r;this.cam=new THREE.OrthographicCamera(-1,1,1,-1,0,1);this.q=new THREE.Mesh(new THREE.PlaneGeometry(2,2));this.q.frustumCulled=false;this.sc=new THREE.Scene();this.sc.add(this.q);
    const V2=()=>new THREE.Vector2(),M4=()=>new THREE.Matrix4();
    const M=(u,f)=>new THREE.ShaderMaterial({depthTest:false,depthWrite:false,uniforms:u,vertexShader:FSQ,fragmentShader:'varying vec2 v;'+f});
    this.taa=M({t:{value:null},d:{value:null},h:{value:null},lo:{value:V2()},out_:{value:V2()},jit:{value:V2()},iVP:{value:M4()},pVP:{value:M4()},carM:{value:M4()},carI:{value:M4()},cam:{value:new THREE.Vector3()},rst:{value:1},ck:{value:0}},`
      uniform sampler2D t,h;uniform highp sampler2D d;uniform vec2 lo,jit,out_;uniform mat4 iVP,pVP,carM,carI;uniform vec3 cam;uniform float rst,ck;
      vec3 pk(vec3 c){c=min(max(c,0.),vec3(60.));c/=1.+max(c.r,max(c.g,c.b));return vec3(c.r*.25+c.g*.5+c.b*.25,c.r*.5-c.b*.5,-c.r*.25+c.g*.5-c.b*.25);}
      vec3 yc(vec3 c){return vec3(c.r*.25+c.g*.5+c.b*.25,c.r*.5-c.b*.5,-c.r*.25+c.g*.5-c.b*.25);}
      vec3 rg(vec3 c){float a=c.x-c.z;return vec3(a+c.y,c.x+c.z,a-c.y);}
      vec3 hist(vec2 uv){vec2 p=uv*out_,c=floor(p-.5)+.5,f=p-c;vec2 w0=f*(-.5+f*(1.-.5*f)),w1=1.+f*f*(-2.5+1.5*f),w2=f*(.5+f*(2.-1.5*f)),w3=f*f*(-.5+.5*f),w=w1+w2;vec2 a=(c-1.)/out_,b=(c+w2/w)/out_,e=(c+2.)/out_;
        vec4 s=vec4(texture2D(h,vec2(b.x,a.y)).rgb,1.)*w.x*w0.y+vec4(texture2D(h,vec2(a.x,b.y)).rgb,1.)*w0.x*w.y+vec4(texture2D(h,b).rgb,1.)*w.x*w.y+vec4(texture2D(h,vec2(e.x,b.y)).rgb,1.)*w3.x*w.y+vec4(texture2D(h,vec2(b.x,e.y)).rgb,1.)*w.x*w3.y;return max(s.rgb/s.a,0.);}
      void main(){vec2 q=v*lo+jit;ivec2 mx=ivec2(lo)-1,c=clamp(ivec2(floor(q)),ivec2(0),mx);vec3 s=vec3(0.),m=vec3(0.),m2=vec3(0.);float ws=0.,wc=0.,zc=1.;ivec2 zp=c;
        for(int i=0;i<5;i++){ivec2 k=clamp(c+(i==0?ivec2(0):i==1?ivec2(1,0):i==2?ivec2(-1,0):i==3?ivec2(0,1):ivec2(0,-1)),ivec2(0),mx);vec3 x=pk(texelFetch(t,k,0).rgb);vec2 e=vec2(k)+.5-q;float w=exp(-2.3*dot(e,e));s+=x*w;ws+=w;wc=max(wc,w);m+=x;m2+=x*x;float z=texelFetch(d,k,0).r;if(z<zc){zc=z;zp=k;}}
        s/=ws;m/=5.;vec3 sd=sqrt(max(m2/5.-m*m,0.));
        vec2 us=(vec2(zp)+.5-jit)/lo;vec4 wp=iVP*vec4(us*2.-1.,zc*2.-1.,1.);vec3 P=wp.xyz/wp.w,L=(carI*vec4(P,1.)).xyz;
        bool car=ck>.5?distance(P,cam)<1.9:abs(L.x)<1.25&&L.y>-.36&&L.y<1.1&&abs(L.z)<2.6;
        vec4 pp=pVP*vec4(car?(carM*vec4(P,1.)).xyz:P,1.);vec2 ve=us-(pp.xy/pp.w*.5+.5),hu=v-ve;
        vec3 o=s;if(rst<.5&&pp.w>0.&&all(greaterThan(hu,vec2(0.)))&&all(lessThan(hu,vec2(1.)))){vec3 H=yc(hist(hu));float sp=length(ve*out_);float g=mix(1.6,1.,clamp(sp*.05,0.,1.));vec3 u=(H-m)/max(sd*g,vec3(1e-4));float k=max(abs(u.x),max(abs(u.y),abs(u.z)));if(k>1.)H=m+(H-m)/k;
          float a=clamp((.05+.15*wc)*(1.+min(sp*.06,1.2))+(car?.12*wc:0.),.05,.42);o=mix(H,s,a);}
        gl_FragColor=vec4(max(rg(o),0.),car?1.:0.);}`);
    this.down=M({t:{value:null},px:{value:V2()},first:{value:0}},`uniform sampler2D t;uniform vec2 px;uniform float first;${UNP}
      vec3 s(vec2 o){vec3 c=texture2D(t,v+o*px).rgb;if(first>.5){c=min(unp(c),vec3(40.));float l=max(c.r,max(c.g,c.b));c*=smoothstep(.9,2.6,l);c/=1.+l*.12;}return c;}
      void main(){vec3 c=s(vec2(0))*.25;c+=(s(vec2(-1,-1))+s(vec2(1,-1))+s(vec2(-1,1))+s(vec2(1,1)))*.125;c+=(s(vec2(-2,0))+s(vec2(2,0))+s(vec2(0,-2))+s(vec2(0,2)))*.0625;gl_FragColor=vec4(c,1.);}`);
    this.up=M({t:{value:null},b:{value:null},px:{value:V2()}},`uniform sampler2D t,b;uniform vec2 px;void main(){vec3 c=texture2D(t,v).rgb*.25;c+=(texture2D(t,v+px*vec2(1,0)).rgb+texture2D(t,v-px*vec2(1,0)).rgb+texture2D(t,v+px*vec2(0,1)).rgb+texture2D(t,v-px*vec2(0,1)).rgb)*.125;c+=(texture2D(t,v+px).rgb+texture2D(t,v-px).rgb+texture2D(t,v+px*vec2(1,-1)).rgb+texture2D(t,v+px*vec2(-1,1)).rgb)*.0625;gl_FragColor=vec4(c*.82+texture2D(b,v).rgb,1.);}`);
    this.fin=M({t:{value:null},d:{value:null},raw:{value:null},b:{value:null},px:{value:V2()},lk:{value:V2()},lj:{value:V2()},lm:{value:V2()},exp_:{value:1},bl:{value:.07},iVP:{value:M4()},pVP:{value:M4()},VP:{value:M4()},cam:{value:new THREE.Vector3()},mb:{value:.6},vig:{value:1},wet:{value:0},time:{value:0},sunS:{value:new THREE.Vector3()},sunC:{value:new THREE.Color()},drops:{value:0},sat:{value:1.08},tint:{value:new THREE.Color(1,1,1)},nf:{value:new THREE.Vector2(.1,6000)},sharp:{value:.85},hit:{value:0}},`
      uniform sampler2D t,b,raw;uniform highp sampler2D d;uniform vec2 px,nf,lk,lj,lm;varying float vO;uniform float exp_,bl,mb,vig,wet,time,drops,sat,sharp,hit;uniform mat4 iVP,pVP,VP;uniform vec3 cam,sunS,sunC,tint;${UNP}
      float h(vec2 p){p=fract(p*vec2(.1031,.1030));p+=dot(p,p.yx+33.33);return fract((p.x+p.y)*p.x);}
      vec2 lu(vec2 u){return min(u*lk+lj,lm);} // ekran uv -> düşük çözünürlüklü hedef uv
      vec3 wpos(vec2 uv,float z){vec4 p=iVP*vec4(uv*2.-1.,z*2.-1.,1.);return p.xyz/p.w;}
      // yumuşak film eğrisi: orta tonlar doğrusal, gölge ezilmez, parlaklar beyaza doğru solar
      vec3 film(vec3 x){vec3 t=pow(x/.22,vec3(1.28))*.22,l=x,h=1.-.46*exp(-(x-.54)/.46);vec3 a=1.-smoothstep(0.,.22,x),b=step(.54,x);return a*t+(1.-a)*mix(l,h,b);}
      void main(){vec2 uv=v;
        #ifdef RAIN
        if(drops>.01){vec2 g=uv*vec2(16.,9.);vec2 i=floor(g),f=fract(g)-.5;float n=h(i+floor(time*.35+h(i)*7.)),r=.05+.1*h(i*1.7);vec2 o=(vec2(h(i+3.1),h(i+7.7))-.5)*.6;vec2 e=f-o;float m=smoothstep(r,r*.3,length(e))*step(.86,n)*drops;uv+=e*m*.06;}
        #endif
        vec4 S=texture2D(t,uv);vec3 c=S.rgb;
        {vec3 n1=texture2D(t,uv+vec2(px.x,0)).rgb,n2=texture2D(t,uv-vec2(px.x,0)).rgb,n3=texture2D(t,uv+vec2(0,px.y)).rgb,n4=texture2D(t,uv-vec2(0,px.y)).rgb;vec3 mn=min(c,min(min(n1,n2),min(n3,n4))),mx=max(c,max(max(n1,n2),max(n3,n4)));c=clamp(c+(c*4.-n1-n2-n3-n4)*sharp*.35,mn,mx);}
        #if defined(RAIN)||defined(MBLUR)
        float z=texture2D(d,lu(uv)).r;vec3 P=wpos(uv,z);
        #endif
        #ifdef MBLUR
        if(S.a<.5){vec4 pp=pVP*vec4(P,1.);vec2 ve=(uv-(pp.xy/pp.w*.5+.5))*mb;float l=length(ve);if(l>.0012){ve*=min(l,.018)/l;float j=h(gl_FragCoord.xy+fract(time)*37.)-.5;vec3 a=c;float w=1.;for(int i=0;i<5;i++){vec4 e=texture2D(t,uv+ve*((float(i)+j+.5)/5.-.5));float o=1.-e.a;a+=e.rgb*o;w+=o;}c=a/w;}}
        #endif
        c=unp(c);
        #ifdef RAIN
        float refl=clamp((1.-texture2D(raw,lu(uv)).a)*1.25,0.,1.)*smoothstep(75.,28.,distance(P,cam));
        if(refl>.03&&z<1.){vec3 V=normalize(P-cam);vec2 q=P.xz*2.3;vec3 N=normalize(vec3((h(floor(q*9.))-.5)*.03,1.,(h(floor(q*9.)+5.)-.5)*.03));vec3 R=reflect(V,N);float st=.42+length(P-cam)*.022,tt=st*(.5+h(gl_FragCoord.xy+fract(time)*61.));vec3 hc=vec3(-1.);float fd=0.;
          for(int i=0;i<SSRN;i++){vec3 Q=P+R*tt;vec4 p=VP*vec4(Q,1.);if(p.w<=0.)break;vec3 n=p.xyz/p.w*.5+.5;if(n.x<0.||n.x>1.||n.y>1.||n.y<0.)break;float zz=texture2D(d,lu(n.xy)).r;float a=nf.x*nf.y/(nf.y-n.z*(nf.y-nf.x)),bz=nf.x*nf.y/(nf.y-zz*(nf.y-nf.x));if(a>bz+.02&&a-bz<st*2.4+.3&&zz<.99999){hc=unp(texture2D(t,n.xy).rgb);vec2 e=abs(n.xy*2.-1.);fd=(1.-smoothstep(.75,1.,max(e.x,e.y)));break;}tt+=st;st*=1.3;}
          float F=.04+.96*pow(1.-max(-V.y,0.),5.);if(hc.x>=0.)c=mix(c,hc*.9,clamp(refl*fd*(F*1.3+.06),0.,.85));}
        #endif
        c+=texture2D(b,uv).rgb*bl;
        if(sunS.z>0.){vec2 a=vec2(px.y/px.x,1.);vec2 sp=(uv-sunS.xy)*a;float o=vO;if(o>0.){float l=length(sp);c+=sunC*o*(.012/(l*l*9.+.05));vec2 g=(uv-.5)*a;vec2 sx=(sunS.xy-.5)*a;for(int i=0;i<4;i++){float k=-.35-.42*float(i);float r=.03+.022*float(i);float e=length(g-sx*k);c+=sunC*o*vec3(.7,.9+.1*float(i),1.-.2*float(i))*smoothstep(r,r*.8,e)*.0045;}}}
        c*=exp_*tint;vec2 q=v-.5;c*=mix(1.,1.-dot(q,q)*1.15,vig);
        {float pk=max(c.r,max(c.g,c.b));c=mix(c,vec3(dot(c,vec3(.2126,.7152,.0722))),smoothstep(1.2,9.,pk)*.5);}c=film(c*1.12);float l=dot(c,vec3(.2126,.7152,.0722));c=mix(vec3(l),c,sat);c=pow(max(c,0.),vec3(1./2.2));c=mix(c,c*c*(3.-2.*c),.22);c+=vec3(.5,.02,.0)*hit*dot(q,q)*1.6;
        c+=(h(gl_FragCoord.xy+fract(time)*97.)-.5)*.014;gl_FragColor=vec4(c,1.);}`);
    // güneş örtülmesi köşe başına bir kez hesaplanır
    this.fin.vertexShader=`varying vec2 v;varying float vO;uniform highp sampler2D d;uniform vec3 sunS;uniform vec2 lk,lj,lm;void main(){v=uv;gl_Position=vec4(position.xy,0.,1.);vO=0.;if(sunS.z>0.){for(int i=0;i<4;i++){vec2 k=vec2(float(i&1)-.5,float(i>>1)-.5)*.012;vO+=step(.99999,textureLod(d,min(clamp(sunS.xy+k,0.,1.)*lk+lj,lm),0.).r)*.25;}vO*=smoothstep(1.25,.6,max(abs(sunS.x*2.-1.),abs(sunS.y*2.-1.)));}}`;
    this.mips=[];this.pVP=M4();this.first=true;this.fr=0;this.scale=.66;this.max=.8;this.pCar=M4();this.H=[];}
  config({mblur,rain,ssr=16}){const k=[mblur,rain,ssr].join();if(k===this.ck)return;this.ck=k;this.fin.defines={SSRN:ssr};if(mblur)this.fin.defines.MBLUR=1;if(rain)this.fin.defines.RAIN=1;this.fin.needsUpdate=true;}
  // w,h: çıkış; max: ayrılacak en büyük iç ölçek. İç ölçek değişimi bellek ayırmaz.
  size(w,h,max=this.max){if(w===this.w&&h===this.h&&max===this.max)return;this.w=w;this.h=h;this.max=max;this.rt?.dispose();this.rt?.depthTexture?.dispose();this.H.forEach(x=>x.dispose());this.mips.forEach(m=>{m.a.dispose();m.b.dispose();});this.mips=[];
    const o={type:THREE.HalfFloatType,depthBuffer:false,generateMipmaps:false},W=Math.ceil(w*max),Hh=Math.ceil(h*max);this.rt=new THREE.WebGLRenderTarget(W,Hh,{type:THREE.HalfFloatType,generateMipmaps:false,depthTexture:new THREE.DepthTexture(W,Hh,THREE.UnsignedIntType)});this.rt.scissorTest=true;
    this.H=[0,1].map(()=>new THREE.WebGLRenderTarget(w,h,o));let a=w>>1,b=h>>1;for(let i=0;i<4;i++){a=Math.max(2,a>>1);b=Math.max(2,b>>1);this.mips.push({a:new THREE.WebGLRenderTarget(a,b,o),b:new THREE.WebGLRenderTarget(a,b,o)});}this.first=true;}
  pass(m,rt){this.q.material=m;this.r.setRenderTarget(rt);this.r.render(this.sc,this.cam);}
  render(scene,cam,carI,carW,ck){const r=this.r,s=Math.min(this.scale,this.max),lw=Math.max(16,Math.round(this.w*s)),lh=Math.max(16,Math.round(this.h*s)),rt=this.rt;rt.viewport.set(0,0,Math.min(lw,rt.width),Math.min(lh,rt.height));rt.scissor.copy(rt.viewport);const LW=rt.viewport.z,LH=rt.viewport.w;
    // Halton kaydırması
    const n=(this.fr=(this.fr+1)%4096)%Math.max(8,Math.round(8/(s*s)))+1,hl=(i,b)=>{let f=1,x=0;while(i>0){f/=b;x+=f*(i%b);i=Math.floor(i/b);}return x-.5;};const jx=hl(n,2),jy=hl(n,3);U.uFrm.value=this.fr%64;
    const VP=this._v??(this._v=new THREE.Matrix4());VP.multiplyMatrices(cam.projectionMatrix,cam.matrixWorldInverse);const e=cam.projectionMatrix.elements,e8=e[8],e9=e[9];e[8]-=2*jx/LW;e[9]-=2*jy/LH;
    r.setRenderTarget(rt);r.clear();r.render(scene,cam);e[8]=e8;e[9]=e9;const calls=r.info.render.calls,tris=r.info.render.triangles;
    const T=this.taa.uniforms,cur=this.H[this.fr&1],old=this.H[1-(this.fr&1)];T.t.value=rt.texture;T.d.value=rt.depthTexture;T.h.value=old.texture;T.lo.value.set(LW,LH);T.out_.value.set(this.w,this.h);T.jit.value.set(jx,jy);T.iVP.value.copy(VP).invert();T.pVP.value.copy(this.first?VP:this.pVP);T.carI.value.copy(carI);this._ci??=new THREE.Matrix4();T.carM.value.copy(this.first?carW:this.pCar).multiply(this._ci.copy(carW).invert());T.cam.value.copy(cam.position);T.rst.value=this.first?1:0;T.ck.value=ck?1:0;this.pass(this.taa,cur);
    let src=cur;this.mips.forEach((m,i)=>{const d=this.down.uniforms;d.t.value=src.texture;d.px.value.set(1.4/src.width,1.4/src.height);d.first.value=i?0:1;this.pass(this.down,m.a);src=m.a;});
    for(let i=this.mips.length-2;i>=0;i--){const u=this.up.uniforms;u.t.value=(i===this.mips.length-2?this.mips[i+1].a:this.mips[i+1].b).texture;u.b.value=this.mips[i].a.texture;u.px.value.set(1/this.mips[i+1].a.width,1/this.mips[i+1].a.height);this.pass(this.up,this.mips[i].b);}
    const u=this.fin.uniforms;u.t.value=cur.texture;u.raw.value=rt.texture;u.d.value=rt.depthTexture;u.b.value=this.mips[0].b.texture;u.px.value.set(1/this.w,1/this.h);u.lk.value.set(LW/rt.width,LH/rt.height);u.lj.value.set(jx/rt.width,jy/rt.height);u.lm.value.set((LW-.5)/rt.width,(LH-.5)/rt.height);
    u.VP.value.copy(VP);u.iVP.value.copy(T.iVP.value);u.pVP.value.copy(T.pVP.value);this.pVP.copy(VP);this.pCar.copy(carW);this.first=false;u.cam.value.copy(cam.position);u.nf.value.set(cam.near,cam.far);
    const S=U.uSun.value,p=(this._p??(this._p=new THREE.Vector3())).copy(cam.position).addScaledVector(S,3000).project(cam);const f=(this._f??(this._f=new THREE.Vector3())).set(0,0,-1).applyQuaternion(cam.quaternion).dot(S);u.sunS.value.set(p.x*.5+.5,p.y*.5+.5,f>0?1:-1);
    this.pass(this.fin,null);return{calls,tris,lw:LW,lh:LH};}
}
