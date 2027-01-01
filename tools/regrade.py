"""Second texture pass (run once): remove the painted crease, navy shirt, grey trousers as in the sleeping-pose reference."""
import numpy as np
from PIL import Image, ImageDraw, ImageFilter
p = 'assets/models/tex/male_casualsuit04_diffuse.png'
src = Image.open(p); im = src.convert('RGB'); W, H = im.size
# the pale crease on the front panel: cover with clean fabric from just above it
patch = im.transform(im.size, Image.AFFINE, (1, 0, 0, 0, 1, -.035 * H))
m = Image.new('L', im.size, 0); ImageDraw.Draw(m).rectangle((.505 * W, .222 * H, .61 * W, .25 * H), fill=255)
im = Image.composite(patch, im, m.filter(ImageFilter.GaussianBlur(6)))
a = np.asarray(im).astype(np.float32)
lum = a @ np.array([.299, .587, .114], np.float32)
split = int(.405 * H)
top, low = lum[:split], lum[split:]
a[:split] = np.clip(np.array((52, 82, 122), np.float32) * (top / np.median(top))[..., None], 0, 255)
g = np.clip(118 + (low - np.median(low)) * .45, 0, 255)[..., None]      # flatten the bleached jeans patches
a[split:] = g * np.array((.98, .98, 1.02), np.float32)
out = Image.fromarray(np.clip(a, 0, 255).astype(np.uint8))
if src.mode == 'RGBA': out.putalpha(src.getchannel('A'))
out.save(p)
