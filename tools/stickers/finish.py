# From a large drawing to a sticker: cuts an even border round it, gives it the small faults of print, shrinks it to 256 and lets the colour run on under the clear part, so no fringe shows when it is made smaller still.
#   python3 finish.py <folder with the drawings and jobs.json> <folder for the webp files>      called by make.mjs
import io, json, math, os, sys
import numpy as np
from PIL import Image, ImageChops, ImageFilter

SRC, OUT = sys.argv[1:3]; SIZE, PAD = 256, 2; UNIT = 1536 / 1500
rgb = lambda h: [int(h[i:i + 2], 16) for i in (1, 3, 5)]
def grow(a, r):
    out = a
    for q in (r, r * .55):
        n = max(16, int(q * 1.6)); base = a
        for i in range(n): out = ImageChops.lighter(out, ImageChops.offset(base, round(q * math.cos(i * 2 * math.pi / n)), round(q * math.sin(i * 2 * math.pi / n))))
    return out
def smooth(a, r): return a.filter(ImageFilter.GaussianBlur(r)).point(lambda v: max(0, min(255, int((v - 128) * r * 1.2 + 128))))
def noise(rng, n, cells):
    small = Image.fromarray((rng.random((cells, cells)) * 255).astype(np.uint8)); return np.asarray(small.resize((n, n), Image.BICUBIC), np.float32) / 255 - .5
def blur(c, r):
    c = np.pad(c, ((r + 1, r), (r + 1, r))).cumsum(0).cumsum(1); d = 2 * r + 1; return c[d:, d:] - c[:-d, d:] - c[d:, :-d] + c[:-d, :-d]

for job in json.load(open(os.path.join(SRC, 'jobs.json'))):
    im = Image.open(os.path.join(SRC, job['id'] + '.png')).convert('RGBA'); a = im.getchannel('A')
    if job.get('edge'):
        w = job['w'] * UNIT; cut = ImageChops.invert(grow(ImageChops.invert(grow(a, w + 14)), 14)); cut = smooth(cut, 3)  # grown too far and back again: narrow nooks close, as a knife leaves them
        under = Image.new('RGBA', im.size, (*rgb(job['edge']), 255)); under.putalpha(cut); im = Image.alpha_composite(under, im); a = im.getchannel('A')
    x0, y0, x1, y1 = a.point(lambda v: 255 * (v > 100)).getbbox(); side = max(x1 - x0, y1 - y0); cx, cy = (x0 + x1) / 2, (y0 + y1) / 2; half = side / 2 * SIZE / (SIZE - 2 * PAD)
    px = np.asarray(im, np.float32) / 255; al = px[..., 3:]; pre = np.concatenate([px[..., :3] * al, al], -1)
    box = (cx - half, cy - half, cx + half, cy + half); small = np.stack([np.asarray(Image.fromarray(pre[..., i]).transform((1024, 1024), Image.EXTENT, box, Image.BICUBIC).resize((SIZE, SIZE), Image.LANCZOS)) for i in range(4)], -1)
    al = small[..., 3:].clip(0, 1); col = (small[..., :3] / np.maximum(al, 1e-3)).clip(0, 1); rng = np.random.default_rng(sum(map(ord, job['id'])))
    if job.get('edge'):  # ink lies a little uneven, with pinholes, and the cut edge catches some dirt
        col *= 1 + .05 * noise(rng, SIZE, 14)[..., None] + .025 * noise(rng, SIZE, 110)[..., None]; hole = ((noise(rng, SIZE, 170) > .42) * (noise(rng, SIZE, 7) > .02))[..., None] * .16; col = col * (1 - hole) + np.array([.96, .94, .89]) * hole
        inner = np.asarray(Image.fromarray((al[..., 0] * 255).astype(np.uint8)).filter(ImageFilter.GaussianBlur(1.3)), np.float32)[..., None] / 255; col *= 1 - .34 * (1 - inner).clip(0, .5)
    solid = al > .6; run = np.where(solid, col, 0); weight = solid.astype(np.float32); fill = run.copy(); have = weight.copy()
    for r in (1, 2, 4, 8, 16, 32, 64, 128):  # nearest colour first, then ever wider
        bw = blur(weight[..., 0].astype(np.float64), r); new = (have[..., 0] == 0) & (bw > .5)
        for i in range(3): fill[..., i][new] = (blur(run[..., i].astype(np.float64), r)[new] / bw[new])
        have[new] = 1
    near = (blur(weight[..., 0].astype(np.float64), 5) > .5)[..., None]; far = np.stack([blur(blur(fill[..., i].astype(np.float64), 5), 5) / 121 ** 2 for i in range(3)], -1); fill = np.where(near, fill, far)  # what nobody sees costs few bytes
    out = (np.concatenate([fill, al], -1).clip(0, 1) * 255 + .5).astype(np.uint8); pic = Image.fromarray(out)
    for q in (88, 84, 80, 75, 70, 64, 58):
        b = io.BytesIO(); pic.save(b, 'WEBP', quality=q, alpha_quality=90, method=6, exact=True)
        if b.tell() < 11500: break
    open(os.path.join(OUT, job['id'] + '.webp'), 'wb').write(b.getvalue()); ys, xs = np.where(al[..., 0] > .5)
    print(f"{job['id']:10} {b.tell() / 1024:5.1f} KB  q{q}  fills {xs.min()}-{xs.max()} x {ys.min()}-{ys.max()}")
