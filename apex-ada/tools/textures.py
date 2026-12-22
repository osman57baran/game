# Döşenebilir PBR dokular (asfalt, kaya, toprak, çim)
import numpy as np,sys
from PIL import Image
from scipy.spatial import cKDTree
from scipy.ndimage import gaussian_filter
A=sys.argv[1];GR=sys.argv[2];r=np.random.default_rng(4)
def fn(n,b,lo=1,hi=1e9):
    f=np.fft.fftfreq(n)*n;k=np.hypot(*np.meshgrid(f,f));k[0,0]=1;s=np.where((k>=lo)&(k<=hi),k**(-b/2),0);x=np.fft.ifft2(np.fft.fft2(r.standard_normal((n,n)))*s).real;return (x-x.mean())/x.std()
def vor(n,m,k=2):
    p=r.random((m,2))*n;t=cKDTree(p,boxsize=n);y,x=np.mgrid[0:n,0:n];return t.query(np.stack([y.ravel(),x.ravel()],1),k=k,workers=-1)
def nrm(h,s):
    dx=(np.roll(h,-1,1)-np.roll(h,1,1))*s;dy=(np.roll(h,-1,0)-np.roll(h,1,0))*s;l=np.sqrt(dx*dx+dy*dy+1);return np.stack([-dx/l,dy/l,1/l],-1)*.5+.5
def sv(a,f,q=86): Image.fromarray((np.clip(a,0,1)*255+.5).astype('uint8')).save(A+'/'+f,quality=q,subsampling=0 if '_n' in f else 2)
n=1024
# asfalt: agrega taşları + bitüm
d,i=vor(n,26000);d1=d[:,0].reshape(n,n);d2=d[:,1].reshape(n,n);i0=i[:,0].reshape(n,n);sz=r.random(26000);tone=r.normal(.0,1,26000)
e=np.clip((d2-d1)/3.2,0,1);st=(sz[i0]>.28);h=e*(.35+.65*sz[i0])*st;h=gaussian_filter(h,.7,mode='wrap')
lo=fn(n,2.4,2,24);b=.115+.022*lo+.012*fn(n,1,40);al=b+st*e*(.055+.04*tone[i0]);al=np.clip(al,.03,.5)
warm=1+.035*np.tanh(tone[i0]*e);rgb=np.stack([al*warm*1.01,al,al/warm*.985],-1)
sv(np.clip(rgb,0,1)**(1/2.2),'asphalt.jpg',84)
N=nrm(h+.12*fn(n,2,3,60),1.5);N[...,2]=np.clip(.86-.24*h+.05*lo,0,1) # B = pürüzlülük
sv(N,'asphalt_n.jpg',86)
# kaya: çatlaklar + katman
def warp(a,dx,dy):
    y,x=np.mgrid[0:n,0:n];return a[(y+dy).astype(int)%n,(x+dx).astype(int)%n]
H=np.zeros((n,n))
for m,w in((40,1.),(170,.55),(900,.3)):
    d,i=vor(n,m);t=r.random(m)[i[:,0]].reshape(n,n);g=((d[:,1]-d[:,0])).reshape(n,n)/(n/np.sqrt(m));H+=w*(t*.55+np.clip(g*3.5,0,1)*.45)
wx,wy=fn(n,3,2,80)*16,fn(n,3,2,80)*16;H=warp(H,wx,wy);y=np.mgrid[0:n,0:n][0];H+=.22*np.sin(warp(y/n*2*np.pi*9,wx*3,wy*3)*1.0)+.16*fn(n,2.2,4)+.05*fn(n,1,60)
H=gaussian_filter(H,.8,mode='wrap');H=(H-H.min())/(H.max()-H.min());ao=np.clip(.5+(H-gaussian_filter(H,18,mode='wrap'))*2.6,0,1)
c=fn(n,2.6,1,60);base=np.stack([.30+.035*c,.275+.024*c,.245+.012*c],-1)*(.45+.95*ao)[...,None];lich=np.clip(fn(n,1.8,5)-1.1,0,1)[...,None];base=base*(1-lich*.5)+lich*.5*np.array([.33,.33,.2])
sv(np.clip(base,0,1)**(1/2.2),'rock.jpg',82);sv(nrm(H,14),'rock_n.jpg',84)
# toprak/çakıl
d,i=vor(n,5200);t=r.random(5200)[i[:,0]].reshape(n,n);cc=r.normal(0,1,5200)[i[:,0]].reshape(n,n);g=np.clip((d[:,1]-d[:,0]).reshape(n,n)/7,0,1);peb=(t>.55)*np.sqrt(g);H=peb*(t-.3)*1.6+.35*fn(n,2,3)+.1*fn(n,1,60);l=fn(n,2.2,2)
base=np.stack([.33+.03*l,.262+.026*l,.185+.02*l],-1)*(.72+.3*fn(n,1.2,30).clip(-1,1)*.35)[...,None];base=base*(1-peb[...,None]*.8)+peb[...,None]*.8*(np.array([.36,.33,.29])*(1+.22*cc)[...,None])
sv(np.clip(base,0.02,1)**(1/2.2),'dirt.jpg',80);sv(nrm(gaussian_filter(H,.8,mode='wrap'),2.6),'dirt_n.jpg',82)
im=Image.open(GR).convert('RGB').resize((n,n),Image.LANCZOS);g=np.asarray(im)/255.;L=g.mean(-1,keepdims=True)
g=(g*.62+L*np.array([.95,1.,.55])*.38);sv(g,'grass.jpg',80);sv(nrm(gaussian_filter(L[...,0],1,mode='wrap'),5),'grass_n.jpg',80)
