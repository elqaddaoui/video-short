"""Build rigged, clothed MakeHuman (MPFB, CC0 assets) characters and export GLB.
Run: blender -b --python tools/build_humans.py   (MPFB extension installed)"""
import bpy, bmesh, os, sys, gzip
from bl_ext.user_default.mpfb.services.humanservice import HumanService
from bl_ext.user_default.mpfb.services.targetservice import TargetService

ROOT = os.path.abspath(os.path.dirname(__file__) + "/..")
A = ROOT + "/.cache/mhassets"
T = ROOT + "/.cache/mpfb2/src/mpfb/data/targets"
OUT = ROOT + "/assets/models"
os.makedirs(OUT, exist_ok=True)

def find_target(name):
    for base in ("expression/units/caucasian", "mouth", "eyes", "eyebrows"):
        p = f"{T}/{base}/{name}.target.gz"
        if os.path.exists(p): return p
    raise SystemExit("missing target " + name)

# shape key name -> (targets, side)  side: 0 both, +1 character's left (+x), -1 right
KEYS = {
    "blinkL": (["eye-left-closure"], 0), "blinkR": (["eye-right-closure"], 0),
    "eyesWide": (["eye-left-opened-up", "eye-right-opened-up"], 0),
    "browsUp": (["eyebrows-left-up", "eyebrows-right-up"], 0),
    "browsWorry": (["eyebrows-left-inner-up", "eyebrows-right-inner-up"], 0),
    "mouthOpen": (["mouth-open"], 0), "purse": (["mouth-pursing"], 0),
    "wide": (["mouth-retraction"], 0), "smile": (["mouth-corner-puller"], 0),
    "droopL": (["mouth-depression", "mouth-depression-retraction"], 1),
    "lidDroopL": (["eye-left-slit"], 0), "browDroopL": (["eyebrows-left-down"], 0),
}

def build(name, gender, age, skin, hair, cloth, eyes="brown"):
    bpy.ops.wm.read_homefile(use_empty=True)
    macro = TargetService.get_default_macro_info_dict()
    macro.update({"gender": gender, "age": age, "muscle": 0.5, "weight": 0.5,
                  "height": 0.55, "proportions": 0.75})
    macro["race"] = {"caucasian": 0.75, "african": 0.25, "asian": 0.0}
    body = HumanService.create_human(macro_detail_dict=macro, feet_on_ground=True)
    rig = HumanService.add_builtin_rig(body, "game_engine")
    parts = {"body": body}
    def add(path, kind, key):
        parts[key] = HumanService.add_mhclo_asset(path, body, asset_type=kind, subdiv_levels=0,
                                                  material_type="GAMEENGINE")
    add(f"{A}/eyes/high-poly/high-poly.mhclo", "Eyes", "eyes")
    add(f"{A}/eyebrows/eyebrow006/eyebrow006.mhclo", "Eyebrows", "brows")
    add(f"{A}/eyelashes/eyelashes02/eyelashes02.mhclo", "Eyelashes", "lashes")
    add(f"{A}/teeth/teeth_base/teeth_base.mhclo", "Teeth", "teeth")
    add(f"{A}/tongue/tongue01/tongue01.mhclo", "Tongue", "tongue")
    add(f"{A}/hair/{hair}/{hair}.mhclo", "Hair", "hair")
    add(f"{A}/clothes/{cloth}/{cloth}.mhclo", "Clothes", "cloth")
    bpy.context.view_layer.update()

    # bake the macro shape keys into the base shape of every mesh
    for o in parts.values():
        if o.data.shape_keys:
            bpy.context.view_layer.objects.active = o
            o.shape_key_add(name="__mix", from_mix=True)
            keys = o.data.shape_keys.key_blocks
            co = [v.co.copy() for v in keys["__mix"].data]
            o.shape_key_clear()
            for v, c in zip(o.data.vertices, co): v.co = c

    # facial expression shape keys on the body (and follow-through on brows / lashes / teeth)
    basis_co = [v.co.copy() for v in body.data.vertices]
    body.shape_key_add(name="Basis")
    for key, (targets, side) in KEYS.items():
        total = [v * 0 for v in basis_co]
        for t in targets:
            with gzip.open(find_target(t), "rt") as f:
                for line in f:
                    p = line.split()
                    if len(p) != 4 or p[0].startswith("#"): continue
                    i = int(p[0]); x, y, z = (float(q) * 0.1 for q in p[1:])
                    if i < len(total):
                        total[i].x += x; total[i].y += -z; total[i].z += y
        sk = body.shape_key_add(name=key, from_mix=False)
        for i, d in enumerate(total):
            w = 1.0
            if side:
                w = max(0.0, min(1.0, 0.5 + side * basis_co[i].x / 0.02))
            sk.data[i].co = basis_co[i] + d * w

    # proxies for lashes/brows follow the body keys (nearest-vertex delta transfer)
    from mathutils.kdtree import KDTree
    kd = KDTree(len(basis_co))
    for i, c in enumerate(basis_co): kd.insert(c, i)
    kd.balance()
    for pk in ("lashes", "brows", "teeth", "tongue"):
        o = parts[pk]
        o.shape_key_add(name="Basis")
        base = [v.co.copy() for v in o.data.vertices]
        near = [kd.find_n(c, 4) for c in base]
        for key in KEYS:
            src = body.data.shape_keys.key_blocks[key]
            sk = o.shape_key_add(name=key, from_mix=False)
            for j, c in enumerate(base):
                d = c * 0; ws = 0
                for _, i, dist in near[j]:
                    w = 1 / (dist + 1e-4); ws += w
                    d += (src.data[i].co - basis_co[i]) * w
                sk.data[j].co = c + d / ws

    # delete helper geometry and skin hidden under clothes
    masks = [(m.vertex_group, m.invert_vertex_group) for m in body.modifiers if m.type == "MASK"]
    gi = {g.name: g.index for g in body.vertex_groups}
    def has(v, n):
        return any(g.group == gi[n] and g.weight > 0.5 for g in v.groups)
    kill = []
    for v in body.data.vertices:
        for n, inv in masks:
            if n in gi and has(v, n) == inv:
                kill.append(v.index); break
    for o in parts.values():
        for m in list(o.modifiers):
            if m.type in ("MASK", "SUBSURF"): o.modifiers.remove(m)
    bm = bmesh.new(); bm.from_mesh(body.data); bm.verts.ensure_lookup_table()
    bmesh.ops.delete(bm, geom=[bm.verts[i] for i in kill], context="VERTS")
    bm.to_mesh(body.data); bm.free()

    for key, o in parts.items():
        o.name = key; o.data.name = key
        mat = bpy.data.materials.new(key)
        o.data.materials.clear(); o.data.materials.append(mat)
        for p in o.data.polygons: p.use_smooth = True; p.material_index = 0
    rig.name = "rig"
    bpy.ops.export_scene.gltf(filepath=f"{OUT}/{name}.glb", export_format="GLB",
        export_skins=True, export_morph=True, export_morph_normal=True,
        export_apply=False, export_animations=False, export_materials="EXPORT",
        export_yup=True)
    print("BUILT", name, {k: len(o.data.vertices) for k, o in parts.items()}, len(masks))

build("man", 1.0, 0.45, "young_caucasian_male", "short02", "male_casualsuit04")
build("friend", 1.0, 0.5, "young_african_male", "short04", "male_casualsuit02")
