"""Encode the frames once and pack the silent picture, the sound data and the editor into one self-contained HTML.
The browser mixes the chosen sounds and muxes them with the picture. Run tools/mix_variants.py first."""
import base64, html, os, shutil, subprocess

def run(*a): return subprocess.run(['ffmpeg', '-y', '-v', 'error', *a], check=True)
os.makedirs('dist', exist_ok=True)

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
        '-c:v', 'libx264', '-preset', 'faster', '-crf', '22', '-maxrate', '7500k', '-bufsize', '15M',
        '-color_range', 'tv', '-colorspace', 'bt709', '-color_primaries', 'bt709', '-color_trc', 'bt709', 'build/video.mp4')

if os.path.isdir('build/frames') and not os.environ.get('NOENC'): encode()
assert os.path.exists('build/video.mp4'), 'render the frames first'

run('-i', 'build/video.mp4', '-map', '0:v', '-an', '-c:v', 'copy', '-movflags', '+faststart', 'build/silent.mp4')
js = lambda p: open(p, encoding='utf-8').read().replace('</script', '<\\/script')
parts = {
    '__CREDITS__': html.escape(open('CREDITS.md', encoding='utf-8').read()),
    '__MEDIABUNNY__': js('node_modules/mediabunny/dist/bundles/mediabunny.min.cjs'),
    '__AAC__': js('node_modules/@mediabunny/aac-encoder/dist/bundles/mediabunny-aac-encoder.min.js'),
    '__EDITOR__': js('tools/editor.js'),
    '__DATA__': js('build/editor.json'),
    '__BLOB__': base64.b64encode(open('build/silent.mp4', 'rb').read()).decode(),
}
import re
page = re.sub('|'.join(parts), lambda m: parts[m.group(0)], open('tools/template.html', encoding='utf-8').read())
open('dist/explainer.html', 'w', encoding='utf-8').write(page)
print('video MB', round(os.path.getsize('build/silent.mp4') / 1e6, 1), '| html MB', round(os.path.getsize('dist/explainer.html') / 1e6, 1))
