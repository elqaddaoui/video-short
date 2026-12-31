import bpy, json
with bpy.data.libraries.load("za/Z-Anatomy/Startup.blend") as (src, dst):
    dst.objects = list(src.objects)
rows=[]
for o in dst.objects:
    if o is None: continue
    ch=[]; p=o.parent
    while p: ch.append(p.name); p=p.parent
    rows.append((o.name,o.type,ch))
json.dump(rows, open("za_tree.json","w"))
print("DONE",len(rows))
