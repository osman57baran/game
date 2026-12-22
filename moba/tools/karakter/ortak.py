"""Şampiyonlarda ortak kullanılan zırh, saç ve silah parçaları."""
import numpy as np
from parca import *
from insan import Human
from pisir import Model

S2 = ('L', 'R')


def yuz(m, skin, lips, lids, eye, brow, eye_emit=0., blush='#ff9a8a', brow_w=.0075, brow_tilt=.0, ratio=.62, neck=True, lipk=.8, lidk=.75, paint=(), lash=.0125):
    """Baş + gözler + kaşlar."""
    h, k = m.h, m.k; ey = h.eyeL
    ch = [ey[0] * 1.35, ey[1] - .045, ey[2] + .02]
    m.mat('skin', 'skin', skin, lips=lips, lids=lids, lipk=lipk, lidk=lidk, spots=[(ch, .045, blush, .5), ([-ch[0], ch[1], ch[2]], .045, blush, .5), ([0, ey[1] - .035, ey[2] + .05], .025, blush, .35), *paint])
    m.mat('eye', 'eye', eye, emit=eye_emit); m.mat('brow', 'hair', brow, bump=.2)
    y = h.J['neck'][1] - .13
    m.body(['head', 'neck', 'chest', 'clavL', 'clavR'], [((0, y, 0), (0, -1, 0)), ((.17, 0, 0), (1, 0, 0)), ((-.17, 0, 0), (-1, 0, 0))], 'skin', ratio, uv=1.9)
    m.eyes()
    m.mat('lash', 'flat', '#1a1014')
    for c in (h.eyeL, h.eyeR):  # üst kirpik çizgisi
        sg = np.sign(c[0]); w = ey[0] * .47; V = h.V[:13380]; T = []
        for t in np.linspace(-1, 1.12, 9):
            x = c[0] + sg * t * w; q = V[(np.abs(V[:, 0] - x) < .007) & (V[:, 1] > c[1]) & (V[:, 1] < c[1] + .02) & (V[:, 2] > c[2] - .02)]
            yy = c[1] + lash * (1 - min(1, abs(t)) ** 2.2) + .004 * max(0, t); T.append([x, yy, (q[:, 2].max() if len(q) else c[2] + .01) + .001])
        T = np.array(T); T[:, 2] = np.convolve(np.pad(T[:, 2], 1, 'edge'), [.25, .5, .25], 'valid'); m.add(tube(T, [.001, .0028, .0036, .0034, .001], n=11, seg=5, flat=.7, mat='lash', W='head', uv=.8))
    F = h.V[:13380]
    for s in (1, -1):  # kaş: yüz yüzeyine izdüşürülmüş şerit
        pts = []
        for t in np.linspace(0, 1, 6):
            x = ey[0] + (-.026 + .06 * t); yy = ey[1] + .024 + .009 * np.sin(t * 2.4) + brow_tilt * (t - .3)
            q = F[(np.abs(F[:, 0] - x) < .008) & (np.abs(F[:, 1] - yy) < .008) & (F[:, 2] > ey[2] - .03)]
            pts.append([x * s, yy, (q[:, 2].max() if len(q) else ey[2] + .02) + .0015])
        m.add(tube(pts, [brow_w * .7, brow_w, brow_w * .9, brow_w * .25], n=9, seg=6, flat=.45, up=(0, 0, 1), mat='brow', W='head', uv=1.4))


def eller(m, mat='skin', fore=0., uv=1.1, ratio=.4):
    """Eller (fore>0: önkolun açık kısmı bilekten geriye)."""
    for S in S2:
        p, d = m.k.at('fore' + S, 1 - fore); m.body([x + S for x in ('hand', 'fore', 'arm')], [(p, -d)], mat, ratio, uv)


def omuzluk(m, mat, trim, r=.115, layers=3, L=.2, spikes=0, spike_mat=None, tilt=18, x0=-.05, flare=.02, gemm=None, both=True, S='L', span=105, trim_w=.008):
    sg = 1
    for i in range(layers):
        a = x0 + i * L * .55 / layers; b = a + L * (.62 if i < layers - 1 else .5); R0 = r * (1 - .11 * i)
        u = np.radians(np.linspace(-span, span, 15)); P = []
        for v in np.linspace(0, 1, 6):
            rr = R0 * (np.sin(np.pi * (.18 + .40 * v)) ** .8) + flare * v ** 3 - i * .004; x = a + (b - a) * v
            P.append(np.c_[np.full(15, x) + .02 * np.cos(u) * v, rr * np.cos(u), rr * np.sin(u) * .95])
        p = sheet(P, .012, mat=mat); e = tube(np.array(P[-1]), trim_w, n=15, seg=6, mat=trim)
        for q in (p, e):
            q.V = (q.V @ rotz(tilt).T); q = m.place('arm' + S, q); q.W = {'arm' + S: .5, 'clav' + S: .5}; m.add(q, both=both)
    for j in range(spikes):
        an = np.radians((j - (spikes - 1) / 2) * 42); c = np.array([x0 + .05, r * .9 * np.cos(an), r * .9 * np.sin(an)]); d = unit([.25, np.cos(an), np.sin(an)])
        q = tube([c, c + d * .06 + [.0, .005, 0], c + d * .125 + [.035, .015, 0]], [.026, .018, .002], n=6, seg=8, mat=spike_mat or trim, up=(1, 0, 0)); q.V = q.V @ rotz(tilt).T; q = m.place('arm' + S, q); q.W = {'arm' + S: .5, 'clav' + S: .5}; m.add(q, both=both)
    if gemm:
        q = gem([x0 + L * .42, r * .92, 0], .026, .036, ax=(1, .1, 0), mat=gemm); q.V = q.V @ rotz(tilt).T; q = m.place('arm' + S, q); q.W = {'arm' + S: .5, 'clav' + S: .5}; m.add(q, both=both)


def rotz(d): c, s = np.cos(np.radians(d)), np.sin(np.radians(d)); return np.array([[c, -s, 0], [s, c, 0], [0, 0, 1]])


def kolluk(m, mat, trim, t0=.3, t1=.97, off=.016, flare=.02, bands=(0., 1.), fin=0, gemm=None, **k):
    for S in ('L',):
        f = (lambda P, S=S: flare * np.clip(1 - m.h.to_local('fore' + S, P)[:, 0] / (m.h.length('fore' + S, 'hand' + S) * (t0 + .35)), 0, 1))
        m.add(m.k.limb('fore' + S, t0, t1, off, mat, infl=f, smooth_it=4, **k), both=True)
        for b in bands:
            t = t0 + (t1 - t0) * b; w = .07
            m.add(m.k.limb('fore' + S, max(.02, t - w * .6), t + w * .6, off + .009, trim, infl=f, smooth_it=4), both=True)
        ln = m.h.length('fore' + S, 'hand' + S)
        for i in range(fin):
            x = ln * (t0 + .08 + .22 * i); q = prism([[x, .035], [x + .09, .045], [x - .03 + .0, .12 - .015 * i], [x - .02, .06]], -.006, .006, .003, mat=trim); m.add(m.place('fore' + S, q), both=True)
        if gemm: m.add(m.place('fore' + S, gem([ln * .62, .058, 0], .02, .028, mat=gemm)), both=True)


def cizme(m, mat, trim=None, t0=.25, off=.014, flare=.018, sole='sole', knee=None, cuff=.09, uv=.8, toe=1., cap=None, heel=0.):
    """Baldır kılıfı + ayakkabı + taban. toe: burun uzunluğu; cap: burun plakası malzemesi."""
    h = m.h; ln = h.length('calfL', 'footL'); f = lambda P: flare * np.clip(1 + h.to_local('calfL', P)[:, 1] / (ln * (t0 + .4)), 0, 1)
    if t0 < .9: m.add(m.k.limb('calfL', t0, 1.0, off + .007, mat, infl=f, smooth_it=3, uv=uv), both=True)
    if trim: m.add(m.k.limb('calfL', t0 - .01, t0 + cuff, off + .015, trim, infl=f, smooth_it=3), both=True)
    if trim and t0 < .8: m.add(m.k.limb('calfL', .86, .93, off + .015, trim, smooth_it=3), both=True)
    a, t = h.J['footL'], h.toeEnd['L']; d = unit([t[0] - a[0], 0, t[2] - a[2]]); s = np.array([d[2], 0, -d[0]]); L = np.linalg.norm((t - a)[[0, 2]]) + .03; an = np.linspace(0, TAU, 14, endpoint=False)
    rows = [(-.072, .012, .05), (-.066, .036, .085), (-.045, .046, .125), (-.01, .050, .145), (.03, .049, .14), (.30 * L + .03, .046, .108), (.55 * L, .052, .082), (.75 * L, .055, .066), (.9 * L, .048, .054), (L * toe, .03, .04), (L * toe + .012, .008, .022)]
    def ring(u, w, H, g=0., lo=.016):
        c = np.cos(an); q = np.sin(an); y = lo + (H + g - lo) * (.5 + .5 * np.sign(q) * np.abs(q) ** .75); x = np.sign(c) * np.abs(c) ** .8 * (w + g) * (1 - .22 * np.clip(q, 0, 1))
        return np.array([a[0], heel * np.clip(1 - u / L, 0, 1), a[2]]) + d * u + s * x[:, None] + np.c_[np.zeros(14), y, np.zeros(14)]
    fw = {'footL': None, 'toeL': None}
    def W(p): w = np.clip((((p.V - a) @ d) - .5 * L) / (.25 * L), 0, 1); p.W = {'footL': 1 - w, 'toeL': w}; return p
    m.add(W(loft([ring(*r) for r in rows], mat=mat, uv=uv)), both=True)
    if cap: m.add(W(loft([ring(u, w, H, .007, .012) for u, w, H in rows[6:]], cap0=False, mat=cap, uv=uv)), both=True); m.add(W(loft([ring(u, w, H, .008, .012) for u, w, H in rows[4:6]], cap0=False, cap1=False, mat=cap, uv=uv)), both=True)
    if sole: m.add(W(loft([[np.array([a[0], 0, a[2]]) + d * u + s * x * w + [0, y + (heel * max(0, 1 - u / L) if y else heel * max(0, 1 - u / L) * (0 if u < .02 else .9)), 0] for x, y in ((-1, 0), (1, 0), (1, .024), (-1, .024))] for u, w in ((-.078, .03), (-.05, .049), (.03, .048), (.55 * L, .057), (.75 * L, .06), (.92 * L, .05), (L * toe + .012, .018))], mat=sole, smooth=30, uv=.35)), both=True)
    if knee:
        c = h.J['calfL']; R = .085; u = np.radians(np.linspace(-75, 75, 9)); P = [np.c_[R * np.sin(u) * (1 - .5 * abs(v) ** 2), np.full(9, v * .1), R * np.cos(u) * (1.05 - .35 * v * v) + .02 * (1 - abs(v)) + .012 * (np.abs(u) < .1)] for v in np.linspace(-1, 1.25, 8)]
        q = sheet(P, .012, mat=knee[0]); e = tube(np.array(P[-1]), .007, n=9, seg=6, mat=knee[1])
        for z in (q, e): z.V = z.V + c; z.W = {'thighL': .5, 'calfL': .5}; m.add(z, both=True)


def on_z(m, y, x=0., off=.03):
    V = m.h.V[:13380]; q = V[(np.abs(V[:, 1] - y) < .02) & (np.abs(V[:, 0] - x) < .02) & (m.k.w('chest', 'spine', 'hips', 'neck', 'clavL', 'clavR')[:13380] > .5)]; return float(q[:, 2].max()) + off


def gogus_zirhi(m, mat, trim, off=.03, lames=3, lame_mat=None, x=.215, neck_y=-.035, rib=True):
    """Üst göğüs plakası + karın lamelleri + kenar şeritleri."""
    h, k = m.h, m.k; yc = h.J['chest'][1] + .06; yh = h.J['hips'][1] + .06; bs = ['chest', 'spine', 'clavL', 'clavR', 'hips', 'neck', 'armL', 'armR']; ny = h.J['neck'][1] + neck_y
    side = [((s * x, h.J['armL'][1], 0), unit([s, .35, 0])) for s in (1, -1)]; nk = ((0, ny, 0), unit([0, 1, .35]))
    m.add(k.shell(bs, [((0, yc, 0), (0, -1, -.0)), nk, *side], off, mat, smooth_it=7, src='helper-tights'))
    for s in (1, -1): m.add(k.shell(bs, [((0, yc + .018, 0), (0, 1, 0)), ((0, yc - .012, 0), (0, -1, 0)), side[0], side[1], ((-s * .0005, 0, 0), (-s, 0, 0))], off + .009, trim, smooth_it=7, src='helper-tights'))
    m.add(k.shell(bs, [((0, ny - .024, 0), unit([0, -1, -.35])), nk, *side], off + .008, trim, smooth_it=7, src='helper-tights'))
    H = (yc - yh) / lames
    for i in range(lames):
        y1 = yc + .012 - i * H; o = off - .006 - .0045 * (i % 2) + .004 * i / lames
        m.add(k.shell(bs, [((0, y1, 0), (0, 1, 0)), ((0, y1 - H - .012, 0), (0, -1, 0)), side[0], side[1]], o + (0 if i % 2 else .006), lame_mat or mat, smooth_it=8, src='helper-tights'))
    if rib: m.add(tube([[0, y, on_z(m, y, 0, off + .002)] for y in np.linspace(ny - .05, yc + .01, 6)], [.006, .012, .010], n=9, seg=6, flat=.8, mat=trim, W='chest'))


def pantolon(m, mat, off=.008, y1=None, smooth_it=3, uv=.7):
    y = (y1 or m.h.J['spine'][1] + .02); m.add(m.k.shell(['hips', 'spine', 'thighL', 'thighR', 'calfL', 'calfR'], [((0, y, 0), (0, 1, 0)), ((0, m.h.J['footL'][1] + .1, 0), (0, -1, 0))], off, mat, smooth_it=smooth_it, src='helper-tights', uv=uv))


def govde(m, mat, off=.014, y0=None, y1=None, x=None, smooth_it=3, src='helper-tights', neck=None, bones=('chest', 'spine', 'clavL', 'clavR', 'hips', 'neck', 'armL', 'armR'), infl=None, uv=1., **k):
    """Gövde üstü kıyafet. x: kol kesimi; neck: (y, z eğimi)"""
    h = m.h; cuts = [((0, y0 or h.J['hips'][1], 0), (0, -1, 0))]
    if y1: cuts.append(((0, y1, 0), (0, 1, 0)))
    if neck: cuts.append(((0, neck[0], 0), unit([0, 1, neck[1]])))
    if x:
        for s, S in ((1, 'L'), (-1, 'R')): cuts.append(((x * s, h.J['armL'][1], 0), unit([s, .35, 0])))
    return m.add(m.k.shell(list(bones), cuts, off, mat, smooth_it=smooth_it, src=src, infl=infl, uv=uv, **k))


def kol(m, mat, t0=.05, t1=.95, off=.01, bone='fore', uv=.8, smooth_it=3, **k):
    """Omuzdan önkola yen. t1: önkol oranı."""
    p1, d1 = m.k.at('foreL', t1); p0, d0 = m.k.at('armL', t0); m.add(m.k.shell(['clavL', 'armL', 'foreL', 'handL'], [(p1, d1), (p0, -d0)], off, mat, smooth_it=smooth_it, src='body', uv=uv, **k), both=True)


def genis_yen(m, mat, trim, t0=.35, t1=.92, r0=.06, r1=.16, drop=.12):
    """Büyücü yeni: bilekte genişleyip sarkar."""
    h = m.h; ln = h.length('foreL', 'handL'); a = np.linspace(0, TAU, 20, endpoint=False); O = []
    for t in np.linspace(0, 1, 7):
        r = r0 + (r1 - r0) * t ** 1.6; x = ln * (t0 + (t1 - t0) * t); s = np.sin(a); O.append(np.c_[x - .05 * t * np.maximum(0, -s) , s * r - drop * t ** 1.8 * (np.maximum(0, -s)) - (r - r0) * .35, np.cos(a) * r * .72])
    O = np.array(O); I = O.copy(); c = O.mean(1, keepdims=True); I = c + (O - c) * .9
    p = grid(np.concatenate([O, I[::-1]]), closeU=True, closeV=True); fix(p); p.mat = mat
    q = m.place('foreL', p); m.add(q, both=True); e = m.place('foreL', tube(np.vstack([O[-1], O[-1][:1]]), .010, n=40, seg=6, mat=trim)); m.add(e, both=True)


def yaka(m, mat, y=None, h_=.12, r=.10, flare=.09, front=70, trim=None, W='chest', thick=.012, zc=0.):
    """Dik yaka: önü açık, arkada yükselen."""
    y = y or m.h.J['neck'][1] - .02; c = m.h.J['neck']; a = np.radians(np.linspace(front, 360 - front, 21)); P = []
    for t in np.linspace(0, 1, 6):
        rr = r + flare * t ** 1.4; b = (1 - np.cos(a)) / 2; P.append(np.c_[np.sin(a) * rr * 1.05, y + h_ * t * (.45 + .75 * b), c[2] - .015 + zc + np.cos(a) * rr])
    p = sheet(P, thick, mat=mat, W=W); m.add(p)
    if trim: m.add(tube(np.array(P[-1]), .008, n=30, seg=6, mat=trim, W=W))


def kapuson(m, mat, trim=None, open_=62, depth=1.2, peak=.09, lining=None, drop=.12, k=1.2, W=None):
    """Başlık: yüz etrafında kemer, arkada sivri, omza iner."""
    h, kt = m.h, m.k; c, r = kt.hc, kt.hr * k; yb = h.J['neck'][1] - .03; O = []
    psi = np.radians(np.linspace(-148, 148, 25))  # yüz çevresi: 0 tepe
    for t in np.linspace(0, 1, 9):
        th = np.radians(open_ + (180 - open_) * t); st, ct = np.sin(th), np.cos(th); x = np.sin(psi) * st * r[0]; y = np.cos(psi) * st * r[1]; z = np.full_like(psi, ct * r[2] * depth)
        pk = peak * np.exp(-((t - .55) / .35) ** 2) * np.clip(np.cos(psi), 0, 1) ** 2; P = np.c_[x, c[1] + y + pk, c[2] + z - pk * .5]
        low = np.clip((h.J['head'][1] - P[:, 1]) / .12, 0, 1)[:, None]; P = P + np.c_[P[:, 0] * .12, np.zeros(25), np.zeros(25)] * low; O.append(P)
    O = np.array(O); p = sheet(O, .014, mat=mat); wh = np.clip((p.V[:, 1] - yb) / .12, 0, 1); p.W = {'head': wh, 'neck': (1 - wh)}; m.add(p)
    if trim: q = tube(O[0], .011, n=40, seg=6, mat=trim); wh = np.clip((q.V[:, 1] - yb) / .12, 0, 1); q.W = {'head': wh, 'neck': 1 - wh}; m.add(q)
    # omuz yakası
    a = np.linspace(0, TAU, 32, endpoint=False); R = []
    for t in np.linspace(0, 1, 6):
        R.append(np.c_[np.sin(a) * (.085 + .13 * t ** .9), yb + .055 - drop * t ** 1.5 - .02 * np.cos(a) * t + .012 * np.cos(a * 7) * t, h.J['neck'][2] - .01 + np.cos(a) * (.085 + .06 * t)])
    I = [x * [.93, 1, .93] - [0, .012, 0] for x in R]; q = grid(np.array(R + I[::-1]), closeU=True, closeV=True); fix(q); q.mat = mat; q.W = {'chest': .8, 'neck': .2}; m.add(q)
    if trim: m.add(tube(np.vstack([R[-1], R[-1][:1]]), .009, n=48, seg=6, mat=trim, W='chest'))


def sac_kubbe(m, mat='hair', face=(62, 38), lo=-28, k=1.05):
    m.add(m.k.dome(lambda a: lo + 34 * np.clip((100 - abs(a)) / 60, 0, 1), mat, k, face, seg=36, thick=.012, uv=1.1))


def sac(m, spec, mat='hair', bone='head', seed=1):
    """spec: [(az, el, uzunluk, kalınlık, savrulma)]… tutamlar elipsoidi izler, sonra sarkar."""
    kt = m.k; rng = np.random.default_rng(seed)
    for az, el, L, w, out in spec:
        c, r = kt.hc, kt.hr; pts = []; e = el; st = 24; d = 0; p = kt.head_pt(az, e, 1.02); prev = p
        while d < L and e > -8:
            e -= st * (.8 + .2 * rng.random()); q = kt.head_pt(az + (el - e) * .04 * np.sign(az + .1), max(e, -8), 1.07 + .02 * rng.random()); d += np.linalg.norm(q - prev); pts.append(q); prev = q
        dr = unit([np.sin(np.radians(az)), 0, np.cos(np.radians(az))])
        while d < L:
            s = min(.09, L - d + .001); q = prev + unit([0, -1, 0] + dr * out + rng.normal(0, .08, 3)) * s; pts.append(q); prev = q; d += s
        m.add(kt.lock(az, el, pts, w * (.9 + .25 * rng.random()), k0=1.0, n=max(6, len(pts) * 2 + 1), mat=mat, bone=bone, uv=.8, thick=.38))


def kemer_tokasi(m, y, mat, gemm=None, r=.05, z=None):
    z = z if z is not None else m.k.ring(y, .035)[0][2]; m.add(lathe([(0, -.008), (r, -.008), (r * 1.05, .004), (r * .82, .014), (r * .74, .006), (0, .006)], 20, 'z', mat=mat, W='hips').move([0, y, z + .012]))
    if gemm: m.add(sphere([0, y, z + .02], [r * .55, r * .55, .018], 14, mat=gemm, W='hips'))


def asa(m, S, shaft, metal, gemm, L=1.55, grip=.42, head='claw', gr=.075, r=.017):
    """Asa: T-pozunda +Z yönünde uzanır."""
    z0, z1 = -L * grip, L * (1 - grip); P = [tube([[0, 0, z0], [.004, .003, z0 * .4], [-.004, 0, z1 * .5], [0, 0, z1]], [r * .8, r * 1.1, r, r * 1.15], n=12, seg=9, mat=shaft, uv=.6)]
    for z in (z0, z0 * .3 - .02, .1, z1 * .8, z1): P.append(tube([[0, 0, z - .012], [0, 0, z + .012]], r * 1.55, n=2, seg=10, mat=metal))
    P.append(tube([[0, 0, z0], [0, 0, z0 - .07]], [r * 1.3, .002], n=3, seg=8, mat=metal))
    c = np.array([0, 0, z1 + gr * 1.5])
    if head == 'claw':
        P.append(gem(c, gr * .8, gr * 1.45, 7, (0, 0, 1), mat=gemm))
        for i in range(4):
            a = i * TAU / 4 + .4; d = np.array([np.cos(a), np.sin(a), 0]); P.append(tube([[0, 0, z1 - .01], [*(d[:2] * gr * 1.25), z1 + gr * .6], [*(d[:2] * gr * 1.45), z1 + gr * 1.8], [*(d[:2] * gr * .75), z1 + gr * 3.1]], [.016, .02, .014, .002], n=9, seg=7, up=d, mat=metal))
    elif head == 'sun':
        P.append(sphere(c, gr * .72, 16, mat=gemm)); P.append(tube([[gr * 1.35 * np.cos(a), 0, c[2] + gr * 1.35 * np.sin(a)] for a in np.linspace(0, TAU, 25)], .013, n=30, seg=7, up=(0, 1, 0), mat=metal))
        for i in range(9):
            a = np.pi * (-.22 + 1.44 * i / 8); d = np.array([np.cos(a), 0, np.sin(a)]); l = gr * (1.5 if i % 2 else 1.0); b = c + d * gr * 1.35; P.append(tube([b, b + d * l * .5, b + d * l], [.022, .014, .001], n=5, seg=6, flat=.5, up=(0, 1, 0), mat=metal))
    elif head == 'ice':
        for i, (dx, dz, s) in enumerate(((0, 0, 1.5), (.05, -.05, .95), (-.052, -.045, 1.05), (.02, -.08, .7), (-.02, -.085, .75))): P.append(gem(c + [dx, .02 * (i % 2) * (1 if i < 3 else -1), dz], gr * .42 * s ** .5, gr * 1.5 * s, 6, (dx * 6, 0, 1), mat=gemm))
        for s in (1, -1): P.append(tube([[0, 0, z1 - .02], [s * gr * 1.1, 0, z1 + .01], [s * gr * 1.7, 0, z1 + gr * 1.4]], [.02, .018, .002], n=9, seg=7, up=(0, 1, 0), mat=metal))
    for p in P: m.add(m.place('slot' + S, p))


def yere(m, p, S, mat=None):
    q = m.place('slot' + S, p); return m.add(q, mat)
