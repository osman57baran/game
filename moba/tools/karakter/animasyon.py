"""KayKit (CC0) hareketlerini ortak iskelete aktarır → public/models/anim.json (kuaterniyonlar int16, base64)."""
import sys, os, json, base64
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import numpy as np
import bpy
from insan import Human, axis_rot, rot_between, BONES
from pisir import reset

KK = os.environ.get('KAYKIT', '/home/user/kaykit-game-assets/kaykit-character-pack-adventures-1.0/addons/kaykit_character_pack_adventures/Characters/gltf/Knight.glb')
OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '../../public/models/anim.json')
CLIPS = {'idle': 'Idle', 'idle2h': '2H_Melee_Idle', 'run': 'Running_A', 'run2': 'Running_B', 'walk': 'Walking_A', 'slashD': '1H_Melee_Attack_Slice_Diagonal', 'slashH': '1H_Melee_Attack_Slice_Horizontal', 'chop': '1H_Melee_Attack_Chop',
         'stab': '1H_Melee_Attack_Stab', 'chop2h': '2H_Melee_Attack_Chop', 'slash2h': '2H_Melee_Attack_Slice', 'spin2h': '2H_Melee_Attack_Spin', 'stab2h': '2H_Melee_Attack_Stab', 'dual1': 'Dualwield_Melee_Attack_Slice', 'dual2': 'Dualwield_Melee_Attack_Chop',
         'shoot': 'Spellcast_Shoot', 'castUp': 'Spellcast_Raise', 'castLoop': 'Spellcasting', 'throw': 'Throw', 'block': 'Block_Attack', 'death': 'Death_A', 'cheer': 'Cheer', 'recall': 'Spellcast_Long', 'punch': 'Unarmed_Melee_Attack_Punch_A', 'aim': '2H_Ranged_Shoot', 'jump': 'Jump_Full_Short'}
LOOP = {'idle', 'idle2h', 'run', 'run2', 'walk', 'castLoop'}
MAP = {'hips': 'hips', 'spine': 'spine', 'chest': 'chest', 'head': 'head'}
for S, s in (('L', 'l'), ('R', 'r')): MAP.update({'arm' + S: 'upperarm.' + s, 'fore' + S: 'lowerarm.' + s, 'hand' + S: 'hand.' + s, 'slot' + S: 'handslot.' + s, 'thigh' + S: 'upperleg.' + s, 'calf' + S: 'lowerleg.' + s, 'foot' + S: 'foot.' + s, 'toe' + S: 'toes.' + s})
C = np.array([[1, 0, 0], [0, 0, 1], [0, -1, 0.]])  # Blender → glTF


def quat(R):
    t = np.trace(R)
    if t > 0: s = np.sqrt(t + 1) * 2; q = [(R[2, 1] - R[1, 2]) / s, (R[0, 2] - R[2, 0]) / s, (R[1, 0] - R[0, 1]) / s, s / 4]
    else:
        i = int(np.argmax(np.diag(R))); j, k = (i + 1) % 3, (i + 2) % 3; s = np.sqrt(max(1e-12, 1 + R[i, i] - R[j, j] - R[k, k])) * 2; q = [0] * 4; q[i] = s / 4; q[j] = (R[j, i] + R[i, j]) / s; q[k] = (R[k, i] + R[i, k]) / s; q[3] = (R[k, j] - R[j, k]) / s
    return np.array(q) / np.linalg.norm(q)


def slerpR(a, b, t):
    qa, qb = quat(a), quat(b); d = qa @ qb; qb = qb if d >= 0 else -qb; q = qa * (1 - t) + qb * t; return q2m(q / np.linalg.norm(q))


def q2m(q):
    x, y, z, w = q; return np.array([[1 - 2 * (y * y + z * z), 2 * (x * y - z * w), 2 * (x * z + y * w)], [2 * (x * y + z * w), 1 - 2 * (x * x + z * z), 2 * (y * z - x * w)], [2 * (x * z - y * w), 2 * (y * z + x * w), 1 - 2 * (x * x + y * y)]])


reset(); bpy.ops.import_scene.gltf(filepath=KK); arm = next(o for o in bpy.data.objects if o.type == 'ARMATURE'); sc = bpy.context.scene; sc.render.fps = 24
rest = {b.name: np.array(b.matrix_local)[:3, :3] for b in arm.data.bones}; rp = {b.name: C @ np.array(b.head_local) for b in arm.data.bones}
h = Human(1, .8, .5); names = [b[0] for b in BONES] + ['slotL', 'slotR']; par = {b[0]: b[1] for b in BONES}; par.update(slotL='handL', slotR='handR')
off = {n: (h.J[n] if par[n] is None else h.R[par[n]].T @ (h.J[n] - h.J[par[n]])) for n in names if n in h.J}; HK = h.J['hips'][1]; kk = HK / rp['hips'][1]
tip = {S: h.R['foot' + S].T @ (h.toeEnd[S] - h.J['toe' + S]) for S in 'LR'}
FPS = 30; anim = {}


def fk_min(G, hip):
    """Verilen dünya yönelimleriyle en alçak taban noktası."""
    P = {'hips': hip}; lo = 9
    for n in names[1:]:
        if n in off: P[n] = P[par[n]] + G[par[n]] @ off[n]
    for S in 'LR': a = P['foot' + S]; lo = min(lo, (a + G['foot' + S] @ np.array([0, -h.J['foot' + S][1], -.06]))[1], (P['toe' + S] + G['toe' + S] @ (tip[S] * [1, 0, 1] + [0, -h.J['toe' + S][1], 0]))[1])
    return lo


def store(name, Gs, hips, loop, dur):
    n = len(Gs); Q = np.zeros((n, len(names), 4))
    for f, G in enumerate(Gs):
        for i, b in enumerate(names): Q[f, i] = quat(G[b] if par[b] is None else G[par[b]].T @ G[b])
    for f in range(1, n): sg = np.sign((Q[f] * Q[f - 1]).sum(-1)); sg[sg == 0] = 1; Q[f] *= sg[:, None]
    anim[name] = dict(n=n, dur=round(dur, 4), loop=loop, q=base64.b64encode(np.round(Q * 32767).astype('<i2').tobytes()).decode(), h=[[round(float(x), 4) for x in p] for p in hips])


def neutral(D):
    G = dict(D); G['neck'] = slerpR(D['chest'], D['head'], .5)
    for S, x in (('L', 1), ('R', -1)):  # köprücük: kol yükselince bir miktar izler
        G['clav' + S] = slerpR(D['chest'], D['arm' + S], .16)
    return G


# Silah taşıma pozları: temel klibin üstüne kol yönelimi
def frame(S, f, up):
    f = np.asarray(f, float); f /= np.linalg.norm(f); u = np.asarray(up, float); u = u - f * (u @ f); u /= np.linalg.norm(u); x = f * (1 if S == 'L' else -1); return np.stack([x, np.cross(u, x), u], 1)


def carry(G, S, arm_d, fore_d, up, tw=None):
    """up: silah ekseninin (yerel +Z) dünyada bakacağı yön."""
    T = G['chest'] if tw is None else slerpR(np.eye(3), G['chest'], tw); sg = 1 if S == 'L' else -1; x = np.array([sg, 0, 0.]); a = np.asarray(arm_d, float) * [sg, 1, 1]; a /= np.linalg.norm(a)
    G['arm' + S] = T @ rot_between(x, a); F = T @ frame(S, np.asarray(fore_d, float) * [sg, 1, 1], up); G['fore' + S] = F; G['hand' + S] = F; G['slot' + S] = F; G['clav' + S] = slerpR(G['chest'], G['arm' + S], .16)


KEEP = {}
def variant(src, dst, fn):
    Gs, H, loop, dur = KEEP[src]; out = []
    for i, G in enumerate(Gs):
        G = dict(G); fn(G, np.sin(2 * np.pi * i / max(1, len(Gs) - 1))); out.append(G)
    store(dst, out, H, loop, dur)


def lower(G, S, deg):
    sg = 1 if S == 'L' else -1; Z = G['chest'] @ axis_rot(np.array([0, 0, 1.]), -sg * np.radians(deg)) @ G['chest'].T
    for b in ('arm', 'fore', 'hand', 'slot'): G[b + S] = Z @ G[b + S]



for nm, src in CLIPS.items():
    act = bpy.data.actions[src]; arm.animation_data.action = act
    if hasattr(arm.animation_data, 'action_slot') and act.slots: arm.animation_data.action_slot = act.slots[0]
    f0, f1 = act.frame_range; dur = (f1 - f0) / sc.render.fps; n = max(2, int(round(dur * FPS)) + 1); Gs, H = [], []
    for i in range(n):
        f = f0 + (f1 - f0) * i / (n - 1); sc.frame_set(int(f), subframe=f - int(f)); D = {}
        for a, b in MAP.items(): M = np.array(arm.pose.bones[b].matrix)[:3, :3]; M = M / np.linalg.norm(M, axis=0); D[a] = C @ M @ rest[b].T @ C.T
        G = neutral(D); p = C @ np.array(arm.pose.bones['hips'].matrix)[:3, 3]; hp = (p - rp['hips']) * kk * .8 + [0, HK, 0]
        if nm not in ('death', 'jump'):  # ayakları yere bastır
            lo = fk_min(G, hp); kf = min((C @ np.array(arm.pose.bones[b].matrix)[:3, 3])[1] - rp[b][1] for b in ('foot.l', 'foot.r', 'toes.l', 'toes.r')); hp = hp - [0, lo - max(0, kf) * kk * .7, 0]
        elif nm == 'death': hp[1] = max(hp[1], .16)
        Gs.append(G); H.append(hp / HK)
    if nm in LOOP and nm != 'castLoop':
        for G in Gs:
            for S in 'LR': lower(G, S, 16)
    KEEP[nm] = (Gs, H, nm in LOOP, dur); store(nm, Gs, H, nm in LOOP, dur)

for b in ('idle', 'run', 'walk'):
    r = b != 'idle'; q = .35 if r else 1
    st = lambda G, w, r=r: carry(G, 'R', (.32, -1, -.12 + .1 * w), (.22, -.28 + .06 * w, 1), (.02, 1, .10 + .2 * r), q)
    hv = lambda G, w, r=r: carry(G, 'R', (.35, -1, .05 + .08 * w), (.05, -.05 + .04 * w, 1), (-.12, .72, -.69), q)
    sh = lambda G, w, r=r: carry(G, 'L', (.42, -1, .2 + .05 * w), (-.12, .02 + .03 * w, 1), (0, 1, .05), q)
    bw = lambda G, w, r=r: carry(G, 'L', (.45, -1, .05 + .1 * w), (.25, -.55, 1), (0, 1, .35), q)
    ob = lambda G, w, r=r: carry(G, 'R', (.4, -1, .1), (.35, .02 + .05 * w, 1), (1, 0, .3), q)
    variant(b, b + '_asa', st); variant(b, b + '_agir', hv); variant(b, b + '_kalkan', lambda G, w: (hv(G, w), sh(G, w))); variant(b, b + '_yay', bw); variant(b, b + '_kure', ob)

# Yay çekme: el yapımı (KayKit'te yalnız arbalet var)
idle = None
arm.animation_data.action = bpy.data.actions['Idle']; arm.animation_data.action_slot = bpy.data.actions['Idle'].slots[0]; sc.frame_set(0)
D0 = {a: C @ (lambda M: M / np.linalg.norm(M, axis=0))(np.array(arm.pose.bones[b].matrix)[:3, :3]) @ rest[b].T @ C.T for a, b in MAP.items()}


def aim_pose(draw, rel):
    """draw 0…1 kiriş gerginliği, rel: bırakma geri tepmesi."""
    D = dict(D0); Y = axis_rot(np.array([0, 1, 0.]), -1.15); T = Y; D['hips'] = axis_rot(np.array([0, 1, 0.]), -.35); D['spine'] = axis_rot(np.array([0, 1, 0.]), -.75); D['chest'] = T; D['head'] = axis_rot(np.array([0, 1, 0.]), -.15)
    lx = np.array([1, 0, 0.]); d = np.array([.10, .02 + .05 * rel, 1.]); d /= np.linalg.norm(d)
    B = np.stack([d, [0, 1, 0], np.cross(d, [0, 1, 0])], 1); B[:, 1] = np.cross(B[:, 2], B[:, 0]); roll = axis_rot(np.array([1., 0, 0]), np.pi / 2)
    D['armL'] = B @ roll; D['foreL'] = B @ roll; D['handL'] = B @ roll; D['slotL'] = B @ roll
    up = np.array([-.75 * (.3 + .7 * draw), .06, .75 - .85 * draw]); up /= np.linalg.norm(up); fo = np.array([.35 + .35 * draw, .06, .95 - .15 * draw]); fo /= np.linalg.norm(fo)
    D['armR'] = rot_between(-lx, up); D['foreR'] = rot_between(D['armR'] @ -lx, fo) @ D['armR']; D['handR'] = D['foreR']; D['slotR'] = D['foreR']
    for S, x in (('L', .16), ('R', -.16)): pass
    return neutral(D)


G0 = neutral(D0); Gs, H = [], []; n = 22
for i in range(n):
    t = i / (n - 1); k = np.clip(t / .2, 0, 1) * np.clip((1 - t) / .25, 0, 1); k = k * k * (3 - 2 * k); dr = np.clip((t - .1) / .3, 0, 1) * (t < .5); rel = np.clip((t - .5) / .08, 0, 1) * np.clip((.8 - t) / .2, 0, 1)
    A = aim_pose(dr, rel); G = {b: slerpR(G0[b], A[b], k) for b in names}; hp = np.array([0, HK, 0]); Gs.append(G); H.append((hp - [0, fk_min(G, hp), 0]) / HK)
store('bow', Gs, H, False, .7)
os.makedirs(os.path.dirname(OUT), exist_ok=True); json.dump(dict(fps=FPS, bones=names, parents=[par[n] for n in names], clips=anim), open(OUT, 'w'), separators=(',', ':')); print(len(anim), 'klip', os.path.getsize(OUT) // 1024, 'KB')
