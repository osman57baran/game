"""Geometri kiti: her fonksiyon Part döndürür (glTF koordinatlarında, bağlama pozunda)."""
import numpy as np
import bpy
import bmesh

TAU = np.pi * 2


def unit(v):
    v = np.asarray(v, float); return v / (np.linalg.norm(v) + 1e-12)


class Part:
    """W: None → en yakın gövde ağırlığı; str → tek kemik; dict{kemik: dizi/sayı}."""

    def __init__(self, V, F, mat='', W=None, uv=1., smooth=40, attr=None, uv0=None):
        self.V = np.asarray(V, float).reshape(-1, 3); self.F = [list(f) for f in F]
        self.mat, self.W, self.uv, self.smooth, self.attr, self.uv0 = mat, W, uv, smooth, attr, uv0; self.st = None

    def copy(self, **k):
        p = Part(self.V.copy(), self.F, self.mat, self.W, self.uv, self.smooth, self.attr, self.uv0)
        p.st = self.st if len(p.V) == len(self.V) else None
        for a, b in k.items(): setattr(p, a, b)
        return p

    def move(self, d): self.V = self.V + np.asarray(d, float); return self
    def scale(self, s, c=(0, 0, 0)): c = np.asarray(c, float); self.V = (self.V - c) * np.asarray(s, float) + c; return self

    def rot(self, ax, deg, c=(0, 0, 0)):
        from insan import axis_rot
        ax = {'x': (1, 0, 0), 'y': (0, 1, 0), 'z': (0, 0, 1)}.get(ax, ax) if isinstance(ax, str) else ax
        c = np.asarray(c, float); self.V = (self.V - c) @ axis_rot(np.asarray(ax, float), np.radians(deg)).T + c; return self

    def mirror(self):
        """X ekseninde ayna; kemik adlarının L/R soneklerini çevirir."""
        q = self.copy(); q.V = self.V * [-1, 1, 1]; q.F = [f[::-1] for f in self.F]
        sw = lambda n: n[:-1] + {'L': 'R', 'R': 'L'}[n[-1]] if n and n[-1] in 'LR' else n
        if isinstance(q.W, str): q.W = sw(q.W)
        elif isinstance(q.W, dict): q.W = {sw(k): v for k, v in q.W.items()}
        return q


def join(*ps, **k):
    ps = [p for p in ps if p is not None]
    V, F, n = [], [], 0
    for p in ps: V.append(p.V); F += [[i + n for i in f] for f in p.F]; n += len(p.V)
    q = ps[0].copy(V=np.vstack(V), F=F)
    if any(p.st is not None for p in ps): q.st = np.vstack([p.st if p.st is not None else np.zeros((len(p.V), 2)) for p in ps])
    if all(isinstance(p.W, dict) for p in ps):
        ks = {a for p in ps for a in p.W}; q.W = {a: np.concatenate([np.broadcast_to(p.W.get(a, 0.), len(p.V)) for p in ps]) for a in ks}
    elif len({p.W for p in ps if not isinstance(p.W, dict)}) > 1 or any(isinstance(p.W, dict) for p in ps):
        if any(p.W is not None for p in ps):
            ws = [p.W if isinstance(p.W, dict) else {p.W: 1.} for p in ps]; ks = {a for w in ws for a in w}
            q.W = {a: np.concatenate([np.broadcast_to(w.get(a, 0.), len(p.V)) for w, p in zip(ws, ps)]) for a in ks}
    for a, b in k.items(): setattr(q, a, b)
    return q


def grid(P, closeU=False, closeV=False, flip=False):
    """P: (n, m, 3) noktalar → dörtgen ağ."""
    n, m = P.shape[:2]; F = []
    for i in range(n if closeU else n - 1):
        for j in range(m if closeV else m - 1):
            a, b, c, d = i * m + j, i * m + (j + 1) % m, ((i + 1) % n) * m + (j + 1) % m, ((i + 1) % n) * m + j
            F.append([a, d, c, b] if flip else [a, b, c, d])
    return Part(P.reshape(-1, 3), F)


def loft(rings, cap0=True, cap1=True, **k):
    """Kapalı halkalar arasında yüzey (halkalar yukarıdan bakınca aynı yönde)."""
    P = np.array(rings); p = grid(P, closeV=True); n, m = P.shape[:2]
    if cap0: p.F.append(list(range(m))[::-1])
    if cap1: p.F.append([(n - 1) * m + j for j in range(m)])
    fix(p)
    for a, b in k.items(): setattr(p, a, b)
    return p


def fix(p):
    """Normalleri dışa çevir."""
    bm = to_bm(p); bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    if any(e.is_boundary for e in bm.edges):  # açık yüzeyde yön belirsiz: merkezden dışarı baksın
        bm.normal_update(); c = p.V.mean(0)
        if sum(f.normal.dot(f.calc_center_median() - __import__('mathutils').Vector(c)) * f.calc_area() for f in bm.faces) < 0: bmesh.ops.reverse_faces(bm, faces=bm.faces)
    q = from_bm(bm); p.V, p.F = q.V, q.F; return p


def to_bm(p):
    bm = bmesh.new(); vs = [bm.verts.new(v) for v in p.V]
    for f in p.F:
        if len(set(f)) >= 3:
            try: bm.faces.new([vs[i] for i in dict.fromkeys(f)])
            except ValueError: pass
    bm.verts.ensure_lookup_table(); bm.verts.index_update(); return bm


def from_bm(bm, free=True):
    bm.verts.index_update(); V = [v.co[:] for v in bm.verts]; F = [[v.index for v in f.verts] for f in bm.faces]
    if free: bm.free()
    return Part(V, F)


def curve(pts, n):
    """Catmull-Rom ile yumuşak eğri örnekle."""
    p = np.asarray(pts, float)
    if len(p) == 2: return p[0] + (p[1] - p[0]) * np.linspace(0, 1, n)[:, None]
    p = np.vstack([2 * p[0] - p[1], p, 2 * p[-1] - p[-2]]); t = np.linspace(0, len(p) - 3 - 1e-9, n); i = t.astype(int); f = (t - i)[:, None]
    a, b, c, d = p[i], p[i + 1], p[i + 2], p[i + 3]
    return .5 * (2 * b + (c - a) * f + (2 * a - 5 * b + 4 * c - d) * f ** 2 + (3 * b - a - 3 * c + d) * f ** 3)


def interp(vals, n):
    v = np.atleast_1d(np.asarray(vals, float)); return np.interp(np.linspace(0, 1, n), np.linspace(0, 1, len(v)), v) if len(v) > 1 else np.full(n, v[0])


def frames(C, up=(0, 0, 1)):
    T = np.gradient(C, axis=0); T /= np.linalg.norm(T, axis=1, keepdims=True) + 1e-12
    N = []; n = np.asarray(up, float)
    for t in T:
        n = n - t * (n @ t); n = unit(n) if np.linalg.norm(n) > 1e-6 else unit(np.cross(t, [1, .1, 0])); N.append(n)
    N = np.array(N); return T, N, np.cross(T, N)


def tube(pts, r, n=10, seg=8, flat=1., up=(0, 0, 1), section=None, twist=0, cap=True, **k):
    """Eğri boyunca süpürme. r: yarıçap listesi; flat: up yönünde kalınlık oranı; section: (seg,2) özel kesit."""
    C = curve(pts, n); R = interp(r, n); FL = interp(flat, n); T, N, B = frames(C, up)
    a = np.linspace(0, TAU, seg, endpoint=False)
    S = np.c_[np.cos(a), np.sin(a)] if section is None else np.asarray(section, float)
    rings = []
    for i in range(n):
        th = twist * i / (n - 1); c, s = np.cos(th), np.sin(th); u = N[i] * c + B[i] * s; w = -N[i] * s + B[i] * c
        rings.append(C[i] + R[i] * (S[:, :1] * w + S[:, 1:] * u * FL[i]))
    p = loft(rings, cap, cap, **k); m = len(S)
    p.st = np.array([[abs(2 * j / m - 1), i / (n - 1)] for i in range(n) for j in range(m)]) + [np.random.rand() * 9, 0]
    return p


def lathe(prof, seg=16, axis='y', arc=1., **k):
    """prof: [(yarıçap, yükseklik)…]"""
    pr = np.asarray(prof, float); a = np.linspace(0, TAU * arc, seg, endpoint=arc < 1)
    P = np.stack([np.stack([r * np.cos(a), np.full_like(a, y), r * np.sin(a)], -1) for r, y in pr])
    p = grid(P, closeV=arc >= 1); q = weld(p, 1e-5); fix(q)
    if axis == 'z': q.V = q.V[:, [0, 2, 1]] * [1, -1, 1]
    if axis == 'x': q.V = q.V[:, [1, 0, 2]] * [1, -1, 1]
    for a_, b in k.items(): setattr(q, a_, b)
    return q


def weld(p, d=1e-4):
    bm = to_bm(p); bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=d); q = from_bm(bm); p.V, p.F = q.V, q.F; return p


def subdiv(p, n=1):
    """Catmull-Clark alt bölme."""
    me = bpy.data.meshes.new('t'); me.from_pydata(p.V.tolist(), [], p.F); o = bpy.data.objects.new('t', me); bpy.context.scene.collection.objects.link(o)
    m = o.modifiers.new('s', 'SUBSURF'); m.levels = m.render_levels = n
    ev = o.evaluated_get(bpy.context.evaluated_depsgraph_get()).to_mesh()
    q = p.copy(V=[v.co[:] for v in ev.vertices], F=[list(f.vertices) for f in ev.polygons])
    bpy.data.objects.remove(o); bpy.data.meshes.remove(me); return q


def sphere(c, r, seg=14, **k):
    r = np.broadcast_to(np.asarray(r, float), 3); a = np.linspace(0, np.pi, max(5, seg // 2 + 1))
    p = lathe([(np.sin(x), -np.cos(x)) for x in a], seg, **k); p.V = p.V * r + np.asarray(c, float); return p


def box(c, s, bev=0., **k):
    s = np.asarray(s, float) / 2; V = [[x, y, z] for x in (-1, 1) for y in (-1, 1) for z in (-1, 1)]
    F = [[0, 1, 3, 2], [4, 6, 7, 5], [0, 4, 5, 1], [2, 3, 7, 6], [0, 2, 6, 4], [1, 5, 7, 3]]
    p = Part(np.array(V) * s, F, **k)
    if bev: bevel(p, bev)
    p.V = p.V + np.asarray(c, float); return p


def bevel(p, w, angle=30, seg=1):
    bm = to_bm(p); es = [e for e in bm.edges if len(e.link_faces) == 2 and e.calc_face_angle(0) > np.radians(angle)]
    bmesh.ops.bevel(bm, geom=es, offset=w, segments=seg, affect='EDGES', profile=.5, clamp_overlap=True); q = from_bm(bm); p.V, p.F = q.V, q.F; return p


def gem(c, r, h=None, seg=6, ax=(0, 1, 0), **k):
    """Yontulmuş kristal (iki ucu sivri)."""
    from insan import rot_between
    h = h or r * 1.6; p = lathe([(0, -h), (r * .72, -h * .35), (r, 0), (r * .8, h * .4), (0, h)], seg, smooth=5, **k)
    p.V = p.V @ rot_between(np.array([0, 1, 0.]), np.asarray(ax, float)).T + np.asarray(c, float); return p


def blade(outline, thick, ridge=1., edge=.12, **k):
    """XY düzleminde kapalı dış hat; ortası şişkin, kenarı keskin levha. outline: (n,2)."""
    O = np.asarray(outline, float); c = O.mean(0); n = len(O)
    d = c + (O - c) * (1 - edge * 1.6)
    inner = c + (O - c) * .35
    V = np.vstack([np.c_[O, np.zeros(n)], np.c_[d, np.full(n, thick * .7)], np.c_[inner, np.full(n, thick * ridge)],
                   np.c_[d, np.full(n, -thick * .7)], np.c_[inner, np.full(n, -thick * ridge)]])
    F = []
    for i in range(n):
        j = (i + 1) % n
        F += [[i, j, n + j, n + i], [n + i, n + j, 2 * n + j, 2 * n + i], [j, i, 3 * n + i, 3 * n + j], [3 * n + j, 3 * n + i, 4 * n + i, 4 * n + j]]
    F += [list(range(2 * n, 3 * n)), list(range(4 * n, 5 * n))[::-1]]
    p = Part(V, F, smooth=25); fix(p)
    for a, b in k.items(): setattr(p, a, b)
    return p


def sword_blade(L, w, t, fuller=.4, tip=.18, curve_=0., steps=8, waist=0., **k):
    """Y boyunca uzanan, ortası oluklu namlu; kesit elmas."""
    rings = []
    for i, y in enumerate(np.linspace(0, 1, steps)):
        ww = w * (1 - waist * np.sin(np.pi * min(1, y * 1.3)) ) * (1 if y < 1 - tip else max(.02, (1 - y) / tip) ** .7); tt = t * (1 - .5 * y)
        cx = curve_ * y * y
        S = [(1, 0), (.5, .8), (.18, .8 - fuller), (-.18, .8 - fuller), (-.5, .8), (-1, 0), (-.5, -.8), (-.18, -.8 + fuller), (.18, -.8 + fuller), (.5, -.8)]
        rings.append([[cx + a * ww, y * L, b * tt] for a, b in S])
    return loft(rings, smooth=25, **k)


def prism(outline, z0, z1, bev=0, **k):
    O = np.asarray(outline, float); n = len(O); V = np.vstack([np.c_[O, np.full(n, z0)], np.c_[O, np.full(n, z1)]])
    F = [list(range(n))[::-1], list(range(n, 2 * n))] + [[i, (i + 1) % n, n + (i + 1) % n, n + i] for i in range(n)]
    p = Part(V, F, smooth=30); fix(p)
    if bev: bevel(p, bev)
    for a, b in k.items(): setattr(p, a, b)
    return p


def sheet(P, thick, **k):
    """Açık yüzeyi (n,m,3) kalınlaştır."""
    P = np.asarray(P, float); n, m = P.shape[:2]
    du = np.gradient(P, axis=0); dv = np.gradient(P, axis=1); N = np.cross(du, dv); N /= np.linalg.norm(N, axis=-1, keepdims=True) + 1e-9
    A = P + N * thick / 2; B = P - N * thick / 2; a, b = grid(A), grid(B, flip=True)
    rim = [i for i in range(m)] + [i * m + m - 1 for i in range(1, n)] + [(n - 1) * m + j for j in range(m - 2, -1, -1)] + [i * m for i in range(n - 2, 0, -1)]
    F = a.F + [[i + n * m for i in f] for f in b.F] + [[rim[i], rim[(i + 1) % len(rim)], rim[(i + 1) % len(rim)] + n * m, rim[i] + n * m] for i in range(len(rim))]
    p = Part(np.vstack([a.V, b.V]), F); fix(p)
    for x, y in k.items(): setattr(p, x, y)
    return p


# ------------------------------------------------------------------
# Gövdeye oturan parçalar
class Kit:
    def __init__(self, h):
        self.h = h; self.ix = {n: i for i, n in enumerate(h.names)}; self._hull = {}
        hv = h.V[:13380][h.W[:13380, self.ix['head']] > .85]
        self.hc = (hv.max(0) + hv.min(0)) / 2; self.hr = (hv.max(0) - hv.min(0)) / 2  # baş merkezi/yarıçapı
        self.hc[2] -= self.hr[2] * .06; self.hr[0] *= .92

    def w(self, *bones): return sum(self.h.W[:, self.ix[b]] for b in bones)

    def shell(self, bones, cuts=(), off=.012, mat='', thick=None, src='body', smooth_it=2, infl=None, minw=.4, lip=True, **k):
        """Gövde yüzeyinin bir bölgesini dışa kaydırıp kabuk yapar. cuts: [(nokta, dış normal)] — normal yönündeki taraf atılır."""
        h = self.h; w = self.w(*bones); fs = [f for f in h.faces(src) if w[f].mean() > minw]
        used = sorted({i for f in fs for i in f}); mp = {v: i for i, v in enumerate(used)}
        bm = bmesh.new(); dl = bm.verts.layers.deform.verify(); ul = bm.verts.layers.float_vector.new('mhuv')
        vs = [bm.verts.new(h.V[i]) for i in used]
        for v, i in zip(vs, used):
            for j in np.where(h.W[i] > .01)[0]: v[dl][int(j)] = float(h.W[i, j])
        for v, i in zip(vs, used): v[ul] = (*h.vuv[i], 0)
        for f in fs:
            try: bm.faces.new([vs[mp[i]] for i in f])
            except ValueError: pass
        bm.normal_update()
        for co, no in cuts:
            bmesh.ops.bisect_plane(bm, geom=bm.verts[:] + bm.edges[:] + bm.faces[:], dist=1e-4, plane_co=co, plane_no=no, clear_outer=True)
        bmesh.ops.delete(bm, geom=[v for v in bm.verts if not v.link_faces], context='VERTS')
        for _ in range(smooth_it): bmesh.ops.smooth_vert(bm, verts=[v for v in bm.verts if not v.is_boundary], factor=.5, use_axis_x=True, use_axis_y=True, use_axis_z=True)
        bm.normal_update(); bm.verts.ensure_lookup_table(); bm.verts.index_update()
        N = np.array([v.normal[:] for v in bm.verts]); P = np.array([v.co[:] for v in bm.verts])
        o = np.full(len(P), off, float) if not callable(off) else off(P)
        if infl is not None: o = o + infl(P)
        Q = P + N * o[:, None]; W = np.zeros((len(P), len(h.names)))
        for i, v in enumerate(bm.verts):
            for j, x in v[dl].items(): W[i, j] = x
        F = [[v.index for v in f.verts] for f in bm.faces]; uv0 = np.array([v[ul][:2] for v in bm.verts])
        if lip:
            t = thick or min(.02, float(np.mean(o)) + .004)
            be = [e for e in bm.edges if e.is_boundary]; bi = {}
            VV = [Q]; WW = [W]; n = len(Q)
            for e in be:
                f = e.link_faces[0]; idx = [v.index for v in f.verts]; a, b = e.verts[0].index, e.verts[1].index
                if idx[(idx.index(a) + 1) % len(idx)] != b: a, b = b, a
                for q in (a, b):
                    if q not in bi: bi[q] = n + len(bi)
                F.append([b, a, bi[a], bi[b]])
            keys = list(bi); 
            if keys: VV.append(Q[keys] - N[keys] * t); WW.append(W[keys])
            Q = np.vstack(VV); W = np.vstack(WW); uv0 = np.vstack([uv0, uv0[keys]]) if keys else uv0
        bm.free(); return Part(Q, F, mat, {n: W[:, i] for i, n in enumerate(h.names)}, uv0=uv0, **k)

    # kemik boyunca düzlem: t=0 kemik başı, 1 ucu
    def at(self, bone, t, tip=None, tilt=(0, 0, 0)):
        h = self.h; S = bone[-1]; nxt = tip or {'arm': 'fore', 'fore': 'hand', 'thigh': 'calf', 'calf': 'foot'}[bone[:-1]] + S
        a, b = h.J[bone], h.J[nxt]; d = unit(b - a); return a + (b - a) * t, unit(d + np.asarray(tilt, float))

    def limb(self, bone, t0, t1, off, mat, tilt0=(0, 0, 0), tilt1=(0, 0, 0), bones=None, **k):
        """Kol/bacak çevresinde t0…t1 arası kılıf. 1'den büyük t bir sonraki kemiğe taşar."""
        S = bone[-1]; chain = {'arm': ['clav', 'arm', 'fore'], 'fore': ['arm', 'fore', 'hand'], 'thigh': ['hips', 'thigh', 'calf'], 'calf': ['thigh', 'calf', 'foot']}[bone[:-1]]
        bs = bones or [c + S if c != 'hips' else 'hips' for c in chain]
        p0, d0 = self.at(bone, t0, tilt=tilt0); p1, d1 = self.at(bone, t1, tilt=tilt1)
        cuts = [(p0, -d0), (p1, d1)]
        if bone[:-1] in ('thigh', 'calf'): cuts.append(((.001 if S == 'L' else -.001, 0, 0), (-1 if S == 'L' else 1, 0, 0)))
        return self.shell(bs, cuts, off, mat, minw=.5, **k)

    def ring(self, y, off=.0, seg=32, group='body', lo=None):
        """y yüksekliğinde gövde kesitinin açıya göre yarıçapı → (seg,3) halka."""
        h = self.h; tw = self.w('hips', 'spine', 'chest', 'thighL', 'thighR', 'calfL', 'calfR')
        key = round(y, 3); V = h.V[:13380]; sel = (np.abs(V[:, 1] - y) < .03) & (tw[:13380] > .6)
        P = V[sel]; c = np.array([0, y, P[:, 2].mean()]); a = np.linspace(0, TAU, seg, endpoint=False)
        D = np.c_[np.sin(a), np.cos(a)]; r = (P[:, [0, 2]] - c[[0, 2]]) @ D.T; r = r.max(0)
        r = (np.roll(r, 1) + 2 * r + np.roll(r, -1)) / 4
        return np.c_[D[:, 0] * (r + off), np.full(seg, y), D[:, 1] * (r + off) + c[2]]

    def on(self, bone, p):
        """Kemik yerel T-pozu parçasını yerleştir ve o kemiğe bağla."""
        q = p.copy(V=self.h.to_world(bone, p.V)); q.W = bone; return q

    def skirt(self, y0, y1, mat, flare=.12, folds=10, fold=.02, seg=48, rows=8, off=.02, thick=.012, front=None, slit=None, hem=None, legw=.75, shape=1.3, **k):
        """Belden aşağı kıvrımlı etek. hem(a): açıya göre alt kenar yüksekliği; slit: [(açı, yarı genişlik)] açıklıkları."""
        top = self.ring(y0, off, seg); a = np.linspace(0, TAU, seg, endpoint=False); c = np.array([0, 0, top[:, 2].mean()])
        d = np.c_[np.sin(a), np.zeros(seg), np.cos(a)]; r0 = ((top - c) * d).sum(1); hip = self.ring(max(y1, self.h.J['hips'][1] - .06), off, seg); rh = ((hip - c) * d).sum(1)
        ph = self.h.J['hips'][1] - .06; P = []
        for t in np.linspace(0, 1, rows):
            yb = y1 if hem is None else y1 + hem(a); y = y0 + (yb - y0) * t
            u = np.clip((y0 - y) / max(.01, y0 - ph), 0, 1); r = r0 + (rh - r0) * u * u * (3 - 2 * u) + flare * t ** shape
            r = np.maximum(r, r0 * .98) + fold * t ** .8 * np.cos(a * folds + .6 * np.sin(a * 3))
            P.append(np.c_[d[:, 0] * r, np.broadcast_to(y, seg), d[:, 2] * r + c[2]])
        P = np.array(P)
        if slit:
            parts = []; keep = np.ones(seg, bool)
            for an, hw in slit: keep &= np.abs((a - np.radians(an) + np.pi) % TAU - np.pi) > np.radians(hw)
            st = next(i for i in range(seg) if keep[i] and not keep[i - 1]); idx = [(st + i) % seg for i in range(seg)]; run = []
            for i in idx + [None]:
                if i is not None and keep[i]: run.append(i)
                elif len(run) > 1: parts.append(sheet(P[:, run], thick)); run = []
                else: run = []
            p = join(*parts)
        else:
            I = P - d[None] * thick; p = join(grid(P, closeV=True), grid(I, closeV=True, flip=True), grid(np.stack([I[-1], P[-1]]), closeV=True)); weld(p); fix(p)
        p.mat = mat; p.W = self.skirt_w(p.V, y0, legw)
        for x, y in k.items(): setattr(p, x, y)
        return p

    def skirt_w(self, V, y0, legw=.75):
        hy = self.h.J['hips'][1]; ky = self.h.J['calfL'][1]
        leg = np.clip((hy + .04 - V[:, 1]) / (hy - ky), 0, 1) ** .8 * legw; lr = np.clip(V[:, 0] / .16 * .5 + .5, 0, 1); lr = lr * lr * (3 - 2 * lr)
        cal = np.clip((ky - V[:, 1]) / ky, 0, 1) * .55
        up = np.clip((V[:, 1] - hy - .03) / .1, 0, 1)
        W = {'hips': (1 - leg) * (1 - up), 'spine': (1 - leg) * up}
        for S, s in (('L', lr), ('R', 1 - lr)): W['thigh' + S] = leg * s * (1 - cal); W['calf' + S] = leg * s * cal
        return W

    def belt(self, y, hgt, mat, off=.02, tilt=0., thick=.014, seg=36, **k):
        R = []
        for dy, o in ((-.5, 0), (-.5, thick), (-.25, thick * 1.35), (.25, thick * 1.35), (.5, thick), (.5, 0)):
            r = self.ring(y, off + o, seg); r[:, 1] += dy * hgt + tilt * r[:, 0]; R.append(r)
        p = loft(R, False, False, mat=mat, **k); w = np.clip((p.V[:, 1] - self.h.J['hips'][1] - .03) / .1, 0, 1); p.W = {'hips': 1 - w, 'spine': w}; return p

    def cape(self, mat, y0=None, length=1.1, top=.34, bot=.75, folds=5, fold=.03, rows=11, cols=21, back=.05, thick=.012, drape=.14, hem=None, bones='cape', **k):
        """Omuzlardan sarkan pelerin; cape1..3 kemik zinciri."""
        h = self.h; y0 = y0 or h.J['neck'][1] - .06; P = np.zeros((rows, cols, 3)); u = np.linspace(-1, 1, cols)
        zb = h.V[:13380][(np.abs(h.V[:13380, 1] - (y0 - .14)) < .05) & (np.abs(h.V[:13380, 0]) < .1)][:, 2].min()
        for i, t in enumerate(np.linspace(0, 1, rows)):
            w = top + (bot - top) * t ** .8; L = length if hem is None else length + hem(u)
            x = np.sin(u * np.pi / 2 * (1 - .25 * t)) / np.sin(np.pi / 2 * (1 - .25 * t)) * w / 2
            z = zb - back * min(1, t * 5) - drape * t ** 1.2 + (np.abs(u) ** 2.2) * (.13 * (1 - t) + .1 * t)
            y = y0 - L * t - (np.abs(u) ** 2) * .05 * (1 - t) + .02 * (1 - np.abs(u)) * (1 - t)
            P[i] = np.c_[x, np.broadcast_to(y, cols), z + fold * min(1, t * 2.2 + .15) * np.cos(u * np.pi * folds)]
        p = sheet(P, thick, mat=mat); t = np.clip((y0 - p.V[:, 1]) / length, 0, 1) * 3; W = {'chest': np.clip(1 - t, 0, 1)}
        for i in (1, 2, 3): W[f'{bones}{i}'] = np.clip(1 - np.abs(t - i), 0, 1) if i < 3 else np.clip(t - 2, 0, 1)
        p.W = W; self.cape_bones = [(f'{bones}{i}', 'chest' if i == 1 else f'{bones}{i-1}', [0, y0 - length * (i - .6) / 3, zb - back - drape * (i - 1) / 3]) for i in (1, 2, 3)]
        for x_, y_ in k.items(): setattr(p, x_, y_)
        p.surf = P; return p

    def hem_trim(self, p, w, mat, off=.006, sides=True):
        """Pelerinin alt (ve yan) kenarına şerit."""
        P = p.surf; n, m = P.shape[:2]; cs = [P[-1]]
        if sides: cs += [P[:, 0], P[:, -1]]
        out = []
        for c in cs: out.append(tube(c, w, n=len(c), seg=6, flat=.8, mat=mat))
        q = join(*out); y0 = P[0, :, 1].max(); L = y0 - P[-1, :, 1].min(); t = np.clip((y0 - q.V[:, 1]) / L, 0, 1) * 3
        q.W = {'chest': np.clip(1 - t, 0, 1), 'cape1': np.clip(1 - abs(t - 1), 0, 1), 'cape2': np.clip(1 - abs(t - 2), 0, 1), 'cape3': np.clip(t - 2, 0, 1)}; return q

    # --- baş ---------------------------------------------------------
    def head_pt(self, az, el, k=1.):
        """Baş elipsoidinde nokta. az: 0 ön, 90 sol; el: 90 tepe."""
        az, el = np.broadcast_arrays(np.radians(az), np.radians(el)); d = np.stack([np.cos(el) * np.sin(az), np.sin(el), np.cos(el) * np.cos(az)], -1)
        return self.hc + d * self.hr * k

    def dome(self, el0, mat, k=1.08, face=None, seg=32, rows=9, thick=.02, bone='head', bulge=None, **kw):
        """Miğfer/başlık kubbesi. el0: alt kenar (derece ya da az→derece). face: (yarım açı, üst yükselti) yüz açıklığı."""
        az = np.linspace(-180, 180, seg, endpoint=False) + 180 / seg * 0
        lo = np.array([el0(a) if callable(el0) else el0 for a in az], float)
        if face:
            fa, fe = face; m = np.clip((fa - np.abs(az)) / 9, 0, 1); lo = lo + (np.maximum(fe, lo) - lo) * m
        O, I = [], []
        for t in np.linspace(0, 1, rows):
            el = lo + (90 - lo) * t; kk = k if bulge is None else k * bulge(az, el)
            O.append(self.head_pt(az, el, kk if np.ndim(kk) == 0 else np.asarray(kk)[:, None]))
        O = np.array(O); d = (O - self.hc); I = self.hc + d * (1 - thick / np.linalg.norm(d, axis=-1, keepdims=True))
        p = grid(np.concatenate([[I[1], I[0]], O]), closeV=True); weld(p, 1e-3); fix(p)
        p.mat, p.W = mat, bone; p.rim = O[0]; q = p.V - self.hc; p.st = np.c_[np.arctan2(q[:, 0], -q[:, 2]) * 2.2, .5 + q[:, 1] * 2]
        for x, y in kw.items(): setattr(p, x, y)
        return p

    def lock(self, az, el, flow, w=.03, L=None, k0=.98, thick=.45, n=8, seg=6, mat='hair', bone='head', tip=.05, base=.7, **kw):
        """Saç tutamı: baş yüzeyindeki (az,el)'den başlayıp flow noktalarından geçer (mutlak noktalar)."""
        p0 = self.head_pt(az, el, k0); pts = np.vstack([p0, np.asarray(flow, float)]); C = curve(pts, n)
        up = unit(p0 - self.hc)
        return tube(pts, [w * base, w, w * .85, w * .5, w * tip], n=n, seg=seg, flat=thick, up=up, mat=mat, W=bone, **kw)


def organik(ps, voxel=.03, it=6, mat='', **k):
    """Parçaları tek yumuşak hacme kaynaştır (voxel remesh + yumuşatma)."""
    q = join(*ps); me = bpy.data.meshes.new('o'); me.from_pydata(q.V.tolist(), [], q.F); o = bpy.data.objects.new('o', me); bpy.context.scene.collection.objects.link(o)
    m = o.modifiers.new('r', 'REMESH'); m.mode = 'VOXEL'; m.voxel_size = voxel; s = o.modifiers.new('s', 'SMOOTH'); s.factor = .5; s.iterations = it
    e = o.evaluated_get(bpy.context.evaluated_depsgraph_get()).to_mesh(); p = Part(np.array([v.co[:] for v in e.vertices]), [list(f.vertices) for f in e.polygons], mat, smooth=60); bpy.data.objects.remove(o)
    for a, b in k.items(): setattr(p, a, b)
    return p


def kemik_w(V, segs, pw=4):
    """segs: {kemik: (a, b)} doğru parçalarına uzaklıkla ağırlık."""
    D = {}
    for n, (a, b) in segs.items():
        a, b = np.asarray(a, float), np.asarray(b, float); d = b - a; t = np.clip(((V - a) @ d) / (d @ d + 1e-9), 0, 1); D[n] = 1 / (np.linalg.norm(V - a - t[:, None] * d, axis=1) + .02) ** pw
    s = sum(D.values()); W = {n: x / s for n, x in D.items()}; W = {n: np.where(x < .06, 0, x) for n, x in W.items()}; s = sum(W.values()); return {n: x / s for n, x in W.items()}


def kaya(c, r, seed=0, d=.22, sub=2, **k):
    """Yontulmuş kaya parçası."""
    rng = np.random.default_rng(seed); bm = bmesh.new(); bmesh.ops.create_icosphere(bm, subdivisions=sub, radius=1.); p = from_bm(bm); V = p.V
    for _ in range(9):
        n = unit(rng.normal(size=3)); h = 1 - d - .25 * rng.random(); s = V @ n; V = V - np.maximum(0, s - h)[:, None] * n
    p.V = V * np.broadcast_to(np.asarray(r, float), 3) + np.asarray(c, float); p.smooth = 28
    for a, b in k.items(): setattr(p, a, b)
    return p
