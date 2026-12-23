# What belongs to a ruler: a throne, a jewelled crown, a tasselled parasol and a great feather fan.
# blender --background --factory-startup --python tools/blender/regalia.py [-- --preview C:/somewhere/regalia]
import sys, os; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from common import *
fresh(); rnd = random.Random(3); V = Vector

def upd(): bpy.context.view_layer.update()
def box(x, y, z, w, d, h, bevel=0.015):
    bm = bmesh.new(); bmesh.ops.create_cube(bm, size=1)
    for v in bm.verts: v.co = V((x + v.co.x * w, y + v.co.y * d, z + h / 2 + v.co.z * h))
    o = finish('b', bm)
    if bevel: m = o.modifiers.new('b', 'BEVEL'); m.width = bevel; m.segments = 2
    return o
def ball(x, y, z, r, s=(1, 1, 1), n=10):
    bm = bmesh.new(); bmesh.ops.create_uvsphere(bm, u_segments=n, v_segments=max(6, n * 2 // 3), radius=r)
    for v in bm.verts: v.co = V((x + v.co.x * s[0], y + v.co.y * s[1], z + v.co.z * s[2]))
    return finish('o', bm)
def tube(pts, r, sides=8):
    bm = bmesh.new(); rings = []; P = [V(p) for p in pts]; R = r if callable(r) else (lambda u: r)
    for i, p in enumerate(P):
        t = (P[min(i + 1, len(P) - 1)] - P[max(i - 1, 0)]).normalized(); u = t.cross(V((0.31, 0.93, 0.17))).normalized(); w = t.cross(u)
        rings.append([bm.verts.new(p + (u * math.cos(k / sides * math.tau) + w * math.sin(k / sides * math.tau)) * R(i / (len(P) - 1))) for k in range(sides)])
    for a, b in zip(rings, rings[1:]):
        for k in range(sides): bm.faces.new((a[k], a[(k + 1) % sides], b[(k + 1) % sides], b[k]))
    bm.faces.new(rings[0]); bm.faces.new(rings[-1]); return finish('t', bm)
def plate(outline, y, depth, bevel=0.012):
    """A flat shape in the x-z plane, `depth` thick, standing at y."""
    bm = bmesh.new(); f = bm.faces.new([bm.verts.new((x, y, z)) for x, z in outline]); e = bmesh.ops.extrude_face_region(bm, geom=[f])
    for v in e['geom']:
        if isinstance(v, bmesh.types.BMVert): v.co.y += depth
    o = finish('p', bm); m = o.modifiers.new('b', 'BEVEL'); m.width = bevel; m.segments = 2; m.limit_method = 'ANGLE'; return o

# ---- the throne. It faces -y here, which is the front of the game's models.
gold, seat = [], []
for x in (-1, 1): # lion-footed legs in front, plain ones behind
    gold.append(tube([(x * 0.37, -0.32, 0.6), (x * 0.4, -0.36, 0.45), (x * 0.36, -0.31, 0.26), (x * 0.37, -0.33, 0.1), (x * 0.38, -0.4, 0.04)], lambda u: 0.062 - 0.022 * math.sin(u * 3.0), 10)); gold.append(ball(x * 0.38, -0.4, 0.045, 0.07, (1, 1.25, 0.7)))
    for t in (-1, 0, 1): gold.append(ball(x * 0.38 + t * 0.035, -0.475, 0.03, 0.026))
    gold.append(box(x * 0.37, 0.33, 0, 0.1, 0.1, 0.62)); gold.append(tube([(x * 0.39, 0.3, 0.6), (x * 0.4, 0.33, 1.2), (x * 0.38, 0.38, 1.95)], 0.05, 10)); gold.append(ball(x * 0.38, 0.38, 2.02, 0.085)); gold.append(lathe('f', [(0.03, 0), (0.05, 0.03), (0.02, 0.09), (0.002, 0.16)], 10)); gold[-1].location = (x * 0.38, 0.38, 2.08)
    gold.append(tube([(x * 0.41, 0.32, 1.04), (x * 0.43, 0.05, 1.06), (x * 0.43, -0.22, 1.03), (x * 0.43, -0.36, 1.05), (x * 0.43, -0.41, 0.98), (x * 0.43, -0.36, 0.93), (x * 0.43, -0.32, 0.97)], 0.045, 10)); gold.append(tube([(x * 0.42, -0.27, 0.62), (x * 0.45, -0.3, 0.76), (x * 0.41, -0.26, 0.9), (x * 0.43, -0.28, 1.02)], 0.032, 8))
    seat.append(box(x * 0.43, -0.02, 1.075, 0.085, 0.42, 0.05, 0.022))
gold += [box(0, -0.35, 0.56, 0.84, 0.07, 0.11), box(0, 0.33, 0.56, 0.84, 0.07, 0.11)] + [box(x * 0.4, 0, 0.56, 0.07, 0.72, 0.11) for x in (-1, 1)]
arch = [(-0.36, 1.86)] + [(-0.36 + 0.72 * i / 24, 1.86 + 0.42 * math.sin(math.pi * i / 24) ** 0.8 + 0.035 * abs(math.sin(math.pi * i / 6))) for i in range(1, 24)] + [(0.36, 1.86)]
gold.append(plate(arch + [(0.36, 1.78), (-0.36, 1.78)], 0.335, 0.07)); gold.append(box(0, 0.37, 1.08, 0.74, 0.06, 0.07))
for i in range(16): # a sun behind the head
    a = i / 16 * math.tau; L = 0.17 if i % 2 else 0.23; gold.append(tube([(0.07 * math.cos(a), 0.315, 2.04 + 0.07 * math.sin(a)), (L * math.cos(a), 0.32, 2.04 + L * math.sin(a))], lambda u: 0.02 * (1 - u) + 0.003, 5))
gold.append(ball(0, 0.32, 2.04, 0.095, (1, 0.5, 1), 14))
for i in range(9): gold.append(ball(-0.36 + i * 0.09, -0.39, 0.615, 0.02, n=8))
seat += [box(0, -0.01, 0.64, 0.72, 0.64, 0.14, 0.05), box(0, 0.345, 1.16, 0.62, 0.07, 0.6, 0.03)]
for i in range(4):
    for j in range(5): seat.append(ball(-0.225 + j * 0.112 + (i % 2) * 0.03 - 0.015, 0.305, 1.24 + i * 0.15, 0.017, n=6))
upd(); throne = join('throne', gold); cloth = join('thronecloth', seat)

# ---- the crown: a band, eight points that turn from cross to lily, four arches and an orb over a velvet cap
R0 = 0.2; g = [lathe('b', [(R0 - 0.012, 0), (R0 + 0.012, 0), (R0 + 0.014, 0.012), (R0 + 0.006, 0.02), (R0 + 0.006, 0.058), (R0 + 0.014, 0.066), (R0 + 0.012, 0.078), (R0 - 0.012, 0.078)], 40)]; gem = []
for i in range(8):
    a = i / 8 * math.tau; c, s = math.cos(a), math.sin(a); e = len(g)
    if i % 2: q = [ball(0, 0, 0.115, 0.022, (1, 0.6, 1.9), 8), ball(-0.03, 0, 0.105, 0.015, (1.2, 0.6, 1.2), 8), ball(0.03, 0, 0.105, 0.015, (1.2, 0.6, 1.2), 8), box(0, 0, 0.074, 0.06, 0.014, 0.014, 0)]
    else: q = [plate([(-0.012, 0.07), (0.012, 0.07), (0.016, 0.102), (0.048, 0.092), (0.048, 0.132), (0.016, 0.122), (0.022, 0.165), (-0.022, 0.165), (-0.016, 0.122), (-0.048, 0.132), (-0.048, 0.092), (-0.016, 0.102)], -0.008, 0.016, 0.004)]; gem.append(ball(c * (R0 + 0.012), s * (R0 + 0.012), 0.112, 0.012, n=8))
    for o in q: o.rotation_euler.z = a + math.pi / 2; o.location = (c * R0, s * R0, 0); g.append(o)
    for k in (0, 1): b = a + k * math.pi / 8; gem.append(ball(math.cos(b) * (R0 + 0.009), math.sin(b) * (R0 + 0.009), 0.039, 0.017 if k == 0 else 0.009, n=8))
for i in range(4):
    a = i / 4 * math.tau; P = [(math.cos(a) * r, math.sin(a) * r, z) for r, z in ((R0, 0.12), (R0 + 0.012, 0.19), (R0 - 0.03, 0.262), (0.09, 0.3), (0, 0.285))]; g.append(tube(P, 0.013, 6))
    for r, z in ((R0 + 0.022, 0.175), (R0 + 0.008, 0.228), (0.135, 0.297)): g.append(ball(math.cos(a) * r, math.sin(a) * r, z, 0.012, n=6))
g += [ball(0, 0, 0.32, 0.034, n=14), box(0, 0, 0.35, 0.014, 0.014, 0.06, 0), box(0, 0, 0.375, 0.044, 0.014, 0.014, 0)]
upd(); crown = join('rcrown', g); gems = join('rgems', gem)
def puff(a, z, r): return r * (1 + 0.05 * math.cos(a * 8)) if 0 < z < 0.24 else r
cap = lathe('rcap', [(R0 - 0.02, 0.05), (R0 - 0.004, 0.12), (R0 - 0.012, 0.19), (0.14, 0.245), (0.07, 0.262), (0.004, 0.25)], 32, puff)

# ---- the parasol of state: eight ribs, a scalloped edge and tassels
N = 32; bm = bmesh.new(); prof = [(0.03, 2.62), (0.3, 2.56), (0.62, 2.42), (0.9, 2.22), (1.02, 2.08)]; rows = []
for r, z in prof:
    rows.append([bm.verts.new((math.cos(i / N * math.tau) * r * (1 - 0.035 * abs(math.sin(i / N * math.tau * 4)) * r), math.sin(i / N * math.tau) * r * (1 - 0.035 * abs(math.sin(i / N * math.tau * 4)) * r), z - 0.05 * abs(math.sin(i / N * math.tau * 4)) * r)) for i in range(N)])
low = [bm.verts.new((v.co.x * 1.015, v.co.y * 1.015, v.co.z - 0.2 + 0.075 * abs(math.sin(i / N * math.tau * 4)) ** 2)) for i, v in enumerate(rows[-1])]; rows.append(low)
for a, b in zip(rows, rows[1:]):
    for i in range(N): bm.faces.new((a[i], b[i], b[(i + 1) % N], a[(i + 1) % N]))
bm.faces.new(rows[0]); shadeo = finish('p0', bm); m = shadeo.modifiers.new('s', 'SOLIDIFY'); m.thickness = 0.022
trim = [lathe('k', [(0.02, 2.58), (0.07, 2.62), (0.05, 2.67), (0.09, 2.73), (0.06, 2.8), (0.02, 2.9), (0.002, 2.98)], 12), lathe('s', [(0.028, 0), (0.028, 2.6)], 8), lathe('r', [(0.028, 1.72), (0.055, 1.75), (0.055, 1.8), (0.028, 1.83)], 10)]
for i in range(8):
    a = i / 8 * math.tau; c, s = math.cos(a), math.sin(a); trim.append(tube([(c * 0.05, s * 0.05, 1.78), (c * 0.55, s * 0.55, 2.4)], 0.01, 5)); trim.append(tube([(c * r, s * r, z + 0.02) for r, z in prof[1:]], 0.013, 5)); t = lathe('t', [(0.004, 0.02), (0.022, 0), (0.016, -0.03), (0.034, -0.15), (0.003, -0.15)], 8); t.location = (c * 1.03, s * 1.03, 1.88); trim.append(t)
upd(); shadeo = join('parasol', [shadeo]); trim = join('parasolgold', trim)

# ---- the fan: long plumes in a half circle, each a bent blade with a spine
bm = bmesh.new(); F = 15
for i in range(F):
    a = (i / (F - 1) - 0.5) * 2.7; L = 0.78 + 0.05 * math.cos(a) + rnd.uniform(-0.02, 0.02); rows = []; y0 = 0.012 * (i % 2)
    for k in range(9):
        u = k / 8; w = 0.012 + 0.088 * math.sin(math.pi * min(1, 0.08 + u * 0.86)) ** 0.7 * (0.45 + 0.75 * u); d = 0.14 + L * u; bend = -0.16 * u * u
        rows.append([bm.verts.new((math.sin(a) * d + math.cos(a) * w * q, y0 + bend + 0.02 * (1 - abs(q)), 2.1 + math.cos(a) * d - math.sin(a) * w * q)) for q in (-1, 0, 1)])
    for p, q in zip(rows, rows[1:]):
        for s in (0, 1): bm.faces.new((p[s], p[s + 1], q[s + 1], q[s]))
fan = finish('f0', bm); m = fan.modifiers.new('s', 'SOLIDIFY'); m.thickness = 0.012; upd(); fan = join('fan', [fan])
hold = [lathe('p', [(0.026, 0), (0.026, 2.05)], 8), plate([(0.2 * math.sin(t / 12 * 3.0 - 1.5), 2.06 + 0.2 * math.cos(t / 12 * 3.0 - 1.5)) for t in range(13)][::-1] + [(-0.1, 1.98), (0.1, 1.98)], -0.03, 0.06), ball(0, -0.035, 2.12, 0.05, (1, 0.5, 1), 12)]
upd(); hold = join('fangold', hold)

obs = [throne, cloth, crown, gems, cap, shadeo, trim, fan, hold]
for o in obs: smooth(o, 42)
shade(obs[:2], reach=0.7); shade(obs[2:5], reach=0.15); shade(obs[5:7], reach=0.8); shade(obs[7:], reach=0.25, rays=32)
os.makedirs(os.path.join(ROOT, 'art'), exist_ok=True); pack(obs, os.path.join(ROOT, 'src', 'models', 'regalia.json'))
if '--preview' in sys.argv:
    at = sys.argv[sys.argv.index('--preview') + 1]; G = (0.8, 0.49, 0.08, 0.3, 1); C = {'throne': G, 'thronecloth': (0.45, 0.03, 0.04, 0.8, 0), 'rcrown': G, 'rgems': (0.5, 0.02, 0.05, 0.1, 0), 'rcap': (0.3, 0.02, 0.05, 0.9, 0), 'parasol': (0.5, 0.05, 0.04, 0.8, 0), 'parasolgold': G, 'fan': (0.75, 0.7, 0.6, 0.9, 0), 'fangold': G}
    crown.location = gems.location = cap.location = (1.5, 0, 0.2); 
    for o in (crown, gems, cap): o.scale = (3, 3, 3)
    shadeo.location = trim.location = (3.6, 0, 0); fan.location = hold.location = (5.6, 0, 0); upd(); preview(obs, C, at + '.png', look=(2.6, 0, 1.35), dist=9.5, height=1.2, size=(1100, 560))
    bpy.ops.wm.save_as_mainfile(filepath=os.path.join(ROOT, 'art', 'regalia.blend'), compress=True)
