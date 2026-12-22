"""Ağaç, kaya, bitki modelleri. Çalıştırma: python cevre.py [ad…]"""
import os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from ortak import *
import pisir
OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '../../public/models')
A = {}
def kayit(budget, k=1., tex=512): return lambda f: A.setdefault(f.__name__, (f, budget, k, tex))
def M(name): return Model(name, None, dict(root=(0, 0, 0)), {})


def yapraklar(m, c, r, n, mat, rng, sz=.5, flat=.2, lift=.35):
    """Kümeyi saran kalın yaprak pulları."""
    for i in range(n):
        y = 1 - 2 * (i + .5) / n
        if y < -.55: continue
        a = i * 2.39996 + rng.random() * .5; q = np.sqrt(1 - y * y); d = np.array([q * np.cos(a), y, q * np.sin(a)]); p0 = c + d * r * .8; o = unit(d + [0, -.9, 0] + rng.normal(0, .25, 3)); L = r.mean() * sz * (.8 + .5 * rng.random())
        m.add(tube([p0 + d * r * lift * .3, p0 + d * r * lift + o * L * .5, p0 + d * r * lift * .7 + o * L], [L * .26, L * .46, L * .04], n=3, seg=3, flat=flat, up=d, mat=mat, W='root', uv=.8))


def agac(name, leaf, leaf2, seed, blobs, trunk):
    m = M(name); rng = np.random.default_rng(seed); m.mat('bark', 'wood', '#6a4a34', wear=.2); m.mat('ic', 'fur', '#1f4a1c', scale=.18, height=3.2, bump=.1); m.mat('leaf', 'fur', leaf, scale=.18, height=3.2, bump=.1, wear=.35); m.mat('leaf2', 'fur', leaf2, scale=.18, height=3.2, bump=.1, wear=.35)
    m.add(tube(trunk, [.3, .19, .15, .1], n=6, seg=7, mat='bark', W='root'))
    for i in range(4): a = i * 1.57 + .5; m.add(tube([(np.cos(a) * .12, .28, np.sin(a) * .12), (np.cos(a) * .34, .08, np.sin(a) * .34), (np.cos(a) * .55, -.04, np.sin(a) * .55)], [.12, .09, .02], n=4, seg=5, mat='bark', W='root'))
    for j, (c, r, n) in enumerate(blobs): c, r = np.array(c), np.broadcast_to(np.array(r, float), 3); m.add(kaya(c, r * .8, seed + j, .1, 1, mat='ic', W='root', smooth=70)); yapraklar(m, c, r, n, 'leaf2' if j % 2 else 'leaf', rng)
    return m


@kayit(900)
def agac1(): return agac('agac1', '#3f9028', '#62b02c', 1, [((0, 2.2, 0), (1.15, .95, 1.1), 22), ((.75, 1.75, .35), .72, 13), ((-.7, 1.85, -.35), .78, 13), ((.1, 2.95, -.1), .72, 13)], [(0, 0, 0), (.08, .6, .02), (-.03, 1.2, 0), (0, 1.9, 0)])
@kayit(900)
def agac2(): return agac('agac2', '#2f8038', '#58a035', 5, [((.1, 2.0, 0), (1.25, .8, 1.2), 24), ((-.3, 2.65, .2), (.9, .7, .9), 16), ((.45, 2.55, -.45), .62, 11)], [(0, 0, 0), (-.1, .5, .05), (.1, 1.1, -.03), (.05, 1.8, 0)])


@kayit(800)
def cam():
    m = M('cam'); m.mat('bark', 'wood', '#5a3e2c', wear=.2); m.mat('leaf', 'fur', '#2c6a44', scale=.2, height=3.6, bump=.1, wear=.35); m.mat('leaf2', 'fur', '#3a8050', scale=.2, height=3.6, bump=.1, wear=.35); rng = np.random.default_rng(3); m.add(tube([(0, 0, 0), (0, 1, 0), (0, 3.2, 0)], [.24, .16, .04], n=4, seg=7, mat='bark', W='root'))
    for t in range(6):
        y = .95 + t * .47; R = 1.25 * (1 - t / 6.8); n = 10 - t; m.add(lathe([(R * .72, y - .1), (R * .4, y + .25), (.04, y + .75)], 9, mat='leaf', W='root', smooth=70))
        for i in range(n): a = (i + .5 * (t % 2) + rng.random() * .3) * TAU / n; d = np.array([np.cos(a), 0, np.sin(a)]); m.add(tube([(0, y + .42, 0) + d * R * .15, (0, y + .1, 0) + d * R * .7, (0, y - .26, 0) + d * R * (1. + .12 * rng.random())], [.17, .29 * (1 - t / 9), .02], n=3, seg=3, flat=.28, up=(0, 1, 0), mat='leaf2' if i % 2 else 'leaf', W='root', uv=.8))
    return m


def kayalar(name, L, moss='#5a8a3a'):
    m = M(name); m.mat('rock', 'stone', '#8a8a86', scale=1.1, moss=moss, height=1.6)
    for i, (c, r) in enumerate(L): m.add(kaya(c, r, i * 7 + len(L), .24, 2, mat='rock', W='root'))
    return m


@kayit(380)
def kaya1(): return kayalar('kaya1', [((0, .42, 0), (.85, .72, .75)), ((.75, .2, .35), (.42, .36, .4)), ((-.6, .16, .5), (.3, .26, .32))])
@kayit(420)
def kaya2(): return kayalar('kaya2', [((0, .8, 0), (.62, 1.15, .55)), ((.55, .42, .2), (.45, .7, .42)), ((-.5, .28, .3), (.44, .42, .4)), ((.1, .16, .75), (.3, .24, .28))])


@kayit(260, 1., 256)
def cali():
    m = M('cali'); m.mat('g1', 'fur', '#5aa038', scale=.2, height=.9, bump=.1); m.mat('g2', 'fur', '#7cc048', scale=.2, height=.9, bump=.1); rng = np.random.default_rng(1)
    for i in range(13): a = i * 2.4; r = .1 + .2 * rng.random(); d = np.array([np.cos(a), 0, np.sin(a)]); h_ = .85 + .5 * rng.random(); m.add(tube([d * r * .6, d * (r + .08) + [0, h_ * .55, 0], d * (r + .34) + [0, h_, 0]], [.055, .062, .004], n=4, seg=4, flat=.35, up=d, mat='g1' if i % 3 else 'g2', W='root'))
    return m


@kayit(420, 1., 256)
def mantar():
    m = M('mantar'); m.mat('cap', 'leather', '#3a7ac8', '#b0e8ff', scale=.5); m.mat('stem', 'leather', '#d8d0c0'); m.mat('glow', 'glow', '#6ad8ff')
    for x, z, s in ((0, 0, .5), (.28, .12, .32), (-.18, .24, .25)): m.add(tube([(x, 0, z), (x + .03, s * .6, z), (x, s, z)], [s * .16, s * .11, s * .13], n=4, seg=7, mat='stem', W='root')); m.add(lathe([(0, .5), (.3, .42), (.5, .16), (.52, 0), (.4, -.02)], 10, mat='cap', W='root').scale(s * 1.05).move((x, s * .9, z))); m.add(lathe([(.42, -.015), (0, .06)], 10, mat='glow', W='root').scale(s * 1.05).move((x, s * .9, z)))
    return m


@kayit(420, 1., 256)
def cicek():
    m = M('cicek'); m.mat('g', 'fur', '#5a9a38', scale=.2, height=.6, bump=.1); m.mat('p', 'flat', '#f0c8f8', height=.6); m.mat('p2', 'flat', '#ffd878', height=.6); m.mat('c', 'flat', '#ffb030', height=.6); rng = np.random.default_rng(6)
    for i in range(5):
        a = i * 2.4; c = np.array([np.cos(a) * .22, 0, np.sin(a) * .22]) * (.3 + rng.random()); h_ = .3 + .2 * rng.random(); m.add(tube([c, c + [0, h_, 0]], .014, n=2, seg=4, mat='g', W='root')); m.add(sphere(c + [0, h_ + .02, 0], .035, 6, mat='c', W='root'))
        for j in range(5): b = j * TAU / 5; d = np.array([np.cos(b), .25, np.sin(b)]); m.add(tube([c + [0, h_ + .01, 0], c + [0, h_, 0] + d * .06, c + [0, h_, 0] + d * .11], [.015, .036, .01], n=3, seg=4, flat=.3, up=(0, 1, 0), mat='p' if i % 2 else 'p2', W='root'))
    return m


@kayit(1500, 3.2)
def sutun():
    m = M('sutun'); m.mat('stone', 'stone', '#c0b8a8', scale=.7, moss='#6a8a4a', height=1.2); m.mat('gold', 'gold', '#d8a850', height=1.2); f = lambda rs, n=10, **k: m.add(lathe(rs, n, W='root', smooth=25, **k))
    f([(0, 0), (.24, 0), (.24, .07), (.19, .1), (.17, .13)], mat='stone'); f([(.145, .12), (.125, .5), (.12, .8)], 12, mat='stone'); f([(.17, .78), (.19, .81), (.22, .86), (.22, .92), (0, .92)], mat='stone'); f([(.15, .13), (.165, .145), (.165, .17), (.148, .185)], mat='gold'); f([(.13, .74), (.15, .755), (.15, .775), (.13, .79)], mat='gold'); f([(.12, .92), (.14, .95), (.09, 1.), (0, 1.)], mat='gold'); return m


if __name__ == '__main__':
    args = [a for a in sys.argv[1:] if not a.startswith('-')]; draft = '--taslak' in sys.argv
    for n in args or A: f, b, k, tex = A[n]; pisir.reset(); f().run(os.path.join(OUT, n + '.glb'), tex * (1 if draft else 2), 8, budget=b, k=k, tex=tex, small=128, q=80)
