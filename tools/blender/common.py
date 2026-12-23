# Shared by the model scripts: shade corners softly, preview, and write a small file the game can read.
import bpy, bmesh, math, json, base64, struct, os, random
from mathutils import Vector
from mathutils.bvhtree import BVHTree

ROOT = os.path.abspath(os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..'))

def fresh():
    bpy.ops.wm.read_factory_settings(use_empty=True)

def lathe(name, profile, sides=20, bend=None):
    """Turn a profile of (radius, height) round the upright axis. bend(angle, height, radius) returns a new radius."""
    bm = bmesh.new(); rings = []
    for r, z in profile:
        ring = []
        for i in range(sides):
            a = i / sides * math.tau; q = bend(a, z, r) if bend else r
            ring.append(bm.verts.new((math.cos(a) * q, math.sin(a) * q, z)))
        rings.append(ring)
    for lo, hi in zip(rings, rings[1:]):
        for i in range(sides):
            j = (i + 1) % sides; bm.faces.new((lo[i], lo[j], hi[j], hi[i]))
    bm.faces.new(list(reversed(rings[0]))); bm.faces.new(rings[-1])
    return finish(name, bm)

def finish(name, bm):
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    me = bpy.data.meshes.new(name); bm.to_mesh(me); bm.free()
    ob = bpy.data.objects.new(name, me); bpy.context.scene.collection.objects.link(ob); return ob

def apply(ob):
    dg = bpy.context.evaluated_depsgraph_get(); me = bpy.data.meshes.new_from_object(ob.evaluated_get(dg))
    ob.modifiers.clear(); ob.data = me; me.transform(ob.matrix_world); ob.matrix_world.identity(); return ob

def join(name, obs):
    bm = bmesh.new()
    for o in obs:
        apply(o); bm.from_mesh(o.data)
    ob = finish_keep(name, bm)
    for o in obs: bpy.data.objects.remove(o)
    return ob

def finish_keep(name, bm):
    me = bpy.data.meshes.new(name); bm.to_mesh(me); bm.free()
    ob = bpy.data.objects.new(name, me); bpy.context.scene.collection.objects.link(ob); return ob

def smooth(ob, angle=38):
    for p in ob.data.polygons: p.use_smooth = True
    ob.data.set_sharp_from_angle(angle=math.radians(angle))

def shade(obs, rays=48, reach=1.2, grain=None):
    """Darken nooks: how much open sky each corner sees, kept as the colour of the corner."""
    V, F = [], []
    for ob in obs:
        o = len(V); V += [v.co.copy() for v in ob.data.vertices]; F += [[i + o for i in p.vertices] for p in ob.data.polygons]
    tree = BVHTree.FromPolygons(V, F); rnd = random.Random(4); dirs = []
    while len(dirs) < rays:
        d = Vector([rnd.uniform(-1, 1) for _ in range(3)])
        if 0.1 < d.length < 1: dirs.append(d.normalized())
    for ob in obs:
        me = ob.data; col = me.color_attributes.new('shade', 'FLOAT_COLOR', 'CORNER')
        for li, loop in enumerate(me.loops):
            n = me.corner_normals[li].vector; p = me.vertices[loop.vertex_index].co; q = p + n * 0.012; hit = tot = 0
            for d in dirs:
                k = d.dot(n)
                if k <= 0.05: continue
                tot += k; r = tree.ray_cast(q, d, reach)
                if r[0] is not None: hit += k * (1 - r[3] / reach)
                elif d.z < 0 and p.z + d.z * reach < 0: hit += k * 0.7 * (1 - min(1, p.z / reach))
            s = 1.06 - 0.62 * (hit / max(tot, 1e-6))
            if grain: s *= grain(ob.name, p, n)
            col.data[li].color = (s, s, s, 1)

def pack(obs, path):
    """Corners with the same place, direction and shade are shared. Blender is z up, the game is y up."""
    out = {}
    for ob in obs:
        me = ob.data; me.calc_loop_triangles(); seen, P, N, C, I = {}, [], [], [], []; col = me.color_attributes['shade'].data
        size = max(max(abs(c) for c in v.co) for v in me.vertices)
        for t in me.loop_triangles:
            for li in t.loops:
                v = me.vertices[me.loops[li].vertex_index].co; n = me.corner_normals[li].vector; c = min(1, col[li].color[0] / 1.2)
                key = (round(v.x / size * 32767), round(v.z / size * 32767), round(-v.y / size * 32767), round(n.x * 127), round(n.z * 127), round(-n.y * 127), round(c * 255 / 6) * 6)
                if key not in seen: seen[key] = len(seen); P += key[:3]; N += key[3:6]; C.append(min(255, key[6]))
                I.append(seen[key])
        assert len(seen) < 65536
        b = lambda f, a: base64.b64encode(struct.pack('<%d%s' % (len(a), f), *a)).decode()
        out[ob.name] = {'size': round(size, 5), 'p': b('h', P), 'n': b('b', N), 'c': b('B', C), 'i': b('H', I)}; print('MODEL', ob.name, len(seen), 'corners', len(I) // 3, 'triangles')
    with open(path, 'w', newline='\n') as f: json.dump(out, f, separators=(',', ':'))
    print('WROTE', path, os.path.getsize(path))

def preview(obs, colours, path, look=(0, 0, 4.6), dist=11, lens=50, size=(700, 900), height=3.0):
    sc = bpy.context.scene
    for ob in obs:
        m = bpy.data.materials.new(ob.name); m.use_nodes = True; t = m.node_tree; bs = next(n for n in t.nodes if n.type == 'BSDF_PRINCIPLED'); a = t.nodes.new('ShaderNodeVertexColor'); a.layer_name = 'shade'; x = t.nodes.new('ShaderNodeVectorMath'); x.operation = 'MULTIPLY'; x.inputs[1].default_value = colours[ob.name][:3]
        t.links.new(a.outputs[0], x.inputs[0]); t.links.new(x.outputs[0], bs.inputs['Base Color']); bs.inputs['Roughness'].default_value = colours[ob.name][3]; bs.inputs['Metallic'].default_value = colours[ob.name][4]; ob.data.materials.clear(); ob.data.materials.append(m)
    cam = bpy.data.objects.new('cam', bpy.data.cameras.new('cam')); cam.data.lens = lens; sc.collection.objects.link(cam); sc.camera = cam; L = Vector(look); cam.location = L + Vector((dist * 0.62, -dist * 0.78, height)); cam.rotation_euler = (L - cam.location).to_track_quat('-Z', 'Y').to_euler()
    sun = bpy.data.objects.new('sun', bpy.data.lights.new('sun', 'SUN')); sun.data.energy = 3.2; sun.data.angle = 0.05; sun.rotation_euler = (0.75, 0.15, 0.6); sc.collection.objects.link(sun)
    w = bpy.data.worlds.new('w'); sc.world = w; w.use_nodes = True; w.node_tree.nodes['Background'].inputs[0].default_value = (0.45, 0.6, 0.8, 1); w.node_tree.nodes['Background'].inputs[1].default_value = 0.6
    sc.render.engine = 'CYCLES'; sc.cycles.samples = 24; sc.cycles.use_denoising = False; sc.render.resolution_x, sc.render.resolution_y = size; sc.render.filepath = path; bpy.ops.render.render(write_still=True)
