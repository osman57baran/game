# Bütün müzik ve efektler burada sentezlenir (özgün beste, örnek kayıt yok)
import numpy as np,subprocess,os
from scipy.signal import butter,sosfilt,fftconvolve
SR=32000;rng=np.random.default_rng(77);O='assets/audio/'
hz=lambda m:440*2**((m-69)/12)
def lp(x,f,t='low'): return sosfilt(butter(2,np.array(f)/(SR/2),'band' if np.ndim(f) else t,output='sos'),x)
def env(n,a,d): t=np.arange(n)/SR;return np.minimum(t/a,1)*np.exp(-np.maximum(t-a,0)/d)
def osc(f,n,k='sin'):
    p=np.cumsum(np.broadcast_to(f,n))/SR
    return np.sin(2*np.pi*p) if k=='sin' else 2*(p%1)-1 if k=='saw' else np.sign(np.sin(2*np.pi*p)) if k=='sq' else 4*np.abs((p%1)-.5)-1
sw=lambda a,b,n:a*(b/a)**(np.arange(n)/n)
def save(n,x,loop=False):
    x=np.asarray(x);x=x/np.abs(x).max()*.89;(x.T if x.ndim==2 else x)
    ch=2 if x.ndim==2 else 1;raw=(x*32767).astype('<i2').tobytes()
    subprocess.run(['ffmpeg','-y','-loglevel','error','-f','s16le','-ar',str(SR),'-ac',str(ch),'-i','-','-c:a','libvorbis','-q:a','4',O+n+'.ogg'],input=raw,check=True)
IR=np.stack([rng.standard_normal(int(SR*2.4))*np.exp(-np.arange(int(SR*2.4))/SR*2.3) for _ in(0,1)],1);IR/=np.sqrt((IR**2).sum(0))
def wet(x,k=.3): # döngü dikişsiz kalsın diye kuyruk başa sarılır
    if x.ndim==1: x=np.stack([x,x],1)
    w=np.stack([fftconvolve(x[:,c],IR[:,c]) for c in(0,1)],1);n=len(x);r=w[:n].copy();k2=min(len(w)-n,n);r[:k2]+=w[n:n+k2];return x+r*k
BPM=92;S16=60/BPM/4;BARS=16;N=int(BARS*16*S16*SR);calm=np.zeros((N+SR*8,2));fight=np.zeros((N+SR*8,2))
def put(b,t,x,g=1,pan=0): i=int(t*SR);b[i:i+len(x),0]+=x*g*(1-max(pan,0));b[i:i+len(x),1]+=x*g*(1+min(pan,0))
CH=[(38,[50,57,62,66]),(43,[50,55,58,62]),(39,[51,55,58,63]),(38,[50,54,57,62])];SCL=[62,63,66,67,69,70,72,74,75,78,79]
for b in range(BARS):
    root,ch=CH[(b//2)%4];T=b*16*S16
    if b%2==0:
        n=int(34*S16*SR)
        for i,m in enumerate(ch):
            x=sum(osc(hz(m)*(1+d),n,'saw') for d in(-.004,.003,.006));x=lp(x,520+90*i)*np.minimum(np.arange(n)/SR/1.3,1)*np.minimum((n-np.arange(n))/SR/1.2,1);put(calm,T,x,.045,(-1)**i*.5)
    for s in(0,6,10) if b%4<3 else (0,3,6,10,14): n=int(.42*SR);put(calm,T+s*S16,lp(osc(hz(root),n,'saw')+osc(hz(root),n),260)*env(n,.008,.2),.33)
    for s in range(16):
        n=int(.3*SR)
        if s in(0,8): put(calm,T+s*S16,np.sin(2*np.pi*np.cumsum(38+70*np.exp(-np.arange(n)/SR*28))/SR)*env(n,.002,.11),.34)
        if s%4==2: k=int(.05*SR);put(calm,T+(s+.12)*S16,lp(rng.standard_normal(k),7000,'high')*env(k,.001,.012),.05,.3)
        # savaş katmanı
        n=int(.17*SR);put(fight,T+s*S16,lp(osc(hz(root+(12 if s%4==3 else 0)),n,'saw'),[90,900+500*np.sin(b)])*env(n,.004,.07) if 0 else lp(osc(hz(root+(12 if s%4==3 else 0)),n,'saw'),1100)*env(n,.004,.07),.34)
        if s in(0,4,8,12): n=int(.3*SR);put(fight,T+s*S16,np.tanh(2*np.sin(2*np.pi*np.cumsum(44+120*np.exp(-np.arange(n)/SR*34))/SR))*env(n,.001,.1),.5)
        if s in(4,12): n=int(.3*SR);put(fight,T+s*S16,lp(rng.standard_normal(n),[700,5200],'band')*env(n,.001,.07)+osc(sw(260,170,n),n)*env(n,.001,.05),.34)
        k=int(.06*SR);put(fight,T+s*S16,lp(rng.standard_normal(k),6500,'high')*env(k,.001,.014 if s%4 else .03),.1,-.3)
        if s in(3,6,11,14): n=int(.12*SR);put(fight,T+s*S16,osc(sw(420,260,n),n)*env(n,.001,.035),.2,.4)
# ney benzeri ezgi + kanun benzeri tınlama
PH=[[(0,4,6),(6,3,2),(8,2,6),(14,1,2)],[(0,0,10),(12,1,4)],[(0,2,3),(3,3,3),(6,5,8),(14,4,2)],[(0,3,4),(4,2,4),(8,1,3),(11,0,5)]]
for b in range(4,16):
    if b in(11,): continue
    for s,d,l in PH[(b*3)%4 if b<8 else b%4]:
        n=int((l*S16+.35)*SR);f=hz(SCL[d]+(0 if b<12 else 0))*(1+.006*np.sin(np.arange(n)/SR*2*np.pi*5.2)*np.minimum(np.arange(n)/SR/.5,1));x=(osc(f,n)+.3*osc(f*2,n)+.12*osc(f*3,n)+.10*lp(rng.standard_normal(n),[900,3200],'band'))*np.minimum(np.arange(n)/SR/.09,1)*np.minimum((n-np.arange(n))/SR/.3,1);put(calm,(b*16+s)*S16,x,.13,-.15)
for b in range(BARS):
    for s in(0,3,6,8,11,14):
        if rng.random()<.75: n=int(1.1*SR);m=CH[(b//2)%4][1][(s+b)%4]+12;x=sum(osc(hz(m)*h,n)*np.exp(-np.arange(n)/SR*(3+h*2.4))/h for h in(1,2,3,4,5));put(calm,(b*16+s)*S16,x,.055,.5 if s%2 else -.4)
for b,nm,k in((calm,'muzik_sakin',.38),(fight,'muzik_savas',.1)): x=b[:N].copy();x[:SR*8]+=b[N:N+SR*8];save(nm,np.tanh(wet(x,k)*1.1))
def loopn(n,f): x=f(rng.standard_normal(n+SR));k=np.linspace(0,1,SR);y=x[SR//2:SR//2+n].copy();return y
n=SR*6;a=rng.standard_normal((n,2));F=np.fft.rfftfreq(n,1/SR);sh=np.exp(-((np.log(np.maximum(F,1)/2600))/1.1)**2);r=np.stack([np.fft.irfft(np.fft.rfft(a[:,c])*sh,n) for c in(0,1)],1);r/=np.abs(r).max()
for _ in range(420): i=rng.integers(0,n-600);k=500;r[i:i+k,rng.integers(0,2)]+=osc(sw(rng.uniform(1500,4200),900,k),k)*env(k,.001,.004)*rng.uniform(.1,.4)
save('yagmur',r)
n=SR*2;save('motor',np.tanh(sum(osc(55*h,n,'saw')/h for h in(1,2,3))*.7+osc(110,n)*(.6+.4*osc(12,n))))
def nz(n,f,t='band'): return lp(rng.standard_normal(n),f,t)
def tail(x,k=.35,s=1.2): return wet(np.concatenate([x,np.zeros(int(SR*s))]),k)[:,0]
L=lambda s:int(s*SR)
n=L(.3);save('ates',np.tanh(1.6*(osc(sw(1300,110,n),n,'saw')*env(n,.001,.05)+nz(n,[800,6000])*env(n,.001,.025)*1.1+osc(sw(210,48,n),n)*env(n,.001,.09)*1.3)))
n=L(.09);save('isabet',osc(sw(2100,1100,n),n,'tri')*env(n,.001,.02)+nz(n,3000,'high')*env(n,.001,.008)*.5)
n=L(.9);save('patlama',tail(np.tanh(2*(nz(n,900,'low')*env(n,.002,.2)*1.4+osc(sw(150,28,n),n)*env(n,.002,.25)+nz(n,[1500,7000])*env(n,.001,.06)*.5))))
n=L(.3);save('yara',np.tanh(nz(n,700,'low')*env(n,.001,.06)*2+osc(sw(170,60,n),n,'sq')*env(n,.001,.08)*.5))
n=L(.3);save('dusman_ates',osc(sw(620,170,n),n,'sq')*env(n,.003,.07)*.5+osc(sw(1240,300,n),n)*env(n,.003,.05))
n=L(.4);x=rng.standard_normal(n);save('atil',lp(x,[600,3800])*np.sin(np.linspace(0,np.pi,n))**2*np.linspace(1,.3,n))
n=L(.2);save('zipla',nz(n,1200,'low')*env(n,.004,.05)+osc(sw(140,230,n),n)*env(n,.01,.05)*.4)
n=L(.14);save('adim',nz(n,[180,1500])*env(n,.002,.022)+nz(n,[2500,6000])*env(n,.004,.03)*.35)
n=L(1.4);save('yanki',tail(osc(sw(58,540,n),n)*env(n,.02,.4)+nz(n,[400,3600])*env(n,.05,.25)*.5+osc(sw(116,1080,n),n)*env(n,.02,.3)*.3,.6))
def arp(ns,g,l): 
    x=np.zeros(L(len(ns)*g+l));
    for i,m in enumerate(ns): n=L(l);x[L(i*g):L(i*g)+n]+=sum(osc(hz(m)*h,n)*np.exp(-np.arange(n)/SR*(4+3*h))/h for h in(1,2,3))
    return x
save('topla',tail(arp([74,78,81],.07,.5),.4));save('gorev',tail(arp([62,66,69,74,75,78,81],.1,1.1),.5));save('arayuz',arp([79],.01,.09));save('konus',osc(300,L(.05),'tri')*env(L(.05),.004,.014))
n=L(.6);save('isindi',nz(n,4200,'high')*env(n,.01,.16));n=L(1);save('bin',osc(sw(48,190,n),n,'saw')*env(n,.05,.3)*.5+nz(n,[300,1800])*env(n,.05,.2)*.5)
n=L(1.1);save('darbe',tail(np.tanh(2.4*(osc(sw(95,24,n),n)*env(n,.002,.3)+nz(n,600,'low')*env(n,.002,.15)))));n=L(.16);save('hack',osc(sw(500,760,n),n)*env(n,.01,.04))
# --- silahlar ve isabet: patlama + gövde + mekanik + yankı kuyruğu
def silah(ad,par,gov,kuy,l,k,mek=0,sert=2.6):
    n=L(l);x=nz(n,[1200,9000])*env(n,.0004,par)*1.5+nz(n,[180,1400])*env(n,.0006,gov)*1.6+osc(sw(230,46,n),n)*env(n,.0005,gov*1.5)*1.5+nz(n,500,'low')*env(n,.001,gov*2)*1.3
    if mek: j=L(mek);m=L(.05);x[j:j+m]+=nz(m,[2200,7000])*env(m,.0004,.006)*.5+osc(1850,m,'tri')*env(m,.0004,.01)*.2
    save(ad,tail(np.tanh(sert*x),k,kuy))
silah('ates_tabanca',.016,.045,.7,.28,.22,.07);silah('ates_tufek',.012,.032,.6,.22,.20,.045,2.9);silah('ates_pompali',.035,.10,1.1,.5,.34,.0,3.2);silah('ates_dusman',.010,.030,.8,.2,.34,.0,2.2)
n=L(.9);save('ates_rayli',tail(np.tanh(2*(osc(sw(2600,60,n),n,'saw')*env(n,.001,.12)+nz(n,[700,8000])*env(n,.001,.07)*1.3+osc(sw(120,30,n),n)*env(n,.001,.25)*1.6)),.45,1.2))
x=np.zeros(L(.95))
for t_,f_,g_ in((0,2100,.8),(.30,1500,.6),(.62,900,1.),(.68,2600,.9)): m=L(.09);i=L(t_);x[i:i+m]+=(nz(m,[f_*.6,f_*2.4])*env(m,.0005,.012)+osc(f_,m,'tri')*env(m,.0005,.012)*.3+nz(m,400,'low')*env(m,.001,.02)*.6)*g_
save('doldur',x)
n=L(.16);save('etli',np.tanh(1.8*(nz(n,900,'low')*env(n,.0008,.03)*2+nz(n,[1200,4200])*env(n,.0006,.012)*.7+osc(sw(190,70,n),n)*env(n,.001,.04))))
n=L(.32);save('kafa',np.tanh(1.7*(nz(n,1100,'low')*env(n,.0006,.03)*1.8+nz(n,[2500,8000])*env(n,.0004,.018)))+osc(2350,n)*env(n,.0006,.07)*.55+osc(3525,n)*env(n,.0006,.05)*.3)
n=L(.5);save('olum',np.tanh(1.5*(osc(sw(150,38,n),n)*env(n,.001,.13)*1.5+nz(n,700,'low')*env(n,.002,.07)))+osc(sw(1200,1800,n),n)*env(n,.004,.05)*.25)
n=L(.25);save('vizz',nz(n,[2500,6500])*np.exp(-((np.arange(n)/n-.4)/.13)**2)*np.linspace(1,.3,n)+osc(sw(3400,1300,n),n)*np.exp(-((np.arange(n)/n-.4)/.1)**2)*.25)
n=L(.35);save('sekme',osc(sw(3800,1500,n),n)*env(n,.001,.08)*.6+nz(n,3500,'high')*env(n,.0005,.01))
n=L(.25);save('yumruk',np.tanh(2.2*(osc(sw(160,45,n),n)*env(n,.001,.06)*1.5+nz(n,1500,'low')*env(n,.001,.025))))
n=L(.4);save('kalkan',osc(1400,n,'tri')*env(n,.001,.09)+osc(2110,n)*env(n,.001,.12)*.6+nz(n,[2000,6000])*env(n,.001,.02))
n=L(.5);save('hedef',(osc(sw(900,1700,n),n)+.4*osc(sw(1800,3400,n),n))*np.linspace(0,1,n)**.5*np.minimum((n-np.arange(n))/SR/.05,1))
print(os.popen('du -sh assets/audio').read())
