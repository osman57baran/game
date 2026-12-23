# Poly Haven (CC0) gökyüzü ve zemin fotoğraflarını oyun dokularına çevirir: photos.py <kaynak klasörü> <assets>
import cv2,numpy as np,json,sys,os
src,out=sys.argv[1:3]
SKY={'d':('kloofendal_48d_partly_cloudy_puresky',.95),'g':('kloppenheim_06_puresky',.62),'r':('overcast_soil_puresky',1.05),'n':('kloppenheim_02_puresky',.03)}
J=json.load(open(out+'/sky.json')) if os.path.exists(out+'/sky.json') else {}
def sky():
    for k,(f,lum) in SKY.items():
        a=cv2.imread(f'{src}/s4/{f}.hdr',-1).astype(np.float32);H,W=a.shape[:2];up=a[:H//2]
        el=(np.pi/2)*(1-(np.arange(H//2)+.5)/(H//2));L=up@np.float32([.0722,.7152,.2126])
        s=cv2.GaussianBlur(np.minimum(L,np.percentile(L,99.999)*4),(0,0),6);r,c=np.unravel_index(np.argmax(s),s.shape)
        # oyun: u=atan2(x,z)/2pi+.5 ; doku görüntüsü yatayda aynalanmaz
        band=np.median(L[H//2-H//24:H//2-H//90]);g=lum/band;az=((c+.5)/W-.5)*2*np.pi;e=el[r]
        dw=(2*np.pi/W)*(np.pi/H)*np.cos(el)[:,None]
        d=np.arccos(np.clip(np.sin(el)[:,None]*np.sin(e)+np.cos(el)[:,None]*np.cos(e)*np.cos((np.arange(W)+.5)/W*2*np.pi-np.pi-az),-1,1));m=d<.06
        E=(up*(dw*m)[...,None]).sum((0,1))[::-1]*g
        bg=np.stack([np.median(up[...,i][(d>.07)&(d<.11)]) for i in range(3)])
        # güneş dairesini çevresiyle doldur, disk gölgelendiricide çiziliyor
        w=np.clip((.05-d)/.03,0,1)[...,None] if k!='r' else 0;v=np.minimum(up*g,np.maximum(bg*g*1.35,3.6));
        t=(np.arange(768)+.5)/768;th=(t*t)*np.pi/2;row=(H//2)-1-(th/(np.pi/2)*(H//2)-.5)
        X,Y=np.meshgrid(np.arange(4096,dtype=np.float32)*W/4096,row[::-1].astype(np.float32));o=cv2.remap(v.astype(np.float32),X,Y,cv2.INTER_CUBIC,borderMode=cv2.BORDER_REPLICATE)
        o=np.clip(o,0,4);q=np.sqrt(o/4)*255
        amb=(v*(dw*np.sin(el)[:,None])[...,None]).sum((0,1))[::-1]/np.pi
        hor=np.median(v[H//2-H//30:H//2-H//200],axis=(0,1))[::-1]
        J[k]={'sun':[float(np.sin(az)*np.cos(e)),float(np.sin(e)),float(np.cos(az)*np.cos(e))],'sunCol':[float(x) for x in E],'amb':[float(x) for x in amb],'hor':[float(x) for x in hor]}
        print(k,'yükseklik',round(np.degrees(e),1),'güneş',E.round(2),'ort',amb.round(3),'ufuk',hor.round(3))
        cv2.imwrite(f'{out}/sky_{k}.jpg',np.clip(q+(np.random.rand(*q.shape)-.5),0,255).astype(np.uint8),[cv2.IMWRITE_JPEG_QUALITY,88])
    # bulutun ardında kalan güneşler ve oyunun ortam dengesi için elle ayar
    J['d']['sunCol']=[8.6,7.9,6.7];J['g']['sunCol']=[8.8,5.9,3.3];J['r']['sunCol']=[9.,8.,6.7]
    x,_,z=J['g']['sun'];h=np.hypot(x,z);e=np.radians(11.5);J['g']['sun']=[x/h*np.cos(e),np.sin(e),z/h*np.cos(e)]
    for k in J:J[k]['amb']=[v*{'d':.42,'g':.55,'r':.42,'n':.8}[k] for v in J[k]['amb']]
    json.dump(J,open(out+'/sky.json','w'))
def lin(a): return (a.astype(np.float32)/255)**2.2
def flat(a,s=170): # büyük ölçekli parlaklık farkını al: tekrar belli olmasın
    b=np.tile(a,(3,3,1));n=a.shape[0];g=cv2.GaussianBlur(b,(0,0),s)[n:2*n,n:2*n];return a/np.maximum(g,1e-4)*a.mean((0,1))
def tex(name,dst,mean=None,sat=1,con=1,nrm=True,s=170):
    a=flat(lin(cv2.resize(cv2.imread(f'{src}/t/{name}_c.jpg'),(1024,1024),interpolation=cv2.INTER_AREA)),s);l=a.mean(2,keepdims=True);a=l+(a-l)*sat;mu=a.mean((0,1));a=mu*(np.maximum(a,1e-4)/mu)**con
    if mean is not None:a=a/a.mean((0,1))*np.float32(mean[::-1])
    print(dst,'ort',a.mean((0,1))[::-1].round(3));cv2.imwrite(f'{out}/{dst}.jpg',(np.clip(a,0,1)**(1/2.2)*255).astype(np.uint8),[cv2.IMWRITE_JPEG_QUALITY,86])
    if nrm:cv2.imwrite(f'{out}/{dst}_n.jpg',cv2.resize(cv2.imread(f'{src}/t/{name}_n.jpg'),(1024,1024),interpolation=cv2.INTER_AREA),[cv2.IMWRITE_JPEG_QUALITY,84])
if __name__=='__main__':
    sky()
    M={}
    for k in('asphalt','grass','rock','dirt'):
        f=f'{src}/eski/{k}.jpg';M[k]=lin(cv2.imread(f)).mean((0,1))[::-1];print('eski',k,M[k].round(3))
    tex('asphalt_pit_lane','asphalt',M['asphalt'],.6,1.1);tex('leafy_grass','grass',(.125,.155,.042),1.0,1.0);tex('rock_face_03','rock',M['rock'],1,1.05);tex('forest_ground_04','dirt',M['dirt'],1,1);tex('cliff_side','cliff',None,1,1);tex('gravel_floor_02','gravel',None,1,1,False)
