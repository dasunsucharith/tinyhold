# The flagpole in the middle of every town. 
# blender --background --factory-startup --python tools/blender/flagpole.py [-- --preview C:/somewhere/flagpole]
import sys, os; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from common import *
fresh(); rnd = random.Random(7)

# A stepped stone foot, eight sided, its edges worn round, with a collar the pole stands in.
def slab(r0, r1, z0, z1, turn):
    o = lathe('s', [(r0, z0), (r1, z1)], 8); o.rotation_euler.z = turn; b = o.modifiers.new('b', 'BEVEL'); b.width = 0.035; b.segments = 2; b.limit_method = 'ANGLE'; b.angle_limit = 0.6; bpy.context.view_layer.update(); return o
eighth = math.pi / 8
foot = join('fpfoot', [slab(0.78, 0.76, -0.25, 0.16, eighth), slab(0.58, 0.55, 0.16, 0.34, eighth), lathe('c', [(0.36, 0.34), (0.39, 0.38), (0.39, 0.44), (0.31, 0.5), (0.27, 0.62), (0.3, 0.66), (0.3, 0.71), (0.17, 0.74)], 20)])

# A tapering pole, a little uneven like a hewn trunk, with two bound rings.
def hewn(a, z, r): return r * (1 + 0.035 * math.sin(a * 3 + z * 0.9) + 0.02 * math.sin(a * 7 - z * 2.3))
pole = lathe('fppole', [(0.135 - 0.055 * i / 14, 0.7 + 8.25 * i / 14) for i in range(15)], 12, hewn)
bands = [lathe('b', [(0.1, z - 0.06), (r + 0.03, z - 0.05), (r + 0.045, z), (r + 0.03, z + 0.05), (0.1, z + 0.06)], 14) for z, r in ((1.35, 0.13), (6.75, 0.095))]

# The top: a small capital, a ball and a bud with eight petals.
top = [lathe('t', [(0.06, 8.86), (0.13, 8.9), (0.15, 8.95), (0.11, 9.0), (0.07, 9.03), (0.09, 9.06), (0.17, 9.13), (0.2, 9.22), (0.17, 9.31), (0.08, 9.38), (0.06, 9.41), (0.09, 9.45), (0.12, 9.53), (0.1, 9.62), (0.05, 9.72), (0.015, 9.84), (0.002, 9.86)], 18)]
for i in range(8):
    bm = bmesh.new(); rows = []
    for k in range(6):
        u = k / 5; w = 0.052 * math.sin(math.pi * min(1, u * 0.86 + 0.14)); out = 0.075 + 0.12 * math.sin(u * 1.9); z = 9.41 + 0.2 * u
        rows.append([bm.verts.new((out - 0.018 * abs(s), s * w, z)) for s in (-1, 0, 1)])
    for a, b in zip(rows, rows[1:]):
        for s in (0, 1): bm.faces.new((a[s], a[s + 1], b[s + 1], b[s]))
    o = finish('p', bm); o.rotation_euler.z = i * math.tau / 8; m = o.modifiers.new('s', 'SOLIDIFY'); m.thickness = 0.014; top.append(o)
bpy.context.view_layer.update(); gold = join('fpgold', bands + top)

# The line that raises the flag: a twisted rope down one side, tied off on a cleat.
def rope(pts, r=0.02, sides=6, turns=9):
    bm = bmesh.new(); rings = []; P = [Vector(p) for p in pts]
    for i, p in enumerate(P):
        t = (P[min(i + 1, len(P) - 1)] - P[max(i - 1, 0)]).normalized(); u = t.cross(Vector((0.3, 1, 0.1))).normalized(); v = t.cross(u)
        rings.append([bm.verts.new(p + (u * math.cos(a) + v * math.sin(a)) * r * (1 + 0.22 * math.sin(a * 3 + i * 1.7))) for a in [k / sides * math.tau for k in range(sides)]])
    for a, b in zip(rings, rings[1:]):
        for k in range(sides): bm.faces.new((a[k], a[(k + 1) % sides], b[(k + 1) % sides], b[k]))
    bm.faces.new(rings[0]); bm.faces.new(rings[-1]); return finish('r', bm)
line = [(-0.17 + 0.05 * i / 30, 0.02 + 0.03 * math.sin(i / 30 * math.pi), 1.75 + 7.05 * i / 30) for i in range(31)]
coil = [(-0.155 + 0.05 * math.cos(i * 0.7), 0.11 * math.sin(i * 0.35), 1.62 + 0.035 * math.sin(i * 0.9) + i * 0.003) for i in range(44)]
tail = [(-0.2 - 0.02 * math.sin(i * 0.8), 0.07 + 0.01 * i / 3, 1.62 - 0.05 * i) for i in range(12)]
cleat = lathe('k', [(0.018, -0.15), (0.03, -0.13), (0.03, 0.13), (0.018, 0.15)], 8); cleat.rotation_euler.x = math.pi / 2; cleat.location = (-0.17, 0, 1.64)
bpy.context.view_layer.update(); line = join('fprope', [rope(line), rope(coil), rope(tail), cleat])

obs = [foot, pole, gold, line]
for o in obs: smooth(o, 30 if o is foot else 50)
def grain(name, p, n):
    a = math.atan2(p.y, p.x)
    if name == 'fppole': return 0.93 + 0.1 * math.sin(a * 5 + math.sin(p.z * 1.3) * 1.5)
    if name == 'fpfoot': return 0.94 + 0.09 * math.sin(p.x * 13 + p.z * 9) * math.sin(p.y * 11 - p.z * 5)
    return 1
shade(obs, grain=grain); os.makedirs(os.path.join(ROOT, 'art'), exist_ok=True)
pack(obs, os.path.join(ROOT, 'src', 'models', 'flagpole.json'))
if '--preview' in sys.argv:
    at = sys.argv[sys.argv.index('--preview') + 1]; C = {'fpfoot': (0.4, 0.38, 0.34, 0.9, 0), 'fppole': (0.2, 0.09, 0.04, 0.7, 0), 'fpgold': (0.8, 0.49, 0.08, 0.3, 1), 'fprope': (0.6, 0.44, 0.2, 0.9, 0)}
    preview(obs, C, at + '-foot.png', look=(0, 0, 0.95), dist=4.2, height=1.6, size=(560, 560)); bpy.data.objects.remove(bpy.data.objects['cam']); preview(obs, C, at + '-top.png', look=(0, 0, 9.3), dist=2.6, height=0.6, size=(560, 560))
    bpy.ops.wm.save_as_mainfile(filepath=os.path.join(ROOT, 'art', 'flagpole.blend'), compress=True)
