# List object names in the Z-Anatomy file without loading the whole scene.
import bpy, re
with bpy.data.libraries.load("za/Z-Anatomy/Startup.blend") as (src, dst):
    names = list(src.objects)
print("COUNT", len(names))
pat = re.compile(r'(skin|surface|integument|region\.r$|^brain\.|hemisphere|gyrus\.r$|^Sciatic)', re.I)
for n in names:
    if pat.search(n): print("OBJ", n)
