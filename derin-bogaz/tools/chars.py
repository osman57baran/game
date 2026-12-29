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
ARM=['chest','armL','foreL','handL','armR','foreR','handR'];LEG=['hips','thighL','shinL','footL','thighR','shinR','footR'];TOR=['hips','spine','chest','armL','armR','foreL','foreR','handL','handR']
def human(name,coat,shirt,hairc,skinc,trous,glow,style):
    mira=style=='mira';old=style=='cevat';doc=style=='defne'
    def head(p):
        m=mir(p);d=ell(p,(0,1.715,-.012),(.078,.098,.094));d=U(.03,d,ell(p,(0,1.655,.022),(.052,.055,.058)));d=U(.02,d,cap(p,(0,1.622,.052),(0,1.625,.056),.017)) # kafatası, çene
        d=U(.018,d,ell(m,(.042,1.675,.05),(.024,.022,.022))) # elmacık
        d=U(.014,d,ell(m,(.03,1.723,.071),(.027,.009,.014))) # kaş
        d=sub(.014,d,ell(m,(.0315,1.7,.093),(.018,.0125,.016)))
        d=U(.009,d,cap(p,(0,1.712,.08),(0,1.679,.101),.0065,.0105));d=U(.006,d,ell(m,(.0095,1.676,.09),(.0075,.0065,.009)))
        d=U(.006,d,ell(p,(0,1.6545,.0765),(.021,.0048,.010)),ell(p,(0,1.6465,.0755),(.0175,.0058,.010)));d=sub(.003,d,ell(p,(0,1.6505,.087),(.019,.0011,.007)))
        d=U(.007,d,ell(m,(.081,1.693,-.012),(.009,.027,.017)));return U(.02,d,cap(p,(0,1.64,-.02),(0,1.49,-.015),.046,.056))
    def fcol(p):
        c=np.ones((len(p),3));lip=np.exp(-(((p[:,0])/.02)**2+((p[:,1]-1.6505)/.007)**2+((p[:,2]-.085)/.018)**2)*1.2);c*=(1-lip[:,None]*[.12,.45,.4]);ck=np.exp(-(((np.abs(p[:,0])-.045)/.022)**2+((p[:,1]-1.672)/.02)**2))*(p[:,2]>.03);c*=(1-ck[:,None]*[0,.13,.12]);so=np.exp(-(((np.abs(p[:,0])-.0315)/.02)**2+((p[:,1]-1.701)/.012)**2))*(p[:,2]>.04);return c*(1-so[:,None]*[.3,.36,.36])
    parts=[(head,(-.11,1.46,-.13),(.11,1.84,.13),.0045,skinc,SK,.42,['head','chest'],fcol)]
    parts.append((lambda p:ell(mir(p),(.0315,1.7,.0725),(.0125,.0112,.0118)),(-.05,1.68,.05),(.05,1.72,.09),.0025,(.5,.48,.45),ME*.0+.3,.5,['head']))
    parts.append((lambda p:ell(mir(p),(.0305,1.7,.0815),(.0078,.0084,.0044)),(-.045,1.685,.07),(.045,1.715,.092),.0016,(.10,.05,.03) if not mira else (.03,.09,.08),.3,.6,['head']))
    def lash(p): m=mir(p);return U(.002,cap(m,(.018,1.7045,.0835),(.031,1.7088,.0862),.0026),cap(m,(.031,1.7088,.0862),(.046,1.7035,.0768),.0028,.0014))
    parts.append((lash,(-.055,1.695,.065),(.055,1.72,.095),.0016,(.04,.025,.02),CL,.6,['head']))
    parts.append((lambda p:U(.003,cap(mir(p),(.014,1.729,.0865),(.033,1.7355,.083),.0032),cap(mir(p),(.033,1.7355,.083),(.052,1.728,.066),.0032,.0015)),(-.06,1.715,.055),(.06,1.745,.097),.002,hairc,CL,.6,['head']))
    def hair(p):
        a=np.arctan2(p[...,0],p[...,2]+.02);d=ell(p,(0,1.735,-.024),(.094,.103,.103))-.0035*np.cos(a*22+p[...,1]*30)-.002*np.cos(a*51)
        d=sub(.012,d,ell(p,(0,1.672,.085),(.072,.095,.066)));d=np.maximum(d,1.63-p[...,1]+.3*np.maximum(p[...,2]+.02,0)*2)
        if mira:
            q=p-V(0,1.835,-.085);b=np.linalg.norm(q,axis=-1)-.052-.006*np.cos(np.arctan2(q[...,1],q[...,0])*5+q[...,2]*60);d=U(.012,d,b);m=mir(p);d=U(.008,d,cap(m,(.074,1.735,.045),(.088,1.66,.04),.010,.004),cap(p,(.01,1.80,.066),(.066,1.752,.074),.014,.008),cap(p,(.01,1.80,.066),(-.05,1.765,.076),.014,.007))
        if doc:
            for i in range(-3,4): d=U(.012,d,cap(p,(i*.025,1.74,-.09),(i*.034,1.5+abs(i)*.012,-.085),.024,.012))
        return d
    if not old: parts.append((hair,(-.14,1.45,-.17),(.14,1.92,.12),.005,hairc,LE*.4,.4,['head']))
    else:
        parts.append((lambda p:np.maximum(U(.01,ell(p,(0,1.72,-.02),(.088,.09,.1))),p[...,1]-1.76),(-.12,1.6,-.14),(.12,1.8,.1),.006,hairc,CL,.4,['head'],None));parts[-1]=(lambda p:sub(.01,np.maximum(ell(p,(0,1.72,-.022),(.088,.095,.1)),p[...,1]-1.77),ell(p,(0,1.69,.08),(.09,.12,.08))),)+parts[-1][1:]
        parts.append((lambda p:U(.012,cyl(p,(0,1.80,-.012),.05,.097,1,.03)),(-.12,1.73,-.13),(.12,1.87,.11),.006,(.42,.1,.06),CL,.4,['head']))
        def beard(p): a=np.arctan2(p[...,0],p[...,2]);d=U(.02,ell(p,(0,1.622,.052),(.05,.05,.035)),ell(mir(p),(.05,1.655,.022),(.022,.045,.03)),ell(mir(p),(.016,1.664,.088),(.02,.008,.008)))-.003*np.cos(a*40+p[...,1]*60);return sub(.004,d,ell(p,(0,1.6495,.095),(.02,.005,.02)))
        parts.append((beard,(-.09,1.54,-.03),(.09,1.72,.11),.0045,hairc,CL,.4,['head']))
    # gövde + kollar (palto)
    wr=lambda p:.0032*np.sin(p[...,1]*27+3.1*np.sin(p[...,0]*17)+2.2*np.sin(p[...,2]*23+p[...,1]*9))*np.clip((1.3-np.abs(p[...,1]-1.2)*2),0,1)
    fat=.035 if old else 0
    def torso(p):
        m=mir(p);d=ell(p,(0,1.36,-.008),(.158+fat*.6,.17,.108+fat));d=U(.06,d,ell(p,(0,1.13,0),(.118+fat,.15,.09+fat*1.3)),ell(p,(0,1.0,-.005),(.15+fat*.6,.1,.108+fat)));d=U(.05,d,cap(m,(.04,1.49,-.015),(.165,1.45,-.005),.05,.062))
        if not old: d=U(.03,d,ell(m,(.065,1.35,.075),(.06,.058,.045)))
        d=U(.035,d,cap(m,(.175,1.44,0),(.27,1.18,0),.063,.052));d=U(.02,d,cap(m,(.27,1.18,0),(.337,.985,.014),.052,.047));d=np.minimum(d,cap(m,(.328,1.01,.013),(.34,.975,.015),.057));return d+wr(p)
    parts.append((torso,(-.43,.88,-.19),(.43,1.56,.22),.0085,coat,CL,.45,TOR,lambda p:.92+.2*np.clip((p[:,1]-1.0)*1.2,0,1)))
    # açık yaka / iç giysi
    parts.append((lambda p:np.maximum(ell(p,(0,1.33,.012),(.085,.2,.121+fat*1.4)),-p[...,2]+.05),(-.1,1.1,.03),(.1,1.55,.19),.007,shirt,CL,.4,['spine','chest']))
    def lapel(p): m=mir(p);return U(.01,box(rotx(m,(.075,1.4,.115+fat),.13),(.075,1.4,.112+fat),(.028,.12,.012),.01),tor(p,(0,1.505,-.012),.085,.022))
    parts.append((lapel,(-.15,1.26,-.14),(.15,1.56,.2),.006,tuple(c*.72 for c in coat),LE,.4,['spine','chest']))
    # etek: iç boş, önü açık, kıvrımlı
    bot=.42 if not old else .6
    def skirt(p):
        t=np.clip((1.02-p[...,1])/(1.02-bot),0,1);a=np.arctan2(p[...,0],p[...,2]*1.15);r=.148+fat*.7+.14*t+(.013*t)*np.cos(a*9);d=np.abs(np.hypot(p[...,0],p[...,2]*1.25)-r)-.007;d=np.maximum(d,np.maximum(bot-p[...,1],p[...,1]-1.03));w=.12+.32*t;return np.maximum(d*.8,(w-np.abs(a))*.12)
    parts.append((skirt,(-.38,bot-.02,-.32),(.38,1.05,.32),.0095,tuple(c*.95 for c in coat),CL,.4,['hips','skirtL','skirtR'],lambda p:.75+.3*np.clip((p[:,1]-bot)*2,0,1)))
    parts.append((lambda p:np.abs(np.hypot(p[...,0]/1.18,p[...,2]*1.05)-(.128+fat))-.012+np.maximum(np.abs(p[...,1]-1.03)-.024,0)*2,(-.24,.98,-.2),(.24,1.08,.2),.0065,(.2,.11,.06),LE,.4,['hips']))
    parts.append((lambda p:box(p,(0,1.03,.132+fat*1.3),(.026,.02,.012),.006),(-.04,1.0,.1),(.04,1.06,.2),.005,(.75,.52,.25),ME,.5,['hips']))
    if not old: parts.append((lambda p:np.minimum(box(p,(.17,.97,.03),(.03,.055,.05),.014),box(p,(-.165,.98,-.05),(.028,.045,.04),.012)),(-.21,.9,-.11),(.22,1.05,.1),.007,(.26,.14,.07),LE,.45,['hips']))
    # bacak, bot
    parts.append((lambda p:(lambda m:U(.03,cap(m,(.085,.96,-.005),(.108,.52,.012),.082,.056),cap(m,(.108,.52,.012),(.113,.2,-.012),.056,.043))+.003*np.sin(p[...,1]*33+3*np.sin(p[...,0]*21+p[...,2]*14)))(mir(p)),(-.19,.16,-.11),(.19,1.04,.11),.0085,trous,CL,.4,LEG))
    def boot(p): m=mir(p);d=U(.03,cap(m,(.113,.33,-.012),(.114,.09,-.012),.058,.047),ell(m,(.119,.05,.055),(.046,.05,.115)));d=np.minimum(d,tor(m,(.113,.33,-.012),.055,.011));return np.maximum(d,.0-m[...,1])
    parts.append((boot,(-.2,-.01,-.12),(.2,.38,.2),.0075,(.19,.105,.06),LE,.4,LEG[1:]))
    parts.append((lambda p:np.maximum(ell(mir(p),(.119,.02,.045),(.054,.035,.128)),np.abs(p[...,1]-.012)-.014),(-.2,-.01,-.12),(.2,.04,.2),.007,(.05,.05,.05),LE,.4,['footL','footR']))
    # eller
    def hand(p): m=mir(p);d=ell(m,(.353,.925,.02),(.022,.043,.034));d=U(.012,d,cap(m,(.34,.98,.016),(.35,.94,.02),.028));[0];
    def hand(p):
        m=mir(p);d=U(.014,ell(m,(.353,.925,.02),(.021,.043,.036)),cap(m,(.338,.985,.016),(.35,.94,.02),.028,.025))
        for i in range(4): z=-.006+i*.0165;d=U(.006,d,cap(m,(.357,.895,z),(.362,.86-.006*abs(i-1.5),z+.004),.0095,.0088),cap(m,(.362,.86,z+.004),(.35,.832,z+.006),.0088,.007))
        return U(.01,d,cap(m,(.35,.935,.045),(.345,.89,.068),.0115,.0085))
    if mira:
        parts.append((lambda p:np.where(p[...,0]<0,hand(p),9),(-.41,.81,-.03),(-.3,1.02,.1),.005,(.23,.13,.08),LE,.4,['foreR','handR']))
        parts.append((lambda p:np.where(p[...,0]>0,np.minimum(hand(p),tor(p,(.34,.98,.016),.036,.007)),9),(.29,.81,-.04),(.41,1.02,.1),.005,(.82,.55,.26),ME,.4,['foreL','handL']))
    else: parts.append((hand,(-.41,.81,-.03),(.41,1.02,.1),.0055,skinc,SK,.35,['foreL','foreR','handL','handR']))
    # atkı / ışıklı parçalar
    if mira:
        def scarf(p): a=np.arctan2(p[...,0],p[...,2]);return U(.015,tor(p,(0,1.545,-.008),.075,.03)-.005*np.cos(a*5+p[...,1]*70),tor(p,(0,1.51,.006),.092,.027)-.005*np.cos(a*4-p[...,1]*60))
        parts.append((scarf,(-.16,1.46,-.16),(.16,1.6,.17),.0065,(.95,.2,.1),CL,.4,['chest'],None))
        parts.append((lambda p:cap(p,(-.1,1.85,-.075),(.11,1.825,-.09),.0045),(-.12,1.81,-.11),(.13,1.87,-.05),.0035,(1,.5,.25),GL,.5,['head']))
    parts.append((lambda p:np.minimum(cap(mir(p),(.13,1.502,.048),(.165,1.497,.035),.0065),tor(mir(p),(.329,1.02,.013),.057,.0045)),(-.4,.99,-.06),(.4,1.52,.09),.0045,glow,GL,.4,ARM))
    if doc: parts.append((lambda p:np.minimum(tor(mir(p),(.0325,1.7,.093),.019,.0026,2),cap(p,(-.014,1.702,.096),(.014,1.702,.096),.0024)),(-.06,1.67,.08),(.06,1.73,.11),.0022,(.9,.6,.3),ME,.5,['head']))
    emit(name,parts,True)
human('mira',(.52,.135,.065),(.17,.2,.2),(.045,.02,.014),(.62,.37,.24),(.085,.1,.11),(1,.4,.2),'mira')
human('cevat',(.12,.21,.19),(.55,.46,.34),(.34,.32,.29),(.46,.27,.17),(.14,.12,.1),(1,.55,.2),'cevat')
human('defne',(.30,.27,.21),(.06,.27,.25),(.22,.06,.03),(.36,.2,.12),(.1,.13,.14),(.1,.9,.75),'defne')
# halk: şemsiyeli pelerinliler (tek parça, hafif)
def cloak(p): a=np.arctan2(p[...,0],p[...,2]);t=np.clip((1.45-p[...,1])/1.4,0,1);r=.13+.2*t**.8+.02*t*np.cos(a*7);d=(np.hypot(p[...,0],p[...,2]*1.2)-r)*.85;d=np.maximum(d,np.maximum(.06-p[...,1],p[...,1]-1.42));return U(.07,d,ell(p,(0,1.44,0),(.19,.08,.11)))
def hood(p): return sub(.02,U(.03,ell(p,(0,1.66,-.02),(.115,.14,.13)),ell(p,(0,1.52,0),(.13,.07,.11))),ell(p,(0,1.65,.1),(.075,.1,.09)))
C0=[(cloak,(-.42,.03,-.36),(.42,1.55,.36),.022,(1,1,1),CL,.3),(hood,(-.18,1.42,-.2),(.18,1.84,.16),.013,(.85,.85,.85),CL,.35),(lambda p:ell(p,(0,1.65,.01),(.072,.1,.08)),(-.1,1.53,-.1),(.1,1.77,.11),.016,(.55,.34,.23),SK,.6)]
emit('halk',C0)
def umb(p): q=p-V(.12,1.72,.1);a=np.arctan2(q[...,0],q[...,2]);r=np.hypot(q[...,0],q[...,2]);R_=.95;s=np.abs(np.linalg.norm(q,axis=-1)-R_)-.03;return np.maximum(s,.52-q[...,1]+.03*np.cos(a*8)*(r/.8)-0)
emit('halk2',C0+[(umb,(-.85,2.15,-.9),(1.1,2.76,1.1),.055,(1,1,1),CL,.5),(lambda p:cap(p,(.12,1.05,.16),(.12,2.7,.1),.013),(.08,1.0,.05),(.17,2.75,.2),.02,(.2,.12,.07),LE,.3)])
IR,RD,BR,DK=(.27,.31,.30),(.42,.075,.04),(.78,.5,.22),(.05,.06,.065)
hexa=lambda p,c,h,r:np.maximum(np.maximum(np.abs(p[...,0]-c[0])*.866+np.abs(p[...,2]-c[2])*.5,np.abs(p[...,2]-c[2]))-r,np.abs(p[...,1]-c[1])-h)
# Fener dronu
emit('drone',[(lambda p:np.minimum(U(.03,hexa(p,(0,.48,0),.05,.52),ell(p,(0,.6,0),(.4,.26,.4))),U(.03,hexa(p,(0,-.48,0),.05,.44),ell(p,(0,-.56,0),(.3,.2,.3)))),(-.62,-.8,-.62),(.62,.9,.62),.022,RD,ME,.4),
 (lambda p:np.minimum.reduce([cap(p,(math.sin(i*1.047)*.45,-.46,math.cos(i*1.047)*.45),(math.sin(i*1.047)*.45,.46,math.cos(i*1.047)*.45),.024) for i in range(6)]+[tor(p,(0,.42,0),.45,.028),tor(p,(0,-.42,0),.4,.028),cap(p,(0,.8,0),(0,1.05,0),.05)]),(-.52,-.52,-.52),(.52,1.12,.52),.018,BR,ME,.4),
 (lambda p:ell(p,(0,0,0),(.33,.38,.33)),(-.4,-.42,-.4),(.4,.42,.4),.04,(1,.35,.14),GL,.6),
 (lambda p:np.minimum.reduce([U(.03,cap(p,(s*.42,.55,0),(s*.95,.74,0),.05,.035),tor(p,(s*1.12,.74,0),.3,.035)) for s in(-1,1)]+[cap(p,(0,-.7,0),(0,-.98,.12),.05,.03)]),(-1.5,-1.05,-.4),(1.5,.85,.4),.024,DK,ME,.4)])
emit('rotor',[(lambda p:box(p,(0,0,0),(.28,.008,.035),.004),(-.3,-.02,-.05),(.3,.02,.05),.01,IR,ME,.3)])
# Nöbetçi: gövde, üst/alt bacak
def gt(p): m=mir(p);d=U(.08,ell(p,(0,.34,0),(.4,.36,.31)),ell(p,(0,-.02,-.02),(.24,.2,.2)));d=np.maximum(d,-(np.abs(p[...,1]-.3)-.012)+0*d) if False else d;return np.maximum(d,-np.maximum(np.abs(np.abs(p[...,0])-.16)-.008,-(d+.02)))
emit('guard',[(gt,(-.45,-.25,-.36),(.45,.75,.36),.018,IR,ME,.4),(lambda p:U(.03,ell(mir(p),(.46,.46,0),(.17,.2,.2)),cap(mir(p),(.3,.45,0),(.46,.45,0),.08)),(-.68,.22,-.24),(.68,.7,.24),.018,RD,ME,.4),
 (lambda p:np.minimum(U(.04,ell(p,(0,.86,.02),(.17,.15,.2)),cyl(p,(0,.7,0),.08,.12)),box(p,(0,.97,-.04),(.03,.1,.16),.02)),(-.2,.6,-.24),(.2,1.1,.25),.013,RD,ME,.4),(lambda p:U(.01,box(p,(0,.86,.2),(.11,.022,.03),.018),ell(p,(0,.36,.3),(.07,.07,.03))),(-.14,.27,.14),(.14,.9,.36),.009,(1,.35,.14),GL,.4),
 (lambda p:(lambda m:np.minimum.reduce([cap(m,(.48,.42,0),(.52,.14,.06),.075,.065),cyl(m,(.53,.12,.3),.32,.07,2,.015),tor(m,(.53,.12,.42),.075,.016,2),tor(m,(.53,.12,.55),.075,.016,2)]))(mir(p)),(-.64,.02,-.06),(.64,.52,.65),.016,DK,ME,.4),(lambda p:cyl(mir(p),(.53,.12,.62),.012,.05,2,.004),(-.6,.05,.59),(.6,.19,.65),.01,(1,.35,.14),GL,.4),
 (lambda p:np.minimum(tor(p,(0,.08,0),.27,.035),cap(mir(p),(.12,.5,-.28),(.12,.85,-.36),.05,.035)),(-.36,0,-.42),(.36,.9,.34),.015,BR,ME,.4)])
emit('legU',[(lambda p:U(.04,ell(p,(0,0,0),(.11,.12,.12)),cap(p,(0,-.02,0),(0,-.44,.1),.095,.07)),(-.16,-.56,-.16),(.16,.16,.22),.014,IR,ME,.4),(lambda p:cyl(p,(0,-.46,.105),.1,.075,0,.015),(-.13,-.56,0),(.13,-.36,.2),.013,BR,ME,.4)])
emit('legD',[(lambda p:U(.03,cap(p,(0,0,0),(0,-.46,-.12),.055,.075),ell(p,(0,-.2,.02),(.075,.17,.07))),(-.11,-.56,-.22),(.11,.08,.12),.013,DK,ME,.4),(lambda p:np.maximum(U(.03,ell(p,(0,-.53,-.0),(.12,.08,.22)),cap(p,(0,-.46,-.12),(0,-.52,-.1),.07)),-.57-p[...,1]),(-.15,-.6,-.25),(.15,-.38,.25),.014,RD,ME,.4)])
# direk
emit('pylon',[(lambda p:np.minimum.reduce([U(.1,hexa(p,(0,-1.8,0),.2,1),cap(p,(0,-1.8,0),(0,1,0),.6,.26)),tor(p,(0,.1,0),.52,.08),tor(p,(0,-.7,0),.62,.08)]),(-1.2,-2.1,-1.2),(1.2,1.4,1.2),.045,IR,ME,.3),(lambda p:np.minimum.reduce([cap(p,(math.sin(i*2.094)*.35,.8,math.cos(i*2.094)*.35),(math.sin(i*2.094)*.8,2.4,math.cos(i*2.094)*.8),.09,.03) for i in range(3)]),(-1,.6,-1),(1,2.6,1),.03,BR,ME,.4),(lambda p:ell(p,(0,1.75,0),(.42,.6,.42)),(-.5,1.1,-.5),(.5,2.4,.5),.06,(.1,1,.85),GL,.6)])
# Bekçi
def bc(p):
    d=np.linalg.norm(p,axis=-1)-1.75;a=np.arctan2(p[...,1],p[...,0]);pl=np.minimum(np.abs(np.sin(a*3))*np.hypot(p[...,0],p[...,1])*.33,np.abs(p[...,2]+.2));d=np.maximum(d,-np.maximum(pl-.03,-(d+.1)));return sub(.08,d,cyl(p,(0,0,1.7),.65,1.0,2))
emit('boss',[(bc,(-1.9,)*3,(1.9,1.9,1.9),.06,RD,ME,.45),(lambda p:np.linalg.norm(p,axis=-1)-1.62,(-1.7,)*3,(1.7,1.7,1.7),.12,DK,ME,.4),(lambda p:np.minimum(tor(p,(0,0,1.38),1.03,.13,2),np.minimum.reduce([cap(p,(math.cos(i*.785)*1.03,math.sin(i*.785)*1.03,1.38),(math.cos(i*.785)*.62,math.sin(i*.785)*.62,1.68),.07,.03) for i in range(8)])),(-1.25,-1.25,1.2),(1.25,1.25,1.8),.035,BR,ME,.4),(lambda p:ell(p,(0,0,1.15),(.72,.72,.52)),(-.8,-.8,.6),(.8,.8,1.72),.08,(1,.3,.1),GL,.6),
 (lambda p:np.minimum.reduce([U(.1,cap(p,(math.sin(i*1.047)*1.1,-1.2,math.cos(i*1.047)*1.1),(math.sin(i*1.047)*1.75,-2.2,math.cos(i*1.047)*1.75),.17,.12),cap(p,(math.sin(i*1.047)*1.75,-2.2,math.cos(i*1.047)*1.75),(math.sin(i*1.047)*1.35,-3.7,math.cos(i*1.047)*1.35),.13,.02)) for i in range(6)]),(-2,-3.8,-2),(2,-.95,2),.05,IR,ME,.35)])
for i,R in enumerate((2.7,3.4,4.2)):
    emit(f'ring{i}',[(lambda p:np.maximum(np.abs(np.hypot(p[...,0],p[...,1])-R)-.13,np.abs(p[...,2])-.24)-.02,(-R-.3,-R-.3,-.3),(R+.3,R+.3,.3),.07,[IR,BR,RD][i],ME,.3),(lambda p:np.minimum.reduce([box(p,(math.cos(j*.785)*R,math.sin(j*.785)*R,0),(.26,.26,.36),.06) for j in range(8)]),(-R-.4,-R-.4,-.4),(R+.4,R+.4,.4),.07,DK,ME,.4),(lambda p:np.minimum.reduce([ell(p,(math.cos(j*.785+.39)*R,math.sin(j*.785+.39)*R,0),(.12,.12,.32)) for j in range(8)]),(-R-.3,-R-.3,-.35),(R+.3,R+.3,.35),.07,(1,.35,.14),GL,.7)])
# Zıpkın tabancası (z ileri, kabza orijinde)
emit('gun',[(lambda p:U(.01,box(p,(0,.05,.1),(.017,.028,.13),.01),box(rotx(p,(0,0,0),.22),(0,-.02,0),(.014,.055,.022),.01)),(-.03,-.1,-.06),(.03,.1,.26),.0045,(.2,.23,.23),ME,.4),(lambda p:np.minimum.reduce([cyl(p,(0,.056,.33),.13,.011,2,.004),tor(p,(0,.056,.25),.026,.005,2),tor(p,(0,.056,.31),.023,.005,2),tor(p,(0,.056,.37),.02,.005,2)]),(-.04,.02,.18),(.04,.1,.48),.0045,BR,ME,.4),(lambda p:np.minimum(cap(p,(0,.056,.44),(0,.056,.54),.012,.001),box(p,(0,.082,.08),(.006,.006,.07),.004)),(-.02,.03,0),(.02,.1,.56),.004,(.15,1,.85),GL,.4)])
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
