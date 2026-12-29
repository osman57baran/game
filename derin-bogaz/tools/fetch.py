# Poly Haven (CC0) malzeme ve modellerini indirir
import json,os,sys,urllib.request as u
from concurrent.futures import ThreadPoolExecutor as X
def get(a):
    r=u.Request(a,headers={'User-Agent':'asset-fetch/1.0'});return u.urlopen(r,timeout=50).read()
T='rectangular_paving worn_plaster_wall red_plaster_weathered brick_wall_006 concrete_wall_007 square_tiled_wall rusty_painted_metal metal_plate fabric_leather_01 bitumen'.split()
M='exterior_aircon_unit wooden_crate_01 Barrel_01 metal_trash_can trashbag utility_box_01 round_wooden_table_01 wooden_stool_01 ocean_buoy planter_box_01 CoffeeCart_01 lifebuoy wooden_lantern_01 old_tyre'.split()
def save(url,p):
    os.makedirs(os.path.dirname(p),exist_ok=True)
    if not os.path.exists(p): open(p,'wb').write(get(url))
def tex(n):
    f=json.loads(get('https://api.polyhaven.com/files/'+n))
    for k,s in(('Diffuse','d'),('nor_gl','n'),('Rough','r')):
        if k in f: save(f[k]['1k']['jpg']['url'],f'assets/tex/{n}_{s}.jpg')
    return n
def mod(n):
    f=json.loads(get('https://api.polyhaven.com/files/'+n))['gltf']['1k']['gltf']
    save(f['url'],f'assets/props/{n}/{n}.gltf')
    for k,v in f['include'].items(): save(v['url'],f'assets/props/{n}/{k}')
    g=json.load(open(f'assets/props/{n}/{n}.gltf'));tri=0
    for m in g['meshes']:
        for p in m['primitives']: tri+=g['accessors'][p['indices']]['count']//3
    pos=[g['accessors'][p['attributes']['POSITION']] for m in g['meshes'] for p in m['primitives']]
    return n,tri,len(g['nodes']),len(g['materials']),[round(max(p['max'][i] for p in pos)-min(p['min'][i] for p in pos),2) for i in range(3)]
with X(12) as x:
    a=x.map(tex,T);b=x.map(mod,M);print(list(a));[print(q) for q in b]
