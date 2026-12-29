# İşaretli uzaklık alanı ilkelleri ve yüzey çıkarma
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
def yuzey(f,lo,hi,h,red):
    lo,hi=V(*lo),V(*hi);ax=[np.arange(lo[i],hi[i]+h,h) for i in range(3)];g=np.stack(np.meshgrid(*ax,indexing='ij'),-1);sh=g.shape[:3];d=f(g.reshape(-1,3)).reshape(sh)
    if d.min()>0: return None
    P,F,_,_=marching_cubes(d,0,spacing=(h,)*3);P=(P+lo).astype(np.float32);F=F.astype(np.int64)
    if red<1: P,F=fs.simplify(P,F,target_reduction=1-red,agg=4)
    P=P.astype(float);e=h*.35;N=np.stack([f(P+np.eye(3)[i]*e)-f(P-np.eye(3)[i]*e) for i in range(3)],-1);N/=np.linalg.norm(N,axis=1,keepdims=True)+1e-9
    a,b,c=P[F[:,0]],P[F[:,1]],P[F[:,2]];fl=(np.einsum('ij,ij->i',np.cross(b-a,c-a),N[F].sum(1))>0);F=F.copy();F[fl]=F[fl][:,[0,2,1]]
    return P,N,F
