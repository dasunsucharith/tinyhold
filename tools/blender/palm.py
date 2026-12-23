# The crown of a coconut palm: three fronds of different ages and a bunch of nuts, built from single-face leaflets so a whole beach of them stays cheap.
# blender --background --factory-startup --python tools/blender/palm.py [-- --preview C:/somewhere/palm]
# Lengths are in blocks. The world mesher (src/world/mesher.worker.js) turns, tilts and repeats the fronds around each trunk.
import sys, os; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from common import *
fresh(); rnd = random.Random(11)

def frond(name, length, rise, droop, pairs, hang):
    """rise and droop: the angle of the rib at the trunk and at the tip. hang: how far the leaflets fall from the rib."""
    bm = bmesh.new(); N = 24; P = [Vector((0, 0, 0))]; D = []
    for i in range(N):
        t = i / N; a = rise + (droop - rise) * t ** 1.25; d = Vector((math.cos(a), 0, math.sin(a))); D.append(d); P.append(P[-1] + d * length / N)
    D.append(D[-1]); at = lambda t: (P[int(t * N)].lerp(P[min(N, int(t * N) + 1)], t * N - int(t * N)), D[min(N, int(t * N))])
    face = lambda *v: bm.faces.new([bm.verts.new(q) for q in v])
    for k in range(6): # the rib, a thin strip that narrows
        t0, t1 = k / 6, (k + 1) / 6; (a, _), (b, _) = at(t0), at(min(t1, 0.999)); w0, w1 = 0.075 * (1 - t0) + 0.012, 0.075 * (1 - t1) + 0.012; face(a + Vector((0, -w0, 0.01)), b + Vector((0, -w1, 0.01)), b + Vector((0, w1, 0.01)), a + Vector((0, w0, 0.01)))
    for k in range(pairs):
        t = 0.13 + 0.86 * k / (pairs - 1); o, d = at(min(t, 0.999)); up = Vector((-d.z, 0, d.x)); L = length * (0.13 + 0.25 * math.sin(math.pi * (0.16 + 0.76 * t)) ** 0.9)
        for s in (-1, 1):
            sweep = 0.35 + 0.75 * t + rnd.uniform(-0.09, 0.09); fall = hang * (0.7 + 0.5 * t) + rnd.uniform(-0.1, 0.1); out = Vector((0, s, 0)) * math.cos(sweep) + d * math.sin(sweep); mid = o + out * L * 0.42 + up * (0.05 - fall * L * 0.1); tip = o + out * L * 0.86 - Vector((0, 0, 1)) * L * fall * 0.62 + up * 0.02; w = d * length * 0.034 * (1.12 - 0.45 * t)
            face(o - up * 0.01, mid - w, tip, mid + w) if s < 0 else face(o - up * 0.01, mid + w, tip, mid - w)
    me = bpy.data.meshes.new(name); bm.normal_update()
    for f in bm.faces:
        if f.normal.z < 0: f.normal_flip()
    bm.to_mesh(me); bm.free(); ob = bpy.data.objects.new(name, me); bpy.context.scene.collection.objects.link(ob); return ob

R = math.radians
young = frond('young', 3.3, R(72), R(-12), 12, 0.35); full = frond('full', 4.15, R(42), R(-52), 15, 0.75); old = frond('old', 3.7, R(4), R(-78), 12, 1.0)
nuts = []
for i in range(6):
    a = i * 1.05 + rnd.uniform(-0.2, 0.2); n = lathe('n%d' % i, [(0.02, -0.21), (0.13, -0.13), (0.165, 0), (0.12, 0.14), (0.02, 0.21)], 6); n.location = (math.cos(a) * 0.36, math.sin(a) * 0.36, -0.2 - 0.12 * (i % 2)); n.rotation_euler = (rnd.uniform(-0.4, 0.4), rnd.uniform(-0.4, 0.4), a); nuts.append(n)
bpy.context.view_layer.update(); nuts = join('nuts', nuts)

out = {}
for ob in (young, full, old, nuts):
    Q = []
    for f in ob.data.polygons:
        v = [ob.data.vertices[i].co for i in f.vertices]
        if len(v) > 4: continue
        if len(v) == 3: v.append(v[2])
        Q.append([round(c * 64) for p in v for c in (p.x, p.z, -p.y)] + [round(f.normal.x * 100), round(f.normal.z * 100), round(-f.normal.y * 100)])
    out[ob.name] = Q; print('MODEL', ob.name, len(Q), 'faces')
with open(os.path.join(ROOT, 'src', 'models', 'palm.json'), 'w', newline='\n') as f: json.dump(out, f, separators=(',', ':'))

if '--preview' in sys.argv: # a whole palm, put together the way the game does it
    at = sys.argv[sys.argv.index('--preview') + 1]; obs = [nuts]
    for ring, (src, n, tilt) in enumerate([(young, 4, 0), (full, 7, 0), (old, 5, 0)]):
        for i in range(n):
            c = src.copy(); c.data = src.data.copy(); c.name = '%s%d' % (src.name, i); c.rotation_euler = (rnd.uniform(-0.2, 0.2), rnd.uniform(-0.15, 0.15), i / n * math.tau + ring * 0.7 + rnd.uniform(-0.2, 0.2)); bpy.context.scene.collection.objects.link(c); obs.append(c)
    trunk = lathe('trunk', [(0.34, -8), (0.24, -7.4), (0.2, -3), (0.17, 0.05)], 10); obs.append(trunk); bpy.context.view_layer.update()
    for o in obs: apply(o)
    for s in (young, full, old): s.hide_render = True
    shade(obs, rays=24, reach=1.5); C = {o.name: ((0.13, 0.32, 0.05, 0.6, 0) if o.name.startswith('full') else (0.24, 0.42, 0.08, 0.6, 0) if o.name.startswith('young') else (0.2, 0.28, 0.05, 0.7, 0)) for o in obs}; C['nuts'] = (0.75, 0.32, 0.05, 0.4, 0); C['trunk'] = (0.3, 0.22, 0.15, 0.9, 0)
    preview(obs, C, at + '.png', look=(0, 0, -2.2), dist=15, height=2.5, size=(640, 640)); bpy.ops.wm.save_as_mainfile(filepath=os.path.join(ROOT, 'art', 'palm.blend'), compress=True)
