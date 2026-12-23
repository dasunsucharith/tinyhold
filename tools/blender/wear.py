# Makes the people of the game: every nation, in every time it lives through, as light bodies that all move on the same 21 joints.
#   blender --background --factory-startup --python tools/blender/wear.py -- <nation|baby> [times, e.g. 0,1,2]
# Writes public/people/<nation><time>.bin (src/render/folk.js reads it). Times: 0 ancient, 1 middle ages, 2 about 1900, 3 today, 4 stone age, 5 the future.
# Each person is thinned twice, for near and for far. The patterns of the cloth are baked into a small picture; folds keep the light of the full model.
import sys, os, gzip, tempfile; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import costume as C, carry as Y
from people import *
OUT = os.path.join(ROOT, 'public', 'people'); SIZE = 3.0; MORPH = 0.05; HAIR = 0.42
FIX, SKIN, HAIRY, TOP, LOW, HAT, OVER, TASH, EYES, SASH = range(10) # what a surface is, so that the game can tint it or leave it out
def role(p):
    n = p.name
    if n == 'skin': return SKIN
    if n == 'moustache': return TASH
    if n == 'brow' or (p.mat == 'hair' and n != 'lash'): return HAIRY
    if n in ('hat', 'pom', 'tassel', 'turban', 'feather'): return HAT
    if n == 'cape': return OVER
    if n == 'fall': return SASH
    if n == 'eye': return EYES
    if n in ('top', 'vest', 'romper', 'blouse', 'shirt', 'collar', 'strap'): return TOP
    if n in ('drape', 'skirt', 'frill', 'legs', 'shorts', 'frock'): return LOW
    return FIX
NEAR = dict(head=1350, hand=290, skin=600, eye=110, lash=30, brow=40, moustache=110, hair=620, bun=160, plait=80, mane=340, veil=360, top=800, vest=460, drape=640, skirt=760, frill=300, legs=560, shorts=240, cape=380, fall=460, shoes=320, toecap=70, hat=300, turban=90, romper=900, cowl=320, panel=160, socks=220, collar=200, beads=130, bead=24)
FAR = dict(head=330, hand=50, skin=230, eye=22, lash=0, brow=8, moustache=24, hair=200, bun=50, plait=24, mane=110, veil=120, top=270, vest=150, drape=240, skirt=250, frill=110, legs=200, shorts=80, cape=130, fall=160, shoes=110, toecap=18, hat=80, turban=26, romper=220, cowl=80, panel=44, socks=60, collar=40, beads=36, bead=8)
def bary(P, A, B1, C1):
    v0, v1, v2 = B1 - A, C1 - A, P - A; d00 = (v0 * v0).sum(1); d01 = (v0 * v1).sum(1); d11 = (v1 * v1).sum(1); d20 = (v2 * v0).sum(1); d21 = (v2 * v1).sum(1); q = np.maximum(d00 * d11 - d01 * d01, 1e-18); v = (d11 * d20 - d01 * d21) / q; w = (d00 * d21 - d01 * d20) / q; r = np.clip(np.stack([1 - v - w, v, w], 1), 0, None); return r / np.maximum(r.sum(1, keepdims=True), 1e-9)
class Source: # the full model, to take light, weights and colour from
    def __init__(s, V, T, attrs): s.V, s.T, s.a = V, T, attrs; s.tree = BVHTree.FromPolygons(V.tolist(), T.tolist())
    def at(s, P, *names):
        i = np.array([(lambda r: r[2] if r[2] is not None else 0)(s.tree.find_nearest(p)) for p in P.tolist()], int) if len(P) else np.zeros(0, int); t = s.T[i]; b = bary(P, s.V[t[:, 0]], s.V[t[:, 1]], s.V[t[:, 2]]); return [np.einsum('nk,nkc->nc', b, s.a[n][t]) for n in names]
def light(V, T): # the direction every place faces
    n = np.cross(V[T[:, 1]] - V[T[:, 0]], V[T[:, 2]] - V[T[:, 0]]); N = np.stack([np.bincount(T.ravel(), np.repeat(n[:, k], 3), len(V)) for k in range(3)], 1); return N / np.maximum(np.linalg.norm(N, axis=1, keepdims=True), 1e-12)
def tris(F): return np.array([[f[0], f[i], f[i + 1]] for f in F for i in range(1, len(f) - 1)], int).reshape(-1, 3)
def thin(V, T, goal):
    if len(T) <= goal: return V, T
    me = bpy.data.meshes.new('t'); me.from_pydata(V.tolist(), [], T.tolist()); ob = bpy.data.objects.new('t', me); bpy.context.scene.collection.objects.link(ob); m = ob.modifiers.new('d', 'DECIMATE'); m.ratio = goal / len(T); m.use_collapse_triangulate = True
    e = ob.evaluated_get(bpy.context.evaluated_depsgraph_get()).to_mesh(); e.calc_loop_triangles(); P = np.empty(len(e.vertices) * 3, 'f'); e.vertices.foreach_get('co', P); I = np.empty(len(e.loop_triangles) * 3, 'i'); e.loop_triangles.foreach_get('vertices', I); P, I = P.reshape(-1, 3).astype(float), I.reshape(-1, 3).astype(int); bpy.data.objects.remove(ob); bpy.data.meshes.remove(me); return P, I
def compact(V, T): k = np.unique(T); m = np.zeros(len(V), int); m[k] = np.arange(len(k)); return k, m[T]
def sources(parts, hue): # the pieces of one person, ready to be thinned
    out = []
    for p in parts:
        r = role(p); T = tris(p.F); a = {'n': light(p.V, T), 'w': p.W, 'c': np.clip(p.col, 0, 4)}; z = np.zeros_like(p.V)
        if r in (HAIRY, TASH): a['c'] = np.clip(a['c'] / np.maximum(hue, 1e-4) * HAIR, 0, 1)
        for m in ('blink', 'smile', 'talk'): a[m] = getattr(p, m, z)
        full = Source(p.V, T, a)
        if p.name == 'skin': # the head and the hands are kept finer; neighbours overlap by a strip, so that no gap can open
            hd = p.W[:, B['hd']] + p.W[:, B['nk']] * 0.4; hl, hr = [p.W[:, B['ha' + q]] + p.W[:, B['fg' + q]] for q in 'lr']; near = [hd > 0.42, hl > 0.45, hr > 0.45]
            for k, m in zip(('head', 'hand', 'hand'), near): out.append((k, r, T[m[T].any(1)], full))
            out.append(('skin', r, T[~np.any([m[T].all(1) for m in near], 0)], full))
        else: out.append((p.name, r, T, full))
    return out
TINT = ('lash', 'brow', 'moustache', 'locks') # too small for the picture: these carry their shade in their corners
def build_one(src, goals, px, near):
    P, I, R, S, G, big, at = [], [], [], [], [], [], 0; rng = np.random.default_rng(5); pic = []
    for name, r, T, full in src:
        if not len(T): continue
        if name == 'locks': # a few broad strands instead of a thousand fine ones
            if not near: continue
            n = len(full.V) // 8; k = rng.permutation(n)[:170]; v = full.V.reshape(n, 8, 3)[k][:, [0, 1, 4, 5, 6, 7]]; mid = v.reshape(-1, 3, 2, 3).mean(2, keepdims=True); v = (mid + (v.reshape(-1, 3, 2, 3) - mid) * 2.1).reshape(-1, 3); t = np.array([[0, 1, 3], [0, 3, 2], [2, 3, 5], [2, 5, 4]]); T1 = (t[None] + np.arange(len(k))[:, None, None] * 6).reshape(-1, 3); V1 = v
        else:
            goal = goals.get(name, 260 if near else 60)
            if not goal: continue
            k, T1 = compact(full.V, T); V1, T1 = thin(full.V[k], T1, goal)
        if not len(T1): continue
        P.append(V1); I.append(T1 + at); at += len(V1); R += [r] * len(V1); S.append((len(V1), full, name)); pic.append(np.full(len(T1), name not in TINT)); big.append(np.full(len(V1), 2.3 if name in ('head', 'eye') else 0.8 if name in ('hand', 'shoes') else 1.0))
    P, I, R, pic, big = np.concatenate(P), np.concatenate(I), np.array(R), np.concatenate(pic), np.concatenate(big); ks = ('n', 'w', 'blink', 'smile', 'talk', 'c'); ends = np.cumsum([0] + [q[0] for q in S]); got = [S[j][1].at(P[ends[j]:ends[j + 1]], *ks) for j in range(len(S))]; att = {k: np.concatenate([g[i] for g in got]) for i, k in enumerate(ks)}
    # unwrap; heads are blown up first, so that faces get the most of the picture
    me = bpy.data.meshes.new('u'); me.from_pydata((P * big[:, None]).tolist(), [], I[pic].tolist()); ob = bpy.data.objects.new('u', me); bpy.context.scene.collection.objects.link(ob); bpy.context.view_layer.objects.active = ob; ob.select_set(True); bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.select_all(action='SELECT'); bpy.ops.uv.smart_project(angle_limit=1.25, island_margin=0.004 if near else 0.008, area_weight=0.0, correct_aspect=False, scale_to_bounds=False); bpy.ops.object.mode_set(mode='OBJECT')
    uv = np.empty(len(me.loops) * 2, 'f'); me.uv_layers.active.data.foreach_get('uv', uv); lv = np.empty(len(me.loops), 'i'); me.loops.foreach_get('vertex_index', lv); uv = uv.reshape(-1, 2).astype(float); uv = (uv - uv.min(0)) / np.maximum(uv.max(0) - uv.min(0), 1e-6); uv = np.stack([uv[:, 0] * 0.99 + 0.005, uv[:, 1] * 0.955 + 0.04], 1); bpy.data.objects.remove(ob); bpy.data.meshes.remove(me)
    # one corner for every place and every seam
    key = np.concatenate([np.stack([lv, *np.round(uv * 4096).astype(int).T], 1), np.stack([I[~pic].ravel(), np.full((~pic).sum() * 3, 40), np.full((~pic).sum() * 3, 40)], 1)]); u, inv = np.unique(key, axis=0, return_inverse=True); vi = u[:, 0]; UV = u[:, 1:] / 4096; J = inv.reshape(-1, 3)
    # the picture
    img = np.zeros((px, px, 3)); done = np.zeros((px, px), bool); img[:max(2, px // 40), :] = 1; done[:max(2, px // 40), :] = 1; own = np.concatenate([np.full(n, j) for j, (n, _, _) in enumerate(S)]); jobs = {}; Jp = J[:pic.sum()]
    for t in Jp:
        a = UV[t] * px - 0.5; lo = np.maximum(np.floor(a.min(0) - 0.7), 0).astype(int); hi = np.minimum(np.ceil(a.max(0) + 0.7), px - 1).astype(int); X, Y1 = np.meshgrid(np.arange(lo[0], hi[0] + 1), np.arange(lo[1], hi[1] + 1)); q = np.stack([X.ravel(), Y1.ravel()], 1).astype(float); d = np.linalg.det(np.stack([a[1] - a[0], a[2] - a[0]]))
        if abs(d) < 1e-9: continue
        w1 = ((q[:, 0] - a[0, 0]) * (a[2, 1] - a[0, 1]) - (q[:, 1] - a[0, 1]) * (a[2, 0] - a[0, 0])) / d; w2 = ((a[1, 0] - a[0, 0]) * (q[:, 1] - a[0, 1]) - (a[1, 1] - a[0, 1]) * (q[:, 0] - a[0, 0])) / d; w = np.stack([1 - w1 - w2, w1, w2], 1); e = 0.7 / max(np.sqrt(abs(d)), 1); ok = (w > -e).all(1)
        if ok.any(): jobs.setdefault(own[vi[t[0]]], []).append((q[ok].astype(int), w[ok] @ P[vi[t]]))
    for j, L in jobs.items(): q = np.concatenate([x[0] for x in L]); p = np.concatenate([x[1] for x in L]); img[q[:, 1], q[:, 0]] = np.clip(S[j][1].at(p, 'c')[0], 0, 1); done[q[:, 1], q[:, 0]] = 1
    for _ in range(6): # let the colours run a little past every edge
        s = np.zeros_like(img); c = np.zeros((px, px)); 
        for ax, sh in ((0, 1), (0, -1), (1, 1), (1, -1)): s += np.roll(img * done[..., None], sh, ax); c += np.roll(done, sh, ax)
        new = ~done & (c > 0); img[new] = s[new] / c[new][:, None]; done |= new
    img[~done] = img[done].mean(0)
    # shade gathers under the arms, in the folds and beneath hems
    tree = BVHTree.FromPolygons(P.tolist(), I.tolist()); N1 = att['n'] / np.maximum(np.linalg.norm(att['n'], axis=1, keepdims=True), 1e-9); g = (np.arange(18) + 0.5) / 18; ph = np.arange(18) * 2.39996; ray = np.stack([np.sqrt(g) * np.cos(ph), np.sqrt(g) * np.sin(ph), np.sqrt(1 - g)], 1); ao = np.ones(len(P))
    for i, (p, m) in enumerate(zip(P, N1)):
        a = np.cross(m, [0, 0, 1.0] if abs(m[2]) < 0.9 else [1.0, 0, 0]); a /= np.linalg.norm(a); b = np.cross(m, a); o = Vector(p + m * 0.012); ao[i] = 1 - sum(1 - r[3] / 0.3 for r in (tree.ray_cast(o, Vector(a * d[0] + b * d[1] + m * d[2]), 0.3) for d in ray) if r[0] is not None) / 18
    e = np.unique(np.sort(np.concatenate([I[:, [0, 1]], I[:, [1, 2]], I[:, [2, 0]]]), 1), axis=0); deg = np.bincount(e.ravel(), minlength=len(P)) # and is softened across its neighbours, or every fold would end in a point
    for _ in range(5): ao = 0.4 * ao + 0.6 * (np.bincount(e[:, 0], ao[e[:, 1]], len(P)) + np.bincount(e[:, 1], ao[e[:, 0]], len(P))) / np.maximum(deg, 1)
    ao = 0.6 + 0.4 * np.clip(ao, 0, 1); nl = np.concatenate([np.full(n, nm in TINT) for n, _, nm in S]); lum = np.clip(att['c'].mean(1), 0, 1); ao = np.where(nl, np.clip(lum * 0.9, 0.0, 1), ao) # small parts: the shade is the colour itself
    # four joints at most for each corner
    W = att['w']; o = np.argsort(-W, 1)[:, :4]; w4 = np.take_along_axis(W, o, 1); w4 /= np.maximum(w4.sum(1, keepdims=True), 1e-9); wb = np.round(w4 * 255).astype(int); wb[:, 0] += 255 - wb.sum(1)
    q8 = lambda x, s=1.0: np.clip(np.round(x / s * 127), -127, 127).astype('i1'); pad = lambda x, c: np.concatenate([x, c[:, None]], 1)
    blob = dict(p=pad(np.clip(np.round(P / SIZE * 32767), -32767, 32767), R).astype('<i2')[vi], n=pad(q8(N1), np.round(ao * 127).astype('i1'))[vi], u=np.round(UV * 65535).astype('<u2'), j=o.astype('u1')[vi], w=wb.astype('u1')[vi], i=J.astype('<u2').ravel())
    if near: z = np.zeros(len(P), 'i1'); blob.update(b=pad(q8(att['blink'], MORPH), z)[vi], s=pad(q8(att['smile'], MORPH), z)[vi], t=pad(q8(att['talk'], MORPH), z)[vi])
    srgb = np.where(img <= 0.0031308, img * 12.92, 1.055 * np.maximum(img, 1e-9) ** (1 / 2.4) - 0.055); im = bpy.data.images.new('p', px, px, alpha=False); im.pixels.foreach_set(np.concatenate([srgb, np.ones((px, px, 1))], 2).astype('f').ravel()); path = os.path.join(tempfile.gettempdir(), f'wear{os.getpid()}.webp'); im.filepath_raw = path; im.file_format = 'WEBP'; im.save(quality=86); bpy.data.images.remove(im); blob['x'] = np.frombuffer(open(path, 'rb').read(), 'u1'); os.remove(path); return blob, len(J), len(vi)
def write(name, people):
    head, data, at = {}, [], 0
    for who, (info, lods) in people.items():
        e = head[who] = {**info, 'lod': []}
        for blob in lods:
            m = {}
            for k, a in blob.items(): raw = a.tobytes(); m[k] = [at, len(raw)]; raw += b'\0' * (-len(raw) % 4); data.append(raw); at += len(raw)
            e['lod'].append(m)
    j = json.dumps(head, separators=(',', ':')).encode(); j += b' ' * (-len(j) % 4); os.makedirs(OUT, exist_ok=True); raw = gzip.compress(struct.pack('<I', len(j)) + j + b''.join(data), 9, mtime=0); open(os.path.join(OUT, name + '.bin'), 'wb').write(raw); print('WROTE', name, len(raw) // 1024, 'KB')
def body(kind, lk):
    h, parts = build(kind, lk); O = h['O']; old = H.human(**{k: v for k, v in dict(KIND[kind]).items()}); fit, O0 = old['nat']['fit'], old['O']; sc = [] # how much slimmer or shorter each bone is than in the game's old doll, so that its gear still fits
    for i in range(len(BONES)):
        w = np.zeros((3, len(BONES))); w[:, i] = 1; sc.append([round(float((fit(O0[i] + np.eye(3)[[a]] * 0.02, w[:1]) - fit(O0[i][None], w[:1]))[0, a] / 0.02), 4) for a in range(3)])
    hue = lin((lk or {}).get('hair', 0x1c1512)) if kind != 'baby' else np.array([0.012, 0.0085, 0.007]); top = max(p.V[p.W[:, B['hd']] > 0.5][:, 1].max() for p in parts if p.name == 'skin')
    if kind == 'baby': hue = hue * 4
    src = sources(parts, hue); info = dict(O=np.round(O, 4).tolist(), leg=round(float(h['leg']), 4), heel=round(float(h['heel']), 4), tall=round(float(top), 4), fit=sc, skin=np.round(lin(lk['skin']) if lk else (lin(0x9d6e54 if kind == 'woman' else 0x805843) * (1 if kind in ('man', 'woman') else 1.12)), 4).tolist(), hair=np.round(lin((lk or {}).get('hair', 0x1c1512)), 4).tolist()); a = build_one(src, NEAR, 512, True); b = build_one(src, FAR, 256, False); print('  ', kind, 'near', a[1:], 'far', b[1:], flush=True); return info, [a[0], b[0]]
def pram():
    bb, mm, ww, WH = Y.pram(); parts = []
    for b, mat_, bone in [(bb, 'cloth', 0), (mm, 'steel', 0)]: W = np.zeros((len(b.V), len(BONES))); W[:, bone] = 1; parts.append(Part('drape' if mat_ == 'cloth' else 'frame', np.array(b.V, float), b.F, W, np.array(b.C), mat_))
    O = np.zeros((len(BONES), 3))
    for k, o in enumerate(WH): W = np.zeros((len(ww.V), len(BONES))); W[:, k + 1] = 1; O[k + 1] = o; parts.append(Part('wheel', np.array(ww.V, float) + np.array(o), ww.F, W, np.array(ww.C), 'cloth'))
    src = sources(parts, np.ones(3)); a = build_one(src, dict(drape=1500, frame=600, wheel=420), 512, True); b = build_one(src, dict(drape=340, frame=160, wheel=110), 256, False); print('   pram', a[1:], b[1:]); return dict(O=np.round(O, 4).tolist(), leg=0, heel=0, tall=1.4, fit=[[1, 1, 1]] * len(BONES), skin=[1, 1, 1], hair=[1, 1, 1]), [a[0], b[0]]
if __name__ == '__main__':
    AR = sys.argv[sys.argv.index('--') + 1:]; fresh(); bpy.context.scene.view_settings.view_transform = 'Standard'
    if AR[0] == 'baby': write('baby', dict(baby=body('baby', None), pram=pram()))
    else:
        for t in [int(x) for x in (AR[1] if len(AR) > 1 else '0,1,2,3,4,5').split(',')]: write(f'{AR[0]}{t}', {k: body(k, None if AR[0] == 'lanka' and t == 3 else C.look(AR[0], t, int(k in ('woman', 'girl')), kid=k in ('boy', 'girl'))) for k in (os.environ.get('KINDS') or 'man,woman,boy,girl').split(',')})
