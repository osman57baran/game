"""Döşenebilir zemin dokuları (numpy/PIL). Işık yönü dokuya işlenir."""
import os, sys
import numpy as np
from PIL import Image, ImageDraw, ImageFilter
OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '../../public/textures'); os.makedirs(OUT, exist_ok=True); N = 512; rng = np.random.default_rng(4)


def noise(beta, lo=1, hi=999):
    f = np.fft.fftfreq(N) * N; k = np.hypot(*np.meshgrid(f, f)); k[0, 0] = 1; s = k ** -beta; s[(k < lo) | (k > hi)] = 0; a = np.fft.ifft2(np.fft.fft2(rng.normal(size=(N, N))) * s).real; a -= a.min(); return a / a.max()
def light(h, k): gx = np.roll(h, -1, 1) - np.roll(h, 1, 1); gy = np.roll(h, -1, 0) - np.roll(h, 1, 0); return np.clip(1 + k * (gx * .6 + gy * .8), .45, 1.7)
def col(*c): return np.array([int(c[0][i:i + 2], 16) for i in (1, 3, 5)]) / 255
def mix(a, b, t): t = np.asarray(t)[..., None] if np.ndim(t) == 2 else t; return a * (1 - t) + b * t
def voronoi(n, seed, jit=.8):
    r = np.random.default_rng(seed); g = int(np.sqrt(n)); P = (np.stack(np.meshgrid(np.arange(g), np.arange(g)), -1).reshape(-1, 2) + .5 + (r.random((g * g, 2)) - .5) * jit) * N / g; P[(np.arange(g * g) // g) % 2 == 1, 0] += N / g / 2; Y, X = np.mgrid[:N, :N]; d1 = np.full((N, N), 1e9); d2 = d1.copy(); idx = np.zeros((N, N), int)
    for i, (px, py) in enumerate(P):
        dx = np.abs(X - px % N); dx = np.minimum(dx, N - dx); dy = np.abs(Y - py % N); dy = np.minimum(dy, N - dy); d = np.sqrt(dx ** 2 + dy ** 2) + 0; m = d < d1; d2 = np.where(m, d1, np.minimum(d2, d)); idx = np.where(m, i, idx); d1 = np.where(m, d, d1)
    return d1, d2, idx
def save(a, h, name): im = Image.fromarray((np.clip(np.dstack([a, h]), 0, 1) * 255).astype(np.uint8), 'RGBA'); im.save(os.path.join(OUT, name + '.webp'), quality=88, method=6, exact=True); print(name)
def strokes(base, n, c0, c1, l, w, ang=(-2.2, -.9), blur=0):
    """Kenarlardan taşan fırça darbeleri (2× çizilip küçültülür)."""
    im = Image.fromarray((np.clip(base, 0, 1) * 255).astype(np.uint8)).resize((N * 2, N * 2)); d = ImageDraw.Draw(im)
    for i in range(n):
        x, y = rng.random(2) * N * 2; L = rng.uniform(*l) * 2; a = rng.uniform(*ang); t = rng.random() * (.45 + .55 * i / n); c = tuple(int(v * 255) for v in np.clip(mix(c0, c1, t) * rng.uniform(.9, 1.1), 0, 1)); ww = rng.uniform(*w) * 2; dx, dy = np.cos(a), np.sin(a); b = rng.uniform(-.35, .35)
        P = [(-dy * ww / 2, dx * ww / 2), (dx * L * .5 + b * -dy * L * .4 - dy * ww * .35, dy * L * .5 + b * dx * L * .4 + dx * ww * .35), (dx * L, dy * L), (dx * L * .5 + b * -dy * L * .4 + dy * ww * .35, dy * L * .5 + b * dx * L * .4 - dx * ww * .35), (dy * ww / 2, -dx * ww / 2)]
        for ox in (-2 * N, 0, 2 * N):
            for oy in (-2 * N, 0, 2 * N):
                if -80 < x + ox < 2 * N + 80 and -80 < y + oy < 2 * N + 80: d.polygon([(x + ox + p, y + oy + q) for p, q in P], fill=c)
    return np.asarray(im.resize((N, N), Image.LANCZOS)) / 255


n1, n2 = noise(1.2, 2), noise(1.6, 1, 40)
g = mix(col('#2c5426'), col('#44742e'), n1); g = strokes(g, 9000, col('#2a5222'), col('#7cae44'), (9, 26), (2, 4.5)); g *= (.86 + .28 * n2)[..., None]; save(g, .35 + .4 * n1, 'cimen')
n1, n2, n3 = noise(1.3, 2), noise(.8, 12), noise(1.7, 1, 20); h = n1 * .7 + n2 * .3; d1, d2, ix = voronoi(400, 3, 1.); keep = np.random.default_rng(1).random(500)[ix]; r = np.where(keep < .2, 3 + keep * 26, 0); peb = np.clip(1 - d1 / np.maximum(r, .1), 0, 1) ** .5 * (r > 0); h2 = h * .5 + peb * .5
a = mix(col('#7a5c3c'), col('#b8945e'), h); a = mix(a, mix(col('#6e604c'), col('#a8967a'), keep / .3 % 1), np.clip(peb * 4, 0, 1)); a *= (light(h2, 3.2) * (.86 + .28 * n3))[..., None]; save(a, h2, 'toprak')
d1, d2, ix = voronoi(64, 8, .55); e = d2 - d1; st = np.clip((e - 3) / 9, 0, 1); rr = np.random.default_rng(2).random(200)[ix]; n1 = noise(1.1, 4); h = st ** .6 * (.72 + .28 * rr) + n1 * .16; a = mix(col('#8a8a92'), col('#c0bcb4'), rr * .7 + n1 * .3); a = mix(col('#3e4438'), a, st); a *= light(h, 2.6)[..., None]; save(a, h * .85, 'tas')
n1, n2 = noise(1.1, 2), noise(1.5, 1, 30); g = mix(col('#1c3420'), col('#33502a'), n1); g = strokes(g, 2600, col('#223c20'), col('#5a7a34'), (8, 20), (3, 6), (-3.1, 3.1)); g = strokes(g, 420, col('#6a4a26'), col('#a87838'), (8, 15), (4, 7), (-3.1, 3.1)); g *= (.8 + .4 * n2)[..., None]; save(g, n1, 'orman')
