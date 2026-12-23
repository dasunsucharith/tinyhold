# The Sri Lankan elephant, sculpted as one smooth body. y is up, z is ahead, sizes in metres.
#   blender --background --factory-startup --python tools/blender/elephant.py -- <folder for pictures>
import bpy, sys, os, math, numpy as np
from mathutils import Vector, noise
A = lambda *a: np.array(a, float)
OUT = sys.argv[sys.argv.index('--') + 1] if '--' in sys.argv else '.'
CELL = float(os.environ.get('CELL', 0.022))
bpy.ops.wm.read_factory_settings(use_empty=True)

# ---- the body: soft shapes that melt into each other
lo, hi = A(-1.05, -0.06, -1.75), A(1.05, 3.3, 2.75); N = np.ceil((hi - lo) / CELL).astype(int); ax = [lo[i] + np.arange(N[i]) * CELL for i in range(3)]
X, Y, Z = (a.astype(np.float32) for a in np.meshgrid(*ax, indexing='ij', sparse=True)); D = np.full(N, 9.0, np.float32)
def join(d, k, cut=False):
    global D
    if cut: h = np.maximum(k - np.abs(D + d), 0) / k; D = np.maximum(D, -d) + h * h * k / 4
    else: h = np.maximum(k - np.abs(D - d), 0) / k; D = np.minimum(D, d) - h * h * k / 4
def egg(c, r, k=0.2, cut=False, tilt=0.0):
    y, z = Y - c[1], Z - c[2]; s, q = math.sin(tilt), math.cos(tilt); y, z = y * q - z * s, y * s + z * q; x = X - c[0]
    a = np.sqrt((x / r[0]) ** 2 + (y / r[1]) ** 2 + (z / r[2]) ** 2); b = np.sqrt((x / r[0] ** 2) ** 2 + (y / r[1] ** 2) ** 2 + (z / r[2] ** 2) ** 2); join(a * (a - 1) / np.maximum(b, 1e-4), k, cut)
def limb(pts, k=0.1, flat=1.0): # a tube through places, each (x, y, z, thickness)
    d = None
    for p, q in zip(pts, pts[1:]):
        p, q = A(*p), A(*q); v = q[:3] - p[:3]; t = np.clip(((X - p[0]) * v[0] + (Y - p[1]) * v[1] + (Z - p[2]) * v[2]) / (v @ v), 0, 1); e = np.sqrt(((X - p[0] - v[0] * t) / flat) ** 2 + (Y - p[1] - v[1] * t) ** 2 + (Z - p[2] - v[2] * t) ** 2) - (p[3] + (q[3] - p[3]) * t)
        if d is None: d = e
        else: h = np.maximum(0.06 - np.abs(d - e), 0) / 0.06; d = np.minimum(d, e) - h * h * 0.015
    join(d, k)
def curve(pts, n=26): # soft bends through the places given
    P = np.array(pts, float); P = np.vstack([2 * P[0] - P[1], P, 2 * P[-1] - P[-2]]); out = []
    for i in range(1, len(P) - 2):
        for t in np.linspace(0, 1, max(2, n // (len(P) - 3)), endpoint=False): a, b, c, d = P[i - 1:i + 3]; out.append(0.5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (3 * b - a - 3 * c + d) * t ** 3))
    return out + [P[-2]]
egg((0, 1.86, 0.42), (0.56, 0.72, 0.86)); egg((0, 1.80, -0.22), (0.66, 0.72, 0.92)); egg((0, 1.86, -0.86), (0.50, 0.66, 0.60), 0.25)
limb([(0, 2.30, 0.85, 0.20), (0, 2.50, 0.25, 0.17), (0, 2.50, -0.35, 0.16), (0, 2.28, -0.95, 0.17), (0, 2.02, -1.27, 0.14)], 0.42) # the arch of the back
for s in (-1, 1):
    egg((s * 0.36, 1.86, 0.74), (0.22, 0.52, 0.30), 0.22, tilt=-0.2); egg((s * 0.31, 1.66, -0.86), (0.25, 0.60, 0.42), 0.22, tilt=0.12) # shoulder, thigh
    limb(curve([(s * 0.38, 1.75, 0.70, 0.27), (s * 0.40, 1.28, 0.62, 0.215), (s * 0.385, 0.95, 0.66, 0.175), (s * 0.375, 0.62, 0.70, 0.172), (s * 0.37, 0.34, 0.70, 0.158), (s * 0.37, 0.13, 0.735, 0.185)]), 0.16)
    limb(curve([(s * 0.33, 1.55, -0.86, 0.33), (s * 0.375, 1.12, -0.70, 0.225), (s * 0.375, 0.86, -0.72, 0.175), (s * 0.365, 0.55, -0.90, 0.145), (s * 0.36, 0.32, -0.95, 0.145), (s * 0.36, 0.12, -0.90, 0.17)]), 0.16)
    egg((s * 0.37, 0.07, 0.755), (0.215, 0.13, 0.225), 0.06); egg((s * 0.36, 0.07, -0.875), (0.188, 0.12, 0.215), 0.06) # broad cushioned feet
limb([(0, 2.16, 0.72, 0.52), (0, 2.26, 1.12, 0.43), (0, 2.33, 1.42, 0.38)], 0.3, 0.86) # neck
egg((0, 2.36, 1.50), (0.40, 0.46, 0.40), 0.18); egg((0, 2.12, 1.62), (0.35, 0.33, 0.32), 0.18)
for s in (-1, 1):
    egg((s * 0.155, 2.70, 1.47), (0.215, 0.25, 0.27), 0.12) # the two domes of the crown
    egg((s * 0.25, 2.40, 1.72), (0.12, 0.085, 0.15), 0.12); egg((s * 0.27, 2.02, 1.62), (0.11, 0.22, 0.20), 0.18) # brow, cheek
    egg((s * 0.47, 2.47, 1.56), (0.11, 0.13, 0.17), 0.16, cut=True) # the hollow of the temple
    limb([(s * 0.15, 2.13, 1.80, 0.105), (s * 0.165, 1.93, 1.93, 0.082)], 0.08) # where a tush sits
egg((0, 2.62, 1.86), (0.12, 0.2, 0.1), 0.16, cut=True)
TR = curve([(0, 2.44, 1.72, 0.25), (0, 2.18, 1.92, 0.225), (0, 1.86, 2.05, 0.188), (0, 1.48, 2.10, 0.152), (0, 1.08, 2.07, 0.122), (0, 0.72, 2.04, 0.099), (0, 0.44, 2.08, 0.082), (0, 0.285, 2.21, 0.071), (0, 0.30, 2.36, 0.062)], 60); limb(TR, 0.12)
egg((0, 0.355, 2.425), (0.022, 0.032, 0.045), 0.04) # the one finger at the tip
limb([(0, 1.96, 1.50, 0.20), (0, 1.80, 1.70, 0.125), (0, 1.735, 1.86, 0.062)], 0.12) # the pointed lower lip
limb(curve([(0, 2.12, -1.33, 0.085), (0, 1.90, -1.47, 0.055), (0, 1.45, -1.50, 0.035), (0, 1.0, -1.47, 0.026), (0, 0.80, -1.46, 0.022)]), 0.12)
import openvdb
g = openvdb.FloatGrid(9.0); g.copyFromArray(D.astype(np.float32)); P, Q = g.convertToQuads(0.0); P = P * CELL + lo
NRM = np.zeros_like(P); a = P[Q]; fn = np.cross(a[:, 2] - a[:, 0], a[:, 3] - a[:, 1]); [np.add.at(NRM, Q[:, i], fn) for i in range(4)]; NRM /= np.linalg.norm(NRM, axis=1)[:, None] + 1e-9
if (NRM * (P - A(0, 1.9, 0)))[np.abs(P[:, 0]) > 0.6].sum() < 0: NRM = -NRM; Q = Q[:, ::-1]

# ---- folds of the skin
ss = lambda x, a, b: np.clip((x - a) / (b - a), 0, 1) ** 2 * (3 - 2 * np.clip((x - a) / (b - a), 0, 1))
def nz(P, f, seed=0.0, st=(1, 1, 1)): return np.array([noise.noise(Vector((p[0] * f * st[0] + seed, p[1] * f * st[1] + seed * 2, p[2] * f * st[2]))) for p in P])
T = np.array(TR); d2 = ((P[:, None] - T[None, :, :3]) ** 2).sum(2); ti = d2.argmin(1); L = np.r_[0, np.cumsum(np.linalg.norm(np.diff(T[:, :3], axis=0), axis=1))]
i0 = np.clip(ti, 1, len(T) - 2); tv = T[i0 + 1, :3] - T[i0 - 1, :3]; tv /= np.linalg.norm(tv, axis=1)[:, None]; along = L[ti] + ((P - T[ti, :3]) * tv).sum(1); onT = (np.sqrt(d2.min(1)) < T[ti, 3] * 1.35) * ss(along, 0.12, 0.45) * (P[:, 2] > 1.75)
w = nz(P, 5, 3) * 0.05; dent = np.zeros(len(P))
dent -= onT * 0.012 * np.exp(-((np.sin((along + w * 0.5) * 62) + 1) / 0.42)) * (1 - 0.45 * ss(along, 1.6, 2.3)) # rings of the trunk
low = P[:, 1] < 1.35; leg = low & (np.abs(P[:, 0]) > 0.1) & (P[:, 2] < 1.4) & (P[:, 2] > -1.3)
for h, z0, f in ((0.66, 0.7, 1), (0.74, 0.7, 1), (0.36, 0.7, 1), (0.30, 0.7, .8), (1.0, -0.7, 1), (0.93, -0.7, 1), (0.36, -0.9, 1), (0.42, -0.9, .8), (1.18, 0.7, .9)): dent -= leg * (np.sign(P[:, 2]) == np.sign(z0)) * 0.013 * f * np.exp(-((P[:, 1] - h + w * 1.6) / 0.011) ** 2) # knees and wrists
body = (P[:, 2] < 1.35) & (P[:, 1] > 1.05) & (P[:, 2] > -1.36)
fold = nz(P, 3.2, 7, (1, 0.7, 1.7)); dent += body * 0.016 * fold; dent -= body * 0.012 * np.exp(-(nz(P, 4.2, 11, (0.8, 0.8, 2.0)) / 0.05) ** 2) # hanging folds of the flank
nk = np.exp(-((P[:, 2] - 1.12) / 0.16) ** 2) * (P[:, 1] > 1.6); dent -= nk * 0.012 * np.exp(-(np.sin((P[:, 2] + w * 1.4 + 0.12 * (P[:, 1] - 2.2)) * 46) + 1) / 0.5)
head = (P[:, 2] > 1.4) & (onT < 0.3); dent -= head * 0.004 * np.exp(-(nz(P, 9, 5) / 0.06) ** 2)
for s in (-1, 1): # round the eye
    r = np.linalg.norm((P - A(s * 0.345, 2.315, 1.745)) * A(0.6, 1.25, 1), axis=1); dent -= 0.007 * np.exp(-((np.sin(r * 130) + 1) / 0.5)) * np.exp(-((r - 0.075) / 0.045) ** 2); dent -= 0.022 * np.exp(-(r / 0.034) ** 2)
P2 = P + NRM * dent[:, None]

# ---- colour: dark, dusty on top, freckled pink where the grey has worn away
def paint(P, n, ear=None):
    c = np.tile(A(0.098, 0.086, 0.080), (len(P), 1)); c *= (1 + 0.28 * nz(P, 2.3, 2) + 0.18 * nz(P, 13, 4))[:, None]; dust = ss(n[:, 1], 0.2, 1) * 0.5 + 0.22 * (1 - ss(P[:, 1], 0.1, 0.8)); c = c * (1 - dust[:, None]) + A(0.20, 0.145, 0.105) * dust[:, None]
    pink = np.zeros(len(P)); z = P[:, 2]; y = P[:, 1]
    if ear is None: pink = np.maximum(ss(z, 1.72, 2.12) * ss(y, 0.85, 1.6) * (1 - 0.55 * ss(y, 2.1, 2.6)) * 0.62 * (1 - ss(np.abs(P[:, 0]), 0.12, 0.30)), 0.35 * np.exp(-((y - 1.75) / 0.2) ** 2) * (z > 1.4))
    else: pink = ear
    fk = ss(nz(P, 22, 9) * 0.42 + nz(P, 58, 1) * 0.55 + nz(P, 6, 8) * 0.3 + pink * 0.8 - 0.5, 0, 0.22) * ss(pink, 0.05, 0.5); return c * (1 - 0.62 * fk[:, None]) + A(0.50, 0.30, 0.235) * 0.62 * fk[:, None]
def make(name, V, F, C, mat, sub=0):
    me = bpy.data.meshes.new(name); me.from_pydata([(p[0], -p[2], p[1]) for p in V], [], [list(map(int, f)) for f in F]); me.update(); ob = bpy.data.objects.new(name, me); bpy.context.scene.collection.objects.link(ob); at = me.color_attributes.new('shade', 'FLOAT_COLOR', 'POINT')
    at.data.foreach_set('color', np.c_[np.clip(C, 0, 1), np.ones(len(V))].astype(np.float32).ravel()); me.shade_smooth(); me.materials.append(mat)
    if sub: m = ob.modifiers.new('s', 'SUBSURF'); m.levels = m.render_levels = sub
    return ob
def material(name, rough=0.8, bump=0.0, coat=0.0): # with bump, creases of two sizes, stretched and broken up
    m = bpy.data.materials.new(name); m.use_nodes = True; t = m.node_tree; b = next(n for n in t.nodes if n.type == 'BSDF_PRINCIPLED'); v = t.nodes.new('ShaderNodeVertexColor'); v.layer_name = 'shade'; t.links.new(v.outputs[0], b.inputs['Base Color']); b.inputs['Roughness'].default_value = rough; b.inputs['Coat Weight'].default_value = coat
    if bump:
        L = t.links.new; nw = t.nodes.new; g = nw('ShaderNodeNewGeometry'); no = nw('ShaderNodeTexNoise'); no.inputs['Scale'].default_value = 5; no.inputs['Detail'].default_value = 4; L(g.outputs['Position'], no.inputs[0]); H = None
        for scale, st, wt, push in ((17, (1, 1.5, 0.75), 0.55, 0.22), (52, (1, 1, 1.25), 0.45, 0.10)):
            mx = nw('ShaderNodeVectorMath'); mx.operation = 'MULTIPLY_ADD'; mx.inputs[1].default_value = (push,) * 3; L(no.outputs['Color'], mx.inputs[0]); L(g.outputs['Position'], mx.inputs[2]); sq = nw('ShaderNodeVectorMath'); sq.operation = 'MULTIPLY'; sq.inputs[1].default_value = st; L(mx.outputs[0], sq.inputs[0])
            vo = nw('ShaderNodeTexVoronoi'); vo.feature = 'DISTANCE_TO_EDGE'; vo.inputs['Scale'].default_value = scale; L(sq.outputs[0], vo.inputs[0]); r = nw('ShaderNodeMapRange'); r.interpolation_type = 'SMOOTHSTEP'; r.inputs[2].default_value = 0.22; L(vo.outputs[0], r.inputs[0])
            n2 = nw('ShaderNodeTexNoise'); n2.inputs['Scale'].default_value = scale * 0.16; L(g.outputs['Position'], n2.inputs[0]); k = nw('ShaderNodeMath'); k.operation = 'MULTIPLY'; L(r.outputs[0], k.inputs[0]); L(n2.outputs[0], k.inputs[1]); w = nw('ShaderNodeMath'); w.operation = 'MULTIPLY_ADD'; w.inputs[1].default_value = wt; L(k.outputs[0], w.inputs[0]); w.inputs[2].default_value = 0
            if H: L(H.outputs[0], w.inputs[2])
            H = w
        bp = nw('ShaderNodeBump'); bp.inputs['Strength'].default_value = bump; bp.inputs['Distance'].default_value = 0.02; L(H.outputs[0], bp.inputs['Height']); L(bp.outputs[0], b.inputs['Normal'])
    return m
HIDE = material('hide', 0.82, 0.6); NAIL = material('nail', 0.5); EYE = material('eye', 0.08, 0, 1.0); IVORY = material('ivory', 0.35); HAIR = material('hair', 0.6)
make('body', P2, Q, paint(P2, NRM), HIDE)

# ---- ears: a thin sheet, folded over at the top, coming to a point below
EDGE = curve([(1.48, 2.52), (1.32, 2.71), (1.04, 2.74), (0.80, 2.60), (0.72, 2.32), (0.80, 2.02), (0.98, 1.72), (1.14, 1.58), (1.28, 1.74), (1.46, 2.06)], 90); EDGE = np.array(EDGE)
for s in (-1, 1):
    m = len(EDGE); rings = 16; root = np.stack([np.full(m, 1.50), np.clip(EDGE[:, 1], 2.05, 2.55)], 1); V, F, U = [], [], []
    for side in (0, 1):
        for i in range(rings + 1):
            u = i / rings; q = root + (EDGE - root) * u; z, y = q[:, 0], q[:, 1]; back = np.clip(1.50 - z, 0, 1); x = 0.30 + 0.64 * back ** 0.8 - 0.42 * back ** 2.2 + 0.035 * np.sin(y * 15 + back * 5) * back / 0.6 + 0.012 * np.sin(z * 30 + y * 9) * back
            top = ss(y, 2.52, 2.71); x = x + 0.085 * top * u; y = y - 0.10 * top * u ** 2; th = 0.017 * (1 - 0.72 * u) * (1 if side else -1) * (0 if i == rings else 1)
            V.append(np.stack([s * (x + th), y, z], 1)); U.append(np.full(m, u) * np.clip(back * 2, 0, 1))
    V = np.concatenate(V); U = np.concatenate(U); R = rings + 1
    for side in (0, 1):
        for i in range(rings):
            for j in range(m - 1): f = [(side * R + i) * m + j, (side * R + i) * m + j + 1, (side * R + i + 1) * m + j + 1, (side * R + i + 1) * m + j]; F.append(f if (side == 1) == (s == 1) else f[::-1])
    n = np.zeros((len(V), 3)); make('ear%d' % s, V, F, paint(V, n, 0.12 + 0.72 * U ** 1.8), HIDE)
# ---- eyes, nails, tushes, hair
def ball(name, c, r, mat, col, squash=(1, 1, 1), turn=0.0, cut=None):
    n, m = 14, 20; V = []
    for i in range(n + 1):
        for j in range(m): a, b = math.pi * i / n, math.tau * j / m; p = A(math.sin(a) * math.cos(b), math.cos(a), math.sin(a) * math.sin(b)) * r * A(*squash); V.append(A(p[0] * math.cos(turn) + p[2] * math.sin(turn), p[1], -p[0] * math.sin(turn) + p[2] * math.cos(turn)) + A(*c))
    F = [[i * m + j, i * m + (j + 1) % m, (i + 1) * m + (j + 1) % m, (i + 1) * m + j] for i in range(n) for j in range(m)]; V = np.array(V); C = np.tile(A(*col), (len(V), 1)); 
    if cut is not None: C = cut(V - A(*c), C)
    return make(name, V, F, C, mat)
from mathutils.bvhtree import BVHTree
tr = BVHTree.FromPolygons([Vector(p) for p in P2], [list(map(int, f)) for f in Q])
def skin_at(o, d): h = tr.ray_cast(Vector(o), Vector(d).normalized()); return A(*h[0]), A(*h[1])
for s in (-1, 1):
    e, n = skin_at((s * 0.9, 2.315, 1.745), (-s, 0, 0)); look = A(s * 0.86, 0, 0.5)
    def iris(p, C): k = (p @ look) / (np.linalg.norm(p, axis=1) + 1e-9); C = C.copy(); C[k > 0.72] = A(0.20, 0.085, 0.022); C[k > 0.90] = 0.004; return C
    ball('eye', e - A(s * 0.012, 0, 0), 0.031, EYE, (0.05, 0.03, 0.025), cut=iris)
    for up in (1, -1): # lids
        V, F = [], []; n0 = 15
        for i in range(n0):
            for j in range(6): a = math.pi * i / (n0 - 1); b = j / 5; r = 0.034 + 0.018 * b; V.append(e - A(s * 0.012, 0, 0) + A(s * (0.030 * math.sin(a) * (1 - 0.55 * b) + 0.012 * (1 - b)), up * r * math.sin(a) * (0.62 + b * 0.75) + (0.004 if up > 0 else -0.006), math.cos(a) * r * 1.08))
        F = [[i * 6 + j, i * 6 + j + 1, (i + 1) * 6 + j + 1, (i + 1) * 6 + j] for i in range(n0 - 1) for j in range(5)]; make('lid', np.array(V), F, np.tile(A(0.085, 0.072, 0.066), (len(V), 1)), HIDE, 1)
    for z0, x0, k, rad in ((0.755, 0.37, 5, 0.2), (-0.875, 0.36, 4, 0.18)): # five nails in front, four behind
        for i in range(k): a = (i - (k - 1) / 2) * 0.47; o = A(s * x0 + math.sin(a) * 0.6, 0.075, z0 + math.cos(a) * 0.6); h, _ = skin_at(o, (-math.sin(a), 0, -math.cos(a))); ball('nail', h - A(math.sin(a), 0, math.cos(a)) * 0.012, 0.045, NAIL, (0.42, 0.33, 0.25), (0.92, 1.0, 0.52), a)
def strands(name, S, r, col): # thin hairs, each a bent line
    V, F = [], []
    for p in S:
        o = len(V)
        for i, q in enumerate(p):
            for a in (0, 2.09, 4.19): V.append(A(*q) + A(math.cos(a), 0, math.sin(a)) * r * (1 - i / len(p)))
        F += [[o + i * 3 + j, o + i * 3 + (j + 1) % 3, o + i * 3 + 3 + (j + 1) % 3, o + i * 3 + 3 + j] for i in range(len(p) - 1) for j in range(3)]
    make(name, np.array(V), F, np.tile(A(*col), (len(V), 1)), HAIR)
R = np.random.default_rng(3); S = []
for i in range(260): z = 0.80 + 0.32 * R.random(); e = R.choice([-1, 1]); q = A(0.024 * R.normal(), z, -1.465 + 0.02 * e * R.random()); S.append([q + A(0.012 * R.normal() * t, -0.30 * t * (0.6 + 0.4 * R.random()), 0.05 * e * t * (1 - 0.5 * t)) for t in np.linspace(0, 1, 5)])
strands('tuft', S, 0.004, (0.012, 0.01, 0.01)); S = []
for i in range(420): # the thin fuzz of the crown
    a = R.uniform(0, math.tau); r = 0.34 * math.sqrt(R.random()); h = tr.ray_cast(Vector((math.cos(a) * r, 3.2, 1.42 + math.sin(a) * r)), Vector((0, -1, 0)))
    if h[0]: p, n = A(*h[0]), A(*h[1]); S.append([p + n * 0.055 * t + A(0, 0, 0.03) * t * t + R.normal(size=3) * 0.004 * t for t in (0, .5, 1)])
strands('fuzz', S, 0.0014, (0.10, 0.055, 0.035))
print('SCULPT', len(P), 'places')

# ---- pictures
sc = bpy.context.scene; ground = bpy.data.meshes.new('g'); ground.from_pydata([(-60, -60, 0), (60, -60, 0), (60, 60, 0), (-60, 60, 0)], [], [[0, 1, 2, 3]]); go = bpy.data.objects.new('g', ground); sc.collection.objects.link(go); gm = bpy.data.materials.new('g'); gm.use_nodes = True; next(n for n in gm.node_tree.nodes if n.type == 'BSDF_PRINCIPLED').inputs['Base Color'].default_value = (0.36, 0.33, 0.25, 1); ground.materials.append(gm)
sun = bpy.data.objects.new('sun', bpy.data.lights.new('sun', 'SUN')); sun.data.energy = 3.6; sun.data.angle = 0.06; sun.data.color = (1, 0.94, 0.84); sun.rotation_euler = (0.85, 0.1, 0.75); sc.collection.objects.link(sun); wd = bpy.data.worlds.new('w'); sc.world = wd; wd.use_nodes = True; bg = wd.node_tree.nodes['Background']; bg.inputs[0].default_value = (0.62, 0.74, 0.88, 1); bg.inputs[1].default_value = 0.75
cam = bpy.data.objects.new('cam', bpy.data.cameras.new('cam')); sc.collection.objects.link(cam); sc.camera = cam; sc.render.engine = 'CYCLES'; sc.cycles.samples = int(os.environ.get('SAMPLES', 20)); sc.cycles.use_denoising = False; sc.view_settings.view_transform = 'AgX'
def shot(name, look, yaw, dist, up, lens=55, size=(900, 700)):
    L = Vector((look[0], -look[2], look[1])); cam.location = L + Vector((math.sin(yaw) * dist, -math.cos(yaw) * dist, up)); cam.rotation_euler = (L - cam.location).to_track_quat('-Z', 'Y').to_euler(); cam.data.lens = lens; sc.render.resolution_x, sc.render.resolution_y = size; sc.render.filepath = os.path.join(OUT, name); bpy.ops.render.render(write_still=True)
V = dict(side=lambda: shot('e_side.png', (0, 1.45, 0.4), math.pi / 2, 9.5, 0.5), front=lambda: shot('e_front.png', (0, 1.5, 0.5), 0.55, 9.2, 0.5), face=lambda: shot('e_face.png', (0.1, 2.2, 1.5), 0.8, 4.2, 0.15), back=lambda: shot('e_back.png', (0, 1.4, 0), 2.6, 9.2, 1.0))
for k in os.environ.get('VIEWS', 'side,front,face,back').split(','): V[k]()
