"""Encode the frames once, mux each soundtrack, and pack everything into one self-contained HTML.
The picture is stored once: each variation is rebuilt in the browser, byte for byte, from shared video
packets plus its own audio packets and index."""
import base64, hashlib, html, json, os, shutil, subprocess

VARIANTS = [
    ('hype', 'A · Creator hype', 'Impacts, big whooshes, cash register, record scratch', 'build/mix_hype.wav'),
    ('comedy', 'B · Cartoon comedy', 'Rubber duck, slide whistle, boings, crickets', 'build/mix_comedy.wav'),
    ('thriller', 'C · Thriller', 'Heartbeat, metal hits, reverse risers, electric sparks', 'build/mix_thriller.wav'),
    ('silent', 'D · No sound', 'Completely silent, no audio track: add your own', None),
    ('voice', 'Voice only', 'Voiceover with no sound effects', 'assets/audio/voiceover.wav'),
]
def run(*a): return subprocess.run(['ffmpeg', '-y', '-v', 'error', *a], check=True)
os.makedirs('dist', exist_ok=True); os.makedirs('build/v', exist_ok=True)

def encode():
    """build/video.mp4 from build/frames (frames skipped by a STEP render repeat the previous one)."""
    shutil.rmtree('build/seq', ignore_errors=True); os.makedirs('build/seq'); last = None
    for i in range(2120):
        f = f'build/frames/{i:05d}.jpg'
        if os.path.exists(f): last = f
        assert last, 'no first frame'
        os.link(last, f'build/seq/{i:05d}.jpg')
    run('-framerate', '60', '-i', 'build/seq/%05d.jpg',
        '-vf', 'scale=1080:1920:flags=lanczos:in_range=pc:out_range=tv:out_color_matrix=bt709,format=yuv420p',
        '-c:v', 'libx264', '-preset', 'faster', '-crf', '21', '-maxrate', '9M', '-bufsize', '18M',
        '-color_range', 'tv', '-colorspace', 'bt709', '-color_primaries', 'bt709', '-color_trc', 'bt709', 'build/video.mp4')

if os.path.isdir('build/frames'): encode()
assert os.path.exists('build/video.mp4'), 'render the frames first'

blob, index, packs = bytearray(), {}, []
for key, label, desc, wav in VARIANTS:
    out = f'build/v/{key}.mp4'
    audio = ['-i', wav, '-map', '0:v', '-map', '1:a', '-af', 'apad', '-c:a', 'aac', '-b:a', '192k', '-ar', '48000', '-shortest'] if wav else ['-map', '0:v', '-an']
    run('-i', 'build/video.mp4', *audio, '-c:v', 'copy', '-t', f'{2120/60:.6f}', '-movflags', '+faststart', out)
    data = open(out, 'rb').read()
    pk = json.loads(subprocess.run(['ffprobe', '-v', 'error', '-select_streams', 'v', '-show_entries', 'packet=pos,size', '-of', 'json', out], capture_output=True, check=True).stdout)['packets']
    lit, seg, cur = bytearray(), [], 0          # seg: [source(0 shared, 1 own), offset, length]
    def add(src, off, n):
        if seg and seg[-1][0] == src and seg[-1][1] + seg[-1][2] == off: seg[-1][2] += n
        else: seg.append([src, off, n])
    for pos, size in sorted((int(p['pos']), int(p['size'])) for p in pk):
        if pos > cur: add(1, len(lit), pos - cur); lit += data[cur:pos]
        chunk = data[pos:pos + size]; h = hashlib.sha1(chunk).digest()
        if h not in index: index[h] = len(blob); blob += chunk
        add(0, index[h], size); cur = pos + size
    if cur < len(data): add(1, len(lit), len(data) - cur); lit += data[cur:]
    rebuilt = b''.join(bytes((blob, lit)[a][o:o + n]) for a, o, n in seg)
    assert rebuilt == data, key
    packs.append(dict(key=key, label=label, desc=desc, seg=seg, lit=base64.b64encode(lit).decode(), sha=hashlib.sha256(data).hexdigest()))
    print(key, round(len(data) / 1e6, 1), 'MB, own data', round(len(lit) / 1e6, 2), 'MB')

credits = html.escape(open('CREDITS.md', encoding='utf-8').read())
page = open('tools/template.html', encoding='utf-8').read()
page = page.replace('__CREDITS__', credits).replace('__PACKS__', json.dumps(packs)).replace('__BLOB__', base64.b64encode(blob).decode())
open('dist/explainer.html', 'w', encoding='utf-8').write(page)
print('html MB', round(os.path.getsize('dist/explainer.html') / 1e6, 1))
