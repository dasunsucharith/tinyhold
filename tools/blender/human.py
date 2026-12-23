# The human body: a realistic man and woman, fitted to the game's own skeleton.
# The base mesh and its shapes are MakeHuman's, released as CC0. They are read from the MPFB add-on's data folder.
import os, gzip, json, glob, math
import numpy as np
DATA = os.environ.get('MPFB_DATA') or next(iter(glob.glob(os.path.expandvars(r'%APPDATA%/Blender Foundation/Blender/*/extensions/blender_org/mpfb/data'))), '')
BONES = ['pel', 'ab', 'ch', 'nk', 'hd', 'ual', 'fal', 'hal', 'fgl', 'uar', 'far', 'har', 'fgr', 'tl', 'sl', 'fl', 'tol', 'tr', 'sr', 'fr', 'tor']
B = {k: i for i, k in enumerate(BONES)}
A3 = lambda *v: np.array(v, float)

def read_obj():
    V, F, g = [], {}, None
    for l in open(DATA + '/3dobjs/base.obj'):
        if l[:2] == 'v ': V.append([float(x) for x in l.split()[1:4]])
        elif l[:2] == 'g ': g = l.split()[1]
        elif l[:2] == 'f ': F.setdefault(g, []).append([int(x.split('/')[0]) - 1 for x in l.split()[1:]])
    return np.array(V), F
def target(name, n):
    d = np.zeros((n, 3))
    for l in gzip.open(DATA + '/targets/' + name + '.target.gz', 'rt'):
        q = l.split()
        if len(q) == 4 and q[0][0] != '#': d[int(q[0])] = [float(x) for x in q[1:]]
    return d
def rot(axis, a):
    x, y, z = axis / np.linalg.norm(axis); c, s = math.cos(a), math.sin(a); K = np.array([[0, -z, y], [z, 0, -x], [-y, x, 0]]); return np.eye(3) + s * K + (1 - c) * K @ K
def between(u, v):
    a = np.cross(u, v); s = np.linalg.norm(a); return np.eye(3) if s < 1e-6 else rot(a, math.atan2(s, u @ v))
unit = lambda v: v / np.linalg.norm(v)

def human(fem, extra=(), age={'young': 1}, muscle=None, tall=None, mix=None):
    """Vertices (y up, facing +z) in the game's resting pose, faces by part, weights on the game's joints, joint origins, and face movements."""
    V, F = read_obj(); n = len(V); sex = 'female' if fem else 'male'; mix = mix or {'caucasian': 0.5, 'african': 0.2, 'asian': 0.3}
    T = lambda name: target(name, n)
    kid = 'child' in age or 'baby' in age; muscle = muscle or ({'average': 1} if fem or kid else {'average': 0.5, 'max': 0.5})
    for a, wa in age.items():
        for k, w in mix.items(): V = V + wa * w * T(f'macrodetails/{k}-{sex}-{a}')
        for m, w in muscle.items(): V = V + wa * w * T(f'macrodetails/universal-{sex}-{a}-{m}muscle-averageweight')
    for name, w in extra: V = V + w * T(name)
    face = {}
    for k, L in {'blink': [('eye-left-closure', 1), ('eye-right-closure', 1)], 'smile': [('mouth-corner-puller', 0.8)], 'talk': [('mouth-open', 0.55)]}.items(): face[k] = sum(e * w * T(f'expression/units/{r}/{u}') for u, e in L for r, w in mix.items())
    used = lambda *g: sorted({i for k in g for f in F[k] for i in f}); J = lambda s: V[used('joint-' + s)].mean(0)
    W0 = json.load(open(DATA + '/rigs/standard/weights.game_engine.json'))['weights']; W = np.zeros((n, len(BONES))); seg = {}
    for k, L in W0.items():
        s, side = (k[:-2], k[-1]) if k[-2:] in ('_l', '_r') else (k, None); o = {'l': 'r', 'r': 'l'}.get(side, '') # the game's "l" is the side with negative x
        t = {'pelvis': 'pel', 'spine_01': 'ab', 'spine_02': 'ch', 'spine_03': 'ch', 'clavicle': 'ch', 'neck_01': 'nk', 'head': 'hd', 'upperarm': 'ua', 'lowerarm': 'fa', 'hand': 'ha', 'thigh': 't', 'calf': 's', 'foot': 'f', 'ball': 'to'}.get(s); o = '' if s == 'clavicle' else o
        if t is None and s != 'Root': t = 'ha' if s.startswith('thumb') else 'fg'; seg[k] = np.zeros(n)
        for i, w in L:
            if k in seg: seg[k][i] = w
            if s == 'spine_02': W[i, B['ch']] += w * 0.6; W[i, B['ab']] += w * 0.4
            elif t: W[i, B[t + o]] += w
    eyes = used('helper-l-eye', 'helper-r-eye') + [i for k in F if 'eyelash' in k for i in used(k)]; W[eyes] = 0; W[eyes, B['hd']] = 1; W /= np.maximum(W.sum(1, keepdims=True), 1e-9)
    # ---- into the game's skeleton
    wide = 0.232 if fem else 0.275; hs = 0.93; shy = 1.9 if fem else 1.91; leg = 0.108 if fem else 0.116; body = np.array(used('body')); ground = V[body, 1].min(); hipS, shS, nkS = J('l-upper-leg'), J('l-shoulder'), J('neck'); k = 1.30 / (hipS[1] - ground); O = {}; N = {}; K = (tall or 2.54) / (V[body, 1].max() - ground)
    if kid: wide, leg = shS[0] * k * 1.06, abs(hipS[0]) * k
    X = np.zeros((len(BONES), n, 3))
    def limb(b, a, c, ta, tc, kc, dst=None):
        u = unit(c - a); L = np.linalg.norm(c - a); v = unit(tc - ta); L2 = np.linalg.norm(tc - ta); R = between(u, v); d = (V if dst is None else dst) - a; par = d @ u; r = ta + np.outer(par * (L2 / L), v) + (d - np.outer(par, u)) @ R.T * kc; X[B[b]] = r; O[b] = ta; N[b] = (ta, v, L / L2, 1 / kc); return lambda p: ta + v * ((p - a) @ u) * (L2 / L) + R @ ((p - a) - u * ((p - a) @ u)) * kc
    # trunk: one even mapping, so the belly stays smooth
    t = np.clip((V[:, 1] - hipS[1]) / (shS[1] - hipS[1]), -0.4, 1.35); cz = hipS[2] + (shS[2] - hipS[2]) * t; kx = k * 0.96 + (wide / shS[0] - k * 0.96) * np.clip(t, 0, 1) ** 1.5
    kx = kx * (1 if fem else 1 + 0.13 * np.exp(-((t - 0.6) / 0.45) ** 2)); trunk = np.stack([V[:, 0] * kx, 1.30 + (V[:, 1] - hipS[1]) * 0.75 / (nkS[1] - hipS[1]), (V[:, 2] - cz) * k * (0.9 if fem else 1.06)], 1)
    for b, o in [('pel', A3(0, 1.32, 0)), ('ab', A3(0, 1.42, 0)), ('ch', A3(0, 1.64, 0))]: X[B[b]] = trunk; O[b] = o
    # head: the same size as before, so every hat and hairstyle still fits
    hv = body[W[body, B['hd']] > 0.98]; H = V[hv]; eye = J('l-eye'); top = H[:, 1].max(); chin = H[(H[:, 2] > eye[2] - 0.35) & (np.abs(H[:, 0]) < 0.15), 1].min(); crown = H[H[:, 1] > eye[1] + 0.55]; hx = np.abs(crown[:, 0]).max(); zb, zf = crown[:, 2].min(), crown[:, 2].max()
    sy = 0.415 * hs / (top - chin); sx = (0.143 if fem else 0.146) * hs / hx; sz = 0.345 * hs / (zf - zb); hmap = lambda p: np.stack([p[..., 0] * sx, 2.155 + (p[..., 1] - chin) * sy, 0.005 + (p[..., 2] - (zb + zf) / 2) * sz], -1); X[B['hd']] = hmap(V); O['hd'] = A3(0, 2.153, 0.01); lin = A3(sx, sy, sz)
    limb('nk', J('neck'), J('head'), A3(0, 2.05, -0.02), hmap(J('head')), k * (0.94 if fem else 1.14)); O['nk'] = A3(0, 2.08, -0.01)
    for s, q, e in [('l', 'r', -1), ('r', 'l', 1)]:
        sh, el, wr = J(q + '-shoulder'), J(q + '-elbow'), J(q + '-hand'); limb('ua' + s, sh, el, A3(e * wide, shy, 0), A3(e * wide, shy - 0.42, 0), k * (1 if fem else 1.12)); limb('fa' + s, el, wr, A3(e * wide, shy - 0.42, 0), A3(e * wide, shy - 0.8, 0), k * (0.98 if fem else 1.1))
        kn = J(q + '-finger-3-1'); u = unit(wr - el); hk = k * 0.92; f = limb('ha' + s, wr, wr + u, A3(e * wide, shy - 0.8, 0), A3(e * wide, shy - 0.8 - hk, 0), hk); X[B['fg' + s]] = X[B['ha' + s]]; O['fg' + s] = f(kn)
        # let the fingers curl a little, as a resting hand does
        mid = unit(f(J(f'{q}-finger-3-4')) - f(J(f'{q}-finger-3-1')))
        for d in (2, 4, 5): # close the spread hand
            nm = {2: 'index', 4: 'ring', 5: 'pinky'}[d]; o = f(J(f'{q}-finger-{d}-1')); v = unit(f(J(f'{q}-finger-{d}-4')) - o); R = between(v, unit(v * 0.3 + mid * 0.7)); w = np.clip(seg[f'{nm}_01_{q}'] + seg[f'{nm}_02_{q}'] + seg[f'{nm}_03_{q}'], 0, 1); Y = X[B['fg' + s]]; Y += w[:, None] * ((Y - o) @ R.T + o - Y)
        for d in (2, 3, 4, 5):
            a, z = f(J(f'{q}-finger-{d}-1')), f(J(f'{q}-finger-{d}-4')); ax = unit(np.cross(unit(z - a), unit(f(J(f'{q}-finger-2-1')) - f(J(f'{q}-finger-5-1'))))); ax = unit(f(J(f'{q}-finger-2-1')) - f(J(f'{q}-finger-5-1')))
            nm = {2: 'index', 3: 'middle', 4: 'ring', 5: 'pinky'}[d]; Y = X[B['fg' + s]]; w3 = seg[f'{nm}_03_{q}']; w2 = seg[f'{nm}_02_{q}'] + w3; w1 = seg[f'{nm}_01_{q}'] + w2
            for w, j, an in ((w3, 3, 0.34), (w2, 2, 0.42), (w1, 1, 0.16 + 0.05 * d)): o = f(J(f'{q}-finger-{d}-{j}')); R = rot(ax, an * e * CURL); Y += np.clip(w, 0, 1)[:, None] * ((Y - o) @ R.T + o - Y)
        hp, knee, an = J(q + '-upper-leg'), J(q + '-knee'), J(q + '-ankle'); limb('t' + s, hp, knee, A3(e * leg, 1.30, 0), A3(e * leg, 0.68, 0), k * 0.97); limb('s' + s, knee, an, A3(e * leg, 0.68, 0), A3(e * leg, 0.08, 0), k * 0.97)
        fm = lambda p: np.stack([e * leg + (p[..., 0] - an[0]) * k * 0.95, 0.08 + (p[..., 1] - an[1]) * 0.08 / (an[1] - ground), (p[..., 2] - an[2]) * k * 0.9], -1); X[B['f' + s]] = X[B['to' + s]] = fm(V); O['f' + s] = A3(e * leg, 0.08, 0); O['to' + s] = fm(J(q + '-foot-1'))
    P = np.einsum('vb,bvc->vc', W, X); cap = (2.055 if fem else 2.07) - (np.abs(P[:, 0]) - 0.07) * (0.62 if fem else 0.5); over = (P[:, 1] > cap) & (np.abs(P[:, 0]) > 0.07) & (W[:, B['hd']] < 0.3); P[over, 1] = cap[over] + (P[over, 1] - cap[over]) * 0.35 # shoulders slope
    L = lambda a, c: np.linalg.norm(J(c) - J(a)) * K; hipY = L('l-upper-leg', 'l-knee') + L('l-knee', 'l-ankle') + (J('l-ankle')[1] - ground) * K; ty = K * (nkS[1] - hipS[1]) / 0.75; zz = k * (0.95 if fem else 1.06) if not kid else k; D = {}; low = A3(0, -1, 0); hj = hmap(J('head')); wx = abs(shS[0]) * K * (1.06 if kid else 1)
    zf0 = 0.9 if fem else 1.06
    def body_(p): y = p[:, 1]; V1 = hipS[1] + (y - 1.30) * (nkS[1] - hipS[1]) / 0.75; t = np.clip((V1 - hipS[1]) / (shS[1] - hipS[1]), -0.4, 1.35); q = k * 0.96 + (wide / shS[0] - k * 0.96) * np.clip(t, 0, 1) ** 1.5; q = q * (1 if fem else 1 + 0.13 * np.exp(-((t - 0.6) / 0.45) ** 2)); return np.stack([p[:, 0] * K / q * (1 + ((1.06 if kid else 1) - 1) * np.clip(t, 0, 1)), hipY + (y - 1.30) * ty, p[:, 2] * K / (k * zf0)], 1)
    for b in ('pel', 'ab', 'ch'): D[b] = body_
    def along(b, o): ta, v, l, c = N[b]; return lambda p: o + np.outer((p - ta) @ v, v) * l * K + ((p - ta) - np.outer((p - ta) @ v, v)) * c * K
    D['nk'] = along('nk', body_(A3(0, 2.05, -0.02)[None])[0]); hd = D['nk'](hj[None])[0]; D['hd'] = lambda p: hd + (p - hj) * K / lin
    for s, q, e in (('l', 'r', -1), ('r', 'l', 1)):
        o = A3(e * wx, hipY + (shS[1] - hipS[1]) * K, 0); D['ua' + s] = along('ua' + s, o); o = o + low * L(q + '-shoulder', q + '-elbow'); D['fa' + s] = along('fa' + s, o); o = o + low * L(q + '-elbow', q + '-hand'); D['ha' + s] = D['fg' + s] = along('ha' + s, o)
        lx = e * abs(hipS[0]) * K; D['t' + s] = along('t' + s, A3(lx, hipY, 0)); D['s' + s] = along('s' + s, A3(lx, hipY - L(q + '-upper-leg', q + '-knee'), 0)); D['f' + s] = D['to' + s] = lambda p, e=e, lx=lx: np.stack([lx + (p[:, 0] - e * leg) * K / (k * 0.95), p[:, 1] * K * (J('l-ankle')[1] - ground) / 0.08, p[:, 2] * K / (k * 0.9)], 1)
    natural = lambda P, W: sum(W[:, i][:, None] * D[b](P) for i, b in enumerate(BONES)); O2 = np.array([D[b](O[b][None])[0] for b in BONES]); nat = dict(fit=natural, O=O2, leg=abs(hipS[0]) * K, heel=-0.07 * K / (k * 0.9), head=K / lin)
    mv = {k2: d * lin * W[:, B['hd']][:, None] for k2, d in face.items()}
    return dict(nat=nat, V=P, F=F, W=W, O=np.array([O[b] for b in BONES]), face=mv, k=k, wide=wide, shy=shy, leg=leg, eye=[hmap(J(s + '-eye')) for s in 'lr'], used=used)
CURL = -1

# ---- the same joints as src/render/rig.js, so a pose looks here as it will in the game
def joint(p, o, rx=0, ry=0, rz=0):
    a, b, c, d, e, f = math.cos(rx), math.sin(rx), math.cos(ry), math.sin(ry), math.cos(rz), math.sin(rz)
    R = np.array([[c * e, -c * f, d], [a * f + b * d * e, a * e - b * d * f, -b * c], [b * f - a * d * e, b * e + a * d * f, a * c]]); return p[0] @ R, p[0] @ np.array(o, float) + p[1]
def skin(V, W, M, O):
    out = np.zeros_like(V)
    for i, b in enumerate(BONES):
        w = W[:, i]
        if w.any(): R, t = M[b]; out += w[:, None] * ((V - O[i]) @ R.T + t)
    return out
