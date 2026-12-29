"""Measures the finished sounds, since numbers are the only way to check them without ears.

  python3 -I tools/sounds/check.py <scratch> [decoded]     decoded: folder of WAVs made back from the .m4a files

It also writes measured.json, from which test/audio.test.ts works out how much the finished engine mix pulses, and how loud each menu sound comes out.
"""
import sys, site, os, json; sys.path.append(site.getusersitepackages())
import numpy as np
D = sys.argv[1]; DEC = sys.argv[2] if len(sys.argv) > 2 else D; F = json.load(open(f'{D}/files.json')); np.seterr(all='ignore')
def wav(p):
    b = open(p, 'rb').read(); i = 12
    while i < len(b) - 8:
        k = b[i:i+4]; n = int.from_bytes(b[i+4:i+8], 'little')
        if k == b'fmt ': f = b[i+8:i+8+n]
        if k == b'data': return np.frombuffer(b[i+8:i+8+n//2*2], '<i2') / 32768., int.from_bytes(f[4:8], 'little')
        i += 8 + n + (n & 1)
def db(v): return 20*np.log10(v + 1e-9)
def loud(x, sr):
    f = np.fft.rfftfreq(len(x), 1/sr); g = 1/np.sqrt(1 + (60/np.maximum(f, 1))**4) * np.sqrt((1 + (f/1500)**2 * 2.5) / (1 + (f/1500)**2)); return np.fft.irfft(np.fft.rfft(x) * g, len(x))
def tone(x, sr):
    n = 16384; r = []
    for i in range(0, len(x)-n, n//4):
        s = np.abs(np.fft.rfft(x[i:i+n]*np.hanning(n))); f = np.fft.rfftfreq(n, 1/sr); s[f < 90] = 0; r.append(f[s.argmax()])
    return np.array(r)
def pulse(z, sr):
    """How deeply a loop's loudness swings at 1, 2, 3 ... 60 times a second: squared depth in each 1 Hz step, and its average power."""
    e = loud(z, sr)**2; f = np.fft.rfftfreq(len(e), 1/sr); E = np.fft.rfft(e); a = np.abs(E / E[0].real)**2 / 2; return e.mean(), [float(a[(f >= h-.5) & (f < h+.5)].sum()) for h in range(1, 61)]
seen = {}
print(f'{"file":13}{"sec":>6}{"loop":>7}{"peak dB":>8}{"rms dB":>7}{"loud":>6}{"centre Hz":>10}{"start ms":>9}  seam jump / usual step, level step dB, main tone (spread %)')
for k, v in F.items():
    x, sr = wav(f'{DEC}/{k}.wav'); s = np.abs(np.fft.rfft(x*np.hanning(len(x))))**2; f = np.fft.rfftfreq(len(x), 1/sr); y = loud(x, sr); w = int(.1*sr); o = np.pad(y, (0, max(0, w - len(y))))
    L = v.get('loop'); lv = db(np.sqrt((y**2).mean())) if L else max(db(np.sqrt((o[i:i+w]**2).mean())) for i in range(0, max(1, len(o)-w), w//4))
    line = f'{k:13}{len(x)/sr:6.2f}{L or 0:7.3f}{db(np.abs(x).max()):8.1f}{db(x.std()):7.1f}{lv:6.1f}{(s*f).sum()/s.sum():10.0f}{np.argmax(np.abs(x) > .02*np.abs(x).max())/sr*1000:9.1f}'
    if L:
        # Play it the way the game does: jump from .1 + L back to .1, and compare that step with ordinary ones nearby.
        a = int(.1*sr); n = int(round(L*sr)); z = x[a:a+n]; q = np.concatenate([z[-2000:], z[:2000]]); d = np.abs(np.diff(q)); e = lambda u: db(np.sqrt((u**2).mean())); t = tone(z, sr); m = np.median(t)
        near = t[np.abs(t/m-1) < .1]; line += f'  {d[1999]/np.percentile(d, 95):5.2f}x {e(q[2000:])-e(q[:2000]):+5.1f}  {m:5.0f} ({near.std()/m*100:.1f})'
        out = f'{D}/out/{k}.m4a'; seen[k] = dict(turn=L, bytes=os.path.getsize(out) if os.path.exists(out) else 0)
        if not k.startswith(('room', 'music')): p, a = pulse(z, sr); seen[k].update(power=float(f'{p:.4g}'), swing=[float(f'{v:.3g}') for v in a]); line += f'  swing 4-30 Hz {100*np.sqrt(sum(a[3:30])):4.1f}%'
    else: seen[k] = dict(loud=round(lv, 1), centre=round(float(np.exp((np.abs(np.fft.rfft(y))**2 * np.log(np.maximum(f, 20))).sum() / (np.abs(np.fft.rfft(y))**2).sum()))), sec=round(len(x)/sr, 3))
    print(line)
M = os.path.join(os.path.dirname(os.path.abspath(__file__)), 'measured.json'); json.dump({**json.load(open(M)), **seen}, open(M, 'w'), separators=(',', ':'))   # what was not measured now keeps its numbers
