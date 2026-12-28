"""Procedural, seamlessly tiling surface textures (no downloaded assets).

Every map is built from noise shaped in frequency space, which repeats perfectly by construction.
make(outdir) writes <name>.jpg (colour) and <name>_n.jpg (normal), and returns their paths.
"""
import numpy as np, os

N = 1024


def noise(seed, sx, sy, beta=1.0, n=N):
    """Tiling noise with feature sizes of about sx by sy pixels, normalised to mean 0, deviation 1."""
    rng = np.random.default_rng(seed)
    f = np.fft.fft2(rng.standard_normal((n, n)))
    fy, fx = np.meshgrid(np.fft.fftfreq(n), np.fft.fftfreq(n), indexing="ij")
    r = np.sqrt((fx * sx) ** 2 + (fy * sy) ** 2)
    out = np.real(np.fft.ifft2(f * np.exp(-r ** (2 * beta) * 2)))
    return (out - out.mean()) / (out.std() + 1e-9)


def fbm(seed, sx, sy, octaves=5, gain=.55):
    out = sum(noise(seed + i * 17, sx / 2 ** i, sy / 2 ** i) * gain ** i for i in range(octaves))
    return out / out.std()


def hexc(h):
    return np.array([int(h[i:i + 2], 16) / 255 for i in (1, 3, 5)])


def ramp(t, stops):
    """Colour ramp over t in 0..1; stops: [(pos, '#hex')]"""
    t = np.clip(t, 0, 1); ps = [s[0] for s in stops]; cs = np.array([hexc(s[1]) for s in stops])
    return np.stack([np.interp(t, ps, cs[:, i]) for i in range(3)], -1)


def smooth(a, b, x):
    t = np.clip((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t)


def normal(h, strength):
    dx = (np.roll(h, -1, 1) - np.roll(h, 1, 1)) * strength; dy = (np.roll(h, -1, 0) - np.roll(h, 1, 0)) * strength
    n = np.stack([-dx, dy, np.ones_like(h)], -1); n /= np.linalg.norm(n, axis=-1, keepdims=True)
    return n * .5 + .5


def boards(rows, lengths, seed, stops, ring=7.0, gap=.0022, tone=.10, joint=.25):
    """Planks running along x. Each board has its own cut of grain, tone and end joint."""
    yy, xx = np.meshgrid((np.arange(N) + .5) / N, (np.arange(N) + .5) / N, indexing="ij")
    rng = np.random.default_rng(seed); row = np.floor(yy * rows).astype(int)
    offs = rng.random(rows); cell = np.floor((xx + offs[row]) * lengths).astype(int) % lengths; pid = row * lengths + cell
    k = rows * lengths; sh = rng.integers(0, N, (k, 2)); iy, ix = np.indices((N, N))
    def cut(a):  # a different part of the noise for each board, wrapped so it still tiles
        return a[(iy + sh[pid, 0]) % N, (ix + sh[pid, 1]) % N]
    v = yy * rows - row
    warp = cut(fbm(seed + 1, 1500, 110, 3, .4)); drift = cut(noise(seed + 5, 1800, 420)); fine = cut(noise(seed + 2, 420, 1.6)); mid = cut(noise(seed + 6, 700, 5))
    pores = cut(noise(seed + 3, 34, 1.1)); broad = cut(fbm(seed + 4, 900, 200, 3)); wild = cut(noise(seed + 7, 60, 60))
    centre = rng.uniform(-.8, 1.8, k)[pid]
    d = np.sqrt((v - centre + drift * .05) ** 2 + .004) * ring + warp * .30 + wild * .012
    saw = d - np.floor(d); late = smooth(.10, .86, saw) * (1 - smooth(.86, 1, saw))  # slow build to latewood, quick return
    amount = .5 + .5 * cut(noise(seed + 8, 1200, 130)).clip(-1, 1)
    t = .36 + late * .17 * (.4 + amount) + mid * .035 + fine * .045 + broad * .05 + rng.normal(0, tone, k)[pid]
    dark = smooth(1.1, 2.6, pores) * (.25 + late * .6)
    col = ramp(t, stops) * (1 - dark[..., None] * .30)
    ev = np.minimum(v, 1 - v) / rows; u = (xx + offs[row]) * lengths; u -= np.floor(u); eu = np.minimum(u, 1 - u) / lengths
    seam = smooth(gap * .4, gap * 1.6, np.minimum(ev, eu))
    col = col * (joint + (1 - joint) * seam[..., None])
    h = -dark * .5 + fine * .06 - late * .12 + seam * 2.4
    return col, normal(h, 1.1)


def weave(seed, threads, c, vary=.05):
    y, x = np.indices((N, N)) / N * threads * 2 * np.pi
    a = np.sin(x) * .5 + .5; b = np.sin(y) * .5 + .5; over = (np.sin(x / 2) * np.sin(y / 2)) > 0
    h = np.where(over, a ** .6 * (.75 + .25 * b), b ** .6 * (.75 + .25 * a)) + noise(seed, 5, 5) * .10
    slub = noise(seed + 1, 90, 2.5) * .5 + noise(seed + 2, 2.5, 90) * .5
    t = .62 + .38 * np.clip(h, 0, 1.2) + slub * vary * .6 + fbm(seed + 3, 300, 300, 3) * vary * .3
    return hexc(c) * t[..., None], normal(h, 1.6)


def scuff():
    """Handling marks for painted and plastic toys: smudges, dust and fine straight scratches. Mid grey is neutral."""
    rng = np.random.default_rng(7); g = .5 + fbm(301, 260, 260, 4) * .075 + noise(302, 3, 3) * .02
    for _ in range(420):
        L, a, x, y = rng.uniform(20, 260), rng.normal(.4, .9), *rng.uniform(0, N, 2); t = np.arange(int(L)); bend = rng.normal(0, .0009)
        xs = (x + np.cos(a + bend * t) * t).astype(int) % N; ys = (y + np.sin(a + bend * t) * t).astype(int) % N; g[ys, xs] += rng.uniform(.04, .26) * np.sin(t / L * np.pi)
    return np.repeat(np.clip(g, 0, 1)[..., None], 3, -1)


def marks(rng, count, length, angle, wide=1, bend=.0004):
    """Thin straight-ish cuts or scratches on a tiling sheet, each fading out at both ends. angle: (mean, spread)."""
    g = np.zeros((N, N))
    for _ in range(count):
        L = rng.uniform(*length); a = rng.normal(*angle); t = np.arange(0, L, .5); b = rng.normal(0, bend); x, y = rng.uniform(0, N, 2); k = rng.uniform(.25, 1) * np.sin(np.clip(t / L, 0, 1) * np.pi) ** .5
        px, py = x + np.cos(a + b * t) * t, y + np.sin(a + b * t) * t
        for o in range(wide): np.maximum.at(g, ((py + o).astype(int) % N, px.astype(int) % N), k * (1 - .4 * (o > 0)))
    return (g * 2 + np.roll(g, 1, 0) + np.roll(g, -1, 0) + np.roll(g, 1, 1) + np.roll(g, -1, 1)) / 3.2


def endgrain(n, seed):
    """Butcher's block: n by n sawn ends, every other column shifted by half a block, with growth rings, pores, rays and knife marks."""
    rng = np.random.default_rng(seed); yy, xx = (np.indices((N, N)) + .5) / N * n; cx = np.floor(xx).astype(int); y2 = yy + (cx % 2) * .5; cy = np.floor(y2).astype(int) % n; pid = cy * n + cx; k = n * n
    u, v = xx - cx - .5, y2 - np.floor(y2) - .5; iy, ix = np.indices((N, N)); sh = rng.integers(0, N, (k, 2)); cut = lambda a: a[(iy + sh[pid, 0]) % N, (ix + sh[pid, 1]) % N]
    ang = rng.uniform(0, 2 * np.pi, k); far = rng.uniform(.5, 3.2, k); du, dv = u - (np.cos(ang) * far)[pid], v - (np.sin(ang) * far)[pid]; r = np.hypot(du, dv); th = np.arctan2(dv, du)
    d = r * rng.uniform(5, 10, k)[pid] + cut(noise(seed + 1, 90, 90)) * .22 + cut(noise(seed + 2, 18, 18)) * .05; saw = d - np.floor(d); late = smooth(.2, .85, saw) * (1 - smooth(.88, 1, saw))
    fine = noise(seed + 3, 1.5, 1.5); pores = smooth(1.05, 1.9, cut(noise(seed + 4, 2.6, 2.6))) * (.35 + .65 * (1 - late)); line = np.random.default_rng(seed + 5).standard_normal(4096); q = (th + np.pi) * r.mean() * 150
    ray = line[np.floor(q).astype(int) % 4096] * (1 - q % 1) + line[(np.floor(q).astype(int) + 1) % 4096] * (q % 1); broad = cut(fbm(seed + 6, 260, 260, 3))
    species = rng.choice(3, k, p=[.56, .28, .16]); tone = np.array([.70, .46, .16])[species] + rng.normal(0, .05, k)
    t = tone[pid] + (late - .4) * .13 + ray * .018 + broad * .035 + fine * .02
    col = ramp(t, [(0, "#dcb27a"), (.22, "#c4935a"), (.5, "#96602f"), (.75, "#653b1f"), (1, "#3a2113")]) * (1 - pores[..., None] * .42)
    e = np.minimum(.5 - np.abs(u), .5 - np.abs(v)); seam = smooth(.004, .02, e); col = col * (.42 + .58 * seam[..., None])
    cuts = np.maximum(marks(rng, 70, (90, 420), (1.45, .16)), marks(rng, 60, (50, 300), (1.0, .5))); nick = marks(rng, 26, (60, 260), (1.5, .25), 2)
    col = col * (1 + cuts[..., None] * .20) * (1 - nick[..., None] * .42)
    return col, normal(-pores * .7 - late * .18 + ray * .05 + seam * 1.6 - cuts * .7 - nick * 1.3 + fine * .05, .8)


def tin(seed):
    """Well used aluminium baking tin: rolling lines, scouring scratches, water marks and specks of baked-on oil."""
    rng = np.random.default_rng(seed); roll = noise(seed, 700, 1.3) * .5 + noise(seed + 1, 260, 2.6) * .5; cloud = fbm(seed + 2, 300, 300, 5, .6); dull = fbm(seed + 3, 120, 120, 4, .6); yy, xx = np.indices((N, N))
    fine = np.maximum(marks(rng, 900, (30, 260), (.1, .5)), marks(rng, 500, (20, 160), (0, 1.6))); deep = marks(rng, 34, (120, 620), (.25, .7), 1, .0009)
    ring = np.zeros((N, N))
    for _ in range(9):  # dried drops leave pale rims
        x, y, r = *rng.uniform(0, N, 2), rng.uniform(14, 62); q = np.hypot((xx - x + N / 2) % N - N / 2, (yy - y + N / 2) % N - N / 2) + noise(seed + 9, 60, 60) * 2.5; ring += np.exp(-((q - r) / 2.2) ** 2) * rng.uniform(.4, 1) - .35 * smooth(r, r - 6, q)
    spot = noise(seed + 4, 6, 6) + noise(seed + 5, 240, 240) * .45; oil = smooth(2.95, 3.9, spot); film = smooth(.5, 2.3, noise(seed + 6, 130, 130) * .8 + noise(seed + 7, 26, 26) * .35)
    g = .80 + roll * .020 + cloud * .016 - smooth(.2, 2, dull) * .04 + fine * .075 - deep * .13 + ring * .05
    col = np.repeat(g[..., None], 3, -1) * hexc("#fdfcfa"); col = col * (1 - film[..., None] * (1 - hexc("#d9bd92")) * .55); col = col * (1 - oil[..., None] * (1 - hexc("#6d3f1c")) * .85)
    return col, normal(roll * .10 - fine * .35 - deep * .8 + oil * .8 + ring * .12, .55)


def marble(seed):
    """Honed dark stone for worktops: smoky clouds, long pale veins that fade in and out, hairlines and a crystal sparkle."""
    yy, xx = np.indices((N, N)) / N; wx, wy = fbm(seed, 520, 520, 4, .36) * .07, fbm(seed + 1, 520, 520, 4, .36) * .07; cloud = fbm(seed + 2, 330, 200, 5, .6); grit = noise(seed + 5, 2.2, 2.2)
    def vein(a, b, wide, k, ph): d = np.abs(np.sin(np.pi * (a * (xx + wx * k) + b * (yy + wy * k)) + ph)); return np.exp(-(d / wide) ** 1.1)
    f = [smooth(lo, hi, noise(seed + 3 + i, 190, 190)) for i, (lo, hi) in enumerate(((-1.2, .9), (-.5, 1.2), (-.2, 1.2)))]
    v = vein(2, 1, .035, 1.2, .4) * f[0] + vein(1, -2, .018, 1.7, 1.3) * f[1] * .75 + vein(4, 3, .016, 1.9, 2.2) * f[2] * .55 + vein(3, -5, .012, 2.2, .7) * f[1] * f[0] * .5; halo = vein(2, 1, .28, 1.2, .4) * f[0]
    t = .20 + np.clip(cloud, -2, 2) * .065 + halo * .10 + np.clip(v, 0, 1) * .50 + grit * .012 + smooth(2.6, 3.6, grit) * .16
    return ramp(t, [(0, "#23292a"), (.2, "#39413f"), (.42, "#5b6560"), (.8, "#c3c6bb"), (1, "#e4e2d6")]), normal(noise(seed + 7, 90, 90) * .15 + v * .08, .25)


def make(outdir, only=None):
    os.makedirs(outdir, exist_ok=True); done = {}
    def put(name, col, nrm=None): done[name] = (np.clip(col, 0, 1), nrm)
    put("scuff", scuff())
    # Oiled oak table top, darker walnut furniture, honey floor boards
    put("oak", *boards(6, 1, 11, [(0, "#e2bd8c"), (.35, "#cf9f68"), (.65, "#b27b45"), (1, "#7b4a25")], ring=11, gap=.0007, tone=.05, joint=.6))
    put("walnut", *boards(3, 1, 23, [(0, "#a37450"), (.35, "#815537"), (.65, "#5e3a25"), (1, "#382115")], ring=9, gap=0.00001, tone=.03))
    put("floor", *boards(7, 1, 37, [(0, "#d9b283"), (.35, "#bd8c58"), (.65, "#9b6a3e"), (1, "#5f3b20")], ring=9, gap=.0016, tone=.10))
    put("fabric", *weave(51, 96, "#ffffff"))
    put("linen", *weave(57, 150, "#ffffff", .07))
    # Painted plaster: nearly flat, a faint roller stipple
    st = noise(61, 7, 7) * .5 + noise(62, 18, 18) * .5; put("plaster", np.ones((N, N, 3)) * (.965 + fbm(63, 400, 400, 3)[..., None] * .008), normal(st, .22))
    # Cut-pile wool
    p = noise(71, 4, 4) * .6 + noise(72, 9, 9) * .5; put("wool", np.ones((N, N, 3)) * np.clip(.80 + p * .085 + fbm(73, 200, 200, 3) * .03, 0, 1)[..., None], normal(p, 1.5))
    # Corrugated card
    x = np.indices((N, N))[0] / N; ribs = np.sin(x * 2 * np.pi * 64); fib = noise(81, 40, 3) * .5 + noise(82, 3, 14) * .4
    put("card", ramp(.5 + ribs * .035 + fib * .09 + fbm(83, 260, 260, 3) * .05, [(0, "#957a5b"), (.5, "#b99d78"), (1, "#d6c2a0")]), normal(ribs * .4 + fib * .12, .5))
    # Bread, biscuit and orange peel all use the same dimpled bump
    d = -np.clip(noise(91, 13, 13) - .4, 0, 2); put("peel", np.ones((N, N, 3)) * (1 + d[..., None] * .05), normal(d, 1.0))
    # Chopping board of sawn end blocks, and a scoured baking tin
    put("endgrain", *endgrain(8, 131)); put("tin", *tin(151))
    put("marble", *marble(171))  # dark stone worktop
    if only: done = {k: v for k, v in done.items() if k in only}
    paths = {}
    import bpy
    for name, (col, nrm) in done.items():
        for suffix, arr, cs in (("", col, "sRGB"), ("_n", nrm, "Non-Color")):
            if arr is None: continue
            im = bpy.data.images.new(name + suffix, N, N, alpha=False); im.colorspace_settings.name = cs
            px = np.ones((N, N, 4), np.float32); px[..., :3] = arr[::-1]
            im.pixels.foreach_set(px.ravel()); im.filepath_raw = os.path.join(outdir, name + suffix + ".jpg"); im.file_format = "JPEG"
            im.save(quality=86); bpy.data.images.remove(im); paths[name + suffix] = os.path.join(outdir, name + suffix + ".jpg")
    import sys; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__))); import room_garage_props; paths.update(room_garage_props.surfaces(outdir, only))  # concrete and painted blocks for the garage
    return paths


if __name__ == "__main__":
    import sys
    a = sys.argv[sys.argv.index("--") + 1:]; print(make(a[0], a[1:]))
