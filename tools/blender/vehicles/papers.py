"""Six more paper planes to unlock. Folded and printed like the first four; see `Paper` in build_vehicles.py.

New here: a sheet can start as shapes cut with scissors (`pieces`), and `treat` can change the finished textures,
which gives the sticky tape its shine and the chocolate wrapper its metal.
"""
from __main__ import *

BOLD, SIGN, FAT = "chakra-petch-latin-700-normal", "chakra-petch-latin-600-normal", "tektur-latin-900-normal"


class Sheet(Paper):
    pieces = None        # convex outlines of one half (x from the centre crease), each a separate layer from the bottom up
    ribbon = None

    def folded(self, side):
        W, H = self.w / 2, self.h; shapes = self.pieces or [[(0, 0), (W, 0), (W, H), (0, H)]]
        fs = [dict(p=np.array(p, float), A=np.eye(2), b=np.zeros(2), z=i, up=1, spring=[], moves=(), piece=i) for i, p in enumerate(shapes)]
        for k, (p, q, move, spring, only, one) in enumerate(self.ops):
            if one and one != side: continue
            n = np.array([-(q - p)[1], (q - p)[0]]); n /= np.linalg.norm(n); n = n if (move - p) @ n > 0 else -n; stay, go = [], []
            for f in fs:
                a, b = (None, f["p"]) if only and not only(f) else self.cut(f["p"], p, n)
                if b is not None: stay.append({**f, "p": b})
                if a is not None: go.append({**f, "p": a})
            if not go: continue
            top, high = max(f["z"] for f in stay), max(f["z"] for f in go); R = np.eye(2) - 2 * np.outer(n, n); c = 2 * (p @ n) * n
            for f in go: f.update(p=(f["p"] @ R.T + c)[::-1], A=R @ f["A"], b=R @ f["b"] + c, z=top + 1 + high - f["z"], up=-f["up"], spring=[(p, n, spring)] if spring else [], moves=f["moves"] + (k,))
            fs = stay + go
        return fs

    # ------------------------------------------------------------ textures as numpy images, bottom row first
    def grid(self):
        """Sheet coordinates of every texel (x from the centre crease) and which side it is on: 1 front, -1 back."""
        u, v = np.meshgrid((np.arange(SIZE) + .5) / SIZE, (np.arange(SIZE) + .5) / SIZE)
        if self.h > self.w: face = np.where(u < .5, 1, -1); u = (u % .5) * 2
        else: face = np.where(v < .5, 1, -1); v = (v % .5) * 2
        return (u - .5) * self.w * face, v * self.h, face

    def textures(self, ob):
        done = super().textures(ob); px = {}
        for k, im in done.items(): a = np.empty(SIZE * SIZE * 4, np.float32); im.pixels.foreach_get(a); px[k] = a.reshape(SIZE, SIZE, 4)
        im = bpy.data.images["ao"]; a = np.empty(SIZE * SIZE * 4, np.float32); im.pixels.foreach_get(a); self.shade = blur(a.reshape(SIZE, SIZE, 4)[..., 0], 9); self.treat(px)
        for k, im in done.items(): im.pixels.foreach_set(px[k].ravel()); im.save()
        return done

    def treat(self, px): pass

    def swatch(self, px, color, rough, metal=0):
        """Paints a plain patch where nobody can see the sheet, for things that are not part of it. Returns its place."""
        m = 40; j, i = np.unravel_index(np.argmin(self.shade[m:-m, m:-m]), (SIZE - 2 * m,) * 2); j, i = j + m, i + m; s = np.s_[j - 16:j + 16, i - 16:i + 16]
        px["color"][s] = (*rgb(color), 1); px["pack"][s] = (0, rough, metal, 1); px["normal"][s] = (.5, .5, 1, 1); return (i / SIZE, j / SIZE)

    def finish(self):
        body = self.build(); mat = final_material(self.textures(body)); body.data.materials.clear(); body.data.materials.append(mat)
        if self.ribbon: self.tie(body)
        root = bpy.data.objects.new(self.name, None); bpy.context.scene.collection.objects.link(root); body.parent = root
        co = np.array([v.co for v in body.data.vertices]); print("SIZE", self.name, np.round(co.min(0), 2), np.round(co.max(0), 2)); save(self.name, root, tris(body))

    def tie(self, body):
        """Adds the ribbons: strips along a line of (point, direction of the width)."""
        vs, fs = [], []
        for line in self.ribbon:
            o = len(vs)
            for p, w in line: vs += [tuple(np.array(p) - np.array(w)), tuple(np.array(p) + np.array(w))]
            for i in range(len(line) - 1): a = o + i * 2; fs += [(a, a + 1, a + 3, a + 2)]
        n = len(vs); d = .004; vs += [(x, y, z - d) for x, y, z in vs]; fs += [tuple(i + n for i in f[::-1]) for f in fs]     # both sides, each with its own normals
        me = bpy.data.meshes.new("r"); me.from_pydata(vs, [], fs); me.uv_layers.new(name="UVMap").data.foreach_set("uv", np.tile(np.array(self.spot, np.float32), len(me.loops)))
        for p in me.polygons: p.use_smooth = True
        me.materials.append(body.data.materials[0]); ob = bpy.data.objects.new("r", me); bpy.context.scene.collection.objects.link(ob)
        bpy.ops.object.select_all(action="DESELECT"); ob.select_set(True); body.select_set(True); bpy.context.view_layer.objects.active = body; bpy.ops.object.join()


def star(x, y, r, turn=0, k=.45, n=5): return [(x + math.sin(turn + i * math.pi / n) * r * (1 if i % 2 == 0 else k), y + math.cos(turn + i * math.pi / n) * r * (1 if i % 2 == 0 else k)) for i in range(n * 2)]


# ---------------------------------------------------------------- newspaper
def newsflyer():
    """The front page of a paper that only reports from this house. Broad, blunt, tips turned down."""
    W, H = 27, 27; r = random.Random(12); ink, grey, red = "#2b2a2c", "#77726a", "#b5302a"; f, b = Page(W, H, "#d9d3c4"), Page(W, H, "#d3cdbe")
    def column(p, x, y1, y0, w):
        """Lines of print: words as dashes, a short line at the end of each paragraph."""
        y = y1; out = []
        while y > y0:
            end = x + w * (r.uniform(.3, .8) if r.random() < .16 else 1); u = x
            while u < end - .12: l = min(end - u, r.uniform(.16, .62)); out.append([(u, y), (u + l, y), (u + l, y + .13), (u, y + .13)]); u += l + .11
            y -= .30
        p.polys(out, grey)
    def photo(p, x, y, w, h, what):
        p.rect(x, y, w, h, "#e6e1d3"); p.dots(x, y, w, h, .2, lambda u, v: .55 + .5 * v + .25 * math.sin(u * 5), "#8f8a80"); cx, cy, s = x + w / 2, y + h * .42, w / 6
        if what == "car":
            p.poly([(cx + a * s, cy + c * s) for a, c in ((-2.5, -.5), (2.6, -.5), (2.5, .1), (1.2, .45), (.5, 1.1), (-.8, 1.1), (-1.5, .5), (-2.5, .4))], ink); p.poly([(cx + a * s, cy + c * s) for a, c in ((-.6, .5), (.9, .5), (.35, .9), (-.5, .9))], "#e6e1d3")
            for a in (-1.5, 1.5): p.disc(cx + a * s, cy - .5 * s, .62 * s, ink); p.disc(cx + a * s, cy - .5 * s, .26 * s, "#e6e1d3")
        else:   # the cat, asleep on the finish line
            p.disc(cx, cy, 2 * s, ink, sy=.6); p.disc(cx + 1.7 * s, cy + .7 * s, .85 * s, ink); p.line(spline([(cx - 1.8 * s, cy), (cx - 2.7 * s, cy + .6 * s), (cx - 2.2 * s, cy + 1.6 * s)], 6), .34 * s, ink)
            for a in (1.2, 2.2): p.poly([(cx + (a - .35) * s, cy + 1.2 * s), (cx + (a + .3) * s, cy + 1.2 * s), (cx + a * s, cy + 2 * s)], ink)
        p.line([(x, y), (x + w, y), (x + w, y + h), (x, y + h)], .07, ink, True)
    # Front: the back half of each wing, read from behind
    m = W / 2
    for x0, head, sub, what in ((3.2, ("BREAKFAST", "CHAOS!"), "Toast blocks track", "car"), (m + 2.9, ("CAT NAPS", "ON TRACK"), "Race held up again", "cat")):
        w = 7.4
        for i, t in enumerate(head): f.text(t, x0 + w / 2, 11.7 - i * 1.5, (1.06, 1.3)[len(t) < 9], ink, font=FAT)
        f.text(sub, x0 + w / 2, 8.75, .66, red, font=BOLD); f.line([(x0, 8.1), (x0 + w, 8.1)], .06, ink)
        photo(f, x0 + (2.5 if what == "cat" else 0), 3.3, 4.9, 4.4, what); column(f, x0 + (0 if what == "cat" else 5.3), 7.5, 3.2, 2.1)
        for i in range(3): column(f, x0 + i * 2.55, 2.7, .6, 2.2)
        column(f, .6 if what == "car" else W - 2.9, 12.4, .6, 2.2)
    f.rect(.9, 13.0, W - 1.8, .9, red); f.text("PRICE: ONE BISCUIT", 6.9, 13.45, .6, "#efe9da", font=BOLD); f.text("WEATHER: INDOORS", W - 6.9, 13.45, .6, "#efe9da", font=BOLD)
    f.text("HALLWAY HERALD", m, 17.4, 2.5, ink, font=FAT)
    for i in range(9): column(f, 1 + i * 2.8, 25.6, 19.6, 2.4)
    # Back: small ads and scores on the flaps, the masthead on the nose
    b.rect(.7, 19.2, W - 1.4, 4.4, ink); b.text("SPORT", 5.6, 21.4, 2.6, "#efe9da", font=FAT); b.text("SPORT", W - 5.6, 21.4, 2.6, "#efe9da", font=FAT)
    for i in range(9):
        x = .9 + i * 2.85
        if i % 3 == 1:
            for y, t in ((15.6, "LOST SOCK"), (10.4, "FOUND SOCK"), (5.2, "WANTED: GLUE")): b.line([(x, y), (x + 2.5, y), (x + 2.5, y + 2.8), (x, y + 2.8)], .06, ink, True); b.text(t.split()[0], x + 1.25, y + 1.9, .5, ink, font=BOLD); b.text(t.split()[-1], x + 1.25, y + .9, .62, red, font=BOLD)
        else: column(b, x, 18.4, .8, 2.4)
    for i in range(9): column(b, .9 + i * 2.85, 26.2, 24.2, 2.4)
    v = Sheet("newsflyer", 14, W, H, .158, f, b, "#dcd6c7"); v.fold((.2, H), (13.5, 15.2), (13, 26)); v.fold((0, 22.4), (14, 22.4), (.5, 25)); v.fold((3.6, 22.4), (13.5, 14.0), (12, 21), open=.05); v.fold((12.6, 0), (13.5, 1.3), (13.5, 0), open=.12, side=1)
    v.old = [((-13.5, 12.75), (13.5, 12.75), 1.0)]; v.keel, v.dihedral, v.camber, v.winglet, v.lift, v.worn, v.rows = (1.7, 2.7), 9, -3, (10.4, -46), -.2, 1.8, 9
    v.droop = lambda x, y: .10 * (max(0, .22 - y) / .22) ** 1.4 * min(1, abs(x) / .5) + .022 * math.sin(x * 2.3 + y * 6); return v


# ---------------------------------------------------------------- wrapping paper
class Wrapped(Sheet):
    TAPE = ((1, 7.6, 15.2, 1.9, 4.6, 8), (-1, 7.4, 4.2, 4.6, 1.9, -20))     # half, centre, size and turn, as it lies on the folded plane

    def treat(self, px):
        """Two bits of clear tape stuck over the edges of the flaps. They run on from one piece of the paper to the next."""
        x, y, face = self.grid(); grain = blur(np.random.default_rng(3).standard_normal(x.shape), 2, 9); grain /= grain.std(); x = x * 1.0; tape, edge = np.zeros(x.shape), np.zeros(x.shape)
        def over(X, Y, g): c = [(X - a[0]) * (b - a)[1] - (Y - a[1]) * (b - a)[0] for a, b in zip(g["p"], np.roll(g["p"], -1, 0))]; return np.all([q <= 1e-6 for q in c], 0) | np.all([q >= -1e-6 for q in c], 0)
        for side, fs in self.cover:
            for f in fs:
                A, b = f["A"], f["b"]; X, Y = A[0, 0] * x * side + A[0, 1] * y + b[0], A[1, 0] * x * side + A[1, 1] * y + b[1]; seen = (x * side > 0) & (face == f["up"]) & over(X, Y, f)
                for g in fs: seen &= ~((g["z"] > f["z"]) & over(X, Y, g))
                for half, cx, cy, w, h, turn in self.TAPE:
                    if half != side: continue
                    c, s = math.cos(math.radians(turn)), math.sin(math.radians(turn)); u, v = (X - cx) * c + (Y - cy) * s, -(X - cx) * s + (Y - cy) * c
                    if h > w: u, v, w, h = v, u, h, w
                    m = seen & (np.abs(u) < w / 2 - .12 * np.abs(((v * 5) % 2) - 1)) & (np.abs(v) < h / 2); tape = np.maximum(tape, m); edge = np.maximum(edge, m * np.clip(1 - np.abs(np.abs(v) - h / 2) / .09, 0, 1))
        m, e = tape[..., None], edge[..., None]; px["color"][..., :3] = (px["color"][..., :3] * (1 - .55 * m) + np.array([.95, .88, .68]) * .55 * m) * (1 - .22 * e)
        px["pack"][..., 1:2] = px["pack"][..., 1:2] * (1 - m) + (.14 + .05 * grain[..., None]) * m
        flat = 1 - (px["pack"][..., 1] < .3); px["pack"][..., 1] = np.where(flat > 0, np.clip(px["pack"][..., 1] - .32, .3, 1), px["pack"][..., 1])    # coated paper has a sheen
        self.spot = self.swatch(px, "#ffcf3a", .3)


def giftwrap():
    """Wrapping paper from a birthday: a blunt diamond, folded in at both ends, trailing two curls of ribbon."""
    W, H = 28, 26; r = random.Random(17); red, dark, cream, sun, teal, blue = "#ee3a2f", "#b9212a", "#fff3df", "#ffc83a", "#1fb5a6", "#2f6fd0"; f, b = Page(W, H, red), Page(W, H, "#f8f1e4")
    for j in range(8):          # balloons, presents and stars in a brick pattern
        for i in range(8):
            x, y = 1.3 + i * 3.7 + (j % 2) * 1.85, 1.5 + j * 3.45; k = (i + j * 3) % 4; t = r.uniform(-.25, .25)
            if k == 0:
                c = (sun, teal)[(i + j) % 2]; f.line(spline([(x, y - .9), (x + .25, y - 1.5), (x - .1, y - 2)], 5), .07, cream); f.disc(x, y + .1, 1.02, cream, sy=1.18); f.disc(x, y + .1, .9, c, sy=1.18); f.poly([(x - .2, y - 1.15), (x + .2, y - 1.15), (x, y - .85)], c); f.disc(x - .3, y + .5, .2, cream)
            elif k == 1: f.poly(star(x, y, 1.15, t), cream); f.poly(star(x, y, .8, t), sun)
            elif k == 2:
                q = lambda pts: [(x + u * math.cos(t) - v_ * math.sin(t), y + u * math.sin(t) + v_ * math.cos(t)) for u, v_ in pts]; c = (blue, cream)[(i + j) % 2]; d = sun if c == blue else teal
                f.poly(q([(-.85, -.85), (.85, -.85), (.85, .5), (-.85, .5)]), c); f.poly(q([(-1, .35), (1, .35), (1, .8), (-1, .8)]), c); f.poly(q([(-.17, -.85), (.17, -.85), (.17, .8), (-.17, .8)]), d); f.poly(q([(0, .8), (-.75, 1.4), (-.6, .8)]), d); f.poly(q([(0, .8), (.75, 1.4), (.6, .8)]), d)
            else: f.poly(star(x, y, .95, t, .8, 6), cream); f.disc(x, y, .42, teal)
            for _ in range(4): a = r.uniform(0, 6.3); u, v_ = x + 1.85 + math.cos(a) * .55, y + math.sin(a) * 1.1; f.line([(u, v_), (u + r.uniform(-.3, .3), v_ + r.uniform(-.3, .3))], .13, r.choice((cream, sun, teal, dark)))
    for i in range(-9, 10): b.poly([(i * 3.2 - 1, 0), (i * 3.2 + .6, 0), (i * 3.2 + .6 + H, H), (i * 3.2 - 1 + H, H)], sun)       # the other side is striped
    v = Wrapped("giftwrap", 19, W, H, .150, f, b, "#f8efe2")
    v.fold((3.2, H), (14, 15.5), (13, 25)); v.fold((0, 21.6), (14, 21.6), (1, 25)); v.fold((7.2, 0), (14, 6.6), (13, 1), open=.05)
    v.keel, v.dihedral, v.camber, v.winglet, v.lift, v.worn = (1.7, 2.3), 12, 5, (11.8, 28), -.2, .6; v.droop = lambda x, y: .014 * math.sin(x * 3 + y * 5) + .05 * max(0, .2 - y) / .2 * min(1, abs(x) / .4)
    def curl(side, turns, length, r0):
        out = []
        for t in np.linspace(0, 1, turns * 16 + 1): a = t * turns * 2 * math.pi; q = r0 * min(1, t * 5) * (1 - .35 * t); out.append(((side * (.05 + .34 * t) + math.sin(a) * q, -1.52 - t * length, .0 + (1 - math.cos(a)) * -q - .12 * t), (.012 * math.cos(a), .062, 0)))
        return out
    v.ribbon = [curl(1, 5, 1.0, .095), curl(-1, 4, .7, .085)]; return v


# ---------------------------------------------------------------- sheet music
def tuneglider():
    """A yellowed page of piano music, made up here. Swept wings, rolled at the front, with a pointed tail."""
    W, H = 30, 26.6; r = random.Random(29); ink = "#3b2c20"; f, b = Page(W, H, "#e6d3a3"), Page(W, H, "#e0cc9a")
    def clef(p, x, y, g):
        q = lambda pts: [(x + u * g, y + v_ * g) for u, v_ in pts]
        p.line(q(spline([(.1, -1.5), (-.45, -1.15), (-.3, -.45), (.4, -.25), (.95, -.95), (.5, -1.85), (-.45, -1.95), (-1.15, -1.1), (-.8, .1), (.1, 1.0), (.6, 2.0), (.4, 2.95), (0, 2.6), (-.1, 1.6), (.2, -.8), (.45, -2.6), (.1, -3.3), (-.4, -3.05)], 7)), .15, ink); p.disc(x - .35 * g, y - 2.9 * g, .32 * g, ink)
    def stave(p, y, x0, x1, gap=.46):
        for i in range(5): p.line([(x0, y + (i - 2) * gap), (x1, y + (i - 2) * gap)], .045, ink)
        clef(p, x0 + .9, y, gap); x, step = x0 + 2.4, 0
        while x < x1 - 1.6:
            n = r.choice((1, 2, 2, 4)); pts = []
            for _ in range(n): step = max(-4, min(5, step + r.choice((-2, -1, -1, 1, 1, 2)))); pts.append((x, y + step * gap / 2)); x += .98 if n > 1 else 1.25
            up = sum(q[1] for q in pts) / n < y; d = 1 if up else -1; top = (max if up else min)(q[1] for q in pts) + d * 1.5
            for u, v_ in pts: p.poly([(u + math.cos(t) * .31 * math.cos(.4) - math.sin(t) * .21 * math.sin(.4), v_ + math.cos(t) * .31 * math.sin(.4) + math.sin(t) * .21 * math.cos(.4)) for t in np.linspace(0, 2 * math.pi, 14)[:-1]], ink); p.line([(u + d * .27, v_), (u + d * .27, top)], .075, ink)
            if n > 1: p.line([(pts[0][0] + d * .27, top), (pts[-1][0] + d * .27, top)], .24, ink)
            if n == 4: p.line([(pts[0][0] + d * .27, top - d * .42), (pts[-1][0] + d * .27, top - d * .42)], .2, ink)
            if r.random() < .4 and x < x1 - 2: p.line([(x - .35, y - 2 * gap), (x - .35, y + 2 * gap)], .06, ink); x += .45
        p.line([(x1, y - 2 * gap), (x1, y + 2 * gap)], .16, ink); p.line([(x1 - .28, y - 2 * gap), (x1 - .28, y + 2 * gap)], .05, ink)
    m = W / 2
    for y in (2.2, 5.7, 9.2, 12.7, 16.2): stave(f, y, .8, m - 2.3); stave(f, y, m + 2.3, W - .8)
    f.text("Waltz for a Lost Sock", m, 24.6, 1.1, ink, font=BOLD); f.text("slowly, then under the sofa", m, 23.3, .6, ink, font=SIGN)
    stave(f, 20.4, .8, W - .8)
    for t, x, y in (("p", 4.4, 7.4), ("slower", 8.6, 10.9), ("ff", 24, 7.4), ("hum", 20, 10.9), ("2", 1, 18.3)): f.text(t, x, y, .62, "#8a2f26" if t in ("slower", "hum") else ink, font=BOLD)
    f.line(spline([(19, 14.3), (21, 14.8), (24, 14.6), (26, 14.2)], 6), .08, "#8a2f26"); f.line([(23.6 + math.cos(t) * 1.7, 7.6 + math.sin(t) * 1.7) for t in np.linspace(.4, 5.9, 40)], .16, "#cfae72")        # a pencilled bow, and where a cup stood
    b.rect(0, 18.6, W, 6, "#7d3b2c")
    for y in (19.3, 21.35): b.rect(0, y, W, .12, "#e3c67f")
    for x in (7, W - 7): b.text("PIANO FOR SMALL HANDS", x, 20.4, .72, "#eed9a4", 180, BOLD)       # turned, so that it can be read from behind once it is rolled over
    for y in (2, 5.4, 8.8, 12.2, 15.6): stave(b, y, .8, W - .8)
    v = Sheet("tuneglider", 31, W, H, .140, f, b, "#e8d6a8"); v.pieces = [[(0, 0), (3.2, 0), (15, 9.4), (15, H), (0, H)]]
    v.fold((9, H), (15, 22.4), (14.9, 26.4)); v.fold((0, 24.0), (15, 24.0), (2, 26)); v.fold((0, 21.5), (15, 21.5), (2, 23)); v.fold((0, 19.0), (15, 19.0), (2, 20.5), open=.04)
    v.old = [((-7.5, 0), (-7.5, H), .8), ((7.5, 0), (7.5, H), .8)]; v.keel, v.dihedral, v.camber, v.winglet, v.lift, v.worn, v.rows = (1.6, 2.2), 7, 10, (11.6, 16), -.18, 1.7, 9
    v.droop = lambda x, y: -.05 * max(0, abs(x) - .6) ** 1.4 * (1 - y) + .012 * math.sin(x * 3.4 + y * 4); return v


# ---------------------------------------------------------------- blueprint
def blueprint():
    """The plan of itself, white on blue. A long arrow with upright fins, the most exact folds of the lot."""
    W, H = 21, 29.7; f, b = Page(W, H, "#1f66c8"), Page(W, H, "#9fc3ee"); line, thin, m = "#f2f8ff", "#5a93df", W / 2
    for p, c, big in ((f, "#2f76d6", "#4b8be0"), (b, "#8db5e8", "#7aa6e0")):
        for i in range(1, 42): p.line([(i * .5, 0), (i * .5, H)], .03 if i % 4 else .06, c if i % 4 else big)
        for i in range(1, 60): p.line([(0, i * .5), (W, i * .5)], .03 if i % 4 else .06, c if i % 4 else big)
    def dim(p, a, z, t, off):
        """A measured line with arrowheads and its number."""
        a, z = Vector(a), Vector(z); d = (z - a).normalized(); n = Vector((-d.y, d.x)); p.line([a, z], .06, line)
        for q, s in ((a, 1), (z, -1)): p.poly([tuple(q), tuple(q + d * s * .5 + n * .17), tuple(q + d * s * .5 - n * .17)], line); p.line([q - n * .4, q + n * .4], .05, line)
        c = (a + z) / 2 + n * off; p.text(t, c.x, c.y, .62, line, turn=math.degrees(math.atan2(d.y, d.x)), font=BOLD)
    def plan(p, x, y, s, turn=0):
        co, si = math.cos(turn) * s, math.sin(turn) * s; q = lambda pts: [(x + u * co - v_ * si, y + u * si + v_ * co) for u, v_ in pts]
        p.line(q([(0, 5), (3.2, -3.4), (2.3, -4), (.35, -3.3), (0, -3.3), (-.35, -3.3), (-2.3, -4), (-3.2, -3.4)]), .13, line, True); p.line(q([(0, 5), (.35, -3.3)]), .07, line); p.line(q([(0, 5), (-.35, -3.3)]), .07, line); p.line(q([(0, 5), (1.9, -3.8)]), .05, line); p.line(q([(0, 5), (-1.9, -3.8)]), .05, line)
        for i in range(14): p.line(q([(0, 6 - i * .8), (0, 5.6 - i * .8)]), .05, line)
    # Front: one drawing on each wing
    plan(f, 5.35, 6.6, .78); dim(f, (2.85, 2.3), (7.85, 2.3), "21.0", .5); dim(f, (1.3, 2.6), (1.3, 10), "29.7", .5)
    x = 15.6
    f.line([(x - 2.3, 8.7), (x + 2.5, 9.4), (x + 2.5, 9.2), (x - 2.3, 7.6)], .13, line, True); f.line([(x - 2.3, 8.7), (x - 2.6, 9.7), (x - 1.7, 9.6), (x - 1.4, 8.85)], .11, line); f.line([(x - 2.3, 8.35), (x + 2.5, 9.25)], .05, line); dim(f, (x - 2.3, 6.9), (x + 2.5, 6.9), "SIDE", -.55)
    for t in (.5, 1.0, 1.5): f.line([(x - 2.2 + math.cos(a) * t, 3.4 + math.sin(a) * t) for a in np.linspace(0, math.pi / 2, 14)], .06, line)
    f.line([(x - .3, 3.4), (x - 2.2, 3.4), (x - 2.2, 5.3)], .1, line); f.text("85°", x + .1, 4.8, .7, line, font=BOLD); f.text("FOLD 4", x + 1.2, 3.75, .75, line, font=BOLD)
    for y, t in ((14.6, "NOSE"), (18.2, "KEEP SQUARE")): f.text(t, 4.4, y, .7, line, font=BOLD); f.text(t, W - 4.4, y, .7, line, font=BOLD); f.line([(1, y - .7), (W - 1, y - .7)], .05, line)
    f.line([(.45, .45), (W - .45, .45), (W - .45, H - .45), (.45, H - .45)], .12, line, True)
    # Back: the flaps are the pale side, with the title block along the nose
    dark = "#1b55a8"; b.line([(.45, .45), (W - .45, .45), (W - .45, H - .45), (.45, H - .45)], .12, dark, True)
    for k in (1, -1):       # written along the part of the flap that stays in sight
        for t, u, v_, size in (("SHEET 7", 2.75, 20.3, 1.05), ("PAPER PLANE", 3.6, 19.2, .6)): b.text(t, u if k > 0 else W - u, v_, size, dark, k * 54, FAT if size > 1 else BOLD)
    for i in range(5): b.line([(1, 3 + i * 2.8), (W - 1, 3 + i * 2.8)], .06, dark); b.text("ABCDE"[i], 1.6, 3.7 + i * 2.8, .8, dark, font=BOLD); b.text("ABCDE"[i], W - 1.6, 3.7 + i * 2.8, .8, dark, font=BOLD)
    v = Sheet("blueprint", 41, W, H, .133, f, b, "#dbe8f8"); v.pieces = [[(0, 1.9), (3.4, 1.2), (10.5, 0), (10.5, H), (0, H)]]
    v.fold((.15, H), (10.65, 19.2), (10, 29)); v.fold((1.1, H), (10.7, 9.6), (10, 22), open=.04)
    v.keel, v.dihedral, v.camber, v.winglet, v.lift, v.worn = (1.4, 2.4), 3, -1, (8.0, 76), -.22, .35; v.droop = lambda x, y: .006 * math.sin(y * 6 + x * 2); return v


# ---------------------------------------------------------------- swallow
def swallow():
    """Two pieces of patterned paper cut and folded into a bird: narrow swept wings and a long forked tail."""
    W, H = 30, 26; f, b = Page(W, H, "#6a4fd8"), Page(W, H, "#5a3fc4"); cream, gold, pink, deep = "#f4eefc", "#f0b93c", "#ff9ec4", "#4a34ad"; R = 1.5
    for j in range(36, -2, -1):          # waves, each row lying over the one behind
        for i in range(-1, 12):
            x, y = i * 2 * R + (j % 2) * R, j * R * .5
            if y > H + 2: continue
            for q, c in ((1, cream), (.92, "#5f45d0" if (i * 5 + j * 3) % 7 else gold), (.64, cream), (.57, "#8f7bff"), (.3, "#d9cffa")): f.disc(x, y - R * .3, R * q, c, 26)
    for x, y in [(3 + (i * 7.7) % 24, 2 + (i * 5.3) % 23) for i in range(15)]:          # blossoms
        for k in range(5): f.disc(x + math.cos(k * 1.257 + i) * .62, y + math.sin(k * 1.257 + i) * .62, .5, pink, 14)
        f.disc(x, y, .3, gold, 14)
    for i in range(18):
        for j in range(16): b.poly(star(1 + i * 1.7 + (j % 2) * .85, .8 + j * 1.7, .3, 0, .4, 4), gold)
    v = Sheet("swallow", 7, W, H, .137, f, b, "#efe9fc")
    v.pieces = [[(0, 16), (15, 1), (15, 5.4), (5.2, 21), (0, 26)], [(0, 9), (5.4, 0), (4.0, 10), (2.7, 16), (0, 20)]]
    v.fold((4.0, 21.0), (15.6, 2.6), (15, 12), open=.02, only=lambda q: q["piece"] == 0); v.fold((0, 23.4), (3, 23.4), (.2, 25), only=lambda q: q["piece"] == 0)
    v.keel, v.dihedral, v.camber, v.winglet, v.lift, v.worn, v.rows = (1.0, 1.5), 15, -16, (9.4, -10), -.12, .5, 13
    v.droop = lambda x, y: .10 * max(0, .3 - y) / .3 * min(1, abs(x) / .3) * (abs(x) < .8) + .008 * math.sin(x * 3 + y * 5); return v


# ---------------------------------------------------------------- chocolate foil
class Foil(Sheet):
    def treat(self, px):
        """Metal, crushed and smoothed out again: small flat facets that each catch the light their own way."""
        x, y, face = self.grid(); g = np.random.default_rng(8); X = x * face; tilt = np.zeros((SIZE, SIZE, 2)); line, glint = np.zeros((SIZE, SIZE)), np.zeros((SIZE, SIZE))
        for n, amt in ((150, .17), (900, .13)):
            for side in (1, -1):
                P = np.stack([g.uniform(-self.w / 2, self.w / 2, n), g.uniform(0, self.h, n)], 1); T = g.normal(0, amt, (n, 2)); L = g.normal(0, 1, n); idx = np.flatnonzero(face.ravel() == side)
                for part in np.array_split(idx, 40):
                    d = (X.ravel()[part, None] - P[:, 0]) ** 2 + (y.ravel()[part, None] - P[:, 1]) ** 2; o = np.argpartition(d, 1, 1)[:, :2]; e = np.sqrt(np.take_along_axis(d, o, 1)); near = o[np.arange(len(o)), e.argmin(1)]; e.sort(1)
                    tilt.reshape(-1, 2)[part] += T[near]; glint.ravel()[part] += L[near] * (.09 if n < 400 else .12); line.ravel()[part] = np.maximum(line.ravel()[part], np.exp(-((e[:, 1] - e[:, 0]) / (.05 if n > 400 else .09)) ** 2) * (.6 if n > 400 else 1))
        tilt = np.stack([blur(tilt[..., i], 1.5) for i in (0, 1)], -1); glint = blur(glint, 1.5); glint = np.where(glint < 0, glint * .75, glint); c = px["color"][..., :3]; brown = np.clip((.46 - c @ np.array([.3, .5, .2])) / .14, 0, 1)
        n = px["normal"][..., :3] * 2 - 1; n[..., 0] += tilt[..., 0] * (1 - .35 * brown); n[..., 1] += tilt[..., 1] * (1 - .35 * brown); n[..., 2] = np.maximum(n[..., 2], .3); px["normal"][..., :3] = n / np.linalg.norm(n, axis=-1, keepdims=True) * .5 + .5
        px["color"][..., :3] = np.clip(c * (1 + ((glint - .14 * line) * (1 - brown))[..., None] * np.array([.55, 1, 1.5])) + (np.clip(glint - .12, 0, .3) * 1.1 * (1 - brown))[..., None], 0, 1)      # some facets are always bright, so that it glitters in a dark room too
        px["pack"][..., 1] = np.clip(.17 + .13 * line + .16 * brown, .06, 1); px["pack"][..., 2] = .8 - .4 * brown


def goldfoil():
    """The wrapper of a very good chocolate: gold leaf with a dark printed band. Broad swept wings and tall fins."""
    W, H = 26, 28; f, b = Page(W, H, "#ffc044"), Page(W, H, "#ffc044"); m = W / 2; brown, gold = "#3b1c10", "#ffd36b"
    f.rect(2.7, 3.5, W - 5.4, 5.6, brown)
    for y in (3.8, 8.65): f.rect(2.7, y, W - 5.4, .18, gold)
    for x in (6.4, W - 6.4): f.text("BOBBIN", x, 7.25, 1.55, gold, font=FAT); f.text("& BEAN", x, 5.15, 1.2, gold, font=FAT)
    for p, y0 in ((f, 11.4), (b, 1.2)):          # stamped stars
        for j in range(12):
            for i in range(14): p.poly(star(1 + i * 1.9 + (j % 2) * .95, y0 + j * 1.9, .36, 0, .42), "#d9962a")
    b.rect(-1, 22.9, W + 2, 1.9, brown)
    for x in (4.3, W - 4.3): b.text("FINE COCOA", x, 23.85, .95, gold, font=BOLD)
    v = Foil("goldfoil", 51, W, H, .143, f, b, "#ffcf66"); v.pieces = [[(0, 3.6), (13, 0), (13, H), (0, H)]]
    v.fold((.15, H), (13.2, 15.0), (12, 27)); v.fold((1.5, H), (13.2, 9.0), (12, 22), open=.05)
    v.keel, v.dihedral, v.camber, v.winglet, v.lift, v.worn, v.rows = (1.5, 2.6), 8, 2, (10.6, 62), -.22, .9, 11
    v.droop = lambda x, y: .012 * math.sin(x * 5 + y * 9) + .010 * math.sin(x * 11 - y * 14); return v


VEHICLES = [newsflyer, giftwrap, tuneglider, blueprint, swallow, goldfoil]
FLYERS = {f.__name__ for f in VEHICLES}
