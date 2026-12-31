# Score + foley for the Travel Passport reveal, synthesised (numpy + scipy). Timing comes from passport_reveal.py so picture and sound share one clock.
# Key of B minor opening to D major at the wordmark. 96 BPM grid anchored on the cover reveal (T_S1). Usage: python scripts/passport_audio.py out.wav [gain]
import sys, wave, math
import numpy as np
from scipy import signal
import passport_reveal as V

SR = 44100; N = int(V.DUR * SR); rng = np.random.RandomState(21)
dry = np.zeros((N, 2), np.float32); room = np.zeros((N, 2), np.float32); hall = np.zeros((N, 2), np.float32)
BEAT = 60 / 96; BAR = 4 * BEAT; B0 = V.T_S1
T = lambda n: np.arange(int(n * SR)) / SR

def put(buf, x, t, g=1.0, pan=0.0):
    i = int(t * SR)
    if i < 0 or i >= N: return
    x = x[:N - i]; l = g * math.cos((pan + 1) * math.pi / 4); r = g * math.sin((pan + 1) * math.pi / 4)
    buf[i:i + len(x), 0] += x * l; buf[i:i + len(x), 1] += x * r
def send(x, t, g=1.0, pan=0.0, d=1.0, r=.0, h=.0):
    put(dry, x, t, g * d, pan)
    if r: put(room, x, t, g * r, pan)
    if h: put(hall, x, t, g * h, -pan)
def noise(n): return rng.uniform(-1, 1, int(n * SR)).astype(np.float32)
def sos(kind, f, o=2): return signal.butter(o, f, kind, fs=SR, output="sos")
def lp(x, f, o=2): return signal.sosfilt(sos("low", f, o), x).astype(np.float32)
def hp(x, f, o=2): return signal.sosfilt(sos("high", f, o), x).astype(np.float32)
def band(x, lo, hi, o=2): return signal.sosfilt(sos("band", [lo, min(hi, SR / 2 - 200)], o), x).astype(np.float32)
def hz(m): return 440 * 2 ** ((m - 69) / 12)
def env(n, a, d): t = T(n); return np.minimum(t / a, 1) * np.exp(-t / d)

# ---------- instruments ----------
def piano(t, m, v=.8, d=3.0, pan=0.0, wet=.6):
    f = hz(m); tt = T(d); out = np.zeros(len(tt))
    for k in range(1, 13):
        fk = f * k * math.sqrt(1 + .0004 * k * k)
        if fk > 8000: break
        tau = max(.25, (d * .55) * (1 - .07 * k)) * (220 / max(f, 110)) ** .15
        out += (1 / k ** 1.12) * .5 * (np.sin(2 * np.pi * fk * tt) + np.sin(2 * np.pi * (fk + .35 * k ** .5) * tt + 1.3)) * np.exp(-tt / tau)
    out *= np.minimum(tt / .003, 1) * np.minimum((d - tt) / .3, 1)
    ham = np.zeros(len(tt)); k = int(.012 * SR); ham[:k] = lp(noise(.012), 2600) * np.hanning(k) * .5
    x = lp((out + ham * v * 1.5).astype(np.float32), 1400 + 4200 * v) * v * .42
    send(x, t, 1.0, pan, 1.0, wet * .55, wet)

def strings(t0, t1, notes, g=1.0, bright=2400, a=1.4, r=1.8, h=.7):
    n = t1 - t0 + r; tt = T(n); out = np.zeros(len(tt), np.float32)
    for m in notes:
        f = hz(m)
        for cents in (-9, -3, 3, 9):
            fc = f * 2 ** (cents / 1200); ph = rng.rand() * 6.28; vib = 1 + .0025 * np.sin(2 * np.pi * 5.1 * tt + ph)
            for k in range(1, 12):
                if fc * k > 9000: break
                out += (np.sin(2 * np.pi * fc * k * tt * vib + ph * k) / k).astype(np.float32)
    out = lp(out, bright, 3) / (len(notes) * 4) * np.minimum(tt / a, 1) ** 1.5 * np.minimum((n - tt) / r, 1)
    send(out * .42 * g, t0, 1.0, 0, .7, .3, h)

def sub(t, m, d=2.0, g=1.0):
    tt = T(d); f = hz(m); x = (np.sin(2 * np.pi * f * tt) + .25 * np.sin(4 * np.pi * f * tt)) * np.minimum(tt / .02, 1) * np.exp(-tt / (d * .45))
    send(np.tanh(x * 1.4).astype(np.float32) * .55 * g, t, 1, 0, 1.0, .1, 0)

def bell(t, m, g=1.0, d=3.0, pan=0.0):
    f = hz(m); tt = T(d); x = sum(a * np.sin(2 * np.pi * f * r * tt) * np.exp(-tt / (d * dd)) for a, r, dd in ((1, 1, .55), (.45, 2.76, .22), (.28, 5.4, .1), (.3, 1.5, .35), (.15, 8.9, .05)))
    x = x * np.minimum(tt / .004, 1); send((x * .13 * g).astype(np.float32), t, 1, pan, .7, .3, .8)

def riser(t0, t1, g=1.0):
    n = t1 - t0; x = noise(n); y = np.zeros_like(x); k = 40
    for i in range(k):
        a, b = int(len(x) * i / k), int(len(x) * (i + 1) / k); f = 400 * (9000 / 400) ** (i / k); y[a:b] = band(x, f * .6, f * 1.6)[a:b]
    e = (T(n) / n) ** 2.4; send(y * e * .9 * g, t0, 1, 0, .8, .2, .5)

# ---------- percussion and foley ----------
def thud(t, g=1.0, f0=95, f1=42, d=.22, wet=.5):
    n = d * 5; tt = T(n); f = f1 + (f0 - f1) * np.exp(-tt / .03); s = np.sin(2 * np.pi * np.cumsum(f) / SR) * np.exp(-tt / d)
    tap = np.zeros(len(s), np.float32); k = int(.09 * SR); tap[:k] = lp(noise(.09), 2200) * env(.09, .001, .022) * .55
    knock = band(noise(.05), 250, 1100) * env(.05, .001, .012); kn = np.zeros(len(s), np.float32); kn[:len(knock)] = knock * .5
    send((np.tanh(s * 1.3) * .8 + tap + kn).astype(np.float32), t, g, 0, 1.0, wet * .3, wet * .3)
def paper(t, d=.12, g=1.0, pan=0.0, lo=1500, hi=7500):
    x = band(noise(d * 3), lo, hi) * env(d * 3, .004, d / 2); send(x * .5 * g, t, 1, pan, 1.0, .25, .1)
def flip(t, g=1.0, pan=0.0):  # a page riffled past the thumb: a short flutter of grains
    d = .32; x = band(noise(d), 1200, 8000) * (np.abs(np.sin(2 * np.pi * 38 * T(d))) ** 2) * np.sin(np.pi * T(d) / d) ** 1.5
    send(x * .45 * g, t, 1, pan, 1.0, .25, .15)
def whoosh(t, d, g=1.0, f0=300, f1=4000, pan=0.0):
    x = noise(d); y = np.zeros_like(x); k = 28
    for i in range(k):
        a, b = int(len(x) * i / k), int(len(x) * (i + 1) / k); f = f0 * (f1 / f0) ** (i / k); y[a:b] = band(x, f * .7, f * 1.45)[a:b]
    e = np.sin(np.pi * T(d) / d) ** 2; send(y * e * 1.3 * g, t, 1, pan, 1.0, .3, .4)
def creak(t, d=.7, g=1.0):
    f = 150 + 45 * np.sin(2 * np.pi * 6 * T(d)) + 110 * T(d); s = np.tanh(np.sin(2 * np.pi * np.cumsum(f) / SR) * 3) * band(noise(d), 120, 900) * 2
    send(s.astype(np.float32) * np.sin(np.pi * T(d) / d) ** 2 * .24 * g, t, 1, rng.uniform(-.3, .3), 1.0, .2, .1)
def shaker(t, g=1.0, pan=0.0):
    x = hp(noise(.07), 6000) * env(.07, .002, .02); send(x * .13 * g, t, 1, pan, 1.0, .1, 0)
def air(t0, t1, g=1.0):  # a room tone that moves
    n = t1 - t0; x = lp(noise(n), 700, 2) * (.6 + .4 * np.sin(2 * np.pi * .35 * T(n))) * np.minimum(T(n) / 1.2, 1) * np.minimum((n - T(n)) / 1.2, 1); send(x * .07 * g, t0, 1, 0, 1.0, .1, .3)

# ---------- harmony: B minor -> D major ----------
Bm9 = [47, 54, 57, 61, 62]; Gm7 = [43, 50, 54, 59, 62]; Dmaj = [38, 50, 54, 57, 61]; Asus = [45, 52, 57, 59, 64]
CH = [Bm9, Gm7, Dmaj, Asus]

# 0-5: the question. Dark air, a lone piano line that rises and does not resolve, a riser, then the title lands warm.
air(0, 3.4, 1.0)
strings(.3, 4.0, [38, 45, 54], .55, 700, 2.0, 1.2, 1.0)
for t, m, v in ((.7, 78, .5), (1.55, 81, .55), (2.35, 83, .6), (3.15, 85, .6)): piano(t, m, v, 3.4, (m - 80) / 12, 1.0)
riser(3.35, B0, 1.0)
bell(V.T_TITLE, 81, .8, 4.0); piano(V.T_INTRO + .05, 66, .5, 3.0, 0, 1.0)
for i, m in enumerate([54, 59, 62, 66]): piano(V.T_TITLE + .02 + i * .09, m, .5, 3.4, -.2 + i * .13, 1.0)
sub(B0, 35, 3.2, 1.3); thud(B0, 1.1, 70, 35, .4, .9)

# 5-25: the theme. Bars of strings and sub, a piano arpeggio that grows, and a heartbeat once the stamps start.
for b in range(int((V.T_THUD - B0) // BAR) + 1):
    t0 = B0 + b * BAR; ch = CH[b % 4]
    if t0 >= V.T_THUD: break
    strings(t0, min(t0 + BAR, V.T_THUD), [ch[1], ch[2], ch[3], ch[4], ch[0] + 12], .75 + .02 * b, 1600 + 150 * b, .5, 1.4)
    sub(t0, ch[0], BAR, .9)
    grow = min(1.0, .45 + b * .08)
    pat = [ch[1] + 12, ch[3] + 12, ch[2] + 24, ch[4] + 12, ch[3] + 24, ch[2] + 12, ch[4] + 24, ch[3] + 12]
    for k in range(8):
        tt = t0 + k * BEAT / 2
        if tt >= V.T_THUD - .1: break
        piano(tt, pat[k], (.5 + .12 * (k % 2 == 0)) * grow, 2.2, (k % 4 - 1.5) / 4, .7)
    if b % 2 == 0: piano(t0, ch[0] + 12, .55, 3.0, -.3, .8)
bell(V.T_S1 + .02, 90, .6, 3.5)

# stamps: the heartbeat comes in with the page and a soft shaker keeps time
for tt in np.arange(V.T_S4, V.T_PHONE, BEAT): thud(tt, .28, 75, 40, .12, .15)
for k, tt in enumerate(np.arange(V.T_S4 + .5, V.T_PHONE, BEAT / 2)): shaker(tt, .6 + .3 * (k % 2), (k % 4 - 1.5) / 4)

# ---------- foley on the picture ----------
creak(V.T_S1 + .5, .9, .8); creak(V.T_S1 + 1.5, .8, .6); paper(V.T_S1 + 2.0, .3, .5)
creak(V.T_OPEN, 1.1, 1.1); paper(V.T_OPEN + .05, .3, .7); paper(V.T_OPEN + .6, .45, .8, .2); paper(V.T_OPEN + .95, .3, .6, -.2)
flip(V.T_OPEN + 1.6, .9, .3); flip(V.T_OPEN + 2.3, .9, -.3); paper(V.T_OPEN + 1.9, .5, .4)
whoosh(V.T_S3 - .3, .32, 1.0, 300, 5000); whoosh(V.T_S3, .3, .8, 4500, 500)
for i, c in enumerate(V.COVER_CUTS):
    whoosh(c - .02, .55, .75, 400, 3500, .3); thud(c + .48, .45, 120, 70, .1, .25); paper(c + .46, .14, .6); bell(c + .5, 86 + 3 * i, .45, 2.2, .2)
whoosh(V.T_S4 - .3, .35, .7, 2500, 300); sub(V.T_S4 - .3, 31, 1.0, .5)
NOTES = [74, 78, 81, 76, 79, 83, 86, 88]
for k, c in enumerate(V.CONTACT):
    big = 1.0 if k < 5 else .55
    whoosh(c - .38, .36, .5 * big, 500, 2500, (k % 3 - 1) * .3)
    thud(c, 1.1 * big, 110, 52, .2, .5); paper(c + .01, .09, .8 * big, 0, 2500, 9000); paper(c + .16, .32, .45 * big, .1)
    send(band(noise(.4), 600, 4000) * env(.4, .05, .12) * .09 * big, c + .12, 1, 0, 1.0, .1, .05)
    piano(c + .03, NOTES[k], .55, 2.6, (k % 3 - 1) * .4, .9)   # each stamp lands on a note of D major
whoosh(18.8, 2.0, .45, 200, 2500)
whoosh(V.T_PHONE - .25, .8, .7, 300, 2800); bell(V.T_PHONE + .6, 86, .6, 3.0, .2); bell(V.T_PHONE + 1.3, 93, .45, 3.0, -.2)
for k in range(7): flip(V.T_CLOSE + .05 + k * .16 - k * k * .006, .8 - k * .08, (k % 2 - .5))
whoosh(V.T_CLOSE - .3, .5, .5, 500, 2500); paper(V.T_THUD - .12, .2, .7)
thud(V.T_THUD, 1.7, 72, 33, .5, .9); paper(V.T_THUD, .25, 1.0, 0, 300, 3000); creak(V.T_THUD - .35, .3, .6)
sub(V.T_THUD, 26, 3.6, 1.1)
whoosh(V.T_THUD + .15, 1.1, .5, 150, 1300)

# ---------- the wordmark: strings thin out to a D major add9 with a bell on top and a slow piano line ----------
strings(V.T_THUD + .6, 30.0, [38, 45, 50, 54, 57, 62], 1.1, 2800, 1.0, .05, 1.0)
riser(V.T_THUD + .6, V.T_LOGO, .7)
for i, (m, dt) in enumerate(((74, 0), (78, .55), (81, 1.1), (86, 1.8), (85, 2.7))): piano(V.T_LOGO + dt, m, .6, 4.4, (i - 2) / 6, 1.3)
bell(V.T_LOGO, 93, .9, 5.0); bell(V.T_LOGO + .45, 86, .6, 4.5, -.3); bell(V.T_LOGO + 1.3, 90, .5, 4.5, .3)
sub(V.T_LOGO, 26, 3.6, 1.0)
whoosh(V.T_LOGO - .4, 1.0, .4, 800, 6000)

# ---------- mix: two reverbs, a high-pass, loudness ----------
def verb(x, secs, damp, pre=.02, gain=.05):
    n = int(secs * SR); out = np.zeros_like(x)
    for c in (0, 1):
        ir = rng.randn(n).astype(np.float32) * np.exp(-np.arange(n) / (SR * secs * .27)); ir = lp(ir, damp, 2)
        ir[:int(pre * SR) + c * 40] = 0; out[:, c] = signal.fftconvolve(x[:, c], ir)[:len(x)]
    return out * gain
mix = dry + verb(room, 1.1, 6500, .008, .05) + verb(hall, 3.6, 3800, .03, .055)
mix = np.stack([hp(mix[:, 0], 28), hp(mix[:, 1], 28)], 1)
t = np.arange(N) / SR
mix *= np.minimum(t / .6, 1)[:, None] * np.minimum((V.DUR - t) / 1.2, 1)[:, None]
GAIN = float(sys.argv[2]) if len(sys.argv) > 2 else .6
mix = np.tanh(mix * GAIN) * .92
with wave.open(sys.argv[1], "wb") as w:
    w.setnchannels(2); w.setsampwidth(2); w.setframerate(SR); w.writeframes((mix * 32767).astype("<i2").tobytes())
print("wrote", sys.argv[1])
