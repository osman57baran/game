# Saydam piksellerin rengini komşulardan doldurur (mipmap kenar halesi olmasın)
import sys,numpy as np
from PIL import Image
from scipy.ndimage import gaussian_filter
src,dst,q=sys.argv[1:4];a=np.asarray(Image.open(src).convert('RGBA')).astype(float)/255;A=(a[...,3:]>.5)*a[...,3:];c=a[...,:3]*A;w=A.copy();out=a[...,:3]*(A>0)
f=(A>0).astype(float)
for s in(1,3,8,24,80):
    n=gaussian_filter(c,(s,s,0));d=gaussian_filter(w,(s,s,0));m=(f<.5)&(d>1e-3);v=n/np.maximum(d,1e-6);out=np.where(m,v,out);f=np.maximum(f,m)
r=np.concatenate([out,a[...,3:]],-1);Image.fromarray((r.clip(0,1)*255+.5).astype('uint8')).save(dst,quality=int(q),exact=True,alpha_quality=90,method=6)
