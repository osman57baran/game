"""MakeHuman (CC0) temel gövdesinden şampiyon gövdesi üretir.

Koordinatlar glTF düzenindedir: Y yukarı, +Z ön, +X karakterin solu. Birim: metre.
"""
import gzip, json, os
import numpy as np

MH = os.environ.get('MH_DATA', '/home/user/makehumancommunity/mpfb2/src/mpfb/data')
T = os.path.join(MH, 'targets')

BONES = [  # (ad, ebeveyn, MakeHuman eklem küpü)
    ('hips', None, 'joint-pelvis'),
    ('spine', 'hips', 'joint-spine-3'),
    ('chest', 'spine', 'joint-spine-2'),
    ('neck', 'chest', 'joint-neck'),
    ('head', 'neck', 'joint-head'),
]
for s, m in (('L', 'l'), ('R', 'r')):
    BONES += [
        ('clav' + s, 'chest', f'joint-{m}-clavicle'),
        ('arm' + s, 'clav' + s, f'joint-{m}-shoulder'),
        ('fore' + s, 'arm' + s, f'joint-{m}-elbow'),
        ('hand' + s, 'fore' + s, f'joint-{m}-hand'),
        ('thigh' + s, 'hips', f'joint-{m}-upper-leg'),
        ('calf' + s, 'thigh' + s, f'joint-{m}-knee'),
        ('foot' + s, 'calf' + s, f'joint-{m}-ankle'),
        ('toe' + s, 'foot' + s, f'joint-{m}-foot-1'),
    ]
WMAP = {'Root': 'hips', 'pelvis': 'hips', 'spine_01': 'spine', 'spine_02': 'spine', 'spine_03': 'chest',
        'neck_01': 'neck', 'head': 'head'}
for s, m in (('L', 'l'), ('R', 'r')):
    WMAP.update({f'clavicle_{m}': 'clav' + s, f'upperarm_{m}': 'arm' + s, f'lowerarm_{m}': 'fore' + s,
                 f'hand_{m}': 'hand' + s, f'thigh_{m}': 'thigh' + s, f'calf_{m}': 'calf' + s,
                 f'foot_{m}': 'foot' + s, f'ball_{m}': 'toe' + s})

_base = None


def _load_base():
    global _base
    if _base: return _base
    V, UV, F, FT, G = [], [], [], [], []
    g = ''
    for ln in open(os.path.join(MH, '3dobjs/base.obj')):
        if ln.startswith('v '): V.append([float(x) for x in ln.split()[1:4]])
        elif ln.startswith('vt '): UV.append([float(x) for x in ln.split()[1:3]])
        elif ln.startswith('g '): g = ln.split()[1]
        elif ln.startswith('f '):
            a = [p.split('/') for p in ln.split()[1:]]
            F.append([int(p[0]) - 1 for p in a]); FT.append([int(p[1]) - 1 for p in a]); G.append(g)
    groups = json.load(open(os.path.join(MH, 'mesh_metadata/basemesh_vertex_groups.json')))
    w = json.load(open(os.path.join(MH, 'rigs/standard/weights.game_engine.json')))['weights']
    _base = dict(V=np.array(V), UV=np.array(UV), F=F, FT=FT, G=np.array(G), groups=groups, w=w)
    return _base


_tc = {}


def _target(path):
    if path not in _tc:
        idx, d = [], []
        with gzip.open(os.path.join(T, path + '.target.gz'), 'rt') as f:
            for ln in f:
                if ln.startswith('#') or not ln.strip(): continue
                p = ln.split(); idx.append(int(p[0])); d.append([float(x) for x in p[1:4]])
        _tc[path] = (np.array(idx, int), np.array(d).reshape(-1, 3))
    return _tc[path]


def rot_between(a, b):
    a = a / np.linalg.norm(a); b = b / np.linalg.norm(b)
    v = np.cross(a, b); c = a @ b
    if c < -0.9999: return np.diag([-1., 1., -1.])
    K = np.array([[0, -v[2], v[1]], [v[2], 0, -v[0]], [-v[1], v[0], 0]])
    return np.eye(3) + K + K @ K / (1 + c)


def axis_rot(ax, ang):
    ax = ax / np.linalg.norm(ax); c, s = np.cos(ang), np.sin(ang)
    K = np.array([[0, -ax[2], ax[1]], [ax[2], 0, -ax[0]], [-ax[1], ax[0], 0]])
    return np.eye(3) + s * K + (1 - c) * K @ K


class Human:
    """gender 0 kadın … 1 erkek; muscle/weight 0…1; details: {hedef yolu: ağırlık} ('eyes/*-eye-scale-incr' iki tarafı da uygular)."""

    def __init__(self, gender=1., muscle=.7, weight=.5, age=0., race=(1, 0, 0), ideal=.6, details=None,
                 head=1.2, hands=1.25, feet=1.12, shoulders=1.0, height=1.8, grip=(1.0, 1.0)):
        b = _load_base(); V = b['V'].copy()

        def add(p, w):
            if w > 1e-4:
                i, d = _target(p); V[i] += d * w
        mus = {'minmuscle': max(0, 1 - 2 * muscle), 'averagemuscle': 1 - abs(2 * muscle - 1), 'maxmuscle': max(0, 2 * muscle - 1)}
        wei = {'minweight': max(0, 1 - 2 * weight), 'averageweight': 1 - abs(2 * weight - 1), 'maxweight': max(0, 2 * weight - 1)}
        r = np.array(race, float); r /= r.sum()
        for gn, gw in (('female', 1 - gender), ('male', gender)):
            for an, aw in (('young', 1 - age), ('old', age)):
                for rn, rw in zip(('caucasian', 'asian', 'african'), r): add(f'macrodetails/{rn}-{gn}-{an}', gw * aw * rw)
                for mn, mw in mus.items():
                    for wn, ww in wei.items():
                        add(f'macrodetails/universal-{gn}-{an}-{mn}-{wn}', gw * aw * mw * ww)
                        add(f'macrodetails/proportions/{gn}-{an}-{mn}-{wn}-idealproportions', gw * aw * mw * ww * ideal)
        for p, w in (details or {}).items():
            if '*' in p: add(p.replace('*', 'l'), w); add(p.replace('*', 'r'), w)
            else: add(p, w)
        V *= .1
        self.F, self.FT, self.G, self.UV = b['F'], b['FT'], b['G'], b['UV']
        self.groups = b['groups']
        if 'vuv' not in b:
            u = np.zeros((len(V), 2))
            for f, t in zip(b['F'], b['FT']): u[f] = b['UV'][t]
            b['vuv'] = u
        self.vuv = b['vuv']
        # Ağırlık matrisi (parmaklar ayrı tutulur; tutuş pozundan sonra ele katılır)
        n = len(V); self.names = [x[0] for x in BONES]; ix = {k: i for i, k in enumerate(self.names)}
        W = np.zeros((n, len(self.names))); fing = {}
        for k, lst in b['w'].items():
            a = np.array(lst); 
            if not len(a): continue
            vi = a[:, 0].astype(int); vw = a[:, 1]
            if k in WMAP: W[vi, ix[WMAP[k]]] += vw
            else:
                fing[k] = np.zeros(n); fing[k][vi] = vw
                W[vi, ix['hand' + k[-1].upper()]] += vw
        J = lambda c, V=V: V[self.groups[c][0][0]:self.groups[c][0][1] + 1].mean(0)
        # Yardımcı geometri ağırlıkları eksikse en yakın gövde noktasından al
        s = W.sum(1); miss = np.where(s < .01)[0]; ok = np.arange(13380)[s[:13380] > .01]
        for i in range(0, len(miss), 512):
            m = miss[i:i + 512]; d = ((V[m][:, None] - V[ok][None]) ** 2).sum(-1); W[m] = W[ok[d.argmin(1)]]
        W /= W.sum(1, keepdims=True)
        # Üsluplaştırma: baş / el / ayak büyütme, omuz genişletme
        def scale(bone, c, k, extra=()):
            w = sum(W[:, ix[x]] for x in (bone, *extra))[:, None]
            V[:] = V + (V - c) * (k - 1) * w
        scale('head', J('joint-head') * .6 + J('joint-neck') * .4, head)
        for sd in 'lr':
            S = sd.upper(); c = J(f'joint-{sd}-hand').copy(); scale('hand' + S, c, hands)
            c = J(f'joint-{sd}-ankle').copy(); scale('foot' + S, c, feet, ('toe' + S,))
        if shoulders != 1:
            for S, sg in (('L', 1), ('R', -1)):
                a = W[:, ix['arm' + S]] + W[:, ix['fore' + S]] + W[:, ix['hand' + S]]
                w = np.maximum(a, np.clip((V[:, 0] * sg - .03) / .14, 0, 1) * np.clip((V[:, 1] - J('joint-spine-2')[1]) / .15, 0, 1))
                w *= 1 - W[:, ix['head']] - W[:, ix['neck']] * .8
                V[:, 0] += sg * (shoulders - 1) * .2 * np.clip(w, 0, 1)
        # Parmakları kavrama pozuna getir
        for sd, amt in (('l', grip[0]), ('r', grip[1])):
            if amt <= 0: continue
            k1, k4 = J(f'joint-{sd}-finger-2-1'), J(f'joint-{sd}-finger-5-1')
            fwd = J(f'joint-{sd}-finger-3-1') - J(f'joint-{sd}-hand'); across = k4 - k1
            for fi, nm in ((2, 'index'), (3, 'middle'), (4, 'ring'), (5, 'pinky')):
                ang = np.array([1.15, 1.45, .9]) * amt
                self._curl(V, sd, fi, nm, across * (1 if sd == 'l' else -1), ang, fing, J)
            tax = np.cross(J(f'joint-{sd}-finger-1-2') - J(f'joint-{sd}-finger-1-1'), across)
            pn = np.cross(fwd, across); pn /= np.linalg.norm(pn)
            self._curl(V, sd, 1, 'thumb', (fwd / np.linalg.norm(fwd)) * (1 if sd == 'l' else -1), np.array([.35, .5, .6]) * amt, fing, J)
        # Boy
        ymin = V[:13380, 1].min(); h = V[:13380, 1].max() - ymin
        k = height / h; V[:, 1] -= ymin; V *= k
        self.V, self.W, self.scale = V, W, k
        self.J = {bn: J(c, V) for bn, _, c in BONES}
        self.eyeL, self.eyeR = J('joint-l-eye', V), J('joint-r-eye', V)
        self.knuckle = {S: J(f'joint-{sd}-finger-3-1', V) for S, sd in (('L', 'l'), ('R', 'r'))}
        self.toeEnd = {S: J(f'joint-{sd}-foot-2', V) for S, sd in (('L', 'l'), ('R', 'r'))}
        self._frames()

    @staticmethod
    def _curl(V, sd, fi, nm, ax, ang, fing, J):
        for j in (0, 1, 2):
            c = J(f'joint-{sd}-finger-{fi}-{j + 1}').copy()
            w = sum(fing[f'{nm}_0{q}_{sd}'] for q in range(j + 1, 4)); w = np.clip(w, 0, 1).copy()
            for q in range(j + 1, 5):  # eklem küpleri de dönsün
                a, b = _base['groups'][f'joint-{sd}-finger-{fi}-{q}'][0]; w[a:b + 1] = 1 if q > j + 1 else 0
            R = axis_rot(ax, ang[j]); V[:] = V + ((V - c) @ R.T - (V - c)) * w[:, None]

    def _frames(self):
        """A-pozundaki kemik çerçeveleri: T-pozunda birim yönelim."""
        J = self.J; R = {n: np.eye(3) for n in self.names}
        for S, sg in (('L', 1.), ('R', -1.)):
            x = np.array([sg, 0, 0])
            R['arm' + S] = rot_between(x, J['fore' + S] - J['arm' + S])
            R['fore' + S] = rot_between(R['arm' + S] @ x, J['hand' + S] - J['fore' + S]) @ R['arm' + S]
            R['hand' + S] = rot_between(R['fore' + S] @ x, self.knuckle[S] - J['hand' + S]) @ R['fore' + S]
            d = np.array([sg * .05, -1, 0.])
            R['thigh' + S] = rot_between(d, J['calf' + S] - J['thigh' + S])
            R['calf' + S] = rot_between(R['thigh' + S] @ d, J['foot' + S] - J['calf' + S]) @ R['thigh' + S]
        self.R = R

    # --- yardımcılar -------------------------------------------------
    def faces(self, group):
        return [f for f, g in zip(self.F, self.G) if g == group]

    def to_world(self, bone, P):
        """Kemik yerel (T-pozu) → bağlama pozu dünyası."""
        return np.asarray(P, float) @ self.R[bone].T + self.J[bone]

    def to_local(self, bone, P):
        return (np.asarray(P, float) - self.J[bone]) @ self.R[bone]

    def length(self, a, b):
        return float(np.linalg.norm(self.J[a] - self.J[b]))
