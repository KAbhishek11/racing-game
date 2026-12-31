"""Makes the sounds of the ice cream van and of the sky over the street: a chime of our own, a hatch, and two rooms.

  python3 -I tools/sounds/van.py <decoded> <scratch>       <decoded>: WAVs made back from public/sounds with `afconvert -f WAVE -d LEI16`
  sh <scratch>/encode.sh                                   turns the results into .m4a in <scratch>/out
  python3 -I tools/sounds/check.py <scratch> [decoded]     measures them and adds them to measured.json

Nothing here is recorded anew. The chime is worked out from scratch; fridge, sea, gulls and birds are the recordings the game already has.
Run it after build.py, which writes CREDITS.md anew.
"""
import sys, site; sys.path.append(site.getusersitepackages())
import os, json, numpy as np
HERE = os.path.dirname(os.path.abspath(__file__)); src = open(f'{HERE}/build.py').read(); exec(compile(src[:src.index('# ---- Motors')], 'build.py', 'exec'))   # its filters, loops and levels
S = 14; clip = lambda name: wav(f'{SRC}/{name}.wav')[0]; TAU = 2*np.pi
def turn(name, sec): x = clip(name); a = int(PAD*SR); return x[a:a+int(round(sec*SR))]   # exactly one turn of a loop that is already seamless
KEYS = {n: i for i, n in enumerate(('C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'))}
hz = lambda n: 440 * 2 ** ((KEYS[n[:-1]] + 12*int(n[-1]) - 57) / 12)

# ---- Instruments: each gives one note, about 1 at its peak ---------------------------------------------------------
def tine(f, sec=1.8, bright=1.):
    """A tuned steel tine under a hammer, as in a music box: a clear note, an octave that dies sooner, and a short knock of overtones."""
    t = np.arange(int(sec*SR))/SR; y = sum(a * np.sin(TAU*f*r*t + p) * np.exp(-t/d) for r, a, d, p in ((1, 1, .55, 0), (1.003, .35, .7, 1), (2.004, .32*bright, .28, .5), (3.01, .16*bright, .14, 2), (5.42, .16*bright, .05, 1), (6.27, .1*bright, .03, 0)) if f*r < 15000)
    y[:40] *= np.linspace(0, 1, 40); y[-400:] *= np.linspace(1, 0, 400); return y / 1.5
glass = lambda f: (lambda y: y / np.abs(y).max())(rate(clip('glock_low'), f/1576))
one = lambda name, r=1., hi=0, lo=0: (lambda y: y / np.abs(y).max())(shape(rate(clip(name), r), lo, hi))
def hall(x, sec, wet, lo=250, hi=3800, wrap=True, seed=3):
    """The space around it. On a loop the tail runs on into the beginning."""
    n = len(x) if wrap else len(x) + int(sec*SR); m = int(sec*SR); r = np.random.default_rng(seed).normal(size=m) * np.exp(-np.arange(m)/m*6); r[:int(.012*SR)] = 0; ir = np.zeros(n); ir[:m] = shape(r, lo, hi)[:m]; ir /= np.sqrt((ir**2).sum()); y = np.zeros(n); y[:len(x)] = x
    return y + wet * np.fft.irfft(np.fft.rfft(y) * np.fft.rfft(ir), n)


# ---- The chime ------------------------------------------------------------------------------------------------------
# In 6/8, 116 to the minute. The last chord lands 4.137 s in, with the van's sign; the game lets it start slow, like a spring motor.
E8 = 4.137 / 24; TUNE = 'G5 0 2,A5 2 1,E5 3 3,F5 6 2,G5 8 1,D5 9 3,E5 12 1,F5 13 1,G5 14 1,C6 15 2,B5 17 1,A5 18 1,F5 19 1,D5 20 1,G5 21 2,B5 23 1'; UNDER = 'C4 0,G4 3,B3 6,G4 9,C4 12,E4 15,F4 18,G4 21'
def horn(y): y = np.tanh(shape(y, 330, 4300, 2, eq=((1500, 4, .7),)) * 2.2) / 2.2; return y + .16*np.roll(y, int(.17*SR)) + .08*np.roll(shape(y, 0, 2200), int(.33*SR))   # a small horn on the roof, and the houses across the road
def chime(end=True):
    p = [(tine(hz(n), 1.6), .9 if int(at) % 3 == 0 else .72, int(at)*E8) for n, at, _ in (q.split() for q in TUNE.split(','))] + [(tine(hz(q.split()[0]), 1.2, .6), .4, int(q.split()[1])*E8) for q in UNDER.split(',')]
    return p + [(tine(hz(n), 2.6), v, 4.137 + i*.028) for i, (n, v) in enumerate((('C4', .5), ('G4', .5), ('C5', .7), ('E5', .75), ('G5', .8), ('C6', .95)))] + [(tine(hz('E6'), 1.6), .22, 4.137 + 3*E8), (tine(hz('G6'), 1.6), .16, 4.137 + 6*E8)]
def laid(parts, sec):
    y = np.zeros(int(sec*SR)); r = np.random.default_rng(5)
    for x, v, t in parts: i = int((t + r.uniform(0, .005))*SR); x = x[:len(y)-i]; y[i:i+len(x)] += x*v*r.uniform(.92, 1.05)
    return y
def wow(x, depth=.0022): t = np.arange(len(x)); return np.interp(t + depth*SR/TAU/1.7*np.sin(TAU*1.7*t/SR), t, x)   # an old motor never turns quite evenly
end = lambda y, m: np.concatenate([y[:-int(m*SR)], y[-int(m*SR):] * np.cos(np.linspace(0, np.pi/2, int(m*SR)))**2])
put('van_chime', end(horn(wow(laid(chime(), 6.8))), 1.6), [], 'a music-box chime of our own, worked out from scratch and played through a small horn', -19, kbps=56)
far = [p for p in chime() if p[2] < 11.5*E8] + [(tine(hz('C5'), 1.6), .6, 12*E8), (tine(hz('E5'), 1.6), .4, 12*E8 + .02)]
put('van_far', end(hall(shape(horn(wow(laid(far, 3))), 180, 850, 2), .6, .9, 150, 900, False), 1.1), [], 'its first bars as they come through a wall', -23, kbps=40)

# The hatch: a catch, a stay that creaks as it is pushed up, and the click with which it holds.
def creak(sec, a, b):
    r = np.random.default_rng(4); t = 0; y = np.zeros(int((sec+.1)*SR)); m = np.arange(int(.03*SR))/SR; tap = sum(g * np.sin(TAU*f*m) * np.exp(-m/d) for f, g, d in ((540, 1, .006), (930, .8, .005), (1610, .5, .003), (2450, .25, .002)))
    while t < sec: k = t/sec; i = int(t*SR); y[i:i+len(tap)] += tap * (.35 + .65*abs(np.sin(TAU*1.6*k + .6))) * np.sin(np.pi*min(1, k*1.02 + .02))**.5 * r.uniform(.5, 1); t += 1/(a + (b-a)*k**1.5) * r.uniform(.82, 1.2)
    return y
hatch = mix((one('latch1', .8), .5, 0), (one('drawer_out', .5, 1800, 120), .42, .1), (creak(.7, 46, 105), .3, .14), (one('latch2', .85), .75, .9), (one('thump', 1.15), .55, .905), (one('slam1', 1.2, 2600), .22, .907), (one('tick2', .8), .16, 1.02))
put('hatch', shape(hatch, 70, 7000), ['latch1', 'drawer_out', 'latch2', 'thump', 'slam1', 'tick2'], 'a catch, a drawer slowed to half speed and a worked-out creak, mixed into a hatch going up', -18.5, kbps=56)

# ---- Rooms ----------------------------------------------------------------------------------------------------------
part = lambda x, db, lo=0, hi=0, order=2: (lambda y: y * 10**((db - lufs(y))/20))(shape(x, lo, hi, order, wrap=True)); N = S*SR
def dots(*parts): # single sounds in a quiet loop: (sound, peak in dB, second)
    y = np.zeros(N)
    for x, g, t in parts: np.add.at(y, (np.arange(len(x)) + int(t*SR)) % N, x / np.abs(x).max() * 10**(g/20))
    return y
sea, kitchen, garden = turn('room_seaside', S), turn('room_kitchen', S), turn('room_garden', S)
put_loop('room_van', part(kitchen, -45, 50, 620) + part(sea, -52, 200, 1500, 1) + dots((shape(one('bell', .62), 300, 2600), -46, 2.9), (shape(one('step', .8), 200, 1800), -40, 6.35), (shape(one('step', .72), 200, 1800), -44, 6.6), (shape(one('bell', .74), 300, 2600), -49, 11.2)), ['room_kitchen', 'room_seaside', 'bell', 'step'], 'the hum of the fridge, with the sea outside the hatch and a glass or a lid now and then, filtered and mixed into one loop', -44, 44)
t = np.arange(N)/N; blow = lambda *w: np.exp(sum(a*np.sin(TAU*(k*t + p)) for k, a, p in w)); w = np.resize(turn('wind', 5.32027), 20*SR)
put_loop('room_sky', part(fit(rate(w, .8), S, 1.5) * blow((1, .5, .1), (3, .35, .6), (5, .2, .3)), -45, 160, 1500, 1) + part(fit(rate(w, 1.25), S, 1.5) * blow((2, .5, .8), (3, .4, .2)), -51, 700, 4200, 1) + part(sea, -48, 90, 800, 1) + part(np.roll(sea, 5*SR), -49, 900, 4200) + part(garden, -55, 1300, 5000), ['wind', 'room_seaside', 'room_garden'], 'wind in gusts, with gulls, the sea and the birds of the gardens far below, filtered and mixed into one loop', -43, 48)

# ---- Hand over ------------------------------------------------------------------------------------------------------
open(f'{OUT}/encode.sh', 'w').write('set -e\ncd "$(dirname "$0")"\nmkdir -p out\n' + ''.join(f"afconvert -f m4af -d 'aac ' -b {v['kbps']*1000} -q 127 {k}.wav out/{k}.m4a\n" for k, v in FILES.items())); json.dump(FILES, open(f'{OUT}/files.json', 'w'), indent=1)
credits = open(f'{DEST}/CREDITS.md').read().rstrip('\n').split('\n'); rows = [r for r in credits if not any(r.startswith(f'| {k}.m4a |') for k in FILES)]; own = lambda f: [r.split(' | ')[1:5] for r in rows if r.startswith(f'| {f}.m4a |')]
for k, v in FILES.items():
    if not v['ids']: rows.append(f"| {k}.m4a | Made for this game | House Rush | tools/sounds/van.py | own work | {v['how']} |")
    for r in dict.fromkeys(tuple(r) for f in v['ids'] for r in own(f)): rows.append(f"| {k}.m4a | {' | '.join(r)} | {v['how']} |")
open(f'{DEST}/CREDITS.md', 'w').write('\n'.join(rows) + '\n'); print(len(FILES), 'files')
