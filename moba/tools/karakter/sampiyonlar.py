"""11 şampiyonun özgün tasarımı. Çalıştırma: python sampiyonlar.py [ad…]"""
import os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from ortak import *
import pisir

OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '../../public/models')
A = {}


def sampiyon(f): A[f.__name__] = f; return f


@sampiyon
def oren():
    """Fırtına Avcısı: lacivert plaka zırh, mavi enerji, dev savaş çekici."""
    h = Human(1, .85, .5, head=1.17, shoulders=1.12, height=1.86, details={'chin/chin-width-incr': .5, 'chin/chin-prominent-incr': .4, 'eyes/*-eye-scale-incr': .4}); m = Model('oren', h); k = m.k
    m.mat('steel', 'metal', '#2f4f9a'); m.mat('silver', 'metal', '#c4d2ea'); m.mat('gold', 'gold', '#e0b45a'); m.mat('glow', 'glow', '#58c8ff'); m.mat('gem', 'gem', '#4ab8ff'); m.mat('cloth', 'cloth', '#1c2c62', '#2c4690', pattern=('damask', 16, .5)); m.mat('dark', 'leather', '#2a2a3a'); m.mat('sole', 'leather', '#20202a', wear=.08); m.mat('hair', 'hair', '#e8dcc0'); m.mat('mail', 'scale', '#6a7690', scale=4)
    yuz(m, '#dca884', '#b06a5a', '#8a5a50', '#4ab8ff', '#b49a6a', brow_w=.0095, brow_tilt=.006, lipk=.45, lidk=.3)
    sac_kubbe(m); sac(m, [(a, 62, .16, .036, .25) for a in (-150, -120, -90, -62, 62, 90, 120, 150, 180)] + [(a, 80, .17, .034, .1) for a in (-170, -110, 110, 170)])
    for a, x in ((-22, -.05), (4, .02), (28, .06)):  # öne savrulan perçem
        p0 = k.head_pt(a, 58, 1.02); m.add(k.lock(a, 58, [p0 + [x * .4, .045, .02], p0 + [x, .055, -.045], p0 + [x * 1.4, .02, -.12]], .034, mat='hair', uv=.8))
    # taç miğfer: alın bandı ve kanatlar
    b = k.head_pt(np.linspace(-115, 115, 25), 24, 1.1); m.add(tube(b, .016, n=30, seg=8, flat=.5, mat='silver', W='head')); m.add(gem(k.head_pt(0, 27, 1.16), .018, .03, mat='gem', W='head'))
    for s in (1, -1):
        for i in range(3): p0 = k.head_pt(100 * s, 22 - i * 9, 1.1); m.add(tube([p0, p0 + [.03 * s, .03 - i * .01, -.05], p0 + [.05 * s, .10 - i * .035, -.13 + i * .01]], [.022, .024, .002], n=8, seg=6, flat=.35, up=(s, 0, 0), mat='silver', W='head'))
    pantolon(m, 'mail', .008); kol(m, 'mail', .0, .6, .010)
    gogus_zirhi(m, 'steel', 'silver', .032, 3)
    # göğüs süsleri
    zf = lambda y, x=0: float(np.max(h.V[:13380][(np.abs(h.V[:13380, 1] - y) < .02) & (np.abs(h.V[:13380, 0] - x) < .02)][:, 2])) + .032
    y0 = h.J['chest'][1] + .15
    m.add(lathe([(0, -.01), (.062, -.01), (.066, .006), (.052, .018), (.044, .008), (0, .008)], 22, 'z', mat='gold', W='chest').move([0, y0, zf(y0, .05) - .004])); m.add(sphere([0, y0, zf(y0, .05) + .004], [.04, .04, .02], 16, mat='gem', W='chest'))
    for s in (1, -1):
        m.add(tube([[.06 * s, y0 + .01, zf(y0, .06)], [.12 * s, y0 + .06, zf(y0 + .05, .12)], [.17 * s, y0 + .11, zf(y0 + .1, .15) - .02]], [.012, .011, .005], n=9, seg=6, flat=.6, mat='gold', W='chest'))
        m.add(tube([[.045 * s, y0 - .05, zf(y0 - .05, .04)], [.05 * s, y0 - .14, zf(y0 - .14, .05)], [.03 * s, y0 - .24, zf(y0 - .24, .03)]], [.009, .009, .003], n=9, seg=6, flat=.6, mat='glow', W={'chest': .5, 'spine': .5}))
    yaka(m, 'steel', h_=.09, r=.105, flare=.05, front=50, trim='gold')
    y = h.J['hips'][1] + .07; m.add(k.belt(y, .07, 'dark', .02)); m.add(k.belt(y + .032, .014, 'gold', .028)); m.add(k.belt(y - .032, .014, 'gold', .028)); kemer_tokasi(m, y, 'gold', 'gem')
    m.add(k.skirt(y - .02, .66, 'steel', flare=.07, folds=0, fold=0, slit=[(0, 24), (180, 24), (90, 7), (-90, 7)], thick=.016, legw=.95, off=.03)); m.add(k.skirt(y - .02, .74, 'silver', flare=.09, folds=0, fold=0, slit=[(0, 38), (180, 38), (90, 16), (-90, 16)], thick=.016, legw=.9, off=.042))
    m.add(k.skirt(y - .02, .42, 'cloth', flare=.10, folds=8, fold=.01, slit=[(90, 66), (-90, 66)], hem=lambda a: -.05 * np.cos(a * 2) ** 6, legw=.6))
    omuzluk(m, 'steel', 'silver', r=.145, layers=3, L=.26, tilt=22, gemm='gem', spikes=2, spike_mat='silver')
    kolluk(m, 'steel', 'silver', .22, .96, .02, .02, fin=1, gemm='gem'); eller(m, 'dark')
    cizme(m, 'steel', 'silver', .22, .018, knee=('steel', 'gold'), cap='silver')
    cp = k.cape('cloth', length=1.12, top=.36, bot=.8); m.add(cp, uv=.75); m.add(k.hem_trim(cp, .011, 'gold')); [m.bone(*b) for b in k.cape_bones]
    # çekiç
    P = [tube([[0, 0, -.42], [0, 0, .86]], .02, n=6, seg=9, mat='dark')]
    for z in (-.42, -.12, .14, .6): P.append(tube([[0, 0, z - .02], [0, 0, z + .02]], .029, n=2, seg=10, mat='gold'))
    P.append(gem([0, 0, -.47], .03, .05, ax=(0, 0, 1), mat='gem'))
    c = .84; oc = lambda r: [[r * np.cos(a), r * np.sin(a)] for a in np.radians(np.arange(8) * 45 + 22.5)]
    for x0, x1, r0, r1, mt in ((-.09, .09, .085, .085, 'steel'), (.09, .13, .085, .118, 'silver'), (.13, .2, .118, .125, 'silver'), (.2, .225, .125, .1, 'gold'), (-.13, -.09, .118, .085, 'silver'), (-.2, -.13, .125, .118, 'silver'), (-.225, -.2, .1, .125, 'gold')):
        P.append(loft([[[y, x0, z + c] for y, z in oc(r0)], [[y, x1, z + c] for y, z in oc(r1)]], mat=mt, smooth=20))
    for s in (1, -1): P += [sphere([0, .225 * s, c], [.05, .012, .05], 14, mat='gem'), sphere([.082 * s, 0, c], [.012, .055, .055], 14, mat='gem')]
    P.append(tube([[0, 0, c + .08], [0, 0, c + .22]], [.035, .003], n=4, seg=8, mat='silver'))
    for p in P: yere(m, p, 'R')
    return m


@sampiyon
def selin():
    """Şafak Rahibesi: beyaz-altın kaftan, güneş asası, taç."""
    h = Human(0, .5, .42, head=1.22, hands=1.15, height=1.72, details={'eyes/*-eye-scale-incr': .9, 'nose/nose-scale-horiz-decr': .4, 'mouth/mouth-scale-horiz-decr': .2, 'chin/chin-triangle': .3}); m = Model('selin', h); k = m.k
    m.mat('white', 'cloth', '#f2eee4', '#ffe9b8', pattern=('grad', .5, .05)); m.mat('gold', 'gold', '#f0be50'); m.mat('sun', 'cloth', '#e09a3c', '#f4c25c', pattern=('damask', 18, .8)); m.mat('gem', 'gem', '#ffd95a'); m.mat('glow', 'glow', '#fff0a0'); m.mat('hair', 'hair', '#e8b050', '#fff0b8'); m.mat('sole', 'leather', '#8a6a40', wear=.08); m.mat('shaft', 'wood', '#f0e4cc')
    yuz(m, '#f4cdb0', '#d8605a', '#c08a50', '#e0a030', '#b07a30', brow_w=.006, lidk=.6, blush='#ff8a80')
    sac_kubbe(m); sac(m, [(a, 70, .55, .036, .12) for a in (-170, -145, -122, -100, 100, 122, 145, 170)] + [(a, 66, .42, .03, .05) for a in (-78, 78)] + [(a, 82, .5, .038, .05) for a in (-160, -130, 130, 160, 180)] + [(a, 74, .15, .026, .3) for a in (-48, -30, 30, 48)], seed=3)
    # güneş tacı
    b = k.head_pt(np.linspace(-105, 105, 25), 30, 1.13); m.add(tube(b, .011, n=30, seg=8, flat=.6, mat='gold', W='head')); m.add(gem(k.head_pt(0, 33, 1.18), .016, .03, mat='gem', W='head'))
    for i, a in enumerate(np.linspace(-75, 75, 9)): p0 = k.head_pt(a, 32, 1.12); l = .055 + .05 * np.cos(np.radians(a)) + (.02 if i % 2 == 0 else 0); m.add(tube([p0, p0 + [np.sin(np.radians(a)) * .02, l * .6, 0], p0 + [np.sin(np.radians(a)) * .045, l, -.01]], [.011, .008, .001], n=5, seg=6, flat=.5, mat='gold', W='head'))
    m.add(tube([[.19 * np.cos(a), k.hc[1] + .06 + .19 * np.sin(a), k.hc[2] - k.hr[2] * 1.25] for a in np.linspace(-.35, np.pi + .35, 25)], .009, n=36, seg=6, mat='glow', W='head'))
    for i in range(7): a = np.pi * i / 6; d = np.array([np.cos(a), np.sin(a), 0]); c = np.array([0, k.hc[1] + .06, k.hc[2] - k.hr[2] * 1.25]); m.add(tube([c + d * .2, c + d * .235, c + d * (.29 if i % 2 else .265)], [.012, .009, .001], n=5, seg=6, flat=.5, mat='gold', W='head'))
    govde(m, 'white', .012, y0=h.J['hips'][1] + .02, x=.2, neck=(h.J['neck'][1] - .06, .5), smooth_it=4)
    kol(m, 'white', .0, .5, .012); genis_yen(m, 'white', 'gold', r1=.15, drop=.2)
    y = h.J['hips'][1] + .13; m.add(k.belt(y, .09, 'sun', .016)); m.add(k.belt(y + .045, .013, 'gold', .024)); m.add(k.belt(y - .045, .013, 'gold', .024)); kemer_tokasi(m, y, 'gold', 'gem', .045)
    sk = m.add(k.skirt(y, .05, 'white', flare=.24, folds=11, fold=.028, seg=66, rows=10, off=.018, uv=.8))
    m.add(k.skirt(y - .03, .2, 'sun', flare=.275, folds=2, fold=.01, seg=40, slit=[(90, 70), (-90, 70)], off=.034, hem=lambda a: -.09 * np.cos(a) ** 8))
    omuzluk(m, 'gold', 'white', r=.105, layers=2, L=.18, tilt=16, gemm='gem', trim_w=.006); yaka(m, 'white', h_=.11, r=.095, flare=.07, front=62, trim='gold')
    z = float(h.V[:13380][(np.abs(h.V[:13380, 1] - (h.J['chest'][1] + .2)) < .02) & (np.abs(h.V[:13380, 0]) < .02)][:, 2].max()); m.add(sphere([0, h.J['chest'][1] + .2, z + .02], [.022, .022, .014], 12, mat='gem', W='chest')); m.add(tube([[.024 * np.cos(a), h.J['chest'][1] + .2 + .024 * np.sin(a), z + .018] for a in np.linspace(0, TAU, 17)], .006, n=20, seg=6, mat='gold', W='chest'))
    eller(m, 'skin', .15); cizme(m, 'sun', 'gold', .7, .008, uv=.5)
    cp = k.cape('white', length=1.15, top=.3, bot=.8, folds=6); m.add(cp, uv=.7); m.add(k.hem_trim(cp, .010, 'gold')); [m.bone(*b) for b in k.cape_bones]
    asa(m, 'R', 'shaft', 'gold', 'gem', 1.6, head='sun', gr=.09)
    return m


@sampiyon
def taryn():
    """Kor Büyücüsü: alev saçlı ateş ustası, közlü cüppe, pençe başlı asa."""
    h = Human(0, .55, .42, head=1.21, hands=1.18, height=1.74, details={'eyes/*-eye-scale-incr': .8, 'eyes/*-eye-corner2-up': .7, 'chin/chin-triangle': .5, 'mouth/mouth-scale-horiz-decr': .15, 'cheek/*-cheek-bones-incr': .4}); m = Model('taryn', h); k = m.k
    m.mat('robe', 'cloth', '#8a1c14', '#3a0c12', pattern=('grad', .55, .0)); m.mat('dark', 'leather', '#2c1a1c'); m.mat('gold', 'gold', '#e89a3a'); m.mat('ember', 'stone', '#3a2420', emit=1., emit_color='#ff6a1a', scale=2.4); m.mat('glow', 'glow', '#ff8a2a'); m.mat('gem', 'gem', '#ff6a1c'); m.mat('hair', 'hair', '#ff5a14', '#ffd24a', emit=.35, emit_color='#ff5a10'); m.mat('sole', 'leather', '#1c1214', wear=.08); m.mat('shaft', 'wood', '#4a2a20'); m.mat('trim', 'cloth', '#e8803a', '#ffb050', pattern=('damask', 20, .7))
    yuz(m, '#e6b08c', '#b8402c', '#6a241c', '#ffa020', '#a83a14', eye_emit=.5, brow_tilt=.007, brow_w=.0065)
    sac_kubbe(m, face=(58, 40))
    rng = np.random.default_rng(5)  # yukarı savrulan alev saç
    for az, el, L in [(a, e, l) for e, l, st in ((22, .20, 36), (46, .27, 40), (68, .32, 60)) for a in range(-180, 180, st) if abs(a) > (66 if e < 60 else 20)]:
        p0 = k.head_pt(az, el, 1.); d = unit(p0 - k.hc); bk = np.array([0, .75, -.75]); a1 = p0 + unit(d + bk * .35) * L * .35; a2 = a1 + unit(d * .4 + bk) * L * .4; a3 = a2 + unit(d * -.1 + bk + rng.normal(0, .25, 3) + [0, .35, 0]) * L * .5
        m.add(k.lock(az, el, [a1, a2, a3], .036 + .006 * rng.random(), n=9, seg=6, thick=.5, uv=.8))
    for a, s in ((-40, -1), (-20, -1), (22, 1), (42, 1)): p0 = k.head_pt(a, 62, 1.03); m.add(k.lock(a, 62, [k.head_pt(a + 14 * s, 40, 1.12), k.head_pt(a + 30 * s, 12, 1.16), k.head_pt(a + 34 * s, -14, 1.2)], .024, n=8, uv=.8))
    b = k.head_pt(np.linspace(-80, 80, 21), 33 + 0 * np.linspace(0, 1, 21), 1.09); m.add(tube(b, .008, n=24, seg=7, flat=.6, mat='gold', W='head')); m.add(gem(k.head_pt(0, 33, 1.13), .015, .028, mat='gem', W='head'))
    govde(m, 'dark', .012, y0=h.J['hips'][1], x=.2, neck=(h.J['neck'][1] - .05, .45), smooth_it=4)
    gogus = k.shell(['chest', 'spine', 'clavL', 'clavR', 'armL', 'armR'], [((0, h.J['chest'][1] + .02, 0), (0, -1, 0)), ((0, h.J['chest'][1] + .2, 0), (0, 1, .3)), ((.2, 0, 0), (1, 0, 0)), ((-.2, 0, 0), (-1, 0, 0))], .024, 'ember', smooth_it=5, src='helper-tights'); m.add(gogus)
    for dy in (.02, .2): y = h.J['chest'][1] + dy; m.add(k.shell(['chest', 'spine', 'clavL', 'clavR', 'armL', 'armR'], [((0, y - .009, 0), (0, -1, 0)), ((0, y + .009, 0), (0, 1, 0)), ((.2, 0, 0), (1, 0, 0)), ((-.2, 0, 0), (-1, 0, 0))], .031, 'gold', smooth_it=5, src='helper-tights'))
    kol(m, 'robe', -.05, .45, .012); genis_yen(m, 'robe', 'gold', r1=.17, drop=.24)
    y = h.J['hips'][1] + .1; m.add(k.belt(y, .1, 'dark', .018)); m.add(k.belt(y + .05, .014, 'gold', .026)); m.add(k.belt(y - .05, .014, 'gold', .026)); kemer_tokasi(m, y, 'gold', 'gem', .052)
    m.add(k.skirt(y, .04, 'robe', flare=.27, folds=9, fold=.03, seg=60, rows=10, off=.02, slit=[(28, 9)], uv=.85, hem=lambda a: .05 * np.abs(np.sin(a * 6)))); m.add(k.skirt(y - .03, .24, 'trim', flare=.31, folds=2, fold=.0, seg=40, slit=[(90, 68), (-90, 68)], off=.036, hem=lambda a: -.1 * np.cos(a) ** 8))
    pantolon(m, 'dark'); cizme(m, 'dark', 'gold', .3, .012, heel=.03)
    omuzluk(m, 'ember', 'gold', r=.12, layers=3, L=.2, tilt=20, spikes=3, spike_mat='ember'); yaka(m, 'robe', h_=.13, r=.095, flare=.09, front=64, trim='gold')
    cp = k.cape('robe', length=1.05, top=.3, bot=.85, folds=6, hem=lambda u: -.09 * np.abs(np.sin(u * 7))); m.add(cp, uv=.75); m.add(k.hem_trim(cp, .010, 'glow')); [m.bone(*b) for b in k.cape_bones]
    eller(m, 'skin', .15); asa(m, 'R', 'shaft', 'gold', 'gem', 1.6, head='claw', gr=.088)
    for i in range(3): a = i * TAU / 3; yere(m, tube([[.03 * np.cos(a), .03 * np.sin(a), 1.02], [.07 * np.cos(a + .8), .07 * np.sin(a + .8), 1.12], [.03 * np.cos(a + 1.8), .03 * np.sin(a + 1.8), 1.26]], [.012, .018, .001], n=8, seg=6, mat='glow'), 'R')
    return m


@sampiyon
def korhan():
    """Dağ Muhafızı: taş plakalı dev, kule kalkanı ve gürz."""
    h = Human(1, 1., .72, head=1.1, hands=1.35, feet=1.25, shoulders=1.3, height=1.95, age=.25, details={'chin/chin-width-incr': .9, 'nose/nose-scale-horiz-incr': .6, 'forehead/forehead-nubian-incr': .6}); m = Model('korhan', h); k = m.k
    m.mat('rock', 'stone', '#8a7f6e', emit=1., emit_color='#ff9a2a', scale=1.3); m.mat('rock2', 'stone', '#6a6054'); m.mat('bronze', 'gold', '#b8803a'); m.mat('iron', 'metal', '#5a5a60'); m.mat('leather', 'leather', '#4a3222'); m.mat('fur', 'fur', '#6a5038'); m.mat('hair', 'hair', '#8a5a34', '#d0a070'); m.mat('gem', 'gem', '#ffa030'); m.mat('sole', 'stone', '#4a443c', wear=.08); m.mat('cloth', 'cloth', '#6a3a20', '#8a5228', pattern=('damask', 14, .6))
    yuz(m, '#b88860', '#8a5040', '#6a4636', '#e09030', '#6a4020', brow_w=.013, brow_tilt=.004, lipk=.4, lidk=.4)
    # miğfer: taş kubbe, burunluk, sırt ibiği, boynuz
    m.add(k.dome(lambda a: -30, 'rock2', 1.13, (52, 26), seg=32, thick=.026, bulge=lambda az, el: 1 + .05 * np.exp(-(az / 14) ** 2)))
    b = np.array([k.head_pt(a, e, 1.17) for a, e in [(-54, -32), (-54, -8), (-52, 14), (-40, 25), (-20, 27), (0, 27), (20, 27), (40, 25), (52, 14), (54, -8), (54, -32)]]); m.add(tube(b, .017, n=30, seg=8, mat='bronze', W='head')); m.add(tube([k.head_pt(0, 34, 1.2), k.head_pt(0, 12, 1.24), k.head_pt(0, -6, 1.26)], [.02, .018, .012], n=6, seg=6, mat='bronze', W='head'))
    for e in (40, 62, 84, 106, 128, 150): p0 = k.head_pt(0, e, 1.14) if e <= 90 else k.head_pt(180, 180 - e, 1.14); d = unit(p0 - k.hc); m.add(gem(p0 + d * .02, .032, .06, 5, d, mat='rock', W='head', uv=.8))
    for s in (1, -1): p0 = k.head_pt(88 * s, 22, 1.1); m.add(tube([p0, p0 + [.09 * s, .01, .01], p0 + [.15 * s, .07, .04], p0 + [.14 * s, .15, .07]], [.045, .042, .026, .003], n=10, seg=8, mat='rock2', W='head')); m.add(tube([p0 + [.03 * s, 0, 0], p0 + [.05 * s, .004, .004]], .05, n=2, seg=10, mat='bronze', W='head'))
    # sakal
    for a, L, w in ((-46, .13, .03), (-28, .19, .034), (-10, .24, .036), (10, .24, .036), (28, .19, .034), (46, .13, .03)): p0 = k.head_pt(a, -42, .93); m.add(tube([p0, p0 + [np.sin(np.radians(a)) * .03, -L * .4, .045], p0 + [np.sin(np.radians(a)) * .02, -L, .035]], [w * .8, w, .004], n=8, seg=7, flat=.7, up=(0, 0, 1), mat='hair', W='head'))
    for a in (-9, 9): p0 = k.head_pt(a, -22, 1.0); m.add(tube([p0, p0 + [np.sign(a) * .03, -.01, .01], p0 + [np.sign(a) * .065, -.055, -.005]], [.012, .016, .003], n=7, seg=6, mat='hair', W='head'))
    m.add(tube([k.head_pt(0, -42, 1.04) + [0, -.12, .05], k.head_pt(0, -42, 1.04) + [0, -.155, .048]], .034, n=2, seg=10, mat='bronze', W='head'))
    pantolon(m, 'leather'); kol(m, 'leather', .0, .6, .010); gogus_zirhi(m, 'rock', 'bronze', .045, 3, 'rock2', x=.26, neck_y=-.05)
    yc = h.J['chest'][1] + .16; m.add(gem([0, yc, on_z(m, yc, 0, .05)], .045, .07, mat='gem', W='chest')); m.add(tube([[.062 * np.cos(a), yc + .08 * np.sin(a), on_z(m, yc, .05, .05)] for a in np.linspace(0, TAU, 21)], .011, n=24, seg=6, mat='bronze', W='chest'))
    a = np.linspace(0, TAU, 26, endpoint=False)  # kürk yaka
    for i, x in enumerate(a): c = np.array([np.sin(x) * .19, h.J['neck'][1] - .03 - .05 * (np.cos(x) > .3), h.J['neck'][2] - .02 + np.cos(x) * .13]); d = unit([np.sin(x), -.55, np.cos(x)]); m.add(tube([c - d * .05 + [0, .03, 0], c + d * .02 + [0, .015, 0], c + d * .1 + [0, -.03 - .02 * (i % 2), 0]], [.034, .042, .006], n=5, seg=6, flat=.6, up=(0, 1, 0), mat='fur', W='chest', uv=.6))
    y = h.J['hips'][1] + .07; m.add(k.belt(y, .12, 'leather', .03, thick=.018)); [m.add(k.belt(y + d, .018, 'bronze', .042)) for d in (-.055, .055)]; kemer_tokasi(m, y, 'bronze', 'gem', .075)
    m.add(k.skirt(y - .02, .6, 'rock', flare=.1, folds=0, fold=0, slit=[(0, 22), (180, 22), (62, 5), (-62, 5), (118, 5), (-118, 5)], thick=.03, legw=.9, off=.045)); m.add(k.skirt(y - .02, .4, 'cloth', flare=.1, folds=6, fold=.01, slit=[(90, 66), (-90, 66)], legw=.6, off=.03))
    omuzluk(m, 'rock', 'bronze', r=.2, layers=3, L=.32, tilt=24, spikes=3, spike_mat='rock2', trim_w=.012); kolluk(m, 'rock2', 'bronze', .1, .97, .03, .03, gemm='gem'); eller(m, 'leather'); cizme(m, 'rock2', 'bronze', .2, .03, .02, knee=('rock', 'bronze'), cap='rock')
    # gürz
    P = [tube([[0, 0, -.3], [0, 0, .62]], .024, n=5, seg=9, mat='leather')] + [tube([[0, 0, z - .018], [0, 0, z + .018]], .034, n=2, seg=10, mat='bronze') for z in (-.3, .12, .46)]
    P.append(sphere([0, 0, .7], [.12, .12, .13], 12, mat='rock2', smooth=20))
    for i in range(7): t = i * TAU / 7; d = np.array([np.cos(t), np.sin(t), 0]); P.append(prism([[.09, .56], [.19, .62], [.21, .7], [.17, .8], [.09, .84]], -.016, .016, .005, mat='iron')); P[-1].V = np.c_[P[-1].V[:, 0] * d[0] - P[-1].V[:, 2] * d[1], P[-1].V[:, 0] * d[1] + P[-1].V[:, 2] * d[0], P[-1].V[:, 1]]
    P.append(gem([0, 0, .85], .04, .07, ax=(0, 0, 1), mat='gem')); [yere(m, p, 'R') for p in P]
    # kule kalkanı (sol): yerel düzlem XY'de çiz, avuç önüne koy
    O = np.array([[-.24, .42], [0, .5], [.24, .42], [.3, .1], [.25, -.3], [0, -.55], [-.25, -.3], [-.3, .1]]) * 1.05; Q = []
    for r, z in ((1., .0), (1.0, .035), (.86, .06), (.8, .045), (.45, .085)): Q.append(np.c_[O * r, np.full(8, z) - .28 * (O[:, 0] * r) ** 2 * 2])
    S = [loft(Q[:2] + [Q[2]], cap1=False, mat='bronze', smooth=25), loft([Q[2], Q[3]], False, False, mat='bronze', smooth=25), loft(Q[3:], False, True, mat='rock', smooth=25, uv=1.2), gem([0, .02, .08], .09, .13, 6, (0, 1, 0), mat='gem')]
    S += [tube([[.0, .02, .1], [x * .5, y * .5, .075], [x * .78, y * .78, .045]], [.02, .016, .008], n=6, seg=6, flat=.7, mat='bronze') for x, y in O[[0, 2, 4, 6]]]
    for p in S: p.V = p.V * [1, 1, 1]; q = p.V; p.V = np.c_[q[:, 2] + .03, q[:, 0] * 1. + .0, q[:, 1]]; p.F = [f for f in p.F]; fix(p); yere(m, p, 'L')
    return m


@sampiyon
def lyra():
    """Gölge Okçu: mor kapüşonlu, ay kavisli yay."""
    h = Human(0, .6, .38, head=1.19, height=1.76, details={'eyes/*-eye-scale-incr': .9, 'chin/chin-triangle': .4, 'eyes/*-eye-corner2-up': .5}); m = Model('lyra', h); k = m.k
    m.mat('hood', 'cloth', '#3c2a78', '#181230', pattern=('grad', .9, .3)); m.mat('suit', 'leather', '#262038'); m.mat('plate', 'metal', '#5a4a9a'); m.mat('silver', 'metal', '#b8b4d8'); m.mat('glow', 'glow', '#b088ff'); m.mat('gem', 'gem', '#a070ff'); m.mat('hair', 'hair', '#d8d0f0', '#ffffff'); m.mat('sole', 'leather', '#14101c', wear=.08); m.mat('strap', 'leather', '#5a3a52'); m.mat('wood', 'wood', '#4a3a6a')
    yuz(m, '#d8b0a4', '#8a4a78', '#5a3a7a', '#b080ff', '#a89cc8', eye_emit=.45, brow_tilt=.005, brow_w=.006)
    sac_kubbe(m, face=(60, 38)); kapuson(m, 'hood', 'silver', k=1.24, peak=.1)
    for s in (1, -1): m.add(k.lock(40 * s, 58, [k.head_pt(56 * s, 20, 1.06), k.head_pt(58 * s, -25, 1.08), k.head_pt(50 * s, -40, 1.1) + [0, -.12, .05], k.head_pt(46 * s, -40, 1.1) + [0, -.3, .05]], .026, n=11, uv=.8)); m.add(k.lock(12 * s, 66, [k.head_pt(26 * s, 44, 1.07), k.head_pt(44 * s, 22, 1.09)], .024, n=6, uv=.8))
    govde(m, 'suit', .008, y0=h.J['hips'][1] - .04, x=.22, neck=(h.J['neck'][1] - .02, .2)); kol(m, 'suit', -.05, .98, .007); pantolon(m, 'suit')
    gogus_zirhi(m, 'plate', 'silver', .02, 3, 'suit', x=.17, neck_y=-.075); y = h.J['chest'][1] + .15; m.add(gem([0, y, on_z(m, y, 0, .024)], .02, .036, mat='gem', W='chest'))
    m.add(tube([[-.13, h.J['neck'][1] - .06, on_z(m, h.J['neck'][1] - .08, -.1, .03)], [0, h.J['chest'][1] + .08, on_z(m, h.J['chest'][1] + .08, 0, .035)], [.15, h.J['chest'][1] - .04, .06]], .016, n=12, seg=6, flat=.4, up=(0, 0, 1), mat='strap', W='chest'))
    y = h.J['hips'][1] + .06; m.add(k.belt(y, .055, 'strap', .016, tilt=.12)); m.add(k.belt(y + .05, .03, 'suit', .015, tilt=-.1)); kemer_tokasi(m, y, 'silver', 'gem', .035)
    m.add(k.skirt(y, .5, 'hood', flare=.14, folds=7, fold=.016, slit=[(0, 58), (180, 12)], hem=lambda a: .2 * np.cos(a), legw=.85, off=.02)); [m.add(box([s * .15, y - .06, .03], [.045, .085, .07], .012, mat='strap', W={'hips': .6, 'thigh' + ('L' if s > 0 else 'R'): .4})) for s in (1, -1)]
    omuzluk(m, 'plate', 'silver', r=.1, layers=3, L=.17, tilt=16, both=False, S='L'); omuzluk(m, 'suit', 'silver', r=.085, layers=2, L=.14, tilt=12, both=False, S='R')
    kolluk(m, 'plate', 'silver', .3, .95, .012, .012, gemm='gem'); eller(m, 'suit'); cizme(m, 'suit', 'silver', .02, .010, .02, knee=('plate', 'silver'), heel=.025)
    cp = k.cape('hood', length=.95, top=.3, bot=.62, folds=4, hem=lambda u: .18 * np.abs(u) ** 1.5 - .05 * np.abs(np.sin(u * 9))); m.add(cp, uv=.75); [m.bone(*b) for b in k.cape_bones]
    # sadak
    c = np.array([.1, h.J['chest'][1] + .02, -.2]); d = unit([-.42, 1, -.05]); Q = [tube([c - d * .22, c + d * .24], [.045, .055, .06], n=5, seg=10, mat='strap'), tube([c + d * .2, c + d * .25], .067, n=2, seg=12, mat='silver')]
    for i in range(6): a = i * 1.05; o = np.array([np.cos(a), 0, np.sin(a)]) * .03; e = c + d * .42 + o; Q.append(tube([c + d * .2 + o, e], .005, n=2, seg=5, mat='wood')); [Q.append(prism([[0, -.075], [.022, -.055], [.022, .0], [0, .015]], -.001, .001, mat='glow' if i % 2 else 'hood').rot('y', 120 * j).rot('z', 22).move(e)) for j in range(3)]
    [m.add(p, W='chest') for p in Q]
    # yay (sol el): YZ düzleminde — T-pozunda kiriş arkada (-x yönü gövdeye)
    B = lambda t: np.array([.0 - .0 + .16 * (1 - (1.6 * t) ** 2 * .9) - .16 + (.13 * max(0, abs(t) - .8) / .2 if abs(t) > .8 else 0) , 0, t * .82]); L = [B(t) for t in np.linspace(-1, 1, 17)]
    P = [tube(L, [.006, .016, .02, .019, .017, .019, .02, .016, .006], n=33, seg=8, flat=1.6, up=(1, 0, 0), mat='wood'), tube([B(-.13), B(0), B(.13)], .023, n=5, seg=9, mat='strap')] + [tube([B(t - .02), B(t + .02)], .026, n=2, seg=9, mat='silver') for t in (-.16, .16, -.55, .55)]
    for s in (1, -1): P += [prism([[0, 0], [.09, .06], [.03, .1], [.07, .2], [-.0, .16]], -.006, .006, .003, mat='silver')]; q = P[-1].V; P[-1].V = np.c_[q[:, 0] - .02, q[:, 2], (q[:, 1] + .22) * s]; fix(P[-1]); P.append(gem(B(.3 * s) + [.02, 0, 0], .016, .035, ax=(0, 0, 1), mat='gem'))
    P.append(tube([B(-1), B(1)], .003, n=3, seg=5, mat='glow')); [yere(m, p, 'L') for p in P]
    return m


@sampiyon
def kael():
    """Rüzgâr Kılıcı: maskeli, atkılı, turkuaz ışıklı eğri kılıç."""
    h = Human(1, .72, .38, head=1.18, height=1.82, details={'eyes/*-eye-scale-incr': .5, 'eyes/*-eye-corner2-up': .4}); m = Model('kael', h); k = m.k
    m.mat('cloth', 'cloth', '#17595a', '#0c2a30', pattern=('grad', 1., .3)); m.mat('dark', 'leather', '#1c2428'); m.mat('wrap', 'cloth', '#cfd8d0'); m.mat('wrapS', 'cloth', '#d8e0d8', '#7a8a88', pattern=('stripes', 150)); m.mat('steel', 'metal', '#a8c8c8'); m.mat('teal', 'metal', '#2a8a86'); m.mat('glow', 'glow', '#58ffd8'); m.mat('gem', 'gem', '#40f0c8'); m.mat('hair', 'hair', '#1c2a30', '#5a8a8a'); m.mat('sole', 'leather', '#121618', wear=.08); m.mat('scarf', 'cloth', '#d8efe6', '#58d0b8', pattern=('grad', 1.2, .5)); m.mat('gold', 'gold', '#d8b060')
    yuz(m, '#d0a284', '#a06a5a', '#5a4a48', '#58ffd8', '#1a2428', eye_emit=.6, brow_w=.009, brow_tilt=.009)
    sac_kubbe(m, face=(60, 42)); sac(m, [(a, 66, .2, .034, .35) for a in (-160, -130, -100, -74, 74, 100, 130, 160, 180)], seed=2)
    for a, x, z in ((-34, -.07, .05), (-12, -.03, .07), (10, .035, .07), (32, .075, .05), (-60, -.05, 0), (58, .05, 0), (170, .03, -.09), (-150, -.05, -.09), (150, .05, -.09)): p0 = k.head_pt(a, 72, 1.03); m.add(k.lock(a, 72, [p0 + [x * .5, .05, z * .7], p0 + [x * 1.1, .055, z * 1.3], p0 + [x * 1.5, .01, z * 1.8]], .032, n=8, uv=.8))
    # alın bandı ve maske
    m.add(tube(np.vstack([k.head_pt(np.linspace(-180, 180, 37), 22, 1.09)]), .014, n=44, seg=6, flat=.35, up=(0, 0, 1), mat='scarf', W='head')); m.add(prism([[-.035, -.014], [.035, -.014], [.028, .016], [-.028, .016]], 0, .008, .003, mat='steel', W='head').move(k.head_pt(0, 22, 1.11)))
    V = k.shell(['head', 'neck'], [((0, h.eyeL[1] - .036, 0), unit([0, 1, .12])), ((0, h.J['neck'][1] + .0, 0), (0, -1, 0)), ((0, 0, h.J['head'][2] - .02), (0, 0, -1))], .008, 'dark', smooth_it=9); m.add(V)
    a = np.linspace(0, TAU, 30, endpoint=False); R = []  # atkı
    for r, y, dz in ((.085, .06, 0), (.12, .055, .005), (.145, .015, .012), (.14, -.03, .015), (.1, -.045, .01)): R.append(np.c_[np.sin(a) * r * 1.05, h.J['neck'][1] + y + .012 * np.sin(a * 4) - .02 * np.cos(a), h.J['neck'][2] + dz + np.cos(a) * r])
    q = grid(np.array(R), closeV=True); fix(q); m.add(q, 'scarf', 'chest')
    for s, L in ((1, .75), (-1, .6)): c = np.array([.05 * s, h.J['neck'][1], -.1]); q = sheet([[c + [x * (.05 + .05 * t) + .03 * s * t, -L * t, -.03 - .14 * t + .02 * np.sin(x * 4 + t * 7)] for x in np.linspace(-1, 1, 7)] for t in np.linspace(0, 1, 11)], .01, mat='scarf'); t = np.clip((c[1] - q.V[:, 1]) / L, 0, 1) * 3; q.W = {'chest': np.clip(1 - t, 0, 1), 'cape1': np.clip(1 - abs(t - 1), 0, 1), 'cape2': np.clip(1 - abs(t - 2), 0, 1), 'cape3': np.clip(t - 2, 0, 1)}; m.add(q)
    k.cape('x', length=.8); [m.bone(*b) for b in k.cape_bones]
    govde(m, 'dark', .009, y0=h.J['hips'][1] - .04, x=.22, neck=(h.J['neck'][1] - .02, .2)); pantolon(m, 'cloth', .02, smooth_it=6); kol(m, 'dark', -.05, .5, .008)
    gogus_zirhi(m, 'teal', 'steel', .016, 3, 'dark', x=.18, neck_y=-.09, rib=False)
    y = h.J['hips'][1] + .08; m.add(k.belt(y, .1, 'wrap', .02)); m.add(k.belt(y, .03, 'dark', .032)); kemer_tokasi(m, y, 'gold', 'gem', .036)
    m.add(k.skirt(y, .55, 'cloth', flare=.12, folds=6, fold=.014, slit=[(0, 40), (180, 14), (90, 8), (-90, 8)], legw=.85, off=.024, hem=lambda a: -.08 * np.cos(a * 2)))
    omuzluk(m, 'teal', 'steel', r=.125, layers=4, L=.24, tilt=20, both=False, S='L', gemm='gem'); omuzluk(m, 'dark', 'steel', r=.085, layers=2, L=.13, tilt=12, both=False, S='R')
    kolluk(m, 'teal', 'steel', .3, .93, .012, .008, fin=2); eller(m, 'dark'); m.add(k.limb('calfL', .36, .93, .03, 'wrapS', smooth_it=3), both=True); cizme(m, 'dark', None, .3, .012)
    # kılıç
    b = sword_blade(1.05, .038, .011, tip=.22, curve_=.13, steps=12); b.V = np.c_[b.V[:, 2], b.V[:, 0], b.V[:, 1] + .12]; b.mat = 'steel'; fix(b); e = tube([[0, .034 + .13 * t * t, .16 + 1.0 * t] for t in np.linspace(0, .93, 9)], [.006, .008, .007, .001], n=16, seg=5, mat='glow')
    [yere(m, p, 'R') for p in (b, e, tube([[0, 0, -.17], [0, 0, .1]], .016, n=6, seg=8, flat=1.3, up=(0, 1, 0), mat='wrap'), tube([[0, -.055, .1], [0, 0, .115], [0, .06, .1], [0, .085, .135]], [.012, .02, .014, .003], n=9, seg=7, mat='gold'), gem([0, 0, -.19], .02, .032, ax=(0, 0, 1), mat='gem'))]
    c = np.array([.12, h.J['hips'][1] + .06, -.04]); d = unit([.25, -.5, -.85]); m.add(tube([c - d * .22, c + d * .2, c + d * .62 + [0, .04, 0]], [.028, .026, .016], n=9, seg=8, flat=.6, mat='dark', W='hips')); [m.add(tube([c + d * t, c + d * (t + .04)], .031, n=2, seg=9, mat='gold', W='hips')) for t in (-.22, .05, .36)]
    return m


@sampiyon
def brakk():
    """Savaş Lordu: boynuzlu miğfer, kürk omuz, çift ağızlı balta."""
    h = Human(1, 1., .6, head=1.12, hands=1.32, feet=1.18, shoulders=1.24, height=1.92, details={'chin/chin-width-incr': .8, 'chin/chin-prominent-incr': .5, 'nose/nose-hump-incr': .5}); m = Model('brakk', h); k = m.k
    m.mat('iron', 'metal', '#4a4648'); m.mat('red', 'leather', '#7a2018'); m.mat('leather', 'leather', '#3c2418'); m.mat('bronze', 'gold', '#c08a48'); m.mat('fur', 'fur', '#8a6a4a'); m.mat('horn', 'horn', '#5a4430', '#e8dcc0'); m.mat('hair', 'hair', '#a83a18', '#e87838'); m.mat('glow', 'glow', '#ff4a20'); m.mat('gem', 'gem', '#ff4020'); m.mat('sole', 'leather', '#1c1410', wear=.08); m.mat('wood', 'wood', '#5a3a24'); m.mat('cloth', 'cloth', '#5a1814', '#8a2c1c', pattern=('damask', 12, .5))
    ey = h.eyeL; yuz(m, '#c48a62', '#8a4a3c', '#5a2a20', '#ff8030', '#8a3014', eye_emit=.3, brow_w=.013, brow_tilt=.008, lipk=.4, lidk=.5, paint=[([ey[0], ey[1] - .02 - .02 * i, ey[2] + .015], .018, '#c02818', 1.) for i in range(3)] + [([-ey[0], ey[1] - .02 - .02 * i, ey[2] + .015], .018, '#c02818', 1.) for i in range(3)])
    m.add(k.dome(lambda a: 12 if abs(a) < 100 else -22, 'iron', 1.12, (58, 22), seg=32, thick=.022)); b = k.head_pt(np.linspace(-105, 105, 27), 20, 1.16); m.add(tube(b, .016, n=32, seg=8, flat=.6, mat='bronze', W='head')); m.add(tube([k.head_pt(0, 22, 1.16), k.head_pt(0, 55, 1.17), k.head_pt(0, 88, 1.17), k.head_pt(180, 50, 1.17), k.head_pt(180, 10, 1.15)], .015, n=20, seg=7, up=(1, 0, 0), mat='bronze', W='head')); m.add(prism([[-.022, .03], [.022, .03], [.013, -.06], [0, -.075], [-.013, -.06]], 0, .016, .005, mat='bronze', W='head').move(k.head_pt(0, 18, 1.13)))
    for s in (1, -1): p0 = k.head_pt(84 * s, 38, 1.06); m.add(tube([p0, p0 + [.1 * s, .02, .0], p0 + [.2 * s, .09, .02], p0 + [.22 * s, .22, .06], p0 + [.17 * s, .32, .1]], [.05, .048, .038, .022, .002], n=16, seg=9, mat='horn', W='head')); m.add(tube([p0 + [.02 * s, .004, 0], p0 + [.045 * s, .008, 0]], .056, n=2, seg=12, mat='bronze', W='head'))
    sac(m, [(a, 10, .3, .036, .15) for a in (-165, -140, -115, 115, 140, 165, 180)], seed=4)
    for a, L, w in ((-50, .1, .026), (-32, .15, .03), (-12, .2, .034), (12, .2, .034), (32, .15, .03), (50, .1, .026)): p0 = k.head_pt(a, -42, .93); m.add(tube([p0, p0 + [np.sin(np.radians(a)) * .03, -L * .4, .045], p0 + [np.sin(np.radians(a)) * .0, -L, .035]], [w * .8, w, .004], n=8, seg=7, flat=.7, up=(0, 0, 1), mat='hair', W='head'))
    for a in (-9, 9): p0 = k.head_pt(a, -22, 1.0); m.add(tube([p0, p0 + [np.sign(a) * .035, -.01, .01], p0 + [np.sign(a) * .07, -.09, .01], p0 + [np.sign(a) * .07, -.17, .02]], [.012, .017, .014, .003], n=9, seg=6, mat='hair', W='head')); m.add(tube([p0 + [np.sign(a) * .07, -.1, .012], p0 + [np.sign(a) * .07, -.12, .014]], .018, n=2, seg=8, mat='bronze', W='head'))
    m.body(['armL', 'foreL', 'clavL', 'chest', 'spine', 'armR', 'foreR', 'clavR', 'hips'], [((0, h.J['hips'][1] + .06, 0), (0, -1, 0)), ((0, h.J['neck'][1] - .125, 0), (0, 1, 0)), (k.at('foreL', .5)), (k.at('foreR', .5))], 'skin', .3, .9)
    for s in (1, -1): m.add(tube([[s * .17, h.J['neck'][1] - .08, -.02], [s * .12, h.J['chest'][1] + .16, on_z(m, h.J['chest'][1] + .16, .1, .012)], [0, h.J['chest'][1] + .04, on_z(m, h.J['chest'][1] + .04, 0, .02)], [-s * .13, h.J['spine'][1] - .02, on_z(m, h.J['spine'][1], .1, .0)]], .03, n=16, seg=6, flat=.3, up=(0, 0, 1), mat='red', W={'chest': .7, 'spine': .3}))
    y = h.J['chest'][1] + .06; m.add(lathe([(0, 0), (.07, 0), (.075, .014), (.058, .024), (.05, .014), (0, .014)], 22, 'z', mat='bronze', W='chest').move([0, y, on_z(m, y, 0, .025)])); m.add(sphere([0, y, on_z(m, y, 0, .035)], [.044, .044, .022], 14, mat='gem', W='chest'))
    pantolon(m, 'leather', .012); y = h.J['hips'][1] + .09; m.add(k.belt(y, .13, 'red', .022, thick=.02)); [m.add(k.belt(y + d, .02, 'bronze', .036)) for d in (-.06, .06)]; kemer_tokasi(m, y, 'bronze', 'gem', .07)
    m.add(k.skirt(y - .03, .58, 'red', flare=.1, folds=0, fold=0, slit=[(0, 24), (180, 24)] + [(s * a, 4) for s in (1, -1) for a in (52, 90, 128)], thick=.02, legw=.9, off=.03)); m.add(k.skirt(y - .03, .4, 'cloth', flare=.1, folds=6, fold=.012, slit=[(90, 65), (-90, 65)], legw=.6, off=.026, hem=lambda a: -.06 * np.abs(np.sin(a * 9))))
    rng = np.random.default_rng(1)
    for j, (r, dy, L) in enumerate(((.15, 0, .12), (.21, -.035, .15))):  # kürk manto
        for x in np.linspace(0, TAU, 20 + j * 4, endpoint=False):
            fr = np.cos(x) > .45; c = np.array([np.sin(x) * r * 1.25, h.J['neck'][1] - .01 + dy, h.J['neck'][2] - .03 + np.cos(x) * r * .85]); d = unit([np.sin(x), -.7, np.cos(x)]); m.add(tube([c - d * .04, c + d * L * .4 + [0, .015, 0], c + d * L * (1 + .3 * rng.random()) + [0, -.03, 0]], [.04, .048, .006], n=5, seg=6, flat=.55, up=(0, 1, 0), mat='fur', uv=.55, W={'chest': .7, 'clavL': .3 * (np.sin(x) > .2), 'clavR': .3 * (np.sin(x) < -.2)}))
    omuzluk(m, 'iron', 'bronze', r=.165, layers=3, L=.26, tilt=22, spikes=3, spike_mat='horn', both=False, S='R'); omuzluk(m, 'red', 'bronze', r=.12, layers=2, L=.18, tilt=16, both=False, S='L'); kolluk(m, 'iron', 'bronze', .25, .96, .02, .018, bands=(0, .5, 1)); eller(m, 'leather'); [m.add(k.limb('armL', t, t + .13, .010, 'red', smooth_it=5), both=True) for t in (.62,)]
    cizme(m, 'leather', 'fur', .3, .022, .02, knee=('iron', 'bronze'), cap='iron', cuff=.14)
    cp = k.cape('cloth', length=1.0, top=.42, bot=.85, folds=4, hem=lambda u: -.1 * np.abs(np.sin(u * 8)), y0=h.J['neck'][1] - .09); m.add(cp, uv=.7); [m.bone(*b) for b in k.cape_bones]
    P = [tube([[0, 0, -.45], [0, .008, .2], [0, 0, .95]], .021, n=8, seg=9, mat='wood')] + [tube([[0, 0, z - .02], [0, 0, z + .02]], .03, n=2, seg=10, mat='bronze') for z in (-.45, -.1, .12, .5)] + [tube([[0, 0, -.46], [0, 0, -.58]], [.026, .002], n=3, seg=8, mat='iron')]
    for s in (1, -1):
        O = np.array([[.02, .07], [.1, .09], [.2, .19], [.25, .23], [.285, .08], [.285, -.08], [.25, -.23], [.2, -.17], [.1, -.08], [.02, -.07]]); q = blade(O, .022, 1.5, .1, mat='iron'); q.V = np.c_[q.V[:, 2], q.V[:, 0] * s, q.V[:, 1] + .74]; fix(q); P.append(q); g = tube([[0, s * .13, .74 + .06], [0, s * .17, .74], [0, s * .13, .74 - .06]], .008, n=9, seg=6, up=(1, 0, 0), mat='glow'); [P.append(g.copy().move([x, 0, 0])) for x in (.03, -.03)]
    P += [sphere([0, 0, .74], [.05, .055, .07], 12, mat='bronze'), sphere([.045, 0, .74], [.014, .03, .03], 12, mat='gem'), sphere([-.045, 0, .74], [.014, .03, .03], 12, mat='gem'), tube([[0, 0, .82], [0, 0, 1.12]], [.03, .002], n=4, seg=6, mat='iron')]; [yere(m, p, 'R') for p in P]
    return m


@sampiyon
def nyx():
    """Hiçlik Cadısı: hilal boynuzlu, yıldızlı mor elbise, süzülen küre."""
    h = Human(0, .5, .4, head=1.22, hands=1.18, height=1.76, details={'eyes/*-eye-scale-incr': 1., 'eyes/*-eye-corner2-up': .9, 'chin/chin-triangle': .7, 'cheek/*-cheek-bones-incr': .6}); m = Model('nyx', h); k = m.k
    m.mat('dress', 'cloth', '#2c1250', '#7a34b0', pattern=('grad', .5, -.05)); m.mat('dark', 'cloth', '#160c26'); m.mat('silver', 'metal', '#a898d8'); m.mat('glow', 'glow', '#b46aff'); m.mat('gem', 'gem', '#a040ff'); m.mat('hair', 'hair', '#2a1444', '#9a5ae0'); m.mat('horn', 'horn', '#1c1028', '#9a60e8'); m.mat('sole', 'leather', '#100818', wear=.08); m.mat('trim', 'cloth', '#54249a', '#c890ff', pattern=('damask', 20, .7))
    yuz(m, '#b8a0c8', '#6a2470', '#3c1450', '#d890ff', '#3a1a58', eye_emit=.9, brow_tilt=.009, brow_w=.006, blush='#c080d0', paint=[([0, h.eyeL[1] + .055, h.eyeL[2] + .04], .012, '#8030ff', 1.)])
    sac_kubbe(m, face=(58, 40)); sac(m, [(a, 72, .85, .042, .1) for a in (-175, -150, -128, -106, 106, 128, 150, 175)] + [(a, 66, .6, .03, .04) for a in (-80, 80)] + [(a, 80, .75, .04, .06) for a in (-165, -135, 135, 165)] + [(a, 72, .16, .026, .35) for a in (-46, -24, 24, 46)], seed=6)
    for s in (1, -1): p0 = k.head_pt(58 * s, 50, 1.03); m.add(tube([p0, p0 + [.07 * s, .06, -.02], p0 + [.12 * s, .17, -.04], p0 + [.09 * s, .3, -.02], p0 + [.015 * s, .38, .02]], [.034, .036, .03, .018, .002], n=18, seg=8, mat='horn', W='head')); m.add(tube([p0 + [.005 * s, .004, 0], p0 + [.025 * s, .02, -.005]], .04, n=2, seg=10, mat='silver', W='head'))
    b = k.head_pt(np.linspace(-70, 70, 19), 36 - 8 * np.cos(np.linspace(-np.pi, np.pi, 19)), 1.1); m.add(tube(b, .007, n=26, seg=6, mat='silver', W='head')); m.add(gem(k.head_pt(0, 26, 1.12), .012, .03, mat='gem', W='head')); m.add(sphere([0, k.hc[1] + k.hr[1] + .26, k.hc[2]], .032, 12, mat='gem', W='head'))
    govde(m, 'dark', .008, y0=h.J['hips'][1], x=.2, neck=(h.J['neck'][1] - .07, .55)); m.add(k.shell(['chest', 'spine', 'hips', 'clavL', 'clavR', 'armL', 'armR'], [((0, h.J['hips'][1] + .06, 0), (0, -1, 0)), ((0, h.J['chest'][1] + .19, 0), unit([0, 1, .5])), ((.17, 0, 0), (1, 0, 0)), ((-.17, 0, 0), (-1, 0, 0))], .018, 'dress', smooth_it=5, src='helper-tights'))
    for s in (1, -1): m.add(tube([[s * .015, h.J['spine'][1] - .06, on_z(m, h.J['spine'][1] - .06, 0, .022)], [s * .05, h.J['chest'][1] + .04, on_z(m, h.J['chest'][1] + .04, .05, .022)], [s * .11, h.J['chest'][1] + .15, on_z(m, h.J['chest'][1] + .15, .1, .024)], [s * .16, h.J['neck'][1] - .06, .03]], [.006, .01, .009, .006], n=14, seg=6, flat=.6, mat='silver', W='chest'))
    y = h.J['chest'][1] + .19; m.add(gem([0, y - .02, on_z(m, y - .02, 0, .02)], .018, .034, mat='gem', W='chest')); kol(m, 'dark', -.05, .4, .007); genis_yen(m, 'dress', 'glow', r1=.2, drop=.34)
    y = h.J['hips'][1] + .1; m.add(k.belt(y, .06, 'trim', .02)); [m.add(k.belt(y + d, .012, 'silver', .028)) for d in (-.032, .032)]; kemer_tokasi(m, y, 'silver', 'gem', .045)
    m.add(k.skirt(y, .02, 'dress', flare=.3, folds=12, fold=.03, seg=72, rows=10, off=.02, uv=.9, shape=1.7, hem=lambda a: .04 * np.abs(np.sin(a * 5)))); m.add(k.skirt(y - .02, .3, 'trim', flare=.34, folds=2, fold=0, seg=40, slit=[(90, 72), (-90, 72)], off=.036, shape=1.7, hem=lambda a: -.12 * np.cos(a) ** 8))
    yaka(m, 'dress', h_=.2, r=.1, flare=.15, front=80, trim='silver'); omuzluk(m, 'horn', 'silver', r=.095, layers=2, L=.17, tilt=18, spikes=3, spike_mat='horn', trim_w=.006); eller(m, 'skin', .3); cizme(m, 'dark', 'silver', .5, .01, heel=.03)
    cp = k.cape('dark', length=1.15, top=.3, bot=.95, folds=7, hem=lambda u: -.08 * np.abs(np.sin(u * 9))); m.add(cp, uv=.7); m.add(k.hem_trim(cp, .009, 'glow')); [m.bone(*b) for b in k.cape_bones]
    # avuç üstünde küre + halkalar
    c = np.array([-.02, -.17, 0]); [yere(m, p, 'R') for p in (sphere(c, .085, 18, mat='gem'), *[tube([c + (.13 + .02 * i) * np.array([np.cos(a), np.sin(a) * np.cos(t), np.sin(a) * np.sin(t)]) for a in np.linspace(0, TAU, 25)], .006, n=30, seg=6, mat='silver' if i else 'glow') for i, t in enumerate((.5, 2.1))], *[gem(c + .17 * np.array([np.cos(a), np.sin(a), 0]), .014, .035, 5, (np.cos(a), np.sin(a), 0), mat='horn') for a in np.arange(4) * TAU / 4])]
    return m


@sampiyon
def mira():
    """Ayaz Kraliçesi: buz tacı, kristal yaka, kar beyazı elbise."""
    h = Human(0, .5, .4, head=1.21, hands=1.15, height=1.8, details={'eyes/*-eye-scale-incr': .8, 'chin/chin-triangle': .6, 'cheek/*-cheek-bones-incr': .7, 'mouth/mouth-scale-horiz-decr': .3}); m = Model('mira', h); k = m.k
    m.mat('dress', 'cloth', '#dcecfa', '#3a7ac0', pattern=('grad', .7, .0)); m.mat('blue', 'cloth', '#2a66b0', '#8accf0', pattern=('damask', 20, .7)); m.mat('silver', 'metal', '#d4e4f4'); m.mat('ice', 'gem', '#7ad4ff'); m.mat('gem', 'gem', '#50b8ff'); m.mat('glow', 'glow', '#a8ecff'); m.mat('hair', 'hair', '#c8dcf0', '#ffffff'); m.mat('fur', 'fur', '#f0f6ff'); m.mat('sole', 'leather', '#4a6a90', wear=.08); m.mat('shaft', 'metal', '#a8c8e8')
    yuz(m, '#e0d4e4', '#6a7ac8', '#5a8ac8', '#50c0ff', '#a8c0dc', eye_emit=.6, brow_tilt=.006, brow_w=.006, blush='#a8b0f0')
    sac_kubbe(m, face=(60, 40)); sac(m, [(a, 74, .95, .042, .08) for a in (-178, -156, -134, -112, 112, 134, 156, 178)] + [(a, 82, .8, .04, .05) for a in (-165, -130, 130, 165)] + [(a, 68, .7, .028, .02) for a in (-84, 84)] + [(a, 76, .14, .026, .35) for a in (-52, -32, 32, 52)], seed=8)
    b = k.head_pt(np.linspace(-100, 100, 25), 30, 1.11); m.add(tube(b, .010, n=30, seg=7, flat=.6, mat='silver', W='head'))
    for i, a in enumerate(np.linspace(-84, 84, 11)): p0 = k.head_pt(a, 32, 1.11); l = (.055 + .1 * np.cos(np.radians(a)) ** 2) * (1 if i % 2 else .72); d = unit([np.sin(np.radians(a)) * .5, 1, -.12]); m.add(gem(p0 + d * l * .55, .017, l * .8, 5, d, mat='ice', W='head'))
    govde(m, 'dress', .012, y0=h.J['hips'][1], x=.2, neck=(h.J['neck'][1] - .07, .5), smooth_it=4); m.add(k.shell(['chest', 'spine', 'hips', 'clavL', 'clavR', 'armL', 'armR'], [((0, h.J['hips'][1] + .08, 0), (0, -1, 0)), ((0, h.J['chest'][1] + .08, 0), unit([0, 1, .2])), ((.17, 0, 0), (1, 0, 0)), ((-.17, 0, 0), (-1, 0, 0))], .021, 'blue', smooth_it=5, src='helper-tights'))
    m.add(k.shell(['chest', 'spine', 'clavL', 'clavR', 'armL', 'armR'], [((0, h.J['chest'][1] + .07, 0), (0, -1, 0)), ((0, h.J['chest'][1] + .092, 0), unit([0, 1, .2])), ((.17, 0, 0), (1, 0, 0)), ((-.17, 0, 0), (-1, 0, 0))], .027, 'silver', smooth_it=5, src='helper-tights')); y = h.J['chest'][1] + .15; m.add(gem([0, y, on_z(m, y, 0, .018)], .022, .04, mat='gem', W='chest'))
    kol(m, 'dress', -.05, .45, .011); genis_yen(m, 'dress', 'silver', r1=.19, drop=.3); y = h.J['hips'][1] + .12; m.add(k.belt(y, .05, 'silver', .022)); kemer_tokasi(m, y, 'silver', 'gem', .042)
    m.add(k.skirt(y, .02, 'dress', flare=.3, folds=11, fold=.03, seg=66, rows=10, off=.02, uv=.9, shape=1.6)); m.add(k.skirt(y - .01, .22, 'blue', flare=.34, folds=2, fold=0, seg=40, slit=[(90, 70), (-90, 70)], off=.036, shape=1.6, hem=lambda a: -.12 * np.cos(a) ** 8))
    # buz kristali yaka ve omuzlar
    for i, a in enumerate(np.radians(np.linspace(75, 285, 13))): c = np.array([np.sin(a) * .125, h.J['neck'][1] + .0, h.J['neck'][2] - .03 + np.cos(a) * .11]); l = .13 + .09 * (1 - np.cos(a)) / 2 + (.04 if i % 2 else 0); d = unit([np.sin(a) * .75, 1, np.cos(a) * .55]); m.add(gem(c + d * l * .4, .024, l * .75, 5, d, mat='ice', W='chest'))
    for (x, dy, l, t) in ((.0, .05, .13, .5), (.05, .03, .17, .9), (.1, .0, .13, 1.4), (.03, .035, .11, .2)):
        for z in ((-.035, .035) if x else (0,)): m.add(gem(h.J['armL'] + [x, .05 + dy, z], .026, l, 5, unit([np.sin(t), np.cos(t), z * 6]), mat='ice', W={'clavL': .5, 'armL': .5}), both=True)
    omuzluk(m, 'silver', 'ice', r=.092, layers=2, L=.16, tilt=15, trim_w=.006)
    a = np.linspace(0, TAU, 24, endpoint=False)
    for x in a[(np.cos(a) < .55)]: c = np.array([np.sin(x) * .16, h.J['neck'][1] - .05, h.J['neck'][2] - .03 + np.cos(x) * .11]); d = unit([np.sin(x), -.5, np.cos(x)]); m.add(tube([c - d * .04, c + d * .02 + [0, .012, 0], c + d * .075 + [0, -.02, 0]], [.026, .034, .008], n=5, seg=6, flat=.7, up=(0, 1, 0), mat='fur', W='chest', uv=.5))
    eller(m, 'skin', .2); cizme(m, 'blue', 'silver', .6, .01, heel=.03, uv=.5); cp = k.cape('blue', length=1.18, top=.34, bot=1., folds=7, drape=.22); m.add(cp, uv=.8); m.add(k.hem_trim(cp, .022, 'fur'), uv=.4); [m.bone(*b) for b in k.cape_bones]
    asa(m, 'R', 'shaft', 'silver', 'ice', 1.65, head='ice', gr=.09)
    return m


@sampiyon
def doruk():
    """Gök Mızrakçısı: kanatlı altın miğfer, tüylü pelerin, uzun mızrak."""
    h = Human(1, .78, .42, head=1.16, height=1.86, race=(1, .3, .5), details={'chin/chin-prominent-incr': .4, 'eyes/*-eye-scale-incr': .4}); m = Model('doruk', h); k = m.k
    m.mat('gold', 'gold', '#e2b04a'); m.mat('white', 'metal', '#e4dcc8'); m.mat('leather', 'leather', '#5a3a22'); m.mat('cloth', 'cloth', '#2a5a9a', '#4a8ac8', pattern=('damask', 16, .6)); m.mat('feather', 'fur', '#f0e8d4', scale=.6); m.mat('feather2', 'fur', '#d89a3a', scale=.6); m.mat('gem', 'gem', '#5ac0ff'); m.mat('glow', 'glow', '#ffe08a'); m.mat('hair', 'hair', '#4a2c1a', '#a8703a'); m.mat('sole', 'leather', '#2c1c12', wear=.08)
    yuz(m, '#a86e4a', '#8a4a3c', '#5a3626', '#6ac8ff', '#2c1a10', eye_emit=.25, brow_w=.009, brow_tilt=.006, lipk=.5, lidk=.5)
    m.add(k.dome(lambda a: 8 if abs(a) < 70 else -30, 'gold', 1.12, (60, 20), seg=36, thick=.02, bulge=lambda az, el: 1 + .05 * np.exp(-(((np.abs(az) + 180) % 360 - 180) / 16) ** 2) * (np.abs(az) < 60))); b = k.head_pt(np.linspace(-64, 64, 21), 19, 1.16); m.add(tube(b, .013, n=24, seg=7, mat='white', W='head')); m.add(gem(k.head_pt(0, 26, 1.2), .02, .034, mat='gem', W='head'))
    for s in (1, -1):
        m.add(prism([[0, .03], [.045, .02], [.05, -.05], [.02, -.12], [-.005, -.06]], -.006, .006, .003, mat='gold', W='head').rot('y', 90 - 28 * s if s > 0 else 90 + 28 * -s).move(k.head_pt(62 * s, -2, 1.1)))
        for i in range(5): p0 = k.head_pt(92 * s, 26 - i * 9, 1.12); L = .3 - i * .045; m.add(tube([p0, p0 + [.035 * s, L * .45, -L * .35], p0 + [.02 * s, L * (.95 - i * .13), -L * (.75 + .1 * i)]], [.018, .03, .003], n=8, seg=6, flat=.3, up=(s, 0, 0), mat='white' if i % 2 else 'feather', W='head', uv=.8))
    for i, e in enumerate(np.linspace(40, 170, 12)): p0 = k.head_pt(0, e, 1.15) if e <= 90 else k.head_pt(180, 180 - e, 1.15); d = unit(p0 - k.hc); L = .13 + .05 * np.sin(i / 11 * np.pi); m.add(tube([p0 - d * .01, p0 + d * L * .6 + [0, 0, -.03], p0 + d * L + [0, -.01, -.1]], [.018, .026, .004], n=6, seg=6, flat=.55, up=(1, 0, 0), mat='feather2', W='head', uv=.7))
    sac(m, [(a, 2, .2, .032, .1) for a in (-160, -130, 130, 160, 180)], seed=9)
    pantolon(m, 'leather'); kol(m, 'cloth', -.05, .5, .012); gogus_zirhi(m, 'white', 'gold', .03, 3, 'gold'); y = h.J['chest'][1] + .16; m.add(gem([0, y, on_z(m, y, 0, .034)], .03, .045, mat='gem', W='chest'))
    for s in (1, -1): [m.add(tube([[.03 * s, y - .01 * i, on_z(m, y, .03, .034)], [(.1 + .01 * i) * s, y + .035 - .03 * i, on_z(m, y + .03, .1, .036)], [(.17 - .01 * i) * s, y + .085 - .055 * i, on_z(m, y + .06, .15, .03)]], [.012, .014, .002], n=9, seg=6, flat=.5, mat='gold', W='chest')) for i in range(3)]
    y = h.J['hips'][1] + .07; m.add(k.belt(y, .075, 'leather', .022)); [m.add(k.belt(y + d, .014, 'gold', .031)) for d in (-.036, .036)]; kemer_tokasi(m, y, 'gold', 'gem', .05)
    m.add(k.skirt(y - .02, .62, 'leather', flare=.09, folds=0, fold=0, slit=[(0, 20), (180, 20)] + [(s * a, 4) for s in (1, -1) for a in (44, 70, 96, 122)], thick=.014, legw=.9, off=.03)); m.add(k.skirt(y - .02, .76, 'gold', flare=.08, folds=0, fold=0, slit=[(0, 24), (180, 24)] + [(s * a, 5) for s in (1, -1) for a in (57, 83, 109)], thick=.012, legw=.9, off=.04)); m.add(k.skirt(y - .02, .4, 'cloth', flare=.1, folds=6, fold=.01, slit=[(90, 68), (-90, 68)], legw=.6, off=.03))
    omuzluk(m, 'gold', 'white', r=.13, layers=3, L=.24, tilt=20, gemm='gem'); kolluk(m, 'white', 'gold', .25, .95, .016, .014); eller(m, 'leather'); cizme(m, 'white', 'gold', .22, .016, knee=('gold', 'white'), cap='gold')
    for i in range(3):  # tüy pelerin
        pass
    cp = k.cape('cloth', length=1.0, top=.36, bot=.7, folds=4); m.add(cp, uv=.7); [m.bone(*b) for b in k.cape_bones]; P = cp.surf
    for r, (row, n_, L) in enumerate(((1, 9, .2), (3, 10, .2), (5, 11, .22), (7, 12, .24), (9, 13, .22))):
        for u in np.linspace(.03, .97, n_): c = P[row, int(u * 20)]; q = tube([c + [0, .02, -.022], c + [0, -L * .5, -.045], c + [0, -L, -.03]], [.02, .036, .006], n=5, seg=6, flat=.25, up=(0, 0, 1), mat='feather' if r % 2 == 0 else 'feather2', uv=.5); t = np.clip((P[0, :, 1].max() - q.V[:, 1]) / 1., 0, 1) * 3; q.W = {'chest': np.clip(1 - t, 0, 1), 'cape1': np.clip(1 - abs(t - 1), 0, 1), 'cape2': np.clip(1 - abs(t - 2), 0, 1), 'cape3': np.clip(t - 2, 0, 1)}; m.add(q)
    S = [tube([[0, 0, -.75], [0, 0, 1.1]], .017, n=6, seg=9, mat='leather')] + [tube([[0, 0, z - .02], [0, 0, z + .02]], .026, n=2, seg=10, mat='gold') for z in (-.72, -.16, .16, .7, 1.06)] + [tube([[0, 0, -.74], [0, 0, -.92]], [.026, .002], n=3, seg=7, mat='gold')]
    q = blade([[0, .52], [.05, .34], [.075, .16], [.05, .06], [.022, 0], [-.022, 0], [-.05, .06], [-.075, .16], [-.05, .34]], .014, 1.7, .1, mat='white'); q.V = np.c_[q.V[:, 2], q.V[:, 0], q.V[:, 1] + 1.08]; fix(q); S += [q, gem([0, 0, 1.14], .032, .05, ax=(0, 0, 1), mat='gem')]
    for s in (1, -1): S += [tube([[0, 0, 1.03], [0, s * .08, 1.06], [0, s * .13, 1.16], [0, s * .1, 1.28]], [.016, .02, .014, .001], n=10, seg=7, mat='gold'), tube([[0, s * .015, 1.2], [0, s * .02, 1.45]], [.006, .002], n=4, seg=5, mat='glow')]
    [yere(m, p, 'R') for p in S]; return m


@sampiyon
def vera():
    """Kan Dansçısı: kızıl atkuyruğu, şeritli etek, çift hançer."""
    h = Human(0, .65, .38, head=1.19, height=1.75, details={'eyes/*-eye-scale-incr': .9, 'eyes/*-eye-corner2-up': 1., 'chin/chin-triangle': .5, 'cheek/*-cheek-bones-incr': .5}); m = Model('vera', h); k = m.k
    m.mat('red', 'leather', '#8a1428'); m.mat('dark', 'leather', '#241418'); m.mat('cloth', 'cloth', '#b01c38', '#3a0814', pattern=('grad', .8, .25)); m.mat('steel', 'metal', '#c8b8bc'); m.mat('gold', 'gold', '#d89a50'); m.mat('glow', 'glow', '#ff3048'); m.mat('gem', 'gem', '#ff2040'); m.mat('hair', 'hair', '#7a0c1c', '#ff4a50'); m.mat('sole', 'leather', '#140a0c', wear=.08)
    yuz(m, '#e8bca4', '#b01830', '#5a1420', '#ff4050', '#5a0c18', eye_emit=.5, brow_tilt=.009, brow_w=.0062)
    sac_kubbe(m, face=(62, 42)); c = k.head_pt(180, 52, 1.12); m.add(tube([c + [0, -.02, .015], c + [0, .012, -.03]], .036, n=2, seg=12, mat='gold', W='head'))
    rng = np.random.default_rng(3)
    for i in range(11):  # atkuyruğu
        a = i * TAU / 11; o = np.array([np.cos(a), np.sin(a), 0]) * .026; q = tube([c + o * .5, c + o + [0, .05, -.09], c + o * 2.4 + [0, -.06, -.19], c + o * 2.8 + [.02 * np.cos(a * 2), -.36, -.23], c + o * 1.6 + [.05 * np.cos(a * 3), -.62 - .12 * rng.random(), -.17]], [.02, .034, .036, .03, .003], n=15, seg=6, flat=.6, mat='hair', uv=.8); t = np.clip((c[1] - q.V[:, 1]) / .6, 0, 1) * 2; q.W = {'head': np.clip(1 - t, 0, 1), 'tail1': np.clip(1 - abs(t - 1), 0, 1), 'tail2': np.clip(t - 1, 0, 1)}; m.add(q)
    m.bone('tail1', 'head', c + [0, -.05, -.17]); m.bone('tail2', 'tail1', c + [0, -.32, -.22])
    for s in (1, -1): m.add(k.lock(36 * s, 64, [k.head_pt(54 * s, 30, 1.08), k.head_pt(66 * s, -10, 1.1), k.head_pt(60 * s, -34, 1.1) + [0, -.06, .02]], .024, n=9, uv=.8)); m.add(k.lock(10 * s, 70, [k.head_pt(22 * s, 46, 1.08), k.head_pt(38 * s, 22, 1.11)], .025, n=7, uv=.8))
    b = k.head_pt(np.linspace(-90, 90, 21), 38 - 9 * np.cos(np.linspace(-np.pi / 2, np.pi / 2, 21)), 1.09); m.add(tube(b, .006, n=26, seg=6, mat='gold', W='head')); m.add(gem(k.head_pt(0, 27, 1.11), .011, .024, mat='gem', W='head'))
    govde(m, 'dark', .008, y0=h.J['hips'][1] - .04, x=.22, neck=(h.J['neck'][1] - .06, .4)); kol(m, 'dark', .35, .6, .007); pantolon(m, 'dark'); m.body(['armL', 'clavL', 'chest', 'armR', 'clavR'], [k.at('armL', .5), k.at('armR', .5), ((0, h.J['neck'][1] - .12, 0), (0, -1, 0))], 'skin', .35, .7)
    m.add(k.shell(['chest', 'spine', 'hips', 'clavL', 'clavR', 'armL', 'armR'], [((0, h.J['hips'][1] + .06, 0), (0, -1, 0)), ((0, h.J['chest'][1] + .17, 0), unit([0, 1, .4])), ((.165, 0, 0), (1, 0, 0)), ((-.165, 0, 0), (-1, 0, 0))], .018, 'red', smooth_it=5, src='helper-tights')); [m.add(k.shell(['chest', 'spine', 'hips', 'clavL', 'clavR', 'armL', 'armR'], [((0, y0 - .008, 0), unit([0, -1, -.4 * q])), ((0, y0 + .008, 0), unit([0, 1, .4 * q])), ((.165, 0, 0), (1, 0, 0)), ((-.165, 0, 0), (-1, 0, 0))], .025, 'gold', smooth_it=5, src='helper-tights')) for y0, q in ((h.J['chest'][1] + .165, 1), (h.J['spine'][1] - .02, 0))]
    for i in range(4): y = h.J['spine'][1] + .02 + i * .045; [m.add(tube([[-.022 * s, y, on_z(m, y, 0, .021)], [.022 * s, y + .03, on_z(m, y + .03, 0, .021)]], .004, n=4, seg=5, mat='gold', W='spine')) for s in (1, -1)]
    y = h.J['chest'][1] + .15; m.add(gem([0, y, on_z(m, y, 0, .026)], .018, .032, mat='gem', W='chest')); y = h.J['hips'][1] + .06; m.add(k.belt(y, .05, 'dark', .02, tilt=.1)); m.add(k.belt(y + .03, .012, 'gold', .028, tilt=.1)); kemer_tokasi(m, y, 'gold', 'gem', .038)
    m.add(k.skirt(y, .22, 'cloth', flare=.2, folds=9, fold=.018, seg=60, slit=[(0, 62), (110, 10), (-110, 10), (180, 8)], legw=.8, off=.022, hem=lambda a: .18 * np.cos(a) - .05 * np.abs(np.sin(a * 7)))); m.add(k.skirt(y, .72, 'red', flare=.08, folds=0, fold=0, slit=[(0, 30), (180, 80)], thick=.012, legw=.9, off=.03, hem=lambda a: .1 * np.cos(a)))
    omuzluk(m, 'red', 'gold', r=.1, layers=3, L=.18, tilt=17, spikes=2, spike_mat='steel', trim_w=.006); kolluk(m, 'red', 'gold', .15, .95, .011, .01, fin=2); eller(m, 'dark'); cizme(m, 'red', 'gold', -.02, .010, .012, heel=.04, knee=('dark', 'gold'))
    k.cape('x', length=.7); [m.bone(*b) for b in k.cape_bones]
    for s, L in ((1, .8), (-1, .72)): c = np.array([.09 * s, h.J['hips'][1] + .09, -.12]); q = sheet([[c + [x * (.035 + .05 * t) + .05 * s * t, -L * t, -.02 - .12 * t + .015 * np.sin(x * 4 + t * 8)] for x in np.linspace(-1, 1, 6)] for t in np.linspace(0, 1, 10)], .008, mat='cloth'); t = np.clip((c[1] - q.V[:, 1]) / L, 0, 1); q.W = {'hips': 1 - t * .5, 'thigh' + ('L' if s > 0 else 'R'): t * .5}; m.add(q)
    for S in S2:  # hançerler
        b = blade([[0, .5], [.028, .38], [.05, .22], [.034, .1], [.042, .03], [.018, 0], [-.018, 0], [-.026, .1], [-.018, .26], [-.01, .4]], .010, 1.5, .12, mat='steel'); b.V = np.c_[b.V[:, 2], b.V[:, 0], b.V[:, 1] + .09]; fix(b)
        [yere(m, p, S) for p in (b, tube([[0, .012, .13], [0, .02, .3], [0, .005, .46]], [.004, .006, .001], n=7, seg=5, mat='glow').scale([4, 1, 1]), tube([[0, 0, -.09], [0, 0, .07]], .014, n=5, seg=8, mat='dark'), tube([[0, -.06, .11], [0, -.03, .075], [0, .03, .075], [0, .065, .115]], [.003, .014, .014, .003], n=10, seg=7, mat='gold'), gem([0, 0, -.105], .018, .028, ax=(0, 0, 1), mat='gem'))]
    return m


if __name__ == '__main__':
    args = [a for a in sys.argv[1:] if not a.startswith('-')]; draft = '--taslak' in sys.argv
    for n in args or A:
        pisir.reset(); m = A[n](); m.run(os.path.join(OUT, n + '.glb'), 1024 if draft else 2048, 4 if draft else 8)
