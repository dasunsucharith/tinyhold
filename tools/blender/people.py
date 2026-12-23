# A Sri Lankan man and woman: skin, eyes, hair and clothes over the bodies of human.py, and a natural walk.
# Preview only for now. blender --background --factory-startup --python tools/blender/people.py -- <folder> [still|walk] 
import sys, os; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from common import *
import human as H, numpy as np
from human import B, BONES, joint, skin, rot
G = lambda x, w: np.exp(-(x * x) / (w * w)); ss = lambda x, a, b: (lambda t: t * t * (3 - 2 * t))(np.clip((x - a) / (b - a), 0, 1))
lin = lambda h: np.array([((h >> s & 255) / 255) ** 2.2 for s in (16, 8, 0)])

class Part: # a piece of a person: places at rest, faces, weights, colour of every place
    def __init__(s, name, V, F, W, col, mat='skin'): s.name, s.V, s.F, s.W, s.mat = name, V, F, W, mat; s.col = np.tile(col, (len(V), 1)) if np.ndim(col) == 1 else col
def take(h, idx, faces):
    keep = sorted({i for f in faces for i in f}); m = {i: j for j, i in enumerate(keep)}; return np.array(keep), [[m[i] for i in f] for f in faces]
def normals(V, F): # every place faces the way its faces do, on average
    N = np.zeros_like(V); by = {}
    for f in F: by.setdefault(len(f), []).append(f)
    for k, L in by.items():
        q = np.array(L); p = V[q]; n = np.cross(p[:, 1] - p[:, 0], p[:, 2] - p[:, 0]) if k == 3 else np.cross(p[:, 2] - p[:, 0], p[:, 3] - p[:, 1])
        for c in range(3): N[:, c] += np.bincount(q.ravel(), np.repeat(n[:, c], k), len(V))
    return N / np.maximum(np.linalg.norm(N, axis=1, keepdims=True), 1e-9)
def edges(F):
    E = {}
    for f in F:
        for a, b in zip(f, f[1:] + f[:1]): E[(min(a, b), max(a, b))] = E.get((min(a, b), max(a, b)), 0) + 1
    return E
def relax(V, F, n, k=0.5, hold=True):
    E = edges(F); rim = {i for e, c in E.items() if c == 1 for i in e}; e = np.array(list(E)); A = np.zeros(len(V)); np.add.at(A, e[:, 0], 1); np.add.at(A, e[:, 1], 1); free = np.array([0 if hold and i in rim else 1 for i in range(len(V))])[:, None]
    for _ in range(n): S = np.zeros_like(V); np.add.at(S, e[:, 0], V[e[:, 1]]); np.add.at(S, e[:, 1], V[e[:, 0]]); V = V + (S / A[:, None] - V) * k * free
    return V
def split(V, F, *more): # every face into four
    E = {}; P = [V, *more]; out = [list(p) for p in P]
    def mid(a, b):
        q = (min(a, b), max(a, b))
        if q not in E: E[q] = len(out[0]); [o.append((p[a] + p[b]) / 2) for o, p in zip(out, P)]
        return E[q]
    N = []
    for f in F:
        c = len(out[0]); [o.append(p[f].mean(0)) for o, p in zip(out, P)]; m = [mid(a, b) for a, b in zip(f, f[1:] + f[:1])]
        for i, a in enumerate(f): N.append([a, m[i], c, m[i - 1]])
    return [np.array(o) for o in out[:1]] + [N] + [np.array(o) for o in out[1:]]
def tree(V, F): return BVHTree.FromPolygons([Vector(v) for v in V], F)
def clear(V, T, off): # keep cloth off the skin
    V = V.copy()
    for i, v in enumerate(V):
        p, n, _, d = T.find_nearest(Vector(v)); s = (Vector(v) - p).dot(n); o = off[i] if np.ndim(off) else off
        if s < o: V[i] = np.array(p + n * o) if s < 0.0005 else v + np.array(n) * (o - s)
    return V
def rim(V, F, W, th=0.008): # turn the open edges of cloth inwards so that it has a thickness
    N = normals(V, F); b = [(a, c) for f in F for a, c in zip(f, f[1:] + f[:1])]; have = set(b); op = [(a, c) for a, c in b if (c, a) not in have]; idx = sorted({i for e in op for i in e}); m = {i: len(V) + j for j, i in enumerate(idx)}
    return np.concatenate([V, V[idx] - N[idx] * th]), F + [[c, a, m[a], m[c]] for a, c in op], np.concatenate([W, W[idx]])

def even(V, F, m, n): # smooth the front of the chest, so that clothes lie flat over it
    T = tree(V, F); gx, gy = np.linspace(-0.27, 0.27, 55), np.linspace(1.44, 2.04, 61); Z = np.array([[(lambda q: q.z if q else np.nan)(T.ray_cast(Vector((x, y, 0.9)), Vector((0, 0, -1)))[0]) for x in gx] for y in gy])
    for r in Z: ok = ~np.isnan(r); r[:] = np.interp(gx, gx[ok], r[ok])
    Z0 = Z.copy()
    for _ in range(n): Q = np.pad(Z, 1, 'edge'); Z = (Q[:-2, 1:-1] + Q[2:, 1:-1] + Q[1:-1, :-2] + Q[1:-1, 2:]) / 4
    i = np.where(m > 0)[0]; u = np.clip((V[i, 0] + 0.27) / 0.01, 0, 53.99); v = np.clip((V[i, 1] - 1.44) / 0.01, 0, 59.99); a, b = u.astype(int), v.astype(int); fu, fv = u - a, v - b; at = lambda G: (G[b, a] * (1 - fu) + G[b, a + 1] * fu) * (1 - fv) + (G[b + 1, a] * (1 - fu) + G[b + 1, a + 1] * fu) * fv
    V = V.copy(); near = np.abs(V[i, 2] - at(Z0)) < 0.03; V[i, 2] += (at(Z) - V[i, 2]) * m[i] * near; return V
unit = lambda v: np.array(v, float) / np.linalg.norm(v)
class Bits:
    def __init__(s): s.V, s.F, s.C = [], [], []
    def add(s, P, f, c): n = len(s.V); s.V += [list(p) for p in P]; s.F += [[i + n for i in q] for q in f]; s.C += [c] * len(P) if np.ndim(c) == 1 else list(c)
    def tube(s, path, r, c, closed=False, m=8, taper=None):
        P, f = [], []; path = np.array(path, float); n = len(path); T = np.roll(path, -1, 0) - np.roll(path, 1, 0) if closed else np.gradient(path, axis=0); a = np.array([0, 1, 0]) if abs(unit(T[0])[1]) < 0.9 else np.array([1, 0, 0])
        for i in range(n):
            t = unit(T[i]); a = unit(a - t * (a @ t)); b = np.cross(t, a)
            rr = r * (np.interp(i / (n - 1), [0, 0.5, 1], taper) if taper else 1)
            for j in range(m): v = j / m * math.tau; P.append(path[i] + rr * (a * math.cos(v) + b * math.sin(v)))
        for i in range(n if closed else n - 1):
            for j in range(m): k = (i + 1) % n; f.append([i * m + j, i * m + (j + 1) % m, k * m + (j + 1) % m, k * m + j])
        if not closed: f += [list(range(m))[::-1], [(n - 1) * m + j for j in range(m)]]
        s.add(P, f, c)
KIND = dict(
    man=dict(fem=False, tall=2.54, age={'young': 0.66, 'old': 0.34}, muscle={'average': 0.35, 'max': 0.65}, extra=(('chin/chin-width-incr', 0.35), ('chin/chin-prominent-incr', 0.3), ('head/head-rectangular', 0.3))),
    woman=dict(fem=True, tall=2.36, age={'young': 0.76, 'old': 0.24}, extra=(('head/head-oval', 0.4),)),
    boy=dict(fem=False, tall=1.78, age={'child': 0.58, 'baby': 0.42}), girl=dict(fem=True, tall=1.72, age={'child': 0.68, 'baby': 0.32}), baby=dict(fem=False, tall=1.1, age={'baby': 1}))
def build(kind, look=None):
    look = look or {}; kw = dict(KIND[kind]); kw.update({'mix': look['mix']} if 'mix' in look else {}); wear = look.get('wear') if kind != 'baby' else None; style = look.get('style') if kind != 'baby' else None; fem = kw['fem']; grown = kind in ('man', 'woman'); baby = kind == 'baby'; h = H.human(**kw); V, W = h['V'], h['W']; bd = h['F']['body']; ch = (1 - ss(np.abs(V[:, 0]), 0.2, 0.26)) * ss(V[:, 1], 1.5, 1.6) * (1 - ss(V[:, 1], 1.93, 2.0)) * (V[:, 2] > 0) * (W[:, [B['pel'], B['ab'], B['ch']]].sum(1) > 0.6); V = even(V, bd, ch, 6 if grown else 40); h['V'] = V; V0 = H.human(fem)['V']; body = h['F']['body']; T = tree(V, body); T0 = tree(V0, body); parts = []
    def onto(p, back=False): # a place on the face, found on the first face and carried over to this one
        q, n0, i, _ = T0.ray_cast(Vector((p[0], p[1], 0.6)), Vector((0, 0, -1))); f = body[i]; w = np.linalg.lstsq(np.vstack([V0[f].T, np.ones(len(f))]), np.append(np.array(q), 1), rcond=None)[0]; r = w @ V[f]; n1 = T.find_nearest(Vector(r))[1]; return r, np.array(n1), w @ h['face']['smile'][f]
    def tuft(name, rows, col, m): # hair lying on the face: rows of (place, height)
        P, S, f = [], [], []; 
        for r in rows:
            for p, d in r: a, b, c = onto(p); P.append(a + b * d); S.append(c)
        for i in range(len(rows) - 1):
            for j in range(m - 1): a = i * m + j; f.append([a, a + m, a + m + 1, a + 1])
        w = np.zeros((len(P), len(BONES))); w[:, B['hd']] = 1; q = Part(name, np.array(P), f, w, col, 'cloth'); q.smile = np.array(S); parts.append(q)
    arm = lambda w: w[:, [B[k] for k in ('ual', 'fal', 'hal', 'fgl', 'uar', 'far', 'har', 'fgr')]].sum(1); legs = lambda w: w[:, [B[k] for k in ('tl', 'sl', 'fl', 'tol', 'tr', 'sr', 'fr', 'tor')]].sum(1)
    base = lin(0x9d6e54 if fem else 0x805843); idx, F = take(h, None, body); X = V[idx]; w = W[idx]; hd = w[:, B['hd']]; base = lin(look['skin']) if 'skin' in look else base * (1.0 if grown else 1.12); hue = lin(look.get('hair', 0x1c1512)) if grown or 'hair' in look else np.array([0.012, 0.0085, 0.007])
    # ---- skin: warmer lips, cheeks, ears and knuckles; paler palms and soles
    c = np.ones((len(X), 3)); x, y, z = V0[idx].T; ax = np.abs(x)
    lip = hd * (z > 0.13) * (1 - ss(ax, 0.036, 0.047)) * ss(y, 2.206 + ax * 0.18, 2.212 + ax * 0.2) * (1 - ss(y, 2.2475 - ax * 0.28, 2.2525 - ax * 0.28)); c *= 1 - lip[:, None] * (np.array([0.14, 0.42, 0.36]) if kind == 'woman' else np.array([0.26, 0.38, 0.32]))
    warm = hd * (G(ax - 0.075, 0.035) * G(y - 2.292, 0.035) * (z > 0.05) * 0.7 + (ax > 0.142) * 0.7 + G(ax, 0.03) * G(y - 2.29, 0.02) * (z > 0.17) * 0.5); c *= 1 - warm[:, None] * np.array([-0.06, 0.12, 0.1]); sock = hd * G(ax - 0.06, 0.035) * G(y - 2.36, 0.022) * (z > 0.08); c *= 1 - 0.24 * sock[:, None]
    if kind == 'man': st = hd * (z > -0.02) * (1 - ss(y, 2.235, 2.275)) * (1 - 0.6 * lip) * ss(y, 2.13, 2.17) * (1 - ss(ax, 0.12, 0.14)); c *= 1 - st[:, None] * np.array([0.34, 0.29, 0.22])
    nr = normals(X, F); side = np.sign(X[:, 0]); hnd = w[:, [B[k] for k in ('hal', 'har', 'fgl', 'fgr')]].sum(1); palm = hnd * np.clip(-nr[:, 0] * side * 1.6, 0, 1) + (w[:, [B[k] for k in ('fl', 'fr', 'tol', 'tor')]].sum(1) > 0.5) * (nr[:, 1] < -0.55); dark = 1 - base.mean() / 0.6; tone = base * c; pale = np.array([0.62, 0.4, 0.31]); tone = tone + (pale - tone) * (palm * 0.45 * np.clip(dark, 0, 1))[:, None]
    ax2 = np.abs(x); scalp0 = hd * ss(y - np.interp(np.abs(np.arctan2(x, z)), [0, 0.45, 0.8, 1.15, 1.45, 1.75, 2.1, 2.6, 3.15], [2.49, 2.485, 2.455, 2.42, 2.40, 2.39, 2.33, 2.28, 2.27]), -0.01, 0.03) * (ax2 < 0.14 + (y > 2.41)); tone = tone + (hue * 1.6 + base * 0.05 - tone) * (scalp0 * (0.8 if baby else 0.9) * (style != 'bald'))[:, None]
    parts.append(Part('skin', X, F, w, tone)); blink = h['face']['blink'][idx]; smile = h['face']['smile'][idx]; parts[0].blink = blink; parts[0].smile = smile; parts[0].talk = h['face']['talk'][idx]
    # ---- eyes
    for s in ('l', 'r'):
        i, f = take(h, None, h['F'][f'helper-{s}-eye']); e, w2 = V[i], W[i]; o = e.mean(0)
        for _ in range(2): e, f, w2 = split(e, f, w2)
        r = np.hypot(e[:, 0] - o[0], (e[:, 1] - o[1]) * 1.24) * 0.049 / np.ptp(e[:, 1]); front = e[:, 2] > o[2]; iris = lin(look.get('eyes', 0x4a2a16)); col = np.where((front & (r < 0.0062))[:, None], 0.006, np.where((front & (r < 0.0158))[:, None], iris * (0.55 + 0.75 * np.clip(r / 0.0158, 0, 1))[:, None], lin(0xe9e2d8) * (1 - 0.35 * ss(r, 0.02, 0.03))[:, None])); parts.append(Part('eye', e, f, w2, col, 'eye'))
        for k in h['F']:
            if k.startswith(f'helper-{s}-eyelashes-2'):
                i, f = take(h, None, h['F'][k]); L = Part('lash', V[i], f, W[i], np.array([0.01, 0.008, 0.007]), 'hair'); L.blink = h['face']['blink'][i]; parts.append(L)
    hair = hue
    ink = hue * 0.9 + base * 0.04 if grown else hue * 0.6 + base * 0.14
    for q in (-1, 1): # brows
        rows = []; n = 15
        for i in range(n):
            u = i / (n - 1); bx = 0.02 + 0.078 * u; by = 2.3825 + (0.0085 if not fem else 0.013) * math.sin(min(1, u * 1.35) * 1.9) - 0.016 * max(0, u - 0.6) ** 1.2 * 2 - (0.005 if kind == 'man' else 0); t = {'man': 0.0056, 'woman': 0.0034, 'boy': 0.0042, 'girl': 0.003, 'baby': 0.0022}[kind] * (0.75 + 0.5 * math.sin(u * 2.6)) * (1 - u ** 4 * 0.85); d = 0.002 if grown else 0.0012; r = [((q * bx, by + v * t), g) for v, g in ((-1, 0.0002), (-0.4, d), (0.5, d), (1, 0.0002))]; rows.append(r if q > 0 else r[::-1])
        tuft('brow', rows, ink, 4)
    if kind == 'man' and look.get('tash', True): # a full moustache, combed out from the middle
        rows = []; n = 45
        for i in range(n): u = i / (n - 1) * 2 - 1; a = abs(u); top = 2.2655 - 0.021 * a ** 2; low = 2.2525 - 0.019 * a ** 1.9; comb = 0.0011 * math.sin(i * 2.4); rows.append([((u * 0.052, top + (low - top) * v + comb), g * (1 - a ** 5)) for v, g in ((1, 0.0004), (0.8, 0.0032), (0.45, 0.0042), (0.15, 0.0026), (0, 0.0002))])
        tuft('moustache', rows, ink, 5)
    hair = hair if not baby else base * 0.3
    # ---- hair grows out of the scalp: the skin of the head, lifted above the hairline and combed into locks
    def scalp(f):
        c = V0[f].mean(0); m = np.abs(V0[f][:, 0]).max(); return (W[f][:, B['hd']] > 0.3).all() and c[1] > 2.2 and not (m > 0.1435 and 2.24 < c[1] < 2.372 and -0.07 < c[2] < 0.045) and not (c[2] > 0.105 and c[1] < 2.42) and not (c[2] > 0.03 and c[1] < 2.3)
    sel = [f for f in body if scalp(f)]
    i, f = take(h, None, sel); e, e0, w2 = relax(V[i], f, 3), relax(V0[i], f, 3), W[i]
    for _ in range(3): e, f, w2, e0 = split(e, f, w2, e0)
    e, e0 = relax(e, f, 6), relax(e0, f, 6); N = normals(e, f); x, y, z = e0.T; a = np.arctan2(x, z - 0.0); aa = np.abs(a)
    line = np.interp(aa, [0, 0.45, 0.8, 1.15, 1.45, 1.75, 2.1, 2.6, 3.15], [2.474, 2.468, 2.435, 2.40, 2.33, 2.36, 2.30, 2.245, 2.235] if not fem else [2.482, 2.468, 2.43, 2.395, 2.36, 2.36, 2.30, 2.25, 2.24]); line = line + 0.0022 * np.sin(a * 37 + 2 * np.sin(a * 5)) + 0.0016 * np.sin(a * 83 + 3 * np.sin(a * 11)) + 0.0012 * np.sin(a * 151); k = ss(y - line, -0.004, 0.05); k = k ** 0.7
    if fem: q = np.arctan2(x, y - 2.33); lock = np.sin(q * 34 + 2.2 * np.sin(z * 26 + q * 3)) * 0.55 + np.sin(q * 71 + z * 40) * 0.3; part = G(x, 0.006) * (z > -0.03); th = 0.021 + 0.0032 * lock - 0.013 * part + 0.01 * ss(-z, -0.02, 0.12)
    else: q = a * 1.0; flow = x * 34 + (y - 2.4) * 46 * ss(z, -0.05, 0.1) + z * 13 + np.sin(z * 30 + x * 9) * 1.3; lock = np.sin(flow * 1.9) * 0.55 + np.sin(flow * 4.3 + y * 40) * 0.35 + 0.3 * np.sin(y * 90 + a * 9); top = ss(y, 2.40, 2.5); th = 0.009 + 0.026 * top + (0.0016 + 0.0052 * top) * lock + 0.01 * top * ss(z, 0.0, 0.12) + 0.013 * top * ss(x, -0.03, 0.05) * (1 - 0.5 * ss(x, 0.07, 0.13))
    if style == 'crop': lock = 0.6 * np.sin(x * 150 + 3 * np.sin(z * 70)) * np.sin(z * 150 + 2 * np.sin(y * 90)) * np.sin(y * 140); th = 0.013 + 0.002 * lock
    if style == 'scarf': lock = 0.4 * np.sin(aa * 9 + y * 60); th = 0.026 + 0.0035 * np.sin((y - 0.7 * z) * 70 + aa * 3); k = ss(y - line, -0.03, 0.015); hair = lin(look['cloth'])
    th = th * {'baby': 0.3, 'boy': 0.85, 'man': 0.9}.get(kind, 1)
    if kind == 'man': k = k * (1 - 0.9 * G(aa - 0.62, 0.16) * (1 - ss(y, 2.45, 2.5))) # the hair has drawn back at the temples
    e = e + N * (k * th - 0.004 * (1 - k))[:, None]; e[:, 1] += (0 if fem else 1) * 0.006 * k; S0, SN, SK, SX = e, N, k, e0; keep = [g for g in f if k[g].max() > 0.001]; i = sorted({j for g in keep for j in g}); m = {j: n for n, j in enumerate(i)}; baby or parts.append(Part('hair', e[i], [[m[j] for j in g] for g in keep], w2[i], np.tile(hair, (len(i), 1)) * (1 + 0.12 * lock[i])[:, None] if style == 'scarf' else (hair * (1 + 0.7 * lock[i])[:, None]) * ss(k[i], 0.05, 0.6)[:, None] + base * 0.45 * (1 - ss(k[i], 0.05, 0.6))[:, None], 'cloth' if style == 'scarf' else 'hair'))
    # single locks lying over the shell, so that it reads as hair and not as a cap
    rng = np.random.default_rng(3); pick = rng.choice(np.where(SK > (0.12 if grown else 0.2))[0], 0 if style in ('scarf', 'bald') else {'baby': 1300}.get(kind, 1500)); P, f, ww = [], [], []
    for a0 in pick:
        p, nn, q0 = S0[a0], SN[a0], SX[a0]
        if fem: to = np.array([0, 2.32, -0.2]) - q0; ln = 0.05
        else: to = np.array([0.5 * q0[0] + 0.02, 0.35 if q0[1] > 2.45 else -1.0, 0.5 if q0[2] > 0 else -0.6]) * 0.1; ln = 0.034 if q0[1] > 2.44 else 0.02
        ln *= 0.5 if baby or style == 'crop' else 1; to = to + rng.normal(0, 0.014, 3); to = to - nn * (to @ nn); to /= np.linalg.norm(to) + 1e-9; side = np.cross(nn, to); wd = 0.0026 * rng.uniform(0.6, 1.4); m = len(P)
        for u, wv, lift in ((0, 1, -0.002), (0.35, 0.9, 0.0032), (0.7, 0.6, 0.0036), (1, 0.08, 0.0008)): c0 = p + to * ln * u + nn * lift * (0.6 + 0.8 * SK[a0]); P += [c0 - side * wd * wv, c0 + side * wd * wv]
        f += [[m + 2 * i, m + 2 * i + 1, m + 2 * i + 3, m + 2 * i + 2] for i in range(3)]; ww += [w2[0] * 0 + np.eye(len(BONES))[B['hd']]] * 8
    if len(pick): parts.append(Part('locks', np.array(P), f, np.array(ww), np.repeat(hair[None] * rng.uniform(0.8, 2.6, (len(pick), 1)), 8, 0), 'hair'))
    if kind == 'girl' and not style: # two plaits of three strands, with white ribbons
        for q in (-1, 1):
            for m in range(3):
                path = []; ph = m * math.tau / 3
                for i in range(64): u = i / 63; t = u * math.tau * 3.6 + ph; fat = 1 - 0.35 * u; mid = np.array([q * (0.128 + 0.062 * math.sin(min(1, u * 1.15) * 1.7)), 2.29 - 0.42 * u, -0.085 + 0.05 * u]); path.append(mid + np.array([0.017 * math.sin(t), 0, 0.011 * math.sin(2 * t)]) * fat)
                b0 = Bits(); b0.tube(path, 0.0165, hair * (1.5 + 0.35 * m), m=9, taper=(0.75, 1, 0.55)); v = np.array(b0.V); wd = np.zeros((len(v), len(BONES))); g = np.clip((2.29 - v[:, 1]) / 0.42, 0, 1); wd[:, B['hd']] = 1 - 0.75 * g; wd[:, B['ch']] = 0.75 * g; parts.append(Part('plait', v, b0.F, wd, np.array(b0.C), 'hair'))
            for a, bb in ((-1, 0), (1, 0), (0, 1)): b0 = bead(np.zeros(3), 1, 'ch', lin(0xe8e6e0), 'cloth'); b0.V = b0.V * np.array([0.03, 0.018, 0.012]) + np.array([q * 0.19 + a * 0.026, 1.9 - bb * 0.008, -0.028]); b0.W[:, B['hd']] = 0.25; b0.W[:, B['ch']] = 0.75; parts.append(b0)
    gems = kind == 'woman' and not wear
    if kind == 'woman' and style in (None, 'bun'): # a low bun, wound round itself, with jasmine
        P, f = [], []; n, r = 40, 22
        for i in range(r + 1):
            v = i / r * math.pi
            for j in range(n): t = j / n * math.tau; s = math.sin(v); w0 = 1 + 0.07 * math.sin(t * 2 + v * 5.0) + 0.03 * math.sin(t * 9 + v * 16); P.append([math.cos(t) * s * 0.083 * w0, 2.315 + math.sin(t) * s * 0.072 * w0, -0.195 - math.cos(v) * 0.05])
        for i in range(r):
            for j in range(n): f.append([i * n + j, i * n + (j + 1) % n, (i + 1) * n + (j + 1) % n, (i + 1) * n + j])
        P = np.array(P); w2 = np.zeros((len(P), len(BONES))); w2[:, B['hd']] = 1; parts.append(Part('bun', P, f, w2, hair * 1.3, 'hair'))
        for j in range(13 if gems else 0): t = math.pi * (0.06 + 0.88 * j / 12); parts.append(bead(np.array([math.cos(t) * 0.084, 2.32 + math.sin(t) * 0.076, -0.187]), 0.0125, 'hd', lin(0xfbf6e8), 'cloth'))
        for q in (-1, 1): parts.append(bead(np.array([q * 0.146, 2.293, -0.002]), 0.0085, 'hd', lin(0xf0b63c), 'gold'))
        for j in range(25 if gems else 0): t = (j / 24 - 0.5) * 3.7; d = Vector((math.sin(t), -0.42 - 0.5 * math.cos(t), math.cos(t))); p = T.ray_cast(Vector((0, 2.085, -0.02)) , Vector((math.sin(t), -0.42 * max(0, math.cos(t)), math.cos(t))).normalized()); parts.append(bead(np.array(p[0]) + np.array(p[1]) * 0.005, 0.0075 + 0.003 * max(0, math.cos(t)) ** 6, 'nk' if math.cos(t) < 0 else 'ch', lin(0xf0b63c), 'gold'))
    # ---- cloth
    Aw = arm(W); mid = (V[:, 0] ** 2 + (V[:, 2] + 0.02) ** 2) ** 0.5
    HL = hull(h)
    def shell(name, test, off, col, soft, folds, mat='cloth', hem=0, cuff=0, sleeve=None, fine=False):
        sleeve = sleeve or SLV
        sel = [f for f in body if all(test[i] for i in f)]; i, f = take(h, None, sel); e, w2 = V[i], W[i]; o = off(e, Aw[i]); N = normals(e, f); e = e + N * o[:, None]; e = clear(relax(e, f, soft, 0.5, False), T, o); w2 = relax(w2, f, 3, 0.5, False)
        e, f, w2 = split(e, f, w2); e, f, w2 = split(e, f, w2) if fine else (e, f, w2); e = relax(e, f, 3, 0.5, False); L = loops(f); I = np.array(list(L)); J2 = np.array([(L[i] * 2)[:2] for i in I]); free = e[I].copy()
        for _ in range(14): e[I] = e[I] * 0.4 + (e[J2[:, 0]] + e[J2[:, 1]]) * 0.3
        if hem: q = I[(e[I][:, 1] < hem + 0.12) & (arm(w2[I]) < 0.35)]; e[q, 1] = hem; a2 = np.arctan2(e[:, 0], e[:, 2]); body2 = (arm(w2) < 0.5); k = (1 - ss(e[:, 1], 1.42, 1.62)) * body2; o2 = off(e, arm(w2)); r0 = np.hypot(e[:, 0], e[:, 2]); r1 = np.maximum(reach(HL, e[:, 1], a2), reach(HL, np.minimum(e[:, 1] + 0.1, 1.6), a2)) + o2; e[:, [0, 2]] *= (1 + k * (r1 / np.maximum(r0, 1e-3) - 1))[:, None]
        if cuff: q = I[(np.abs(e[I][:, 1] - cuff) < 0.12) & (arm(w2[I]) < 0.3)]; e[q, 1] = cuff
        q = I[(arm(w2[I]) > 0.3) & (np.abs(e[I][:, 1] - sleeve) < 0.12)]; e[q, 1] = sleeve
        e = clear(e, T, 0.6 * off(e, arm(w2))); e[q, 1] = sleeve; N = normals(e, f); e = e + N * folds(e, arm(w2))[:, None]; e, f, w2 = rim(e, f, w2); w2 /= w2.sum(1, keepdims=True); C = col(e) if callable(col) else col; p = Part(name, e, f, w2, C, mat); parts.append(p); return p
    y = V[:, 1]; Hd = W[:, B['hd']]; SLV = sleeve = h['shy'] - (0.16 if baby else 0.2 if fem else 0.26); torso = (Aw < 0.5) | (y > sleeve); collar = (y < 2.075 + V[:, 2] * -0.35) if not fem else ((y < 2.06 - 0.6 * np.clip(V[:, 2] - 0.02, 0, 1) - 0.0 * y) & ~((np.abs(V[:, 0]) < 0.1) & (y > 1.93) & (V[:, 2] > 0.05)))
    wrinkle = lambda e, a: 0.0035 * np.sin(e[:, 1] * 46 + 3 * np.sin(e[:, 0] * 11) + 2 * np.sin(e[:, 2] * 13)) * (0.35 + 0.65 * G(e[:, 1] - 1.52, 0.12)) + 0.003 * np.sin((e[:, 1] + np.abs(e[:, 0]) * 1.4) * 58) * G(np.abs(e[:, 0]) - 0.2, 0.07) * G(e[:, 1] - 1.83, 0.1)
    drape = lambda e, a: wrinkle(e, a) + 0.011 * (1 - ss(e[:, 1], 1.16, 1.5)) * np.sin(np.arctan2(e[:, 0], e[:, 2]) * 7 + 0.6) * (a < 0.5)
    if wear: import costume; cover = costume.dress(dict(h=h, V=V, W=W, T=T, body=body, parts=parts, shell=shell, HL=HL, Aw=Aw, Hd=Hd, y=y, arm=arm, wrinkle=wrinkle, drape=drape, fem=fem, kind=kind, grown=grown, hair=hair), wear)
    if not wear and kind in ('man', 'boy'):
        drape = lambda e, a: wrinkle(e, a) + 0.011 * (1 - ss(e[:, 1], 1.16, 1.5)) * np.sin(np.arctan2(e[:, 0], e[:, 2]) * 7 + 0.6) * (a < 0.5)
        sh = shell('shirt', torso & collar & (Hd < 0.2) & (y > 1.215), lambda e, a: np.where(a > 0.5, 0.013 + 0.1 * np.clip(h['shy'] - 0.03 - e[:, 1], 0, 0.3), 0.016 + 0.034 * (1 - ss(e[:, 1], 1.2, 1.75))), lin(0xd9d2c2) if grown else lin(0xcfd3d6), 14, drape, hem=1.19)
        parts.append(collar_(h, V, T, lin(0xd9d2c2) if grown else lin(0xcfd3d6)))
        for j in range(5): yb = 1.95 - j * 0.145; p = tree(sh.V, sh.F).ray_cast(Vector((0.0, yb, 0.6)), Vector((0, 0, -1))); b = bead(np.array(p[0]), 0.008, 'ch', lin(0xb9a98c), 'gold'); near = np.argmin(((sh.V - np.array(p[0])) ** 2).sum(1)); b.W = np.tile(sh.W[near], (len(b.V), 1)); b.mat = 'cloth'; parts.append(b)
    if not wear and kind == 'woman':
        shell('blouse', torso & collar & (Hd < 0.2) & (y > 1.5), lambda e, a: np.where(a > 0.5, 0.006 + 0.03 * np.clip(h['shy'] - e[:, 1], 0, 0.3), 0.011), lin(0x7c1a35), 5, lambda e, a: wrinkle(e, a) * 0.5)
        parts.append(skirt(h, fem)); parts.append(skirt(h, fem, frill=True)); parts += fall(h, V, body, parts)
    if not wear and kind == 'man': parts.append(skirt(h, fem))
    if not wear and kind == 'boy': shell('shorts', (Aw < 0.3) & (y > 0.74) & (y < 1.5), lambda e, a: 0.014 + 0.05 * ss(1.25 - e[:, 1], 0, 0.45), lin(0x22406e), 6, lambda e, a: wrinkle(e, a) * 0.8, cuff=0.79)
    if not wear and kind == 'girl': white = lin(0xcfd3d6); shell('bodice', torso & (y < 2.075 + V[:, 2] * -0.35) & (Hd < 0.2) & (y > 1.42), lambda e, a: np.where(a > 0.5, 0.012 + 0.05 * np.clip(h['shy'] - e[:, 1], 0, 0.3), 0.014), white, 6, lambda e, a: wrinkle(e, a) * 0.4); parts.append(collar_(h, V, T, white)); parts.append(skirt(h, fem, frock=True))
    if baby: shell('romper', ((Aw < 0.5) | (y > h['shy'] - 0.17)) & (y < 2.05 + V[:, 2] * -0.3) & (Hd < 0.2) & (y > 0.9), lambda e, a: np.where(a > 0.5, 0.014, 0.018 + 0.03 * G(e[:, 1] - 1.25, 0.2)), lambda e: np.where(((np.abs(e[:, 1] - 0.95) < 0.05) | (e[:, 1] > 1.985))[:, None], lin(0xe8e2d2), lin(0xe0b04a)), 5, lambda e, a: wrinkle(e, a) * 0.8, cuff=0.95)
    if not wear and kind == 'girl':
        for q in (-1, 1): parts.append(bead(np.array([q * 0.146, 2.293, -0.002]), 0.006, 'hd', lin(0xf0b63c), 'gold'))
    p = parts[0]; yy = p.V[:, 1]; aw = arm(p.W); low = {'woman': 0.17, 'man': 0.26, 'boy': 0.9, 'girl': 0.9, 'baby': 1.06}[kind]; hid = ((aw < 0.4) & (yy > low) & (yy < np.where(np.abs(p.V[:, 0]) > 0.13, 1.9 if fem else 2.2, 1.9 if fem else 1.93)) & ~((kind == 'woman') & (np.abs(p.V[:, 0]) < 0.13) & (yy > 1.86) & (p.V[:, 2] > 0.0))) | ((aw >= 0.4) & (yy > sleeve + 0.05) & (yy < h['shy'] + 0.2))
    if wear: hid = np.zeros(len(yy), bool); [hid.__ior__(((aw < 0.4) if part == 'body' else (aw >= 0.4)) & (yy > a) & (yy < np.where((np.abs(p.V[:, 0]) > 0.13) & (b >= 1.9) & (not scoop), 2.2, b)) & ~(scoop & (np.abs(p.V[:, 0]) < 0.14) & (yy > 1.84) & (p.V[:, 2] > 0))) for part, a, b, scoop in cover]
    p.F = [f for f in p.F if not hid[f].all()]
    N2 = h['nat']
    for p in parts:
        p.W = p.W / np.maximum(p.W.sum(1, keepdims=True), 1e-9); p.V = N2['fit'](p.V, p.W)
        for m in ('blink', 'smile', 'talk'):
            if hasattr(p, m): setattr(p, m, getattr(p, m) * N2['head'])
    h['O'], h['leg'], h['heel'] = N2['O'], N2['leg'], N2['heel']; return h, parts

_A = np.arange(160) / 160 * math.tau; _D = np.stack([np.sin(_A), np.cos(_A)], 1)
def hull(h): # how far the trunk and legs reach in every direction, height by height
    i = np.array(h['used']('body')); W = h['W'][i]; V = h['V'][i][W[:, [B[k] for k in ('pel', 'ab', 'ch', 'tl', 'sl', 'fl', 'tr', 'sr', 'fr')]].sum(1) > 0.7]; ys = np.arange(0.05, 1.9, 0.02); R = []
    for y in ys: band = V[np.abs(V[:, 1] - y) < 0.035]; S = (band[:, [0, 2]] @ _D.T).max(0); R.append((S + np.roll(S, 1) + np.roll(S, -1) + np.roll(S, 3) + np.roll(S, -3)) / 5)
    return ys, np.array(R)
def reach(hl, y, a): # the hull at heights y and angles a
    ys, R = hl; i = np.clip((y - ys[0]) / 0.02, 0, len(ys) - 1.001); j = (a % math.tau) / math.tau * 160; i0, j0 = i.astype(int), j.astype(int) % 160; fi, fj = i - i0, j - np.floor(j); j1 = (j0 + 1) % 160; return (R[i0, j0] * (1 - fj) + R[i0, j1] * fj) * (1 - fi) + (R[i0 + 1, j0] * (1 - fj) + R[i0 + 1, j1] * fj) * fi
def loops(F): # neighbours along the open edges
    b = [(a, c) for f in F for a, c in zip(f, f[1:] + f[:1])]; have = set(b); N = {}
    for a, c in b:
        if (c, a) not in have: N.setdefault(a, []).append(c); N.setdefault(c, []).append(a)
    return N
def bead(o, r, bone, col, mat):
    P, f = [], []
    for i in range(7):
        v = i / 6 * math.pi
        for j in range(10): t = j / 10 * math.tau; P.append(o + r * np.array([math.cos(t) * math.sin(v), math.cos(v), math.sin(t) * math.sin(v)]))
    for i in range(6):
        for j in range(10): f.append([i * 10 + j, i * 10 + (j + 1) % 10, i * 10 + 10 + (j + 1) % 10, i * 10 + 10 + j])
    W = np.zeros((len(P), len(BONES))); W[:, B[bone]] = 1; return Part('bead', np.array(P), f, W, col, mat)

def collar_(h, V, T, tint): # a soft folded collar, open at the throat
    P, f = [], []; n = 44
    for i in range(n):
        t = 0.28 + (math.tau - 0.56) * i / (n - 1); d = Vector((math.sin(t), 0, math.cos(t))); y = 2.028 - 0.052 * math.cos(t); 
        for r, u in ((0.006, -0.03), (0.008, 0.045), (0.016, 0.052), (0.03, 0.03), (0.046, -0.022 - 0.03 * max(0, math.cos(t)))):
            c = Vector((0, y + u, 0.0 - 0.02)); q = T.ray_cast(c + d * 0.4, -d)[0]; q = q if q and (q - c).length < 0.17 else c + d * 0.13; P.append(np.array(q + d * r))
    P = np.array(P).reshape(n, 5, 3)
    for _ in range(3): P[1:-1] = (P[:-2] + P[2:]) / 4 + P[1:-1] / 2
    P = P.reshape(-1, 3)
    for i in range(n - 1):
        for j in range(4): a = i * 5 + j; f.append([a, a + 5, a + 6, a + 1])
    W = np.zeros((len(P), len(BONES))); W[:, B['ch']] = 0.8; W[:, B['nk']] = 0.2; return Part('collar', P, f, W, tint, 'cloth')
def skirt(h, fem, frill=False, frock=False): # cloth wound round the hips: it hangs from the widest place and is carried by both legs
    V, W = h['V'][h['used']('body')], h['W'][h['used']('body')]; low = W[:, [B[k] for k in ('pel', 'ab', 'ch', 'tl', 'sl', 'fl', 'tr', 'sr', 'fr')]].sum(1) > 0.7; V = V[low]; top, bot = (1.5, 0.1) if fem else (1.43, 0.19); n, r = 160, 64
    if frill: top, bot = 1.53, 1.3; r = 14
    if frock: top, bot = 1.47, 0.6; r = 40
    P, f, C, WW = [], [], [], []; last = None; A = np.arange(n) / n * math.tau; D = np.stack([np.sin(A), np.cos(A)], 1)
    for i in range(r + 1):
        u = i / r; y = top + (bot - top) * u; band = V[np.abs(V[:, 1] - y) < 0.035]; S = np.array([(band[:, [0, 2]] @ d).max() for d in D]) + (0.012 if fem else 0.016) + (0.012 if frill else 0); S = (S + np.roll(S, 1) + np.roll(S, -1) + np.roll(S, 3) + np.roll(S, -3)) / 5
        if last is not None: S = np.maximum(S, last * (0.9975 if y > 0.85 else 0.9945) if not frill else last)
        last = S; d = max(0, (1.36 - y)) if not frill else (top - y) * 3; aw = (A + math.pi) % math.tau - math.pi
        if frock: pl = (0.012 + 0.02 * min(1, d)) * np.abs(((aw * 24 / math.tau) % 1) - 0.5) * 2 * min(1, d * 3) + 0.16 * d
        elif fem and not frill: pl = 0.02 * np.sin(aw * 26) * G(aw - 0.12, 0.42) * min(1, d * 1.6) + 0.011 * np.sin(aw * 9 + 1 + y * 1.5) * min(1, d) + 0.05 * d * (0.5 + 0.5 * G(aw, 0.6)) * 0.6
        elif frill: pl = 0.013 * np.sin(aw * 30 + np.sin(aw * 5)) * min(1, d * 2) + 0.028 * d
        else: s = (aw - 0.35) / 0.16; pl = np.where((s > 0) & (s < 1), 0.026 * (1 - s) * min(1, 0.3 + d), 0) + np.where((s < 0) & (s > -2.2), 0.014 * (s + 2.2) / 2.2 * min(1, 0.3 + d), 0) + 0.009 * np.sin(aw * 6 + y * 5) * min(1, d * 1.2) + 0.004 * np.sin(aw * 13 - y * 9) * min(1, d) + 0.004 * d
        R = S + pl; R *= 1 + (0.012 * math.sin(u * 60) if False else 0)
        for j in range(n):
            x, z = D[j] * R[j]; P.append([x, y + (0.012 * math.sin(A[j] * 3) if u > 0.9 else 0), z]); wq = 0.085 + 0.1 * ss(y, 0.35, 0.95); q = ss(x, -wq, wq); th = 0.9 * ss(1.33 - y, 0, 0.5); sn = 0.86 * ss(0.74 - y, 0, 0.42) * (0 if frock else 1); th *= 0.72 if frock else 1; w = np.zeros(len(BONES)); w[B['pel']] = 1 - th
            if y > 1.4: w[B['ab']] = 0.5 * w[B['pel']] * ss(y, 1.4, 1.5); w[B['pel']] -= w[B['ab']]
            for k, e in (('l', 1 - q), ('r', q)): w[B['t' + k]] = th * e * (1 - sn); w[B['s' + k]] = th * e * sn
            WW.append(w)
            if frock: c = lin(0xcfd3d6) if y < 1.45 else lin(0x24508a)
            elif fem: c = lin(0xc9334e) if not frill else lin(0xd8405a); hem = y < bot + (0.075 if not frill else 0.03); c = lin(0xe2ac3a) if hem else c; dot = (j // 10 + i // 4) % 2 == 0 and j % 10 == 4 and i % 4 == 1 and not hem; c = lin(0xf0c868) if dot else c
            else: c = lin(0x2f5a86); a1, b1 = (j % 16) / 16, (y * 7.5) % 1; c = c * (0.62 if a1 < 0.34 else 1) * (0.62 if b1 < 0.34 else 1); c = lin(0xd9d2c0) if (0.6 < a1 < 0.67 or 0.55 < b1 < 0.7) else c
            C.append(c)
    for i in range(r):
        for j in range(n): a, b = i * n + j, i * n + (j + 1) % n; f.append([a, a + n, b + n, b])
    P = np.array(P); C = np.array(C); m = len(P); P2, f, w2 = rim(P, f, np.array(WW), 0.01); return Part('frill' if frill else 'skirt', P2, f, w2, np.concatenate([C, C[[0] * n] if False else np.tile(C[-1], (len(P2) - m, 1))]), 'cloth')

def fall(h, V, body, parts, col=0xc9334e, trim=0xe2ac3a, dots=0xf0c868, wid=0.115, end=1.12, off=0, on=()): # the long end of the osariya: across the breast, over the left shoulder and down the back
    use = [f for f in body if (h['W'][f][:, [B[k] for k in ('fal', 'far', 'hal', 'har', 'fgl', 'fgr', 'hd', 'uar', 'ual')]].sum(1) < 0.55).all()]; T = tree(V, use); m = 17; T2 = [tree(p.V, p.F) for p in on]; lie = lambda x, y, z, s: max([z * s] + [g[0].z * s - 0.017 for g in (t.ray_cast(Vector((x, y, 0.8 * s)), Vector((0, 0, -s))) for t in T2) if g[0]]) * s # over a gown, where there is one
    rows = []; n1, n2, n3 = 26, 9, 44
    for i in range(n1): # front, seen from ahead
        u = i / (n1 - 1); c = np.array([-0.15 + 0.315 * u ** 0.92, 1.46 + 0.545 * u]); t = np.array([0.315, 0.545]) / 0.63; s = np.array([t[1], -t[0]]); row = []
        for j in range(m): v = (j / (m - 1) - 0.5) * 2 * wid * (1.25 - 0.45 * u); q = c + s * v; hit = T.ray_cast(Vector((q[0], q[1], 0.8)), Vector((0, 0, -1)))[0]; row.append([q[0], q[1], lie(q[0], q[1], hit.z, 1) if hit else np.nan])
        rows.append(row)
    front = np.array(rows)
    for i in range(front.shape[0]):
        z = front[i, :, 2]; ok = ~np.isnan(z); front[i, :, 2] = np.interp(np.arange(m), np.arange(m)[ok], z[ok])
    for _ in range(10): z = front[:, :, 2]; s = z.copy(); s[1:-1] = (z[:-2] + z[2:]) / 2; s[:, 1:-1] = (s[:, :-2] + s[:, 2:] + 2 * s[:, 1:-1]) / 4; front[:, :, 2] = np.maximum(z, s)
    a = front[-1]; back = []; zmin = None
    for i in range(n3):
        u = i / (n3 - 1); y = 1.985 - end * u; row = []
        for j in range(m): x = 0.165 + (0.5 - j / (m - 1)) * -2 * wid * 0.8; hit = T.ray_cast(Vector((x, y, -0.8)), Vector((0, 0, 1)))[0]; row.append([x, y, lie(x, y, hit.z, -1) if hit else 0])
        row = np.array(row); zmin = row[:, 2] if zmin is None else np.minimum(row[:, 2], zmin + 0.0); s = (np.roll(zmin, 1) + np.roll(zmin, -1)) / 2; s[0], s[-1] = zmin[0], zmin[-1]; zmin = np.minimum(zmin, s); row[:, 2] = zmin; back.append(row)
    back = np.array(back); b = back[0]; over = [] 
    for i in range(1, n2 + 1): u = i / (n2 + 1); p = a * (1 - u) + b * u; p[:, 1] += 0.085 * math.sin(math.pi * u); over.append(p)
    R = np.concatenate([front, over, back]); 
    for _ in range(3): R[n1 - 4:n1 + n2 + 4] = (R[n1 - 5:n1 + n2 + 3] + R[n1 - 3:n1 + n2 + 5]) / 4 + R[n1 - 4:n1 + n2 + 4] / 2
    N = R.shape[0]; f = [[i * m + j, (i + 1) * m + j, (i + 1) * m + j + 1, i * m + j + 1] for i in range(N - 1) for j in range(m - 1)]; P = R.reshape(-1, 3); nn = normals(P, f); nn *= np.where((nn[:, 2] * np.where(np.arange(len(P)) < n1 * m, 1, 0) + nn[:, 1] * ((np.arange(len(P)) >= n1 * m) & (np.arange(len(P)) < (n1 + n2) * m)) - nn[:, 2] * (np.arange(len(P)) >= (n1 + n2) * m)) < 0, -1, 1)[:, None]
    jj = np.arange(len(P)) % m; ii = np.arange(len(P)) // m; P = P + nn * (0.031 + off + 0.006 * np.sin(jj / (m - 1) * math.pi * 7))[:, None]; use2 = h['used']('body'); keep = np.array([i for i in use2 if h['W'][i][[B[k] for k in ('fal', 'far', 'hal', 'har', 'fgl', 'fgr', 'hd', 'ual', 'uar', 'tl', 'tr', 'sl', 'sr')]].sum() < 0.35]); w = np.zeros((len(P), len(BONES)))
    for i, p in enumerate(P):
        d = ((V[keep] - p) ** 2).sum(1); o = np.argsort(d)[:12]; q = 1 / (d[o] + 1e-3); w[i] = (h['W'][keep[o]] * q[:, None]).sum(0) / q.sum(); w[i][[B['ual'], B['uar']]] *= 0.5
        if p[1] < 1.45 and p[2] < 0: t = min(0.5, (1.45 - p[1]) * 0.9); w[i] = w[i] * 0; w[i][B['pel']] = 1 - t * 0.6; w[i][B['tr']] = t * 0.45; w[i][B['tl']] = t * 0.15
    C = np.tile(lin(col), (len(P), 1)); C[(jj < 2) | (jj > m - 3) | (ii > N - 5)] = lin(trim); C[(jj % 5 == 2) & (ii % 5 == 2) & (jj > 2) & (jj < m - 3)] = lin(dots if dots is not None else col)
    l = len(P); P2, f2, w2 = rim(P, f, w, 0.01); inner = np.concatenate([P, P - nn * 0.007]); f2 = f + [[a + l for a in reversed(q)] for q in f]; edge = [(i * m, (i + 1) * m) for i in range(N - 1)] + [((i + 1) * m + m - 1, i * m + m - 1) for i in range(N - 1)] + [(j + 1, j) for j in range(m - 1)] + [((N - 1) * m + j, (N - 1) * m + j + 1) for j in range(m - 1)]; f2 += [[b, a, a + l, b + l] for a, b in edge]
    p = Part('fall', inner, f2, np.concatenate([w, w]), np.concatenate([C, C]), 'cloth'); return [p]

# ---- how people walk. Angles in degrees through one stride, from heel strike to heel strike of the same foot.
K = lambda t, v: (np.array(t, float) / 100, np.radians(np.array(v, float)))
HIP = K([0, 8, 20, 30, 40, 50, 57, 65, 75, 85, 93, 100], [27, 25, 15, 5, -4, -10, -8, 4, 20, 28, 28.5, 27]); KNEE = K([0, 7, 14, 22, 32, 40, 48, 55, 62, 70, 76, 84, 92, 97, 100], [4, 13, 17, 14, 7, 5, 9, 21, 43, 60, 60, 41, 14, 4, 4])
ANKLE = K([0, 5, 9, 15, 30, 42, 48, 55, 61, 67, 76, 88, 100], [1, -5, -5, 0, 6, 10, 9, -4, -17, -13, -1, 1, 1]); TOE = K([0, 5, 40, 48, 56, 62, 68, 76, 90, 100], [6, 0, 0, 10, 28, 32, 12, 2, 5, 6])
def curve(k, u): # a smooth loop through the keys
    t, v = k; u = u % 1; t2 = np.concatenate([t[:-1] - 1, t, t[1:] + 1]); v2 = np.concatenate([v[:-1], v, v[1:]]); i = np.searchsorted(t2, u, 'right') - 1; h = t2[i + 1] - t2[i]; s = (u - t2[i]) / h; m = lambda j: (v2[j + 1] - v2[j - 1]) / (t2[j + 1] - t2[j - 1]); return (2 * s**3 - 3 * s**2 + 1) * v2[i] + (s**3 - 2 * s**2 + s) * h * m(i) + (-2 * s**3 + 3 * s**2) * v2[i + 1] + (s**3 - s**2) * h * m(i + 1)
def pose(h, fem, u, amp=1, t=0, lead=0): # u: how far through the stride the left leg is
    M = {}; c, s = math.cos(u * math.tau), math.sin(u * math.tau); c2 = math.cos(2 * u * math.tau); sway = 1.45 if fem else 0.9; O = {b: h['O'][i] for i, b in enumerate(BONES)}; d = lambda a, b: O[a] - O[b]
    late = lambda q: math.cos((u - q) * math.tau) # the left foot is ahead at 0: the left hip is forward, the right arm is forward
    yaw = math.radians(5.5 * sway) * late(0.02); drop = math.radians(3.4 * sway) * math.sin((u - 0.02) * math.tau); lean = 0.045
    M['pel'] = joint((np.eye(3), np.array([-0.018 * math.sin((u - 0.03) * math.tau) * 1.0, O['pel'][1], 0])), (0, 0, 0), 0.05 + 0.02 * c2, -yaw * -1, drop); M['pel'] = (M['pel'][0], M['pel'][1])
    M['ab'] = joint(M['pel'], d('ab', 'pel'), lean * 0.4 - 0.05, -yaw * 0.8, -drop * 0.75); M['ch'] = joint(M['ab'], d('ch', 'ab'), lean * 0.6 + 0.012 * math.sin(t * 1.9), -yaw * 1.05, -drop * 0.5)
    M['nk'] = joint(M['ch'], d('nk', 'ch'), 0.03, yaw * 0.45, drop * 0.12); M['hd'] = joint(M['nk'], d('hd', 'nk'), -0.05 + 0.012 * c2 + 0.05 * math.sin(t * 0.8 + lead), yaw * 0.35 + 0.16 * math.sin(t * 0.7 + lead * 2), drop * 0.1 + 0.03 * math.sin(t * 0.5))
    for q, e, ph in (('l', -1, 0.0), ('r', 1, 0.5)):
        v = u - ph; hip = curve(HIP, v) * amp; kn = curve(KNEE, v) * (0.35 + 0.65 * amp); an = curve(ANKLE, v); toe = curve(TOE, v)
        M['t' + q] = joint(M['pel'], d('t' + q, 'pel'), -hip - 0.05, -e * 0.02 + yaw * -0.7, -drop - e * (0.035 if not fem else 0.055)); M['s' + q] = joint(M['t' + q], d('s' + q, 't' + q), kn, 0, 0); M['f' + q] = joint(M['s' + q], d('f' + q, 's' + q), -an, e * (0.1 if not fem else 0.04), e * 0.02); M['to' + q] = joint(M['f' + q], d('to' + q, 'f' + q), -toe, 0, 0)
        sw = math.cos((v - 0.53) * math.tau); sw2 = math.cos((v - 0.6) * math.tau); sw3 = math.cos((v - 0.66) * math.tau); A = 0.36 * amp # arms swing against the legs; the forearm and then the hand follow late
        M['ua' + q] = joint(M['ch'], d('ua' + q, 'ch'), 0.02 - A * sw - 0.03, -e * 0.12, e * (0.2 if fem else 0.12) + e * 0.015 * c2); M['fa' + q] = joint(M['ua' + q], d('fa' + q, 'ua' + q), -0.3 - 0.2 * max(-0.6, sw2) * amp, 0, -e * 0.05); M['ha' + q] = joint(M['fa' + q], d('ha' + q, 'fa' + q), -0.06 + 0.12 * sw3, 0, -e * 0.04); M['fg' + q] = joint(M['ha' + q], d('fg' + q, 'ha' + q), 0.03 * sw3, 0, -e * (0.1 + 0.07 * sw3))
    return M
def crawl(h, u, t=0, P=None): # hands and knees, the opposite ones moving together
    P = P or h.get('pitch', 1.38); M = {}; O = {b: h['O'][i] for i, b in enumerate(BONES)}; d = lambda a, b: O[a] - O[b]; w = math.sin(u * math.tau); j = joint
    M['pel'] = j((np.eye(3), np.array([0.012 * w, O['pel'][1], 0])), (0, 0, 0), P, 0, 0.07 * w); M['ab'] = j(M['pel'], d('ab', 'pel'), 0.08, 0.05 * w, -0.05 * w); M['ch'] = j(M['ab'], d('ch', 'ab'), 0.05, 0.07 * w, -0.05 * w); M['nk'] = j(M['ch'], d('nk', 'ch'), -0.55, 0, 0); M['hd'] = j(M['nk'], d('hd', 'nk'), -0.85 + 0.06 * math.sin(t * 1.7), 0.25 * math.sin(t * 0.9), 0.08 * math.sin(t * 1.1))
    for q, e, ph in (('l', -1, 0.0), ('r', 1, 0.5)):
        v = (u - ph) % 1; sw = math.cos(v * math.tau); up = max(0, -math.sin(v * math.tau)); sa = -sw; ua = max(0, math.sin(v * math.tau))
        M['t' + q] = j(M['pel'], d('t' + q, 'pel'), -P - 0.34 * sw - 0.1 * up, 0, e * 0.1); M['s' + q] = j(M['t' + q], d('s' + q, 't' + q), 1.47 + 0.34 * sw + 0.16 * up, 0, 0); M['f' + q] = j(M['s' + q], d('f' + q, 's' + q), 1.25, 0, 0); M['to' + q] = j(M['f' + q], d('to' + q, 'f' + q), 0.1, 0, 0)
        M['ua' + q] = j(M['ch'], d('ua' + q, 'ch'), -P - 0.13 - 0.36 * sa - 0.1 * ua, -e * 0.5, e * 0.12); M['fa' + q] = j(M['ua' + q], d('fa' + q, 'ua' + q), -0.06 - 0.5 * ua, -e * 0.9, -e * 0.06); M['ha' + q] = j(M['fa' + q], d('ha' + q, 'fa' + q), 0, 0, e * (1.4 - 0.36 * sa - 0.5 * ua)); M['fg' + q] = j(M['ha' + q], d('fg' + q, 'ha' + q), 0, 0, e * 0.25)
    return M
def feet(h, M): # heel, ball and toe tip of both feet, to stand them on the ground
    P = []
    for q, e in (('l', -1), ('r', 1)):
        x = e * h['leg']; zb = h['O'][B['to' + q]][2]
        for b, p in (('f' + q, (x, 0, h['heel'])), ('f' + q, (x, 0.0, zb)), ('to' + q, (x, 0, zb)), ('to' + q, (x, 0.0, zb - h['heel'] * 1.25))): R, t = M[b]; P.append(R @ (np.array(p) - h['O'][B[b]]) + t)
    return np.array(P)
def cycle(h, fem, amp, n): # a whole stride: poses, the height of the hips, and how far each moment carries the body
    Ms = [pose(h, fem, i / n, amp) for i in range(n)]; Fs = [feet(h, M) for M in Ms]; low = np.array([f[:, 1].min() for f in Fs]); step = np.zeros(n)
    for i in range(n):
        a, b = Fs[i], Fs[(i + 1) % n]; w = np.exp(-(a[:, 1] - low[i] + b[:, 1] - low[(i + 1) % n]) / 0.006); step[i] = -((b[:, 2] - a[:, 2]) * w).sum() / w.sum()
    return low, step

# ---- into Blender
g2b = lambda V: np.stack([V[:, 0], -V[:, 2], V[:, 1]], 1)
def materials():
    M = {}
    for k, (rough, spec, sub, sheen) in {'skin': (0.6, 0.35, 0.12, 0), 'eye': (0.08, 0.6, 0, 0), 'hair': (0.5, 0.4, 0, 0), 'cloth': (0.85, 0.2, 0, 0.25), 'gold': (0.25, 0.5, 0, 0)}.items():
        m = bpy.data.materials.new(k); m.use_nodes = True; t = m.node_tree; b = t.nodes['Principled BSDF']; a = t.nodes.new('ShaderNodeVertexColor'); a.layer_name = 'col'; t.links.new(a.outputs[0], b.inputs['Base Color']); b.inputs['Roughness'].default_value = rough; b.inputs['Specular IOR Level'].default_value = spec; b.inputs['Subsurface Weight'].default_value = sub; b.inputs['Subsurface Radius'].default_value = (0.04, 0.015, 0.008); b.inputs['Sheen Weight'].default_value = sheen; b.inputs['Metallic'].default_value = 0.9 if k == 'gold' else 0; m.use_backface_culling = False; M[k] = m
        if k in ('skin', 'cloth'):
            co = t.nodes.new('ShaderNodeTexCoord'); nz = t.nodes.new('ShaderNodeTexNoise'); nz.inputs['Scale'].default_value = 110 if k == 'skin' else 260; nz.inputs['Detail'].default_value = 3; t.links.new(co.outputs['Object'], nz.inputs['Vector']); bu = t.nodes.new('ShaderNodeBump'); bu.inputs['Strength'].default_value = 0.16 if k == 'skin' else 0.12; bu.inputs['Distance'].default_value = 0.004; t.links.new(nz.outputs['Fac'], bu.inputs['Height']); t.links.new(bu.outputs[0], b.inputs['Normal'])
            n2 = t.nodes.new('ShaderNodeTexNoise'); n2.inputs['Scale'].default_value = 16; n2.inputs['Detail'].default_value = 5; t.links.new(co.outputs['Object'], n2.inputs['Vector']); mr = t.nodes.new('ShaderNodeMapRange'); v = 0.16 if k == 'skin' else 0.07; mr.inputs[1].default_value = 0.3; mr.inputs[2].default_value = 0.7; mr.inputs[3].default_value = 1 - v; mr.inputs[4].default_value = 1 + v; t.links.new(n2.outputs['Fac'], mr.inputs[0]); mx = t.nodes.new('ShaderNodeVectorMath'); mx.operation = 'SCALE'; t.links.new(a.outputs[0], mx.inputs[0]); t.links.new(mr.outputs[0], mx.inputs['Scale']); t.links.new(mx.outputs[0], b.inputs['Base Color'])
    return M
def objects(parts, mats, tag):
    out = []
    for i, p in enumerate(parts):
        me = bpy.data.meshes.new(f'{tag}{p.name}{i}'); me.from_pydata(g2b(p.V).tolist(), [], p.F); me.polygons.foreach_set('use_smooth', [True] * len(p.F)); c = me.color_attributes.new('col', 'FLOAT_COLOR', 'POINT'); c.data.foreach_set('color', np.concatenate([p.col, np.ones((len(p.V), 1))], 1).astype('f').ravel()); ob = bpy.data.objects.new(me.name, me); me.materials.append(mats[p.mat]); bpy.context.scene.collection.objects.link(ob); out.append(ob)
        if p.name == 'skin': s = ob.modifiers.new('s', 'SUBSURF'); s.levels = s.render_levels = 1
    return out
def show(h, parts, obs, M, at=(0, 0, 0), blink=0.0, smile=0.0, size=1):
    for p, ob in zip(parts, obs):
        V = p.V + (p.blink * blink if hasattr(p, 'blink') else 0) + (p.smile * smile if hasattr(p, 'smile') else 0); ob.data.vertices.foreach_set('co', g2b(skin(V, p.W, M, h['O']) * size + np.array(at)).astype('f').ravel()); ob.data.update()
def stage(size, samples=32):
    sc = bpy.context.scene; w = bpy.data.worlds.new('w'); sc.world = w; w.use_nodes = True; w.node_tree.nodes['Background'].inputs[0].default_value = (0.52, 0.68, 0.85, 1); w.node_tree.nodes['Background'].inputs[1].default_value = 0.75
    for e, r, c, a in ((4.2, (0.85, 0.1, 0.65), (1, 0.93, 0.8), 0.03), (0.9, (1.0, 0, -2.2), (0.7, 0.82, 1), 0.3)): s = bpy.data.objects.new('s', bpy.data.lights.new('s', 'SUN')); s.data.energy = e * 0.78; s.data.color = c; s.data.angle = a; s.rotation_euler = r; sc.collection.objects.link(s)
    bpy.ops.mesh.primitive_plane_add(size=80); g = bpy.context.object; m = bpy.data.materials.new('ground'); m.use_nodes = True; t = m.node_tree; b = t.nodes['Principled BSDF']; b.inputs['Roughness'].default_value = 0.95; br = t.nodes.new('ShaderNodeTexBrick'); co = t.nodes.new('ShaderNodeTexCoord'); t.links.new(co.outputs['Object'], br.inputs[0]); br.inputs['Color1'].default_value = (0.36, 0.27, 0.19, 1); br.inputs['Color2'].default_value = (0.29, 0.22, 0.16, 1); br.inputs['Mortar'].default_value = (0.17, 0.2, 0.09, 1); br.inputs['Scale'].default_value = 1.6; br.inputs['Mortar Size'].default_value = 0.025; t.links.new(br.outputs[0], b.inputs['Base Color']); g.data.materials.append(m)
    sc.render.engine = 'BLENDER_EEVEE'; sc.eevee.taa_render_samples = samples; sc.render.resolution_x, sc.render.resolution_y = size; sc.view_settings.view_transform = 'AgX'; sc.view_settings.look = 'AgX - Medium High Contrast'; cam = bpy.data.objects.new('cam', bpy.data.cameras.new('cam')); sc.collection.objects.link(cam); sc.camera = cam; return sc, cam
def aim(cam, eye, at, lens=60): cam.location = eye; cam.rotation_euler = (Vector(at) - Vector(eye)).to_track_quat('-Z', 'Y').to_euler(); cam.data.lens = lens

def lowest(parts, h, M): p = parts[0]; i = sorted({j for f in p.F for j in f}); return skin(p.V[i], p.W[i], M, h['O'])[:, 1].min()
if __name__ == '__main__':
    AR = sys.argv[sys.argv.index('--') + 1:]; out, what = AR[:2]; part, of = [int(x) for x in AR[2:4]] if len(AR) > 3 else (0, 1); fresh(); sc, cam = stage((1500, 1000), 28); mats = materials(); n = 36
    who = [('man', -1.0, 0.9, 1.12), ('woman', 0.02, 0.8, 1.06), ('boy', 0.95, 1.0, 0.86), ('girl', -1.95, 0.95, 0.84), ('baby', 1.75, 1, 1.25)]; P = [build(w[0]) for w in who]; O = [objects(p[1], mats, w[0]) for p, w in zip(P, who)]; fem = [KIND[w[0]]['fem'] for w in who]; C = []
    for (h, parts), w, f in zip(P, who, fem):
        if w[0] != 'baby': C.append(cycle(h, f, w[2], n))
        else:
            p0 = parts[0]; grp = lambda ks: np.where(p0.W[:, [B[k] for k in ks]].sum(1) > 0.8)[0]; hand, knee = grp(('hal', 'har', 'fgl', 'fgr')), grp(('sl', 'sr', 'tl', 'tr')); lo = lambda i, M: skin(p0.V[i], p0.W[i], M, h['O'])[:, 1].min(); a, b = 1.0, 2.0
            for _ in range(14): # lean until hands and knees both touch the ground
                m = (a + b) / 2; M = crawl(h, 0.25, 0, m); a, b = (m, b) if lo(hand, M) > lo(knee, M) else (a, m)
            h['pitch'] = m; print('pitch', round(m, 2)); Ms = [crawl(h, i / n) for i in range(n)]; low = np.array([lowest(parts, h, M) for M in Ms]); kn = np.array([[(M[b][0] @ (h['O'][B['f' + b[1]]] - h['O'][B[b]]) * 0 + M[b][1])[2] for b in ('sl', 'sr')] for M in Ms]); d = kn - np.roll(kn, -1, 0); C.append((low, np.maximum(d.max(1), 0)))
    print('stride', [(w[0], round(float(c[1].sum()), 3)) for w, c in zip(who, C)])
    def put(i, u, z, t, turn=0, at=None, **k): h, parts = P[i]; M = crawl(h, u, t) if who[i][0] == 'baby' else pose(h, fem[i], u, who[i][2], t, i * 1.7); y = -np.interp(u % 1 * n, range(n + 1), np.append(C[i][0], C[i][0][0])); show(h, parts, O[i], M, (who[i][1] if at is None else at, y, z), **k)
    if what == 'still':
        U = (0.02, 0.55, 0.05, 0.5, 0.1); Z = (0, 0.1, 0.25, 0.25, 0.7)
        for i in range(5): put(i, U[i], Z[i], 0.3 + i * 0.4, smile=(0.25, 0.45, 0.7, 0.6, 0.6)[i])
        SH = dict(full=((1.6, -9.6, 1.9), (-0.1, 0, 1.12), 62), faces=((-0.4, -4.6, 2.3), (-0.5, -0.1, 2.17), 100), kids=((1.6, -5.6, 1.5), (0.95, -0.25, 1.0), 72), girl=((-2.4, -5.6, 1.5), (-1.95, -0.25, 0.93), 72), baby=((3.2, -2.7, 0.75), (1.75, -0.85, 0.36), 62), back=((-3.6, 8.6, 1.9), (0, 0, 1.15), 55))
        for j, (name, (eye, at, lens)) in enumerate(SH.items()):
            if j % of == part: aim(cam, eye, at, lens); sc.render.filepath = f'{out}/{name}.png'; bpy.ops.render.render(write_still=True)
    else:
        sc.render.resolution_x, sc.render.resolution_y = 1280, 720; sc.eevee.taa_render_samples = 16; fr = 180; z = [0.0, 0.0, 0.25, 0.2, 1.5]; u = [0.0, 0.37, 0.2, 0.7, 0.1]
        for f in range(fr):
            t = f / 30; mine = f % of == part
            for i in range(5) if mine else (): put(i, u[i], z[i], t, blink=max(0, 1 - abs((t + i * 1.3) % 2.7 - 1.5) / 0.09), smile=(0.25, 0.4, 0.6, 0.6, 0.5)[i])
            a = -0.55 + 1.2 * f / fr; zm = (z[0] + z[1]) / 2; aim(cam, (math.sin(a) * 8.6, -zm - math.cos(a) * 8.6, 1.9), (-0.1, -zm, 1.12), 45); sc.render.filepath = f'{out}/w{f:04d}.png'; mine and bpy.ops.render.render(write_still=True)
            for i in range(5): k = n / (30 * who[i][3]); z[i] += C[i][1][int(u[i] % 1 * n) % n] * k; u[i] += k / n
