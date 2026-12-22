// Çizim çekirdeği: ortak uniformlar, malzeme yaması (sis, güneş görünürlüğü, ortam örtüşmesi), gökyüzü, son işlem.
import * as THREE from 'three';
export const U={uSun:{value:new THREE.Vector3(0,1,0)},uSunCol:{value:new THREE.Color()},uHor:{value:new THREE.Color()},uAmbUp:{value:new THREE.Color()},uAmbDn:{value:new THREE.Color()},
  uFog:{value:.00022},uTime:{value:0},uWet:{value:0},uNight:{value:0},uVis:{value:null},uShC:{value:new THREE.Vector3()},uHgt:{value:null},uT1:{value:null},uDepth:{value:null},uSky:{value:null},uLamp:{value:new THREE.Color(1,.62,.3)},uWind:{value:.5},uShR:{value:50}};
export const GL_COMMON=`
uniform vec3 uSun,uSunCol,uHor,uAmbUp,uAmbDn,uShC,uLamp;uniform float uFog,uTime,uWet,uNight,uShR;uniform sampler2D uVis;varying vec3 vWP;
vec4 gVis;
float h21(vec2 p){p=fract(p*vec2(.1031,.1030));p+=dot(p,p.yx+33.33);return fract((p.x+p.y)*p.x);}
float vn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h21(i),h21(i+vec2(1,0)),f.x),mix(h21(i+vec2(0,1)),h21(i+vec2(1,1)),f.x),f.y);}
float ign(vec2 p){return fract(52.9829189*fract(dot(p,vec2(.06711056,.00583715))));}
vec3 ambSH(vec3 n){return mix(uAmbDn,uAmbUp,n.y*.5+.5);}
vec4 readVis(vec3 p){vec4 v=texture2D(uVis,(p.xz+2048.)/4096.);float d=distance(p.xz,uShC.xz);v.g=mix(1.,v.g,smoothstep(uShR*.72,uShR*.95,d));return v;}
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
      reflectedLight.indirectDiffuse+=diffuseColor.rgb*uLamp*gVis.b*uNight*${o.lampMul||'1.6'};}`);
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
export class Post{
  constructor(r){this.r=r;this.cam=new THREE.OrthographicCamera(-1,1,1,-1,0,1);this.q=new THREE.Mesh(new THREE.PlaneGeometry(2,2));this.q.frustumCulled=false;this.sc=new THREE.Scene();this.sc.add(this.q);
    const M=(u,f)=>new THREE.ShaderMaterial({depthTest:false,depthWrite:false,uniforms:u,vertexShader:FSQ,fragmentShader:'varying vec2 v;'+f});
    this.down=M({t:{value:null},px:{value:new THREE.Vector2()},first:{value:0}},`uniform sampler2D t;uniform vec2 px;uniform float first;
      vec3 s(vec2 o){vec3 c=min(texture2D(t,v+o*px).rgb,vec3(40.));if(first>.5){float l=max(c.r,max(c.g,c.b));c*=smoothstep(.9,2.6,l);c/=1.+l*.12;}return c;}
      void main(){vec3 c=s(vec2(0))*.25;c+=(s(vec2(-1,-1))+s(vec2(1,-1))+s(vec2(-1,1))+s(vec2(1,1)))*.125;c+=(s(vec2(-2,0))+s(vec2(2,0))+s(vec2(0,-2))+s(vec2(0,2)))*.0625;gl_FragColor=vec4(c,1.);}`);
    this.up=M({t:{value:null},b:{value:null},px:{value:new THREE.Vector2()}},`uniform sampler2D t,b;uniform vec2 px;void main(){vec3 c=texture2D(t,v).rgb*.25;c+=(texture2D(t,v+px*vec2(1,0)).rgb+texture2D(t,v-px*vec2(1,0)).rgb+texture2D(t,v+px*vec2(0,1)).rgb+texture2D(t,v-px*vec2(0,1)).rgb)*.125;c+=(texture2D(t,v+px).rgb+texture2D(t,v-px).rgb+texture2D(t,v+px*vec2(1,-1)).rgb+texture2D(t,v+px*vec2(-1,1)).rgb)*.0625;gl_FragColor=vec4(c*.82+texture2D(b,v).rgb,1.);}`);
    this.fin=M({t:{value:null},d:{value:null},b:{value:null},px:{value:new THREE.Vector2()},exp_:{value:1},bl:{value:.07},iVP:{value:new THREE.Matrix4()},pVP:{value:new THREE.Matrix4()},VP:{value:new THREE.Matrix4()},carI:{value:new THREE.Matrix4()},cam:{value:new THREE.Vector3()},mb:{value:.6},vig:{value:1},wet:{value:0},time:{value:0},sunS:{value:new THREE.Vector3()},sunC:{value:new THREE.Color()},drops:{value:0},sat:{value:1.08},tint:{value:new THREE.Color(1,1,1)},nf:{value:new THREE.Vector2(.1,6000)},sharp:{value:.25},hit:{value:0}},`
      uniform sampler2D t,b;uniform highp sampler2D d;uniform vec2 px,nf;uniform float exp_,bl,mb,vig,wet,time,drops,sat,sharp,hit;uniform mat4 iVP,pVP,VP,carI;uniform vec3 cam,sunS,sunC,tint;
      float h(vec2 p){p=fract(p*vec2(.1031,.1030));p+=dot(p,p.yx+33.33);return fract((p.x+p.y)*p.x);}
      vec3 wpos(vec2 uv,float z){vec4 p=iVP*vec4(uv*2.-1.,z*2.-1.,1.);return p.xyz/p.w;}
      vec3 aces(vec3 x){x=mat3(.59719,.076,.0284,.35458,.90834,.13383,.04823,.01566,.83777)*x;vec3 a=x*(x+.0245786)-.000090537,q=x*(.983729*x+.432951)+.238081;return clamp(mat3(1.60475,-.10208,-.00327,-.53108,1.10813,-.07276,-.07367,-.00605,1.07602)*(a/q),0.,1.);}
      void main(){vec2 uv=v;
        #ifdef RAIN
        if(drops>.01){vec2 g=uv*vec2(16.,9.);vec2 i=floor(g),f=fract(g)-.5;float n=h(i+floor(time*.35+h(i)*7.)),r=.05+.1*h(i*1.7);vec2 o=(vec2(h(i+3.1),h(i+7.7))-.5)*.6;vec2 e=f-o;float m=smoothstep(r,r*.3,length(e))*step(.86,n)*drops;uv+=e*m*.06;}
        #endif
        float z=texture2D(d,uv).r;vec3 P=wpos(uv,z);vec4 S=texture2D(t,uv);vec3 c=S.rgb;
        #ifdef SHARP
        {vec3 n1=texture2D(t,uv+vec2(px.x,0)).rgb,n2=texture2D(t,uv-vec2(px.x,0)).rgb,n3=texture2D(t,uv+vec2(0,px.y)).rgb,n4=texture2D(t,uv-vec2(0,px.y)).rgb;vec3 mn=min(c,min(min(n1,n2),min(n3,n4))),mx=max(c,max(max(n1,n2),max(n3,n4)));c=clamp(c+(c*4.-n1-n2-n3-n4)*sharp*.35,mn,mx);}
        #endif
        #ifdef RAIN
        float refl=clamp((1.-S.a)*1.25,0.,1.)*smoothstep(75.,28.,distance(P,cam));
        if(refl>.03&&z<1.){vec3 V=normalize(P-cam);vec2 q=P.xz*2.3;vec3 N=normalize(vec3((h(floor(q*9.))-.5)*.03,1.,(h(floor(q*9.)+5.)-.5)*.03));vec3 R=reflect(V,N);float st=.35+length(P-cam)*.02,tt=st*(.5+h(gl_FragCoord.xy+fract(time)*61.));vec3 hc=vec3(-1.);float fd=0.;
          for(int i=0;i<18;i++){vec3 Q=P+R*tt;vec4 p=VP*vec4(Q,1.);if(p.w<=0.)break;vec3 n=p.xyz/p.w*.5+.5;if(n.x<0.||n.x>1.||n.y>1.||n.y<0.)break;float zz=texture2D(d,n.xy).r;float a=nf.x*nf.y/(nf.y-n.z*(nf.y-nf.x)),bz=nf.x*nf.y/(nf.y-zz*(nf.y-nf.x));if(a>bz+.02&&a-bz<st*2.4+.3&&zz<.99999){hc=texture2D(t,n.xy).rgb;vec2 e=abs(n.xy*2.-1.);fd=(1.-smoothstep(.75,1.,max(e.x,e.y)));break;}tt+=st;st*=1.26;}
          float F=.04+.96*pow(1.-max(-V.y,0.),5.);if(hc.x>=0.)c=mix(c,hc*.9,clamp(refl*fd*(F*1.3+.06),0.,.85));}
        #endif
        #ifdef MBLUR
        {vec3 L=(carI*vec4(P,1.)).xyz;bool car=abs(L.x)<1.35&&L.y>-.33&&L.y<1.2&&abs(L.z)<2.75;vec4 pp=pVP*vec4(P,1.);vec2 ve=(uv-(pp.xy/pp.w*.5+.5))*mb;float l=length(ve);if(!car&&l>.0008){ve*=min(l,.045)/l;float j=h(gl_FragCoord.xy)-.5;vec3 a=c;float w=1.;for(int i=0;i<7;i++){float k=(float(i)+j+.5)/7.-.5;vec2 u2=uv+ve*k;float z2=texture2D(d,u2).r;vec3 L2=(carI*vec4(wpos(u2,z2),1.)).xyz;float o=(abs(L2.x)<1.35&&L2.y>-.33&&L2.y<1.2&&abs(L2.z)<2.75)?0.:1.;a+=min(texture2D(t,u2).rgb,vec3(30.))*o;w+=o;}c=a/w;}}
        #endif
        c+=texture2D(b,uv).rgb*bl;
        if(sunS.z>0.){vec2 a=vec2(px.y/px.x,1.);vec2 sp=(uv-sunS.xy)*a;float o=0.;for(int i=0;i<4;i++){vec2 k=vec2(float(i&1)-.5,float(i>>1)-.5)*.012;o+=step(.99999,texture2D(d,clamp(sunS.xy+k,0.,1.)).r)*.25;}
          o*=smoothstep(1.25,.6,max(abs(sunS.x*2.-1.),abs(sunS.y*2.-1.)));float l=length(sp);c+=sunC*o*(.012/(l*l*9.+.05)+.0*l);vec2 g=(uv-.5)*a;vec2 sx=(sunS.xy-.5)*a;for(int i=0;i<4;i++){float k=-.35-.42*float(i);float r=.03+.022*float(i);float e=length(g-sx*k);c+=sunC*o*vec3(.7,.9+.1*float(i),1.-.2*float(i))*smoothstep(r,r*.8,e)*.0045;}}
        c*=exp_*tint;vec2 q=v-.5;c*=mix(1.,1.-dot(q,q)*1.15,vig);
        c=aces(c*1.35);float l=dot(c,vec3(.2126,.7152,.0722));c=mix(vec3(l),c,sat);c=pow(max(c,0.),vec3(1./2.2));c=mix(c,c*c*(3.-2.*c),.14);c+=vec3(.5,.02,.0)*hit*dot(q,q)*1.6;
        c+=(h(gl_FragCoord.xy+fract(time)*97.)-.5)*.018;gl_FragColor=vec4(c,1.);}`);
    this.mips=[];this.pVP=new THREE.Matrix4();this.first=true;}
  config({mblur,rain,sharp,samples}){this.fin.defines={};if(mblur)this.fin.defines.MBLUR=1;if(rain)this.fin.defines.RAIN=1;if(sharp)this.fin.defines.SHARP=1;this.fin.needsUpdate=true;if(this.samples!==samples){this.samples=samples;this.w=0;}}
  size(w,h){if(w===this.w&&h===this.h)return;this.w=w;this.h=h;this.rt?.dispose();this.rt?.depthTexture?.dispose();this.mips.forEach(m=>{m.a.dispose();m.b.dispose();});this.mips=[];
    const o={type:THREE.HalfFloatType,depthBuffer:false,generateMipmaps:false};this.rt=new THREE.WebGLRenderTarget(w,h,{type:THREE.HalfFloatType,samples:this.samples||0,depthTexture:new THREE.DepthTexture(w,h,THREE.UnsignedIntType)});
    let a=w,b=h;for(let i=0;i<5;i++){a=Math.max(2,a>>1);b=Math.max(2,b>>1);this.mips.push({a:new THREE.WebGLRenderTarget(a,b,o),b:new THREE.WebGLRenderTarget(a,b,o)});}}
  pass(m,rt){this.q.material=m;this.r.setRenderTarget(rt);this.r.render(this.sc,this.cam);}
  render(scene,cam,carI){const r=this.r;r.setRenderTarget(this.rt);r.clear();r.render(scene,cam);const calls=r.info.render.calls,tris=r.info.render.triangles;
    let src=this.rt;this.mips.forEach((m,i)=>{this.down.uniforms.t.value=src.texture;this.down.uniforms.px.value.set(1/src.width,1/src.height);this.down.uniforms.first.value=i?0:1;this.pass(this.down,m.a);src=m.a;});
    for(let i=this.mips.length-2;i>=0;i--){this.up.uniforms.t.value=(i===this.mips.length-2?this.mips[i+1].a:this.mips[i+1].b).texture;this.up.uniforms.b.value=this.mips[i].a.texture;this.up.uniforms.px.value.set(1/this.mips[i+1].a.width,1/this.mips[i+1].a.height);this.pass(this.up,this.mips[i].b);}
    const u=this.fin.uniforms;u.t.value=this.rt.texture;u.d.value=this.rt.depthTexture;u.b.value=this.mips[0].b.texture;u.px.value.set(1/this.w,1/this.h);
    u.VP.value.multiplyMatrices(cam.projectionMatrix,cam.matrixWorldInverse);u.iVP.value.copy(u.VP.value).invert();u.pVP.value.copy(this.first?u.VP.value:this.pVP);this.pVP.copy(u.VP.value);this.first=false;u.cam.value.copy(cam.position);u.nf.value.set(cam.near,cam.far);u.carI.value.copy(carI);
    const s=U.uSun.value,p=new THREE.Vector3().copy(cam.position).addScaledVector(s,3000).project(cam);const f=new THREE.Vector3(0,0,-1).applyQuaternion(cam.quaternion).dot(s);u.sunS.value.set(p.x*.5+.5,p.y*.5+.5,f>0?1:-1);
    this.pass(this.fin,null);return{calls,tris};}
}
