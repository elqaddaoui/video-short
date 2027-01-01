"""Fetch candidate CC0 recordings from Freesound; skip anything described as synthesized or musical."""
import json, os, re, html, urllib.request, urllib.parse, concurrent.futures as cf
OUT = '.cache/sfx2'
BAD = re.compile(r'synth|8.?bit|chiptune|sfxr|bfxr|generated|vst|fl studio|ableton|midi|melody|\bloop\b|\bmusic', re.I)
Q = {
 'boom': 'deep impact hit recorded', 'slam': 'door slam heavy', 'punch': 'punch body hit foley', 'whooshbig': 'big whoosh swing',
 'whip': 'whip crack', 'scratch': 'vinyl record scratch', 'register': 'cash register cha ching', 'bell': 'service desk bell ding',
 'shutter': 'camera shutter dslr', 'pop': 'mouth pop', 'bubble': 'bubble wrap pop single', 'cork': 'cork pop bottle',
 'boing': 'spring boing ruler', 'slide': 'slide whistle down', 'slideup': 'slide whistle up', 'squeak': 'rubber duck squeak',
 'honk': 'bike horn honk', 'crickets': 'crickets night field recording', 'gasp': 'gasp person surprised', 'heart': 'heartbeat stethoscope',
 'zap': 'electric spark zap recording', 'switch': 'light switch click', 'squish': 'squish wet foley', 'rope': 'rope tension creak',
 'breath': 'sharp inhale breath', 'alarm': 'mechanical alarm clock bell ringing', 'slap': 'hand slap skin', 'crowd': 'small crowd wow reaction',
 'paper': 'paper rip fast', 'splash': 'water splash small', 'knock': 'knock wood table', 'cymbal': 'cymbal swell soft mallets', 'rattle': 'matchbox shake',
}
def get(u): return urllib.request.urlopen(urllib.request.Request(u, headers={'User-Agent': 'Mozilla/5.0 (video-short build)'}), timeout=60).read()
def one(item):
    key, q = item
    page = get('https://freesound.org/search/?' + urllib.parse.urlencode({'q': q, 'f': 'license:"Creative Commons 0" duration:[0.1 TO 15]'})).decode()
    out = []
    for m in re.finditer(r'data-sound-id="(\d+)"(.*?)data-duration="([\d.]+)"', page, re.S):
        if len(out) >= 4: break
        sid, mid, dur = m.groups()
        mp3 = re.search(r'data-mp3="([^"]+)"', mid); title = re.search(r'data-title="([^"]+)"', mid)
        if not mp3 or any(o['id'] == sid for o in out): continue
        s = get(f'https://freesound.org/s/{sid}/').decode()
        d = re.search(r'id="soundDescriptionSection">(.*?)</div>', s, re.S)
        d = ' '.join(html.unescape(re.sub(r'<[^>]+>', ' ', d.group(1))).split()) if d else ''
        t = html.unescape(title.group(1))
        if BAD.search(t + ' ' + d) or 'publicdomain/zero' not in s: continue
        au = re.search(r'/people/([^/"]+)/sounds/' + sid, s)
        open(f'{OUT}/{key}_{sid}.mp3', 'wb').write(get(mp3.group(1).replace('-lq.mp3', '-hq.mp3')))
        out.append({'id': sid, 'title': t, 'dur': float(dur), 'author': au.group(1) if au else '?', 'desc': d[:90]})
    return key, out
meta = dict(cf.ThreadPoolExecutor(8).map(one, Q.items()))
json.dump(meta, open(f'{OUT}/meta.json', 'w'), indent=1)
for k, v in meta.items():
    for o in v: print(f"{k}_{o['id']} {o['dur']:.1f}s | {o['title'][:46]} | {o['desc'][:60]}")
