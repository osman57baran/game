# Karakter, düşman ve araç modellerini işaretli uzaklık alanlarından (SDF) yontar, iskelete bağlar.
import numpy as np, json, math
from skimage.measure import marching_cubes
import fast_simplification as fs
V=lambda *a:np.array(a,float)
def cap(p,a,b,r1,r2=None):
    r2=r1 if r2 is None else r2;a,b=V(*a),V(*b);ba=b-a;t=np.clip(((p-a)@ba)/(ba@ba),0,1);return np.linalg.norm(p-a-t[...,None]*ba,axis=-1)-(r1+(r2-r1)*t)
def ell(p,c,r): q=(p-V(*c))/V(*r);k=np.linalg.norm(q,axis=-1);return(k-1)*min(r)
def box(p,c,b,r=.01): q=np.abs(p-V(*c))-V(*b)+r;return np.linalg.norm(np.maximum(q,0),axis=-1)+np.minimum(q.max(-1),0)-r
def tor(p,c,R,r,ax=1): q=p-V(*c);o=[i for i in range(3) if i!=ax];return np.hypot(np.hypot(q[...,o[0]],q[...,o[1]])-R,q[...,ax])-r
def cyl(p,c,h,r,ax=1,rd=.01): q=p-V(*c);o=[i for i in range(3) if i!=ax];d=np.stack([np.hypot(q[...,o[0]],q[...,o[1]])-r+rd,np.abs(q[...,ax])-h+rd],-1);return np.minimum(d.max(-1),0)+np.linalg.norm(np.maximum(d,0),axis=-1)-rd
def U(k,*d):
    r=d[0]
    for e in d[1:]: h=np.clip(.5+.5*(e-r)/k,0,1);r=e*(1-h)+r*h-k*h*(1-h)
    return r
def sub(k,a,b): return -U(k,-a,b)
def mir(p): q=p.copy();q[...,0]=np.abs(q[...,0]);return q
def rotx(p,c,a): q=p-V(*c);s,k=math.sin(a),math.cos(a);return np.stack([q[...,0],q[...,1]*k+q[...,2]*s,-q[...,1]*s+q[...,2]*k],-1)+V(*c)
CL,LE,ME,SK,GL=0,.25,.5,.75,1
OUT=open('assets/gen/models.bin','wb');HEAD={};OFF=0
BONES=[('hips',-1,(0,.98,0)),('spine',0,(0,1.12,0)),('chest',1,(0,1.3,0)),('head',2,(0,1.56,.0)),('armL',2,(.175,1.44,0)),('foreL',4,(.27,1.18,0)),('handL',5,(.35,.94,.02)),('armR',2,(-.175,1.44,0)),('foreR',7,(-.27,1.18,0)),('handR',8,(-.35,.94,.02)),('thighL',0,(.095,.94,0)),('shinL',10,(.11,.51,.01)),('footL',11,(.115,.09,-.01)),('thighR',0,(-.095,.94,0)),('shinR',13,(-.11,.51,.01)),('footR',14,(-.115,.09,-.01)),('skirtL',0,(.12,.95,-.02)),('skirtR',0,(-.12,.95,-.02))]
SEG={'hips':((0,1.0,0),(0,.92,0)),'spine':((0,1.12,0),(0,1.24,0)),'chest':((0,1.32,0),(0,1.5,0)),'head':((0,1.6,0),(0,1.82,0)),'armL':((.175,1.44,0),(.265,1.2,0)),'foreL':((.275,1.16,0),(.34,.97,.01)),'handL':((.36,.92,.02),(.38,.84,.03)),'thighL':((.095,.9,0),(.11,.55,.01)),'shinL':((.11,.48,.01),(.115,.14,-.01)),'footL':((.115,.06,0),(.12,.04,.13)),'skirtL':((.14,.86,-.05),(.2,.45,-.1))}
for k in list(SEG):
    if k.endswith('L'): SEG[k[:-1]+'R']=tuple((-a[0],a[1],a[2]) for a in SEG[k])
def skin(P,only):
    W=np.zeros((len(P),18));
    for i,b in enumerate(BONES):
        if b[0] in only: W[:,i]=1/(np.maximum(cap(P,*SEG[b[0]],0),.004)**4)
    o=np.argsort(-W,1)[:,:4];w=np.take_along_axis(W,o,1);return o,w/w.sum(1,keepdims=True)
# telefonda çok kopyası çizilenler için ek sadeleştirme
AZ=dict(halk=.17,halk2=.22,fly=.1,boat=.16,drone=.4,guard=.4,legU=.4,legD=.4,capsule=.25,relay=.35,pylon=.35,boss=.55,ring0=.35,ring1=.35,ring2=.35,bike=.45,mira=.6,cevat=.7,defne=.7)
def emit(name,parts,skinned=False):
    global OFF;Ps,Ns,Cs,Bs,Ws,Is=[],[],[],[],[],[];n=0
    for q in parts:
        f,lo,hi,h,col,mat,red=q[:7];lo,hi=V(*lo),V(*hi);ax=[np.arange(lo[i],hi[i]+h,h) for i in range(3)];g=np.stack(np.meshgrid(*ax,indexing='ij'),-1);d=f(g)
        if d.min()>0: print('BOŞ',name);continue
        P,F,_,_=marching_cubes(d,0,spacing=(h,)*3);P=(P+lo).astype(np.float32);F=F.astype(np.int64)
        red*=(.5 if skinned else .7)*AZ.get(name,1)
        if red<1: P,F=fs.simplify(P,F,target_reduction=1-red,agg=3)
        P=P.astype(float);e=h*.35;N=np.stack([f(P+np.eye(3)[i]*e)-f(P-np.eye(3)[i]*e) for i in range(3)],-1);N/=np.linalg.norm(N,axis=1,keepdims=True)+1e-9
        a,b,c=P[F[:,0]],P[F[:,1]],P[F[:,2]];fl=(np.einsum('ij,ij->i',np.cross(b-a,c-a),N[F].sum(1))>0);F[fl]=F[fl][:,[0,2,1]] # Godot: saat yönü
        C=np.tile([*col,mat],(len(P),1)).astype(float)
        if len(q)>8 and q[8]: C[:,:3]*=np.clip(q[8](P),0,3)[...,None] if q[8](P).ndim==1 else q[8](P)
        Ps.append(P);Ns.append(N);Cs.append(C);Is.append(F.ravel()+n);n+=len(P)
        if skinned: B,W=skin(P,q[7]);Bs.append(B);Ws.append(W)
    P=np.concatenate(Ps);I=np.concatenate(Is);A=[P,np.concatenate(Ns),np.concatenate(Cs)]+([np.concatenate(Ws)] if skinned else [])
    HEAD[name]=dict(v=len(P),i=len(I),o=OFF,skin=skinned)
    for a in A: b=a.astype(np.float32).tobytes();OUT.write(b);OFF+=len(b)
    if skinned: b=np.concatenate(Bs).astype(np.int32).tobytes();OUT.write(b);OFF+=len(b)
    b=I.astype(np.int32).tobytes();OUT.write(b);OFF+=len(b);print(name,len(P),len(I)//3)
IR,RD,BR,DK=(.27,.31,.30),(.42,.075,.04),(.78,.5,.22),(.05,.06,.065)
hexa=lambda p,c,h,r:np.maximum(np.maximum(np.abs(p[...,0]-c[0])*.866+np.abs(p[...,2]-c[2])*.5,np.abs(p[...,2]-c[2]))-r,np.abs(p[...,1]-c[1])-h)
# Fener dronu
emit('drone',[(lambda p:np.minimum(U(.03,hexa(p,(0,.48,0),.05,.52),ell(p,(0,.6,0),(.4,.26,.4))),U(.03,hexa(p,(0,-.48,0),.05,.44),ell(p,(0,-.56,0),(.3,.2,.3)))),(-.62,-.8,-.62),(.62,.9,.62),.022,RD,ME,.4),
 (lambda p:np.minimum.reduce([cap(p,(math.sin(i*1.047)*.45,-.46,math.cos(i*1.047)*.45),(math.sin(i*1.047)*.45,.46,math.cos(i*1.047)*.45),.024) for i in range(6)]+[tor(p,(0,.42,0),.45,.028),tor(p,(0,-.42,0),.4,.028),cap(p,(0,.8,0),(0,1.05,0),.05)]),(-.52,-.52,-.52),(.52,1.12,.52),.018,BR,ME,.4),
 (lambda p:ell(p,(0,0,0),(.33,.38,.33)),(-.4,-.42,-.4),(.4,.42,.4),.04,(1,.35,.14),GL,.6),
 (lambda p:np.minimum.reduce([U(.03,cap(p,(s*.42,.55,0),(s*.95,.74,0),.05,.035),tor(p,(s*1.12,.74,0),.3,.035)) for s in(-1,1)]+[cap(p,(0,-.7,0),(0,-.98,.12),.05,.03)]),(-1.5,-1.05,-.4),(1.5,.85,.4),.024,DK,ME,.4)])
emit('rotor',[(lambda p:box(p,(0,0,0),(.28,.008,.035),.004),(-.3,-.02,-.05),(.3,.02,.05),.01,IR,ME,.3)])
# direk
emit('pylon',[(lambda p:np.minimum.reduce([U(.1,hexa(p,(0,-1.8,0),.2,1),cap(p,(0,-1.8,0),(0,1,0),.6,.26)),tor(p,(0,.1,0),.52,.08),tor(p,(0,-.7,0),.62,.08)]),(-1.2,-2.1,-1.2),(1.2,1.4,1.2),.045,IR,ME,.3),(lambda p:np.minimum.reduce([cap(p,(math.sin(i*2.094)*.35,.8,math.cos(i*2.094)*.35),(math.sin(i*2.094)*.8,2.4,math.cos(i*2.094)*.8),.09,.03) for i in range(3)]),(-1,.6,-1),(1,2.6,1),.03,BR,ME,.4),(lambda p:ell(p,(0,1.75,0),(.42,.6,.42)),(-.5,1.1,-.5),(.5,2.4,.5),.06,(.1,1,.85),GL,.6)])
# Bekçi
def bc(p):
    d=np.linalg.norm(p,axis=-1)-1.75;a=np.arctan2(p[...,1],p[...,0]);pl=np.minimum(np.abs(np.sin(a*3))*np.hypot(p[...,0],p[...,1])*.33,np.abs(p[...,2]+.2));d=np.maximum(d,-np.maximum(pl-.03,-(d+.1)));return sub(.08,d,cyl(p,(0,0,1.7),.65,1.0,2))
emit('boss',[(bc,(-1.9,)*3,(1.9,1.9,1.9),.06,RD,ME,.45),(lambda p:np.linalg.norm(p,axis=-1)-1.62,(-1.7,)*3,(1.7,1.7,1.7),.12,DK,ME,.4),(lambda p:np.minimum(tor(p,(0,0,1.38),1.03,.13,2),np.minimum.reduce([cap(p,(math.cos(i*.785)*1.03,math.sin(i*.785)*1.03,1.38),(math.cos(i*.785)*.62,math.sin(i*.785)*.62,1.68),.07,.03) for i in range(8)])),(-1.25,-1.25,1.2),(1.25,1.25,1.8),.035,BR,ME,.4),(lambda p:ell(p,(0,0,1.15),(.72,.72,.52)),(-.8,-.8,.6),(.8,.8,1.72),.08,(1,.3,.1),GL,.6),
 (lambda p:np.minimum.reduce([U(.1,cap(p,(math.sin(i*1.047)*1.1,-1.2,math.cos(i*1.047)*1.1),(math.sin(i*1.047)*1.75,-2.2,math.cos(i*1.047)*1.75),.17,.12),cap(p,(math.sin(i*1.047)*1.75,-2.2,math.cos(i*1.047)*1.75),(math.sin(i*1.047)*1.35,-3.7,math.cos(i*1.047)*1.35),.13,.02)) for i in range(6)]),(-2,-3.8,-2),(2,-.95,2),.05,IR,ME,.35)])
for i,R in enumerate((2.7,3.4,4.2)):
    emit(f'ring{i}',[(lambda p:np.maximum(np.abs(np.hypot(p[...,0],p[...,1])-R)-.13,np.abs(p[...,2])-.24)-.02,(-R-.3,-R-.3,-.3),(R+.3,R+.3,.3),.07,[IR,BR,RD][i],ME,.3),(lambda p:np.minimum.reduce([box(p,(math.cos(j*.785)*R,math.sin(j*.785)*R,0),(.26,.26,.36),.06) for j in range(8)]),(-R-.4,-R-.4,-.4),(R+.4,R+.4,.4),.07,DK,ME,.4),(lambda p:np.minimum.reduce([ell(p,(math.cos(j*.785+.39)*R,math.sin(j*.785+.39)*R,0),(.12,.12,.32)) for j in range(8)]),(-R-.3,-R-.3,-.35),(R+.3,R+.3,.35),.07,(1,.35,.14),GL,.7)])
# Silahlar (z ileri, kabza orijinde)
SM,PO,TA=(.085,.09,.10),(.035,.037,.042),(.30,.19,.12)
bx=lambda c,b,r=.004:(lambda p:box(p,c,b,r))
def mn(*f): return lambda p:np.minimum.reduce([q(p) for q in f])
def kabza(p): return U(.008,box(rotx(p,(0,-.045,-.005),.28),(0,-.045,-.005),(.0145,.055,.022),.011),box(p,(0,.012,.0),(.013,.012,.05),.006))
def tetik(p): return np.minimum(tor(p,(0,-.012,.052),.026,.004,0),box(p,(0,-.008,.05),(.003,.014,.004),.002))
emit('tabanca',[(lambda p:sub(.002,box(p,(0,.052,.075),(.0155,.0205,.115),.006),np.minimum.reduce([box(rotx(p,(0,.055,-.02+i*.009),.2),(.0,.055,-.02+i*.009),(.03,.018,.0018),.001) for i in range(5)])),(-.03,.02,-.06),(.03,.09,.21),.0032,SM,ME,.6),(kabza,(-.03,-.12,-.07),(.03,.04,.07),.0036,PO,LE,.6),(mn(tetik,bx((0,.026,.08),(.0125,.012,.10),.004),lambda p:cyl(p,(0,.053,.2),.02,.0085,2,.002)),(-.03,-.05,-.03),(.03,.07,.24),.0036,PO,ME,.6),(mn(lambda p:box(mir(p),(.0165,.05,.10),(.0015,.003,.055),.001),bx((0,.075,.175),(.002,.004,.004),.001)),(-.02,.04,.03),(.02,.082,.19),.0024,(1,.42,.1),GL,.7)])
emit('tufek',[(mn(bx((0,.055,.10),(.022,.036,.16),.01),bx((0,.055,.32),(.024,.028,.10),.012),bx((0,.098,.12),(.012,.008,.15),.003)),(-.04,.0,-.08),(.04,.12,.44),.0045,SM,ME,.5),(mn(lambda p:sub(.012,box(p,(0,.035,-.20),(.016,.048,.085),.012),box(p,(0,.02,-.17),(.03,.02,.04),.012)),bx((0,.06,-.10),(.012,.014,.06),.006),lambda p:box(rotx(p,(0,-.05,.135),-.18),(0,-.05,.135),(.0125,.075,.027),.008),kabza,tetik),(-.04,-.14,-.30),(.04,.10,.20),.0048,PO,LE,.5),(mn(lambda p:cyl(p,(0,.06,.50),.10,.010,2,.002),lambda p:cyl(p,(0,.06,.60),.032,.016,2,.004),lambda p:box(p,(0,.128,.10),(.017,.024,.045),.006),lambda p:cyl(p,(0,.132,.10),.05,.015,2,.003)),(-.03,.03,.04),(.03,.16,.64),.0042,(.13,.135,.15),ME,.5),(mn(lambda p:box(mir(p),(.0255,.066,.30),(.0015,.003,.085),.001),lambda p:cyl(p,(0,.132,.152),.002,.011,2,.001),lambda p:box(mir(p),(.0135,-.06,.137),(.0015,.045,.004),.001)),(-.03,-.13,.09),(.03,.16,.40),.003,(.1,.85,1),GL,.6)])
emit('pompali',[(mn(bx((0,.05,.07),(.022,.032,.12),.01),lambda p:cyl(p,(0,.068,.38),.24,.0135,2,.003),lambda p:cyl(p,(0,.034,.33),.19,.0125,2,.003)),(-.04,.0,-.07),(.04,.10,.64),.0046,SM,ME,.5),(mn(lambda p:sub(.003,cyl(p,(0,.036,.33),.075,.028,2,.008),np.abs(np.sin((p[...,2])*160))*.004-.001+np.abs(np.hypot(p[...,0],p[...,1]-.036)-.030)),lambda p:U(.02,box(rotx(p,(0,.02,-.17),.16),(0,.02,-.17),(.018,.04,.12),.014),box(p,(0,.045,-.06),(.017,.022,.05),.01)),kabza,tetik),(-.05,-.12,-.32),(.05,.10,.43),.005,TA,LE,.5),(mn(lambda p:box(mir(p),(.0235,.055,.06),(.0015,.0035,.06),.001),lambda p:tor(p,(0,.068,.60),.0165,.003,2)),(-.03,.04,-.02),(.03,.1,.62),.003,(1,.42,.1),GL,.6)])
emit('rayli',[(mn(bx((0,.05,.06),(.024,.036,.16),.01),lambda p:box(mir(p),(.017,.06,.50),(.006,.018,.32),.003),lambda p:np.min([box(p,(0,.06,.26+i*.13),(.03,.027,.012),.004) for i in range(5)],0)),(-.045,.0,-.12),(.045,.10,.84),.0052,SM,ME,.5),(mn(lambda p:sub(.012,box(p,(0,.03,-.22),(.018,.055,.10),.014),box(p,(0,.01,-.2),(.03,.018,.05),.01)),kabza,tetik,bx((0,.12,.06),(.018,.012,.02),.004),lambda p:cyl(p,(0,.145,.06),.11,.021,2,.005)),(-.04,-.12,-.33),(.04,.18,.19),.005,PO,LE,.5),(mn(lambda p:cyl(p,(0,.06,.50),.31,.005,2,.001),lambda p:cyl(p,(0,.145,.172),.002,.017,2,.001)),(-.03,.04,.15),(.03,.17,.82),.0035,(.65,.3,1),GL,.6)])
emit('mini',[(mn(bx((0,.05,.05),(.05,.06,.14),.02),lambda p:cyl(p,(0,.05,.25),.05,.062,2,.01),lambda p:cyl(p,(0,.05,.56),.012,.055,2,.004),lambda p:np.min([cyl(p,(math.cos(i*1.047)*.036,.05+math.sin(i*1.047)*.036,.44),.20,.011,2,.002) for i in range(6)],0)),(-.08,-.05,-.12),(.08,.15,.67),.0062,SM,ME,.5),(mn(lambda p:cyl(p,(.0,-.03,.10),.05,.06,0,.012),bx((0,.13,.06),(.012,.012,.09),.005),kabza),(-.08,-.12,-.08),(.08,.16,.2),.007,(.17,.045,.04),ME,.4),(lambda p:tor(p,(0,.05,.305),.063,.005,2),(-.08,-.03,.28),(.08,.13,.33),.005,(1,.42,.1),GL,.6)])
emit('bicak',[(kabza,(-.03,-.12,-.07),(.03,.04,.07),.004,PO,LE,.6),(lambda p:np.maximum(box(p,(0,.0+.0,.42),(.006,.03,.36),.003),(p[...,1]*.8+p[...,2]*.35-.265)),(-.02,-.04,.03),(.02,.05,.80),.005,(.35,.37,.4),ME,.5),(lambda p:box(p,(0,-.031,.40),(.0025,.004,.33),.001),(-.01,-.045,.05),(.01,-.02,.75),.0035,(1,.12,.10),GL,.6)])
# Pereme: kayık gövdeli süzülen motor (z ileri)
def hull(p): t=np.clip((p[...,2]+1.35)/2.9,0,1);w=.3*np.sin(np.clip(t,.02,1)**.75*math.pi)**.6+.02;y=.62+.42*np.clip(t-.6,0,1)**1.6*2.2;d=np.stack([p[...,0]/w,(p[...,1]-y)/.22],-1);k=np.linalg.norm(d,axis=-1);d=(k-1)*np.minimum(w,.22)*.8;return np.maximum(d,np.maximum(-1.36-p[...,2],p[...,2]-1.56))
emit('bike',[(lambda p:sub(.04,hull(p),ell(p,(0,.98,-.3),(.2,.2,.55))),(-.38,.36,-1.42),(.38,1.35,1.62),.02,(.035,.2,.19),ME,.45),(lambda p:U(.03,ell(p,(0,.8,-.42),(.17,.075,.44)),ell(p,(0,.9,-.86),(.14,.1,.07))),(-.22,.68,-.98),(.22,1.04,.08),.014,(.3,.14,.07),LE,.4),
 (lambda p:(lambda m:np.minimum.reduce([U(.05,ell(m,(.56,.42,-.45),(.1,.1,.62)),ell(m,(.56,.45,.1),(.12,.12,.14))),cap(m,(.2,.6,-.75),(.55,.45,-.75),.035),cap(m,(.22,.62,0),(.55,.46,0),.035)]))(mir(p)),(-.72,.28,-1.12),(.72,.72,.3),.02,(.5,.3,.14),ME,.4),
 (lambda p:np.minimum(cap(mir(p),(.02,.98,.36),(.3,1.12,.2),.017),cap(p,(0,.8,.55),(0,.99,.36),.03)),(-.34,.75,.14),(.34,1.16,.6),.011,DK,ME,.4),(lambda p:np.minimum(cap(mir(p),(.56,.31,-.95),(.56,.31,.05),.022),cap(mir(p),(.19,.79,-1.1),(.22,.84,.5),.007)),(-.62,.27,-1.15),(.62,.9,.55),.011,(.1,1,.85),GL,.4),
 (lambda p:np.minimum(cap(p,(-.12,.7,-1.36),(.12,.7,-1.36),.025),cap(mir(p),(.56,.42,-1.06),(.56,.42,-1.1),.055)),(-.64,.35,-1.44),(.64,.75,-.99),.014,(1,.12,.06),GL,.4),(lambda p:ell(p,(0,.9,1.28),(.055,.055,.09)),(-.08,.82,1.15),(.08,.98,1.4),.014,(1,.85,.6),GL,.6)])
def boat(p): t=np.clip((p[...,2]+4.5)/9,0,1);w=1.35*np.sin(np.clip(t,.03,1)**.8*math.pi)**.55+.05;y=.45+1.3*np.abs(t-.45)**2.6*3.;d=np.maximum(np.abs(p[...,0])/w-1,-9)*.5;q=np.linalg.norm(np.stack([p[...,0]/w,(p[...,1]-y-.35)/.95],-1),axis=-1)-1;return np.maximum(np.maximum(q*.55,p[...,1]-y-.32),np.abs(p[...,2])-4.5)
emit('boat',[(lambda p:sub(.05,boat(p),ell(p,(0,1.3,-.2),(1.05,.8,3.3))),(-1.6,-.6,-4.6),(1.6,2.2,4.6),.075,(1,1,1),ME*.5,.35),(lambda p:np.minimum(sub(.02,box(p,(0,1.3,-1.4),(.8,.75,1.1),.1),box(p,(0,1.55,-1.4),(.9,.28,.85),.05)),box(p,(0,2.1,-1.4),(.95,.06,1.3),.05)),(-1.05,.5,-2.8),(1.05,2.25,0),.05,(.5,.4,.27),LE,.35),(lambda p:cap(p,(0,.7,2.3),(0,2.9,2.3),.045),(-.1,.6,2.2),(.1,3,2.4),.04,DK,ME,.4),(lambda p:ell(p,(0,2.95,2.3),(.2,.27,.2)),(-.25,2.6,2),(.25,3.3,2.6),.05,(1,.5,.2),GL,.5)])
def fer(p): t=np.clip((p[...,2]+2.6)/5.2,0,1);w=1.0*np.sin(np.clip(t,.03,1)**1.2*math.pi)**.6+.05;q=np.linalg.norm(np.stack([p[...,0]/w,p[...,1]/(w*.55)],-1),axis=-1)-1;return U(.12,np.maximum(q*.45,np.abs(p[...,2])-2.6),box(p,(0,.3,-1.7),(1.6,.05,.45),.05))
emit('fly',[(fer,(-1.75,-.7,-2.7),(1.75,.75,2.7),.06,(1,1,1),ME,.35),(lambda p:box(p,(0,.3,-2.18),(1.5,.05,.05),.03),(-1.6,.2,-2.3),(1.6,.4,-2.1),.04,(1,.12,.06),GL,.4),(lambda p:ell(mir(p),(.45,-.05,2.2),(.14,.09,.2)),(-.65,-.2,1.95),(.65,.1,2.45),.04,(1,.85,.6),GL,.5),(lambda p:ell(p,(0,.33,.5),(.5,.28,1.0)),(-.6,.0,-.6),(.6,.7,1.6),.06,(.02,.05,.06),ME,.4)])
emit('capsule',[(lambda p:np.minimum.reduce([U(.03,cyl(p,(0,s*.42,0),.1,.27,1,.05),cyl(p,(0,s*.52,0),.05,.18,1,.03)) for s in(-1,1)]+[cap(p,(math.sin(i*2.094)*.25,-.4,math.cos(i*2.094)*.25),(math.sin(i*2.094)*.25,.4,math.cos(i*2.094)*.25),.022) for i in range(3)]),(-.32,-.62,-.32),(.32,.62,.32),.018,BR,ME,.4),(lambda p:cap(p,(0,-.3,0),(0,.3,0),.19),(-.22,-.52,-.22),(.22,.52,.22),.035,(.1,1,.85),GL,.5)])
emit('relay',[(lambda p:np.minimum.reduce([U(.2,cap(p,(0,0,0),(0,4.4,0),.7,.32),cyl(p,(0,.15,0),.25,1.2,1,.08)),ell(p,(0,5.3,0),(.7,.55,.7)),tor(p,(0,1.6,0),.66,.09),tor(p,(0,2.9,0),.55,.09)]),(-1.4,-.15,-1.4),(1.4,6,1.4),.055,IR,ME,.3),(lambda p:np.minimum.reduce([cap(p,(math.sin(i*2.094)*.5,5.3,math.cos(i*2.094)*.5),(math.sin(i*2.094)*1.3,6.6,math.cos(i*2.094)*1.3),.08,.03) for i in range(3)]+[tor(p,(0,5.3,0),.72,.07)]),(-1.5,5,-1.5),(1.5,6.8,1.5),.04,BR,ME,.4)])
json.dump(dict(models=HEAD,bones=[[b[0],b[1],*b[2]] for b in BONES]),open('assets/gen/models.json','w'));print(OFF/1e6,'MB')
