"""Cuts the songs the game plays into loops: one for each kind of vehicle and one for the menus.

  python3 -I tools/sounds/songs.py <songs> <scratch>   makes the WAVs, encode.sh and files.json, and writes the songs' rows in CREDITS.md (run it after build.py, which writes that file anew); then sh <scratch>/encode.sh, check.py, and copy <scratch>/out/*.m4a to public/sounds

<songs>/<name>.wav are the songs as downloaded, turned into 44.1 kHz WAVs with macOS afconvert. A loop leaves the song where it sounds
most like the place it goes back to, for some seconds before and after, so that the join falls where the tune repeats itself.
"""
import sys, site, os, json; sys.path.append(site.getusersitepackages())
import numpy as np
SRC, OUT = sys.argv[1], sys.argv[2]; SR = 44100; PAD = .12; HOP = 1024; HERE = os.path.dirname(os.path.abspath(__file__)); os.makedirs(OUT, exist_ok=True); np.seterr(all='ignore')
# The song, and the shortest and longest loop in seconds; or, for those in BARS, the two beats to go between: a peak and the part it can lead back to, or a song that is a loop as it comes.
SONGS = {'car': ('surf', 50, 85), 'bike': ('boogie', 50, 80), 'plane': ('adventure', 72.56, 139.541), 'paper': ('fireflies', 50, 85), 'copter': ('inspector', 50, 85), 'menu': ('funk', 0, 24*240/105)}

BARS = ('plane', 'menu')

def wav(p):
    b = open(p, 'rb').read(); i = 12
    while i < len(b) - 8:
        k = b[i:i+4]; n = int.from_bytes(b[i+4:i+8], 'little')
        if k == b'fmt ': f = b[i+8:i+8+n]
        if k == b'data': x = np.frombuffer(b[i+8:i+8+n//4*4], '<i2') / 32768.; break
        i += 8 + n + (n & 1)
    assert int.from_bytes(f[4:8], 'little') == SR; x = x.reshape(-1, f[2]); m = x.mean(1); print(f'  mono keeps {100 * m.std() / np.sqrt((x**2).mean()):.0f}% of the level', end=''); return m - m.mean()
def save(p, x):
    d = (np.clip(x, -1, 1) * 32767).round().astype('<i2').tobytes(); h = lambda n: int(n).to_bytes(4, 'little')
    open(p, 'wb').write(b'RIFF' + h(36+len(d)) + b'WAVEfmt ' + h(16) + b'\1\0\1\0' + h(SR) + h(SR*2) + b'\2\0\x10\0data' + h(len(d)) + d)
def loud(x):
    f = np.fft.rfftfreq(len(x), 1/SR); g = 1/np.sqrt(1 + (60/np.maximum(f, 1))**4) * np.sqrt((1 + (f/1500)**2 * 2.5) / (1 + (f/1500)**2)); return np.fft.irfft(np.fft.rfft(x) * g, len(x))
def trim(x, lo=40, hi=16000):
    f = np.fft.rfftfreq(len(x), 1/SR); return np.fft.irfft(np.fft.rfft(x) / np.sqrt(1 + (lo/np.maximum(f, 1e-3))**4) / np.sqrt(1 + (f/hi)**8), len(x))
def frames(x):
    """What is heard at each moment: how loud each of 72 half-tone steps is, compared with the moment's own average."""
    n = 4096; w = np.hanning(n); f = np.fft.rfftfreq(n, 1/SR); e = 80 * 2 ** (np.arange(73) / 9); band = np.clip(np.searchsorted(e, f) - 1, -1, 72); at = range(0, len(x) - n, HOP); r = np.empty((len(at), 72), np.float32)
    for k, i in enumerate(at): s = np.abs(np.fft.rfft(x[i:i+n] * w))**2; r[k] = np.log(np.bincount(band[(band >= 0) & (band < 72)], s[(band >= 0) & (band < 72)], 72) + 1e-3)
    r -= r.mean(1, keepdims=True); return r / (np.linalg.norm(r, axis=1, keepdims=True) + 1e-6)
def bars(x, a, b, ring=2.2):
    """From one beat to another. What the song goes on to do at the end rings out over the start, so nothing is cut short."""
    i, j, k = (int(round(t*SR)) for t in (a, b, ring)); y = x[i:j].copy(); f = int(.008*SR); r = x[j:j+k]; y[:f] *= np.linspace(0, 1, f) if i else 1; y[:len(r)] += r * np.linspace(1, 0, k)[:len(r)]; return y, a, 1., 1.
def enter(y):
    """Turns a loop so that it begins where a part of the tune comes in, rather than in the middle of a phrase."""
    e = loud(y)**2; h = 512; e = e[:len(e)//h*h].reshape(-1, h).mean(1); N = len(e); c = np.cumsum(np.r_[0, np.tile(e, 3)]); m = lambda a, b: (c[N+np.arange(N)+b] - c[N+np.arange(N)+a]) / (b-a); w = int(2.5*SR/h); k = int((np.log(m(0, w) / m(-w, 0)) + .5*np.log(m(0, 6) / (m(-6, 0) + 1e-9))).argmax()); return np.roll(y, -max(0, k*h - 300)), k*h/SR
def cut(x, lo, hi):
    v = frames(x); y = loud(x)**2; e = np.array([y[i*HOP:i*HOP+HOP].mean() for i in range(len(v))]); near = int(2.5*SR/HOP); body = np.median(e); best = []
    for L in range(int(lo*SR/HOP), min(len(v) - 2*near - 1, int(hi*SR/HOP))):
        s = (v[:-L] * v[L:]).sum(1); c = np.cumsum(np.r_[0, s]); m = (c[2*near:] - c[:-2*near]) / (2*near); E = np.cumsum(np.r_[0, e]); q = (E[2*near:] - E[:-2*near]) / (2*near); a, b = q[:len(m)], q[L:L+len(m)]
        m = m - .15 * np.abs(np.log(a / b)) - np.where(np.minimum(a, b) < body * .35, .3, 0); k = int(m.argmax()); best.append((float(m[k]), k + near, L))
    score, s, L = max(best); i, n = s*HOP, L*HOP; w = int(1.2*SR); a = x[i-w:i+w]; R = 2*HOP; seg = x[i+n-w-R:i+n+w+R]                                    # then to the sample
    N = 1 << int(np.ceil(np.log2(len(seg) + len(a)))); c = np.fft.irfft(np.fft.rfft(seg, N) * np.conj(np.fft.rfft(a, N)), N)[:2*R+1]; p = np.cumsum(np.r_[0, seg**2]); c = c / np.sqrt((p[len(a):len(a)+2*R+1] - p[:2*R+1]) * (a**2).sum()); d = int(c.argmax()); n += d - R; c = float(max(0, c[d]))
    F = int((.02 if c > .6 else .06)*SR); t = np.linspace(0, np.pi/2, F); u, z = np.sin(t), np.cos(t); y = x[i:i+n].copy(); y[-F:] = (y[-F:]*z + x[i-F:i]*u) / np.sqrt(1 + 2*u*z*c); return y, i/SR, score, c

FILES = {}
for kind in sys.argv[3:] or SONGS:
    name, *how = SONGS[kind]; print(kind, name, end=''); y, at, score, c = (bars if kind in BARS else cut)(wav(f'{SRC}/{name}.wav'), *how); y, turn = (y, 0) if kind in BARS else enter(y); y = np.real(trim(y)); y *= 10**((-20 - 10*np.log10((loud(y)**2).mean())) / 20); pk = np.abs(y).max(); k = .55
    y = np.where(np.abs(y) > k, np.sign(y) * (k + (.82-k) * np.tanh((np.abs(y)-k) / (.82-k))), y); n = int(PAD*SR); print(f'; from {at:.2f} s, {len(y)/SR:.3f} s long, sounds alike {score:.3f}, same wave {c:.2f}, peak {pk:.2f}, begins {turn:.1f} s in; loudness each 5 s', [round(10*np.log10((loud(y)[i:i+5*SR]**2).mean())) for i in range(0, len(y)-5*SR, 5*SR)])
    FILES[f'music_{kind}'] = dict(kbps=64, loop=round(len(y)/SR, 6)); save(f'{OUT}/music_{kind}.wav', np.concatenate([y[-n:], y, y[:n], y[n:n+2048]]))
json.dump(FILES, open(f'{OUT}/files.json', 'w'), indent=1)
open(f'{OUT}/encode.sh', 'w').write('set -e\ncd "$(dirname "$0")"\nmkdir -p out\n' + ''.join(f"afconvert -f m4af -d 'aac ' -b {v['kbps']*1000} -q 127 {k}.wav out/{k}.m4a\n" for k, v in FILES.items()))

# Their licence asks for this. The settings screen names him too.
CREDITS = os.path.join(HERE, '..', '..', 'public', 'sounds', 'CREDITS.md'); ISRC = {'surf': ('Surf Shimmy', 'USUAN1700018'), 'boogie': ('Boogie Party', 'USUAN2200002'), 'adventure': ('Call to Adventure', 'USUAN1300022'), 'fireflies': ('Fireflies and Stardust', 'USUAN1600061'), 'inspector': ('Surf Inspector', 'USUAN1100497'), 'funk': ('Funk Game Loop', 'USUAN1100839')}
rows = [r for r in open(CREDITS).read().rstrip('\n').split('\n') if not any(r.startswith(f'| {k}.m4a |') for k in FILES)]
for k in FILES: t, code = ISRC[SONGS[k[6:]][0]]; rows.append(f'| {k}.m4a | {t} | Kevin MacLeod | https://incompetech.com/music/royalty-free/index.html?isrc={code} | CC-BY 4.0, https://creativecommons.org/licenses/by/4.0/ | {FILES[k]["loop"]:.0f} seconds of it looped, mixed to mono |')
open(CREDITS, 'w').write('\n'.join(rows) + '\n')
