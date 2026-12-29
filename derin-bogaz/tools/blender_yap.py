# Blender (bpy 5.3) ile modelleme ve pişirme:  python tools/blender_yap.py panel|kaldirim|siper_a|siper_b|araba|otomat
# Yüksek poligon + Displace değiştiricisi → normal, AO, yükseklik, renk, pürüz/metal, ışıma haritaları
import bpy,sys,os,math,random,json
import numpy as np
from mathutils import Vector
AD=sys.argv[1];R=random.Random(sum(map(ord,AD)));rr=R.uniform;KOK=os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
bpy.ops.wm.read_factory_settings(use_empty=True);sc=bpy.context.scene;sc.render.engine='CYCLES';sc.cycles.device='CPU';sc.cycles.samples=1;sc.cycles.use_denoising=False
w=bpy.data.worlds.new('w');sc.world=w;w.light_settings.distance=.6
MAT={}
def mat(ad,renk,ruf=.5,met=0.,isik=None,asin=.6,kir=.5,yivler=None,olcek=9.):
    """Yordamsal PBR: kenar aşınması (pointiness), kir, çizik ve kabartma"""
    if ad in MAT: return MAT[ad]
    m=bpy.data.materials.new(ad);m.use_nodes=True;N=m.node_tree.nodes;L=m.node_tree.links;N.clear()
    out=N.new('ShaderNodeOutputMaterial');em=N.new('ShaderNodeEmission');b=N.new('ShaderNodeBsdfPrincipled');co=N.new('ShaderNodeTexCoord');geo=N.new('ShaderNodeNewGeometry')
    def noise(s,d=6,r=.6): n=N.new('ShaderNodeTexNoise');n.inputs['Scale'].default_value=s;n.inputs['Detail'].default_value=d;n.inputs['Roughness'].default_value=r;L.new(co.outputs['Object'],n.inputs['Vector']);return n.outputs[0]
    def mt(op,a,c,k=False):
        n=N.new('ShaderNodeMath');n.operation=op;n.use_clamp=k
        for i,q in enumerate((a,c)):
            if isinstance(q,(int,float)): n.inputs[i].default_value=q
            else: L.new(q,n.inputs[i])
        return n.outputs[0]
    def karis(f,a,c):
        n=N.new('ShaderNodeMix');n.data_type='RGBA';L.new(f,n.inputs[0])
        for i,q in((6,a),(7,c)):
            if isinstance(q,tuple): n.inputs[i].default_value=(*q,1)
            else: L.new(q,n.inputs[i])
        return n.outputs[2]
    buyuk=noise(olcek*.35);ince=noise(olcek*3.2,8,.7);kenar=mt('MULTIPLY',mt('SUBTRACT',geo.outputs['Pointiness'],.515,1),18*asin,1);asn=mt('MULTIPLY',kenar,mt('MULTIPLY',mt('SUBTRACT',ince,.36),4,1),1)
    lek=mt('MULTIPLY',mt('MULTIPLY',mt('SUBTRACT',buyuk,.40),2.2,1),kir,1);pas=mt('MULTIPLY',mt('MULTIPLY',mt('SUBTRACT',ince,.56),9,1),lek,1)
    c=karis(lek,renk,tuple(v*.62 for v in renk));c=karis(pas,c,(.16,.075,.035));c=karis(asn,c,(.50,.51,.53) if met or asin>.5 else tuple(min(1,v*1.5) for v in renk))
    rf=mt('ADD',mt('ADD',ruf,mt('MULTIPLY',lek,.16)),mt('MULTIPLY',mt('SUBTRACT',ince,.5),.25),1);mm=mt('MAXIMUM',met,mt('MULTIPLY',asn,.8),1);mm=mt('SUBTRACT',mm,mt('MULTIPLY',pas,.8),1)
    bu=N.new('ShaderNodeBump');bu.inputs['Strength'].default_value=.28;bu.inputs['Distance'].default_value=.006;L.new(ince,bu.inputs['Height']);L.new(bu.outputs[0],b.inputs['Normal'])
    L.new(b.outputs[0],out.inputs[0]);m['cik']='';MAT[ad]=m;rgb=N.new('ShaderNodeRGB');rgb.outputs[0].default_value=(*(isik or (0,0,0)),1)
    cb=N.new('ShaderNodeCombineColor');cb.inputs[0].default_value=0;L.new(rf,cb.inputs[1]);L.new(mm,cb.inputs[2]);sx=N.new('ShaderNodeSeparateXYZ');L.new(geo.outputs['Position'],sx.inputs[0]);yuk=mt('MULTIPLY',mt('ADD',sx.outputs[2],.06),8.0,1)
    aon=N.new('ShaderNodeAmbientOcclusion');aon.only_local=True;aon.samples=12;aon.inputs['Distance'].default_value=.35;mat.k[ad]=(em,out,b,{'ao':aon.outputs['AO'],'renk':c,'orm':cb.outputs[0],'isik':rgb.outputs[0],'yuk':yuk});return m
mat.k={}
def kip(k): # pişirme çıkışını seç
    for ad,(em,out,b,ç) in mat.k.items():
        L=MAT[ad].node_tree.links
        if k is None: L.new(b.outputs[0],out.inputs[0])
        else: L.new(ç[k],em.inputs[0]);L.new(em.outputs[0],out.inputs[0])
P=[] # parçalar: (nesne, düşükte de var mı)
def ekle(o,m,dusuk=True,pah=.0,seg=3,ezik=0,alt=0):
    o.data.materials.clear();o.data.materials.append(m)
    if pah: q=o.modifiers.new('b','BEVEL');q.width=pah;q.segments=seg;q.limit_method='ANGLE'
    if ezik:
        s=o.modifiers.new('s','SUBSURF');s.subdivision_type='SIMPLE';s.levels=s.render_levels=alt or 4;t=bpy.data.textures.new('t','CLOUDS');t.noise_scale=.16;t.noise_depth=3;d=o.modifiers.new('d','DISPLACE');d.texture=t;d.texture_coords='GLOBAL';d.strength=ezik;d.mid_level=.5
    P.append((o,dusuk));return o
def kutu(x,y,z,a,b,c,m,dusuk=True,pah=.01,ezik=0,rot=(0,0,0),alt=0):
    bpy.ops.mesh.primitive_cube_add(size=1,location=(x,y,z),rotation=rot);o=bpy.context.object;o.scale=(a,b,c);bpy.ops.object.transform_apply(location=False,rotation=False);return ekle(o,m,dusuk,pah,3,ezik,alt)
def silin(x,y,z,r,h,m,dusuk=True,pah=.0,rot=(0,0,0),n=24,r2=None):
    bpy.ops.mesh.primitive_cone_add(vertices=n,radius1=r,radius2=r if r2 is None else r2,depth=h,location=(x,y,z),rotation=rot);o=bpy.context.object
    for p in o.data.polygons: p.use_smooth=len(p.vertices)==4
    return ekle(o,m,dusuk,pah,2)
def civata(x,y,z,m,r=.012,rot=(0,0,0)): silin(x,y,z,r,r*.9,m,False,r*.25,rot,6)
def boru(nk,r,m,dusuk=True):
    c=bpy.data.curves.new('c','CURVE');c.dimensions='3D';c.bevel_depth=r;c.bevel_resolution=3;s=c.splines.new('BEZIER');s.bezier_points.add(len(nk)-1)
    for i,q in enumerate(nk): s.bezier_points[i].co=q;s.bezier_points[i].handle_left_type=s.bezier_points[i].handle_right_type='AUTO'
    o=bpy.data.objects.new('c',c);sc.collection.objects.link(o);bpy.context.view_layer.objects.active=o;bpy.ops.object.select_all(action='DESELECT');o.select_set(True);bpy.ops.object.convert(target='MESH');o=bpy.context.object
    for p in o.data.polygons: p.use_smooth=True
    return ekle(o,m,dusuk)
def loft(kes,m,pr=20,us=3.2,dusuk=True,alt=0): # kesit: (y, yarı en, alt z, üst z, üst daralma)
    V=[];F=[]
    for y,hw,z0,z1,da in kes:
        for i in range(pr):
            a=i/pr*math.tau;cs,sn=math.cos(a),math.sin(a);X=math.copysign(abs(cs)**(2/us),cs);Z=math.copysign(abs(sn)**(2/us),sn);k=1-da*max(0,Z);V.append((X*hw*k,y,(z0+z1)/2+Z*(z1-z0)/2))
    for j in range(len(kes)-1):
        for i in range(pr): F.append((j*pr+i,j*pr+(i+1)%pr,(j+1)*pr+(i+1)%pr,(j+1)*pr+i))
    F.append(tuple(range(pr)));F.append(tuple(reversed(range((len(kes)-1)*pr,len(kes)*pr))))
    me=bpy.data.meshes.new('l');me.from_pydata(V,[],F);o=bpy.data.objects.new('l',me);sc.collection.objects.link(o)
    bpy.context.view_layer.objects.active=o;bpy.ops.object.select_all(action='DESELECT');o.select_set(True);bpy.ops.object.mode_set(mode='EDIT');bpy.ops.mesh.select_all(action='SELECT');bpy.ops.mesh.normals_make_consistent();bpy.ops.object.mode_set(mode='OBJECT')
    for p in me.polygons: p.use_smooth=True
    ekle(o,m,dusuk);s=o.modifiers.new('ss','SUBSURF');s.levels=s.render_levels=alt or 1;return o
def birles(l,ad):
    dg=bpy.context.evaluated_depsgraph_get();N=[]
    for o in l:
        me=bpy.data.meshes.new_from_object(o.evaluated_get(dg));n=bpy.data.objects.new(ad,me);n.matrix_world=o.matrix_world.copy();sc.collection.objects.link(n);N.append(n)
    bpy.ops.object.select_all(action='DESELECT')
    for n in N: n.select_set(True)
    bpy.context.view_layer.objects.active=N[0];bpy.ops.object.join();o=bpy.context.object;bpy.ops.object.transform_apply(location=True,rotation=True,scale=True);o.name=ad;return o
def pisir(yuksek,dusuk,boy,uz,ne):
    H={}
    if not dusuk.data.materials: dusuk.data.materials.append(bpy.data.materials.new('hedef'))
    hm=bpy.data.materials.new('hedef');hm.use_nodes=True;dusuk.data.materials.clear();dusuk.data.materials.append(hm)
    for p in dusuk.data.polygons: p.material_index=0
    bpy.ops.object.select_all(action='DESELECT');yuksek.select_set(True);dusuk.select_set(True);bpy.context.view_layer.objects.active=dusuk
    for k in ne:
        im=bpy.data.images.new(k,boy,boy,float_buffer=True);im.colorspace_settings.name='Non-Color';t=hm.node_tree.nodes.new('ShaderNodeTexImage');t.image=im;hm.node_tree.nodes.active=t
        sc.cycles.samples=6 if k=='ao' else 8 if k=='normal' else 4;kip(None if k=='normal' else k) # AO yalnız yüksek poligonun kendisinden
        bpy.ops.object.bake(type={'normal':'NORMAL'}.get(k,'EMIT'),use_selected_to_active=True,cage_extrusion=uz,max_ray_distance=uz*2.2,margin=10,normal_space='TANGENT')
        a=np.empty(boy*boy*4,np.float32);im.pixels.foreach_get(a);H[k]=a.reshape(boy,boy,4)[::-1,:,:3];print(AD,k,H[k].mean((0,1)).round(3),flush=True)
    return H
from PIL import Image
srgb=lambda x:np.where(x<.0031308,x*12.92,1.055*np.maximum(x,1e-6)**(1/2.4)-.055)
def yaz(a,p): Image.fromarray((np.clip(a,0,1)*255+.5).astype('uint8')).save(p);print(p)
METAL=dict(ruf=.38,met=.75)
def doku(ad,ek=''):
    bpy.ops.mesh.primitive_plane_add(size=1,location=(.5,.5,0));d=bpy.context.object;H=birles([o for o,_ in P],'yuksek');n=len(H.data.polygons)
    T=pisir(H,d,1024,.16,['renk','normal','ao','orm','yuk']);print('yüksek poligon',n)
    ao=T['ao'][...,:1]**1.2;T['orm'][...,0]=ao[...,0];yaz(srgb(T['renk'])*(.65+.35*ao),KOK+f'/assets/tex/{ad}_d.png');yaz(T['normal'],KOK+f'/assets/tex/{ad}_n.png')
    # r=pürüz, g=yükseklik, b=AO
    yaz(np.dstack([T['orm'][...,1],T['yuk'][...,0],ao[...,0]]),KOK+f'/assets/tex/{ad}_r.png')
if AD=='panel':
    A=[mat('a',(.12,.135,.16),**METAL),mat('b',(.075,.09,.12),**METAL),mat('c',(.20,.19,.185),ruf=.5,met=.5),mat('d',(.10,.17,.23),ruf=.42,met=.5)];K=mat('koyu',(.025,.028,.035),ruf=.6,met=.6);SA=mat('sari',(.42,.20,.03),ruf=.55);KR=mat('krom',(.34,.35,.37),ruf=.28,met=1.)
    kutu(.5,.5,-.05,1.2,1.2,.04,K,pah=0)
    def bol(x0,y0,x1,y1,d):
        w_,h_=x1-x0,y1-y0
        if d and max(w_,h_)>.16 and(d>2 or R.random()<.7):
            if w_>h_: q=x0+w_*R.choice([.33,.5,.66]);bol(x0,y0,q,y1,d-1);bol(q,y0,x1,y1,d-1)
            else: q=y0+h_*R.choice([.33,.5,.66]);bol(x0,y0,x1,q,d-1);bol(x0,q,x1,y1,d-1)
            return
        cx,cy=(x0+x1)/2,(y0+y1)/2;g=.007;z=rr(-.012,.012);t=R.random();m=R.choice(A+A[:2])
        kutu(cx,cy,z-.02,w_-g,h_-g,.04,m,pah=.006,ezik=.010)
        for a in(-1,1):
            for b in(-1,1): civata(cx+a*(w_/2-.02),cy+b*(h_/2-.02),z+.003,KR,.006)
        if t<.26 and min(w_,h_)>.09: # ızgara
            kutu(cx,cy,z+.004,w_*.7,h_*.7,.012,K,pah=.004)
            for i in range(int(h_*.62/.018)): kutu(cx,cy-h_*.30+i*.018,z+.012,w_*.62,.011,.004,m,pah=.002,rot=(.6,0,0))
        elif t<.44 and min(w_,h_)>.09: kutu(cx,cy,z+.006,w_*.66,h_*.66,.018,R.choice(A),pah=.008,ezik=.004);kutu(cx,cy,z+.016,w_*.40,h_*.10,.006,K,pah=.003)
        elif t<.52: kutu(cx,cy,z+.002,w_*.8,.02,.006,SA,pah=.002)
        elif t<.62 and min(w_,h_)>.10: silin(cx,cy,z+.004,min(w_,h_)*.32,.022,K,pah=.004);silin(cx,cy,z+.012,min(w_,h_)*.24,.02,KR,pah=.005,n=32);[kutu(cx,cy,z+.026,min(w_,h_)*.42,.012,.006,K,pah=.002,rot=(0,0,k*math.pi/3)) for k in range(3)]
    bol(0,0,1,1,6)
    for y,r_ in((.247,.014),(.283,.009),(.742,.012)): # döşemede kesintisiz borular
        silin(.5,y,.030,r_,1.3,KR if r_<.01 else A[1],pah=0,rot=(0,math.pi/2,0),n=20)
        for x in(.12,.45,.80): kutu(x,y,.028,.022,r_*2.9,r_*2.3,K,pah=.003);civata(x,y+r_*1.7,.032,KR,.005)
    boru([(.62,.283,.03),(.64,.40,.045),(.60,.55,.03),(.63,.742,.03)],.006,K);boru([(.645,.283,.03),(.66,.42,.04),(.63,.57,.036),(.65,.742,.03)],.005,SA)
    doku('panel')
elif AD=='kaldirim':
    A=[mat('t%d'%i,c,ruf=.62,asin=0.,kir=.4,olcek=5) for i,c in enumerate([(.115,.12,.13),(.09,.095,.105),(.14,.14,.145),(.10,.11,.13)])];K=mat('koyu',(.02,.021,.024),ruf=.85,asin=.1);ME=mat('dokum',(.10,.10,.105),ruf=.42,met=.8);SA=mat('serit',(.42,.27,.05),ruf=.6,asin=.9)
    kutu(.5,.5,-.06,1.3,1.3,.03,K,pah=0,ezik=.02,alt=6);n=6
    for i in range(3):
        for j in range(n):
            of=0 if j%2 else .1667;x0=i/3+of;y0=j/n
            for ox in((0,) if x0+1/3<=1.001 else(0,-1)):
                cx,cy=x0+1/6+ox,y0+.5/n;kutu(cx,cy,-.032+rr(-.010,.010)*(ox==0 and x0+1/3<=1.001),1/3-.012,1/n-.012,.05,A[(i*7+j*3)%4],pah=.007,ezik=.012,rot=(rr(-.02,.02),rr(-.012,.012),0) if x0+1/3<=1.001 else(0,0,0),alt=4)
    cx,cy=.5,.417;kutu(cx,cy,-.022,.325,.325,.05,A[1],pah=.008,ezik=.008) # rögar
    silin(cx,cy,.002,.128,.014,ME,pah=.004,n=48);silin(cx,cy,.008,.108,.012,ME,pah=.003,n=48)
    for a in range(-4,5):
        for b in range(-4,5):
            if math.hypot(a,b)<4.4: kutu(cx+a*.022,cy+b*.022,.015,.015,.006,.006,ME,pah=.002,rot=(0,0,math.pi/4*(1 if(a+b)%2 else -1)))
    for q in range(4): kutu(cx+.158*math.cos(q*math.pi/2+.785),cy+.14*math.sin(q*math.pi/2+.785),.004,.03,.012,.006,SA,pah=.002,rot=(0,0,q*math.pi/2+2.35))
    doku('kaldirim')
else:
    if AD=='siper_a': # beton bariyer 2.6 x 1.1 x .62
        B=mat('beton',(.21,.215,.225),ruf=.8,asin=0.,kir=.8,olcek=3);S=mat('sari',(.55,.28,.03),ruf=.6,asin=.9);K=mat('koyu',(.03,.032,.04),ruf=.6);D=mat('demir',(.22,.22,.23),**METAL);I=mat('led',(.02,.02,.02),isik=(1.,.10,.22))
        loft([(-1.28,.33,0,.62,.55),(-1.25,.34,0,.66,.55),(1.25,.34,0,.66,.55),(1.28,.33,0,.62,.55)],B,us=7) if 0 else None
        me=bpy.data.meshes.new('p');pr=[(-.34,0),(-.34,.16),(-.20,.40),(-.15,1.08),(.15,1.08),(.20,.40),(.34,.16),(.34,0)];V=[(x,y,z) for y in(-1.3,1.3) for x,z in pr];n=8;F=[(i,(i+1)%n,n+(i+1)%n,n+i) for i in range(n)]+[tuple(reversed(range(n))),tuple(range(n,2*n))];me.from_pydata(V,[],F);o=bpy.data.objects.new('p',me);sc.collection.objects.link(o)
        bpy.context.view_layer.objects.active=o;bpy.ops.object.select_all(action='DESELECT');o.select_set(True);bpy.ops.object.mode_set(mode='EDIT');bpy.ops.mesh.select_all(action='SELECT');bpy.ops.mesh.normals_make_consistent();bpy.ops.object.mode_set(mode='OBJECT');ekle(o,B,True,.028,3,.014,5)
        for s in(-1,1):
            kutu(s*.185,0,.80,.05,1.5,.20,K,pah=.012);kutu(s*.213,0,.80,.02,1.36,.06,I,pah=.006)
            for i in range(9): kutu(s*.272,-1.12+i*.28,.27,.012,.13,.17,S,False,pah=.003,rot=(0,s*-.52,0))
            for y in(-.68,.68): civata(s*.213,y,.86,D,.016,(0,math.pi/2,0));civata(s*.213,y,.74,D,.016,(0,math.pi/2,0))
        for y in(-.8,.8): boru([(0,y-.10,1.07),(0,y-.09,1.15),(0,y+.09,1.15),(0,y+.10,1.07)],.017,D)
        kutu(0,-1.31,.55,.16,.05,.5,D,pah=.01);kutu(0,1.31,.55,.16,.05,.5,D,pah=.01)
    if AD=='siper_b': # zırhlı sandık 1.5 x 1.3 x 1.12
        G=mat('govde',(.095,.13,.17),ruf=.45,met=.35,asin=.12,kir=.35,olcek=4);K=mat('koyu',(.03,.033,.04),ruf=.55,met=.4);D=mat('demir',(.26,.26,.27),**METAL);T=mat('tur',(.55,.17,.03),ruf=.5,asin=.9);I=mat('led',(.02,.02,.02),isik=(.05,.55,1.))
        kutu(0,0,.56,1.40,1.20,.98,G,pah=.03,ezik=.012);kutu(0,0,1.075,1.46,1.26,.07,K,pah=.02);kutu(0,0,.05,1.46,1.26,.10,K,pah=.02)
        for x in(-1,1):
            for y in(-1,1): kutu(x*.70,y*.60,.56,.13,.13,1.12,D,pah=.022)
        for s in(-1,1):
            for i in range(3): kutu(s*.715,-.34+i*.34,.56,.05,.10,.86,K,pah=.014)
            for i in range(4): kutu(-.45+i*.30,s*.612,.56,.09,.05,.86,K,pah=.014)
            kutu(s*.02,s*.625,.86,.62,.04,.11,K,pah=.01);kutu(s*.02,s*.645,.86,.54,.02,.035,I,pah=.006);kutu(s*.735,0,.86,.03,.50,.035,I,pah=.006);kutu(-.30,s*.640,.32,.34,.012,.20,T,False,pah=.003)
        boru([(-.35,-.3,1.10),(-.35,-.28,1.19),(-.35,.28,1.19),(-.35,.3,1.10)],.02,D);boru([(.35,-.3,1.10),(.35,-.28,1.19),(.35,.28,1.19),(.35,.3,1.10)],.02,D)
    if AD=='otomat': # neon içecek otomatı 1.0 x .8 x 2.1 (ön: -y)
        G=mat('govde',(.30,.03,.075),ruf=.34,met=.2,asin=.8);K=mat('koyu',(.02,.022,.03),ruf=.4,met=.3);D=mat('demir',(.25,.25,.27),**METAL);I=mat('beyaz',(.02,.02,.02),isik=(.75,.85,1.));I2=mat('pembe',(.02,.02,.02),isik=(1.,.06,.30));KU=[mat('k%d'%i,c,ruf=.3,asin=.1,kir=0,isik=tuple(v*.55 for v in c)) for i,c in enumerate([(.9,.12,.10),(.05,.45,.85),(.9,.55,.05),(.12,.65,.30),(.55,.12,.8)])]
        kutu(0,.06,1.06,1.0,.68,2.06,G,pah=.035);kutu(0,-.29,1.32,.86,.06,1.26,K,pah=.015);kutu(0,-.33,2.0,.90,.06,.17,I2,pah=.015);kutu(0,-.30,.34,.62,.05,.24,K,pah=.02);kutu(0,-.33,.40,.54,.02,.10,D,pah=.01)
        for r_ in range(4):
            kutu(0,-.335,.83+r_*.29,.72,.05,.018,D,pah=.004);kutu(0,-.325,1.09+r_*.29,.72,.02,.012,I,pah=.003)
            for i in range(7): silin(-.30+i*.10,-.335,.935+r_*.29,.034,.17,KU[(i//2+r_*2)%5],r_>=0,.008,n=12)
        for s in(-1,1): kutu(s*.455,-.31,1.05,.03,.04,1.9,I2,pah=.008)
        for i in range(8): kutu(0,.405,.4+i*.18,.7,.02,.05,K,False,pah=.008)
        kutu(.0,0,.03,1.02,.74,.06,K,pah=.01)
    if AD=='araba': # uçan araba 4.6 m (burun: -y)
        G=mat('govde',(.055,.062,.085),ruf=.22,met=.6,asin=.35,kir=.25,olcek=3);K=mat('koyu',(.018,.02,.026),ruf=.4,met=.3,asin=.4);C=mat('cam',(.012,.018,.030),ruf=.05,met=.4,asin=0,kir=0);D=mat('demir',(.24,.24,.26),**METAL);F=mat('far',(.02,.02,.02),isik=(.75,.9,1.));S=mat('stop',(.02,.02,.02),isik=(1.,.03,.08));N_=mat('neon',(.02,.02,.02),isik=(.05,.55,1.));T=mat('serit',(.55,.10,.03),ruf=.3,asin=.5)
        loft([(-2.30,.62,.42,.60,.1),(-2.22,.80,.36,.70,.15),(-1.75,.93,.32,.80,.14),(-1.0,.96,.30,.90,.12),(0,.95,.30,.94,.12),(1.0,.97,.30,.97,.12),(1.75,.95,.34,.98,.14),(2.2,.86,.42,.94,.16),(2.28,.74,.48,.88,.1)],G,24,5)
        loft([(-1.25,.60,.84,.90,.1),(-.75,.74,.80,1.14,.28),(-.1,.78,.80,1.36,.34),(.6,.77,.80,1.37,.36),(1.3,.72,.80,1.17,.3),(1.75,.62,.84,.98,.1)],C,24,4.)
        loft([(-.15,.60,1.26,1.385,.1),(.2,.63,1.26,1.405,.1),(.62,.60,1.26,1.395,.1)],G,16,4)
        for s in(-1,1):
            for y,r_ in((-1.42,.36),(1.38,.40)): # itki çanakları
                silin(s*.92,y,.40,r_,.40,K,pah=.03,rot=(0,math.pi/2*0,0),n=28);silin(s*.92,y,.20,r_*.80,.05,N_,pah=.01,n=28);silin(s*.92,y,.61,r_*.72,.05,D,pah=.015,n=28)
                for q in range(6): kutu(s*.92,y,.63,r_*1.3,.02,.03,K,False,pah=.005,rot=(0,0,q*math.pi/6))
            kutu(s*.965,0,.42,.07,1.9,.16,K,pah=.02);kutu(s*1.0,0,.42,.02,1.7,.03,N_,pah=.006);kutu(s*.58,-2.23,.60,.36,.10,.045,F,pah=.012);kutu(s*.50,2.27,.78,.62,.05,.045,S,pah=.01)
            boru([(s*.68,-1.15,.93),(s*.80,-.6,1.02),(s*.76,.1,1.25),(s*.74,.7,1.24),(s*.72,1.6,1.0)],.022,K);kutu(s*.90,-.62,1.02,.20,.09,.07,G,pah=.025);kutu(s*.955,.45,.76,.03,.16,.025,D,pah=.006)
            kutu(s*.74,1.95,1.12,.04,.40,.34,K,pah=.015,rot=(-.3,0,0))
        kutu(0,2.02,1.28,1.66,.34,.035,K,pah=.012,rot=(-.10,0,0));kutu(0,2.19,1.27,1.4,.02,.02,S,pah=.004);kutu(0,-2.24,.45,1.1,.12,.12,K,pah=.03)
        for i in range(5): kutu(0,-1.72+i*.09,.815+i*.014,.52,.035,.02,K,pah=.006)
        kutu(.0,-1.35,.868,.13,.75,.012,T,False,pah=.002,rot=(-.13,0,0))
        for x in(-.35,.35): silin(x,2.27,.55,.10,.12,D,pah=.02,rot=(math.pi/2,0,0),n=18);silin(x,2.33,.55,.07,.02,N_,pah=0,rot=(math.pi/2,0,0),n=18)
    H=birles([o for o,_ in P],'yuksek')
    for o,d in P: # düşük: pah tek adım, ezik ve alt bölme yok
        for m in list(o.modifiers):
            if m.type=='BEVEL': m.segments=1
            elif m.name=='ss': m.levels=m.render_levels=0
            else: o.modifiers.remove(m)
    D_=birles([o for o,d in P if d],AD);bpy.ops.object.mode_set(mode='EDIT');bpy.ops.mesh.select_all(action='SELECT');bpy.ops.uv.smart_project(angle_limit=1.15,island_margin=.004);bpy.ops.object.mode_set(mode='OBJECT')
    for p in D_.data.polygons: p.use_smooth=True
    q=D_.modifiers.new('wn','WEIGHTED_NORMAL');q.keep_sharp=False;bpy.ops.object.modifier_apply(modifier='wn');q=D_.modifiers.new('t','TRIANGULATE');bpy.ops.object.modifier_apply(modifier='t')
    print(AD,'yüksek',len(H.data.polygons),'düşük üçgen',len(D_.data.polygons),[round(v,2) for v in D_.dimensions])
    T=pisir(H,D_,1024,.05,['renk','normal','ao','orm','isik']);O=KOK+f'/assets/props/{AD}/';os.makedirs(O+'textures',exist_ok=True)
    ao=T['ao'][...,:1];T['orm'][...,0]=ao[...,0];yaz(srgb(T['renk'])*(.6+.4*ao),O+'textures/d.png');yaz(T['normal'],O+'textures/n.png');yaz(T['orm'],O+'textures/r.png');yaz(srgb(T['isik']),O+'textures/e.png')
    m=bpy.data.materials.new(AD);m.use_nodes=True;D_.data.materials.clear();D_.data.materials.append(m)
    bpy.ops.object.select_all(action='DESELECT');D_.select_set(True);bpy.context.view_layer.objects.active=D_
    bpy.ops.export_scene.gltf(filepath=O+AD+'.gltf',export_format='GLTF_SEPARATE',use_selection=True,export_tangents=True,export_yup=True,export_animations=False)
    J=json.load(open(O+AD+'.gltf'));J['images']=[{'uri':'textures/%s.png'%c} for c in 'dnre'];J['textures']=[{'source':i} for i in range(4)]
    J['materials']=[{'name':AD,'pbrMetallicRoughness':{'baseColorTexture':{'index':0},'metallicRoughnessTexture':{'index':2}},'normalTexture':{'index':1},'occlusionTexture':{'index':2},'emissiveTexture':{'index':3},'emissiveFactor':[1,1,1]}];json.dump(J,open(O+AD+'.gltf','w'))
