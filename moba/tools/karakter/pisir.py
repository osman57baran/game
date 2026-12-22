"""Parçaları tek ağda birleştirir, UV açar, dokuları pişirir ve GLB yazar."""
import io, json, os, struct, time
import numpy as np
import bpy
from PIL import Image
from parca import Part, Kit
import malzeme

b2 = lambda V: np.c_[V[:, 0], -V[:, 2], V[:, 1]]      # glTF → Blender
g2 = lambda V: np.c_[V[:, 0], V[:, 2], -V[:, 1]]      # Blender → glTF


def reset():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    sc = bpy.context.scene; sc.render.engine = 'CYCLES'; sc.cycles.device = 'CPU'; sc.render.bake.margin = 6
    return sc


def decimate(p, ratio, names, sym=False):
    """Ağırlık ve öznitelikleri koruyarak sadeleştir."""
    me = bpy.data.meshes.new('d'); me.from_pydata(p.V.tolist(), [], p.F); o = bpy.data.objects.new('d', me); bpy.context.scene.collection.objects.link(o)
    for k in names:
        g = o.vertex_groups.new(name=k); w = p.W.get(k)
        if w is not None:
            for i in np.where(np.asarray(w) > .004)[0]: g.add([int(i)], float(w[i]), 'REPLACE')
    if p.uv0 is not None: me.attributes.new('uv0', 'FLOAT_VECTOR', 'POINT').data.foreach_set('vector', np.c_[p.uv0, np.zeros(len(p.uv0))].ravel())
    if p.st is not None: me.attributes.new('st0', 'FLOAT_VECTOR', 'POINT').data.foreach_set('vector', np.c_[p.st, np.zeros(len(p.st))].ravel())
    m = o.modifiers.new('x', 'DECIMATE'); m.ratio = ratio; m.use_symmetry = sym; m.symmetry_axis = 'X'
    e = o.evaluated_get(bpy.context.evaluated_depsgraph_get()); q = e.to_mesh(); W = {k: np.zeros(len(q.vertices)) for k in names}
    for i, v in enumerate(q.vertices):
        for g in v.groups: W[names[g.group]][i] = g.weight
    r = p.copy(V=np.array([v.co[:] for v in q.vertices]), F=[list(f.vertices) for f in q.polygons], W=W)
    if p.uv0 is not None: r.uv0 = np.array([d.vector[:2] for d in q.attributes['uv0'].data])
    if p.st is not None: r.st = np.array([d.vector[:2] for d in q.attributes['st0'].data])
    bpy.data.objects.remove(o); return r


class Model:
    def __init__(self, name, human=None, joints=None, parents=None):
        """human yoksa joints={kemik:(x,y,z)}, parents={kemik:ebeveyn} ile serbest iskelet."""
        self.name, self.h, self.parts, self.mats = name, human, [], {}
        self.bones = []  # (ad, ebeveyn, konum, R)
        if human:
            from insan import BONES
            self.bones = [(n, p, human.J[n], human.R[n]) for n, p, _ in BONES]
            for S, sg in (('L', 1), ('R', -1)):  # avuç içi silah yuvası
                c = human.J['hand' + S] + (human.knuckle[S] - human.J['hand' + S]) * .92 + human.R['hand' + S] @ np.array([0, -.032 * human.scale * 1.7, 0.])
                self.bones.append(('slot' + S, 'hand' + S, c, human.R['hand' + S]))
            self.k = Kit(human)
        else: self.bones = [(n, parents.get(n), np.array(p, float), np.eye(3)) for n, p in joints.items()]

    def mat(self, name, kind, color, color2=None, **o): self.mats[name] = (kind, color, color2, o)

    def add(self, p, mat=None, W=None, both=False, **k):
        if p is None: return
        if mat: p.mat = mat
        if W is not None: p.W = W
        for a, b in k.items(): setattr(p, a, b)
        self.parts.append(p)
        if both: self.parts.append(p.mirror())
        return p

    def bone(self, name, parent, pos): self.bones.append((name, parent, np.array(pos, float), np.eye(3)))
    def B(self, n): return next(b for b in self.bones if b[0] == n)
    def place(self, bone, p):
        """Kemik yerel (T-pozu) parçayı kemiğe yerleştir."""
        b = self.B(bone); return p.copy(V=p.V @ b[3].T + b[2], W=bone)

    def body(self, bones, cuts=(), mat='skin', ratio=.5, uv=1., src='body'):
        p = self.k.shell(bones, cuts, 0., mat, smooth_it=0, lip=False, src=src); return self.add(decimate(p, ratio, self.h.names, True), uv=uv)

    def eyes(self, mat='eye', k=1.):
        h = self.h
        for S, c in (('l', h.eyeL), ('r', h.eyeR)):
            fs = h.faces(f'helper-{S}-eye'); u = sorted({i for f in fs for i in f}); mp = {v: i for i, v in enumerate(u)}; V = h.V[u]; cc = (V.max(0) + V.min(0)) / 2; r = (V[:, 0].max() - V[:, 0].min()) / 2
            L = (V - cc) / r; toe = -.1 if S == 'l' else .1; L = np.c_[L[:, 0] - toe * -.0, L[:, 1], L[:, 2]]
            p = Part(cc + (V - cc) * k, [[mp[i] for i in f] for f in fs], mat, 'head', 2.6, 80); p.attr = L; self.add(p)

    # -----------------------------------------------------------------
    def assemble(self, budget=17000):
        from parca import fix
        for p in self.parts:
            if p.uv0 is None and p.attr is None and len(p.V) < 4000: n0 = len(p.V); fix(p); assert len(p.V) == n0
        tri = lambda p: sum(len(f) - 2 for f in p.F); tot = sum(map(tri, self.parts)); dense = [i for i, p in enumerate(self.parts) if tri(p) > 150 and p.attr is None and p.mat not in ('skin', 'wing')]
        dt = sum(tri(self.parts[i]) for i in dense); self.tot0 = tot
        if tot > budget and dt:
            r = max(.12, (budget - (tot - dt)) / dt); nm = [b[0] for b in self.bones]
            for i in dense:
                p = self.parts[i]; W = p.W if isinstance(p.W, dict) else ({p.W: np.ones(len(p.V))} if p.W else None)
                if W is None: continue
                p.W = {a: np.broadcast_to(x, len(p.V)) for a, x in W.items()}; self.parts[i] = decimate(p, r, nm)
        names = [b[0] for b in self.bones]; ix = {n: i for i, n in enumerate(names)}
        V, F, FM, W, SM, UVS, ST, EY, MU = [], [], [], [], [], [], [], [], []; n = 0
        mats = list(dict.fromkeys(p.mat for p in self.parts)); mi = {m: i for i, m in enumerate(mats)}
        bodyV = self.h.V[:13380:3] if self.h else None
        for p in self.parts:
            k = len(p.V); w = np.zeros((k, len(names)))
            if isinstance(p.W, str): w[:, ix[p.W]] = 1
            elif isinstance(p.W, dict):
                for b, x in p.W.items():
                    if b in ix: w[:, ix[b]] += np.broadcast_to(x, k)
            else:
                hb = self.h.W[:13380:3]
                for i in range(0, k, 256):
                    d = ((p.V[i:i + 256, None] - bodyV[None]) ** 2).sum(-1); q = np.argsort(d, 1)[:, :5]; a = 1 / (np.take_along_axis(d, q, 1) + 1e-4); a /= a.sum(1, keepdims=True); w[i:i + 256, :hb.shape[1]] = (hb[q] * a[..., None]).sum(1)
            V.append(p.V); W.append(w); F += [[i + n for i in f] for f in p.F]; FM += [mi[p.mat]] * len(p.F); SM += [p.smooth] * len(p.F); UVS += [p.uv] * len(p.F)
            ST.append(p.st if p.st is not None else np.zeros((k, 2))); EY.append(p.attr if p.attr is not None else np.zeros((k, 3))); MU.append(p.uv0 if p.uv0 is not None else np.zeros((k, 2))); n += k
        V = np.vstack(V); W = np.vstack(W); me = bpy.data.meshes.new(self.name); me.from_pydata(b2(V).tolist(), [], F)
        me.polygons.foreach_set('material_index', FM)
        z = lambda a: np.c_[a, np.zeros((len(a), 3 - a.shape[1]))].ravel()
        for nm, a in (('st', np.vstack(ST)), ('eye', np.vstack(EY)), ('mhuv', np.vstack(MU))): me.attributes.new(nm, 'FLOAT_VECTOR', 'POINT').data.foreach_set('vector', z(a))
        me.shade_smooth(); me.update()
        # sertlik: parça bazlı açı eşiği
        fn = np.zeros(len(F) * 3); me.polygons.foreach_get('normal', fn); fn = fn.reshape(-1, 3); ef = {}
        for f in me.polygons:
            for e in f.edge_keys: ef.setdefault(e, []).append(f.index)
        sharp = np.zeros(len(me.edges), bool)
        for i, e in enumerate(me.edges):
            q = ef.get(tuple(sorted(e.vertices)), [])
            if len(q) == 2: sharp[i] = fn[q[0]] @ fn[q[1]] < np.cos(np.radians(min(SM[q[0]], SM[q[1]])))
        me.attributes.new('sharp_edge', 'BOOLEAN', 'EDGE').data.foreach_set('value', sharp)
        o = bpy.data.objects.new(self.name, me); bpy.context.scene.collection.objects.link(o)
        self.o, self.W, self.names, self.matnames, self.uvs = o, W, names, mats, np.array(UVS); self.outs = {}
        for m in mats:
            kd, c, c2, op = self.mats[m]; r = malzeme.make(f'{self.name}_{m}', kd, c, c2, height=op.pop('height', self.h.V[:13380, 1].max() if self.h else V[:, 1].max()), **op); me.materials.append(r[0]); self.outs[m] = r
        return o

    def unwrap(self):
        o = self.o; bpy.context.view_layer.objects.active = o; o.select_set(True); bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.select_all(action='SELECT')
        bpy.ops.uv.smart_project(angle_limit=np.radians(62), island_margin=.0, area_weight=.3); bpy.ops.uv.select_all(action='SELECT'); bpy.ops.uv.average_islands_scale(); bpy.ops.object.mode_set(mode='OBJECT')
        me = o.data; uv = np.zeros(len(me.loops) * 2); me.uv_layers.active.data.foreach_get('uv', uv); uv = uv.reshape(-1, 2); k = np.zeros(len(me.loops))
        for f in me.polygons: k[f.loop_indices] = self.uvs[f.index]
        uv *= k[:, None]; me.uv_layers.active.data.foreach_set('uv', uv.ravel())
        bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.uv.select_all(action='SELECT'); bpy.ops.uv.pack_islands(rotate=True, margin=.0025, margin_method='FRACTION', shape_method='CONVEX'); bpy.ops.object.mode_set(mode='OBJECT')

    def bake(self, size=1024, samples=6):
        sc = bpy.context.scene; self.tex = {}
        for ch in ('color', 'orm', 'emit', 'normal'):
            if ch == 'emit' and not any(k[0] in ('glow', 'gem') or k[3].get('emit') for k in self.mats.values()): continue
            s = size; im = bpy.data.images.new(f'{self.name}_{ch}', s, s, alpha=False); im.colorspace_settings.name = 'sRGB' if ch in ('color', 'emit') else 'Non-Color'
            for m, outs, out, tgt in self.outs.values():
                tgt.image = im; m.node_tree.links.new(outs[ch].outputs[0], out.inputs['Surface'])
            sc.cycles.samples = samples if ch != 'orm' else 2; bpy.ops.object.bake(type='NORMAL' if ch == 'normal' else 'EMIT')
            a = np.zeros(s * s * 4, np.float32); im.pixels.foreach_get(a); a = a.reshape(s, s, 4)[::-1, :, :3]
            if ch in ('color', 'emit'): a = np.where(a <= .0031308, a * 12.92, 1.055 * np.clip(a, 0, 1) ** (1 / 2.4) - .055) if im.is_float else a
            self.tex[ch] = Image.fromarray((np.clip(a, 0, 1) * 255 + .5).astype(np.uint8))

    def export(self, path, tex=1024, small=512, q=86, k=1.):
        me = self.o.data; me.calc_loop_triangles(); nl = len(me.loops); vi = np.zeros(nl, int); me.loops.foreach_get('vertex_index', vi); uv = np.zeros(nl * 2); me.uv_layers.active.data.foreach_get('uv', uv); uv = uv.reshape(-1, 2)
        cn = np.zeros(nl * 3); me.corner_normals.foreach_get('vector', cn); cn = cn.reshape(-1, 3); co = np.zeros(len(me.vertices) * 3); me.vertices.foreach_get('co', co); co = g2(co.reshape(-1, 3)) * k; cn = g2(cn)
        key = np.c_[vi, np.round(uv * 8192), np.round(cn * 60)].astype(np.int64); _, first, inv = np.unique(key, axis=0, return_index=True, return_inverse=True); inv = inv.ravel()
        tri = np.zeros(len(me.loop_triangles) * 3, int); me.loop_triangles.foreach_get('loops', tri); idx = inv[tri]
        t = idx.reshape(-1, 3); idx = t[(t[:, 0] != t[:, 1]) & (t[:, 1] != t[:, 2]) & (t[:, 0] != t[:, 2])].ravel()
        P = co[vi[first]].astype('<f4'); Nn = cn[first]; U = uv[first]; W = self.W[vi[first]]; o = np.argsort(-W, 1)[:, :4]; w = np.take_along_axis(W, o, 1); w /= w.sum(1, keepdims=True); w8 = np.floor(w * 255 + .5).astype(int); w8[:, 0] += 255 - w8.sum(1); o[w8 == 0] = 0
        buf = bytearray(); views, acc = [], []

        def view(b, target=None):
            while len(buf) % 4: buf.append(0)
            v = dict(buffer=0, byteOffset=len(buf), byteLength=len(b))
            if target: v['target'] = target
            views.append(v); buf.extend(b); return len(views) - 1

        def ac(a, ct, ty, norm=False, target=34962, mm=False):
            st = a.reshape(len(a), -1); pad = (-st.shape[1] * st.itemsize) % 4; raw = st if not pad or target != 34962 else np.c_[st, np.zeros((len(st), pad // st.itemsize), st.dtype)]
            v = view(raw.tobytes(), target)
            if target == 34962: views[v]['byteStride'] = raw.shape[1] * raw.itemsize
            d = dict(bufferView=v, componentType=ct, count=len(a), type=ty)
            if norm: d['normalized'] = True
            if mm: d.update(min=a.min(0).tolist(), max=a.max(0).tolist())
            acc.append(d); return len(acc) - 1
        n = Nn / np.linalg.norm(Nn, axis=1, keepdims=True); big = len(P) > 65535
        attr = dict(POSITION=ac(P, 5126, 'VEC3', mm=True), NORMAL=ac(np.round(n * 127).astype('i1'), 5120, 'VEC3', True), TEXCOORD_0=ac(np.round(np.clip(np.c_[U[:, 0], 1 - U[:, 1]], 0, 1) * 65535).astype('<u2'), 5123, 'VEC2', True),
                    JOINTS_0=ac(o.astype('u1'), 5121, 'VEC4'), WEIGHTS_0=ac(w8.astype('u1'), 5121, 'VEC4', True))
        ia = ac(idx.astype('<u4' if big else '<u2')[:, None], 5125 if big else 5123, 'SCALAR', target=34963)
        ix = {b[0]: i for i, b in enumerate(self.bones)}; nodes, ibm = [], []
        for nme, par, pos, R in self.bones:
            off = (pos if par is None else self.B(par)[3].T @ (pos - self.B(par)[2])) * k; pos = pos * k; nodes.append(dict(name=nme, translation=[round(float(x), 5) for x in off]))
            M = np.eye(4); M[:3, :3] = R.T; M[:3, 3] = -R.T @ pos; ibm.append(M.T.astype('<f4').ravel())
        for nme, par, *_ in self.bones:
            if par: nodes[ix[par]].setdefault('children', []).append(ix[nme])
        roots = [ix[b[0]] for b in self.bones if b[1] is None]; ib = ac(np.array(ibm), 5126, 'MAT4', target=None); nodes.append(dict(name=self.name, mesh=0, skin=0)); images, texs = [], []

        def img(im, sz, qq, fmt='WEBP'):
            im = im.resize((sz, sz), Image.LANCZOS) if im.width != sz else im; b = io.BytesIO(); im.save(b, fmt, quality=qq, method=6); images.append(dict(bufferView=view(b.getvalue()), mimeType='image/webp')); texs.append(dict(extensions=dict(EXT_texture_webp=dict(source=len(images) - 1)), sampler=0)); return dict(index=len(texs) - 1)
        T = self.tex; mat = dict(name=self.name, pbrMetallicRoughness=dict(baseColorTexture=img(T['color'], tex, q), metallicRoughnessTexture=img(T['orm'], small, 80)), normalTexture=img(T['normal'], tex, q))
        if 'emit' in T: mat['emissiveTexture'] = img(T['emit'], small, 80); mat['emissiveFactor'] = [1, 1, 1]
        js = dict(asset=dict(version='2.0', generator='kristal-vadisi'), scene=0, scenes=[dict(nodes=roots + [len(nodes) - 1])], nodes=nodes, meshes=[dict(primitives=[dict(attributes=attr, indices=ia, material=0)])], skins=[dict(joints=list(range(len(self.bones))), inverseBindMatrices=ib)],
                  materials=[mat], textures=texs, images=images, samplers=[dict(magFilter=9729, minFilter=9987)], accessors=acc, bufferViews=views, buffers=[dict(byteLength=0)], extensionsUsed=['EXT_texture_webp', 'KHR_mesh_quantization'], extensionsRequired=['EXT_texture_webp', 'KHR_mesh_quantization'])
        while len(buf) % 4: buf.append(0)
        js['buffers'][0]['byteLength'] = len(buf); j = json.dumps(js, separators=(',', ':')).encode(); j += b' ' * (-len(j) % 4)
        os.makedirs(os.path.dirname(path), exist_ok=True)
        with open(path, 'wb') as f: f.write(struct.pack('<III', 0x46546C67, 2, 28 + len(j) + len(buf)) + struct.pack('<II', len(j), 0x4E4F534A) + j + struct.pack('<II', len(buf), 0x004E4942) + buf)
        return len(idx) // 3, len(P), os.path.getsize(path)

    def run(self, path, size=1024, samples=6, budget=17000, **k):
        t = time.time(); self.assemble(budget); self.unwrap(); t1 = time.time(); self.bake(size, samples); r = self.export(path, **k); print(f'{self.name}: {self.tot0}→{r[0]} üçgen, {r[1]} nokta, {r[2] // 1024} KB, {t1 - t:.0f}+{time.time() - t1:.0f} sn', flush=True)
