# How babies get about in the game: they crawl only when it is quiet around them. When a crowd is there a parent picks them up
# and carries them (hip or chest). In early ages they are always carried on outings; prams come with the later ages.
# Parents with their babies: on the hip, against the chest, and in a pram. Preview only for now.
# blender --background --factory-startup --python tools/blender/carry.py -- <folder> still|walk [part of]
import sys, os; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from people import *
unit = lambda v: np.array(v, float) / np.linalg.norm(v)
def reach(h, M, q, hand, pole, palm=0.0, grip=0.3, lay=None): # lay = (where the hand points, where its palm faces); two-bone reach: the hand goes to a place, the elbow points towards the pole
    O = h['O']; s = M['ua' + q][1]; a = np.linalg.norm(O[B['fa' + q]] - O[B['ua' + q]]); b = np.linalg.norm(O[B['ha' + q]] - O[B['fa' + q]]); d = np.array(hand, float) - s; L = min(np.linalg.norm(d), (a + b) * 0.995); u = unit(d); c = (a * a + L * L - b * b) / (2 * a * L); p = np.array(pole, float) - s; p = unit(p - u * (p @ u)); el = s + a * (u * c + p * math.sqrt(max(0, 1 - c * c))); wr = s + u * L
    up = unit(el - s); fo = unit(wr - el); z = unit(fo - up * (fo @ up)); x = np.cross(-up, z); M['ua' + q] = (np.stack([x, -up, z], 1), s); M['fa' + q] = (np.stack([x, -fo, np.cross(x, -fo)], 1), el); e = -1 if q == 'l' else 1
    M['ha' + q] = joint(M['fa' + q], O[B['ha' + q]] - O[B['fa' + q]], 0, palm, 0); 
    if lay: d, n = unit(lay[0]), np.array(lay[1], float); n = unit(n - d * (n @ d)); x = -e * n; M['ha' + q] = (np.stack([x, -d, np.cross(x, -d)], 1), M['ha' + q][1])
    M['fg' + q] = joint(M['ha' + q], O[B['fg' + q]] - O[B['ha' + q]], 0, 0, -e * grip)
def child(h, base, t, flex, spread, knee, back=0.0, look=(0, 0), hands=None): # a baby held or sitting; base is where its hips are
    O = {b: h['O'][i] for i, b in enumerate(BONES)}; d = lambda a, b: O[a] - O[b]; M = {'pel': base}; M['ab'] = joint(base, d('ab', 'pel'), back * 0.5, 0, 0); M['ch'] = joint(M['ab'], d('ch', 'ab'), back * 0.5 + 0.015 * math.sin(t * 2.6), 0, 0); M['nk'] = joint(M['ch'], d('nk', 'ch'), look[0] * 0.4, look[1] * 0.4, 0); M['hd'] = joint(M['nk'], d('hd', 'nk'), look[0] * 0.6 + 0.05 * math.sin(t * 1.3), look[1] * 0.6 + 0.12 * math.sin(t * 0.8), 0.06 * math.sin(t * 1.1))
    for q, e in (('l', -1), ('r', 1)):
        k = 0.12 * math.sin(t * 2.2 + e); M['t' + q] = joint(M['pel'], d('t' + q, 'pel'), -flex, 0, e * spread); M['s' + q] = joint(M['t' + q], d('s' + q, 't' + q), knee + k, 0, 0); M['f' + q] = joint(M['s' + q], d('f' + q, 's' + q), 0.25, 0, 0); M['to' + q] = joint(M['f' + q], d('to' + q, 'f' + q), 0, 0, 0)
        M['ua' + q] = joint(M['ch'], d('ua' + q, 'ch'), -0.7, 0, e * 0.3); M['fa' + q] = joint(M['ua' + q], d('fa' + q, 'ua' + q), -0.9, 0, 0); M['ha' + q] = joint(M['fa' + q], d('ha' + q, 'fa' + q), 0, 0, 0); M['fg' + q] = joint(M['ha' + q], d('fg' + q, 'ha' + q), 0, 0, 0)
        if hands: H1 = hands[q]; reach(h, M, q, M['ch'][0] @ np.array(H1) + M['ch'][1], M['ch'][0] @ np.array([e * 0.5, -0.4, 0.0]) + M['ch'][1])
    return M

# ---- the pram: a sprung tub on four spoked wheels, with a folding hood
def ball(o, r): b = bead(np.zeros(3), 1, 'hd', np.ones(3), 'x'); return b.V * np.array(r) + np.array(o), b.F
def pram():
    steel, navy, cream, wood, rub = lin(0xc9ccd0), lin(0x1f3558), lin(0xe9dfc8), lin(0x7a4a28), lin(0x26262a); body, metal, wheel = Bits(), Bits(), Bits(); m = 48; rows = []
    for u in np.linspace(0, 1, 13): # tub, outside then inside
        for side in (0,): y = 0.56 + 0.4 * u; w = 0.14 + 0.115 * u ** 0.45; l = 0.3 + 0.2 * u ** 0.55; rows.append((y, w, l, navy if u < 0.9 else cream))
    for u in np.linspace(1, 0, 10): rows.append((0.62 + 0.345 * u, (0.12 + 0.115 * u ** 0.45), (0.28 + 0.2 * u ** 0.55), cream))
    P, C, f = [], [], []
    for y, w, l, c in rows:
        for j in range(m): a = j / m * math.tau; p = 0.62; P.append([w * np.sign(math.sin(a)) * abs(math.sin(a)) ** p, y + 0.03 * abs(math.cos(a)) ** 3, l * np.sign(math.cos(a)) * abs(math.cos(a)) ** p]); C.append(c)
    for i in range(len(rows) - 1):
        for j in range(m): f.append([i * m + j, i * m + (j + 1) % m, (i + 1) * m + (j + 1) % m, (i + 1) * m + j])
    f.append([(len(rows) - 1) * m + j for j in range(m)]); f.append([j for j in range(m)][::-1]); body.add(P, f, C)
    # hood: ribs fanning out from the hinge, cloth sagging a little between them
    P, C, f = [], [], []; n, r = 41, 28
    for th in (0, 0.012):
        for i in range(n):
            g = i / (n - 1); a = math.radians(-6 + 112 * g); sag = 0.014 * abs(math.sin(g * math.pi * 4))
            for j in range(r + 1): v = j / r * math.pi; R = 0.5 - sag - th; P.append([0.262 * math.cos(v) * (1 - th * 2), 0.97 + (R * 0.98) * math.sin(v) ** 0.62 * math.sin(a), -0.02 - (R * 0.92) * math.sin(v) ** 0.62 * math.cos(a)]); C.append(cream if i > n - 4 or th else navy)
    N = n * (r + 1)
    for k in (0, 1):
        for i in range(n - 1):
            for j in range(r): q = [k * N + i * (r + 1) + j, k * N + i * (r + 1) + j + 1, k * N + (i + 1) * (r + 1) + j + 1, k * N + (i + 1) * (r + 1) + j]; f.append(q if k else q[::-1])
    for j in range(r): a = (n - 1) * (r + 1) + j; f.append([a, a + 1, a + 1 + N, a + N])
    body.add(P, f, C); V, F = ball((0, 0.78, 0.1), (0.2, 0.1, 0.33)); body.add(V, F, lin(0xf3d9dd)) # blanket
    for e in (-1, 1):
        metal.tube([(e * 0.2, 0.62, -0.42), (e * 0.24, 0.42, -0.3), (e * 0.25, 0.36, 0), (e * 0.24, 0.42, 0.3), (e * 0.2, 0.62, 0.42)], 0.012, steel); t = np.linspace(0, 1, 9)
        metal.tube([(e * (0.262 - 0.0 * k), 0.9 + 0.44 * k + 0.05 * math.sin(k * math.pi), -0.35 - 0.52 * k) for k in t], 0.013, steel); V, F = ball((e * 0.272, 0.97, -0.02), (0.012, 0.025, 0.025)); metal.add(V, F, steel)
    metal.tube([(x, 1.34, -0.87) for x in np.linspace(-0.262, 0.262, 7)], 0.021, wood)
    for z in (-0.36, 0.36): metal.tube([(x, 0.25, z) for x in np.linspace(-0.3, 0.3, 5)], 0.013, steel); [metal.tube([(e * 0.245, 0.4, z * 0.8), (e * 0.245, 0.25, z)], 0.012, steel) for e in (-1, 1)]
    W = [(e * 0.3, 0.25, z) for z in (-0.36, 0.36) for e in (-1, 1)]; ring = [(0, 0.232 * math.cos(a), 0.232 * math.sin(a)) for a in np.arange(40) / 40 * math.tau]; wheel.tube(ring, 0.018, rub, True); wheel.tube([(0, y * 0.925, z * 0.925) for _, y, z in ring], 0.009, steel, True)
    for k in range(12): a = k / 12 * math.tau; wheel.tube([(0, 0, 0), (0, 0.215 * math.cos(a), 0.215 * math.sin(a))], 0.0035, steel, m=5)
    V, F = ball((0, 0, 0), (0.022, 0.03, 0.03)); wheel.add(V, F, steel); return body, metal, wheel, W
def thing(b, mat, tag): p = Part(tag, np.array(b.V), b.F, np.zeros((len(b.V), 1)), np.array(b.C), mat); return p, objects([p], MATS, tag)[0]
def place(p, ob, V): ob.data.vertices.foreach_set('co', g2b(V).astype('f').ravel()); ob.data.update()

if __name__ == '__main__':
    AR = sys.argv[sys.argv.index('--') + 1:]; out, what = AR[:2]; part, of = [int(x) for x in AR[2:4]] if len(AR) > 3 else (0, 1); fresh(); sc, cam = stage((1500, 1000), 24); MATS = materials(); MATS['steel'] = MATS['gold']; n = 36
    built = {k: build(k) for k in ('man', 'woman', 'baby')}
    def recolour(parts, a, b): # another cloth for the second mother
        import copy; R = []
        for p in parts:
            q = copy.copy(p)
            if p.name in ('skirt', 'frill', 'fall', 'blouse'): c = p.col.copy(); red = (c[:, 0] > c[:, 1] * 3); c[red] = (a if p.name != 'blouse' else b) * (1.15 if p.name == 'frill' else 1); q.col = c
            R.append(q)
        return R
    wh, wp = built['woman']; cast = [('hip', wh, wp, -1.25, 0.72, 1.12, 1), ('chest', built['man'][0], built['man'][1], 0.0, 0.78, 1.16, 0), ('pram', wh, recolour(wp, lin(0x2c7a6b), lin(0x1c5348)), 1.3, 0.72, 1.12, 1)]; bh, bp = built['baby']
    ob = [objects(c[2], MATS, c[0]) for c in cast]; kid = [objects(bp, MATS, 'b' + c[0]) for c in cast]; C = [cycle(c[1], c[6], c[4], n) for c in cast]; bb, mm, ww, WH = pram(); PB = thing(bb, 'cloth', 'tub'); PM = thing(mm, 'steel', 'frame'); PW = [thing(ww, 'cloth', f'w{i}') for i in range(4)]
    def put(i, u, z, t, blink=0.0):
        kind, h, parts, x, amp, _, fem = cast[i]; M = pose(h, fem, u, amp, t, i * 1.7); y = -np.interp(u % 1 * n, range(n + 1), np.append(C[i][0], C[i][0][0])); at = (x, y, z); O = h['O']; R, o = M['ab'] if kind != 'pram' else (np.eye(3), np.zeros(3)); w = lambda p: R @ np.array(p, float) + o; hip = O[B['pel']][1]
        if kind == 'hip': # astride the hip, a leg in front and a leg behind, the mother's arm round its back
            base = joint((R, w((-0.25, 0.03, 0.03))), (0, 0, 0), 0.0, 1.12, 0); base = joint(base, (0, 0, 0), 0.08, 0, 0); K = child(bh, base, t, 1.0, 0.72, 1.05, 0.02, (-0.05, -0.75), dict(l=(0.02, 0.1, 0.2), r=(0.1, 0.06, 0.17)))
            reach(h, M, 'l', w((-0.375, -0.09, 0.10)), w((-1.8, -0.5, -0.5)), 0.2, 0.35, (R @ np.array([0.85, 0.05, 0.5]), R @ np.array([0.0, 1.0, 0.0]))); M['nk'] = joint(M['nk'], (0, 0, 0), 0.08 * (0.5 + 0.5 * math.sin(t * 0.7)), -0.35 * (0.5 + 0.5 * math.sin(t * 0.7)), 0); M['hd'] = joint(M['nk'], O[B['hd']] - O[B['nk']], 0.02, -0.12, 0.05)
        elif kind == 'chest': # held against the chest, its head at his shoulder
            base = joint((R, w((-0.05, 0.12, 0.335))), (0, 0, 0), 0.0, math.pi - 0.12, 0); base = joint(base, (0, 0, 0), 0.16, 0, 0); K = child(bh, base, t, 1.05, 0.6, 1.2, 0.05, (-0.1, 0.9), dict(l=(-0.16, 0.13, 0.15), r=(0.16, 0.12, 0.15)))
            reach(h, M, 'r', w((0.10, -0.02, 0.36)), w((1.2, -0.5, -0.1)), -0.5, 0.35, (R @ np.array([-1, 0.0, 0.1]), R @ np.array([0.0, 1.0, -0.35]))); reach(h, M, 'l', w((-0.19, 0.25, 0.44)), w((-1.2, -0.5, 0.4)), 0.0, 0.25, (R @ np.array([1, 0.12, 0.08]), R @ np.array([0.0, 0.0, -1.0])))
        else: # hands on the handle, the baby sitting up inside, looking out
            pz = 1.13; bob = 0.004 * math.sin(z * 9); base = joint((np.eye(3), np.array([0, 0.80 - y + bob, pz - 0.1])), (0, 0, 0), -0.22, 0, 0); K = child(bh, base, t, 1.75, 0.1, 0.12, 0.1, (0.12, 0.25))
            for q, e in (('l', -1), ('r', 1)): reach(h, M, q, (e * 0.17, 1.375 - y, pz - 0.87 - 0.07), (e * 0.8, 0.9, -0.4), e * 0.5, 0.9)
            for (p, o2) in (PB, PM): place(p, o2, p.V + np.array([x, bob, z + pz]))
            a = z / 0.25; c, s = math.cos(a), math.sin(a)
            for (p, o2), wc in zip(PW, WH): V = p.V; place(p, o2, np.stack([V[:, 0], V[:, 1] * c - V[:, 2] * s, V[:, 1] * s + V[:, 2] * c], 1) + np.array(wc) + np.array([x, 0, z + pz]))
        show(h, parts, ob[i], M, at, blink, 0.45); show(bh, bp, kid[i], K, at, max(0, 1 - abs((t + i * 0.9 + 1) % 3.1 - 1.5) / 0.09), 0.5)
    if what == 'still':
        for i, u in enumerate((0.05, 0.55, 0.3)): put(i, u, (0, 0.1, -0.35)[i], 1.0 + i)
        SH = dict(all=((1.2, -9.0, 1.9), (0.05, 0, 1.2), 62), hip=((-2.9, -4.6, 1.9), (-1.3, 0, 1.6), 72), chest=((1.4, -5.0, 1.9), (0, -0.1, 1.75), 75), pram=((5.0, -4.6, 1.7), (1.3, -0.35, 1.05), 62), hipside=((-6.4, -1.6, 1.7), (-1.3, 0, 1.55), 75), back=((-2.8, 8.0, 1.9), (0, 0, 1.2), 60))
        for j, (name, (eye, at, lens)) in enumerate(SH.items()):
            if j % of == part: aim(cam, eye, at, lens); sc.render.filepath = f'{out}/{name}.png'; bpy.ops.render.render(write_still=True)
    else:
        sc.render.resolution_x, sc.render.resolution_y = 1280, 720; sc.eevee.taa_render_samples = 14; fr = 132; z = [0.0, 0.1, -0.35]; u = [0.0, 0.4, 0.7]
        for f in range(fr):
            t = f / 24; mine = f % of == part
            for i in range(3) if mine else (): put(i, u[i], z[i], t, max(0, 1 - abs((t + i * 1.3) % 2.7 - 1.5) / 0.09))
            a = -0.5 + 1.15 * f / fr; zm = sum(z) / 3; aim(cam, (math.sin(a) * 8, -zm - math.cos(a) * 8, 1.9), (0.1, -zm - 0.2, 1.2), 50); sc.render.filepath = f'{out}/w{f:04d}.png'; mine and bpy.ops.render.render(write_still=True)
            for i in range(3): k = n / (24 * cast[i][5]); z[i] += C[i][1][int(u[i] % 1 * n) % n] * k; u[i] += k / n
