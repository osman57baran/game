# Kenti üretir: assets/gen/city.bin + city.json + ışık/maske/harita/tabela dokuları
import numpy as np, json, math, random
from PIL import Image, ImageDraw, ImageFont, ImageFilter
R=random.Random(3077); H=240; OUT='assets/gen/'
rr=R.uniform; pick=R.choice
HOME=(-34,14); CLINIC=(-36,34); AR=(120,-120); ARR=37
sx=lambda z:10+30*math.sin(z/70)
def water(x,z):
    x=np.asarray(x,float);z=np.asarray(z,float)
    w=np.abs(x-(10+30*np.sin(z/70)))<32
    for c in(-120,40): w|=(np.abs(z-c)<4.2)&(np.abs(x)<200)&~((z>0)&(x<-22)&(x>-46))
    for c in(-160,160): w|=np.abs(x-c)<4.2
    w|=(np.abs(x)>H-2)|(np.abs(z)>H-2)
    return w&~(np.hypot(x-AR[0],z-AR[1])<ARR+2)
B={}   # (hücre,malzeme)->[pos,nor,tan,uv,uv2,col,idx]
def buf(x,z,m):
    k=(int((x+H)//80) if abs(x)<H else 9,int((z+H)//80) if abs(z)<H else 9,m)
    return B.setdefault(k,[[],[],[],[],[],[],[]])
def quad(m,P,n,uv,uv2,col,at=None):
    P=[list(p) for p in P]; c=at or (P[0][0],P[0][2]); b=buf(c[0],c[1],m);k=len(b[0])
    t=np.subtract(P[1],P[0]);t=t/(np.linalg.norm(t)+1e-9)
    b[0]+=P;b[1]+=[list(n)]*4;b[2]+=[[*t,1.0]]*4;b[3]+=uv;b[4]+=uv2;b[5]+=[list(col)]*4;b[6]+=[k,k+2,k+1,k,k+3,k+2]
def box(m,x,y,z,w,h,d,col=(1,1,1,1),top=None,at=None,bays=None,sd=(0,0)):
    a,b,c,e,t=x-w/2,x+w/2,z-d/2,z+d/2,y+h; at=at or(x,z); col=col if len(col)==4 else(*col,1); top=top or m
    for P,n,l in(([(a,y,e),(b,y,e),(b,t,e),(a,t,e)],(0,0,1),w),([(b,y,c),(a,y,c),(a,t,c),(b,t,c)],(0,0,-1),w),([(b,y,e),(b,y,c),(b,t,c),(b,t,e)],(1,0,0),d),([(a,y,c),(a,y,e),(a,t,e),(a,t,c)],(-1,0,0),d)):
        nb=max(1,round(l/3.6)) if bays else l; s=sd
        quad(m,P,n,[[s[0],y/4+s[1]],[s[0]+nb,y/4+s[1]],[s[0]+nb,t/4+s[1]],[s[0],t/4+s[1]]],[[0,y],[l,y],[l,t],[0,t]],col,at)
    u=[[a,e],[b,e],[b,c],[a,c]]
    quad(top,[(a,t,e),(b,t,e),(b,t,c),(a,t,c)],(0,1,0),u,u,col if top==m else(.8,.8,.8,1),at)
    if y>.4: quad(top,[(a,y,c),(b,y,c),(b,y,e),(a,y,e)],(0,-1,0),u,u,col if top==m else(.8,.8,.8,1),at)
def lathe(m,x,y,z,prof,seg,col,at=None):
    b=buf(*(at or(x,z)),m);k0=len(b[0])
    for i,(r,h) in enumerate(prof):
        p=prof[max(i-1,0)];q=prof[min(i+1,len(prof)-1)];nr,ny=q[1]-p[1],p[0]-q[0];l=math.hypot(nr,ny)+1e-9
        if ny<0 and nr<0: nr,ny=-nr,-ny
        for j in range(seg+1):
            a=j/seg*math.tau;b[0].append([x+math.cos(a)*r,y+h,z+math.sin(a)*r]);b[1].append([math.cos(a)*nr/l,ny/l,math.sin(a)*nr/l]);b[2].append([-math.sin(a),0,math.cos(a),1]);b[3].append([j/seg*4,h/4]);b[4].append([j/seg*r*6.28,h]);b[5].append(list(col) if len(col)==4 else[*col,1])
    for i in range(len(prof)-1):
        for j in range(seg):
            a=k0+i*(seg+1)+j;c=a+seg+1;b[6]+=[a,a+1,c,a+1,c+1,c]
def ball(m,x,y,z,r,col,seg=8): lathe(m,x,y-r,z,[(r*math.sin(t*math.pi/5)+1e-4,r*(1-math.cos(t*math.pi/5))) for t in range(6)],seg,col)
col_=[];props={};lights=[];shards=[];reds=[]
def prop(n,x,y,z,ry=0,s=1): props.setdefault(n,[]).append([round(v,3) for v in(x,y,z,ry,s)])
def solid(x,z,w,d,h,y=0): col_.append([round(v,2) for v in(x,z,w,d,h,y)])
def light(x,z,r,c,i): lights.append((x,z,r,c,i))
WARM=(1,.46,.12);COR=(1,.07,.26);TEAL=(.03,.62,1.);CREAM=(.50,.16,1.);siper=[]
LC=[WARM,COR,TEAL,CREAM]
N='ÇAY,ANI AL SAT,BALIK,SİBER ORGAN,HAMAM,MARTI BAR,ANI ALINIR,KAYIK,NOODLE,UYKU KAPSÜLÜ,LODOS,TAMİR,NAR SUYU,OTEL MERCAN,NÖRO,POYRAZ,TÜFEK,SARNIÇ,DÜŞ EVİ,BERBER,KAHVE,İSKELE 9,KLONLA,LOKANTA,REHİN,DERİN,PROTEZ,KEDİ,YELKEN,ÇİP,7/24 AÇIK,TUZ'.split(',')
DN='SARNIÇ,HAFIZA,DERİN,NÖRON,OTEL,KARAOKE,BAR 77,PROTEZ,DÖNER,YANKI,LİMAN,SİBER,BORSA,GECE,ORGAN,RÜYA'.split(',')
SC=[1,0,2,3]
NC=['#ff1f52','#ff8a1f','#19b4ff','#9a4dff']
def signs():
    S=Image.new('RGB',(2048,4096),(2,3,6));f=ImageFont.truetype('assets/title.ttf',84);bul=lambda t,r,k:Image.fromarray(np.clip(np.asarray(t).astype(int)+np.asarray(t.filter(ImageFilter.GaussianBlur(r)))*k,0,255).astype('uint8'))
    for i,n in enumerate(N):
        t=Image.new('RGB',(512,256),(2,3,6));d=ImageDraw.Draw(t);c=NC[(i*7+(i>>2))%4]
        bb=d.textbbox((0,0),n,font=f);T=Image.new('L',(bb[2]-bb[0]+8,bb[3]-bb[1]+8));ImageDraw.Draw(T).text((4-bb[0],4-bb[1]),n,font=f,fill=255);s=min(430/T.width,120/T.height);T=T.resize((int(T.width*s),int(T.height*s)))
        if i%5==2: d.rectangle((12,20,500,236),fill=c);t.paste((6,8,14),((512-T.width)//2,(256-T.height)//2),T)
        else:
            d.polygon([(16,24),(496-40*(i%2),24),(496,24+40*(i%2)),(496,232),(16+40*(i%3>0),232),(16,232-40*(i%3>0))],outline=c,width=7);t.paste('#ffffff' if i%3==0 else c,((512-T.width)//2,(256-T.height)//2),T)
            for q in range(3): d.rectangle((40+q*18,206,50+q*18,212),fill=NC[(i+q)%4])
        S.paste(bul(t,14,.6),(i%4*512,(i>>2)*256))
    for i,n in enumerate(DN): # dikey tabelalar
        t=Image.new('RGB',(256,1024),(2,3,6));d=ImageDraw.Draw(t);c=NC[i%4];c2=NC[(i+2)%4];L=[q for q in n];h=880/len(L)
        d.rectangle((14,14,242,1010),outline=c2 if i%2 else c,width=8)
        if i%3==0: d.rectangle((28,28,228,996),fill=c)
        for q,ch in enumerate(L):
            if ch==' ': continue
            g=ImageFont.truetype('assets/title.ttf',int(min(150,h*1.02)));b=d.textbbox((0,0),ch,font=g);d.text((128-(b[0]+b[2])/2,72+h*(q+.5)-(b[1]+b[3])/2),ch,font=g,fill='#070912' if i%3==0 else c if i%2 else '#ffffff')
        S.paste(bul(t,16,.7),(i%8*256,2048+(i>>3)*1024))
    S.save(OUT+'signs.png')
def dikey(x,y,z,nx,nz,h,at): # cepheye dik uzun tabela
    i=R.randrange(16);u,v=i%8/8,.5+(i>>3)/4;w=h/4;s=R.random()*.85
    for q in(1,-1):
        px,pz=nz*q,-nx*q;a,b=(.35,.35+w) if (np.cross((nx,0,nz),(0,1,0))@np.array((px,0,pz)))>0 else(.35+w,.35)
        A=(x+nx*a+px*.14,z+nz*a+pz*.14);Bn=(x+nx*b+px*.14,z+nz*b+pz*.14)
        quad('sign',[(A[0],y,A[1]),(Bn[0],y,Bn[1]),(Bn[0],y+h,Bn[1]),(A[0],y+h,A[1])],(px,0,pz),[[u,v+.25],[u+.125,v+.25],[u+.125,v],[u,v]],[[0,0],[1,0],[1,4],[0,4]],(1,1,1,s),at)
    box('trim',x+nx*(.35+w/2),y-.1,z+nz*(.35+w/2),abs(nx)*(w+.1)+.24*abs(nz),h+.2,abs(nz)*(w+.1)+.24*abs(nx),(.07,.08,.09),at=at)
    for e in(.15,.85): box('trim',x+nx*.18,y+h*e,z+nz*.18,.4,.12,.4,(.1,.1,.11),at=at)
    light(x+nx*2.2,z+nz*2.2,14,LC[[1,0,2,3][i%4]],.9)
def holo(x,y,z,nx,nz,w,h,at,o=1.2): # hareketli hologram reklam
    tx,tz=nz,-nx;t=R.randrange(6);P=lambda a,b:(x+nx*o+tx*a*w/2,y+b*h,z+nz*o+tz*a*w/2)
    quad('holo',[P(-1,0),P(1,0),P(1,1),P(-1,1)],(nx,0,nz),[[0,1],[1,1],[1,0],[0,0]],[[0,0],[w,0],[w,h],[0,h]],((t+.5)/6,R.random(),w/h/3,1),at)
    if y<30: light(x+nx*4,z+nz*4,20,[TEAL,COR,CREAM,TEAL,COR,WARM][t],.8)
def siperkoy(x,z,ry=0,t=0):
    if water(x,z) or blocked(x,z,1.6) or math.hypot(x-HOME[0],z-HOME[1])<5: return
    w,d=((2.6,.62) if t==0 else(1.5,1.3));w,d=(d,w) if ry else(w,d);at=(x,z)
    if True: prop('siper_a' if t==0 else 'siper_b',x,0,z,(math.pi/2 if t==0 and not ry else 0)+(math.pi if R.random()<.5 else 0))
    elif t==0:
        box('trim',x,0,z,w+(.0 if ry else .06)+(.34 if ry else 0),.32,d+(.34 if not ry else .06),(.30,.31,.33),at=at);box('trim',x,.32,z,w,.78,d,(.36,.37,.39),at=at);box('glow',x,.74,z,w+(.02 if ry else -.5),.05,d+(.02 if not ry else -.5),(*pick([COR,WARM,TEAL]),1.2),at=at)
    else:
        box('trim',x,0,z,w,1.12,d,pick([(.11,.12,.14),(.32,.08,.07),(.10,.17,.22)]),at=at)
        for e in(-1,1): box('trim',x+e*(w/2-.06),0,z,.14,1.18,d+.08,(.2,.21,.23),at=at)
        box('glow',x,.9,z,w*.6,.05,d+.02,(*pick([COR,WARM,TEAL]),1.2),at=at)
    solid(x,z,w,d,1.12);siper.append([round(x,2),round(z,2),1.25])
def sign(x,y,z,nx,nz,w,at,out=.32):
    i=R.randrange(32);h=w/2;u,v=i%4/4,(i>>2)/16;tx,tz=nz,-nx;s=R.random()
    def P(a,b,o): return(x+nx*o+tx*a*w/2,y+b*h/2,z+nz*o+tz*a*w/2)
    quad('sign',[P(-1,-1,out),P(1,-1,out),P(1,1,out),P(-1,1,out)],(nx,0,nz),[[u,v+.0625],[u+.25,v+.0625],[u+.25,v],[u,v]],[[0,0],[1,0],[1,1],[0,1]],(1,1,1,s),at)
    box('trim',x+nx*out*.5,y-h/2,z+nz*out*.5,abs(tx)*w+abs(nx)*(out-.04),h,abs(tz)*w+abs(nz)*(out-.04),(.12,.13,.13),at=at)
    if y<11: light(x+nx*2,z+nz*2,10,LC[SC[(i*7+(i>>2))%4]],.55*w/5)
def blade(x,y,z,nx,nz,at): # duvara dik, iki yüzlü tabela
    i=R.randrange(32);u,v=i%4/4,(i>>2)/16;w=2.6;h=1.3;s=R.random()
    for q in(1,-1):
        px,pz=nz*q,-nx*q
        A=[(x+nx*(.3 if q*1>0 else .3+w)+px*.09,y,z+nz*(.3 if q>0 else .3+w)+pz*.09),(x+nx*(.3+w if q>0 else .3)+px*.09,y,z+nz*(.3+w if q>0 else .3)+pz*.09)]
        n=(px,0,pz)
        e=np.cross(np.subtract(A[1],A[0]),(0,1,0))
        if np.dot(e,n)<0: A=A[::-1]
        quad('sign',[A[0],A[1],(A[1][0],y+h,A[1][2]),(A[0][0],y+h,A[0][2])],n,[[u,v+.0625],[u+.25,v+.0625],[u+.25,v],[u,v]],[[0,0],[1,0],[1,1],[0,1]],(1,1,1,s),at)
    box('trim',x+nx*(.3+w/2),y,z+nz*(.3+w/2),abs(nx)*w+.14*abs(nz),h,abs(nz)*w+.14*abs(nx),(.12,.13,.13),at=at)
    light(x+nx*1.8,z+nz*1.8,9,LC[SC[(i*7+(i>>2))%4]],.45)
def building(x,z,w,d,hh):
    at=(x,z);st=R.choices([0,1,2,3],[5,3,2,1.4] if hh<34 else [7,3,.6,.8])[0];k=rr(.7,1.1);tint=pick([(1,1,1),(.9,.92,1.05),(.8,.92,1.1),(.95,.9,1.05),(1.0,.88,.85)]);c=(tint[0]*k,tint[1]*k,tint[2]*k,R.random());sd=(R.randrange(40),R.randrange(10))
    solid(x,z,w,d,hh);lc=pick(LC);lc3=tuple(v for v in lc)
    box('shop',x,0,z,w,4,d,c,'roof',at,True,sd)
    box('trim',x,0,z,w+.3,.55,d+.3,(.35,.34,.32),at=at);box('trim',x,3.75,z,w+.7,.35,d+.7,(.42,.4,.37),at=at)
    y,cw,cd=4,w,d;n=3 if hh>36 else 2 if hh>20 else 1
    for i in range(n):
        h=hh-y if i==n-1 else max(4,round(hh*rr(.32,.5)/4)*4)
        if h<=0: break
        box(f'wall{st}',x,y,z,cw,h,cd,c,'roof',at,True,sd);
        if i==0:
            for nx,nz,o,L in((1,0,cw/2,cd),(-1,0,cw/2,cd),(0,1,cd/2,cw),(0,-1,cd/2,cw)):
                nb=max(1,round(L/3.6));bw=L/nb
                for f in range(min(int(h/4),6)):
                    if st!=1 or True: box('trim',x+nx*(o+.06),y+f*4-.09,z+nz*(o+.06),.14 if nx else L+.1,.18,.14 if nz else L+.1,(.45,.43,.4),at=at)
                    for b in range(nb):
                        s=(b+.5)*bw-L/2;px,pz=x+nx*o+(nz*s),z+nz*o+(-nx*s)
                        q=R.random()
                        if q<(.34 if st in(0,1) else .1): # balkon
                            W=bw*.74;D=1.05;X,Z=px+nx*D/2,pz+nz*D/2;cc=pick([(.5,.46,.4),(.3,.36,.36),(.55,.3,.22)])
                            box('det',X,y+f*4+.12,Z,D if nx else W,.14,D if nz else W,cc,at=at)
                            for e in(-1,1): box('det',X+nz*e*W/2,y+f*4+.26,Z+nx*e*W/2,D if nx else .05,.9,D if nz else .05,(.13,.16,.16),at=at)
                            fx,fz=px+nx*D,pz+nz*D;box('det',fx,y+f*4+1.1,fz,.06 if nx else W,.06,.06 if nz else W,(.2,.22,.22),at=at)
                            for g in range(5): 
                                t=(g/4-.5)*W;box('det',fx+nz*t,y+f*4+.26,fz-nx*t,.035,.86,.035,(.13,.16,.16),at=at)
                            if R.random()<.3: box('det',fx+nx*.05,y+f*4+.35,fz+nz*.05,.04 if nx else W*.5,.85,.04 if nz else W*.5,pick([(.6,.16,.1),(.1,.4,.38),(.7,.5,.22),(.6,.58,.5)]),at=at)
                        elif q<.4 and f<3 and R.random()<.35: prop('exterior_aircon_unit',px+nx*.02+nz*bw*.36,y+f*4+.35,pz+nz*.02-nx*bw*.36,math.atan2(nx,nz))
                if R.random()<.7: # boru
                    s=L/2-.3;box('det',x+nx*(o+.1)+nz*s,4,z+nz*(o+.1)-nx*s,.16,h,.16,(.3,.2,.16),at=at)
        y+=h
        box('trim',x,y-.35,z,cw+.8,.35,cd+.8,(.46,.44,.4),at=at)
        for nx,nz,o,L in((1,0,cw/2,cd),(-1,0,cw/2,cd),(0,1,cd/2,cw),(0,-1,cd/2,cw)): box('trim',x+nx*(o+.2),y,z+nz*(o+.2),.2 if nx else L+.6,.8,.2 if nz else L+.6,(.4,.39,.36),at=at)
        if R.random()<.55: box('glow',x,y-.5,z,cw+.5,.14,cd+.5,(*lc3,1.1),at=at)
        if R.random()<.5:
            for e in(-1,1):
                for g in(-1,1):
                    if R.random()<.6: box('glow',x+e*(cw/2+.02),y-h,z+g*(cd/2+.02),.16,h-.8,.16,(*lc3,1.1),at=at)
        if i<n-1: cw*=rr(.64,.85);cd*=rr(.64,.85)
    q=R.random();m=min(cw,cd)
    if q<.3:
        r=m*.4;lathe('dome',x,y,z,[(r*1.05,0),(r*1.05,.9)]+[(r*math.cos(t/8*1.5708)+.01,.9+r*.9*math.sin(t/8*1.5708)) for t in range(9)],24,(.32,.62,.58));lathe('glow',x,y+.7,z,[(r*1.08,0),(r*1.08,.12)],24,(*WARM,1));lathe('trim',x,y+.9+r*.88,z,[(.1,0),(.05,1.6),(.18,1.8),(.02,2.4)],6,(.7,.5,.25))
    else:
        for _ in range(R.randrange(1,4)):
            X,Z=x+rr(-.32,.32)*cw,z+rr(-.32,.32)*cd
            if R.random()<.5: lathe('trim',X,y+.6,Z,[(.01,1.75),(1.0,1.6),(1.0,0)][::-1],12,(.42,.25,.17))
            else: box('trim',X,y,Z,rr(1.2,2.6),rr(1,2.2),rr(1.2,2.6),(.35,.38,.37),at=at)
        if q>.5: a=rr(6,16);lathe('trim',x-m*.2,y,z,[(.13,0),(.04,a)],5,(.25,.28,.28));reds.append([round(x-m*.2,2),round(y+a,2),round(z,2)])
    for nx,nz,o,L in((1,0,w/2,d),(-1,0,w/2,d),(0,1,d/2,w),(0,-1,d/2,w)):
        g=R.random()
        if g<.42: sign(x+nx*o,5.3,z+nz*o,nx,nz,min(L*.55,rr(3.4,5)),at)
        elif g<.6: blade(x+nx*o+nz*L*.3,rr(5,9),z+nz*o-nx*L*.3,nx,nz,at)
        if R.random()<.62: dikey(x+nx*o+nz*L*R.choice([-.38,.38]),R.choice([4.6,6,8.5]),z+nz*o-nx*L*0+nx*L*R.choice([-.38,.38]) if nx else z+nz*o,nx,nz,rr(6,min(13,max(6.5,hh*.5))),at)
        if hh>22 and R.random()<.30: w_=min(L*.8,rr(7,12));holo(x+nx*o,rr(10,max(11,hh*.45)),z+nz*o,nx,nz,w_,w_*rr(1.1,1.5),at)
        if R.random()<.3 and hh>20: sign(x+nx*o,rr(12,min(hh*.4,26)),z+nz*o,nx,nz,min(L*.8,rr(6,10)),at,.6)
        light(x+nx*(o+1.6),z+nz*(o+1.6),max(7,L*.75),pick([WARM,CREAM,WARM,TEAL]),.32)
        nb=max(1,round(L/3.6));bw=L/nb;cc=pick([(.5,.05,.10),(.05,.18,.32),(.20,.08,.32),(.12,.13,.15)])
        for b in range(nb):
            if R.random()<.18: # tente
                s=(b+.5)*bw-L/2;W=bw*.45;px,pz=x+nx*o+nz*s,z+nz*o-nx*s
                def P(a,v,ou): return(px+nx*ou+nz*a,v,pz+nz*ou-nx*a)
                p=[P(-W,2.75,1.5),P(W,2.75,1.5),P(W,3.5,.05),P(-W,3.5,.05)];nn=np.cross(np.subtract(p[1],p[0]),np.subtract(p[3],p[0]));nn=nn/np.linalg.norm(nn);quad('cloth',p,nn,[[0,0],[1,0],[1,1],[0,1]],[[0,0],[W*2,0],[W*2,1.5],[0,1.5]],(*cc,1),at)
                p=[P(-W,2.45,1.5),P(W,2.45,1.5),P(W,2.75,1.5),P(-W,2.75,1.5)];quad('cloth',p,(nx,0,nz),[[0,0],[1,0],[1,.2],[0,.2]],[[0,0],[W*2,0],[W*2,.3],[0,.3]],(*cc,1),at)
            if R.random()<.3:
                s=(b+.5)*bw-L/2+rr(-1,1);n=pick(['wooden_crate_01','Barrel_01','metal_trash_can','trashbag','utility_box_01','old_tyre','old_tyre','planter_box_01','wooden_crate_01']);prop(n,x+nx*(o+.65)+nz*s,0,z+nz*(o+.65)-nx*s,rr(0,6.28))
def blocked(x,z,r=.3): return any(abs(x-c[0])<c[2]/2+r and abs(z-c[1])<c[3]/2+r and c[5]<3 for c in col_)
for bi in range(-6,6):
    for bj in range(-6,6):
        cx,cz=bi*40+20,bj*40+20;ds=abs(cx-sx(cz))
        if ds<54:
            if ds>40: shards.append([cx+math.copysign(6,cx-sx(cz)),cz])
            continue
        if math.hypot(cx-AR[0],cz-AR[1])<40 or(cx==180 and cz==-180): continue
        t=max(0,1-math.hypot(cx-150,cz+150)/230);hh=lambda:round((rr(12,26)+t*rr(10,46)+(22 if R.random()<.12 else 0))/4)*4+4
        W=27;r=R.random()
        if r<.18: building(cx,cz,W,W,hh()+8)
        elif r<.5:
            a=rr(.38,.6)*W;b=W-a-3.4
            if R.random()<.5: building(cx-W/2+a/2,cz,a,W,hh());building(cx+W/2-b/2,cz,b,W,hh());lx,lz=cx-W/2+a+1.7,cz
            else: building(cx,cz-W/2+a/2,W,a,hh());building(cx,cz+W/2-b/2,W,b,hh());lx,lz=cx,cz-W/2+a+1.7
            shards.append([lx,lz]);light(lx,lz,11,pick([COR,TEAL]),.7)
        elif r<.9:
            for a,b in((-1,-1),(1,-1),(-1,1),(1,1)): building(cx+a*7.6,cz+b*7.6,rr(9.5,11.8),rr(9.5,11.8),hh())
            shards.append([cx,cz]);light(cx,cz,10,pick([WARM,TEAL]),.7)
        else:
            shards.append([cx,cz]);building(cx-8,cz-8,10.8,10.8,hh());light(cx+4,cz+4,20,WARM,.8)
            for i in range(9):
                X,Z=cx+rr(0,12),cz+rr(-11,12);prop('round_wooden_table_01',X,0,Z,0,.8);solid(X,Z,.8,.8,.9);[prop('wooden_stool_01',X+math.cos(q)*1,0,Z+math.sin(q)*1,q) for q in(0,2.1,4.2)]
# Sarnıç kulesi
x,z=180,-180;solid(x,z,30,30,150);w=30
for i in range(6): box('wall3' if i%2==0 else 'wall2',x,i*24,z,w,24,w,(.55,.75,.75,.4),'roof',(x,z),True,(i*7,0));box('glow',x,i*24+23.2,z,w+.6,.5,w+.6,(*COR,1));box('trim',x,i*24+23.7,z,w+1.6,.8,w+1.6,(.4,.38,.34));w*=.86
lathe('dome',x,144,z,[(10,0),(10,2)]+[(10*math.cos(t/9*1.57)+.01,2+9*math.sin(t/9*1.57)) for t in range(10)],28,(.7,.25,.18));lathe('trim',x,152,z,[(.8,0),(.1,40)],6,(.3,.3,.3));reds.append([x,192,z])
# köprüler
for bz in(-62,128):
    c=sx(bz)
    for i in range(-13,14):
        X=c+i*4;y=15-i*i*.035;box('trim',X,y,bz,4.05,1.0,7,(.4,.42,.41));box('glow',X,y+.35,bz,3.0,.12,7.12,(*(COR if i%3==0 else WARM),1))
        for s in(-3.4,3.4): box('trim',X,y+1,bz+s,.12,1.1,.12,(.2,.22,.22));box('trim',X,y+2.05,bz+s,4.05,.1,.12,(.2,.22,.22))
    for s in(-1,1):
        X=c+s*27;box('trim',X,0,bz,4.4,34,4.4,(.5,.44,.38));box('trim',X,34,bz,5.4,1,5.4,(.55,.48,.4));box('trim',X,0,bz,6,2.4,6,(.38,.36,.34));box('glow',X,33.4,bz,4.7,.3,4.7,(*COR,1));lathe('dome',X,35,bz,[(2.2,0),(2.2,3)]+[(2.4*math.cos(t/6*1.57)+.01,3+3.4*math.sin(t/6*1.57)) for t in range(7)],16,(.3,.6,.56));solid(X,bz,4.4,4.4,34)
    for i in range(-27,27):
        for s in(-3,3): t=i/27;box('trim',c+i+.5,14.5+t*t*20,bz+s,1.05,.25,.25,(.55,.45,.35))
        if i%3==0:
            for s in(-3,3): t=i/27;y0=16-(i/4)**2*.035;box('trim',c+i+.5,y0,bz+s,.07,max(.1,14.5+t*t*20-y0),.07,(.3,.3,.3))
# uzak siluet
for i in range(150):
    a=i/150*math.tau;r=rr(285,420);h=round(rr(20,95)/4)*4;w=rr(14,34);box(f'wall{i%4}',math.cos(a)*r,0,math.sin(a)*r,w,h,w,(.5,.6,.6,R.random()),'roof',(999,999),True,(R.randrange(40),3))
# sokak lambaları, fener ipleri
def lamp(x,z,dx,dz,c):
    if math.hypot(x-AR[0],z-AR[1])<39 or water(x,z) or blocked(x,z): return
    lx,lz=x+dx*1.25,z+dz*1.25;prop('street_lamp_01',lx,0,lz,math.atan2(dx,dz),1.2);light(lx,lz,16,c,1.05);solid(x,z,.3,.3,4);D=(.09,.10,.12)
    lathe('trim',x,0,z,[(.2,0),(.2,.5),(.09,.62),(.07,5.0),(.05,5.05)],7,D);box('glow',x,1.0,z,.15,.5,.15,(*c,1.0),at=(x,z));box('trim',x+dx*.8,4.92,z+dz*.8,.12+abs(dx)*1.7,.09,.12+abs(dz)*1.7,D,at=(x,z));box('glow',x+dx*1.2,4.85,z+dz*1.2,.14+abs(dx)*.8,.07,.14+abs(dz)*.8,(*c,1.6),at=(x,z))
for l in range(-5,6):
    for i,s in enumerate(range(-230,235,20)):
        c=[WARM,TEAL,COR,CREAM,TEAL,WARM,COR][(l+10+i//4)%7];e=1 if i%2 else -1
        lamp(l*40+5.6*e,s+6,-e,0,c);lamp(s+6,l*40+5.6*e,0,-e,c)
        for v in(0,1):
            if R.random()>.22 or abs(((s%40)+40)%40)<8: continue
            p=lambda t,y:(l*40+(t-.5)*13,y,s) if v else(s,y,l*40+(t-.5)*13)
            m=p(.5,0)
            if abs(m[0]-sx(m[2]))<40 or math.hypot(m[0]-AR[0],m[2]-AR[1])<42: continue
            y0=rr(6.8,9.5);cc=pick([WARM,COR,TEAL]);last=None
            for t in range(9):
                q=p(t/8,y0-math.sin(t/8*math.pi)*1.6)
                if last:
                    P=[last,q,(q[0],q[1]+.035,q[2]),(last[0],last[1]+.035,last[2])];quad('trim',P,(0,0,1) if v else(1,0,0),[[0,0]]*4,[[0,0]]*4,(.05,.06,.06,1),(m[0],m[2]))
                last=q
                if 0<t<8: lathe('glow',q[0],q[1]-.5,q[2],[(.05,0),(.18,.13),(.17,.34),(.04,.46)],5,(*(cc if t%2 else WARM),1.2),(m[0],m[2]))
            light(m[0],m[2],11,cc,.55)
for l in range(-5,6):
    for s in range(-220,230,13):
        for v in(0,1):
            if R.random()<.42:
                a,b=l*40+R.choice([-2.3,2.3,0]),s+rr(-3,3)
                if abs(((b%40)+40)%40-20)>15: continue
                siperkoy(*((a,b) if v else(b,a)),0 if v else 1,0 if R.random()<.65 else 1)
        if abs(((s%40)+40)%40-20)<13:
            for v in(0,1): # sokak üstü kablolar
                if R.random()<.5:
                    y0,y1=rr(9,17),rr(9,17);o1=rr(-3,3);last=None;K=rr(.02,.05)
                    M=(l*40,s) if v else(s,l*40)
                    if abs(M[0]-sx(M[1]))<44 or math.hypot(M[0]-AR[0],M[1]-AR[1])<44: continue
                    for t in range(8):
                        q=t/7;y=y0+(y1-y0)*q-math.sin(q*math.pi)*1.4;pq=(l*40+(q-.5)*14,y,s+o1*q) if v else(s+o1*q,y,l*40+(q-.5)*14)
                        if last: quad('trim',[last,pq,(pq[0],pq[1]+K,pq[2]),(last[0],last[1]+K,last[2])],(0,0,1) if v else(1,0,0),[[0,0]]*4,[[0,0]]*4,(.02,.02,.03,1),M)
                        last=pq
for l in range(-5,6): # park etmiş uçan arabalar ve otomatlar
    for s in range(-222,230,17):
        for v in(0,1):
            if abs(((s%40)+40)%40-20)>12: continue
            yk=R.choice([-1,1])
            if R.random()<.30:
                a,b=l*40+yk*2.75,s+rr(-2,2);x,z=(a,b) if v else(b,a)
                if not(water(x,z) or blocked(x,z,2.6) or math.hypot(x-HOME[0],z-HOME[1])<8 or math.hypot(x-AR[0],z-AR[1])<40 or any(math.hypot(x-q[0],z-q[1])<4.4 for q in siper)):
                    prop('araba',x,0,z,(0 if v else math.pi/2)+(math.pi if yk>0 else 0)+rr(-.04,.04));solid(x,z,*((2,4.6) if v else(4.6,2)),1.3);siper.append([round(x,2),round(z,2),2.2]);light(x,z,5,TEAL,.35)
            if R.random()<.34:
                a,b=l*40+yk*6.35,s+rr(-4,4);x,z=(a,b) if v else(b,a)
                if not(water(x,z) or blocked(x,z,.35)): prop('otomat',x,.0,z,math.atan2(-yk if v else 0,0 if v else -yk));solid(x,z,.9,.9,2.1);light(x-(yk if v else 0),z-(0 if v else yk),5,COR,.4)
for q in range(8):
    a=q*math.tau/8+.2;siperkoy(AR[0]+math.sin(a)*13,AR[1]+math.cos(a)*13,abs(math.sin(a))>.7,q%2);siperkoy(AR[0]+math.sin(a+.4)*24,AR[1]+math.cos(a+.4)*24,abs(math.sin(a+.4))>.7,(q+1)%2)
for a,b,r in((-25,5,1),(-24.5,17,1),(-26,26,0),(-36,2,0),(-31,-6,0),(-31,27,0)): siperkoy(a,b,r,0 if r else 1)
for i in range(-5,6):
    for j in range(-5,6): # kavşak üstünde serbest hologramlar
        x,z=i*40,j*40
        if abs(x-sx(z))<46 or math.hypot(x-AR[0],z-AR[1])<44 or R.random()<.62: continue
        t=R.randrange(3);holo(x,rr(8,11),z,*((1,0) if t else(0,1)),7,rr(8,10),(x,z),0)
for z in range(-225,230,15):
    for s in(-1,1):
        x=sx(z)+s*34
        if math.hypot(x-HOME[0],z-HOME[1])>9: lamp(x,z,-s,0,WARM if z%2 else COR)
        if abs(z-HOME[1])>30 and R.random()<.5: prop(pick(['wooden_crate_01','Barrel_01','lifebuoy']),x+s*2,0,z+rr(2,6),rr(0,6))
for i in range(14): z=-215+i*32; prop('ocean_buoy',sx(z)+(15 if i%2 else -15),-.4,z,i,1)
for i in range(4): a=i*math.pi/2+.785;holo(AR[0]+math.sin(a)*44,14,AR[1]+math.cos(a)*44,-math.sin(a),-math.cos(a),13,17,AR,0)
for i in range(12):
    a=i/12*math.tau;x,z=AR[0]+math.cos(a)*35,AR[1]+math.sin(a)*35;lathe('trim',x,0,z,[(1.2,0),(1.2,.6),(.75,.8),(.65,5.4),(1.05,5.8),(1.05,6.3),(.01,6.3)],10,(.5,.46,.4));ball('glow',x,6.9,z,.5,(*COR,1.6));solid(x,z,1.6,1.6,6);light(x,z,17,COR,.8)
light(*AR,36,TEAL,.6);lathe('trim',AR[0],0,AR[1],[(3.2,0),(3.2,.22),(2.8,.3),(.01,.3)],32,(.45,.38,.28));lathe('glow',AR[0],.31,AR[1],[(2.4,0),(2.25,.02)],32,(*TEAL,1))
# çay iskelesi ve klinik
def hut(x,z,w,d,m,c,g):
    box(m,x,0,z,w,4,d,(*c,.3),'roof',None,True,(3,0));box('trim',x,4,z,w+2.6,.3,d+2.6,(.5,.18,.12));box('glow',x,3.86,z,w+2.4,.12,d+2.4,(*g,1));lathe('dome',x,4.3,z,[(2.3*math.cos(t/8*1.57)+.01,2.1*math.sin(t/8*1.57)) for t in range(9)],22,(.3,.62,.58));solid(x,z,w,d,4.5);light(x+5,z,17,g,.5)
hut(-41,14,6,8,'shop',(1,.9,.75),WARM);hut(-42,34,5,7,'shop',(.7,1,1),TEAL)
sign(-37.5,5.6,14,1,0,5,None,.2);prop('CoffeeCart_01',-36.4,0,18.6,math.pi/2);solid(-36.4,18.6,1.2,2.2,1.7)
for x,z in((-32,8),(-29.5,10.5),(-31,20),(-28.5,17.5)):
    prop('round_wooden_table_01',x,0,z,0,.8);solid(x,z,.8,.8,.9);prop('wooden_lantern_01',x,.8,z,1,.6);light(x,z,6,WARM,.3);[prop('wooden_stool_01',x+math.cos(q),0,z+math.sin(q),q) for q in(.3,2.4,4.5)]
# --- 2B ışık haritası (binalar ışığı keser)
S=2048;g=(np.arange(S)+.5)/S*2*H-H;GX,GZ=np.meshgrid(g,g)
occ=np.zeros((S,S),bool);px=lambda v:int(np.clip((v+H)/(2*H)*S,0,S))
for c in col_:
    if c[5]<1 and c[2]>2 and c[4]>3.9: occ[px(c[1]-c[3]/2):px(c[1]+c[3]/2),px(c[0]-c[2]/2):px(c[0]+c[2]/2)]=1
lm=np.zeros((S,S,3),np.float32);STEP=np.linspace(.04,.93,22)
for x,z,r,c,i in lights:
    a,b,e,f=px(x-r),px(x+r),px(z-r),px(z+r)
    if b<=a or f<=e: continue
    X,Z=GX[e:f,a:b],GZ[e:f,a:b];d=np.hypot(X-x,Z-z);v=np.ones_like(d)
    for t in STEP:
        ix=np.clip(((x+(X-x)*t+H)/(2*H)*S).astype(int),0,S-1);iz=np.clip(((z+(Z-z)*t+H)/(2*H)*S).astype(int),0,S-1);v*=1-.42*occ[iz,ix]
    k=np.clip(1-d/r,0,1)**2/(1+d*d*.045)*v*i*1.5
    lm[e:f,a:b]+=k[...,None]*np.array(c)
im=lambda a:Image.fromarray((np.clip(a,0,1)*255).astype('uint8'))
lm=np.sqrt(np.clip(lm/3,0,1));L=im(lm).filter(ImageFilter.GaussianBlur(1.6))
ao=im(1-occ.astype(float)).filter(ImageFilter.GaussianBlur(9));L.putalpha(ao);L.save(OUT+'light.png')
wm=im(water(GX,GZ).astype(float)).filter(ImageFilter.GaussianBlur(1.5)).convert('L');wm.save(OUT+'water.png')
m=np.where(water(GX,GZ)[...,None],[16,52,110],[58,50,92]).astype('uint8');m[occ]=[17,16,32];Image.fromarray(m).resize((1024,1024),3).save(OUT+'map.png')
# --- çini dokusu
def tile():
    n=512;y,x=np.mgrid[0:n,0:n]/n*4;fx,fy=x%1-.5,y%1-.5;r=np.hypot(fx,fy);a=np.arctan2(fy,fx)
    star=r-(.3+.07*np.cos(8*a));pet=r-(.17+.1*np.abs(np.cos(4*a)));cx,cy=np.abs(fx)-.5,np.abs(fy)-.5;cor=np.hypot(cx,cy)-(.17+.05*np.cos(4*np.arctan2(cy,cx)));ln=lambda s:np.clip(1-np.abs(s)/.012,0,1)
    c=np.ones((n,n,3))*[.80,.86,.82];
    for s,q in((star,[.05,.40,.42]),(pet,[.86,.88,.82]),(r-.12,[.66,.16,.09]),(r-.05,[.85,.72,.4]),(cor,[.07,.22,.42])): k=np.clip(.5-s*90,0,1)[...,None];c=c*(1-k)+np.array(q)*k
    grout=np.clip((np.maximum(np.abs(fx),np.abs(fy))-.485)*200,0,1);k=grout[...,None];rng=np.random.default_rng(3);nz=np.asarray(Image.fromarray((rng.random((32,32))*255).astype('uint8')).resize((n,n),3))/255.
    c=c*(.72+.35*nz[...,None]);c=c*(1-k)+.16*k;h=-grout*.8-ln(star)*.12+nz*.1
    dy,dx=np.gradient(h);N_=np.dstack([-dx*6,dy*6,np.ones_like(h)]);N_/=np.linalg.norm(N_,axis=2,keepdims=True)
    im(c).save('assets/tex/cini_d.png');im(N_*.5+.5).save('assets/tex/cini_n.png');im(np.clip(.16+.6*grout+.25*nz,0,1)).save('assets/tex/cini_r.png')
def panel():
    n=1024;rng=np.random.default_rng(9);h=np.zeros((n,n));c=np.ones((n,n,3))*np.array([.30,.33,.38]);ro=np.ones((n,n))*.42;q=Image.fromarray;nz=lambda k,s:np.asarray(q((np.random.default_rng(s).random((k,k))*255).astype('uint8')).resize((n,n),3))/255.
    def bol(x0,y0,x1,y1,d):
        w,e=x1-x0,y1-y0
        if d and max(w,e)>90 and (d>3 or rng.random()<.75):
            if w>e: m=int(x0+w*rng.choice([.33,.5,.66]));bol(x0,y0,m,y1,d-1);bol(m,y0,x1,y1,d-1)
            else: m=int(y0+e*rng.choice([.33,.5,.66]));bol(x0,y0,x1,m,d-1);bol(x0,m,x1,y1,d-1)
            return
        y,x=np.mgrid[y0:y1,x0:x1];k=np.minimum(np.minimum(x-x0,x1-1-x),np.minimum(y-y0,y1-1-y));H=np.clip(k/5,0,1)*rng.uniform(.7,1.2);t=rng.random();cc=rng.uniform(.72,1.15)*np.array([[1,1,1],[.85,.95,1.1],[1.1,.92,.85]][rng.integers(3)])
        if t<.16 and w>50 and e>50: H=H+np.where((k>12)&(y%16<9),-.6,0);cc=cc*.7
        elif t<.24 and w>60: H=H+np.where(k>14,.5,0)
        for a,b in((x0+9,y0+9),(x1-10,y0+9),(x0+9,y1-10),(x1-10,y1-10)): H=H+.5*np.clip(3.4-np.hypot(x-a,y-b),0,1)
        h[y0:y1,x0:x1]=H;c[y0:y1,x0:x1]*=cc*(.45+.55*np.clip(k/4,0,1))[...,None];ro[y0:y1,x0:x1]=rng.uniform(.28,.5)
    bol(0,0,n,n,6);ak=np.asarray(q((np.random.default_rng(4).random((3,200))*255).astype('uint8')).resize((n,n),3))/255.;pas=np.clip((nz(18,1)*.6+ak*.6-.62)*3,0,1)*np.clip(nz(120,2)*1.6-.2,0,1)
    c=c*(.7+.5*nz(60,5))[...,None];c=c*(1-pas[...,None]*.75)+np.array([.26,.13,.07])*pas[...,None]*.75;ro=np.clip(ro+pas*.4+.2*(nz(200,6)-.5),.1,1);h+=nz(300,7)*.08
    dy,dx=np.gradient(h);N_=np.dstack([-dx*2.2,dy*2.2,np.ones_like(h)]);N_/=np.linalg.norm(N_,axis=2,keepdims=True);im(c).save('assets/tex/panel_d.png');im(N_*.5+.5).save('assets/tex/panel_n.png');im(ro).save('assets/tex/panel_r.png')
tile();signs()
f=open(OUT+'city.bin','wb');head=[];off=0;tri=0
for(a,b,m),v in sorted(B.items()):
    A=[np.asarray(q,np.float32).ravel() for q in v[:6]]+[np.asarray(v[6],np.int32)];head.append(dict(c=f'{a}_{b}',m=m,v=len(v[0]),i=len(v[6]),o=off));tri+=len(v[6])//3
    for q in A: f.write(q.tobytes());off+=q.nbytes
sh=[s for s in shards if not blocked(*s,.7) and not water(*s)];sh=[sh[int(i*len(sh)/12)] for i in range(12)]
json.dump(dict(meshes=head,solids=col_,props=props,shards=sh,reds=reds,siper=siper),open(OUT+'city.json','w'))
print('üçgen',tri,'parça',len(head),'çarpışma',len(col_),'ışık',len(lights),{k:len(v) for k,v in props.items()},'MB',off/1e6)
