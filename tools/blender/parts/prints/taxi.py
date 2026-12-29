"""Draws the letters of the taxi sign: python3 tools/blender/parts/prints/taxi.py"""
from PIL import Image, ImageDraw, ImageFont
import os
HERE = os.path.dirname(os.path.abspath(__file__)); F = next(p for p in (os.path.join(HERE, *[".."] * i, "node_modules/@fontsource/tektur/files/tektur-latin-900-normal.woff2") for i in range(10)) if os.path.exists(p))
W, H, k = 512, 128, 4; im = Image.new("L", (W * k, H * k), 0); d = ImageDraw.Draw(im); font = ImageFont.truetype(F, 150 * k); gap = 16 * k; widths = [d.textlength(c, font=font) for c in "TAXI"]; x = (W * k - sum(widths) - gap * 3) / 2; top, low = d.textbbox((0, 0), "TAXI", font=font)[1::2]
for c, w in zip("TAXI", widths): d.text((x, (H * k - low - top) / 2), c, font=font, fill=255); x += w + gap
out = Image.new("RGBA", (W, H), "#17130f"); out.putalpha(im.resize((W, H), Image.LANCZOS)); out.save(os.path.join(HERE, "taxi.png"), optimize=True)
