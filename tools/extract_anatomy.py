"""Extract the right-arm nerves/vessels/bones/muscles, brain and body surface from
Z-Anatomy (Startup.blend, CC BY-SA 4.0 snapshot) into GLB + nerve path JSON.
Run from .cache/ after tools/za_tree.py."""
import bpy, json, re, os
rows = json.load(open("za_tree.json"))
def under(chain, pat): return any(re.search(pat, c, re.I) for c in chain)
pick = {}
for name, typ, ch in rows:
    right = name.endswith(".r"); side = name.endswith((".r", ".l"))
    g = None
    if typ == "CURVE" and right:
        if re.search(r"(median|ulnar|radial) nerve|brachial plexus", name, re.I): g = "nerves"
        elif re.search(r"(brachial|radial|ulnar|axillary) artery|palmar arch|digital arter", name, re.I) and not under(ch, "lower limb|foot"): g = "arteries"
    if typ == "MESH":
        if right and under(ch, r"^Bones of free part of upper limb"): g = "bones"
        elif right and under(ch, r"compartment of (forearm|arm)|Muscles of hand"): g = "muscles"
        elif side and under(ch, r"^(Frontal|Parietal|Temporal|Occipital|Limbic) lobe|^Cerebellum|^Brainstem|^Midbrain|^Pons"): g = "brain"
        elif side and re.search(r"region|surfaces of digits", name, re.I) and under(ch, r"^Regions? of|region\.g$") and not under(ch, "lobe|bone|system of"): g = "skin"
    if g: pick[name] = g
with bpy.data.libraries.load("za/Z-Anatomy/Startup.blend") as (src, dst):
    dst.objects = [n for n in pick]
scene = bpy.context.scene
for o in list(scene.collection.objects): bpy.data.objects.remove(o)
objs = {}
for o, n in zip(dst.objects, pick):
    if o is None: continue
    g = pick[n]
    mw = o.matrix_world.copy()
    chain_m = o.matrix_basis.copy(); p = o.parent; inv = o.matrix_parent_inverse.copy(); child = o
    while child.parent:
        chain_m = child.parent.matrix_basis @ child.matrix_parent_inverse @ chain_m
        child = child.parent
    objs.setdefault(g, []).append((o, chain_m, n))
paths = {}
out = {}
for g, lst in objs.items():
    made = []
    for o, m, n in lst:
        if o.type == "CURVE":
            cu = o.data.copy()
            for s in list(cu.splines):
                pts = s.bezier_points if s.type == "BEZIER" else s.points
                if len(pts) < 2: cu.splines.remove(s)
            if not len(cu.splines): continue
            cu.resolution_u = 8; cu.bevel_resolution = 3; cu.use_fill_caps = True
            if cu.bevel_depth == 0: cu.bevel_depth = 0.0005
            paths[n] = [[[*(m @ p.co.to_3d())] for p in (s.bezier_points if s.type == "BEZIER" else s.points)] for s in cu.splines]
            tmp = bpy.data.objects.new("tmp", cu); scene.collection.objects.link(tmp)
            me = bpy.data.meshes.new_from_object(tmp.evaluated_get(bpy.context.evaluated_depsgraph_get()))
            bpy.data.objects.remove(tmp)
        else:
            me = o.data.copy()
        me.transform(m)
        if m.determinant() < 0: me.flip_normals()
        me.materials.clear()
        nob = bpy.data.objects.new(g + "__" + n, me); scene.collection.objects.link(nob); made.append(nob)
    if not made: continue
    bpy.ops.object.select_all(action="DESELECT")
    for ob in made: ob.select_set(True)
    bpy.context.view_layer.objects.active = made[0]
    bpy.ops.object.join()
    j = bpy.context.view_layer.objects.active
    j.name = g; j.data.name = g
    for p in j.data.polygons: p.use_smooth = True; p.material_index = 0
    out[g] = (len(lst), len(j.data.vertices), [round(min(v.co[i] for v in j.data.vertices), 3) for i in range(3)], [round(max(v.co[i] for v in j.data.vertices), 3) for i in range(3)])
os.makedirs("../assets/models", exist_ok=True)
bpy.ops.export_scene.gltf(filepath=os.path.abspath("../assets/models/anatomy.glb"), export_format="GLB",
    export_materials="NONE", export_yup=True, export_normals=True, export_texcoords=False)
# paths are stored Y-up to match the glTF
for k, v in paths.items(): paths[k] = [[[round(p[0], 5), round(p[2], 5), round(-p[1], 5)] for p in s] for s in v]
json.dump(paths, open("../assets/models/nerve_paths.json", "w"))
for k, v in out.items(): print("GRP", k, v)
