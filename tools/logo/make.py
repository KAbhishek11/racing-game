"""Makes the House Rush logo:  python3 tools/logo/make.py [preview]   (outside the sandbox: it needs Blender)
   outline.py draws the letters, scene.py builds and lights the toy, and here it gets its dark edge and soft shadow.
   Writes public/logo.webp; working files go to $OUT (default /tmp/claude-502/logo)."""
import json, os, subprocess, sys
from PIL import Image, ImageFilter
H = os.path.dirname(os.path.abspath(__file__)); ROOT = os.path.dirname(os.path.dirname(H)); sys.path.insert(0, H)
import outline as o
OUT = os.environ.get('OUT', '/tmp/claude-502/logo'); os.makedirs(OUT, exist_ok=True)
quick = 'preview' in sys.argv; W, N = (1300, 64) if quick else (2600, 300)
U = lambda p: [p[0] / 100, -p[1] / 100]
loops = lambda q: [[U(p) for p in o.flat(c, 8)] for c in q]
T, CX = o.T, o.CX

M, TOP, FOOT = 40, 62, 26   # the plate: a border round the letters that looks even from where the camera stands, pointed like a roof
plate = o.shape([o.P((-M, T(-M) - TOP, 26), (CX, T(CX) - TOP - 6, 34), (1500 + M, T(1500 + M) - TOP, 26), (1500 + M, 850 + FOOT, 34), (-M, 850 + FOOT, 34))])
D = dict(plate=loops(plate), house=[loops(q) for q in o.HO], rush=[loops(q) for q in o.RU], eye=(-1.2, -9, 33))
D.update(json.loads(os.environ.get('TRY', '{}')))
json.dump(D, open(OUT + '/outline.json', 'w'))
subprocess.run(['zsh', ROOT + '/tools/blend.sh', H + '/scene.py', OUT + '/raw.png', OUT + '/outline.json', str(W), str(N)], env={**os.environ, 'OUT': OUT}, check=True)

raw = Image.open(OUT + '/raw.png').convert('RGBA'); k = raw.width / 2600; pad = int(110 * k)
im = Image.new('RGBA', (raw.width + 2 * pad, raw.height + 2 * pad)); im.paste(raw, (pad, pad)); a = im.getchannel('A')
def tint(mask, col): return Image.merge('RGBA', [Image.new('L', im.size, c) for c in col] + [mask])
def edge(px): return a.filter(ImageFilter.GaussianBlur(px * k)).point(lambda v: max(0, min(255, (v - 26) * 9)))   # the outline, let out evenly and rounded
full = Image.new('RGBA', im.size, (30, 16, 34, 0)); rim = edge(13)
for blur, dy, al in ((30, 26, .45), (8, 9, .4)):
    s = Image.new('L', im.size); s.paste(rim, (0, int(dy * k))); full.alpha_composite(tint(s.filter(ImageFilter.GaussianBlur(blur * k)).point(lambda v, al=al: int(v * al)), (20, 9, 24)))
full.alpha_composite(tint(rim, (34, 20, 40))); full.alpha_composite(im)
full = full.crop(full.getchannel('A').point(lambda v: 255 if v > 5 else 0).getbbox()); full.save(OUT + '/logo.png')
small = full.resize((1100, round(1100 * full.height / full.width)), Image.LANCZOS)
to = OUT + '/logo.webp' if quick else ROOT + '/public/logo.webp'
small.save(to, quality=88, alpha_quality=92, method=6); print(full.size, 'ratio %.3f' % (full.width / full.height), os.path.getsize(to) // 1000, 'kB')
