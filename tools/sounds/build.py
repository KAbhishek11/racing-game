"""Cuts, levels and loops the recordings the game uses, then writes public/sounds and its CREDITS.md.

  python3 -I tools/sounds/build.py <downloads> <scratch> [new]  makes the WAVs, encode.sh and CREDITS.md; `new` encodes only what public/sounds lacks
  sh <scratch>/encode.sh                                         turns them into .m4a with macOS afconvert
  python3 -I tools/sounds/check.py <scratch>                     measures the results

<downloads>/fsd/<id>/<id>.wav holds the Freesound clips, <downloads>/fsdmeta/{dev,eval}.json their licences,
<downloads>/bsb_<id>/<id>.wav (with page.html) the BigSoundBank ones and <downloads>/m_<name>/m_<name>.wav the music.

Loops are stored with a little of themselves repeated at both ends. Any window one loop long inside the file is then
seamless, so the silence AAC encoders add at the start (which browsers trim differently) cannot open a gap.
"""
import sys, site; sys.path.append(site.getusersitepackages())
import html, json, os, re, numpy as np

SRC, OUT = sys.argv[1], sys.argv[2]; SR = 44100; PAD = .12
HERE = os.path.dirname(os.path.abspath(__file__)); DEST = os.path.join(HERE, '..', '..', 'public', 'sounds')
rng = np.random.default_rng(7)

def wav(p):
    b = open(p, 'rb').read(); i = 12
    while i < len(b) - 8:
        k = b[i:i+4]; n = int.from_bytes(b[i+4:i+8], 'little')
        if k == b'fmt ': f = b[i+8:i+8+n]
        if k == b'data': d = b[i+8:i+8+n]; break
        i += 8 + n + (n & 1)
    c, w, sr = f[2], f[14] // 8, int.from_bytes(f[4:8], 'little'); d = d[:len(d)//(w*c)*w*c]; assert w in (2, 3), p
    x = np.frombuffer(d, '<i2') / 32768. if w == 2 else (np.frombuffer(d, 'u1').reshape(-1, 3).astype('i4') @ np.array([1 << 8, 1 << 16, 1 << 24], 'i4')) / 2.**31
    x = x.reshape(-1, c).mean(1); return x - x.mean(), sr
def clip(i, a=0, n=None):
    """A number is a Freesound clip and a string a BigSoundBank one, which may need bringing to the common sample rate."""
    x, sr = wav(f'{SRC}/fsd/{i}/{i}.wav' if isinstance(i, int) else f'{SRC}/bsb_{i}/{i}.wav'); x = x[int(a*sr):None if n is None else int((a+n)*sr)]; return x if sr == SR else rate(x, sr/SR)

def save(p, x):
    d = (np.clip(x, -1, 1) * 32767).round().astype('<i2').tobytes(); h = lambda n: int(n).to_bytes(4, 'little')
    open(p, 'wb').write(b'RIFF' + h(36+len(d)) + b'WAVEfmt ' + h(16) + b'\1\0\1\0' + h(SR) + h(SR*2) + b'\2\0\x10\0data' + h(len(d)) + d)

# Filters are gentle zero-phase curves. On a loop they wrap round, which keeps the seam exact.
def shape(x, lo=0, hi=0, order=2, eq=(), wrap=False):
    n = len(x) if wrap else len(x) + SR // 4; f = np.fft.rfftfreq(n, 1/SR); g = np.ones_like(f)
    if lo: g /= np.sqrt(1 + (lo / np.maximum(f, 1)) ** (2*order))
    if hi: g /= np.sqrt(1 + (f / hi) ** (2*order))
    for hz, db, octv in eq: g *= 10 ** (db / 20 * np.exp(-.5 * (np.log2(np.maximum(f, 1) / hz) / octv) ** 2))
    return np.fft.irfft(np.fft.rfft(x, n) * g, n)[:len(x)]
def rate(x, r):
    """Resample: r > 1 is faster and higher. Oversampled first so the interpolation adds no hiss."""
    n = len(x); u = np.fft.irfft(np.fft.rfft(x if r <= 1 else shape(x, hi=.42*SR/r, order=8)), n*4) * 4; return np.interp(np.arange(0, n-1, r) * 4, np.arange(n*4), u)
def smooth(x, sec):
    n = int(sec*SR) | 1; w = np.hanning(n); m = 2 * (len(x) + n); y = np.pad(x, n//2, 'edge'); return np.fft.irfft(np.fft.rfft(y, m) * np.fft.rfft(w/w.sum(), m), m)[n-1:n-1+len(x)]
def level(x, sec=.3, limit=12):
    """Evens out slow changes in loudness, as if the car had kept a constant distance from the microphone."""
    e = np.sqrt(np.maximum(smooth(np.pad(x**2, SR//2, 'reflect'), sec)[SR//2:SR//2+len(x)], 1e-12)); t = np.median(e); return x * np.clip(t/e, 10**(-limit/20), 10**(limit/20))
def tame(x, crest=9., win=.012):
    """Turns down clicks that stand out of a steady sound, so loops do not reveal themselves by a repeating tick."""
    e = np.sqrt(np.maximum(smooth(x**2, win), 1e-14)); lim = np.sqrt((x**2).mean()) * 10**(crest/20) * .6; return x * smooth(np.minimum(1, lim/e), win)
def loop(x, sec, fade=.25):
    """Joins the end to the start where the two match best, with a crossfade that holds the loudness level."""
    F = int(fade*SR); want = int(sec*SR); lo = max(F, want - int(.08*SR)); hi = min(len(x) - F, want + int(.08*SR)); assert hi > lo, (len(x)/SR, sec)
    a = x[:F]; best = max(((float((a * x[k:k+F]).sum() / np.sqrt((a**2).sum() * (x[k:k+F]**2).sum() + 1e-12)), k) for k in range(lo, hi, 3)))
    c, L = max(0, best[0]), best[1]; t = np.linspace(0, 1, F); u, v = np.sin(t*np.pi/2), np.cos(t*np.pi/2); k = 1 / np.sqrt(1 + 2*u*v*c)
    y = x[:L].copy(); y[:F] = (x[:F]*u + x[L:L+F]*v) * k; return y
def ring(x, ir, wrap=True):
    """Rings a loop through a recorded tap on an object, so the rolling takes on that object's own resonance."""
    n = len(x); h = np.zeros(n); m = min(n, len(ir)); h[:m] = ir[:m]; h /= np.sqrt((h**2).sum()); return np.fft.irfft(np.fft.rfft(x) * np.fft.rfft(h), n)

def plain(x, over=1.6):
    """Takes any whistling tones out of a loop of rushing air, leaving only the air."""
    X = np.fft.rfft(x); a = np.abs(X); w = int(150*len(x)/SR); sm = np.exp(smooth(np.log(a + 1e-9), w/SR)) * over; return np.fft.irfft(X * np.minimum(1, sm / (a + 1e-12)), len(x))
def loud(x):
    """Loudness in dB, weighted roughly as ears do (ITU K-weighting shape), over the busiest 100 ms or the whole loop."""
    n = len(x) + SR//2; f = np.fft.rfftfreq(n, 1/SR); g = 1/np.sqrt(1 + (60/np.maximum(f, 1))**4) * np.sqrt((1 + (f/1500)**2 * 2.5) / (1 + (f/1500)**2)); return np.fft.irfft(np.fft.rfft(x, n) * g, n)[:len(x)]
def lufs(x, short=False):
    y = loud(x)**2; w = int(.1*SR); return 10*np.log10((max(y[i:i+w].mean() for i in range(0, max(1, len(y)-w), w//4)) if short and len(y) > w else y.sum() / max(len(y), w)) + 1e-12)
def soft(x, top=.84):
    """Rounds off peaks rather than letting them clip."""
    a = np.abs(x); k = top*.7; return np.where(a > k, np.sign(x) * (k + (top-k) * np.tanh((a-k) / (top-k))), x)

# A hum with an engine's throb in it sounds like rotor blades. These hold it to one note and take the throb out.
def even(x, sec=.04):
    """Flattens a loop's loudness all the way down to flutters of 1/sec a second: no chopping left, only the tone."""
    n = int(sec*SR); y = np.concatenate([x[-SR:], x, x[:SR]]); e = np.sqrt(smooth(loud(y)**2, sec*2)[SR:-SR] + 1e-12); return x * np.median(e) / e
def pitch(x, lo, hi, parts=(2, 3, 4, 5), n=int(.35*SR)):
    """The note of a hum through time: whichever candidate has the most sound on its overtones."""
    c = np.arange(lo, hi, .1); f = np.arange(n*4+1)*SR/n/8; at = range(0, len(x)-n, n//3); return np.array([i+n/2 for i in at]), np.array([c[np.argmax(sum(np.interp(c*h, f, np.abs(np.fft.rfft(x[i:i+n]*np.hanning(n), n*8))) for h in parts))] for i in at])
def hold(x, lo, hi, note, deg=3, **k):
    """Plays a hum back at a gently varying speed so that it stays on one note."""
    t, f = pitch(x, lo, hi, **k); r = np.polyval(np.polyfit(t/len(x), f, deg), np.arange(len(x))/len(x)) / note; pos = np.cumsum(r); m = int(pos[-1]); return np.interp(np.interp(np.arange(m), pos, np.arange(len(x))), np.arange(len(x)), x)
def comb(x, note, width, floor=0.):
    """Keeps a hum's own overtones and drops what lies between them, which is where a propeller's throb lives."""
    n = len(x) + SR; f = np.fft.rfftfreq(n, 1/SR); d = np.abs((f/note + .5) % 1 - .5) * note; return np.fft.irfft(np.fft.rfft(x, n) * (floor + (1-floor) * np.exp(-.5*(d/width)**2)), n)[:len(x)]

FILES = {}
def put(name, x, ids, how, target, L=None, kbps=64):
    """One-shots are levelled on their busiest 100 ms, loops on their average."""
    x = x * 10**((target - lufs(x, L is None)) / 20)
    if L is None: x = soft(x); FILES[name] = dict(ids=ids, how=how, kbps=kbps)
    else:
        n = int(PAD*SR); pk = np.abs(x).max(); x = x * min(1, .8/pk); FILES[name] = dict(ids=ids, how=how, kbps=kbps, loop=round(len(x)/SR, 6)); x = np.concatenate([x[-n:], x, x[:n], x[n:n+2048]])
    save(f'{OUT}/{name}.wav', x)
put_loop = lambda name, x, ids, how, target=-26, kbps=72: put(name, x, ids, how, target, True, kbps)
def shot(x, dur, at=None, fade=.35, lead=.002):
    """Starts just before the first sound and fades out naturally."""
    if at is None: at = int(np.argmax(np.abs(x) > np.abs(x).max()*.08)) / SR - lead
    a = max(0, int(at*SR)); y = x[a:a+int(dur*SR)].copy(); n = min(int(lead*SR)+1, len(y)); y[:n] *= np.linspace(0, 1, n); m = int(len(y)*fade); y[-m:] *= np.cos(np.linspace(0, np.pi/2, m))**2; return y
def mix(*parts):
    """(sound, gain, start time) laid on top of one another."""
    n = max(len(x) + int(t*SR) for x, _, t in parts); y = np.zeros(n)
    for x, g, t in parts: i = int(t*SR); y[i:i+len(x)] += x / (np.abs(x).max() + 1e-9) * g
    return y
def swell(x, up, down): n = len(x); t = np.arange(n)/SR; return x * np.minimum(1, t/up)**1.5 * np.where(t < up, 1, np.exp(-np.maximum(0, t-up)/down)) * np.clip((n/SR - t)/.08, 0, 1)

def fit(x, sec, fade=.8): # a crossfaded loop of exactly this length
    n = int(sec*SR); F = int(fade*SR); y = x[:n].copy(); t = np.linspace(0, np.pi/2, F); y[:F] = x[:F]*np.sin(t) + x[n:n+F]*np.cos(t); return y

# ---- Motors -------------------------------------------------------------------------------------------------------
put_loop('motor_low', shape(tame(loop(level(clip(195063, 1.95, 1.75)), 1.3)), 140, 3000, 1, wrap=True), [195063], 'steady part looped, softened above 3 kHz')
put_loop('motor_high', shape(tame(loop(level(clip(417983, .1, 6.0), .2), 5.2)), 220, 4200, 1, wrap=True), [417983], 'levelled, looped, softened above 4 kHz')
put_loop('wheels_spin', shape(tame(loop(level(clip(16031, .05, 2.7)), 2.2)), 180, 6500, 1, wrap=True), [16031], 'levelled and looped')
# The plane is a propeller aircraft held on one note with only its overtones kept, a small motor tuned to the sixth of those
# overtones so the two never beat, and smooth air. The game plays the first two at the same speed as each other.
NOTE = 131; t = np.arange(int(8.4*SR))/SR; p = shape(clip(403316, 3, 8.4), 90, 6000)[:len(t)]; p = rate(np.interp(np.interp(t*SR, np.cumsum(np.exp(-.012*(t-4.2))), t*SR), t*SR, p), 1.6)
put_loop('prop', even(shape(tame(loop(comb(shape(hold(p, 122, 140, NOTE, 4), 150, 6000), NOTE, 5), 4.2, .4)), 170, 3800, 1, wrap=True)), [403316], 'held on one note, raised to 1.6x speed so it is the size of a model plane, engine throb between its overtones removed, evened out and looped')
put_loop('whir', even(shape(loop(level(hold(clip(56248, .3, 7.3), 700, 750, NOTE*6, 2, parts=(1, 2))), 3.1, .4), 500, 5000, 1, wrap=True)), [56248], "tuned to the plane's sixth overtone, evened out and looped")
put_loop('rush', even(plain(shape(loop(level(clip(31466, 2, 8)), 4.6, .6), 300, 7000, 1, wrap=True))), [31466], 'only the air kept, its tones removed, evened out and looped')
# The bike is a toy with a playing card clipped in its spokes: single flicks of a thing caught in a fan, raised to the size of a small card and set
# out evenly, eight to a turn of the wheel and 26 a second. Under them runs a tiny motor geared to that wheel, so the game can speed both up together.
CLICKS, TURNS = 8, 7; n = int(CLICKS*TURNS/26*SR); x = shape(clip(336379, 4.9, 3.2), 520, 5200, 3); e = smooth(x**2, .003); flicks = []
while len(flicks) < 30: # the thirty clearest, loudest first
    i = int(e.argmax()); e[max(0, i-1800):i+1800] = 0
    if 130 < i < len(x)-2100: s = shot(rate(x[i-130:i+2100], 1.45), .032, 0, .6, .001); flicks.append(s / np.sqrt((s**2).sum()))
hand = np.random.default_rng(5); order = np.concatenate([hand.permutation(30), hand.permutation(30)]); spoke = hand.normal(0, .9, CLICKS); taps = np.zeros(n) # no two spokes are quite alike
for j in range(CLICKS*TURNS): s = flicks[order[j]]; np.add.at(taps, (np.arange(len(s)) + int((j/(CLICKS*TURNS)*n/SR + hand.normal(0, .0011))*SR)) % n, s * 10**((spoke[j % CLICKS] + hand.normal(0, .7))/20))
tiny = even(shape(fit(rate(level(clip(262213, .4, 3.0), .1), 1.12), (n+.5)/SR, .3), 420, 2600, 1, wrap=True))
put_loop('buzz', shape(taps * 10**((-27 - lufs(taps))/20) + tiny * 10**((-28.5 - lufs(tiny))/20), 300, 3600, 1, eq=[(3400, -4, .4)], wrap=True), [336379, 262213], 'single flicks cut out, raised in pitch and set in an even row like a card in the spokes, over a small drill made lighter, then looped', kbps=64)
# The helicopter is a toy: the air from a small radio-controlled one's blades, with its own quick flutter brought out (that recording beats 26 times a
# second, a full-size machine 11), and the whine of a toy drill held on one note as the motor. Both are in one file, so motor and blades speed up together.
BEATS, TURN = 72, 144327; ph = np.arange(TURN)/TURN*BEATS; hand = np.random.default_rng(3); at = lambda x, db: x * 10**((db - lufs(x))/20)
wash = even(fit(level(shape(clip(416418, 1, 4.3), 320, 1900), .25), TURN/SR)); blow = shape(.1 + np.minimum(ph % 1/.24, 1)**1.5 * np.exp(-np.maximum(0, ph % 1-.24)/.24), 0, 260, 1, wrap=True) * smooth((1 - .16*(np.arange(BEATS+1) % 2) + .05*hand.normal(size=BEATS+1))[ph.astype(int)], .008)
toy = shape(clip(417983, .1, 1.7), 900, 6000); when, hum = pitch(toy, 480, 780, parts=(3, 4, 5, 6, 7), n=int(.04*SR)); pos = np.cumsum((np.interp(np.arange(len(toy)), when, hum)/500)**.88); toy = np.interp(np.arange(int(1.42*SR)), pos, toy); whine = np.tile(even(fit(rate(toy, .8), TURN/3/SR + 1e-6, .3)), 3)
put_loop('rotor', shape(at(wash*blow, -26) + at(whine*(.7 + .3*blow/blow.max()), -31.5), 280, 2600, 1, wrap=True), [416418, 417983], 'the blades of a real radio-controlled toy, city rumble removed, their flutter made clearer, 22 a second, with a toy drill held on one note as the motor', kbps=64)
flag = rate(level(clip('1632', 42, 7), .25), 1.4); put_loop('flutter', shape(tame(loop(flag, 3.4, .3), 8), 420, 6500, 1, eq=[(2200, 4, .8)], wrap=True), ['1632'], 'raised to 1.4x speed so the cloth is as light as paper, low flaps reduced, looped')
put_loop('rustle', shape(tame(loop(level(clip(426815, .1, 4.3)), 3.6, .4), 8), 700, 7000, 1, wrap=True), [426815], 'levelled, looped, handling rumble removed')
put_loop('wind', shape(loop(level(clip(180328, .1, 6.4), .6), 5.4, .6), 130, 0, wrap=True), [180328], 'levelled and looped')

# ---- Wheels on things ---------------------------------------------------------------------------------------------
def rolling(sec): # a real toy car on a wooden floor; the middle of each pass, evened out
    a = level(clip(420402, 1.5, 3.2), .15); b = level(clip(420403, 1.1, 2.6), .15); return {'far': tame(loop(a, sec), 8), 'near': tame(loop(b, min(sec, 2.2)), 8)}
R = rolling(2.7)
tap = lambda i, a, n: shot(clip(i, a), n, fade=.6)
put_loop('roll_table', shape(R['near'], 110, 5000, 1, eq=[(330, 3, .7)], wrap=True), [420403], 'steady middle of the pass, evened out and looped')
put_loop('roll_wood', shape(ring(R['far'], tap(406273, 0, .16)) , 90, 2600, 1, wrap=True), [420402, 406273], 'steady middle evened out and looped, given the ring of a real wooden hit')
put_loop('roll_track', shape(ring(R['near'], tap(217390, 0, .12)) * .8 / np.std(ring(R['near'], tap(217390, 0, .12))) + R['near'] * .5 / np.std(R['near']), 260, 7000, 1, eq=[(1250, 3, .5)], wrap=True), [420403, 217390], 'evened out and looped, given the ring of tapped plastic')
put_loop('roll_metal', shape(ring(R['far'], tap(33913, .12, .5)) * .8 / np.std(ring(R['far'], tap(33913, .12, .5))) + ring(R['far'], tap(164581, 0, .5)) * .45 / np.std(ring(R['far'], tap(164581, 0, .5))), 420, 8000, 1, wrap=True), [420402, 33913, 164581], 'evened out and looped, given the ring of a banged aluminium cookie sheet and a saucepan')
def rub(i, a, n, sec): return tame(loop(level(clip(i, a, n), .08, 14), sec), 7)
box = ring(R['far'], tap(215476, .68, .22)); put_loop('roll_card', shape(box/np.std(box) + .5*R['far']/np.std(R['far']), 170, 3600, 1, wrap=True), [420402, 215476], 'evened out and looped, given the hollow ring of a small cardboard box')
cloth = np.resize(rub(14186, .1, 1.9, 1.5), len(R['far'])); cloth = shape(cloth, 0, 1500, wrap=True); muff = shape(R['far'], 90, 620, 2, wrap=True)
put_loop('roll_soft', fit(np.tile(muff/np.std(muff) + .35*cloth/np.std(cloth), 2), 2.4, .25), [420402, 14186], 'evened out, looped and muffled, with a little real cloth rubbing')
b = rub(211246, .25, 1.4, 1.0); b = np.concatenate([b, rate(b, .9), b[::-1]])[:len(muff)]; dry = shape(ring(R['far'], tap(82383, .1, .1)), 140, 3000, 1, wrap=True)
put_loop('roll_paper', fit(np.tile(dry/np.std(dry) + .5*shape(b, 300, 4500, 1)/np.std(b), 2), 2.4, .25), [420402, 82383, 211246], 'evened out and looped, given the texture of a paper scrape, with a little stiff paper rubbing')
stone = tame(loop(level(clip(366083, 3.3, 2.6), .15, 14), 2.1), 7); near = np.resize(R['near'], len(stone))
put_loop('roll_stone', fit(np.tile(shape(stone/np.std(stone) + .4*near/np.std(near), 180, 7000, 1, eq=[(2600, 3, .7)], wrap=True), 2), 2.1, .3), [366083, 420403], 'a wind-up car on a tiled floor, evened out and looped, with a little of a heavier toy car')
fuzz = np.resize(rub(323496, .4, 1.6, 1.2), len(R['far'])); felt = shape(R['far'], 80, 430, 2, wrap=True)
put_loop('roll_felt', fit(np.tile(felt/np.std(felt) + .22*shape(fuzz, 500, 3200, 1, wrap=True)/np.std(fuzz), 2), 2.4, .25), [420402, 323496], 'evened out, looped and heavily muffled, with a thin hiss of fingernails on fabric')
put_loop('scrape', shape(tame(loop(level(clip(395923, 2.0, 2.6), .06, 14), 2.1), 7), 700, 5200, 1, wrap=True), [395923], 'steady part evened out, looped, rumble removed')
tyre = rate(level(clip('2368', .1, 1.85), .15), 1.25); put_loop('skid', shape(tame(loop(tyre, 1.2, .2), 9), 450, 4800, 1, wrap=True), ['2368'], 'steady part raised to 1.25x speed for smaller tyres, softened above 5 kHz, looped')

# ---- Knocks -------------------------------------------------------------------------------------------------------
H = -17
put('knock1', shape(shot(clip(398508, 1.1), .28), 180, 9000), [398508], 'one hit cut out', H-4)
put('knock2', shape(shot(clip(398508, 3.55), .28), 180, 9000), [398508], 'one hit cut out', H-3)
put('knock3', shape(shot(clip(398507), .45), 160, 8500), [398507], 'trimmed', H-1)
put('knock4', shape(shot(clip(398509), .45), 160, 8500), [398509], 'trimmed', H-1)
put('slam1', mix((shape(shot(clip(369103), .3, fade=.7), 130, 6000), .9, 0), (shot(clip(217390), .2), .5, .004)), [369103, 217390], 'shortened, layered with a plastic tap', H)
put('slam2', mix((shape(shot(clip(369092), .28, fade=.7), 130, 6000), .9, 0), (shot(clip(398508, 2.3), .25), .5, .006)), [369092, 398508], 'shortened, layered with a toy brick hit', H)
for i, s in enumerate((406273, 406272, 406278)): put(f'wood{i+1}', shape(shot(clip(s), .35), 70, 6000), [s], 'trimmed', H-2)
put('table', shape(shot(clip(427393), .4), 80, 6000), [427393], 'trimmed', H-2)
put('tray', shape(shot(clip(164581), .5), 160, 7000), [164581], 'trimmed', H-5)
put('card1', shape(shot(clip(215476, .66), .3), 80, 6500), [215476], 'one knock cut out', H-1)
put('card2', shape(shot(clip(215476, 4.75), .3), 80, 6500), [215476], 'one knock cut out', H-1)
put('paper', shape(shot(clip(82383, .1), .3, fade=.6), 250, 7000), [82383], 'trimmed', H-7)
put('cloth', shape(shot(clip(14186, 1.72), .3, fade=.6), 60, 1800), [14186], 'one movement cut out, softened', H-6)
put('joint1', shape(shot(clip(398508, 3.55), .06, fade=.7), 500, 6500), [398508], 'the first instant of one hit', H-6)
put('joint2', shape(shot(clip(217390), .06, fade=.7), 400, 6500), [217390], 'the first instant of the tap', H-6)
put('clatter', shape(shot(clip(398515), .75), 170, 8000), [398515], 'trimmed', H-2)

# ---- Movement -----------------------------------------------------------------------------------------------------
steam = level(clip(424971, 1, 10), .3)
def air(a, up, down, dur, r): return swell(shape(rate(steam[int(a*SR):int((a+dur*r+.1)*SR)], r), 350, 6500, 1), up, down)[:int(dur*SR)]
put('boost1', mix((air(0, .05, .28, .95, 1.0), .7, 0), (shape(rate(clip(395352), .7), 150, 4000), .8, 0)), [424971, 395352], 'steam burst shaped into a puff, over a slowed hand swing', H-1)
put('boost2', mix((air(3, .06, .25, .9, 1.12), .7, 0), (shape(rate(clip(395341), .75), 150, 4000), .8, 0)), [424971, 395341], 'steam burst shaped into a puff, over a slowed hand swing', H-1)
zipp = shape(rate(clip(262213, 5.05, .75), 1.15), 250, 5000, 1)
put('pad1', mix((shot(clip(418229, .55), .55), .8, 0), (swell(zipp, .06, .2), .3, .03), (air(5, .04, .16, .5, 1.3), .45, .02)), [418229, 262213, 424971], 'a sprung catch, a short burst of a small drill and a puff of steam', H-1)
put('pad2', mix((shot(clip(418229, .8), .35), .8, 0), (swell(rate(zipp, 1.12), .05, .18), .3, .02), (air(7, .03, .15, .45, 1.45), .45, .02)), [418229, 262213, 424971], 'a sprung catch, a short burst of a small drill and a puff of steam', H-1)
put('jump1', shape(rate(clip(388281), .62), 160, 4500), [388281], 'slowed to 62%', H-3)
put('jump2', shape(rate(clip(395353), .6), 160, 4500), [395353], 'slowed to 60%', H-3)
put('fall', shape(rate(swell(clip(393955, .02, .62), .12, .5), .72), 120, 4000), [393955], 'first swings only, slowed to 72%', H-4)
for i, a in enumerate((.1, 3.1, 7.4)): put(f'chirp{i+1}', shape(rate(shot(clip(190632, a), .3, fade=.6), .72), 400, 5200, 1), [190632], 'one squeak cut out, lowered to 72%', H-6)

# ---- Things on the track --------------------------------------------------------------------------------------------
def rise(x, up): n = int(up*SR); y = x.copy(); y[:n] *= np.linspace(0, 1, n)**1.5; return y
put('spring1', mix((shape(shot(clip('2278'), .85, .2, .5), 120, 7000), .8, 0), (shot(clip(398508, 3.55), .2), .5, 0)), ['2278', 398508], 'one twang, over a toy brick hit', H-1)
put('spring2', mix((shape(shot(rate(clip('2279'), 1.1), .8, .2, .5), 120, 7000), .8, 0), (shot(clip(398508, 1.1), .2), .5, 0)), ['2279', 398508], 'one twang raised a little, over a toy brick hit', H-1)
put('slip1', shape(shot(rise(clip(382658, 1.7, .75), .04), .7, 0, .5), 500, 7500, 1), [382658], 'one pass of dry hands cut out, for flour', H-3)
put('slip2', shape(shot(rise(clip(178021, 4.0, .85), .04), .8, 0, .5), 250, 6500, 1), [178021], 'one pass of soapy hands cut out, for milk', H-3)
put('stick1', mix((shape(shot(clip(148972, .1, .45), .42, 0, .5), 150, 6000), .8, 0), (shape(shot(rate(clip('0334', .05, .7), .85), .7, 0, .6), 80, 2500), .5, .02)), [148972, '0334'], 'a squelch over a slower, lower one', H-2)
put('stick2', mix((shape(shot(rate(clip('0334', .4, .6), .9), .6, 0, .5), 90, 4000), .8, 0), (shape(shot(clip(148972, .1, .45), .3, 0, .6), 400, 5000), .35, .05), (shape(shot(clip('0297', 1.55), .16), 700, 6000), .3, .3)), ['0334', 148972, '0297'], 'a squelch slowed a little, letting go with a tick of sticky tape', H-2)
put('crumbs1', mix((shape(shot(clip('2072', 1.0, .8), .6, 0, .5), 250, 8000), .8, 0), (shape(shot(clip(398774, .75, .35), .33, 0, .4), 300, 7000), .45, .05)), ['2072', 398774], 'a moment of pouring cereal, with crisps breaking', H-3)
put('crumbs2', mix((shape(shot(clip('2073', 1.05, .8), .6, 0, .5), 250, 8000), .8, 0), (shape(shot(clip(398764, .2, .4), .38, 0, .4), 300, 7000), .45, .04)), ['2073', 398764], 'a moment of pouring cereal, with crisps breaking', H-3)
put('gust1', swell(shape(clip(422859, 3.2, 1.5), 260, 5500, 2), .35, .45), [422859], 'shaped into one gust', H-3)
put('gust2', swell(shape(rate(clip('0152', 6, 2), 1.2), 160, 4200, 1)[:int(1.4*SR)], .3, .4), ['0152'], 'raised to 1.2x speed, shaped into one gust', H-3)

# ---- Notes and buttons --------------------------------------------------------------------------------------------
put('glock_low', shape(shot(clip(348883), 1.5, fade=.7), 300), [348883], 'trimmed', H-2)
put('bell', shape(shot(clip(168709), 1.7, fade=.7), 400, 9000), [168709], 'trimmed', H-4)
# A concert marimba, each bar recorded at its own pitch: F4, C5, G5 and F6, so that no note in the game is moved by more than a few steps.
for n, i, sec in (('f4', 373583, 1.5), ('c5', 373580, 1.3), ('g5', 373586, 1.1), ('f6', 373584, .8)): put(f'bar_{n}', shape(shot(clip(i), sec, fade=.8), 120, 6000, 1), [i], 'trimmed', H-2)
# ---- Interface: small wooden and plastic things on a wooden table, all with some body and little above 3 kHz.
WARM = dict(lo=110, hi=3600, order=1)
for i, (s, a) in enumerate(((104000, .665), (103999, .7), (104001, 5.61))): put(f'tap{i+1}', shape(shot(clip(s, a-.02), .13, fade=.7), **WARM), [s], 'one knock cut out, softened', H-3)
for i, (s, a) in enumerate(((104000, .655), (103999, .24), (103999, .46))): put(f'tick{i+1}', shape(shot(rate(clip(s, a, .2), 1.35), .055, fade=.75), 160, 4200, 1), [s], 'the first instant of one knock, raised to 1.35x speed', H-5)
for i, (a, b) in enumerate(((4.035, .665), (7.6, .7))): put(f'press{i+1}', mix((shape(shot(clip(202909, a, .13), .1, fade=.5), 150, 3400, 1, eq=[(2300, -5, .4)]), .8, 0), (shape(shot(clip((104000, 103999)[i], b-.02), .08, fade=.8), 110, 2600, 1), .62, .001)), [202909, (104000, 103999)[i]], 'a flat radio button going down, softened, over one light knock on wood', H-3)
put('let_go', mix((shape(shot(clip(202909, 4.18, .12), .1, fade=.5), 150, 3400, 1, eq=[(2300, -5, .4)]), .8, 0), (shape(shot(rate(clip(104001, 5.59, .2), 1.12), .07, fade=.8), 140, 2800, 1), .5, .001)), [202909, 104001], 'the same button coming up, softened, over one light knock on wood', H-3)
# Going back: the two notes that "go" plays, G5 up to C6, taken the other way, on the same two marimba bars.
put('step', mix((shape(shot(rate(clip(373584), 1047/1395), .085, fade=.6), 300, 4000, 1), .8, 0), (shape(shot(rate(clip(373586), 784/783), .125, fade=.75), 300, 4000, 1), .72, .06)), [373584, 373586], 'two bars, the higher one lowered to C6, each stopped short: one step down', H-4)
for i, a in enumerate((2.70, 3.745)): put(f'toy{i+1}', shape(shot(clip(271375, a, .3), (.09, .1)[i], fade=.6), 110, 4200, 1), [271375], 'one wooden toy knocking on another, cut out, softened', H-2)
put('drawer_out', shape(shot(rise(clip(364105, .42, .4), .1), .3, 0, .5), 100, 3600, 1), [364105], 'the last of the slide and the stop, softened', H-3)
put('drawer_in', shape(shot(clip(364105, 3.2, .3), .2, fade=.7), 100, 3600, 1), [364105], 'the drawer meeting its frame, softened', H-3)
put('thump', shape(shot(clip(403541, 4.28, .5), .3, fade=.7), 60, 3000, 1), [403541], 'a drawer pushed home, cut out', H)
put('latch1', shape(shot(clip(125343, 4.6, .16), .09, fade=.6), 150, 3800, 1), [125343], 'the latch lifting, cut out, softened', H-4)
put('latch2', shape(shot(clip(125343, 4.785, .3), .16, fade=.7), 130, 3800, 1), [125343], 'the latch dropping home, cut out, softened', H-2)
for i, a in enumerate((.72, .5)): put(f'dull{i+1}', shape(shot(clip(104002, a, .2), .15, fade=.7), 80, 2200, 1), [104002], 'one muffled knock cut out', H-3)
for i, a in enumerate((.05, .25)): put(f'bead{i+1}', shape(shot(clip(175415, a, .16), .1, fade=.75), 300, 4500, 1), [175415], 'one tap on a small plastic bottle cut out', H-4)

# ---- Rooms --------------------------------------------------------------------------------------------------------
norm = lambda x, db: x * 10**((db - lufs(x))/20)
S = 14; fridge = norm(shape(fit(level(clip(434344, .2, 15.4), .8), S), 55, 1500, 1, wrap=True), -46)
birds = norm(shape(fit(clip(398736, 3, 15.2), S), 1900, 5200, 2, wrap=True), -50); tick = clip(418896); assert len(tick) >= 1.9*SR
tt = np.pad(tick, (0, max(0, 2*SR - len(tick))))[:2*SR]; ticks = np.concatenate([tt * g for g in 1 + .12*(rng.random(S//2)-.5)]); ticks = shape(ticks, 300, 4200, 1, wrap=True); ticks = ticks / np.abs(ticks).max() * 10**(-29/20)
put_loop('room_kitchen', fridge + birds + ticks, [434344, 398736, 418896], 'old kitchen fridge, faint birds and a wall clock, filtered and mixed into one loop', -44, 48)
def spot(n, *parts):
    """Single sounds placed in a quiet loop: (sound, peak in dB, second)."""
    y = np.zeros(n)
    for x, g, t in parts: np.add.at(y, (np.arange(len(x)) + int(t*SR)) % n, x / np.abs(x).max() * 10**(g/20))
    return y
hush = lambda i, a, lo, hi, db, n=S, order=1: norm(shape(fit(level(clip(i, a, n+1.2), .8), n), lo, hi, order, wrap=True), db)
clock = clip(414469); e = smooth(shape(clock, 700)**2, .02)[::441]; e = e - e.mean(); ac = np.fft.irfft(np.abs(np.fft.rfft(e, 2*len(e)))**2); beat = (60 + np.argmax(ac[60:115])) / 100 # one tick and one tock
clock = shape(loop(level(clock, 2.), round(9.6/beat)*beat, .1), 350, 4500, 1, wrap=True); n = len(clock); clock *= 10**(-27/20) / np.abs(clock).max()
put_loop('room_cosy', clock + hush(387964, 5, 1700, 5200, -53, n/SR, 2) + hush(330265, 4, 70, 700, -52, n/SR), [414469, 387964, 330265], 'an old clock, very faint birds and still air, filtered and mixed into one loop', -45, 48)
creak = lambda a, n, r: shape(shot(rate(clip('0518', a, n), r), n/r-.02, 0, .5, .05), 320, 3000, 3)
put_loop('room_attic', hush(333509, 3, 180, 5500, -43) + spot(S*SR, (creak(1.0, .6, .7), -33, 4.1), (creak(5.0, .6, .62), -36, 10.6)), [333509, '0518'], 'rain on a roof, with two quiet floor creaks slowed down, filtered and mixed into one loop', -43, 48)
put_loop('room_garden', hush(397061, 3, 1100, 7500, -47, order=2) + hush(431895, 8, 700, 8000, -49, order=2) + hush('0152', 2, 150, 1200, -52), [397061, 431895, '0152'], 'a blackbird, an evening chorus and a light breeze, filtered and mixed into one loop', -45, 48)
put_loop('room_seaside', norm(shape(fit(clip('1446', 2, 17), S, 2.5), 90, 4500, 1, wrap=True), -43) + hush('2573', 1, 650, 4500, -51, order=2), ['1446', '2573'], 'small waves and gulls over a harbour, filtered and mixed into one loop', -43, 48)
put_loop('room_garage', norm(shape(fit(np.resize(loop(clip('2118'), len(clip('2118'))/SR-1, .5), 13*SR), 11), 60, 700, 1, wrap=True), -50) + hush(398736, 3, 1500, 3600, -55, 11, 2) + hush(330265, 4, 70, 1100, -47, 11) + spot(11*SR, *((shape(ring(shot(clip(398508, 1.1), .3), tap(33913, .12, .5), False), 250, 1500, 1), g, t) for g, t in ((-41, 3.3), (-44, 3.62), (-43, 8.9)))), ['2118', 398736, 330265, 398508, 33913], 'a humming light, still air, birds beyond a shut door and a few ticks of metal, filtered and mixed into one loop', -45, 48)
hall = lambda x: shape(np.concatenate([x, np.zeros(SR)]) + .5*np.roll(np.concatenate([x, np.zeros(SR)]), int(.11*SR)), 300, 1800, 1)
blip = mix(*[(rate(shot(clip(348883), .5), 2**(k/12)), .8, i*.13) for i, k in enumerate((0, 4, 7, 12))]); bell = shot(clip(171067), 1.1)
put_loop('room_games', norm(shape(fit(clip('2118', 0, None)[:15*SR] if len(clip('2118')) > 15*SR else np.resize(loop(clip('2118'), len(clip('2118'))/SR-1, .5), 16*SR), S), 60, 900, 1, wrap=True), -49) + hush(330265, 4, 70, 1400, -46) + spot(S*SR, (hall(blip), -37, 2.2), (hall(bell), -41, 6.4), (hall(rate(blip, 1.33)), -39, 10.9)), ['2118', 330265, 348883, 171067], 'a humming light, a fan, and a far-off pinball bell and glockenspiel notes, filtered and mixed into one loop', -44, 48)

# ---- Music --------------------------------------------------------------------------------------------------------
def tune(name, bpm, bars):
    np.seterr(all='ignore'); x = wav(f'{SRC}/m_{name}/m_{name}.wav')[0]; bar = 240/bpm*SR; n = int(round(bars*bar)); F = int(.03*SR); N = int(len(x)/bar) - bars; w = int(bar)
    def feat(i): s = np.abs(np.fft.rfft(x[i:i+w] * np.hanning(w)))[:6000]; return s / np.linalg.norm(s)
    # Leave from a bar that sounds like the one before the start, so the join falls where the tune repeats itself.
    q = max((float(feat(int(b*bar)) @ feat(min(int((b+bars)*bar), len(x)-w))) + (float(feat(int((b-1)*bar)) @ feat(int((b+bars-1)*bar))) if b else 0), b) for b in range(0, N, 4)); b = q[1]; i = int(b*bar)
    t = np.linspace(0, 1, F); y = x[i:i+n].copy(); y[-F:] = y[-F:]*np.cos(t*np.pi/2)**2 + x[max(0, i-F):i][-F:]*np.sin(t*np.pi/2)**2 if i >= F else y[-F:]; print(f'{name}: bars {b}-{b+bars}, match {q[0]:.3f}'); return shape(y, 45, 13000, wrap=True)
KART, CAMP = 'https://archive.org/details/komiku-incredible-kart-game', 'https://archive.org/details/komiku-animal-summer-music-camp'
for m, name, bpm, bars, title in (('kitchen', 'country', 150, 32, 'Country Circuit'), ('cosy', 'rock', 125, 24, "Rock'n Roll Circuit"), ('attic', 'flamenco', 130, 24, 'Flamenco Circuit'),
    ('garden', 'together', 120, 16, 'Together to play !'), ('seaside', 'city', 120, 16, 'Visiting the city with your kart'), ('games', 'boss', 370/3, 16, 'Boss Fight Circuit')):
    put_loop(f'music_{m}', tune(name, bpm, bars), [(title, 'Komiku', CAMP if name == 'together' else KART)], f'{bars} bars looped, mixed to mono', -20, 44)

# ---- Hand over ----------------------------------------------------------------------------------------------------
meta = json.load(open(f'{SRC}/fsdmeta/dev.json')); meta.update(json.load(open(f'{SRC}/fsdmeta/eval.json')))
with open(f'{OUT}/encode.sh', 'w') as f:
    f.write('set -e\ncd "$(dirname "$0")"\nmkdir -p out\n' + ''.join(f"afconvert -f m4af -d 'aac ' -b {v['kbps']*1000} -q 127 {k}.wav out/{k}.m4a\n" for k, v in FILES.items() if 'new' not in sys.argv[3:] or not os.path.exists(f'{DEST}/{k}.m4a')))
json.dump(FILES, open(f'{OUT}/files.json', 'w'), indent=1)
PLAIN = 'https://creativecommons.org/publicdomain/zero/1.0/'
rows, used = [], {}
for k, v in FILES.items():
    for i in v['ids']:
        if isinstance(i, tuple): t, a, u = i
        elif isinstance(i, str):
            page = open(f'{SRC}/bsb_{i}/page.html', errors='ignore').read(); text = re.sub(r'\s+', ' ', re.sub(r'<[^>]+>', ' ', page)); assert 'License CC0 (public domain)' in text, i
            t = html.unescape(re.search(r'<title>(.*?)</title>', page, re.S)[1]).split(' \u2014 ')[0]; a = re.search(r'Author : (.{3,40}?) Sound number', text)[1]; u = re.search(rf'https://bigsoundbank\.com/[a-z0-9-]+-s{i}\.html', page)[0]
        else: m = meta[str(i)]; assert 'publicdomain/zero' in m['license']; t, a, u = m['title'].strip(), m['uploader'], f'https://freesound.org/s/{i}/'
        rows.append(f"| {k}.m4a | {t.replace('|', '/')} | {a} | {u} | CC0 1.0 | {v['how']} |"); used[i] = a
open(os.path.join(DEST, 'CREDITS.md'), 'w').write(f"""# Sound credits

Every sound here is dedicated to the public domain under [CC0 1.0]({PLAIN}), so no credit is required. It is given gladly.

Sources with a freesound.org address are recordings from Freesound. They were downloaded from
[FSD50K](https://zenodo.org/records/4060432) (Fonseca, Favory, Pons, Font and Serra, 2020), the research collection
published by the Freesound team, through its [Hugging Face copy](https://huggingface.co/datasets/Fhrozen/FSD50k). The
title, author and licence of each clip are as recorded in that collection's metadata. Those with a bigsoundbank.com
address come from [BigSoundBank](https://bigsoundbank.com), whose page for each sound states CC0. The music is by Komiku,
from two albums their archive.org pages mark CC0.

Files were cut and mixed by `tools/sounds/build.py`. A file made from several recordings has one row for each.

| Our file | Original title | Author | Source | Licence | What was changed |
| --- | --- | --- | --- | --- | --- |
""" + '\n'.join(rows) + '\n')
print(len(FILES), 'files from', len(used), 'recordings')
