"""Surfaces that only the ice cream van has: scratched stainless steel, freezer frost, waffle, scooped ice cream and the tread of its floor.

  python3 tools/blender/van_surfaces.py public/surfaces [name ...]     writes <name>.jpg and <name>_n.jpg, without Blender
"""
import os, sys, numpy as np
sys.dont_write_bytecode = True; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from surfaces import N, noise, fbm, smooth, hexc, marks, normal, ramp


def steel(seed=401):
    """Brushed stainless worktop, wiped ten thousand times: grain along x, hairline scratches every way, swirls of the cloth, a few dried drops."""
    rng = np.random.default_rng(seed); yy, xx = np.indices((N, N)); grain = noise(seed, 900, 1.1) * .6 + noise(seed + 1, 300, 2) * .4; cloud = fbm(seed + 2, 360, 360, 4, .6)
    fine = np.maximum(marks(rng, 700, (30, 220), (0, .35)), marks(rng, 420, (20, 180), (0, 1.7))); deep = marks(rng, 26, (120, 520), (.2, .9), 1, .0012); swirl = np.zeros((N, N))
    for _ in range(46):  # arcs left by the cloth
        x, y, r, a = *rng.uniform(0, N, 2), rng.uniform(60, 240), rng.uniform(0, 6.28); dx, dy = (xx - x + N / 2) % N - N / 2, (yy - y + N / 2) % N - N / 2; q = np.hypot(dx, dy); swirl += np.exp(-((q - r) / 1.3) ** 2) * smooth(.3, .95, np.cos(np.arctan2(dy, dx) - a)) * rng.uniform(.2, 1)
    drop = np.zeros((N, N))
    for _ in range(12): x, y, r = *rng.uniform(0, N, 2), rng.uniform(8, 26); q = np.hypot((xx - x + N / 2) % N - N / 2, (yy - y + N / 2) % N - N / 2) + noise(seed + 9, 50, 50) * 1.6; drop += np.exp(-((q - r) / 1.8) ** 2) * rng.uniform(.3, 1)
    t = .80 + grain * .022 + cloud * .016 + fine * .07 + swirl * .05 - deep * .16 + drop * .05
    return t[..., None] * hexc('#fbfcfc'), normal(grain * .10 - fine * .3 - deep * .9 + drop * .1, .5)


def frost(seed=431):
    """Rime on the wall of the chest: white and grainy, small feathers of crystals, here and there clear blue ice where it was thawed and froze again."""
    lump = fbm(seed, 120, 120, 4, .6); fern = np.abs(fbm(seed + 1, 26, 26, 4, .62)); needle = np.maximum(noise(seed + 2, 9, 1.5), noise(seed + 3, 1.5, 9)); grit = noise(seed + 4, 1.7, 1.7); clear = smooth(.7, 3.4, fbm(seed + 5, 110, 80, 4, .62) + fern * -.4); rough = 1 - clear * .85
    h = lump * .5 + (-fern * .55 + smooth(.8, 2.6, needle) * .6 + grit * .22) * rough; t = np.clip(.70 + (lump * .035 - fern * .07 + smooth(.8, 2.6, needle) * .10 + grit * .035) * rough - clear * .26, 0, 1)
    col = ramp(t, [(0, '#a9cbdf'), (.35, '#cfe2ec'), (.6, '#e6f0f5'), (.8, '#f6fafb'), (1, '#ffffff')])
    return col, normal(h, 1.5)


def enamel(seed=511):
    """Oven-hard paint on sheet metal after ten summers: hardly a colour of its own, a breath of dust, hairlines, a few chips down to the primer."""
    rng = np.random.default_rng(seed); cloud = fbm(seed, 340, 340, 4, .55); run = noise(seed + 1, 14, 260); peel = noise(seed + 2, 7, 7); s = marks(rng, 60, (30, 260), (0, 1.7)); chip = np.zeros((N, N)); yy, xx = np.indices((N, N)); edge = noise(seed + 3, 5, 5)
    for _ in range(9): x, y, r = *rng.uniform(0, N, 2), rng.uniform(1.6, 4.6); chip = np.maximum(chip, smooth(1.12, .9, (np.hypot((xx - x + N / 2) % N - N / 2, ((yy - y + N / 2) % N - N / 2) * rng.uniform(.7, 1.5)) + edge * 1.6) / r))
    t = .955 + cloud * .014 + run * .005 - smooth(1.2, 2.8, run) * .035 + s * .03; col = np.repeat(t[..., None], 3, -1) * (1, .997, .988); return col * (1 - chip[..., None]) + hexc('#a39a8c') * chip[..., None], normal(peel * .05 - chip * .9 - s * .12 + cloud * .2, .5)


def wafer(seed=451, n=8):
    """Waffle pattern, n squares a repeat: baked ridges, darker where the iron touched."""
    yy, xx = (np.indices((N, N)) + .5) / N * n; d = np.minimum(np.abs(xx - np.round(xx)), np.abs(yy - np.round(yy))); ridge = smooth(.17, .05, d); pit = smooth(.2, .5, d); bake = fbm(seed, 260, 260, 4, .55); crumb = noise(seed + 1, 5, 5); fine = noise(seed + 2, 1.6, 1.6)
    t = .42 + ridge * .2 - pit * .16 + bake * .08 + crumb * .045 + fine * .02
    return ramp(t, [(0, '#8a5220'), (.3, '#b97a37'), (.55, '#d8a259'), (.8, '#ecc584'), (1, '#f7dda8')]), normal(ridge * 2.2 + crumb * .10 - smooth(2.4, 3.2, crumb) * .5, .9)


def icecream(seed=471):
    """Scooped: rough and torn along the pull of the scoop, with small holes. White, the flavour is the tint."""
    pull = noise(seed, 90, 9) * .5 + noise(seed + 1, 34, 7) * .5; rough = fbm(seed + 2, 40, 26, 4, .62); pit = smooth(1.5, 2.6, noise(seed + 3, 9, 6)); h = pull * .5 + rough * .6 - pit * 1.2; t = .93 + h * .028 - pit * .09
    return np.repeat(t[..., None], 3, -1), normal(h, .85)


def tread(seed=491, n=8):
    """Aluminium floor plate with rows of short raised bars, every other one turned; the paths where feet go are polished."""
    yy, xx = (np.indices((N, N)) + .5) / N * n; cx, cy = np.floor(xx), np.floor(yy); u, v = xx - cx - .5, yy - cy - .5; a = np.where((cx + cy) % 2 > 0, .785, -.785); p, q = u * np.cos(a) + v * np.sin(a), -u * np.sin(a) + v * np.cos(a)
    bar = smooth(1.15, .7, np.sqrt((p / .46) ** 2 + (q / .14) ** 2)); wear = fbm(seed, 300, 300, 4); fine = noise(seed + 1, 2, 2); dirt = smooth(.4, 2.4, noise(seed + 2, 60, 60)); rng = np.random.default_rng(seed); s = marks(rng, 300, (30, 240), (0, 1.6))
    t = .60 + bar * .16 + wear * .03 + fine * .015 + s * .06 - dirt * (1 - bar) * .10
    return t[..., None] * hexc('#f6f6f2'), normal(bar * 2.6 - s * .2 + fine * .05, 1.)


def surfaces(out, only=None):
    from PIL import Image; os.makedirs(out, exist_ok=True)
    for name, make in (('steel', steel), ('frost', frost), ('wafer', wafer), ('icecream', icecream), ('tread', tread), ('enamel', enamel)):
        if only and name not in only: continue
        for suffix, a in zip(('', '_n'), make()): Image.fromarray((np.clip(a, 0, 1) * 255 + .5).astype(np.uint8)).save(os.path.join(out, name + suffix + '.jpg'), quality=86)


if __name__ == '__main__': surfaces(sys.argv[1], sys.argv[2:])
