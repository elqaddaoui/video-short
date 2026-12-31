"""Remove the logo from the CC0 MakeHuman shirts and regrade them to the warm palette (run once)."""
import numpy as np
from PIL import Image, ImageDraw, ImageFilter
for name, tint in (('male_casualsuit04', (178, 150, 122)), ('male_casualsuit02', (112, 62, 46))):
    p = f'assets/models/tex/{name}_diffuse.png'
    src = Image.open(p); im = src.convert('RGB'); W, H = im.size
    # logo: cover with clean fabric taken from lower on the same panel
    cx, cy, r = .558 * W, .166 * H, .072 * W
    patch = im.transform(im.size, Image.AFFINE, (1, 0, 0, 0, 1, .135 * H))
    m = Image.new('L', im.size, 0); ImageDraw.Draw(m).ellipse((cx - r, cy - r, cx + r, cy + r), fill=255)
    im = Image.composite(patch, im, m.filter(ImageFilter.GaussianBlur(8)))
    a = np.asarray(im).astype(np.float32)
    region = np.zeros((H, W), bool); region[:int(.405 * H)] = True
    if name.endswith('02'): region[:int(.93 * H), int(.70 * W):] = True
    lum = a @ np.array([.299, .587, .114], np.float32)
    base = np.median(lum[region])
    trim = region & (a[..., 0] > a[..., 2] + 30)
    lum[trim] = base * .92
    k = (lum / base)[..., None]
    a[region] = np.clip(np.array(tint, np.float32) * k, 0, 255)[region]
    out = Image.fromarray(a.astype(np.uint8))
    if src.mode == 'RGBA': out.putalpha(src.getchannel('A'))
    out.save(p)
