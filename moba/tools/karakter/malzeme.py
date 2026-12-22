"""Pişirilecek prosedürel malzemeler. Her malzeme renk / metal / pürüz / ışıma / normal çıktısı verir."""
import os
import bpy
from insan import MH


def rgb(h, k=1.):
    if not isinstance(h, str): return (*h[:3], 1)
    h = h.lstrip('#'); c = [int(h[i:i + 2], 16) / 255 for i in (0, 2, 4)]
    return (*[min(1, (x / 12.92 if x <= .04045 else ((x + .055) / 1.055) ** 2.4) * k) for x in c], 1)


class N:
    def __init__(self, mat):
        mat.use_nodes = True; self.t = mat.node_tree; self.t.nodes.clear()

    def n(self, kind, inp=None, **props):
        o = self.t.nodes.new('ShaderNode' + kind)
        for k, v in props.items(): setattr(o, k, v)
        for k, v in (inp or {}).items(): self.set(o.inputs[k], v)
        return o

    def set(self, s, v):
        if hasattr(v, 'is_output') and v.is_output: self.t.links.new(v, s)
        elif hasattr(v, 'outputs'): self.t.links.new(v.outputs[0], s)
        else: s.default_value = v

    def math(self, op, a, b=0., clamp=False):
        o = self.n('Math', {0: a, 1: b}, operation=op); o.use_clamp = clamp; return o.outputs[0]

    def mix(self, f, a, b, mode='MIX'):
        o = self.n('Mix', data_type='RGBA', blend_type=mode); self.set(o.inputs['Factor'], f)
        ia, ib = [s for s in o.inputs if s.name == 'A' and s.type == 'RGBA'][0], [s for s in o.inputs if s.name == 'B' and s.type == 'RGBA'][0]
        self.set(ia, a); self.set(ib, b); return [s for s in o.outputs if s.type == 'RGBA'][0]

    def ramp(self, v, lo, hi, a=0., b=1.):
        return self.n('MapRange', {'Value': v, 'From Min': lo, 'From Max': hi, 'To Min': a, 'To Max': b}).outputs[0]

    def noise(self, vec, scale, detail=3., rough=.55, dist=0.):
        return self.n('TexNoise', {'Vector': vec, 'Scale': scale, 'Detail': detail, 'Roughness': rough, 'Distortion': dist}).outputs[0]

    def vmul(self, v, s): return self.n('VectorMath', {0: v, 1: s}, operation='MULTIPLY').outputs[0]


KINDS = {  # metal, pürüz, aşınma, kir
    'metal': (1., .34, .55, .75), 'gold': (1., .26, .5, .8), 'cloth': (0., .86, .22, .75), 'leather': (0., .58, .4, .8),
    'skin': (0., .52, 0., .45), 'hair': (0., .42, .08, .85), 'wood': (0., .65, .4, .8), 'fur': (0., .9, .3, .8), 'gem': (0., .12, .4, .3),
    'glow': (0., .35, 0., 0.), 'stone': (0., .85, .5, .85), 'horn': (0., .45, .4, .7), 'eye': (0., .08, 0., 0.), 'scale': (.15, .42, .5, .85), 'flat': (0., .6, 0., .5),
}


def make(name, kind, color, color2=None, emit=0., emit_color=None, scale=1., pattern=None, height=1.8, rough=None, wear=None, metal=None, **o):
    m = bpy.data.materials.new(name); N_ = N(m); n = N_
    met, ro, we, di = KINDS[kind]; ro = ro if rough is None else rough; we = we if wear is None else wear; met = met if metal is None else metal
    geo = n.n('NewGeometry'); pos = geo.outputs['Position']; st = n.n('Attribute', attribute_name='st').outputs['Vector']
    C = n.n('RGB'); C.outputs[0].default_value = rgb(color); col = C.outputs[0]; c2 = rgb(color2) if color2 else None
    h = None; em = None; R = ro; M = met
    big = n.noise(pos, 7 * scale, 3)
    if kind in ('metal', 'gold'):
        scr = n.noise(n.vmul(pos, (1, .12, 1)), 140 * scale, 2); ham = n.n('TexVoronoi', {'Vector': pos, 'Scale': 26 * scale}, feature='SMOOTH_F1').outputs[0]
        h = n.math('ADD', n.math('MULTIPLY', ham, .35 if kind == 'metal' else .15), n.math('MULTIPLY', scr, .12))
        R = n.math('ADD', ro - .1, n.math('MULTIPLY', n.noise(pos, 16, 4), .28)); col = n.mix(n.ramp(big, .35, .7), n.mix(1., col, (.62, .62, .7, 1), 'MULTIPLY'), col)
    elif kind == 'cloth':
        w1 = n.n('TexWave', {'Vector': pos, 'Scale': 60 * scale, 'Distortion': .6}, bands_direction='Y').outputs[1]; w2 = n.n('TexWave', {'Vector': pos, 'Scale': 60 * scale, 'Distortion': .6}, bands_direction='DIAGONAL').outputs[1]
        h = n.math('ADD', n.math('MULTIPLY', n.math('MULTIPLY', w1, w2), .35), n.math('MULTIPLY', n.noise(pos, 14, 3), .8)); col = n.mix(n.ramp(big, .3, .7, 0, .5), col, n.mix(1., col, (.55, .5, .62, 1), 'MULTIPLY'))
    elif kind == 'leather':
        v = n.n('TexVoronoi', {'Vector': pos, 'Scale': 90 * scale}).outputs[0]; h = n.math('ADD', n.math('MULTIPLY', v, .5), n.math('MULTIPLY', n.noise(pos, 18, 4), .7))
        col = n.mix(n.ramp(n.noise(pos, 11, 5), .35, .7), n.mix(1., col, (.6, .52, .5, 1), 'MULTIPLY'), col)
    elif kind == 'hair':
        s = n.noise(n.vmul(st, (11 * scale, .55, 1)), 1.6, 2, .6); sx = n.n('SeparateXYZ', {0: st}).outputs[1]
        h = n.math('MULTIPLY', s, 2.6); dk = n.mix(1., col, (.38, .32, .36, 1), 'MULTIPLY'); lt = c2 or n.mix(.45, col, (1, .95, .85, 1))
        col = n.mix(n.ramp(s, .3, .55), dk, col); col = n.mix(n.math('MULTIPLY', n.ramp(s, .5, .75), n.ramp(sx, .15, .8, .35, 1.)), col, lt)
    elif kind == 'wood':
        s = n.noise(n.vmul(st, (6, 1.2, 1)), 4, 4, .7, 1.); h = n.math('MULTIPLY', s, 2.); col = n.mix(n.ramp(s, .3, .7), n.mix(1., col, (.4, .34, .3, 1), 'MULTIPLY'), col)
    elif kind == 'fur':
        s = n.noise(n.vmul(pos, (1, .16, .4)), 85 * scale, 3, .6, .3); h = n.math('MULTIPLY', s, 4.); col = n.mix(n.ramp(s, .3, .7), n.mix(1., col, (.55, .5, .52, 1), 'MULTIPLY'), n.mix(.16, col, (1, .95, .85, 1)))
    elif kind == 'stone':
        v = n.n('TexVoronoi', {'Vector': pos, 'Scale': 9 * scale}, feature='DISTANCE_TO_EDGE').outputs[0]; cr = n.ramp(v, 0, .05); s = n.noise(pos, 24 * scale, 6, .65)
        h = n.math('ADD', n.math('MULTIPLY', cr, 1.4), n.math('MULTIPLY', s, 1.8)); col = n.mix(n.ramp(s, .3, .7), n.mix(1., col, (.55, .52, .55, 1), 'MULTIPLY'), col)
        if emit: em = n.math('MULTIPLY', n.math('SUBTRACT', 1., cr), n.ramp(n.noise(pos, 3, 2), .35, .6))
        if 'moss' in o: mz = n.n('SeparateXYZ', {0: geo.outputs['Normal']}).outputs[2]; mf = n.math('MULTIPLY', n.ramp(mz, .25, .8), n.ramp(n.noise(pos, 5, 5), .47, .6)); col = n.mix(mf, col, n.mix(n.ramp(n.noise(pos, 60, 3), .3, .7), n.mix(1., rgb(o['moss']), (.45, .5, .4, 1), 'MULTIPLY'), n.mix(1., rgb(o['moss']), (.8, .8, .75, 1), 'MULTIPLY')))
    elif kind == 'horn':
        sx = n.n('SeparateXYZ', {0: st}).outputs[1]; s = n.noise(n.vmul(st, (1, 26, 1)), 1, 3); h = n.math('MULTIPLY', s, 3.); col = n.mix(n.ramp(sx, .1, .95), n.mix(n.ramp(s, .4, .6, 0, .4), col, (.05, .03, .02, 1)), c2 or n.mix(.4, col, (1, .95, .85, 1)))
    elif kind == 'scale':
        sv = n.vmul(pos, (1, .75, .8)); v = n.n('TexVoronoi', {'Vector': sv, 'Scale': 46 * scale}); e = n.n('TexVoronoi', {'Vector': sv, 'Scale': 46 * scale}, feature='DISTANCE_TO_EDGE').outputs[0]; d = n.ramp(e, .0, .28)
        rv = n.n('SeparateXYZ', {0: v.outputs[1]}).outputs[0]; h = n.math('MULTIPLY', d, 2.4); lt = n.mix(n.math('MULTIPLY', rv, .5), col, c2 or n.mix(.3, col, (1, 1, 1, 1))); col = n.mix(n.ramp(d, 0, .55), n.mix(1., col, (.25, .22, .3, 1), 'MULTIPLY'), n.mix(n.ramp(big, .35, .65, 0, .6), lt, n.mix(1., col, (.6, .5, .55, 1), 'MULTIPLY')))
    elif kind == 'gem':  # yüzey yönüne göre ışıldayan fasetler + içten parlama
        fn = geo.outputs['Normal']; f1 = n.n('VectorMath', {0: fn, 1: (.45, -.5, .74)}, operation='DOT_PRODUCT').outputs['Value']; f2 = n.n('VectorMath', {0: fn, 1: (-.7, -.6, -.2)}, operation='DOT_PRODUCT').outputs['Value']
        s = n.math('ADD', n.math('MULTIPLY', n.ramp(f1, -.6, 1.), .75), n.math('MULTIPLY', n.noise(pos, 5, 2), .25)); col = n.mix(s, n.mix(1., col, (.28, .26, .5, 1), 'MULTIPLY'), n.mix(.22, col, (1, 1, 1, 1))); col = n.mix(n.ramp(f2, .6, .95, 0, .5), col, (1, 1, 1, 1)); em = n.ramp(s, .1, .95, .3, .85)
    elif kind == 'glow': em = .8
    elif kind == 'eye':
        L = n.n('Attribute', attribute_name='eye').outputs['Vector']; xy = n.n('SeparateXYZ', {0: L}); r = n.math('SQRT', n.math('ADD', n.math('POWER', xy.outputs[0], 2.), n.math('POWER', xy.outputs[1], 2.)))
        iris = n.mix(n.ramp(xy.outputs[1], -.3, .3), n.mix(.35, col, (1, 1, 1, 1)), n.mix(1., col, (.35, .35, .4, 1), 'MULTIPLY')); iris = n.mix(n.ramp(r, .5, .64), iris, (.02, .015, .02, 1)); iris = n.mix(n.ramp(r, .29, .25), iris, (.004, .004, .006, 1))
        hx = n.n('VectorMath', {0: L, 1: (.2, .26, .94)}, operation='DISTANCE').outputs['Value']; iris = n.mix(n.ramp(hx, .2, .16), iris, (1, 1, 1, 1))
        col = n.mix(n.ramp(r, .62, .67), iris, n.mix(n.ramp(xy.outputs[1], .1, .6), (.82, .82, .84, 1), (.3, .28, .33, 1)))
        if emit: em = n.math('MULTIPLY', n.ramp(r, .66, .5), 1.)
    elif kind == 'skin':
        uv = n.n('Attribute', attribute_name='mhuv').outputs['Vector']; por = n.noise(pos, 260, 2); h = n.math('ADD', n.math('MULTIPLY', por, .1), n.math('MULTIPLY', n.noise(pos, 30, 3), .12))
        base = col; warm = n.mix(1., col, (1., .62, .55, 1), 'MULTIPLY'); col = n.mix(n.ramp(big, .35, .7, 0, .28), col, warm)

        def mask(f):
            im = bpy.data.images.load(os.path.join(MH, 'textures', f), check_existing=True); im.colorspace_settings.name = 'Non-Color'; t = n.n('TexImage', {'Vector': uv}, image=im, extension='CLIP'); return t.outputs[0]
        if 'lips' in o: col = n.mix(n.math('MULTIPLY', n.ramp(mask('mpfb_lips.jpg'), .25, .75), o.get('lipk', .8)), col, rgb(o['lips']))
        if 'lids' in o: col = n.mix(n.math('MULTIPLY', n.ramp(mask('mpfb_eyelids.jpg'), .15, .8), o.get('lidk', .75)), col, rgb(o['lids']))
        for c, rad, tint, k in o.get('spots', []):  # (merkez glTF, yarıçap, renk, güç) — allık vb.
            d = n.n('VectorMath', {0: pos, 1: (c[0], -c[2], c[1])}, operation='DISTANCE').outputs['Value']; col = n.mix(n.math('MULTIPLY', n.ramp(d, rad, rad * .2), k), col, n.mix(1., base, rgb(tint), 'MULTIPLY'))
    if c2 and kind in ('cloth', 'leather', 'metal', 'gold', 'flat'):  # desen
        sep = n.n('SeparateXYZ', {0: pos}); y = sep.outputs[2]
        if pattern and pattern[0] == 'grad': f = n.ramp(y, pattern[1], pattern[2])
        elif pattern and pattern[0] == 'stripes': f = n.ramp(n.math('SINE', n.math('MULTIPLY', y, pattern[1])), .55, .65)
        elif pattern and pattern[0] == 'damask':
            v = n.n('TexVoronoi', {'Vector': pos, 'Scale': pattern[1]}, distance='CHEBYCHEV').outputs[0]; f = n.math('MULTIPLY', n.ramp(n.math('SINE', n.math('MULTIPLY', v, 24.)), .3, .5), pattern[2])
        else: f = n.ramp(n.noise(pos, 5, 4), .5, .62)
        col = n.mix(f, col, c2)
    bv = n.n('Bevel', {'Radius': o.get('bevel', .009)}, samples=4)
    ao = n.n('AmbientOcclusion', {'Distance': .16}, samples=12, only_local=False).outputs['AO']
    aos = n.n('AmbientOcclusion', {'Distance': .035}, samples=8).outputs['AO']
    if we:
        dt = n.n('VectorMath', {0: bv.outputs[0], 1: geo.outputs['Normal']}, operation='DOT_PRODUCT').outputs['Value']
        e = n.math('MULTIPLY', n.ramp(dt, .985, .86), n.ramp(aos, .6, .9)); e = n.math('MULTIPLY', e, n.ramp(n.noise(pos, 30, 4), .28, .55, .35, 1.)); e = n.math('MULTIPLY', e, we)
        col = n.mix(e, col, n.mix(.62, n.mix(1., col, (1.9, 1.85, 1.75, 1), 'MULTIPLY'), (1, .97, .9, 1)))
        if met: R = n.math('SUBTRACT', R, n.math('MULTIPLY', e, .15))
    if di:  # girinti kirlenmesi (soğuk/sıcak ton kayması)
        a = n.math('MULTIPLY', n.ramp(ao, .15, .95), n.ramp(aos, .1, .85, .45, 1.)); col = n.mix(n.math('MULTIPLY', n.math('SUBTRACT', 1., a), di), col, n.mix(1., col, (.62, .3, .3, 1) if kind == 'skin' else (.16, .13, .22, 1), 'MULTIPLY'))
    # boyama: yukarıdan ışık + aşağı koyulaşma
    z = n.n('SeparateXYZ', {0: pos}).outputs[2]; nz = n.n('SeparateXYZ', {0: geo.outputs['Normal']}).outputs[2]
    g = n.math('MULTIPLY', n.ramp(z, 0, height * .8, .74, 1.06), n.ramp(nz, -.8, .9, .84, 1.1)); cg = n.n('CombineColor', {0: g, 1: g, 2: g})
    if kind not in ('glow', 'eye'): col = n.mix(1., col, cg, 'MULTIPLY')
    bs = n.n('BsdfDiffuse')
    if h is not None: bs.inputs['Normal'].default_value; n.set(bs.inputs['Normal'], n.n('Bump', {'Height': h, 'Strength': o.get('bump', .35), 'Distance': .004, 'Normal': bv.outputs[0]}))
    else: n.set(bs.inputs['Normal'], bv.outputs[0])
    E = lambda c: n.n('Emission', {0: c})
    if em is not None or emit:
        ec = rgb(emit_color) if emit_color else col; f = n.math('MULTIPLY', em if em is not None else 1., min(1., emit or (1. if kind == 'glow' else .5)), True); ecol = n.mix(f, (0, 0, 0, 1), ec)
        if kind in ('glow', 'gem'): col = n.mix(.65, col, (0, 0, 0, 1))
    else: ecol = (0, 0, 0, 1)
    outs = {'color': E(col), 'orm': E(n.n('CombineColor', {0: 1., 1: R, 2: M})), 'emit': E(ecol), 'normal': bs}
    out = n.n('OutputMaterial'); m['_'] = 1; tgt = n.n('TexImage'); n.t.nodes.active = tgt
    return m, outs, out, tgt
