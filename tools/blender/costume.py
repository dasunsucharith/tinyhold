# What people wear, by nation and by time. Garments are cut from the body underneath, so they fit every build and move with it.
# blender --background --factory-startup --python tools/blender/costume.py -- <folder> <nation> [nation ...]
import sys, os; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import people as Q
from people import *
bump = lambda y, a, b: ss(y, a, b)
def hang(x, y): # which joints carry cloth at a place: chest, waist, hips, then both legs
    W = np.zeros((len(y), len(BONES))); ch = bump(y, 1.5, 1.72); ab = (1 - ch) * bump(y, 1.36, 1.47); th = 0.9 * bump(1.33 - y, 0, 0.5); sn = 0.86 * bump(0.74 - y, 0, 0.42); wq = 0.085 + 0.1 * bump(y, 0.35, 0.95); q = np.clip((x + wq) / (2 * wq), 0, 1); q = q * q * (3 - 2 * q); W[:, B['ch']] = ch; W[:, B['ab']] = ab; W[:, B['pel']] = (1 - ch - ab) * (1 - th)
    for k, e in (('l', 1 - q), ('r', q)): W[:, B['t' + k]] = th * e * (1 - sn); W[:, B['s' + k]] = th * e * sn
    return W
def paint(kind, c, c2, a, y, u, i, j): # patterns woven or printed into the cloth
    C = np.tile(lin(c), (len(a), 1)); k = lin(c2 if c2 is not None else c); s = a / math.tau
    if kind == 'check': m1, m2 = (s * 12) % 1 < 0.3, (y * 9) % 1 < 0.3; C[m1 ^ m2] = lin(c) * 0.5 + k * 0.5; C[m1 & m2] = k
    elif kind == 'plaid': m = ((s * 16) % 1 < 0.12) | ((y * 11) % 1 < 0.12); C[m] = k
    elif kind == 'stripe': C[(s * 22) % 1 < 0.28] = k
    elif kind == 'hoop': C[(y * 9) % 1 < 0.35] = k
    elif kind == 'dots': C[((j // 7 + i // 3) % 2 == 0) & (j % 7 == 3) & (i % 3 == 1)] = k
    elif kind == 'knit': # the patterned yoke of a Nordic jumper
        z = np.abs(((s * 26) % 1) - 0.5) * 2
        for y0, c0 in ((1.86, k), (1.76, lin(0xb03038)), (1.66, k)): m = (1 - ss(np.abs(y - y0 - 0.03 * (z - 0.5)), 0.011, 0.019))[:, None]; C = C * (1 - m) + c0 * m
        m = ((1 - ss(np.abs((y * 16) % 1 - 0.5), 0.1, 0.2)) * (1 - ss(np.abs((s * 26) % 1 - 0.5), 0.1, 0.2)) * (y < 1.6))[:, None]; C = C * (1 - m) + k * m
    elif kind == 'print': v = np.sin(s * math.tau * 9 + 2 * np.sin(y * 17)) + np.sin(y * 34 + 2 * np.sin(s * math.tau * 5)); m = ss(v, 0.55, 0.95)[:, None]; C = C * (1 - m) + k * m; m = ss(-v, 0.95, 1.3)[:, None]; C = C * (1 - m) + lin(c) * 0.4 * m
    elif kind == 'flower': row = np.floor(y * 7); u = (s * 13 + (row % 2) * 0.5) % 1 - 0.5; v = (y * 7) % 1 - 0.5; r = np.hypot(u * 1.0, v); t = np.arctan2(v, u); m = (1 - ss(r, 0.2 + 0.06 * np.cos(5 * t), 0.31 + 0.06 * np.cos(5 * t)))[:, None]; C = C * (1 - m) + k * m
    return C
def ring(c, top, bot, col, off=0.02, flare=0.0, pleat=0.0, count=26, wave=0.008, gap=0.0, pat=None, col2=None, trim=None, band=0.05, snug=0.02, drop=0.0, name='drape'):
    """Cloth going round the trunk and hanging from it: skirts, gowns, belts, long coats (gap opens the front)."""
    n = 168; r = max(3, int((top - bot) / 0.024)); g = np.linspace(gap, math.tau - gap, n + 1) if gap else np.arange(n) / n * math.tau; m = len(g); ys = np.linspace(top, bot, r + 1); P, C, last = [], [], None
    for i, y in enumerate(ys):
        S = reach(c['HL'], np.full(m, y), g) + off
        if last is not None: S = np.maximum(S, last - snug * (ys[0] - ys[1]) * 10 * (3 if y > 1.4 else 1))
        S = (S + np.roll(S, 1) + np.roll(S, -1)) / 3 if not gap else S; last = S; d = top - y; low = max(0, min(top, 1.42) - y); R = S + flare * low + pleat * min(1, low * 2.5) * np.sin(g * count) + wave * min(1, low * 1.4) * np.sin(g * 6 + y * 4); u = i / r; yy = y - drop * np.cos(g) * (1 if u > 0.98 else 0); P.append(np.stack([np.sin(g) * R, np.full(m, y) if not drop else yy, np.cos(g) * R], 1)); K = paint(pat, col, col2, g, np.full(m, y), u, np.full(m, i), np.arange(m))
        if trim is not None and y < bot + band: K[:] = lin(trim)
        if trim is not None and gap: K[:3] = K[-3:] = lin(trim)
        C.append(K)
    P, C = np.concatenate(P), np.concatenate(C); f = []; w = m if not gap else m - 1
    for i in range(r):
        for j in range(w): a, b = i * m + j, i * m + (j + 1) % m; f.append([a, a + m, b + m, b])
    W = hang(P[:, 0], P[:, 1]); N0 = len(P); P2, f2, W2 = rim(P, f, W, 0.009); c['parts'].append(Part(name, P2, f2, W2, np.concatenate([C, np.tile(lin(trim if trim is not None else col) * 0.8, (len(P2) - N0, 1))]), 'cloth'))
def top(c, col, slv=0.26, low=1.3, loose=0.016, wide=None, neck=2.07, scoop=False, vee=None, front=None, trim=None, pat=None, col2=None, buttons=None, cuffc=None, arms=None, puff=0.0, bare=False):
    """A shirt, blouse, tunic top or coat. slv is how far the sleeve goes down the arm: .2 short, .42 elbow, .76 wrist."""
    wide = wide if wide is not None else 0.05 if slv > 0.6 else 0.1; h, V, y = c['h'], c['V'], c['y']; shy = h['shy']; sleeve = shy - slv; torso = (c['Aw'] < 0.5) | (y > sleeve); col0 = y < neck + V[:, 2] * -0.35
    if scoop: col0 = (y < neck - 0.02 - 0.55 * np.clip(V[:, 2] - 0.02, 0, 1)) & ~((np.abs(V[:, 0]) < 0.1) & (y > 1.92) & (V[:, 2] > 0.05))
    def colour(e):
        K = paint(pat, col, col2, np.arctan2(e[:, 0], e[:, 2]) + math.pi, e[:, 1], 0, (e[:, 1] * 40).astype(int), (np.arctan2(e[:, 0], e[:, 2]) * 26).astype(int) + 100); A = np.abs(e[:, 0]) > h['wide'] - 0.05
        if arms is not None: K[(np.abs(e[:, 0]) > h['wide'] - 0.085) & (e[:, 1] < shy + 0.1)] = lin(arms)
        if vee: yb, inner, edge = vee; q = (e[:, 1] - yb) * 0.23; f = (e[:, 2] > 0) & (e[:, 1] > yb - 0.1); x = np.abs(e[:, 0]); m = (f * (1 - ss(x, q + 0.019, q + 0.027)))[:, None]; K = K * (1 - m) + lin(edge) * m; m = (f * (1 - ss(x, q - 0.004, q + 0.004)))[:, None]; K = K * (1 - m) + lin(inner) * m
        if front is not None: K[(e[:, 2] > 0) & (np.abs(e[:, 0]) < 0.06) & (e[:, 1] < 1.98)] = lin(front)
        if trim is not None: K[(e[:, 1] > neck - 0.05 - 0.35 * e[:, 2]) & ~A] = lin(trim); K[A & (e[:, 1] < sleeve + 0.035)] = lin(trim)
        if cuffc is not None: K[A & (e[:, 1] < sleeve + 0.05)] = lin(cuffc)
        return K
    off = lambda e, a: np.where(a > 0.5, 0.012 + wide * np.clip(shy - 0.03 - e[:, 1], 0, 0.8) + puff * G(e[:, 1] - shy + 0.08, 0.09), loose + (0.02 + loose) * (1 - ss(e[:, 1], 1.2, 1.75)) * (low < 1.35))
    sh = c['shell']('top', (c['Aw'] < 0.3 if bare else torso) & col0 & (c['Hd'] < 0.2) & ((c['Aw'] > 0.5) | (y > (low + 0.02 if low < 1.39 else low - 0.05))), off, colour, 8, (lambda e, a: c['wrinkle'](e, a) * 0.8), hem=low if low < 1.4 else 0, sleeve=sleeve, fine=bool(vee or pat)); c['cover'] += [('body', low + 0.06, neck - 0.14, scoop), ('arm', sleeve + 0.05, 2.2, False)]; c['top'] = sh
    if buttons is not None:
        Tr = tree(sh.V, sh.F)
        for j in range(5):
            p = Tr.ray_cast(Vector((0.012, (vee[0] if vee else 1.95) - 0.02 - j * 0.11, 0.7)), Vector((0, 0, -1)))[0]
            if p: b = bead(np.array(p), 0.0095, 'ch', lin(buttons), 'cloth'); b.W = hang(b.V[:, 0], b.V[:, 1]); c['parts'].append(b)
def gown(c, col, bot, topy=1.47, belt=None, **k): ring(c, topy, bot, col, **{**dict(off=0.028, flare=0.06), **k}); topy > 1.7 and c.setdefault('gowns', []).append(c['parts'][-1]); c['cover'].append(('body', bot + 0.07, min(topy - 0.02, 1.93), False)); belt is not None and ring(c, 1.485, 1.42, belt, off=0.044, wave=0, snug=0)
def legs(c, col, cuff=0.13, loose=0.02, pat=None, col2=None, gather=0.0):
    V, y = c['V'], c['y']; off = lambda e, a: 0.012 + loose * ss(1.3 - e[:, 1], 0, 0.5) * (1 - gather * G(e[:, 1] - cuff, 0.09)); colour = lambda e: paint(pat, col, col2, np.arctan2(e[:, 0], e[:, 2]) + math.pi, e[:, 1], 0, (e[:, 1] * 40).astype(int), (e[:, 0] * 90).astype(int) + 100)
    c['shell']('legs', (c['Aw'] < 0.3) & (y > cuff - 0.03) & (y < 1.5), off, colour, 6, lambda e, a: c['wrinkle'](e, a) * 0.7 + 0.004 * np.sin(e[:, 1] * 50 + e[:, 0] * 9) * G(e[:, 1] - 0.68, 0.12), cuff=cuff); c['cover'].append(('body', cuff + 0.07, 1.44, False))
def shoes(c, col, high=0.1, sole=0x2a2420):
    W, y = c['W'], c['y']; ft = W[:, [B[k] for k in ('fl', 'fr', 'tol', 'tor', 'sl', 'sr')]].sum(1); c['shell']('shoes', (ft > 0.7) & (y < high + 0.03) & ~((y < 0.065) & (c['V'][:, 2] > 0.07)), lambda e, a: np.full(len(e), 0.013), lambda e: np.where((e[:, 1] < 0.012)[:, None], lin(sole), lin(col)), 10, lambda e, a: 0 * a, cuff=high)
    V = c['V']
    for s_, bs in ((-1, ('fl', 'tol')), (1, ('fr', 'tor'))): # one smooth cap over the toes
        i = np.where((W[:, [B[k] for k in bs]].sum(1) > 0.6) & (y < 0.085) & (V[:, 2] > 0.02) & np.isin(np.arange(len(V)), c['h']['used']('body')))[0]; bm = bmesh.new(); o = V[i].mean(0)
        for p in V[i]: d = p - o; bm.verts.new(Vector(p + d / (np.linalg.norm(d) + 1e-9) * 0.013))
        r = bmesh.ops.convex_hull(bm, input=bm.verts); bmesh.ops.delete(bm, geom=[v for v in bm.verts if not v.link_faces], context='VERTS'); bm.verts.index_update(); P = np.array([list(v.co) for v in bm.verts]); F = [[v.index for v in f.verts] for f in bm.faces]; bm.free(); w = np.zeros((len(P), len(BONES))); toe = c['h']['O'][B[bs[1]]][2]; k = ss(P[:, 2], toe - 0.03, toe + 0.03); w[:, B[bs[0]]] = 1 - k; w[:, B[bs[1]]] = k; P[:, 1] = np.maximum(P[:, 1], -0.006)
        c['parts'].append(Part('toecap', P, F, w, np.where((P[:, 1] < 0.008)[:, None], lin(sole), lin(col)), 'cloth'))
    c['cover'].append(('body', -1, high - 0.025, False))
def cape(c, col, bot=0.55, gap=0.85, trim=None, flare=0.05, pat=None, col2=None): # a cloak over both shoulders, open in front
    h = c['h']; n = 120; g = np.linspace(gap, math.tau - gap, n); ys = np.concatenate([np.linspace(2.075, 1.9, 9), np.linspace(1.87, bot, 44)]); P, C = [], []; X, Zb = h['wide'] + 0.105, 0.2
    for i, y in enumerate(ys):
        t = np.clip((2.075 - y) / 0.175, 0, 1); d = max(0, 1.86 - y); a = 0.1 + (X - 0.1) * t ** 0.62 + flare * d; b = 0.1 + (Zb - 0.1) * t ** 0.7 + (flare + 0.05) * d; e = 2.4; R = (np.abs(np.sin(g) / a) ** e + np.abs(np.cos(g) / b) ** e) ** (-1 / e); R = R + (0.006 + 0.03 * min(1, d)) * np.sin(g * 11 + 0.5) * min(1, d * 2 + 0.1); P.append(np.stack([np.sin(g) * R, np.full(n, y), np.cos(g) * R - 0.012], 1)); K = paint(pat, col, col2, g, np.full(n, y), 0, np.full(n, i), np.arange(n))
        if trim is not None: K[:4] = K[-4:] = lin(trim)
        if trim is not None and y < bot + 0.05: K[:] = lin(trim)
        C.append(K)
    P, C = np.concatenate(P), np.concatenate(C); m = n; f = [[i * m + j, (i + 1) * m + j, (i + 1) * m + j + 1, i * m + j + 1] for i in range(len(ys) - 1) for j in range(m - 1)]; W = np.zeros((len(P), len(BONES))); y = P[:, 1]; lo = ss(1.7 - y, 0, 0.5); W[:, B['ch']] = 1 - lo; leg = 0.3 * ss(1.1 - y, 0, 0.6); W[:, B['pel']] = lo * (1 - leg); W[:, B['tl']] = W[:, B['tr']] = lo * leg / 2
    N0 = len(P); P2, f2, W2 = rim(P, f, W, 0.01); c['parts'].append(Part('cape', P2, f2, W2, np.concatenate([C, np.tile(lin(col) * 0.7, (len(P2) - N0, 1))]), 'cloth')); c['parts'].append(bead(np.array([0.0, 1.985, 0.135]), 0.016, 'ch', lin(0xd9a83c), 'gold'))
def rings(c, cols, r0=0.122, step=0.0165, thick=0.0085, mat='cloth'): # beadwork lying on the shoulders, or a broad collar
    T = c['T']
    for i, col in enumerate(cols):
        r = r0 + i * step; path = []
        for a in np.arange(56) / 56 * math.tau: x, z = math.sin(a) * r * (1.12 if i else 1), math.cos(a) * r - 0.012; p = T.ray_cast(Vector((x, 2.12, z)), Vector((0, -1, 0)))[0]; path.append([x, (p.y if p and p.y > 1.7 else 1.95) + 0.013, z])
        path = np.array(path)
        for _ in range(12): path[:, 1] = (np.roll(path[:, 1], 1) + np.roll(path[:, 1], -1)) / 4 + path[:, 1] / 2
        path[:, 1] = np.maximum(path[:, 1], np.interp(r, [0.1, 0.3], [2.03, 1.9]) - 0.13 * np.clip(np.cos(np.arange(56) / 56 * math.tau), 0, 1)); b = Bits(); b.tube(path, thick, lin(col), True); v = np.array(b.V); W = np.zeros((len(v), len(BONES))); W[:, B['ch']] = 1; c['parts'].append(Part('beads', v, b.F, W, np.array(b.C), mat))
def spin(c, prof, col, bone='hd', sx=1.0, sz=1.16, z0=0.0, tilt=0.0, ridge=0.0, count=20, mat='cloth', cols=None, name='hat'): # anything turned on a wheel: hats, turbans
    n = 48; P, C = [], []; g = np.arange(n) / n * math.tau
    for i, (r, y) in enumerate(prof): R = r * (1 + ridge * np.sin(g * count + i * 1.3)); P.append(np.stack([np.sin(g) * R * sx, y + tilt * np.cos(g) * r, np.cos(g) * R * sz + z0], 1)); C.append(np.tile(lin(cols[i] if cols else col), (n, 1)))
    P, C = np.concatenate(P), np.concatenate(C); f = [[i * n + j, (i + 1) * n + j, (i + 1) * n + (j + 1) % n, i * n + (j + 1) % n] for i in range(len(prof) - 1) for j in range(n)]; W = np.zeros((len(P), len(BONES))); W[:, B[bone]] = 1; c['parts'].append(Part(name, P, f, W, C, mat))
def hat(c, kind, col=0x333333, col2=None):
    k2 = col2 if col2 is not None else col
    if kind == 'straw': spin(c, [(0.17, 2.445), (0.33, 2.425), (0.335, 2.432), (0.175, 2.462), (0.172, 2.5), (0.165, 2.57), (0.13, 2.603), (0.0, 2.608)], col, cols=[col] * 4 + [k2, col, col, col], z0=-0.005, tilt=-0.06)
    if kind == 'cone': spin(c, [(0.36, 2.41), (0.365, 2.418), (0.25, 2.515), (0.12, 2.61), (0.0, 2.665)], col, sz=1.0, ridge=0.012, count=24)
    if kind == 'top': spin(c, [(0.165, 2.46), (0.245, 2.452), (0.247, 2.462), (0.168, 2.478), (0.166, 2.505), (0.16, 2.66), (0.168, 2.74), (0.0, 2.744)], col, cols=[col] * 3 + [k2, k2, col, col, col], tilt=-0.03)
    if kind == 'bowler': spin(c, [(0.165, 2.455), (0.23, 2.452), (0.234, 2.466), (0.17, 2.475), (0.172, 2.52), (0.15, 2.59), (0.09, 2.625), (0.0, 2.635)], col, cols=[col] * 3 + [k2, col, col, col, col], tilt=-0.03)
    if kind == 'flat': spin(c, [(0.16, 2.44), (0.205, 2.47), (0.21, 2.5), (0.17, 2.55), (0.08, 2.575), (0.0, 2.578)], col, tilt=-0.1, z0=0.015); spin(c, [(0.16, 2.452), (0.205, 2.442), (0.2, 2.452), (0.1, 2.47)], col, tilt=-0.03, z0=0.045)
    if kind == 'beanie': spin(c, [(0.172, 2.415), (0.186, 2.42), (0.186, 2.465), (0.178, 2.47), (0.172, 2.53), (0.13, 2.595), (0.05, 2.625), (0.0, 2.628)], col, cols=[k2] * 3 + [col] * 5, ridge=0.012, count=34); V, F = ball((0, 2.645, -0.0), (0.04, 0.036, 0.04)); W = np.zeros((len(V), len(BONES))); W[:, B['hd']] = 1; c['parts'].append(Part('pom', V, F, W, lin(k2), 'cloth'))
    if kind == 'kofia': spin(c, [(0.166, 2.445), (0.17, 2.5), (0.165, 2.57), (0.15, 2.59), (0.0, 2.596)], col, cols=[k2, col, k2, col, col])
    if kind == 'fez': spin(c, [(0.166, 2.45), (0.16, 2.52), (0.135, 2.66), (0.128, 2.665), (0.0, 2.667)], col); b = Bits(); b.tube([(0, 2.67, 0), (-0.07, 2.672, -0.07), (-0.11, 2.62, -0.12), (-0.115, 2.52, -0.13)], 0.007, lin(0x1c1c20)); W = np.zeros((len(b.V), len(BONES))); W[:, B['hd']] = 1; c['parts'].append(Part('tassel', np.array(b.V), b.F, W, np.array(b.C), 'cloth'))
    if kind == 'turban':
        spin(c, [(0.165, 2.5), (0.15, 2.56), (0.1, 2.6), (0.0, 2.612)], k2, ridge=0.02, count=9)
        for i in range(7): b = Bits(); t = np.arange(48) / 48 * math.tau; u = i / 6; r = 0.158 + 0.028 * math.sin(math.pi * (0.25 + 0.7 * u)); w = 1.5 * (1 if i % 2 else -1); b.tube([(math.sin(a) * r, 2.44 + 0.095 * u + 0.02 * math.sin(a + i) * w * 2 + 0.018 * math.cos(a) * w, math.cos(a) * r * 1.16) for a in t], 0.03, lin(col) * (1 - 0.1 * (i % 2)), True); W = np.zeros((len(b.V), len(BONES))); W[:, B['hd']] = 1; c['parts'].append(Part('turban', np.array(b.V), b.F, W, np.array(b.C), 'cloth'))
    if kind == 'band': spin(c, [(0.172, 2.45), (0.18, 2.455), (0.18, 2.485), (0.172, 2.49)], col, tilt=-0.03, mat='cloth')
    if kind == 'feathers':
        hat(c, 'band', k2)
        for i in range(17): a = -1.5 + 3.0 * i / 16; o = np.array([math.sin(a) * 0.175, 2.47, math.cos(a) * 0.2]); d = unit([math.sin(a) * 0.42, 1, math.cos(a) * 0.12]); s = unit(np.cross(d, [0, 0, 1])); L = 0.17 + 0.05 * math.cos(a); P = [o + d * L * u + s * w * q for u, w in ((0, 0.006), (0.35, 0.02), (0.75, 0.022), (1, 0.004)) for q in (-1, 1)]; W = np.zeros((8, len(BONES))); W[:, B['hd']] = 1; K = np.array([lin([col, 0xe2b13a, 0x2f7f9a][i % 3])] * 6 + [lin(0x20202a)] * 2); c['parts'].append(Part('feather', np.array(P), [[2 * j, 2 * j + 1, 2 * j + 3, 2 * j + 2] for j in range(3)], W, K, 'cloth'))
def ball(o, r): b = bead(np.zeros(3), 1, 'hd', np.ones(3), 'x'); return b.V * np.array(r) + np.array(o), b.F
def locks(c, col, low=1.95, gap=0.95, r=0.158, wavy=0.0, mat='hair'): # hair, a wig or a veil falling round the back and sides of the head
    n = 90; g = np.linspace(gap, math.tau - gap, n); ys = np.linspace(2.47, low, 30); P, C = [], []; fall_ = mat == 'cloth'
    for i, y in enumerate(ys): u = i / 29; R = r + 0.012 * math.sin(u * 3) + (0.05 * u - 0.045 * max(0, 1 - u * 7) if fall_ else 0.0) + 0.0045 * np.sin(g * 34 + wavy * 3 * np.sin(y * 20)) + wavy * 0.012 * np.sin(y * 34 + g * 3); pull = 1 - 0.2 * ss(2.25 - y, 0, 0.2) * (0 if fall_ else 1); P.append(np.stack([np.sin(g) * R * pull, np.full(n, y), np.cos(g) * R * 1.14 - 0.012 - 0.02 * u], 1)); C.append(np.tile(lin(col), (n, 1)) * (1 + 0.35 * np.sin(g * 34) * (not fall_))[:, None])
    P, C = np.concatenate(P), np.concatenate(C); f = [[i * n + j, (i + 1) * n + j, (i + 1) * n + j + 1, i * n + j + 1] for i in range(29) for j in range(n - 1)]; W = np.zeros((len(P), len(BONES))); k = 0.8 * ss(2.18 - P[:, 1], 0, 0.2); W[:, B['hd']] = 1 - k; W[:, B['ch']] = k; N0 = len(P); P2, f2, W2 = rim(P, f, W, 0.012); c['parts'].append(Part('veil' if fall_ else 'mane', P2, f2, W2, np.concatenate([C, np.tile(lin(col), (len(P2) - N0, 1))]), mat))
def cowl(c, col, low=1.9): # cloth wrapped under the chin and over the shoulders
    n = 56; g = np.arange(n) / n * math.tau; P = []; T = c['T']
    for i, u in enumerate(np.linspace(0, 1, 14)): y = 2.235 - 0.06 * np.clip(np.cos(g), 0, 1) - (2.2 - low) * u; r = np.interp(u, [0, 0.35, 1], [0.142, 0.135, 0.255]); P.append(np.stack([np.sin(g) * r * 1.02, y, np.cos(g) * r * np.interp(u, [0, 0.4, 1], [1.0, 1.0, 0.72]) - 0.005 + 0.004 * np.sin(g * 9 + i)], 1))
    P = np.concatenate(P); f = [[i * n + j, (i + 1) * n + j, (i + 1) * n + (j + 1) % n, i * n + (j + 1) % n] for i in range(13) for j in range(n)]; W = np.zeros((len(P), len(BONES))); k = ss(2.2 - P[:, 1], 0, 0.14); W[:, B['hd']] = 1 - k; W[:, B['ch']] = k; c['parts'].append(Part('cowl', P, f, W, lin(col), 'cloth'))
def panel(c, prof, col, off=0.045, pat=None, col2=None, trim=None, flare=0.0, name='panel'): # a flat piece in front: apron, tie, sash end. prof: (height, half width)
    ys = np.linspace(prof[0][0], prof[-1][0], max(4, int(abs(prof[0][0] - prof[-1][0]) / 0.03))); m = 9; P, C = [], []; last = 0
    for i, y in enumerate(ys):
        w = np.interp(-y, [-p[0] for p in prof], [p[1] for p in prof]); x = np.linspace(-w, w, m); a = np.arctan2(x, 0.18); z = np.sqrt(np.maximum(reach(c['HL'], np.full(m, min(y, 1.86)), a) ** 2 - x * x, 0.002)) + off + flare * max(0, 1.42 - y) - max(0, y - 1.86) * 0.45; last = np.maximum(z, last - 0.002) if y < 1.45 else z; P.append(np.stack([x, np.full(m, y), last + 0.003 * np.sin(x * 60)], 1)); K = paint(pat, col, col2, x * 9 + 3, np.full(m, y), 0, np.full(m, i), np.arange(m))
        if trim is not None: K[[0, -1]] = lin(trim)
        if trim is not None and i > len(ys) - 3: K[:] = lin(trim)
        C.append(K)
    P, C = np.concatenate(P), np.concatenate(C); f = [[i * m + j, (i + 1) * m + j, (i + 1) * m + j + 1, i * m + j + 1] for i in range(len(ys) - 1) for j in range(m - 1)]; N0 = len(P); P2, f2, W2 = rim(P, f, hang(P[:, 0], P[:, 1]), 0.01); c['parts'].append(Part(name, P2, f2, W2, np.concatenate([C, np.tile(lin(col), (len(P2) - N0, 1))]), 'cloth'))
def over(c, col, trim=None, dots=None, **k): c['parts'] += fall(c['h'], c['V'], c['body'], c['parts'], col, col if trim is None else trim, dots, on=c.get('gowns', ()), **k)
def neckband(c, col): c['parts'].append(collar_(c['h'], c['V'], c['T'], lin(col)))
def lanka_skirt(c, frill=False, col=None):
    p = skirt(c['h'], c['fem'], frill=frill); c['cover'].append(('body', 0.17 if c['fem'] else 0.26, 1.42, False)); c['parts'].append(p)
    if col is not None: a = lin(col); r = p.col[:, 0] > p.col[:, 1] * 3; p.col[r] = a * (1.15 if frill else 1)
MAKE = dict(top=top, gown=gown, ring=ring, legs=legs, shoes=shoes, cape=cape, rings=rings, hat=hat, locks=locks, cowl=cowl, panel=panel, over=over, neckband=neckband, lanka=lanka_skirt)
def dress(c, items):
    c['cover'] = []
    for it in items:
        n, a, k = it[0], [x for x in it[1:] if not isinstance(x, dict)], next((x for x in it[1:] if isinstance(x, dict)), {})
        if not c['grown'] and n in ('hat', 'locks', 'cape', 'cowl'): continue
        MAKE[n](c, *a, **k)
    return c['cover']

# ---- faces, skin and hair of each nation: (skin tones, hair colours, eye colours, face, men's moustaches)
CAU, AFR, ASI = 'caucasian', 'african', 'asian'; BK, DB, BR, DBL, BL, RD = 0x1c1512, 0x2e1d14, 0x5a3620, 0x9a6c38, 0xc79a58, 0x8a3a1c
RACE = dict(
    lanka=([0x9a6a4c, 0x7e543a, 0xb0805e, 0x6a4530], [BK, BK, BK, BK], [0x4a2a16], {CAU: 0.5, AFR: 0.2, ASI: 0.3}),
    england=([0xd9a486, 0xd09a78, 0xddab90, 0xc78f6e], [BR, DBL, DB, RD], [0x5c7f9a, 0x5b6b42, 0x6a4a2c], {CAU: 1.0}),
    norway=([0xdeac92, 0xd6a184, 0xe0b098, 0xcf987a], [BL, DBL, BL, BR], [0x5f8db0, 0x6f93a0], {CAU: 1.0}),
    egypt=([0xb5835c, 0xa3704b, 0xbf9068, 0x8c5e3f], [BK, BK, BK, DB], [0x4a2e18], {CAU: 0.65, AFR: 0.35}),
    kenya=([0x6a4432, 0x573828, 0x774e3a, 0x4e3225], [BK, BK, BK, BK], [0x33200f], {AFR: 1.0}),
    brazil=([0xa8744f, 0xc79873, 0x7a4f37, 0xb98660], [BK, DB, BK, BR], [0x4a2e18, 0x5b4a2a], {CAU: 0.4, AFR: 0.35, ASI: 0.25}),
    japan=([0xd6a67e, 0xcd9a70, 0xdbae88, 0xc49068], [BK, BK, BK, DB], [0x38210f], {ASI: 1.0}))
N = dict
TIMES = ['Ancient', 'Middle ages', 'About 1900', 'Today']
# ---- the wardrobe: for each time, what a man and what a woman wear. o: hair style and other extras.
WEAR = dict(
  lanka=[
    ([('gown', 0xf1ead8, 0.34, N(topy=1.45, flare=0.03, trim=0xc8962e, pleat=0.006, belt=0xa8392e)), ('over', 0xf1ead8, N(trim=0xc8962e, end=0.6, wid=0.07)), ('rings', [0xe0b040, 0xc8962e])], N(tash=True)),
    ([('ring', 1.86, 1.56, 0x9c2f3a, N(off=0.014, wave=0, trim=0xe0b040, band=0.03)), ('gown', 0xdd8f2c, 0.12, N(trim=0xa8392e, pleat=0.008, belt=0xe0b040)), ('over', 0xe9c06a, N(trim=0xa8392e, wid=0.07, end=0.8)), ('rings', [0xe0b040, 0xe0b040, 0xc8962e], N(mat='gold')), ('cover', 1.6, 1.86)], N(style='bun')),
    ([('top', 0xf4eee0, N(slv=0.7, low=1.28, neck=2.08, trim=0xc8962e, front=0xe6d3a8)), ('gown', 0xf4eee0, 0.2, N(topy=1.44, trim=0xa8392e, pleat=0.012, flare=0.05, belt=0xa8392e)), ('hat', 'turban', 0xb8433a)], N()),
    ([('top', 0xf4eee0, N(slv=0.4, low=1.42, scoop=True, trim=0xb8433a)), ('lanka', N(col=0xb8862c)), ('lanka', N(frill=True, col=0xb8862c)), ('over', 0xd9a032, N(trim=0xa8392e, dots=0xf4eee0)), ('rings', [0xe0b040, 0xe0b040], N(mat='gold'))], N(style='bun')),
    ([('top', 0xf2ecdc, N(slv=0.74, low=1.16, neck=2.09, buttons=0xb08a3c, loose=0.02)), ('lanka',)], N()),
    ([('top', 0xf7f3e8, N(slv=0.72, low=1.24, neck=2.05, trim=0xe3d6b8, puff=0.03, scoop=True)), ('gown', 0x2f5fa0, 0.14, N(topy=1.44, pat='flower', col2=0xf1d9a0, trim=0xa8392e, off=0.02)), ('rings', [0xe0b040], N(mat='gold'))], N(style='bun')),
    None, None],
  england=[
    ([('legs', 0x6a5a40, N(cuff=0.16, loose=0.03)), ('top', 0x8a5a34, N(slv=0.72, low=1.3, neck=2.07)), ('gown', 0x8a5a34, 0.82, N(off=0.04, flare=0.12, belt=0x4a2f1c, trim=0xc09a5a)), ('cape', 0x4f6a44, N(bot=0.5, pat='plaid', col2=0x86965a)), ('shoes', 0x5a3c24)], N(tash=True)),
    ([('top', 0xb08a4c, N(slv=0.72, low=1.42, neck=2.06)), ('gown', 0xb08a4c, 0.13, N(pat='check', col2=0x7a4a2c, belt=0x5a3420, flare=0.1)), ('cape', 0x7a3a30, N(bot=0.7)), ('rings', [0xd9a83c], N(mat='gold')), ('shoes', 0x5a3c24)], N(style='bun')),
    ([('legs', 0x5a3a2c, N(cuff=0.1, loose=0.004)), ('top', 0x3f6a4a, N(slv=0.74, low=1.3, neck=2.08)), ('gown', 0x3f6a4a, 0.78, N(off=0.04, flare=0.12, belt=0x4a2f1c, pleat=0.01)), ('cowl', 0x8a3a2a), ('shoes', 0x4a3020, N(high=0.16))], N(tash=False)),
    ([('top', 0x7a3040, N(slv=0.76, low=1.42, scoop=True, trim=0xe8dcc0)), ('gown', 0x7a3040, 0.08, N(flare=0.13, pleat=0.012, count=18)), ('panel', [(1.46, 0.1), (1.2, 0.17), (0.32, 0.2)], 0xefe8d8, N(off=0.062, flare=0.14)), ('ring', 1.49, 1.45, 0xefe8d8, N(off=0.05, wave=0)), ('cowl', 0xf4efe4, N(low=1.97)), ('locks', 0xf4efe4, N(low=1.86, mat='cloth', gap=0.75, r=0.172)), ('shoes', 0x3a2a20)], N(style='scarf', cloth=0xf4efe4)),
    ([('legs', 0x4a4a52, N(cuff=0.085, loose=0.03, pat='stripe', col2=0x5c5c66)), ('top', 0x23262e, N(slv=0.77, low=1.36, neck=2.08, vee=(1.5, 0xefeae0, 0x14161c), buttons=0xb89a50, cuffc=0xefeae0)), ('ring', 1.44, 0.72, 0x23262e, N(gap=0.42, off=0.05, flare=0.1)), ('panel', [(1.99, 0.02), (1.95, 0.028), (1.6, 0.036), (1.54, 0.004)], 0x7a2030, N(off=0.04)), ('hat', 'top', 0x1c1e24, 0x4a2030), ('shoes', 0x1c1a1a)], N(tash=True)),
    ([('top', 0x35557a, N(slv=0.76, low=1.42, neck=2.12, trim=0xf2ecdc, buttons=0xf2ecdc, puff=0.045)), ('gown', 0x35557a, 0.05, N(flare=0.2, pleat=0.018, count=20, belt=0x1f2f48, trim=0x1f2f48)), ('hat', 'straw', 0xe0c88a, 0x7a2030), ('shoes', 0x1c1a1a)], N(style='bun')),
    ([('legs', 0x2f4668, N(cuff=0.085, loose=0.036)), ('top', 0xa8522e, N(slv=0.75, low=1.2, neck=2.09, trim=0x8a4022, loose=0.02)), ('shoes', 0xe8e4dc, N(sole=0xffffff))], N(tash=False)),
    ([('legs', 0x23262e, N(cuff=0.1, loose=0.004)), ('top', 0x3f6a5a, N(slv=0.75, low=1.24, neck=2.09, vee=(1.72, 0xf2ecdc, 0x355a4c), buttons=0x23262e, loose=0.018)), ('ring', 1.42, 0.86, 0x3f6a5a, N(gap=0.22, off=0.034, flare=0.05)), ('shoes', 0x5a3420, N(high=0.24)), ('locks', 'hair', N(low=2.02))], N(style='loose'))],
  norway=[
    ([('legs', 0x5a5248, N(cuff=0.14, loose=0.03, gather=0.6)), ('top', 0x3a5a7a, N(slv=0.74, low=1.3, neck=2.07, trim=0xc09a4a)), ('gown', 0x3a5a7a, 0.76, N(off=0.042, flare=0.13, belt=0x4a2f1c, trim=0xc09a4a)), ('cape', 0x5c4a3a, N(bot=0.42, trim=0xb8a68c)), ('shoes', 0x4a3424, N(high=0.18))], N(tash=True)),
    ([('top', 0xe8dfc8, N(slv=0.76, low=1.42, neck=2.06)), ('gown', 0xe8dfc8, 0.07, N(flare=0.08, pleat=0.01)), ('ring', 1.84, 0.3, 0xa03a34, N(off=0.046, flare=0.115, trim=0xd9a83c, band=0.05)), ('straps', 0xa03a34), ('rings', [0xc8622c, 0x4a8aa0], N(r0=0.12)), ('locks', 'hair', N(low=1.74)), ('shoes', 0x4a3424)], N(style='loose')),
    ([('legs', 0x4a4438, N(cuff=0.12, loose=0.008)), ('top', 0x7a4a2c, N(slv=0.75, low=1.3)), ('gown', 0x7a4a2c, 0.62, N(off=0.04, flare=0.1, belt=0x2f2018, trim=0x4a2c1a)), ('cape', 0x37424a, N(bot=0.4, trim=0x9a8a74)), ('cowl', 0x37424a), ('shoes', 0x3a2a1e, N(high=0.22))], N(tash=True)),
    ([('top', 0x4a6a8a, N(slv=0.76, low=1.42, neck=2.08, trim=0xe8dfc8)), ('gown', 0x4a6a8a, 0.06, N(flare=0.13, pleat=0.01, belt=0xc09a4a)), ('cape', 0x7a2f34, N(bot=0.35, trim=0xe8e0d0)), ('locks', 0xf0ebe0, N(low=1.9, mat='cloth', r=0.172, gap=0.8)), ('shoes', 0x3a2a1e)], N(style='scarf', cloth=0xf0ebe0)),
    ([('legs', 0x23283a, N(cuff=0.6, loose=0.02, gather=0.7)), ('socks', 0xf0ece0), ('top', 0xf4f0e6, N(slv=0.76, low=1.4, wide=0.08)), ('vest', 0xa52a30, 0xd9a83c), ('hat', 'flat', 0x23283a), ('shoes', 0x1c1a1a)], N(tash=False)),
    ([('top', 0xf6f2ea, N(slv=0.77, low=1.42, neck=2.09, wide=0.1, buttons=0xd9a83c)), ('gown', 0x1f2430, 0.07, N(flare=0.17, pleat=0.016, count=24, trim=0xa52a30, band=0.12)), ('vest', 0xa52a30, 0xd9a83c), ('panel', [(1.45, 0.09), (1.2, 0.16), (0.24, 0.19)], 0xf6f2ea, N(off=0.068, flare=0.19, pat='hoop', col2=0xe6d9c0, trim=0xd9a83c)), ('shoes', 0x1c1a1a)], N(style='bun')),
    ([('legs', 0x3a4048, N(cuff=0.085, loose=0.036)), ('top', 0x24364f, N(slv=0.76, low=1.2, neck=2.1, pat='knit', col2=0xf2efe8, trim=0xb03038, loose=0.024)), ('hat', 'beanie', 0xb03038, 0xf2efe8), ('shoes', 0x6a4a30, N(high=0.18))], N(tash=False)),
    ([('legs', 0x2a3448, N(cuff=0.1, loose=0.004)), ('top', 0xe2b22e, N(slv=0.76, low=1.24, neck=2.11, loose=0.028, buttons=0x3a4048)), ('ring', 1.42, 0.95, 0xe2b22e, N(off=0.045, flare=0.09, wave=0.004)), ('locks', 'hair', N(low=1.9)), ('shoes', 0x24364f, N(high=0.34))], N(style='loose'))],
  egypt=[
    ([('gown', 0xf4efe2, 0.74, N(topy=1.44, pleat=0.012, count=40, flare=0.05, belt=0xd9a83c)), ('panel', [(1.42, 0.05), (0.8, 0.1)], 0xe6c878, N(pat='hoop', col2=0x2f7f9a, off=0.05)), ('rings', [0x2f7f9a, 0xd9a83c, 0xa8392e, 0xd9a83c, 0x2f7f9a, 0xd9a83c]), ('locks', 0x17120f, N(low=2.07, gap=0.9))], N(tash=False)),
    ([('gown', 0xf4efe2, 0.1, N(topy=1.86, off=0.014, flare=0.01, pleat=0.004, count=44, trim=0xd9a83c, belt=0xa8392e)), ('straps', 0xf4efe2), ('rings', [0x2f7f9a, 0xd9a83c, 0xa8392e, 0xd9a83c, 0x2f7f9a, 0xd9a83c]), ('locks', 0x17120f, N(low=1.9, gap=0.85)), ('hat', 'band', 0xd9a83c)], N(style='loose')),
    ([('top', 0xe9e2cf, N(slv=0.72, low=1.42, neck=2.08, wide=0.17, trim=0x3f7a8a)), ('gown', 0xe9e2cf, 0.14, N(flare=0.07, pat='stripe', col2=0xd4c8a8, belt=0x3f7a8a)), ('hat', 'turban', 0xf4efe4, 0xa8392e), ('shoes', 0x8a5a34, N(high=0.07))], N(tash=True)),
    ([('top', 0x2f6a7a, N(slv=0.72, low=1.42, neck=2.08, wide=0.15, trim=0xd9a83c)), ('gown', 0x2f6a7a, 0.08, N(flare=0.08, trim=0xd9a83c, belt=0xd9a83c)), ('cowl', 0xefe6d2), ('locks', 0xefe6d2, N(low=1.6, mat='cloth', r=0.17, gap=0.85)), ('shoes', 0x8a5a34, N(high=0.07))], N(style='scarf', cloth=0xefe6d2)),
    ([('top', 0x8aa0b4, N(slv=0.74, low=1.42, neck=2.08, wide=0.14, pat='stripe', col2=0xe8e4d8)), ('gown', 0x8aa0b4, 0.12, N(flare=0.06, pat='stripe', col2=0xe8e4d8)), ('vest', 0x4a2f3a, 0xc8a050), ('hat', 'fez', 0xa52a2a), ('shoes', 0x5a3420, N(high=0.07))], N(tash=True)),
    ([('top', 0xc2406a, N(slv=0.74, low=1.42, neck=2.08)), ('gown', 0xc2406a, 0.1, N(flare=0.1, pat='flower', col2=0xf1d9a0, trim=0xe0b040)), ('cape', 0x24222a, N(bot=0.35, gap=0.7, flare=0.03)), ('cowl', 0x24222a), ('locks', 0x24222a, N(low=1.7, mat='cloth', r=0.17, gap=0.85))], N(style='scarf', cloth=0x24222a)),
    ([('legs', 0xb8a888, N(cuff=0.085, loose=0.036)), ('top', 0xf0f2f4, N(slv=0.4, low=1.22, neck=2.07, buttons=0x9aa4ae)), ('neckband', 0xf0f2f4), ('shoes', 0x5a3420)], N(tash=True)),
    ([('top', 0xf2ecdf, N(slv=0.75, low=1.24, neck=2.08, loose=0.02)), ('gown', 0x3f5a7a, 0.09, N(topy=1.44, off=0.018, flare=0.1, pleat=0.01)), ('cowl', 0xd98a7a), ('shoes', 0xe8e4dc)], N(style='scarf', cloth=0xd98a7a))],
  kenya=[
    ([('gown', 0x8a5a34, 0.78, N(topy=1.86, off=0.016, flare=0.05, trim=0x5a3820, belt=0x5a3820)), ('over', 0x8a5a34, N(trim=0x5a3820, end=0.7, wid=0.09)), ('rings', [0xe8dcc0, 0xa8392e])], N(style='crop', tash=False)),
    ([('gown', 0x9a6238, 0.36, N(topy=1.86, off=0.016, flare=0.07, trim=0xe8dcc0, band=0.035, belt=0xe8dcc0)), ('straps', 0x9a6238), ('rings', [0xe8dcc0, 0xa8392e, 0xe8dcc0, 0x6a4424]), ('hat', 'band', 0xe8dcc0)], N(style='crop')),
    ([('top', 0xf4f0e4, N(slv=0.74, low=1.42, neck=2.09, wide=0.13, trim=0xd9c89a)), ('gown', 0xf4f0e4, 0.12, N(flare=0.05)), ('hat', 'kofia', 0xf4f0e4, 0xb08a3c), ('shoes', 0x7a4a2c, N(high=0.06))], N(style='crop', tash=True)),
    ([('gown', 0x2f4a7a, 0.16, N(topy=1.86, off=0.016, flare=0.05, pat='hoop', col2=0xe6dcc0, trim=0xa8392e, belt=0xa8392e)), ('straps', 0x2f4a7a), ('over', 0xa8392e, N(trim=0xe6dcc0, wid=0.09, end=0.8)), ('rings', [0xd9a83c, 0xa8392e, 0xd9a83c])], N(style='scarf', cloth=0xa8392e)),
    ([('gown', 0xb8232e, 0.62, N(topy=1.86, off=0.016, flare=0.06, pat='plaid', col2=0x1c1c28, belt=0x1c1c28)), ('over', 0xb8232e, N(trim=0x1c1c28, end=0.8, wid=0.11)), ('rings', [0xf2efe8, 0x2f5fa0, 0xe2b13a, 0xb8232e, 0xf2efe8]), ('shoes', 0x5a3420, N(high=0.05))], N(style='crop', tash=False)),
    ([('gown', 0xe07a22, 0.18, N(topy=1.86, off=0.016, flare=0.06, pat='flower', col2=0x1f4a3a, trim=0x1f4a3a, band=0.12)), ('straps', 0xe07a22), ('rings', [0xf2efe8, 0xb8232e, 0x2f5fa0, 0xe2b13a, 0xf2efe8, 0xb8232e])], N(style='scarf', cloth=0xe07a22)),
    ([('legs', 0x3a4250, N(cuff=0.085, loose=0.036)), ('top', 0x1f7a5a, N(slv=0.28, low=1.2, neck=2.07, pat='print', col2=0xe2b13a, loose=0.022)), ('neckband', 0x1f7a5a), ('shoes', 0x4a3020)], N(style='crop', tash=False)),
    ([('top', 0x8a2a6a, N(slv=0.3, low=1.42, scoop=True, pat='print', col2=0xf0a03a, wide=0.3)), ('gown', 0x8a2a6a, 0.42, N(pat='print', col2=0xf0a03a, flare=0.16, belt=0x2a1c40)), ('shoes', 0xc8963c, N(high=0.06)), ('hat', 'turban', 0xf0a03a, 0x8a2a6a)], N(style='crop'))],
  brazil=[
    ([('gown', 0xb05a2c, 0.86, N(topy=1.44, flare=0.06, pat='hoop', col2=0xe2c890, belt=0xe2c890)), ('rings', [0xf2efe8, 0xb8232e, 0x20202a]), ('hat', 'feathers', 0xb8232e, 0xe2c890), ('locks', 'hair', N(low=2.08, gap=1.1))], N(tash=False, race=0)),
    ([('gown', 0xc8a468, 0.6, N(topy=1.86, off=0.015, flare=0.06, pat='hoop', col2=0xa8482c, belt=0xa8482c)), ('straps', 0xc8a468), ('rings', [0xb8232e, 0xf2efe8, 0x2f7f9a]), ('hat', 'band', 0xb8232e), ('locks', 'hair', N(low=1.8, gap=0.9))], N(style='loose', race=0)),
    ([('legs', 0x7a6248, N(cuff=0.5, loose=0.03, gather=0.5)), ('top', 0xeee6d2, N(slv=0.72, low=1.26, wide=0.14, vee=(1.76, 0xb98660, 0xe0d4b8))), ('ring', 1.47, 1.4, 0xa8392e, N(off=0.085, wave=0)), ('hat', 'straw', 0xdcc080, 0x4a2f1c)], N(tash=True)),
    ([('top', 0xf2ece0, N(slv=0.42, low=1.42, scoop=True, puff=0.04)), ('gown', 0x3f7a4a, 0.1, N(flare=0.17, pleat=0.016, count=22, trim=0xe2b13a, belt=0x7a2f34)), ('over', 0x7a2f34, N(trim=0xe2b13a, wid=0.1, end=0.6))], N(style='bun')),
    ([('legs', 0xf0eadc, N(cuff=0.085, loose=0.04)), ('top', 0xf0eadc, N(slv=0.76, low=1.2, neck=2.08, vee=(1.6, 0xffffff, 0xd8cfba), buttons=0x9a8a68, loose=0.024)), ('panel', [(1.99, 0.02), (1.95, 0.026), (1.66, 0.032), (1.61, 0.004)], 0x2f6a4a, N(off=0.045)), ('hat', 'straw', 0xf0e6c8, 0x20202a), ('shoes', 0x5a3420)], N(tash=True)),
    ([('top', 0xfaf7f0, N(slv=0.4, low=1.42, scoop=True, puff=0.05, wide=0.2, trim=0xe8e0cc)), ('gown', 0xfaf7f0, 0.08, N(flare=0.27, pleat=0.02, count=20, pat='hoop', col2=0xece4d2)), ('over', 0x2f7fa0, N(trim=0xf0c040, wid=0.09, end=0.7)), ('rings', [0xb8232e, 0xf0c040, 0xf2efe8]), ('hat', 'turban', 0xfaf7f0, 0xfaf7f0)], N(style='crop', race=2)),
    ([('shorts', 0x2f5fa0), ('top', 0xf2c81e, N(slv=0.26, low=1.2, neck=2.07, trim=0x1f7a3a)), ('shoes', 0xf2efe8, N(sole=0xffffff))], N(tash=False)),
    ([('top', 0xe05a4a, N(slv=0.12, low=1.42, scoop=True, pat='flower', col2=0xffe08a)), ('gown', 0xe05a4a, 0.62, N(flare=0.2, pat='flower', col2=0xffe08a, belt=0xe05a4a)), ('locks', 'hair', N(low=1.86, wavy=1.0)), ('shoes', 0xd9b070, N(high=0.05))], N(style='loose'))],
  japan=[
    ([('legs', 0xe8dfc8, N(cuff=0.34, loose=0.045, gather=0.8)), ('top', 0xe8dfc8, N(slv=0.74, low=1.3, wide=0.06, vee=(1.7, 0xf6f0e0, 0xa8482c))), ('gown', 0xe8dfc8, 0.92, N(off=0.045, flare=0.16)), ('ring', 1.485, 1.42, 0xa8482c, N(off=0.085, wave=0)), ('rings', [0x3f8a6a]), ('hat', 'band', 0xa8482c)], N(tash=False)),
    ([('gown', 0xb8483a, 0.08, N(flare=0.1, pleat=0.014, count=26, pat='stripe', col2=0xe8c890, off=0.02)), ('top', 0xe8dfc8, N(slv=0.76, low=1.24, wide=0.12, vee=(1.7, 0xf6f0e0, 0x3f6a5a), loose=0.024)), ('ring', 1.48, 1.42, 0x3f6a5a, N(off=0.085, wave=0)), ('rings', [0x3f8a6a, 0xd9a83c])], N(style='bun')),
    ([('gown', 0x3a4048, 0.12, N(topy=1.48, flare=0.12, pleat=0.018, count=14, off=0.034, belt=0x23262e)), ('top', 0x5a7a94, N(slv=0.7, low=1.42, wide=0.2, vee=(1.58, 0xf4f0e6, 0x3f5a70)))], N(style='bun2', tash=False)),
    ([('top', 0xd98a4a, N(slv=0.72, low=1.42, wide=0.2, vee=(1.62, 0xf4f0e6, 0xb8483a), pat='flower', col2=0xf6e6c0)), ('gown', 0xd98a4a, 0.08, N(flare=0.02, off=0.02, pat='flower', col2=0xf6e6c0, trim=0xb8483a, wave=0.004)), ('ring', 1.5, 1.4, 0x5a3a6a, N(off=0.04, wave=0)), ('locks', 'hair', N(low=1.6))], N(style='loose')),
    ([('top', 0x2f3a4a, N(slv=0.72, low=1.42, wide=0.2, vee=(1.56, 0xeee8da, 0x20262e))), ('gown', 0x2f3a4a, 0.12, N(flare=0.03, off=0.022, pat='stripe', col2=0x3e4a5c, wave=0.004)), ('ring', 1.47, 1.4, 0x8a6a3a, N(off=0.038, wave=0)), ('ring', 1.44, 0.7, 0x20242c, N(gap=0.42, off=0.045, flare=0.04)), ('hat', 'bowler', 0x20242c), ('shoes', 0xf0ece0, N(high=0.1, sole=0x8a6a44))], N(tash=True)),
    ([('top', 0x6a4a8a, N(slv=0.72, low=1.42, wide=0.24, vee=(1.7, 0xf4f0e6, 0xe8b0c0), pat='flower', col2=0xf0c0d0)), ('gown', 0x6a4a8a, 0.08, N(flare=0.02, off=0.02, pat='flower', col2=0xf0c0d0, trim=0xe8b0c0, wave=0.004)), ('ring', 1.66, 1.42, 0xc8963c, N(off=0.036, wave=0, pat='hoop', col2=0xe0b860)), ('ring', 1.56, 1.53, 0xb8303a, N(off=0.05, wave=0)), ('knot', 0xc8963c), ('shoes', 0xf0ece0, N(high=0.1, sole=0x8a6a44))], N(style='bun')),
    ([('legs', 0x2a3040, N(cuff=0.085, loose=0.036)), ('top', 0x2a3040, N(slv=0.77, low=1.2, neck=2.08, vee=(1.6, 0xf6f6f6, 0x1c2230), buttons=0x1c2230, cuffc=0xf6f6f6)), ('panel', [(1.99, 0.018), (1.95, 0.026), (1.68, 0.034), (1.63, 0.004)], 0x9a2f3a, N(off=0.042)), ('shoes', 0x1c1a1a)], N(tash=False)),
    ([('top', 0xf2dfe0, N(slv=0.74, low=1.4, neck=2.08, loose=0.02, buttons=0xffffff)), ('gown', 0x3a4a6a, 0.46, N(topy=1.46, flare=0.12, pleat=0.014, count=24)), ('locks', 'hair', N(low=2.06, gap=0.85)), ('shoes', 0x5a3a2c)], N(style='loose'))])
def straps(c, col): # over the shoulders, holding up a dress
    for q in (-1, 1):
        path = []
        for u in np.linspace(0, 1, 26): a = u * math.pi; d = Vector((0, math.sin(a) * 0.9 + 0.02, math.cos(a))).normalized(); o = Vector((q * 0.135, 1.86 - 0.02, -0.01)); p = c['T'].ray_cast(o + d * 0.3, -d)[0]; path.append(np.array(p) + np.array(d) * 0.012 if p else np.array(o) + np.array(d) * 0.13)
        for k in range(3): path = [path[0]] + [(path[i - 1] + 2 * path[i] + path[i + 1]) / 4 for i in range(1, 25)] + [path[-1]]
        b = Bits(); [b.tube([p + np.array([x, 0, 0]) for p in path], 0.0105, lin(col)) for x in (-0.018, 0, 0.018)]; W = np.zeros((len(b.V), len(BONES))); W[:, B['ch']] = 1; c['parts'].append(Part('strap', np.array(b.V), b.F, W, np.array(b.C), 'cloth'))
def vest(c, col, edge): top(c, col, slv=0.0, low=1.37, loose=0.034, neck=2.02, vee=(1.68, 0xf4f0e6, edge), buttons=edge, bare=True); c['cover'] = c['cover'][:-2]
def knot(c, col): V, F = ball((0, 1.56, -0.22), (0.13, 0.1, 0.05)); c['parts'].append(Part('knot', V, F, hang(V[:, 0], V[:, 1]), lin(col), 'cloth'))
def socks(c, col): c['shell']('socks', (c['Aw'] < 0.3) & (c['y'] > 0.05) & (c['y'] < 0.66), lambda e, a: np.full(len(e), 0.007), lin(col), 2, lambda e, a: 0 * a); c['cover'].append(('body', 0.09, 0.62, False))
def shorts(c, col): legs(c, col, cuff=0.76, loose=0.05)
# The first age and the last are worn by every nation; only the colours differ.
def first(a, b, bead, cold): # hides and furs, sewn with sinew, with bone and shell beads
    warm = [('legs', b, N(cuff=0.3, loose=0.02, gather=0.4)), ('shoes', b, N(high=0.16))] if cold else []
    return [(warm + [('gown', a, 0.72, N(topy=1.46, off=0.034, flare=0.09, trim=b, band=0.07, wave=0.02, belt=b)), ('over', a, N(trim=b, end=0.6, wid=0.1)), ('rings', [0xe8dcc0, bead])] + ([('cape', b, N(bot=0.75, trim=0xb8a68c))] if cold else []), N(tash=True)),
            (warm + [('gown', a, 0.52, N(topy=1.86, off=0.018, flare=0.08, trim=b, band=0.07, wave=0.016, belt=b)), ('straps', b), ('rings', [0xe8dcc0, bead, 0xe8dcc0]), ('locks', 'hair', N(low=1.9))] + ([('cape', b, N(bot=0.8, trim=0xb8a68c))] if cold else []), N(style='loose'))]
def last_(a, b, glow): # one close, seamless suit, with a lit seam at the neck, wrist and waist
    return [([('legs', b, N(cuff=0.09, loose=0.012)), ('top', a, N(slv=0.77, low=1.34, neck=2.12, trim=glow, loose=0.012, front=b, cuffc=glow)), ('ring', 1.47, 1.42, glow, N(off=0.034, wave=0)), ('ring', 1.42, 0.98, a, N(gap=0.5, off=0.034, flare=0.05, trim=glow, band=0.03)), ('shoes', a, N(high=0.3, sole=glow))], N(tash=False)),
            ([('legs', b, N(cuff=0.09, loose=0.004)), ('top', a, N(slv=0.77, low=1.42, neck=2.12, trim=glow, loose=0.01, cuffc=glow)), ('ring', 1.47, 1.42, glow, N(off=0.034, wave=0)), ('ring', 1.45, 0.66, a, N(off=0.03, flare=0.2, trim=glow, band=0.03, wave=0.004)), ('shoes', a, N(high=0.34, sole=glow))], N(style='bun'))]
for _n, _f, _l in (('lanka', (0xa8794a, 0x6a4526, 0xb8583a, 0), (0xf4f1ea, 0x8d2f45, 0xf0c050)), ('england', (0x8f6a48, 0x5a4230, 0x8a8f96, 1), (0xe6ebef, 0x2f4a6a, 0x7fdcff)), ('norway', (0x7c6450, 0x4a3c32, 0x6a8a9a, 1), (0xdfe8ee, 0x33506a, 0x9ff0ff)), ('egypt', (0xb48c5c, 0x7a5632, 0x2f7f9a, 0), (0xf5eedc, 0x2f6f86, 0xffd070)), ('kenya', (0xa06a3a, 0x5a3820, 0xa8392e, 0), (0xf2e6d4, 0x9a3a2a, 0xffb050)), ('brazil', (0xa87848, 0x6a4a2a, 0x2f8a5a, 0), (0xeef4ea, 0x1f7a5a, 0xffe070)), ('japan', (0x94704c, 0x5c4430, 0x3f8a6a, 1), (0xf0f0f4, 0x4a4a78, 0xffa0c0))):
    WEAR[_n] += first(*_f) + last_(*_l)
TIMES += ['First fires', 'Tomorrow']
MAKE.update(straps=straps, vest=vest, knot=knot, socks=socks, shorts=shorts, cover=lambda c, a, b: None)
def look(nation, time, fem, k=0, kid=False):
    tones, hairs, eyes, face = RACE[nation]; e = WEAR[nation][time * 2 + fem]; k = time + fem * 2 + k; items, o = e if e else (None, {}); k = o.get('race', k); hc = hairs[k % len(hairs)]; items = items and [tuple(hc if x == 'hair' and it[0] == 'locks' else x for x in it) for it in items]; r = dict(skin=tones[k % len(tones)], hair=hc, eyes=eyes[k % len(eyes)], mix=face, wear=items); r.update({a: b for a, b in o.items() if a != 'race'}); r.update(style='crop' if nation == 'kenya' else None, wear=items or (('top', 0xf4f6f8, N(slv=0.28, low=1.42, neck=2.08, buttons=0xb0b8c0)), ('gown', 0xf4f6f8, 0.62, N(flare=0.18, pleat=0.016, belt=0x24508a)), ('neckband', 0xf4f6f8)) if fem else r['wear']) if kid else None; return r

if __name__ == '__main__':
    AR = sys.argv[sys.argv.index('--') + 1:]; out, who = AR[0], AR[1:]; fresh(); sc, cam = stage((2000, 900), 24); mats = materials()
    pick = [int(x) for x in os.environ.get('TIMES', '0,1,2,3').split(',')]
    for nation in who:
        for t in pick: # one picture for each time: father, mother, son, daughter
            obs = []
            for n, (kind, x) in enumerate((('man', -1.0), ('woman', 0.0), ('boy', 0.88), ('girl', -1.85))):
                f = kind in ('woman', 'girl')
                try: h, parts = build(kind, None if nation == 'lanka' and t == 3 else look(nation, t, f, kid=n > 1))
                except Exception as e: import traceback; print('FAIL', nation, t, kind); traceback.print_exc(limit=-3); continue
                O = objects(parts, mats, f'{nation}{t}{kind}'); obs += O; M = pose(h, f, 0.06 if (t + n) % 2 else 0.56, 0.42, 0.6 + t, n); y = -feet(h, M)[:, 1].min(); show(h, parts, O, M, (x + 0.48, y, 0.12 * (n > 1)), smile=0.4)
            sc.render.resolution_x, sc.render.resolution_y = 900, 760; aim(cam, (0.6, -11.5, 1.75), (0, 0, 1.33), 105); sc.render.filepath = f'{out}/{nation}{t}.png'; bpy.ops.render.render(write_still=True)
            for o in obs: bpy.data.objects.remove(o)
