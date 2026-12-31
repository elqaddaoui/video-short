import bpy
want=["Median nerve.r","Ulnar artery.r","Roots of brachial plexus.r"]
with bpy.data.libraries.load("za/Z-Anatomy/Startup.blend") as (src, dst):
    dst.objects=want
for o in dst.objects:
    c=o.data
    print("PROBE",o.name,"bevel",c.bevel_depth,c.bevel_mode,c.bevel_object,c.taper_object,c.extrude,c.offset,c.dimensions, "scale",list(o.scale), [ (m.type) for m in o.modifiers])
    for s in c.splines:
        pts = s.bezier_points if s.type=="BEZIER" else s.points
        P=[tuple(round(v,3) for v in p.co[:3]) for p in pts]
        print("PROBE  ",s.type,len(P),"r",[round(p.radius,2) for p in pts][:6],P[0],P[-1],[min(p[i] for p in P) for i in range(3)],[max(p[i] for p in P) for i in range(3)])
