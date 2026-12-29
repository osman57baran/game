# Gerçek anatomili insanlar: MakeHuman (CC0) taban ağı, hedefleri, kıyafetleri + SDF zırh ve implantlar.
# MH_HEDEF: makehuman deposundaki data klasörü, MH_VERI: kıyafet/ten dokularının klasörü
import numpy as np,json,os,sys,math
from PIL import Image,ImageFilter
from scipy.spatial import cKDTree
from sdf import *
HD=os.environ.get('MH_HEDEF','/home/user/makehumancommunity/makehuman/makehuman/data/');MD=os.environ.get('MH_VERI','/home/user/mhdata/')
OD='assets/insan/';os.makedirs(OD,exist_ok=True)
BN=['hips','spine','chest','head','armL','foreL','handL','armR','foreR','handR','thighL','shinL','footL','thighR','shinR','footR','skirtL','skirtR','jaw','lid']
PA=[-1,0,1,2,2,4,5,2,7,8,0,10,11,0,13,14,0,0,3,3]
# --- taban ağ
v=[];vt=[];fv=[];ft=[];grp=None
for l in open(HD+'3dobjs/base.obj'):
    if l.startswith('v '): v.append([float(q) for q in l.split()[1:4]])
    elif l.startswith('vt '): vt.append([float(q) for q in l.split()[1:3]])
    elif l[:2] in('g ','o '): grp=l.split()[1]
    elif l.startswith('f ') and grp=='body':
        q=[p.split('/') for p in l.split()[1:]];q=q if len(q)==4 else q+q[:1]
        fv.append([int(p[0])-1 for p in q]);ft.append([int(p[1])-1 for p in q])
BV=np.array(v)*1.;BT=np.array(vt);BF=np.array(fv);BFT=np.array(ft);NB=len(BV)
def hedef(n,_c={}):
    if n not in _c:
        a=np.loadtxt(HD+'targets/'+n+'.target',comments='#',ndmin=2);_c[n]=(a[:,0].astype(int),a[:,1:4]) if a.size else (np.zeros(0,int),np.zeros((0,3)))
    return _c[n]
def govde(cins,yas,kas,kilo,irk='caucasian',ek={}):
    P=BV.copy()
    def ekle(n,w):
        if w>.001: i,d=hedef(n);P[i]+=d*w
    ys={'young':1-yas,'old':yas};ks=dict(zip(('minmuscle','averagemuscle','maxmuscle'),(max(0,-kas),1-abs(kas),max(0,kas))));ws=dict(zip(('minweight','averageweight','maxweight'),(max(0,-kilo),1-abs(kilo),max(0,kilo))))
    for y,a in ys.items():
        ekle(f'macrodetails/{irk}-{cins}-{y}',a)
        for k,b in ks.items():
            for w,c in ws.items(): ekle(f'macrodetails/universal-{cins}-{y}-{k}-{w}',a*b*c);ekle(f'macrodetails/proportions/{cins}-{y}-{k}-{w}-idealproportions',a*b*c*.7)
    for n,w in ek.items(): ekle(n,w)
    return P
SK_=json.load(open(MD+'rigs/default.mhskel'));SB=SK_['bones'];SJ=SK_['joints'];MB=list(SB);MI={b:i for i,b in enumerate(MB)}
WJ=json.load(open(MD+'rigs/default_weights.mhw'))['weights'];BW=np.zeros((NB,len(MB)))
for b,l in WJ.items():
    if not l: continue
    a=np.array(l);BW[a[:,0].astype(int),MI[b]]=a[:,1]
BW/=BW.sum(1,keepdims=True)+1e-9
def ust(b):
    while b: yield b; b=SB[b]['parent']
def esle(b):
    c=list(ust(b));s='L' if b.endswith('.L') else 'R'
    if 'jaw' in c or b in('oris05','oris06.L','oris06.R','oris06','oris07.L','oris07.R') and 'jaw' in c: return'jaw'
    if b.startswith('orbicularis03'): return'lid'
    for q in c:
        k=q.split('.')[0]
        if k in('head','neck03','neck02'): return'head'
        if k in('wrist',): return'hand'+s
        if k.startswith('lowerarm'): return'fore'+s
        if k.startswith('upperarm'): return'arm'+s
        if k in('foot',): return'foot'+s
        if k.startswith('lowerleg'): return'shin'+s
        if k.startswith('upperleg'): return'thigh'+s
        if k in('spine01','spine02','neck01'): return'chest'
        if k in('spine03','spine04'): return'spine'
    return'hips'
M2=np.zeros((len(MB),20))
for b in MB: M2[MI[b],BN.index(esle(b))]=1
def minrot(a,b):
    a=a/np.linalg.norm(a);b=b/np.linalg.norm(b);x=np.cross(a,b);c=a@b;K=np.array([[0,-x[2],x[1]],[x[2],0,-x[0]],[-x[1],x[0],0]]);return np.eye(3)+K+K@K/(1+c)
def eksen(x,a):
    x=x/np.linalg.norm(x);K=np.array([[0,-x[2],x[1]],[x[2],0,-x[0]],[-x[1],x[0],0]]);return np.eye(3)+math.sin(a)*K+(1-math.cos(a))*K@K
def poz(P,kavra):
    J=lambda b,t='head':P[SJ[SB[b][t]]].mean(0)
    T={}
    for s,g in(('L',1),('R',-1)):
        S,E,W_=J('upperarm01.'+s),J('lowerarm01.'+s),J('wrist.'+s);K=J('finger3-1.'+s)
        d1=V(g*.17,-1,-.02);d2=V(g*.10,-1,.10);d3=V(g*.06,-1,.10)
        R1=minrot(E-S,d1);E2=S+R1@(E-S);R2=minrot(R1@(W_-E),d2)@R1;W2=E2+R2@(W_-E);R3=minrot(R2@(K-W_),d3)@R2
        T['arm'+s]=(R1,S,S);T['fore'+s]=(R2,E,E2);T['hand'+s]=(R3,W_,W2)
        H,Kn,An=J('upperleg01.'+s),J('lowerleg01.'+s),J('foot.'+s);l1=V(g*.045,-1,.0);l2=V(g*.015,-1,-.03)
        R4=minrot(Kn-H,l1);K2=H+R4@(Kn-H);R5=minrot(R4@(An-Kn),l2)@R4;A2=K2+R5@(An-Kn);T['thigh'+s]=(R4,H,H);T['shin'+s]=(R5,Kn,K2);T['foot'+s]=(eksen(V(0,1,0),-g*.12),An,A2)
    I=(np.eye(3),np.zeros(3),np.zeros(3));GR=np.zeros((len(MB),3,3));GT=np.zeros((len(MB),3))
    for b in MB:
        R,a,c=T.get(esle(b),I);GR[MI[b]]=R;GT[MI[b]]=c-R@a
    for s,g in(('L',1),('R',-1)): # parmaklar
        R3,W_,W2=T['hand'+s];n=np.cross(J('finger2-1.'+s)-W_,J('finger5-1.'+s)-W_)*g;n/=np.linalg.norm(n) # avuç yönü
        if (J('finger3-3.'+s)-J('finger3-1.'+s))@n<0: n=-n
        for f in range(1,6):
            ch=[f'finger{f}-{k}.{s}' for k in(1,2,3)];R,t=GR[MI['wrist.'+s]],GT[MI['wrist.'+s]]
            for k,b in enumerate(ch):
                a=J(b);dr=J(b,'tail')-a;ax=np.cross(dr,n);ang=kavra[0 if s=='L' else 1]*([.75,1.05,.7][k] if f>1 else [.25,.45,.4][k]);R0=eksen(ax,ang);p=R@a+t;R=R@R0;t=p-R@a;GR[MI[b]]=R;GT[MI[b]]=t
    return lambda X,W:np.einsum('ij,jkl,il->ik',W,GR,X)+W@GT,lambda N,W:np.einsum('ij,jkl,il->ik',W,GR,N),{k:x[2] for k,x in T.items()},J
def oku(yol):
    d=os.path.dirname(MD+yol);n=os.path.basename(yol);z=np.load(MD+yol+'.npz');ref=[];w=[];o=[];sc=[None]*3;dl=set();m=None
    for l in open(MD+yol+'.mhclo',encoding='latin1'):
        q=l.split()
        if not q or q[0]=='#': continue
        if q[0] in('x_scale','y_scale','z_scale'): sc['xyz'.index(q[0][0])]=(int(q[1]),int(q[2]),float(q[3]))
        elif q[0]=='verts' and len(q)<3: m='v'
        elif q[0]=='delete_verts': m='d'
        elif m=='v':
            if q[0].lstrip('-').isdigit():
                if len(q)==1: ref.append([int(q[0])]*3);w.append([1,0,0]);o.append([0,0,0])
                else: ref.append([int(x) for x in q[:3]]);w.append([float(x) for x in q[3:6]]);o.append([float(x) for x in q[6:9]])
            elif ref: m=None
        elif m=='d':
            i=0
            while i<len(q):
                if i+2<len(q) and q[i+1]=='-': dl|=set(range(int(q[i]),int(q[i+2])+1));i+=3
                else: dl.add(int(q[i]));i+=1
    return dict(ref=np.array(ref),w=np.array(w),o=np.array(o),sc=sc,dl=dl,fv=z['fvert'].astype(int),ft=z['fuvs'].astype(int),vt=z['texco'])
def otur(c,P):
    s=np.array([abs(P[a][i]-P[b][i])/d if (q:=c['sc'][i]) and [a:=q[0],b:=q[1],d:=q[2]] else 1. for i in range(3)])
    X=(P[c['ref']]*c['w'][...,None]).sum(1)+c['o']*s;W=np.clip((BW[c['ref']]*c['w'][...,None]),0,None).sum(1);W/=W.sum(1,keepdims=True)+1e-9;return X,W
def normal(X,F):
    n=np.zeros_like(X);t=np.concatenate([F[:,[0,1,2]],F[:,[0,2,3]]]);f=np.cross(X[t[:,1]]-X[t[:,0]],X[t[:,2]]-X[t[:,0]])
    for k in range(3): np.add.at(n,t[:,k],f)
    return n/(np.linalg.norm(n,axis=1,keepdims=True)+1e-12)
def yuz(X,N,W,F,FT,VT,mat):
    # köşe+uv çiftlerini tekilleştir, üçgenle
    pr=np.stack([F.ravel(),FT.ravel()],1);u,inv=np.unique(pr,axis=0,return_inverse=True);q=inv.reshape(-1,4)
    t=np.concatenate([q[:,[0,2,1]],q[:,[0,3,2]]]);t=t[(t[:,0]!=t[:,1])&(t[:,1]!=t[:,2])&(t[:,0]!=t[:,2])]
    w=W[u[:,0]]@M2;o=np.argsort(-w,1)[:,:4];ww=np.take_along_axis(w,o,1);ww/=ww.sum(1,keepdims=True)
    uv=VT[u[:,1]].copy();uv[:,1]=1-uv[:,1];return dict(P=X[u[:,0]],N=N[u[:,0]],uv=uv,C=None,B=o,W=ww,I=t,mat=mat)
_t={}
def doku(kay,ad,boy,f=None,alfa=False):
    if ad in _t: return ad
    _t[ad]=1;p=OD+ad+('.png' if alfa else '.jpg');im=Image.open(MD+kay);im=im.convert('RGBA' if alfa else 'RGB').resize((boy,boy),Image.LANCZOS)
    if f:
        a=np.asarray(im).astype(float)/255;a[...,:3]=np.clip(f(a[...,:3]),0,1);im=Image.fromarray((a*255).astype('uint8'))
    im.save(p,quality=91) if not alfa else im.save(p);return ad
lum=lambda a:a@np.array([.3,.59,.11])
def boya(r,k=1.,g=1.): return lambda a:(np.clip(lum(a)*k,0,1)**g)[...,None]*np.array(r)
def ceket(cr,gr,pr,kc=2.6): # 05 numaralı takım: ceket / gömlek / pantolon ayrı boyanır
    def f(a):
        L=lum(a);j=(a[...,2]-a[...,0])>.05;s=(a[...,0]-a[...,1])>.05;s=np.asarray(Image.fromarray((s*255).astype('uint8')).filter(ImageFilter.MaxFilter(9)).filter(ImageFilter.MinFilter(5)))>0;s&=~j
        o=(L*kc)[...,None]*np.array(cr);o=np.where(s[...,None],(L*2.0+.25)[...,None]*np.array(gr),o);return np.where(j[...,None],(L*1.5)[...,None]*np.array(pr),o)
    return f
HEAD={};OUT=open('assets/gen/insan.bin','wb');OFF=0;MATS={}
def yaz(ad,parc,kem,ek):
    global OFF;L=[]
    for q in parc:
        h=dict(v=len(q['P']),i=q['I'].size,o=OFF,m=q['mat'],c=q['C'] is not None)
        for a in(q['P'],q['N'],q['uv'],q['W'])+((q['C'],) if q['C'] is not None else ()): b=np.asarray(a,np.float32).tobytes();OUT.write(b);OFF+=len(b)
        for a in(q['B'],q['I']): b=np.asarray(a,np.int32).tobytes();OUT.write(b);OFF+=len(b)
        L.append(h)
    HEAD[ad]=dict(y=L,kemik=kem,**ek);print(ad,'üçgen',sum(h['i']//3 for h in L),flush=True)
class Kisi:
    def __init__(s,ad,govde_,ten,kiyafet=[],sac=None,goz='brown',kas_='eyebrow001',kirpik=True,kavra=(.55,1.),basvar=True,tb=1024,elbas=None):
        P=govde_;s.ad=ad;s.parc=[];pz,nz,TJ,J=poz(P,kavra);sil=set();ks=[]
        for k in kiyafet: c=oku(k[0]);sil|=c['dl'];ks.append((c,k))
        X0=pz(P,BW);s.al=0;ys=[X0[np.unique(BF)][:,1].min()]
        N0=nz(normal(P,BF),BW);hep=[]
        for c,k in ks:
            X,W=otur(c,P);N=nz(normal(X,c['fv']),W);X=pz(X,W);ys.append(X[:,1].min());hep.append((X,N,W));s.parc.append(yuz(X,N,W,c['fv'],c['ft'],c['vt'],k[1]))
        s.kiyx=hep
        kal=~np.all(np.isin(BF,list(sil)),axis=1) if sil else np.ones(len(BF),bool)
        govv=X0[BF].mean(1)
        if not basvar: kal&=~(BW@M2)[BF][:,:,[3,18,19]].sum(2).mean(1).__gt__(.5)
        s.parc.append(yuz(X0,N0,BW,BF[kal],BFT[kal],BT,dict(tur='ten',alb=ten)))
        def tak(yol,mat):
            c=oku(yol);X,W=otur(c,P);N=nz(normal(X,c['fv']),W);s.parc.append(yuz(pz(X,W),N,W,c['fv'],c['ft'],c['vt'],mat))
        if basvar:
            tak('eyes/low-poly/low-poly',dict(tur='goz',alb=doku(f'eyes/materials/{goz}_eye.png','goz_'+goz,256)));
            tak(f'eyebrows/{kas_}/{kas_}',dict(tur='tuy',alb=doku(f'eyebrows/{kas_}/{kas_}.png','kas_'+kas_,256,alfa=True)))
            if kirpik: tak('eyelashes/eyelashes02/eyelashes02',dict(tur='tuy',alb=doku('eyelashes/eyelashes02/eyelashes02.png','kirpik',256,alfa=True)))
            tak('teeth/teeth_base/teeth_base',dict(tur='dis',alb=doku('teeth/materials/teeth.png','dis',256)))
        if sac: tak(*sac)
        y0=min(ys);s.y0=y0
        for q in s.parc: q['P']=(q['P']-V(0,y0,0))*.1
        # kemik yerleri
        j=lambda b:(J(b)-V(0,y0,0))*.1;t=lambda k:(TJ[k]-V(0,y0,0))*.1
        G={'hips':(j('upperleg01.L')+j('upperleg01.R'))/2+V(0,.03,0),'spine':j('spine04'),'chest':j('spine02'),'head':j('neck03'),'jaw':j('jaw'),'lid':(j('eye.L')+j('eye.R'))/2}
        for q in TJ: G[q]=t(q)
        for k,g in(('skirtL',1),('skirtR',-1)): G[k]=G['hips']+V(g*.11,-.02,-.02)
        G['hips'][0]=G['spine'][0]=G['chest'][0]=G['head'][0]=G['jaw'][0]=G['lid'][0]=0;s.G=G
        s.goz=(j('eye.L')*V(1,1,1));pf=(pz(P[SJ[SB['finger3-1.R']['head']]],BW[SJ[SB['finger3-1.R']['head']]]).mean(0)-V(0,y0,0))*.1;s.avuc=pf
        # uzaklık alanı için yüzey bulutu
        A=[(q['P'],q['N']) for q in s.parc[:len(ks)]];b=np.unique(BF[kal]);A.append(((X0[b]-V(0,y0,0))*.1,N0[b]));s.pc=np.concatenate([a[0] for a in A]);s.nc=np.concatenate([a[1] for a in A]);s.ag=cKDTree(s.pc);s.W=[(np.concatenate([q['P'] for q in s.parc]),np.concatenate([q['B'] for q in s.parc]),np.concatenate([q['W'] for q in s.parc]))]
        s.ek=[]
    def bd(s,p):
        d,i=s.ag.query(p,k=10,workers=-1);w=1/(d+.004)**2;w/=w.sum(1,keepdims=True);return (w*np.einsum('ikj,ikj->ik',p[:,None]-s.pc[i],s.nc[i])).sum(1)
    def zirh(s,f,lo,hi,h,col,mat,red,kem=None):
        r=yuzey(f,lo,hi,h,red*(.45 if h>.0045 else .7))
        if r is None: print('BOŞ',s.ad);return
        P,N,F=r;C=np.tile([*col,mat],(len(P),1)).astype(float)
        if kem is not None: B=np.tile([BN.index(kem),0,0,0],(len(P),1));W=np.tile([1.,0,0,0],(len(P),1))
        else:
            X,b,w=s.W[0]
            if not hasattr(s,'wt'): s.wt=cKDTree(X)
            _,i=s.wt.query(P);B,W=b[i],w[i]
        s.ek.append((P,N,C,B,W,F))
    def bitir(s,**ek):
        if s.ek:
            n=0;I=[]
            for q in s.ek: I.append(q[5].ravel()+n);n+=len(q[0])
            P=np.concatenate([q[0] for q in s.ek]);N=np.concatenate([q[1] for q in s.ek]);s.parc.append(dict(P=P,N=N,uv=P[:,:2],C=np.concatenate([q[2] for q in s.ek]),B=np.concatenate([q[3] for q in s.ek]),W=np.concatenate([q[4] for q in s.ek]),I=np.concatenate(I),mat=dict(tur='govde')))
        yaz(s.ad,s.parc,[[BN[i],PA[i],*[round(float(x),4) for x in s.G[BN[i]]]] for i in range(20)],dict(avuc=[round(float(x),4) for x in s.avuc],**ek))
# ---- ortak malzemeler
def kum(kl,ad,f,boy=1024,ruf=.8,parlak=0,nor=True):
    p=f'clothes/{kl}/{kl}';m=dict(tur='kumas',alb=doku(p+'_diffuse.png',ad,boy,f),ruf=ruf)
    if nor and os.path.exists(MD+p+'_normal.png'): m['nor']=doku(p+'_normal.png','n_'+kl,1024 if boy>=1024 else 512)
    return(p,m)
def sac(n,ad,f,boy=1024): 
    p=f'hair/{n}/{n}';d='hair/afro01/afro' if n=='afro01' else p;return(p,dict(tur='sac',alb=doku(d+'_diffuse.png',ad,boy,f,True)))
def ten(n,ad,boy=2048,f=None): return doku(f'skins/textures/{n}_diffuse.png' if not n[-1].isdigit() else f'skins/textures/{n[:-1]}_diffuse{n[-1]}.png',ad,boy,f)
AY='clothes/shoes01/shoes01'
def bot(ad='bot',r=(.12,.12,.13)): return(AY,dict(tur='kumas',alb=doku(AY+'_diffuse.png',ad,512,boya(r,1.6)),ruf=.45))
KIR=(1.,.10,.12);CAM=(.05,.85,1.);KEH=(1.,.55,.12);SI=(.055,.06,.07);GR=(.16,.17,.19)
def neon(k,egri,col,r=.006,kal=.004,h=.006,ax=2,yon=1):
    # çizgi, verilen eksen boyunca giysiye izdüşürülür
    m=np.ones(3);m[ax]=0;E=np.array(egri,float);o=E[...,ax].mean();E=E*m;lo=E.reshape(-1,3).min(0)-.03;hi=E.reshape(-1,3).max(0)+.03
    if yon>0: lo[ax]=o-.02;hi[ax]=o+.26
    else: lo[ax]=o-.26;hi[ax]=o+.02
    k.zirh(lambda p:np.maximum(k.bd(p)-kal,np.min([cap(p*m,a,b,r) for a,b in E],0)),lo,hi,h,col,GL,.5)
def implant(k,col,yan=1): # elmacık ve şakakta ince dikiş hatları, şakak yuvası
    e=k.goz*V(yan,1,1);X=lambda x,y:V(yan*x,e[1]+y,0)
    def hat(E,r,kal,c,m,h):
        lo=np.min([np.min(q,0) for q in E],0)-.012;hi=np.max([np.max(q,0) for q in E],0)+.012;lo[2]=-.02;hi[2]=.2
        k.zirh(lambda p:np.maximum(k.bd(p)-kal,np.min([cap(p*V(1,1,0),a,b,r) for a,b in E],0)),lo,hi,h,c,m,.7,'head')
    hat([(X(.024,-.022),X(.046,-.016)),(X(.046,-.016),X(.066,.004)),(X(.040,-.028),X(.052,-.052))],.0011,.0009,(.10,.10,.11),ME,.0018)
    hat([(X(.049,-.0125),X(.060,-.0025))],.0013,.0016,col,GL,.0017)
    hat([(X(.030,-.030),X(.036,-.030)),(X(.040,-.037),X(.044,-.037))],.0012,.0013,col,GL,.0017)
def zirhli(k,agir=False,renk=SI,vurgu=KIR,kask=True):
    G=k.G;ch=G['chest'];hp=G['hips'];hd=G['head'];sh=G['armL'];kal=.05 if agir else .026;w=abs(sh[0])
    ust_=sh[1]+.02;alt=hp[1]+.10
    bd=k.bd
    def yelek(p):
        q=mir(p);r=np.maximum(np.maximum(p[:,1]-ust_-.02,alt-p[:,1]),q[:,0]-(w+.015));r=np.maximum(r,-(np.linalg.norm((p-V(0,hd[1]+.02,.03))/V(1,1,1),axis=1)-.115))
        r=np.maximum(r,-(np.hypot(q[:,1]-(sh[1]-.05),(q[:,0]-w-.05)*1.0)-.075));d=np.maximum(bd(p)-kal,r)
        on=np.maximum(bd(p)-kal-.014,box(p,(0,ch[1]+.04,0),(w*.68,.13,.4),.03));d=np.minimum(d,on);dik=np.abs(p[:,1]-(ch[1]-.045))-.004;return np.maximum(d,-np.maximum(dik,-(d+.008)))
    k.zirh(yelek,(-w-.12,alt-.03,-.28),(w+.12,ust_+.06,.32),.0095,renk,ME*.92,.35)
    cep=bd
    def cepler(p): q=mir(p);return np.minimum.reduce([np.maximum(bd(p)-kal-.035,box(q,(x,alt+.055,.0),(.032,.045,.4),.012)-0+np.maximum(-p[:,2],0)*9) for x in(.045,.125)])
    k.zirh(cepler,(-.2,alt-.02,.02),(.2,alt+.13,.3),.008,GR,LE,.4)
    def omuz(p): q=mir(p);c=V(sh[0]+.03,sh[1]+.0,sh[2]);return np.maximum(bd(p)-kal-.006,ell(q,c,(.085,.095,.10)))
    k.zirh(omuz,(-w-.25,sh[1]-.16,-.2),(w+.25,sh[1]+.16,.2),.009,renk,ME*.92,.4)
    for a,b,r in(('fore','hand',.075),('shin','foot',.085)):
        for s in'LR':
            A,B=G[a+s],G[b+s]
            def plak(p,A=A,B=B,r=r): t=((p-A)@(B-A))/((B-A)@(B-A));return np.maximum(bd(p)-.018,np.maximum(np.abs(t-(.5 if a=='fore' else .42))-(.3 if a=='fore' else .36),cap(p,A+V(0,0,.02),B+V(0,0,.02),r))*.9)
            k.zirh(plak,np.minimum(A,B)-.12,np.maximum(A,B)+.12,.009,renk,ME*.92,.35)
    def diz(p): return np.min([np.maximum(bd(p)-.028,ell(p,G['shin'+s]+V(0,.0,.05),(.06,.075,.07))) for s in'LR'],0)
    k.zirh(diz,G['shinR']-V(.13,.12,.05),G['shinL']+V(.13,.12,.2),.009,GR,ME*.92,.4)
    k.zirh(lambda p:np.maximum(bd(p)-kal-.02,np.minimum(box(p,(0,ch[1]+.105,.2),(w*.42,.006,.2),.004),box(mir(p),(w*.52,ch[1]+.02,-.2),(.006,.09,.2),.004))),(-w,ch[1]-.12,-.3),(w,ch[1]+.16,.33),.006,vurgu,GL,.5)
    k.zirh(lambda p:U(.02,box(p,(0,ch[1]+.03,-.15-kal),(.10,.13,.035),.025),cyl(mir(p),(.06,ch[1]+.03,-.19-kal),.12,.032,1,.01)),(-.14,ch[1]-.16,-.3),(.14,ch[1]+.2,0),.0095,GR,ME*.92,.35,'chest')
    if kask:
        e=k.goz;c=V(0,e[1]+.035,e[2]-.085);R=V(.098,.125,.128)*(1.08 if agir else 1.)
        def kb(p):
            d=ell(p,c,R);q=mir(p);yz=box(p,(0,e[1]-.075,e[2]+.06),(.062 if not agir else .03,.075,.11),.02);d=sub(.008,d,yz);d=np.maximum(d,(e[1]-.085)-p[:,1]);d=U(.012,d,cyl(q,(.098,e[1]-.01,c[2]+.0),.014,.036,0,.008));d=np.minimum(d,box(p,(0,e[1]+.12,c[2]-.02),(.012,.035,.09),.01));return d
        k.zirh(kb,c-V(.15,.17,.17),c+V(.15,.19,.17),.0072,renk,ME*.92,.4,'head')
        k.zirh(lambda p:np.maximum(ell(p,c,R+.006),np.maximum(box(p,(0,e[1]+.002,e[2]+.05),(.082,.017,.12),.008),-ell(p,c,R-.006))),c-V(.14,.1,.17),c+V(.14,.06,.18),.005,vurgu,GL,.6,'head')
W=sys.argv[1:] # yalnız istenenleri üretmek için
def ist(n): return not W or n in W or n.rstrip('0123456789') in W
G_=govde
if ist('mira'):
    k=Kisi('mira',G_('female',.0,.25,-.15,ek={'head/head-oval':.5,'chin/chin-width-decr':.3,'nose/nose-scale-horiz-decr':.3} if os.path.exists(HD+'targets/nose/nose-scale-horiz-decr.target') else {'head/head-oval':.5}),ten('young_lightskinned_female2','ten_mira'),[kum('male_casualsuit05','mira_kiyafet',ceket((.98,.085,.10),(.10,.45,.55),(.20,.21,.26)),2048,.38),bot()],sac('bob01','sac_mira',lambda a:a*1.15+.0),goz='bluegreen',kas_='eyebrow010')
    G=k.G;c=G['chest'];s=G['armL'];implant(k,CAM)
    neon(k,[(V(-.10,s[1]-.06,0),V(0,s[1]-.15,0)),(V(0,s[1]-.15,0),V(.10,s[1]-.06,0)),(V(-.10,s[1]-.11,0),V(0,s[1]-.20,0)),(V(0,s[1]-.20,0),V(.10,s[1]-.11,0)),(V(-.10,s[1]-.16,0),V(0,s[1]-.25,0)),(V(0,s[1]-.25,0),V(.10,s[1]-.16,0))],CAM,.0055,.005,ax=2,yon=-1)
    for q in'LR':
        A,B=G['arm'+q],G['fore'+q];g=1 if q=='L' else -1;neon(k,[(A+V(0,-.05,0),A*.3+B*.7)],CAM,.0055,.005,ax=0,yon=g)
    k.bitir()
if ist('cevat'):
    k=Kisi('cevat',G_('male',.85,-.1,.35),ten('old_lightskinned_male','ten_cevat'),[kum('male_casualsuit05','cevat_kiyafet',ceket((.30,.24,.17),(.55,.42,.22),(.24,.23,.22),2.2),1024,.75),bot('bot_kahve',(.4,.26,.16))],sac('short02','sac_cevat',lambda a:lum(a)[...,None]*1.6*np.array([1,1,1.02])+.22),goz='brown',kas_='eyebrow012',kirpik=False);implant(k,KEH,-1);k.bitir()
if ist('defne'):
    k=Kisi('defne',G_('female',.35,.0,.0,'african'),ten('young_darkskinned_female','ten_defne'),[kum('male_casualsuit05','defne_kiyafet',ceket((.92,.95,.98),(.08,.42,.45),(.15,.17,.20),3.2),1024,.6),bot()],sac('braid01','sac_defne',lambda a:a*1.1),goz='brown',kas_='eyebrow001');implant(k,CAM,-1);G=k.G
    for q,g in(('L',1),('R',-1)): neon(k,[(G['arm'+q]+V(0,-.10,-.04),G['arm'+q]+V(0,-.10,.05)),(G['arm'+q]+V(0,-.125,-.04),G['arm'+q]+V(0,-.125,.05))],CAM,.006,.006,ax=0,yon=g)
    k.bitir()
if ist('deniz'):
    k=Kisi('deniz',G_('male',.0,-.45,-.45),ten('young_lightskinned_male','ten_deniz',1024),[kum('male_casualsuit01','deniz_kiyafet',boya((.80,.86,.92),2.0),1024,.85),bot('bot_beyaz',(.7,.7,.7))],sac('short01','sac_deniz',lambda a:a*1.2),goz='bluegreen',kas_='eyebrow011');implant(k,CAM);k.bitir()
if ist('kaan'):
    k=Kisi('kaan',G_('male',.5,.1,.0),ten('middleage_lightskinned_male','ten_kaan'),[kum('male_elegantsuit01','kaan_kiyafet',lambda a:np.where((lum(a)>.35)[...,None],a,a*np.array([1.5,1.5,1.7])),1024,.55),bot()],sac('short03','sac_kaan',lambda a:lum(a)[...,None]*1.5*np.array([.9,.92,1.])+.1),goz='ice',kas_='eyebrow001',kirpik=False);implant(k,KIR);k.bitir()
if ist('yavuz'):
    k=Kisi('yavuz',G_('male',.25,.75,.15,ek={'head/head-square':.7,'chin/chin-width-incr':.4}),ten('middleage_lightskinned_male','ten_kaan'),[kum('male_casualsuit05','yavuz_kiyafet',ceket((.10,.105,.12),(.45,.05,.06),(.12,.12,.14),2.8),1024,.35),bot()],sac('short04','sac_yavuz',lambda a:a*1.0),goz='grey',kas_='eyebrow012',kirpik=False);implant(k,KIR,-1);G=k.G
    A,B,C=G['armR'],G['foreR'],G['handR']
    def kol(p):
        tb=((p-A)@(B-A))/((B-A)@(B-A));tc=((p-B)@(C-B))/((C-B)@(C-B));ust_=np.maximum(cap(p,A,B,.105),np.maximum(.04-tb,tb-.90));alt_=np.maximum(cap(p,B,C,.095),np.maximum(.08-tc,tc-1.))
        d=np.maximum(k.bd(p)-.016,np.minimum(ust_,alt_));m=np.where(p[:,1]>B[1],np.abs((tb*3.0)%1-.5),np.abs((tc*4.0)%1-.5))*.09-.004;d=np.maximum(d,-np.maximum(m,-(d+.007)));return U(.01,d,ell(p,B+V(0,0,-.01),(.05,.05,.06)))
    k.zirh(kol,np.minimum(A,C)-V(.10,.03,.11),np.maximum(A,C)+V(.03,.05,.12),.0065,(.15,.16,.18),ME,.8)
    neon(k,[(A+V(0,-.04,0),B),(B+V(0,-.03,.01),C+V(0,.04,.01))],KIR,.007,.026,ax=0,yon=-1)
    k.bitir()
for i,(irk,yas,tn) in enumerate([('caucasian',.1,'young_lightskinned_male2'),('african',.2,'young_darkskinned_male')]):
    if ist('asker'):
        k=Kisi(f'asker{i}',G_('male',yas,.55,.05,irk),ten(tn,f'ten_asker{i}',1024),[kum('male_casualsuit01','asker_kiyafet',boya((.42,.45,.50),.95),1024,.85),bot()],goz='grey',kirpik=False);zirhli(k);k.bitir()
if ist('agir'):
    k=Kisi('agir',G_('male',.3,1.,.55),ten('middleage_lightskinned_male','ten_kaan'),[kum('male_casualsuit01','agir_kiyafet',boya((.45,.34,.28),.9),1024,.85),bot()],goz='grey',kirpik=False);zirhli(k,True,(.17,.045,.04),KEH);k.bitir()
if ist('kasap'):
    k=Kisi('kasap',G_('male',.15,.95,-.2,'asian'),ten('young_lightskinned_male3','ten_kasap',1024),[kum('male_casualsuit06','kasap_kiyafet',lambda a:np.where(((a[...,2]-a[...,0])>.06)[...,None],lum(a)[...,None]*np.array([.4,.4,.45]),lum(a)[...,None]*np.array([.16,.16,.18])),1024,.8),bot()],goz='ice',kas_='eyebrow012',kirpik=False,kavra=(1.,1.));G=k.G;e=k.goz
    k.zirh(lambda p:np.maximum(k.bd(p)-.013,np.maximum(p[:,1]-(e[1]-.022),np.maximum((e[1]-.125)-p[:,1],-.0-p[:,2]+.0))),(-.1,e[1]-.15,-.02),(.1,e[1],.2),.0055,SI,ME*.92,.5,'head')
    neon(k,[(V(-.03,e[1]-.075,0),V(.03,e[1]-.075,0)),(V(-.024,e[1]-.092,0),V(.024,e[1]-.092,0)),(V(-.03,e[1]-.058,0),V(.03,e[1]-.058,0))],KIR,.003,.016,.0035)
    for q,g in(('L',1),('R',-1)): A,B,C=G['arm'+q],G['fore'+q],G['hand'+q];k.zirh(lambda p,B=B,C=C:np.maximum(k.bd(p)-.016,cap(p,B,C*.9+B*.1,.09)),np.minimum(B,C)-.1,np.maximum(B,C)+.1,.008,GR,ME*.92,.4);neon(k,[(A+V(0,-.1,.0),B+V(0,.03,0)),(B+V(0,-.02,0),C+V(0,.05,0))],KIR,.005,.02,ax=0,yon=g)
    k.bitir()
if ist('nisanci'):
    k=Kisi('nisanci',G_('male',.35,.0,-.35),ten('middleage_lightskinned_male','ten_kaan'),[kum('male_elegantsuit01','nisanci_kiyafet',lambda a:np.where((lum(a)>.35)[...,None],a*np.array([.75,.08,.08]),a*np.array([.9,.9,1.05])),1024,.6),bot()],('clothes/fedora01/fedora',dict(tur='kumas',alb=doku('clothes/fedora01/materials/fedora_texture_grey.png','fedora',512,boya((.3,.3,.34),1.)),ruf=.8)),goz='ice',kirpik=False);e=k.goz
    k.zirh(lambda p:np.maximum(k.bd(p)-.008,np.maximum(np.abs(p[:,1]-e[1])-.012,.045-p[:,2])),(-.1,e[1]-.03,.02),(.1,e[1]+.03,.2),.004,KIR,GL,.6,'head');k.bitir()
if ist('sivil'):
    SV=[('female',.1,'caucasian','young_lightskinned_female','male_casualsuit01',boya((.9,.25,.5),1.9),('long01',1.4)),('male',.2,'african','young_darkskinned_male','male_casualsuit05',ceket((.95,.62,.10),(.3,.3,.3),(.25,.27,.32)),('afro01',1.)),('male',.8,'asian','old_lightskinned_male2','male_casualsuit03',boya((.15,.55,.6),1.7),('short04',1.)),('female',.5,'asian','middleage_lightskinned_female2','female_elegantsuit01',boya((.5,.45,.75),2.4),('bob02',1.)),('male',.1,'caucasian','young_lightskinned_male','male_casualsuit05',ceket((.22,.30,.42),(.7,.7,.7),(.3,.3,.34)),('short03',1.)),('female',.05,'african','young_darkskinned_female','male_casualsuit05',ceket((.55,.25,.75),(.8,.75,.3),(.16,.16,.2)),('ponytail01',1.))]
    for i,(c,y,ir,tn,kl,f,sc) in enumerate(SV):
        k=Kisi(f'sivil{i}',G_(c,y,0,.0,ir),ten(tn,f'ten_sivil{i}',512),[kum(kl,f'sivil{i}_kiyafet',f,512,.75,nor=False),bot()],sac(sc[0],f'sac_sivil{i}',lambda a,m=sc[1]:a*m,512),kirpik=False,kavra=(.4,.4));k.bitir()
json.dump(HEAD,open('assets/gen/insan.json','w'))
print(OFF/1e6,'MB')
