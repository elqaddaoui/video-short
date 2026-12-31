#!/usr/bin/env python3
"""Fetch CC0 Poly Haven HDRI/textures/models and CC0 Freesound previews."""
import json, os, re, urllib.request, urllib.parse, html
ROOT = os.path.abspath(os.path.dirname(__file__) + "/..")
UA = {"User-Agent": "Mozilla/5.0 (video-short build)"}
def get(u): return urllib.request.urlopen(urllib.request.Request(u, headers=UA), timeout=120).read()
def save(u, p):
    if os.path.exists(p): return
    os.makedirs(os.path.dirname(p), exist_ok=True); open(p, "wb").write(get(u))
def files(a): return json.loads(get(f"https://api.polyhaven.com/files/{a}"))

for h in ["hotel_room", "warm_bar"]:
    save(files(h)["hdri"]["1k"]["hdr"]["url"], f"{ROOT}/assets/hdri/{h}.hdr")
for m in ["painted_wooden_nightstand", "alarm_clock_01", "vintage_wooden_drawer_01", "potted_plant_04", "book_encyclopedia_set_01"]:
    g = files(m)["gltf"]["1k"]["gltf"]; d = f"{ROOT}/assets/props/{m}"
    save(g["url"], f"{d}/{m}.gltf")
    for rel, f in g["include"].items(): save(f["url"], f"{d}/{rel}")
for t in ["cotton_jersey", "wood_table_001", "rough_linen", "beige_wall_001"]:
    f = files(t)
    for k, n in (("Diffuse", "diff"), ("nor_gl", "nor"), ("Rough", "rough")):
        if k in f: save(f[k]["1k"]["jpg"]["url"], f"{ROOT}/assets/textures/{t}_{n}.jpg")
    print(t, list(f)[:6])

Q = {"cloth": "cloth movement bed sheets", "thud": "pillow hit", "thud2": "body fall bed", "thud3": "hand slap mattress", "drip": "single water drop",
     "whoosh": "soft whoosh air swish", "click": "plug insert click", "creak": "bed creak",
     "drawer": "wooden drawer open close", "stretch": "fabric stretch", "glass": "glass tap clink",
     "tick": "clock ticking", "tap": "finger tap phone screen", "swipe": "paper swipe"}
for key, q in Q.items():
    u = "https://freesound.org/search/?" + urllib.parse.urlencode({"q": q, "f": 'license:"Creative Commons 0" duration:[0.2 TO 40]'})
    page = get(u).decode()
    res = []
    for m in re.finditer(r'data-sound-id="(\d+)"(.*?)data-duration="([\d.]+)"', page, re.S):
        sid, mid, dur = m.groups()
        mp3 = re.search(r'data-mp3="([^"]+)"', mid); title = re.search(r'data-title="([^"]+)"', mid)
        if mp3 and sid not in [r["id"] for r in res]:
            res.append({"id": sid, "title": html.unescape(title.group(1)), "dur": float(dur), "url": mp3.group(1).replace("-lq.mp3", "-hq.mp3")})
    for r in res[:4]:
        save(r["url"], f"{ROOT}/.cache/sfx/{key}_{r['id']}.mp3")
    json.dump(res[:4], open(f"{ROOT}/.cache/sfx/{key}.json", "w"))
    print(key, [(r["id"], r["title"][:40], round(r["dur"], 1)) for r in res[:4]])
