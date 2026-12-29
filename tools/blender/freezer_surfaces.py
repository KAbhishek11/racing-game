"""The one surface that only Deep Freeze has: the pale birch of lolly sticks.

  python3 tools/blender/freezer_surfaces.py public/surfaces     writes birch.jpg and birch_n.jpg, without Blender
"""
import os, sys, numpy as np
sys.dont_write_bytecode = True; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from surfaces import N, noise, fbm, smooth, hexc, normal


def birch(seed=541):
    """Rotary-cut birch, sanded: nearly white, the tint gives the colour. Long soft grain along x, short dark flecks, a little furred by wet and frost."""
    warp = fbm(seed, 900, 150, 3, .5); ring = np.sin(warp * 5 + noise(seed + 1, 1500, 60) * 2.2); long = noise(seed + 2, 600, 3.2); fine = noise(seed + 3, 260, 1.3); fleck = smooth(1.7, 3., noise(seed + 4, 30, 1.8)); damp = smooth(.6, 2.6, fbm(seed + 5, 240, 90, 4, .55))
    t = .90 + ring * .032 + long * .024 + fine * .018 - fleck * .20 - damp * .07; warm = np.clip((.95 - t) * 2.2, 0, 1)[..., None]
    return t[..., None] * (1 - warm + warm * hexc('#f3dcbc')), normal(ring * .16 + long * .22 + fine * .20 - fleck * .7, .8)


if __name__ == '__main__':
    from PIL import Image
    for suffix, a in zip(('', '_n'), birch()): Image.fromarray((np.clip(a, 0, 1) * 255 + .5).astype(np.uint8)).save(os.path.join(sys.argv[1], 'birch' + suffix + '.jpg'), quality=86)
