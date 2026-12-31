"""Encode build/frames + build/mix.wav to H.264 and pack it into one self-contained HTML file."""
import base64, html, os, subprocess
os.makedirs('dist', exist_ok=True)
MP4 = 'build/video.mp4'
# frames skipped by a STEP render repeat the previous one
import shutil
shutil.rmtree('build/seq', ignore_errors=True); os.makedirs('build/seq')
last = None
for i in range(2120):
    f = f'build/frames/{i:05d}.jpg'
    if os.path.exists(f): last = f
    assert last, 'no first frame'
    os.link(last, f'build/seq/{i:05d}.jpg')
subprocess.run(['ffmpeg', '-y', '-v', 'error', '-framerate', '60', '-i', 'build/seq/%05d.jpg', '-i', 'build/mix.wav',
    '-vf', 'scale=1080:1920:flags=lanczos:in_range=pc:out_range=tv:out_color_matrix=bt709,format=yuv420p',
    '-c:v', 'libx264', '-preset', 'faster', '-crf', '21', '-maxrate', '9M', '-bufsize', '18M',
    '-color_range', 'tv', '-colorspace', 'bt709', '-color_primaries', 'bt709', '-color_trc', 'bt709',
    '-c:a', 'aac', '-b:a', '192k', '-shortest', '-movflags', '+faststart', MP4], check=True)
b64 = base64.b64encode(open(MP4, 'rb').read()).decode()
credits = html.escape(open('CREDITS.md', encoding='utf-8').read())
page = f'''<!doctype html>
<html lang="ar"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>علاش كتنمّل اليد؟ — 3D explainer</title>
<style>
body{{margin:0;background:#0d0806;color:#f3e6d8;font:16px/1.5 system-ui,sans-serif;display:flex;flex-direction:column;align-items:center;gap:16px;padding:20px}}
video{{width:min(92vw,calc(80vh*9/16));aspect-ratio:9/16;background:#000;border-radius:14px}}
a.btn{{background:#e79a52;color:#1b0f08;font-weight:700;text-decoration:none;padding:12px 28px;border-radius:999px}}
details{{max-width:720px;width:100%}} pre{{white-space:pre-wrap;word-break:break-word;font-size:13px;color:#cbb8a6}}
</style></head><body>
<video id="v" controls playsinline preload="auto"></video>
<a class="btn" id="d" download="hand-numbness-explainer.mp4">Download MP4</a>
<details><summary>Credits and licences</summary><pre dir="ltr">{credits}</pre></details>
<script type="text/plain" id="b">{b64}</script>
<script>
const s=atob(document.getElementById('b').textContent),a=new Uint8Array(s.length);
for(let i=0;i<s.length;i++)a[i]=s.charCodeAt(i);
const u=URL.createObjectURL(new Blob([a],{{type:'video/mp4'}}));
document.getElementById('v').src=u;document.getElementById('d').href=u;
</script></body></html>'''
open('dist/explainer.html', 'w', encoding='utf-8').write(page)
print('mp4 MB', os.path.getsize(MP4) / 1e6, 'html MB', os.path.getsize('dist/explainer.html') / 1e6)
