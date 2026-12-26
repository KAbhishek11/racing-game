"""Draws a picture of the font to judge it by: python3 tools/font/specimen.py font.ttf out.png"""
import sys
from PIL import Image, ImageDraw, ImageFont
f, out = sys.argv[1:3]; L = [('ABCDEFGHIJKLM', 130), ('NOPQRSTUVWXYZ', 130), ('abcdefghijklmnopqrs', 118), ('tuvwxyz 0123456789', 118), ('.,:;!?&%+−×=·…/“”‘’\'"()-–—°#', 90), ('House Rush  Dining Table GP  Living Room Air Race', 62), ('Continue  Paper Plane Derby  You’re back!  1:23.45  12/36', 62), ('Attic Avalanche To Tyre Yard Wave AVATAR fjord joggle quay', 48), ('Hamburgefonstiv: the quick brown fox jumps over a lazy dog, 100%', 40), ('Best lap 0:41.07 · Bedroom Cup · 3 of 27 · Back on track', 28), ('Settings  Restart  Back to the map  Sound  Effects  Flying help', 20)]
W = 1500; i = Image.new('RGB', (W, 60 + sum(int(s * 1.25) for _, s in L)), '#1b1420'); d = ImageDraw.Draw(i); y = 20
for t, s in L: d.text((24, y), t, font=ImageFont.truetype(f, s), fill='#fffdf5'); y += int(s * 1.25)
i.save(out)
