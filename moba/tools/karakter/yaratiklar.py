"""Minyonlar, orman canavarları ve yapılar. Çalıştırma: python yaratiklar.py [ad…]"""
import os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from ortak import *
import pisir

OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '../../public/models')
A = {}; OPT = {}


def kayit(tex=512, budget=4000, k=1., **o):
    def f(fn): A[fn.__name__] = fn; OPT[fn.__name__] = dict(tex=tex, small=tex // 2, budget=budget, k=k, **o); return fn
    return f


TK = {'mavi': dict(c='#2f6fe0', c2='#1a3a8a', g='#6ac8ff', hue='#3a86ff'), 'kirmizi': dict(c='#c8342a', c2='#701818', g='#ff8a5a', hue='#ff4030')}


def takimli(name, fn, **o):
    for t in TK:
        def g(t=t): m = fn(TK[t]); m.name = f'{name}_{t}'; return m
        g.__name__ = f'{name}_{t}'; kayit(**o)(g)


def minyon_temel(t, h, name):
    m = Model(name, h); m.mat('steel', 'metal', '#9aa4b4'); m.mat('plate', 'metal', t['c']); m.mat('cloth', 'cloth', t['c2'], t['c'], pattern=('grad', .1, 1.)); m.mat('dark', 'leather', '#2a2630'); m.mat('gold', 'gold', '#d8a850'); m.mat('glow', 'glow', t['g']); m.mat('gem', 'gem', t['hue']); m.mat('wood', 'wood', '#6a4830'); m.mat('sole', 'leather', '#1c1a1e', wear=.05)
    return m


def govde_basit(m, mat='dark'):
    h = m.h; m.add(m.k.shell(list(h.names), [((0, h.J['neck'][1] + .04, 0), (0, 1, 0)), ((0, h.J['footL'][1] + .08, 0), (0, -1, 0)), m.k.at('foreL', .9), m.k.at('foreR', .9)], .012, mat, smooth_it=4, src='body', uv=.7))


def kask(m, mat, trim, crest=None, k_=1.18):
    k = m.k; m.add(sphere(k.hc, k.hr * .98, 12, mat='dark', W='head')); m.add(k.dome(lambda a: -55, mat, k_, (46, 14), seg=20, rows=6, thick=.03)); b = np.array([k.head_pt(a, e, k_ + .03) for a, e in ((-48, -52), (-48, -5), (-36, 13), (0, 17), (36, 13), (48, -5), (48, -52))]); m.add(tube(b, .016, n=16, seg=6, mat=trim, W='head'))
    for s in (1, -1): m.add(sphere(k.head_pt(17 * s, -2, 1.0), [.026, .013, .016], 8, mat='glow', W='head'))
    m.add(tube([k.head_pt(0, 20, k_ + .02), k.head_pt(0, 55, k_ + .02), k.head_pt(0, 89, k_ + .02), k.head_pt(180, 45, k_ + .02), k.head_pt(180, 5, k_)], .014, n=12, seg=6, up=(1, 0, 0), mat=trim, W='head'))
    if crest:
        for i, e in enumerate((50, 75, 100, 125, 150)): p0 = k.head_pt(0, e, k_) if e <= 90 else k.head_pt(180, 180 - e, k_); d = unit(p0 - k.hc); m.add(tube([p0, p0 + d * .07 + [0, 0, -.02], p0 + d * .13 + [0, 0, -.08]], [.03, .035, .004], n=4, seg=6, flat=.6, up=(1, 0, 0), mat=crest, W='head'))


def er(t):
    """Yakın dövüş minyonu: kılıç ve yuvarlak kalkan."""
    h = Human(1, .8, .62, head=1.55, hands=1.5, feet=1.35, height=1.5); m = minyon_temel(t, h, 'er'); k = m.k; govde_basit(m); kask(m, 'steel', 'gold', 'cloth')
    govde(m, 'plate', .035, y0=h.J['spine'][1] - .03, x=.2, neck=(h.J['neck'][1] - .02, .2), smooth_it=6); y = h.J['chest'][1] + .1; m.add(gem([0, y, on_z(m, y, 0, .04)], .04, .06, mat='gem', W='chest'))
    m.add(k.belt(h.J['hips'][1] + .06, .06, 'gold', .03, seg=18)); m.add(k.skirt(h.J['hips'][1] + .05, .32, 'cloth', flare=.12, folds=6, fold=.015, seg=30, rows=4, slit=[(90, 8), (-90, 8)], off=.03))
    omuzluk(m, 'plate', 'gold', r=.14, layers=2, L=.2, tilt=18, trim_w=.01); kolluk(m, 'steel', 'gold', .3, .95, .025, .02, bands=(1,)); eller(m, 'dark', ratio=.15); cizme(m, 'dark', 'steel', .3, .02)
    b = sword_blade(.62, .05, .016, steps=5); b.V = np.c_[b.V[:, 2], b.V[:, 0], b.V[:, 1] + .1]; b.mat = 'steel'; [yere(m, p, 'R') for p in (b, tube([[0, 0, -.12], [0, 0, .1]], .02, n=2, seg=7, mat='dark'), tube([[0, -.1, .1], [0, .1, .1]], .02, n=2, seg=7, mat='gold'))]
    S = [lathe([(0, -.0), (.27, .0), (.29, .02), (.27, .045), (.23, .035), (.0, .07)], 18, 'z', mat='plate'), lathe([(.24, .035), (.30, .02), (.30, .05), (.25, .06)], 18, 'z', mat='steel'), sphere([0, 0, .07], [.09, .09, .05], 10, mat='gold')]
    for p in S: q = p.V; p.V = np.c_[q[:, 2] + .04, q[:, 0], q[:, 1]]; yere(m, p, 'L')
    return m


def buyucu(t):
    """Menzilli minyon: kapüşonlu, kristal asalı."""
    h = Human(.5, .4, .45, head=1.5, hands=1.45, feet=1.2, height=1.4); m = minyon_temel(t, h, 'buyucu'); k = m.k; govde_basit(m); m.add(sphere(k.hc, k.hr * .95, 10, mat='dark', W='head')); [m.add(sphere(k.head_pt(18 * s, -2, .98), [.03, .016, .016], 8, mat='glow', W='head')) for s in (1, -1)]
    kapuson(m, 'cloth', 'gold', k=1.22, peak=.14); govde(m, 'cloth', .02, y0=h.J['hips'][1], x=.2, smooth_it=4); genis_yen(m, 'cloth', 'gold', r0=.065, r1=.14, drop=.1); kol(m, 'cloth', -.05, .5, .02)
    m.add(k.skirt(h.J['hips'][1] + .1, .05, 'cloth', flare=.2, folds=8, fold=.02, seg=32, rows=6, off=.025)); m.add(k.belt(h.J['hips'][1] + .1, .05, 'gold', .035, seg=18)); eller(m, 'dark', ratio=.15); cizme(m, 'dark', None, .8, .012); asa(m, 'R', 'wood', 'gold', 'gem', 1.25, head='claw', gr=.085, r=.02); return m


def dev(t):
    """Süper minyon: ağır zırhlı, çekiçli."""
    h = Human(1, 1., .65, head=1.2, hands=1.5, feet=1.35, shoulders=1.3, height=1.75); m = minyon_temel(t, h, 'dev'); k = m.k; govde_basit(m); kask(m, 'plate', 'gold'); gogus_zirhi(m, 'plate', 'gold', .045, 3, 'steel', x=.25, neck_y=-.04)
    for s in (1, -1): p0 = k.head_pt(80 * s, 25, 1.15); m.add(tube([p0, p0 + [.09 * s, .03, 0], p0 + [.13 * s, .14, .04]], [.045, .04, .003], n=7, seg=7, mat='gold', W='head'))
    y = h.J['chest'][1] + .15; m.add(gem([0, y, on_z(m, y, 0, .05)], .05, .08, mat='gem', W='chest')); m.add(k.belt(h.J['hips'][1] + .07, .1, 'gold', .04, seg=20)); m.add(k.skirt(h.J['hips'][1] + .05, .5, 'plate', flare=.12, folds=0, fold=0, seg=36, rows=5, thick=.025, slit=[(0, 16), (180, 16), (90, 6), (-90, 6)], off=.045, legw=.9)); m.add(k.skirt(h.J['hips'][1] + .05, .3, 'cloth', flare=.12, folds=5, fold=.01, seg=30, rows=5, slit=[(90, 65), (-90, 65)], off=.035))
    omuzluk(m, 'plate', 'gold', r=.2, layers=3, L=.32, tilt=22, spikes=2, spike_mat='steel', trim_w=.012); kolluk(m, 'steel', 'gold', .15, .96, .03, .03); eller(m, 'dark', ratio=.2); cizme(m, 'plate', 'gold', .2, .03, knee=('steel', 'gold'), cap='steel')
    P = [tube([[0, 0, -.4], [0, 0, .8]], .026, n=3, seg=8, mat='wood')]; c = .8
    for x0, x1, r0, r1, mt in ((-.12, .12, .1, .1, 'plate'), (.12, .22, .14, .15, 'steel'), (-.22, -.12, .15, .14, 'steel')): o = lambda r: [[r * np.cos(a), r * np.sin(a)] for a in np.radians(np.arange(8) * 45 + 22.5)]; P.append(loft([[[y, x0, z + c] for y, z in o(r0)], [[y, x1, z + c] for y, z in o(r1)]], mat=mt, smooth=20))
    P += [sphere([0, s * .22, c], [.07, .02, .07], 10, mat='gem') for s in (1, -1)]; [yere(m, p, 'R') for p in P]; return m


def top(t):
    """Kuşatma minyonu: tekerlekli kristal topu."""
    J = {'root': (0, 0, 0), 'govde': (0, .5, 0), 'namlu': (0, .82, -.05), 'tekerL': (.52, .36, -.05), 'tekerR': (-.52, .36, -.05), 'tekerF': (0, .22, -.62)}; P = {'govde': 'root', 'namlu': 'govde', 'tekerL': 'root', 'tekerR': 'root', 'tekerF': 'root'}; m = Model('top', None, J, P)
    m.mat('steel', 'metal', '#8a94a4'); m.mat('plate', 'metal', t['c']); m.mat('gold', 'gold', '#d8a850'); m.mat('wood', 'wood', '#7a5234'); m.mat('dark', 'metal', '#34303a'); m.mat('glow', 'glow', t['g']); m.mat('gem', 'gem', t['hue'])
    for s in (1, -1):
        w = f"teker{'L' if s > 0 else 'R'}"; c = np.array([.52 * s, .36, -.05]); m.add(tube([[c[0], c[1] + .31 * np.cos(a), c[2] + .31 * np.sin(a)] for a in np.linspace(0, TAU, 21)], .05, n=24, seg=6, up=(1, 0, 0), mat='steel', W=w)); m.add(tube([c - [.09 * s, 0, 0], c + [.11 * s, 0, 0]], [.09, .09, .05], n=4, seg=10, mat='gold', W=w))
        for i in range(6): a = i * TAU / 6; d = np.array([0, np.cos(a), np.sin(a)]); m.add(tube([c + d * .06, c + d * .3], .03, n=2, seg=6, mat='wood', W=w))
        m.add(prism([[-.62, .3], [.3, .42], [.38, .62], [.2, .82], [-.1, .86], [-.3, .62], [-.62, .45]], -.05, .05, .02, mat='wood', W='govde').rot('y', -90).move([.3 * s, 0, 0])); m.add(tube([[.36 * s, .4, .3], [.36 * s, .62, .34], [.36 * s, .82, .2]], .025, n=6, seg=6, mat='gold', W='govde')); m.add(sheet([[[s * (.37 + .05 * np.sin(u * 3.1)), .55 + .38 * u, z] for z in (-.3, 0, .3)] for u in np.linspace(0, 1, 5)], .03, mat='plate', W='govde'))
    m.add(tube([[-.56, .36, -.05], [.56, .36, -.05]], .045, n=2, seg=8, mat='dark', W='govde')); m.add(box([0, .5, 0], [.56, .16, .5], .03, mat='plate', W='govde')); b = lathe([(0, -.42), (.12, -.4), (.21, -.28), (.23, -.1), (.2, .12), (.165, .5), (.17, .62), (.22, .66), (.22, .74), (.15, .75), (.12, .6), (0, .58)], 16, mat='dark'); b.rot('x', 78).move([0, .84, 0]); m.add(b, W='namlu')
    for z, r in ((-.2, .235), (.1, .215), (.42, .19)): q = lathe([(r - .03, z - .04), (r, z - .04), (r, z + .04), (r - .03, z + .04)], 16, mat='gold'); m.add(q.rot('x', 78).move([0, .84, 0]), W='namlu')
    q = sphere([0, .55, 0], .12, 10, mat='glow'); m.add(q.rot('x', 78).move([0, .84, 0]), W='namlu'); [m.add(gem([.1 * s, 1.0, -.2], .05, .13, 6, (s * .5, 1, -.3), mat='gem', W='namlu')) for s in (1, 0, -1)]; m.add(tube([[-.07, .22, -.62], [.07, .22, -.62]], .2, n=2, seg=14, mat='steel', W='tekerF')); return m


takimli('er', er, tex=512, budget=3600, k=1.); takimli('buyucu', buyucu, tex=512, budget=3200); takimli('dev', dev, tex=512, budget=6000, k=1.25); takimli('top', top, tex=512, budget=4200, k=1.25)


# ---------------- canavarlar ----------------
def golem(name, rock, rock2, glow, moss=None, seed=0, crystals=True, wide=1.):
    h = Human(1, 1., .9, head=1.25, hands=1.9, feet=1.6, shoulders=1.5 * wide, height=1.6); m = Model(name, h); k = m.k; o = dict(moss=moss) if moss else {}
    m.mat('rock', 'stone', rock, scale=1.1, **o); m.mat('rock2', 'stone', rock2, emit=1., emit_color=glow, scale=1.2); m.mat('glow', 'glow', glow); m.mat('gem', 'gem', glow)
    m.add(k.shell(list(h.names), [((0, h.J['neck'][1] + .02, 0), (0, 1, 0)), ((0, .1, 0), (0, -1, 0))], .035, 'rock2', smooth_it=6, src='body', uv=.7)); rng = np.random.default_rng(seed); R = lambda c, r, w, mt='rock': m.add(kaya(c, r, int(rng.integers(1e6)), mat=mt), W=w)
    J = h.J; mid = lambda a, b, t=.5: J[a] * (1 - t) + J[b] * t
    R(J['chest'] + [0, .16, .03], [.29, .22, .2], 'chest'); R(J['chest'] + [0, .2, -.12], [.3, .2, .17], 'chest'); R(J['spine'] + [0, -.02, .03], [.2, .13, .16], 'spine'); R(J['hips'] + [0, 0, 0], [.24, .14, .19], 'hips'); R(k.hc + [0, .01, .0], k.hr * [1.25, 1.02, 1.1], 'head'); R(k.head_pt(0, 38, .95), [.13, .045, .07], 'head'); R(k.head_pt(0, -46, .95), [.1, .07, .07], 'head')
    for s in (1, -1): m.add(sphere(k.head_pt(24 * s, 6, 1.12), [.03, .016, .02], 8, mat='glow', W='head'))
    for S, s in (('L', 1), ('R', -1)):
        R(J['arm' + S] + [.05 * s, .06, 0], [.21, .19, .2], {'arm' + S: .6, 'clav' + S: .4}); R(J['arm' + S] + [.0, .17, -.03], [.12, .1, .13], {'arm' + S: .5, 'clav' + S: .5}); R(mid('arm' + S, 'fore' + S, .7), [.12, .13, .12], 'arm' + S); R(mid('fore' + S, 'hand' + S, .35), [.15, .14, .15], 'fore' + S); R(mid('fore' + S, 'hand' + S, .8), [.16, .15, .17], 'fore' + S); R(h.knuckle[S] * .7 + J['hand' + S] * .3, [.13, .14, .15], 'hand' + S)
        R(mid('thigh' + S, 'calf' + S, .5), [.14, .19, .15], 'thigh' + S); R(J['calf' + S] + [0, 0, .06], [.1, .1, .08], 'calf' + S); R(mid('calf' + S, 'foot' + S, .55), [.14, .17, .15], 'calf' + S); R((J['foot' + S] + J['toe' + S]) / 2 + [0, .03, .02], [.14, .09, .19], 'foot' + S)
    if crystals:
        for i in range(7): a = (i - 3) * .42; c = J['chest'] + [np.sin(a) * .24, .3 - abs(a) * .1, -.2]; d = unit([np.sin(a) * .9, 1, -.75]); m.add(gem(c + d * .06, .05 + .02 * (i % 2), .16 + .07 * np.cos(a), 6, d, mat='gem', W='chest'))
    m.add(gem(J['chest'] + [0, .17, .23], .06, .08, 6, mat='gem', W='chest')); return m


@kayit(1024, 8000, 1.75)
def sageGolem(): return golem('sageGolem', '#7a8a96', '#4a5a6a', '#50b0ff', '#5a9a4a', 1)


@kayit(512, 6000, 1.25)
def rockling(): return golem('rockling', '#8a7258', '#5a4434', '#ff9a3a', None, 7, crystals=False, wide=1.1)


def dort_ayak(name, fur, dark, glow, seed=0, ember=False):
    """Kurt: boyu ~1.1, omuz yüksekliği ~0.95."""
    J = dict(root=(0, 0, 0), govde=(0, .86, -.38), gogus=(0, .92, .22), boyun=(0, 1.02, .46), bas=(0, 1.2, .72), cene=(0, 1.13, .8), kuyruk1=(0, .92, -.56), kuyruk2=(0, .84, -.86)); Pn = dict(govde='root', gogus='govde', boyun='gogus', bas='boyun', cene='bas', kuyruk1='govde', kuyruk2='kuyruk1')
    for S, s in (('L', 1), ('R', -1)): J.update({'on1' + S: (.17 * s, .82, .3), 'on2' + S: (.18 * s, .46, .24), 'on3' + S: (.18 * s, .12, .3), 'ar1' + S: (.16 * s, .84, -.42), 'ar2' + S: (.18 * s, .54, -.3), 'ar3' + S: (.18 * s, .28, -.58)}); Pn.update({'on1' + S: 'gogus', 'on2' + S: 'on1' + S, 'on3' + S: 'on2' + S, 'ar1' + S: 'govde', 'ar2' + S: 'ar1' + S, 'ar3' + S: 'ar2' + S})
    m = Model(name, None, J, Pn); m.mat('fur', 'fur', fur, scale=.8); m.mat('mane', 'fur', dark, scale=.8, **(dict(emit=.0) if not ember else {})); m.mat('horn', 'horn', '#3a3430', '#d8ccb8'); m.mat('glow', 'glow', glow); m.mat('gem', 'gem', glow); m.mat('nose', 'leather', '#1a1416'); m.mat('teeth', 'horn', '#e8dcc0', '#fffaf0')
    B = [tube([(0, .84, -.6), (0, .87, -.4), (0, .84, -.1), (0, .85, .2), (0, .94, .42)], [.11, .2, .185, .27, .2], n=14, seg=14), tube([(0, .92, .3), (0, 1.08, .5), (0, 1.19, .68)], [.24, .19, .15], n=8, seg=12), sphere((0, 1.2, .74), [.15, .135, .16], 12), tube([(0, 1.17, .8), (0, 1.13, .95), (0, 1.115, 1.06)], [.105, .08, .055], n=6, seg=10, flat=.9), tube([(0, .92, -.55), (0, .9, -.75), (0, .82, -.95), (0, .8, -1.12)], [.07, .1, .085, .02], n=9, seg=8)]
    for S, s in (('L', 1), ('R', -1)): j = lambda n: np.array(J[n + S]); B += [tube([j('on1') + [-.03 * s, .06, 0], j('on2'), j('on3'), j('on3') + [0, -.06, .03]], [.14, .095, .06, .062], n=12, seg=10), sphere(j('on3') + [0, -.055, .07], [.085, .06, .12], 10), tube([j('ar1') + [-.03 * s, .04, 0], j('ar2') + [0, 0, .02], j('ar3'), j('ar3') + [0, -.18, .06]], [.16, .125, .058, .055], n=12, seg=10), sphere((j('ar3')[0], .06, -.46), [.08, .06, .12], 10)]
    seg = {n: (J[n], c) for n, c in dict(govde=(0, .86, 0), gogus=(0, .95, .42), boyun=(0, 1.16, .66), bas=(0, 1.13, 1.0), kuyruk1=(0, .86, -.84), kuyruk2=(0, .8, -1.1)).items()}
    for S in S2: seg.update({'on1' + S: (J['on1' + S], J['on2' + S]), 'on2' + S: (J['on2' + S], J['on3' + S]), 'on3' + S: (J['on3' + S], (J['on3' + S][0], .04, .4)), 'ar1' + S: (J['ar1' + S], J['ar2' + S]), 'ar2' + S: (J['ar2' + S], J['ar3' + S]), 'ar3' + S: (J['ar3' + S], (J['ar3' + S][0], .04, -.42))})
    p = organik(B, .024, 5, 'fur'); p.W = kemik_w(p.V, seg); m.add(p); m.add(tube([(0, 1.1, .8), (0, 1.055, .93), (0, 1.06, 1.02)], [.07, .055, .03], n=5, seg=8, flat=.6, mat='fur', W='cene')); m.add(sphere((0, 1.15, 1.075), [.032, .026, .026], 8, mat='nose', W='bas')); rng = np.random.default_rng(seed)
    for s in (1, -1):
        m.add(sphere((.077 * s, 1.235, .865), [.026, .018, .02], 8, mat='glow', W='bas')); m.add(tube([(.09 * s, 1.29, .7), (.12 * s, 1.4, .67), (.125 * s, 1.5, .64)], [.055, .045, .004], n=6, seg=7, flat=.5, mat='fur', W='bas')); m.add(tube([(.035 * s, 1.085, 1.0), (.035 * s, 1.03, 1.01)], [.013, .001], n=3, seg=5, mat='teeth', W='bas'))
        for S in ('on3', 'ar3'): x, z = (.18 * s, .41) if S == 'on3' else (.18 * s, -.36); [m.add(tube([(x + d, .05, z), (x + d * 1.2, .035, z + .05), (x + d * 1.3, .005, z + .08)], [.02, .015, .002], n=4, seg=5, mat='horn', W=S + ('L' if s > 0 else 'R'))) for d in (-.045, 0, .045)]
    for i in range(46):  # yele
        t = rng.random(); a = rng.uniform(-1.35, 1.35); c = curve([(0, .98, -.3), (0, 1.02, .1), (0, 1.12, .4), (0, 1.28, .62)], 50)[int(t * 49)]; r = .14 + .07 * np.sin(t * 3); d0 = np.array([np.sin(a), np.cos(a) * .8, 0]); p0 = c + d0 * r - [0, .1, 0]; d = unit(d0 * .7 + [0, .35, -.9]); L = .2 + .14 * rng.random(); w = {'gogus': 1.} if .3 < t < .65 else {'boyun': 1.} if t >= .65 else {'govde': 1.}; m.add(tube([p0 - d * .04, p0 + d * L * .5 + [0, .02, 0], p0 + d * L], [.035, .042, .003], n=5, seg=5, flat=.55, up=d0, mat='mane' if i % 4 or not ember else 'glow', uv=.6, W=w))
    for i in range(7): m.add(tube([(0, .9, -.6 - .06 * i), (.05 * np.cos(i * 2), .93 + .04 * np.sin(i * 2), -.72 - .07 * i), (.07 * np.cos(i * 2), .86 + .05 * np.sin(i * 2), -.95 - .06 * i)], [.04, .05, .003], n=5, seg=5, flat=.6, mat='mane', uv=.6, W={'kuyruk1': .5, 'kuyruk2': .5}))
    if ember:
        for s in (1, -1): m.add(tube([(.08 * s, 1.31, .76), (.16 * s, 1.42, .72), (.2 * s, 1.56, .6), (.16 * s, 1.7, .5)], [.035, .032, .022, .002], n=9, seg=7, mat='horn', W='bas'))
        for i in range(5): z = -.3 + i * .15; m.add(gem((0, 1.07 + .03 * np.sin(i * 1.2), z), .04, .13, 5, (0, 1, -.6), mat='gem', W='govde' if z < 0 else 'gogus'))
    return m


@kayit(1024, 7500, 1.55)
def emberWolf(): return dort_ayak('emberWolf', '#7a3020', '#3a1410', '#ff7a1a', 2, True)


@kayit(512, 5500, 1.3)
def shadowWolf(): return dort_ayak('shadowWolf', '#4a4c66', '#22223a', '#7affff', 3)


@kayit(512, 6000, 1.35)
def swampToad():
    J = dict(root=(0, 0, 0), govde=(0, .5, 0), bas=(0, .62, .3), cene=(0, .42, .34)); Pn = dict(govde='root', bas='govde', cene='govde')
    for S, s in (('L', 1), ('R', -1)): J.update({'on1' + S: (.38 * s, .42, .32), 'on2' + S: (.5 * s, .2, .42), 'ar1' + S: (.4 * s, .4, -.3), 'ar2' + S: (.68 * s, .34, .0)}); Pn.update({'on1' + S: 'govde', 'on2' + S: 'on1' + S, 'ar1' + S: 'govde', 'ar2' + S: 'ar1' + S})
    m = Model('swampToad', None, J, Pn); m.mat('deri', 'scale', '#5a8a3a', '#a8c860', scale=.5); m.mat('belly', 'leather', '#c8c88a'); m.mat('wart', 'leather', '#8a6a9a'); m.mat('cap', 'leather', '#c84a3a', '#f0d8c0', scale=.6); m.mat('stem', 'leather', '#e8dcc0'); m.mat('glow', 'glow', '#ffd23a'); m.mat('dark', 'flat', '#1a1410'); m.mat('moss', 'fur', '#4a7a34'); m.mat('mouth', 'leather', '#7a2a3a')
    B = [sphere((0, .5, -.05), [.52, .4, .52], 16), sphere((0, .58, .3), [.44, .28, .32], 16), sphere((0, .36, .1), [.5, .3, .5], 14)] + [sphere((.24 * s, .82, .34), .13, 12) for s in (1, -1)]
    for S, s in (('L', 1), ('R', -1)): j = lambda n: np.array(J[n + S]); B += [tube([j('on1'), j('on2'), (.5 * s, .06, .5)], [.15, .1, .08], n=8, seg=10), sphere((.52 * s, .05, .58), [.14, .05, .15], 10), tube([j('ar1'), (.6 * s, .44, -.12), j('ar2') + [0, -.05, .06], (.62 * s, .12, -.2)], [.2, .19, .13, .09], n=10, seg=10), sphere((.66 * s, .05, .02), [.13, .05, .24], 10)]
    p = organik(B, .035, 5, 'deri'); seg = dict(govde=((0, .5, -.3), (0, .5, .1)), bas=((0, .7, .3), (0, .7, .5)), cene=((0, .36, .35), (0, .36, .5))); [seg.update({'on1' + S: (J['on1' + S], J['on2' + S]), 'on2' + S: (J['on2' + S], (J['on2' + S][0], .05, .6)), 'ar1' + S: (J['ar1' + S], J['ar2' + S]), 'ar2' + S: (J['ar2' + S], (J['ar2' + S][0], .05, .1))}) for S in S2]; p.W = kemik_w(p.V, seg, 3); m.add(p); m.add(sphere((0, .33, .33), [.36, .22, .3], 16, mat='belly', W='cene'))
    m.add(tube([(-.42, .56, .28), (-.3, .52, .5), (0, .5, .63), (.3, .52, .5), (.42, .56, .28)], .022, n=16, seg=6, mat='mouth', W='bas'))
    for s in (1, -1): m.add(sphere((.265 * s, .85, .4), .105, 14, mat='glow', W='bas')); m.add(sphere((.28 * s, .86, .49), [.022, .06, .025], 8, mat='dark', W='bas')); [m.add(tube([(x * s, .05, .68), (x * 1.06 * s, .03, .76)], [.035, .045], n=3, seg=6, mat='deri', W='on2' + ('L' if s > 0 else 'R'))) for x in (.42, .52, .62)]
    rng = np.random.default_rng(4)
    for i in range(22): a, e = rng.uniform(1.2, 5.1), rng.uniform(.3, 1.3); d = np.array([np.sin(a) * np.cos(e), np.sin(e), np.cos(a) * np.cos(e)]); m.add(sphere(np.array([0, .5, -.06]) + d * [.52, .42, .54], .03 + .035 * rng.random(), 8, mat='wart', W='govde'))
    for x, z, r, t in ((.0, -.22, .2, 0), (.2, -.34, .13, .4), (-.2, -.3, .15, -.4), (.1, -.05, .1, .2)): y = .84 - abs(x) * .3; c = np.array([x, y, z]); d = unit([t, 1, -.2]); m.add(tube([c - d * .05, c + d * r], [r * .3, r * .22], n=3, seg=8, mat='stem', W='govde')); q = lathe([(0, .62), (.55, .5), (.92, .2), (1., 0), (.8, -.05), (0, .05)], 14, mat='cap'); from insan import rot_between; q.V = q.V * r @ rot_between(np.array([0, 1, 0.]), d).T + c + d * r * .9; m.add(q, W='govde')
    return m


def kus_tuy(m, a, d, L, w, mat, W, up=(0, 1, 0)): a = np.asarray(a, float); d = unit(d); m.add(tube([a, a + d * L * .5, a + d * L], [w * .6, w, w * .15], n=5, seg=6, flat=.22, up=up, mat=mat, uv=.7, W=W))


@kayit(512, 5500, 1.35)
def stoneBird():
    J = dict(root=(0, 0, 0), govde=(0, .8, 0), boyun=(0, .95, .2), bas=(0, 1.18, .36), cene=(0, 1.14, .46), kuyruk1=(0, .75, -.32)); Pn = dict(govde='root', boyun='govde', bas='boyun', cene='bas', kuyruk1='govde')
    for S, s in (('L', 1), ('R', -1)): J.update({'kanat1' + S: (.18 * s, .96, .06), 'kanat2' + S: (.62 * s, 1.08, .02), 'ar1' + S: (.12 * s, .58, 0), 'ar2' + S: (.13 * s, .3, .02)}); Pn.update({'kanat1' + S: 'govde', 'kanat2' + S: 'kanat1' + S, 'ar1' + S: 'govde', 'ar2' + S: 'ar1' + S})
    m = Model('stoneBird', None, J, Pn); m.mat('rock', 'stone', '#6a6a7a', scale=1.6); m.mat('f1', 'fur', '#3a4058', scale=.6); m.mat('f2', 'fur', '#6a7088', scale=.6); m.mat('horn', 'horn', '#c88a3a', '#2a2020'); m.mat('glow', 'glow', '#ffb03a'); m.mat('gem', 'gem', '#ff9a3a')
    p = organik([sphere((0, .8, 0), [.24, .26, .36], 14), tube([(0, .9, .15), (0, 1.08, .28), (0, 1.18, .36)], [.17, .12, .11], n=6, seg=10), sphere((0, 1.2, .38), [.125, .12, .145], 12)] + [tube([J['ar1' + S], J['ar2' + S]], [.1, .035], n=5, seg=8) for S in S2], .024, 4, 'f1'); p.W = kemik_w(p.V, dict(govde=((0, .8, -.2), (0, .85, .1)), boyun=(J['boyun'], J['bas']), bas=(J['bas'], (0, 1.2, .5)), **{'ar1' + S: (J['ar1' + S], J['ar2' + S]) for S in S2})); m.add(p)
    m.add(tube([(0, 1.22, .46), (0, 1.21, .6), (0, 1.13, .72)], [.065, .048, .004], n=7, seg=8, mat='horn', W='bas')); m.add(tube([(0, 1.165, .46), (0, 1.145, .58)], [.045, .008], n=4, seg=7, mat='horn', W='cene'))
    for i, (x, y, z, r) in enumerate(((0, .82, .3, .15), (.1, .98, .16, .12), (-.1, .98, .16, .12), (0, 1.0, -.08, .15), (0, 1.31, .32, .08))): m.add(kaya((x, y, z), [r, r * .8, r], i + 3, mat='rock', W='bas' if i == 4 else 'govde'))
    for i in range(4): m.add(gem((0, 1.03 - .05 * i, -.1 - .1 * i), .035, .1, 5, (0, 1, -.7), mat='gem', W='govde'))
    for S, s in (('L', 1), ('R', -1)):
        m.add(sphere((.085 * s, 1.24, .46), .024, 8, mat='glow', W='bas')); m.add(tube([J['kanat1' + S], J['kanat2' + S]], [.075, .05], n=4, seg=8, mat='f1', W='kanat1' + S)); m.add(tube([J['kanat2' + S], (1.1 * s, 1.14, -.05)], [.05, .015], n=4, seg=7, mat='f1', W='kanat2' + S)); m.add(kaya(np.array(J['kanat1' + S]) + [.05 * s, .06, 0], .12, 9, mat='rock', W='kanat1' + S))
        for i in range(6): t = i / 5; kus_tuy(m, (s * (.2 + .42 * t), .97 + .1 * t, .0), (.18 * s, -.1, -1), .46 + .06 * t, .07, 'f1' if i % 2 else 'f2', 'kanat1' + S); kus_tuy(m, (s * (.2 + .42 * t), 1.0 + .1 * t, .05), (.15 * s, -.02, -1), .24, .06, 'f2', 'kanat1' + S)
        for i in range(8): t = i / 7; kus_tuy(m, (s * (.64 + .44 * t), 1.08 + .06 * t, -.01 - .04 * t), (s * (.15 + 1.1 * t), .05 * t, -1 + .5 * t), .55 + .12 * np.sin(t * 3), .065, 'f1' if i % 2 else 'f2', 'kanat2' + S)
        m.add(tube([J['ar2' + S], (.13 * s, .1, .0)], [.035, .028], n=3, seg=7, mat='horn', W='ar2' + S)); [m.add(tube([(.13 * s, .1, 0), (.13 * s + dx, .05, dz), (.13 * s + dx * 1.4, .0, dz * 1.5)], [.028, .022, .002], n=5, seg=6, mat='horn', W='ar2' + S)) for dx, dz in ((-.06, .09), (0, .12), (.06, .09), (0, -.08))]
    for i in range(7): a = (i - 3) * .2; kus_tuy(m, (np.sin(a) * .1, .78, -.28), (np.sin(a) * 1.2, -.25, -1), .55 - abs(a) * .2, .07, 'f1' if i % 2 else 'f2', 'kuyruk1')
    for i in range(6): p0 = np.array([0, 1.3 - .02 * i, .36 - .06 * i]); m.add(tube([p0, p0 + [0, .1, -.07], p0 + [.02 * (-1) ** i, .16, -.18]], [.025, .03, .003], n=5, seg=5, flat=.4, up=(1, 0, 0), mat='f2', W='bas'))
    return m


@kayit(1024, 13000, 3.1)
def dragon():
    J = dict(root=(0, 0, 0), govde=(0, .72, -.25), gogus=(0, .78, .22), boyun1=(0, .88, .42), boyun2=(0, 1.12, .6), bas=(0, 1.36, .72), cene=(0, 1.31, .8), kuyruk1=(0, .7, -.5), kuyruk2=(0, .55, -.85), kuyruk3=(0, .36, -1.2)); Pn = dict(govde='root', gogus='govde', boyun1='gogus', boyun2='boyun1', bas='boyun2', cene='bas', kuyruk1='govde', kuyruk2='kuyruk1', kuyruk3='kuyruk2')
    for S, s in (('L', 1), ('R', -1)): J.update({'on1' + S: (.2 * s, .72, .26), 'on2' + S: (.27 * s, .42, .18), 'on3' + S: (.27 * s, .12, .28), 'ar1' + S: (.18 * s, .68, -.32), 'ar2' + S: (.29 * s, .42, -.18), 'ar3' + S: (.27 * s, .2, -.42), 'kanat1' + S: (.14 * s, .98, .14), 'kanat2' + S: (.56 * s, 1.34, -.02)}); Pn.update({'on1' + S: 'gogus', 'on2' + S: 'on1' + S, 'on3' + S: 'on2' + S, 'ar1' + S: 'govde', 'ar2' + S: 'ar1' + S, 'ar3' + S: 'ar2' + S, 'kanat1' + S: 'gogus', 'kanat2' + S: 'kanat1' + S})
    m = Model('dragon', None, J, Pn); m.mat('scale', 'scale', '#a02a1a', '#e8683a', scale=.9); m.mat('belly', 'horn', '#e0a860', '#f0d098'); m.mat('wing', 'leather', '#c84a20', '#5a1414', pattern=('grad', 1.4, .7)); m.mat('horn', 'horn', '#2a1c18', '#d8b890'); m.mat('glow', 'glow', '#ffb020'); m.mat('gem', 'gem', '#ff6a1a'); m.mat('mouth', 'leather', '#5a1010'); m.mat('teeth', 'horn', '#f0e4c8', '#ffffff')
    B = [tube([(0, .68, -.48), (0, .72, -.2), (0, .74, .1), (0, .82, .34)], [.17, .23, .27, .2], n=12, seg=14), tube([(0, .8, .3), (0, .95, .48), (0, 1.15, .58), (0, 1.34, .68)], [.2, .145, .115, .105], n=12, seg=12), sphere((0, 1.38, .76), [.12, .1, .14], 12), tube([(0, 1.37, .82), (0, 1.35, .98), (0, 1.33, 1.08)], [.095, .072, .055], n=6, seg=10, flat=.8), tube([(0, .69, -.45), (0, .6, -.75), (0, .42, -1.1), (0, .3, -1.4), (.0, .3, -1.62)], [.16, .115, .075, .04, .012], n=16, seg=10)]
    for S, s in (('L', 1), ('R', -1)): j = lambda n: np.array(J[n + S]); B += [tube([j('on1'), j('on2'), j('on3'), (.27 * s, .07, .3)], [.13, .09, .058, .06], n=12, seg=10), sphere((.275 * s, .05, .35), [.085, .05, .1], 10), tube([j('ar1'), j('ar2'), j('ar3'), (.27 * s, .08, -.36)], [.18, .13, .065, .06], n=12, seg=10), sphere((.27 * s, .05, -.28), [.085, .05, .12], 10)]
    ends = dict(govde=(0, .74, .05), gogus=(0, .82, .36), boyun1=J['boyun2'], boyun2=J['bas'], bas=(0, 1.34, 1.0), kuyruk1=J['kuyruk2'], kuyruk2=J['kuyruk3'], kuyruk3=(0, .3, -1.55)); seg = {n: (J[n], c) for n, c in ends.items()}
    for S in S2: x = J['on3' + S][0]; seg.update({'on1' + S: (J['on1' + S], J['on2' + S]), 'on2' + S: (J['on2' + S], J['on3' + S]), 'on3' + S: (J['on3' + S], (x, .04, .38)), 'ar1' + S: (J['ar1' + S], J['ar2' + S]), 'ar2' + S: (J['ar2' + S], J['ar3' + S]), 'ar3' + S: (J['ar3' + S], (x, .04, -.25))})
    p = organik(B, .022, 4, 'scale'); p.W = kemik_w(p.V, seg); m.add(p, uv=1.1)
    path = curve([(0, .47, -.35), (0, .46, .05), (0, .6, .36), (0, .82, .56), (0, 1.05, .68), (0, 1.23, .78)], 17)  # karın plakaları
    for i, c in enumerate(path): w = [.16, .19, .2, .17, .13, .1, .085][min(6, i * 7 // 17)]; q = tube([c + [-w, .05, -.0], c + [-w * .5, .0, .012], c + [0, -.012, .022], c + [w * .5, 0, .012], c + [w, .05, 0]], [.02, .04, .045, .04, .02], n=7, seg=6, flat=.45, up=(0, -1, .6), mat='belly'); q.W = kemik_w(q.V, {k_: seg[k_] for k_ in ('govde', 'gogus', 'boyun1', 'boyun2')}); m.add(q, uv=.7)
    spine = curve([(0, 1.46, .7), (0, 1.27, .5), (0, 1.03, .32), (0, 1.0, .05), (0, .95, -.25), (0, .8, -.55), (0, .6, -.9), (0, .43, -1.2), (0, .33, -1.5)], 24)
    for i, c in enumerate(spine): L = .13 * np.sin(np.pi * (i + 3) / 28) + .03; q = tube([c - [0, .03, 0], c + [0, L * .6, -.03], c + [0, L, -.09]], [.035, .026, .002], n=5, seg=6, flat=1.5, up=(0, 0, 1), mat='horn'); q.W = kemik_w(np.repeat(c[None], len(q.V), 0), {k_: seg[k_] for k_ in ends if k_ != 'bas' or i < 2}); m.add(q, uv=.6)
    m.add(tube([(0, 1.3, .8), (0, 1.27, .94), (0, 1.265, 1.05)], [.07, .055, .035], n=5, seg=8, flat=.5, mat='scale', W='cene'))
    for S, s in (('L', 1), ('R', -1)):
        m.add(sphere((.088 * s, 1.41, .86), [.022, .018, .026], 8, mat='glow', W='bas')); m.add(tube([(.07 * s, 1.445, .78), (.11 * s, 1.52, .62), (.13 * s, 1.62, .46), (.09 * s, 1.72, .34)], [.04, .036, .024, .002], n=11, seg=8, mat='horn', W='bas')); m.add(tube([(.1 * s, 1.36, .74), (.17 * s, 1.38, .62), (.21 * s, 1.42, .5)], [.028, .022, .002], n=7, seg=7, mat='horn', W='bas')); m.add(tube([(.095 * s, 1.43, .84), (.07 * s, 1.44, .95)], [.022, .01], n=3, seg=6, mat='horn', W='bas')); m.add(sphere((.028 * s, 1.365, 1.115), [.012, .01, .01], 6, mat='mouth', W='bas'))
        for i in range(5): z = .9 + .04 * i; m.add(tube([(.058 * s - .004 * i * s, 1.315, z), (.058 * s - .004 * i * s, 1.275, z + .005)], [.011, .001], n=3, seg=5, mat='teeth', W='bas'))
        for L_, z0 in (('on3', .42), ('ar3', -.18)): [m.add(tube([(.27 * s + d, .05, z0 - .02), (.27 * s + d * 1.2, .045, z0 + .04), (.27 * s + d * 1.3, .0, z0 + .08)], [.024, .018, .002], n=4, seg=6, mat='horn', W=L_ + S)) for d in (-.05, 0, .05)]
        a, b = np.array(J['kanat1' + S]), np.array(J['kanat2' + S]); m.add(tube([a, (a + b) / 2 + [0, .05, .03], b], [.06, .045, .036], n=7, seg=8, mat='scale', W='kanat1' + S)); m.add(tube([b, b + [.01 * s, .08, .06]], [.025, .002], n=3, seg=6, mat='horn', W='kanat2' + S))
        T = [np.array(x) * [s, 1, 1] for x in ((1.5, 1.3, -.1), (1.38, .98, -.5), (1.0, .8, -.72), (.55, .72, -.66))]; root = np.array([.12 * s, .8, -.32]); [m.add(tube([b, (b + e) / 2 + [0, .06, 0], e], [.032, .022, .004], n=8, seg=6, mat='scale', W='kanat2' + S)) for e in T]
        E = [b] + T + [root]; rays = [np.array([b + (e - b) * t + [0, .06 * np.sin(np.pi * t) if 0 < i_ < 5 else 0, 0] for t in np.linspace(0, 1, 8)]) for i_, e in enumerate(T, 1)]; rays.append(np.array([b + (root - b) * t for t in np.linspace(0, 1, 8)]))
        for i in range(4):
            r0, r1 = rays[i], rays[i + 1]; P = np.array([r0 * (1 - u) + r1 * u for u in np.linspace(0, 1, 6)]); u = np.linspace(0, 1, 6)[:, None, None]; t = np.linspace(0, 1, 8)[None, :, None]; P = P + (b - P) * .22 * np.sin(np.pi * u) * t ** 2 - np.array([0, .05, 0]) * np.sin(np.pi * u) * t; q = sheet(P, .008, mat='wing'); d1 = np.linalg.norm(q.V - a, axis=1); w1 = np.clip(1 - np.linalg.norm(q.V - root, axis=1) / .45, 0, 1) if i == 3 else np.zeros(len(q.V)); q.W = {'kanat2' + S: 1 - w1, 'kanat1' + S: w1}; m.add(q, uv=.6)
        P = np.array([[a * (1 - v) + b * v, (a * (1 - v) + b * v) * .5 + (root + [0, .03, .2 * (1 - v)]) * .5 - [0, .02, 0], root + [0, .1 * (1 - v), .3 * (1 - v)]] for v in np.linspace(0, 1, 5)]); m.add(sheet(P, .008, mat='wing', W='kanat1' + S), uv=.6)
    m.add(gem((0, .72, .52), .045, .07, 6, (0, .4, 1), mat='gem', W='gogus')); return m


@kayit(1024, 13000, 3.4)
def voidLord():
    h = Human(1, 1., .6, head=1.2, hands=1.7, feet=1.4, shoulders=1.35, height=1.8, details={'chin/chin-prominent-incr': 1., 'chin/chin-width-incr': .8, 'cheek/*-cheek-bones-incr': 1.}); m = Model('voidLord', h); k = m.k
    m.mat('body', 'scale', '#3a2458', '#9a5ae0', scale=.8); m.mat('plate', 'metal', '#2a1c40'); m.mat('bone', 'horn', '#3a2a50', '#e0c8f0'); m.mat('glow', 'glow', '#c050ff'); m.mat('gem', 'gem', '#a030ff'); m.mat('rock', 'stone', '#2c2238', emit=1., emit_color='#b040ff', scale=1.2); m.mat('robe', 'cloth', '#1c1030', '#5a2a90', pattern=('grad', .6, .0)); m.mat('gold', 'gold', '#a878d8'); m.mat('wing', 'leather', '#40206a', '#180c28', pattern=('grad', 1.8, .8))
    m.add(k.shell(list(h.names), [((0, h.J['calfL'][1] - .1, 0), (0, -1, 0))], .006, 'body', smooth_it=1, src='body', uv=1.1)); k_ = k
    for s in (1, -1):
        m.add(sphere([h.eyeL[0] * s, h.eyeL[1], h.eyeL[2] + .012], [.026, .014, .02], 8, mat='glow', W='head')); p0 = k.head_pt(60 * s, 42, 1.02); m.add(tube([p0, p0 + [.12 * s, .05, -.02], p0 + [.24 * s, .16, .0], p0 + [.25 * s, .34, .08], p0 + [.16 * s, .46, .16]], [.055, .055, .045, .026, .002], n=16, seg=9, mat='bone', W='head')); p1 = k.head_pt(80 * s, 10, 1.02); m.add(tube([p1, p1 + [.09 * s, -.02, -.02], p1 + [.15 * s, .04, .06]], [.035, .03, .002], n=8, seg=7, mat='bone', W='head'))
        for i in range(4): p2 = k.head_pt((12 + 16 * i) * s, -44, .96); m.add(tube([p2, p2 + [.01 * s, -.05, .04], p2 + [.0, -.13 + .02 * i, .05]], [.02, .017, .002], n=5, seg=6, mat='bone', W='head'))
    for i, e in enumerate((40, 65, 90, 115, 140)): p0 = k.head_pt(0, e, 1.) if e <= 90 else k.head_pt(180, 180 - e, 1.); d = unit(p0 - k.hc); m.add(gem(p0 + d * .04, .026, .09, 5, d, mat='gem', W='head'))
    omuzluk(m, 'rock', 'gold', r=.2, layers=3, L=.34, tilt=24, spikes=4, spike_mat='bone', trim_w=.012); kolluk(m, 'plate', 'gold', .15, .95, .03, .035, fin=3, gemm='gem'); y = h.J['chest'][1] + .14; m.add(gem([0, y, on_z(m, y, 0, .02)], .07, .1, mat='gem', W='chest'))
    for i in range(4):
        for s in (1, -1): y1 = h.J['chest'][1] + .22 - i * .085; m.add(tube([[.06 * s, y1 - .02, on_z(m, y1 - .02, .06, .012)], [.15 * s, y1 + .02, on_z(m, y1, .13, .012)], [.24 * s, y1 + .03, -.02]], [.016, .02, .003], n=8, seg=6, mat='bone', W={'chest': .8, 'spine': .2}))
    for S, s in (('L', 1), ('R', -1)):
        for i in range(4): c = h.knuckle[S] + [0, -.02 + .02 * i, .03 - .03 * i]; m.add(tube([c, c + unit([.7 * s, -.6, .4]) * .1, c + unit([.35 * s, -1, .6]) * .2], [.022, .018, .001], n=6, seg=6, mat='bone', W='hand' + S))
    yb = h.J['hips'][1] + .1; m.add(k.belt(yb, .1, 'plate', .03)); kemer_tokasi(m, yb, 'gold', 'gem', .07); m.add(k.skirt(yb, -.02, 'robe', flare=.42, folds=11, fold=.05, seg=66, rows=9, off=.025, legw=.25, hem=lambda a: .1 * np.abs(np.sin(a * 6)))); m.add(k.skirt(yb, .5, 'plate', flare=.2, folds=0, fold=0, seg=40, slit=[(0, 20), (180, 20), (60, 6), (-60, 6), (110, 6), (-110, 6)], thick=.02, off=.05, legw=.3))
    rng = np.random.default_rng(2)
    for i in range(10): a = i * TAU / 10 + .2; c = np.array([np.sin(a) * .62, .02, np.cos(a) * .55]); d = unit([np.sin(a) * .5, 1, np.cos(a) * .5]); m.add(kaya(c, [.16, .12, .16], i, mat='rock', W='hips')); m.add(gem(c + d * .1, .045, .2 + .1 * rng.random(), 5, d, mat='gem', W='hips'))
    for S, s in (('L', 1), ('R', -1)):  # kanat kemikleri
        m.bone('kanat1' + S, 'chest', [.1 * s, h.J['neck'][1] - .1, -.16]); a = np.array([.1 * s, h.J['neck'][1] - .1, -.16]); b = a + [.42 * s, .42, -.16]; m.add(tube([a, (a + b) / 2 + [.04 * s, -.03, -.05], b], [.05, .045, .035], n=8, seg=8, mat='bone', W='kanat1' + S)); T = [b + np.array(x) * [s, 1, 1] for x in ((.62, .0, -.05), (.5, -.42, -.05), (.25, -.75, -.02), (-.1, -.85, .0))]; [m.add(tube([b, (b + e) / 2 + [0, .06, 0], e], [.03, .022, .003], n=8, seg=6, mat='bone', W='kanat1' + S)) for e in T]
        for i in range(3): P = np.array([[b + (T[i] * (1 - u) + T[i + 1] * u - b) * t + (b - (T[i] * (1 - u) + T[i + 1] * u)) * .3 * np.sin(np.pi * u) * t * t for t in np.linspace(0, .97, 7)] for u in np.linspace(0, 1, 6)]); m.add(sheet(P, .008, mat='wing', W='kanat1' + S), uv=.6)
    return m


# ---------------- yapılar ----------------
def yapi_mat(t, name, J=None): m = Model(name, None, J or dict(root=(0, 0, 0), tepe=(0, 1.62, 0)), dict(tepe='root')); m.mat('stone', 'stone', '#b0a896', scale=.55, moss='#6a8a4a'); m.mat('stone2', 'stone', '#8a8478', scale=.7); m.mat('gold', 'gold', '#e0b050'); m.mat('plate', 'metal', t['c']); m.mat('gem', 'gem', t['hue']); m.mat('glow', 'glow', t['g']); m.mat('cloth', 'cloth', t['c'], t['c2'], pattern=('damask', 10, .6)); return m


def cokgen(r, n=8, ph=.5): a = (np.arange(n) + ph) * TAU / n; return np.c_[np.sin(a) * r, np.cos(a) * r]
def kat(rs, n=8, mat='stone', **k): return loft([np.c_[cokgen(r, n)[:, 0], np.full(n, y), cokgen(r, n)[:, 1]] for r, y in rs], mat=mat, smooth=20, W='root', **k)


def kule(t):
    """Boy 2 birim (k ile büyütülür)."""
    m = yapi_mat(t, 'kule'); m.add(kat([(.62, 0), (.62, .08), (.56, .11), (.56, .17), (.5, .2)])); m.add(kat([(.44, .18), (.36, .5), (.31, .9), (.3, 1.12)])); [m.add(kat([(r, y - h_ / 2), (r + .02, y - h_ / 4), (r + .02, y + h_ / 4), (r, y + h_ / 2)], mat='gold')) for r, y, h_ in ((.425, .3, .05), (.325, .98, .045))]; m.add(kat([(.3, 1.1), (.4, 1.2), (.44, 1.22), (.44, 1.3), (.36, 1.31)])); m.add(kat([(.45, 1.24), (.465, 1.25), (.465, 1.275), (.45, 1.285)], mat='gold'))
    for i in range(4):
        a = (i + .5) * TAU / 4; d = np.array([np.sin(a), 0, np.cos(a)]); p = prism([[.3, .1], [.68, .0], [.7, .34], [.62, .4], [.5, .66], [.34, .9]], -.06, .06, .015, mat='stone2', W='root'); p.V = p.V[:, :1] * d + p.V[:, 1:2] * [0, 1, 0] + p.V[:, 2:] * np.array([d[2], 0, -d[0]]); m.add(p); c = d * .66 + [0, .4, 0]; m.add(gem(c + [0, .1, 0], .05, .11, 6, mat='gem', W='root')); m.add(tube([c - [0, .02, 0], c + [0, .03, 0]], .062, n=2, seg=8, mat='gold', W='root'))
        b = d * .4; m.add(tube([b + [0, 1.26, 0], d * .56 + [0, 1.38, 0], d * .54 + [0, 1.56, 0], d * .4 + [0, 1.7, 0]], [.055, .05, .036, .004], n=11, seg=7, up=d, mat='stone2', W='root')); m.add(tube([d * .555 + [0, 1.4, 0], d * .56 + [0, 1.45, 0]], .056, n=2, seg=8, mat='gold', W='root'))
        a2 = i * TAU / 4; e = np.array([np.sin(a2), 0, np.cos(a2)]); s = np.array([e[2], 0, -e[0]]); m.add(sheet([[e * (.335 + .07 * v + .012 * np.cos(u * 5)) + s * u * .1 + [0, 1.0 - .56 * v - .06 * (1 - abs(u)) * (v == 1), 0] for u in np.linspace(-1, 1, 7)] for v in np.linspace(0, 1, 6)], .012, mat='cloth', W='root')); m.add(tube([e * .34 + s * -.125 + [0, 1.0, 0], e * .34 + s * .125 + [0, 1.0, 0]], .016, n=2, seg=7, mat='gold', W='root')); m.add(gem(e * .4 + [0, .76, 0] + e * .0, .03, .05, 4, mat='glow', W='root'))
    m.add(kat([(.2, 1.3), (.22, 1.34), (.12, 1.4), (.0, 1.4)], mat='gold')); m.add(gem((0, 1.7, 0), .17, .34, 6, mat='gem', W='tepe')); [m.add(gem((.23 * np.cos(a), 1.56 + .05 * (i % 2), .23 * np.sin(a)), .04, .1, 5, (np.cos(a) * .4, 1, np.sin(a) * .4), mat='gem', W='tepe')) for i, a in enumerate(np.arange(5) * TAU / 5)]
    for r, tl in ((.3, .25), (.34, -.3)): m.add(tube([(r * np.cos(a), 1.7 + tl * r * np.cos(a), r * np.sin(a)) for a in np.linspace(0, TAU, 33)], .014, n=40, seg=6, mat='gold', W='tepe'))
    return m


def kristal(t):
    m = yapi_mat(t, 'kristal', dict(root=(0, 0, 0), tepe=(0, .62, 0))); m.add(kat([(.62, 0), (.62, .07), (.52, .1), (.52, .16), (.44, .2)])); m.add(kat([(.54, .1), (.555, .115), (.555, .14), (.54, .155)], mat='gold')); m.add(kat([(.3, .18), (.34, .24), (.2, .28), (0, .28)], mat='gold')); m.add(gem((0, .72, 0), .2, .4, 6, mat='gem', W='tepe')); [m.add(gem((.25 * np.cos(a), .58, .25 * np.sin(a)), .06, .16, 5, (np.cos(a) * .5, 1, np.sin(a) * .5), mat='gem', W='tepe')) for a in np.arange(5) * TAU / 5]
    for i in range(6): a = i * TAU / 6; d = np.array([np.sin(a), 0, np.cos(a)]); m.add(tube([d * .46 + [0, .1, 0], d * .56 + [0, .35, 0], d * .5 + [0, .62, 0], d * .3 + [0, .86, 0]], [.07, .06, .045, .004], n=12, seg=7, up=d, mat='stone2', W='root')); m.add(tube([d * .555 + [0, .33, 0], d * .56 + [0, .39, 0]], .064, n=2, seg=8, mat='gold', W='root'))
    m.add(tube([(.36 * np.cos(a), .72, .36 * np.sin(a)) for a in np.linspace(0, TAU, 33)], .014, n=40, seg=6, mat='glow', W='tepe')); return m


def cekirdek(t):
    m = yapi_mat(t, 'cekirdek', dict(root=(0, 0, 0), tepe=(0, 1.2, 0))); m.add(kat([(1., 0), (1., .07), (.9, .1), (.9, .16), (.78, .19), (.78, .26), (.6, .3)], 12)); [m.add(kat([(r - .01, y), (r + .012, y + .012), (r + .012, y + .035), (r - .01, y + .05)], 12, 'gold')) for r, y in ((.9, .105), (.78, .2))]; m.add(kat([(.36, .28), (.42, .36), (.26, .44), (.2, .5), (0, .5)], mat='gold'))
    m.add(gem((0, 1.12, 0), .3, .62, 8, mat='gem', W='tepe')); [m.add(gem((.4 * np.cos(a), .82 + .16 * (i % 2), .4 * np.sin(a)), .07, .19, 5, (np.cos(a) * .4, 1, np.sin(a) * .4), mat='gem', W='tepe')) for i, a in enumerate(np.arange(7) * TAU / 7)]
    for r, tl in ((.5, .35), (.58, -.3), (.66, .1)): m.add(tube([(r * np.cos(a), 1.12 + tl * r * np.cos(a + tl * 5), r * np.sin(a)) for a in np.linspace(0, TAU, 41)], .02, n=48, seg=6, mat='gold' if tl != .1 else 'glow', W='tepe'))
    for i in range(6):
        a = (i + .5) * TAU / 6; d = np.array([np.sin(a), 0, np.cos(a)]); m.add(tube([d * .84 + [0, .1, 0], d * .98 + [0, .55, 0], d * .92 + [0, 1.05, 0], d * .62 + [0, 1.5, 0]], [.11, .1, .07, .006], n=14, seg=8, up=d, mat='stone', W='root')); [m.add(tube([d * r + [0, y - .035, 0], d * r + [0, y + .035, 0]], w, n=2, seg=9, mat='gold', W='root')) for r, y, w in ((.965, .5, .108), (.93, 1.0, .082))]; m.add(gem(d * 1.08 + [0, .62, 0], .045, .09, 6, mat='glow', W='root')); m.add(kaya(d * .95 + [.08, .06, .05], [.12, .09, .12], i, mat='stone2', W='root'))
    return m


takimli('kule', kule, tex=1024, budget=6500, k=3.4); takimli('kristal', kristal, tex=512, budget=4500, k=3.6); takimli('cekirdek', cekirdek, tex=1024, budget=7500, k=3.9)

if __name__ == '__main__':
    args = [a for a in sys.argv[1:] if not a.startswith('-')]; draft = '--taslak' in sys.argv
    for n in args or A: pisir.reset(); m = A[n](); o = dict(OPT[n]); s = o['tex'] * (1 if draft else 2); m.run(os.path.join(OUT, n + '.glb'), s, 4 if draft else 8, **o)
