"""Synthesizes the 30 s soundtrack (music + cartoon SFX) for the dino TikTok -> audio.wav
Everything is generated procedurally with numpy/scipy (no samples)."""
import numpy as np
from scipy.signal import butter, sosfilt
import wave, sys

SR = 44100
DUR = 30.0
N = int(SR * DUR)
rng = np.random.default_rng(7)
music = np.zeros((N, 2))
sfx = np.zeros((N, 2))


def tt(d):
    return np.arange(int(d * SR)) / SR


def env(d, a=0.005, r=None, curve=6.0):
    t = tt(d)
    e = np.minimum(1, t / max(a, 1e-4))
    e = e * np.exp(-curve * t / d) if r is None else e * np.clip((d - t) / r, 0, 1)
    return e


def bp(x, lo, hi, order=2):
    sos = butter(order, [lo, hi], btype='band', fs=SR, output='sos')
    return sosfilt(sos, x)


def lp(x, f, order=2):
    return sosfilt(butter(order, f, btype='low', fs=SR, output='sos'), x)


def hp(x, f, order=2):
    return sosfilt(butter(order, f, btype='high', fs=SR, output='sos'), x)


def add(buf, start, x, gain=1.0, pan=0.0):
    i = int(start * SR)
    if i >= N:
        return
    x = x[: N - i]
    l, r = np.sqrt(0.5 * (1 - pan)), np.sqrt(0.5 * (1 + pan))
    buf[i:i + len(x), 0] += x * gain * l * 1.414
    buf[i:i + len(x), 1] += x * gain * r * 1.414


def phase(freq):
    """freq: array (Hz) -> phase in cycles"""
    return np.cumsum(freq) / SR


def saw(ph):
    return 2 * (ph % 1) - 1


def square(ph, duty=0.5):
    return np.where((ph % 1) < duty, 1.0, -1.0)


# ------------------------------------------------------------------ SFX
def whoosh(d=0.45, f0=400, f1=3000, g=1.0):
    t = tt(d)
    n = rng.standard_normal(len(t))
    out = np.zeros_like(t)
    seg = 8
    for k in range(seg):  # piecewise sweep of a bandpass
        a, b = k * len(t) // seg, (k + 1) * len(t) // seg
        fc = f0 * (f1 / f0) ** (k / (seg - 1))
        out[a:b] = bp(n, fc * 0.6, min(fc * 1.6, 18000))[a:b]
    e = np.sin(np.pi * t / d) ** 2
    return out * e * 2.2 * g


def boing(d=0.5, f=180, up=True):
    t = tt(d)
    fr = f * (1 + 0.6 * np.sin(2 * np.pi * 14 * t) * np.exp(-5 * t)) * (1 + (1.2 * t if up else -0.4 * t))
    return np.sin(2 * np.pi * phase(fr)) * env(d, 0.004, curve=4) * 0.9


def pop(d=0.06, g=1.0, body=0):
    t = tt(d)
    x = rng.standard_normal(len(t)) * np.exp(-t * 90)
    x = hp(x, 600) + (np.sin(2 * np.pi * phase(np.full(len(t), 900.0) * np.exp(-t * 20))) * np.exp(-t * 60) * 0.8)
    if body:
        x += np.sin(2 * np.pi * phase(150 * np.exp(-t * 15))) * np.exp(-t * 25) * body
    return x * g


def boom(d=0.9, g=1.0):
    t = tt(d)
    x = np.sin(2 * np.pi * phase(85 * np.exp(-t * 3) + 30)) * np.exp(-t * 4)
    x += lp(rng.standard_normal(len(t)), 900) * np.exp(-t * 9) * 1.2
    return np.tanh(x * 2) * 0.8 * g


def honk(d=0.38, f=(350, 440), g=1.0):
    t = tt(d)
    x = sum(square(phase(np.full(len(t), fi * (1 + 0.004 * np.sin(2 * np.pi * 6 * t)))), 0.4) for fi in f)
    x = lp(x, 2200) * env(d, 0.01, r=0.06)
    return x * 0.35 * g


def bell(f=1320, d=1.0, g=1.0):
    t = tt(d)
    x = sum(a * np.sin(2 * np.pi * f * m * t) * np.exp(-t * k) for m, a, k in [(1, 1, 4), (2.76, .5, 7), (5.4, .3, 11), (8.9, .15, 15)])
    return x * 0.4 * g


def tick(g=1.0):
    t = tt(0.03)
    return hp(rng.standard_normal(len(t)), 3000) * np.exp(-t * 300) * 0.6 * g


def thump(g=1.0, f=110):
    t = tt(0.09)
    return (np.sin(2 * np.pi * phase(f * np.exp(-t * 8))) * np.exp(-t * 45) + lp(rng.standard_normal(len(t)), 1500) * np.exp(-t * 80) * .3) * g


def scratch(d=0.5):
    t = tt(d)
    n = rng.standard_normal(len(t))
    m = np.sin(2 * np.pi * 9 * t)
    out = np.zeros_like(t)
    seg = 20
    for k in range(seg):
        a, b = k * len(t) // seg, (k + 1) * len(t) // seg
        fc = 900 + 700 * m[a]
        out[a:b] = bp(n, fc * .7, fc * 1.5)[a:b]
    return out * env(d, .005, r=.1) * 2.5


def squeal(d=0.5, f=2300):
    t = tt(d)
    x = np.sin(2 * np.pi * phase(f * (1 + 0.03 * np.sin(2 * np.pi * 25 * t)) * (1 - 0.15 * t)))
    return (x * 0.3 + bp(rng.standard_normal(len(t)), 1500, 4000) * 0.15) * env(d, .02, r=.15)


VOW = {'a': (800, 1200, 2500), 'e': (400, 2000, 2600), 'i': (300, 2300, 3000), 'o': (450, 800, 2500), 'u': (325, 700, 2500), 'eh': (550, 1800, 2500)}


def voice(f0, d, vowel='a', vib=5.0, breath=0.15, bright=1.0):
    """formant-filtered buzz. f0 can be scalar or array"""
    t = tt(d)
    f0 = np.asarray(f0, float)
    f0 = np.interp(np.linspace(0, 1, len(t)), np.linspace(0, 1, len(f0)), f0) if f0.ndim else np.full(len(t), float(f0))
    fr = f0 * (1 + 0.02 * np.sin(2 * np.pi * vib * t))
    src = saw(phase(fr)) + breath * rng.standard_normal(len(t))
    F = VOW[vowel]
    x = sum(bp(src, f * 0.85, f * 1.15) * a for f, a in zip(F, (1, .6 * bright, .3 * bright)))
    return x * 2.0


def laugh(n=5, f0=260, rate=7.0, g=1.0, vowel='a'):
    seg = 1 / rate
    out = np.zeros(int((n * seg + 0.2) * SR))
    for k in range(n):
        d = seg * 0.8
        v = voice(f0 * (1 - 0.04 * k), d, vowel, breath=0.5) + hp(rng.standard_normal(int(d * SR)), 1500) * 0.15
        e = env(d, 0.01, curve=3)
        i = int(k * seg * SR)
        out[i:i + len(v)] += v * e
    return out * g


def roar(d=0.8, f0=110, vowel='o', g=1.0):
    t = tt(d)
    f = f0 * (1 + 0.3 * np.sin(np.pi * t / d)) * (1 + 0.05 * np.sin(2 * np.pi * 23 * t))
    x = voice(f, d, vowel, vib=0, breath=0.9, bright=.8)
    x = np.tanh(x * 1.5)
    return x * env(d, 0.06, r=0.3) * 0.6 * g


def snore(d=2.86, g=1.0):
    t = tt(d)
    inhale = np.clip(np.sin(2 * np.pi * t / d), 0, 1) ** 1.5
    x = lp(rng.standard_normal(len(t)), 500) * 2 + saw(phase(np.full(len(t), 55.0))) * 0.5
    x = lp(x, 700) * inhale
    whistle = np.sin(2 * np.pi * phase(900 + 400 * np.clip(-np.sin(2 * np.pi * t / d), 0, 1))) * np.clip(-np.sin(2 * np.pi * t / d), 0, 1) * 0.12
    return (x + whistle) * g


def scream(d=1.9, g=1.0):
    t = tt(d)
    f = 520 + 260 * np.minimum(1, t / 0.25) + 30 * np.sin(2 * np.pi * 7 * t)
    x = voice(f, d, 'a', vib=0, breath=0.3, bright=1.4)
    x = np.tanh(x * 1.2)
    return x * env(d, 0.03, r=0.5) * 0.55 * g


def sigh(d=0.9):
    t = tt(d)
    x = voice(np.linspace(240, 150, len(t)), d, 'u', breath=1.5) * 0.5 + bp(rng.standard_normal(len(t)), 300, 2500) * 0.4
    return x * np.sin(np.pi * t / d) ** 1.5 * 0.6


def crunch(g=1.0):
    t = tt(0.09)
    x = bp(rng.standard_normal(len(t)), 1500, 7000) * (np.abs(rng.standard_normal(len(t))) > 1.2)
    return x * np.exp(-t * 30) * 1.4 * g


def sparkle_snd(g=1.0):
    out = np.zeros(int(1.0 * SR))
    for k, f in enumerate([2093, 2637, 3136, 4186]):
        b = bell(f, 0.6, 0.35)
        i = int(k * 0.06 * SR)
        out[i:i + len(b)] += b
    return out * g


def blip(f0=600, f1=1200, d=0.12):
    t = tt(d)
    return square(phase(np.linspace(f0, f1, len(t))), .3) * env(d, .003, curve=5) * 0.25


def scrape(d=0.65):
    t = tt(d)
    return bp(rng.standard_normal(len(t)), 200, 2500) * env(d, 0.02, r=0.2) * 0.8


def pant(d=0.85):
    out = np.zeros(int(d * SR))
    for k in range(int(d * 4.4)):
        b = voice(300, 0.16, 'eh', breath=3.0) * 0.12 + hp(rng.standard_normal(int(0.16 * SR)), 900) * 0.25
        b *= np.sin(np.pi * tt(0.16) / 0.16)
        i = int(k * SR / 4.4)
        out[i:i + len(b)] += b[: len(out) - i]
    return out


def mx(*xs):
    n = max(len(x) for x in xs); o = np.zeros(n)
    for x in xs: o[:len(x)] += x
    return o


# ------------------------------------------------------------------ schedule SFX
def S(t0, x, g=1.0, pan=0.0):
    add(sfx, t0, x, g, pan)


# scene 1
for k, t0 in enumerate([0.1, 0.24, 0.38, 0.52]):
    S(t0, mx(pop(0.08, 0.6, body=0.6), blip(500 + 150 * k, 900 + 200 * k, 0.1)), 0.8)
S(0.05, whoosh(0.5, 300, 4000), 0.5)
for k in range(13):
    S(0.05 + k * 0.15, thump(0.35, 140), 1, -0.2 + 0.03 * k)
S(1.9, whoosh(0.5, 200, 2500), 0.7)
S(2.05, roar(0.55, 330, 'a'), 0.7)
S(2.15, bell(2400, 0.4, 0.5), 0.5)
S(2.25, boing(0.45, 300), 0.6)
S(2.82, whoosh(0.4, 500, 6000), 0.9)
# scene 2
S(3.05, boing(0.5, 220, up=True), 0.7, -0.4)
S(3.72, boing(0.6, 160, up=False), 0.9, -0.3)
S(3.74, thump(0.7, 90), 1)
S(4.05, hp(rng.standard_normal(int(.35 * SR)), 1200) * env(.35, .01, r=.1) * .5, 1, -.5)  # door pshh
S(5.3, thump(1.0, 70) * 1.5, 1)
S(5.3, boing(0.35, 120, up=False), 0.6)
S(5.6, pop(0.12, 1.6, body=1.2), 1.0, 0.4)
S(5.62, whoosh(0.3, 2000, 8000), 0.4, 0.4)
S(5.75, voice(np.linspace(500, 700, int(.25 * SR)), .25, 'o') * env(.25, .02, r=.1) * .25, 1, .5)  # kid "oh!"
S(6.05, laugh(6, 230, 7.5), 0.55, -0.2)
S(6.25, laugh(5, 300, 8.0, vowel='eh'), 0.45, 0.3)
S(6.6, voice(np.linspace(600, 400, int(.8 * SR)), .8, 'u', vib=8) * env(.8, .05, r=.3) * .18, 1, .5)  # kid sniffle wail
S(7.85, whoosh(0.4, 500, 6000), 0.9)
# scene 3
S(8.0, squeal(0.55), 0.7, -0.4)
S(8.35, honk(0.4, (350, 440)), 0.8, -0.5)
S(8.95, honk(0.35, (520, 660)), 0.7, 0.2)
S(9.6, honk(0.5, (230, 290)), 0.8, -0.2)
S(10.15, honk(0.3, (400, 500)), 0.7, 0.4)
S(8.7, roar(0.5, 200, 'eh'), 0.35, -0.3)
S(9.3, roar(0.45, 240, 'a'), 0.3, 0.3)
for k in range(2):
    S(8.0 + k * 2.86 - 0.7, snore(2.86), 0.55, 0.3)
S(10.6, whoosh(0.3, 1000, 7000), 0.5)
S(10.85, pop(0.08, 0.6, body=0.5), 1)
for k in range(5):
    S(10.7 + k * 0.18, tick(1), 1, 0.3)
S(11.45, bell(1800, 0.35, 0.6) , 1, 0.3)
S(11.6, bell(1800, 0.35, 0.6), 1, 0.3)
S(11.75, scream(1.9), 1.0)
S(11.75, roar(0.9, 260, 'a'), 0.4)
S(13.85, whoosh(0.4, 500, 6000), 0.9)
# scene 4
S(14.0, boing(0.4, 260), 0.6, -0.4)
S(14.35, thump(0.9, 90), 1)


def rex4_mode(t):
    if 15.1 < t < 15.8 or 16.5 < t < 17.2:
        return 'air'
    if 17.7 < t < 18.35:
        return 'slide'
    return 'run'


k = 0
t0 = 14.4
while t0 < 19.9:
    if rex4_mode(t0) == 'run':
        S(t0, thump(0.35, 150), 1, np.sin(t0) * .2)
    t0 += 0.13
S(15.1, boing(0.55, 220), 0.8)
S(15.25, honk(0.45, (300, 380)), 0.7, 0.4)
S(15.8, thump(0.8, 90), 1)
S(16.5, boing(0.55, 260), 0.8)
S(17.2, thump(0.8, 90), 1)
S(17.7, scrape(0.65), 0.8)
S(17.75, whoosh(0.7, 300, 5000), 1.1, 0.5)
S(17.95, voice(np.linspace(1400, 900, int(.35 * SR)), .35, 'i') * env(.35, .02, r=.15) * .15, 1, -.4)  # ptero squawk
S(19.5, whoosh(0.5, 300, 6000), 0.8)
S(19.82, whoosh(0.4, 500, 6000), 0.9)
# scene 5
S(20.0, boom(0.8), 1.0, -0.4)
S(20.05, bell(1568, 1.2, 0.6), 0.6, -0.5)
S(20.12, bell(2093, 1.0, 0.5), 0.6, -0.5)
S(20.4, squeal(0.25, 1800), 0.5)
S(20.5, pant(0.8), 0.9)
S(20.55, tick(1.5), 1, 0.2)
S(21.3, boing(0.4, 240), 0.7)
S(21.68, thump(0.8, 80), 1)
S(21.7, lp(rng.standard_normal(int(.4 * SR)), 1200) * env(.4, .01, r=.25) * .5, 1)  # pouf
S(22.25, blip(500, 900, .14), 1, -.3)
S(22.65, blip(600, 1100, .14), 1, .3)
S(23.45, sigh(1.0), 1.1)
S(23.5, sparkle_snd(), 0.6)
for k in range(4):
    S(24.3 + k * 0.19, crunch(1), 1, 0.2)
# scene 6
S(25.0, boom(1.0, 1.3), 1.0, -0.4)
S(25.0, scratch(0.5), 0.8)
S(25.03, bell(1568, 2.0, 0.5), 0.5, -0.5)
S(25.08, roar(0.3, 160, 'eh'), 0.7, -0.3)
# slow-motion "DÉÉÉSOLÉÉÉ" — very low stretched boss voice
sl = 2.0
tl = tt(sl)
fv = 70 + 10 * np.sin(np.pi * tl / sl)
vv = np.concatenate([voice(fv[:int(.7 * SR)], .7, 'e', vib=2), voice(fv[int(.7 * SR):int(1.3 * SR)], .6, 'o', vib=2), voice(fv[int(1.3 * SR):], .7, 'e', vib=2)])
vv = np.tanh(vv * 0.7) * np.minimum(1, tl[:len(vv)] / .1) * np.clip((sl - tl[:len(vv)]) / .4, 0, 1)
S(25.3, lp(vv, 2500), 0.55, -0.2)
for k in range(3):  # slow heartbeat thumps
    S(25.4 + k * 0.65, thump(1.1, 55), 1)
S(27.3, whoosh(0.35, 6000, 400), 0.8)
S(27.4, laugh(3, 420, 9, 0.35, 'i'), 1, 0.3)  # Rex "hihi"
S(27.95, sparkle_snd(1.2), 0.8)
S(27.95, bell(3136, 0.8, 0.6), 0.6, 0.4)
S(28.15, mx(pop(0.1, 1.0, body=0.8), boing(0.5, 300)), 0.8)
S(28.5, pop(0.08, 0.8, body=0.6), 0.8)

# ------------------------------------------------------------------ music
BPM = 140
BEAT = 60 / BPM
NOTE = lambda m: 440 * 2 ** ((m - 69) / 12)
prog = [(48, [60, 64, 67]), (45, [57, 60, 64]), (41, [57, 60, 65]), (43, [59, 62, 67])]  # C Am F G
mel_pat = [72, None, 76, 79, None, 76, 77, 76, 74, None, 72, 74, 76, None, 79, None,
           81, None, 79, 76, None, 72, 74, 76, 77, 76, 74, 72, 74, None, 67, None]


def level(t):
    """per-section mix levels: (drums, bass, chords, lead)"""
    if t < 3: return (1, 1, .8, 1)
    if t < 8: return (1, 1, .8, .9)
    if t < 10.6: return (1, 1, .7, .6)
    if t < 11.75: return (0, 1, 0, 0)       # suspense: just bass + ticking
    if t < 14: return (1, 1, .8, 0)
    if t < 20: return (1.1, 1, .7, 1)       # chase
    if t < 23.4: return (.6, .8, .8, .5)
    if t < 25: return (.3, .6, .9, .6)
    if t < 27.35: return (0, 0, 0, 0)       # slow-mo silence (record scratched)
    return (1, 1, .9, 1)


def kick():
    t = tt(0.25)
    return np.sin(2 * np.pi * phase(150 * np.exp(-t * 25) + 45)) * np.exp(-t * 14)


def snare():
    t = tt(0.18)
    return (bp(rng.standard_normal(len(t)), 1200, 8000) * 0.7 + np.sin(2 * np.pi * 190 * t) * 0.5) * np.exp(-t * 22)


def hat(open_=False):
    d = 0.12 if open_ else 0.04
    t = tt(d)
    return hp(rng.standard_normal(len(t)), 7000) * np.exp(-t * (25 if open_ else 110)) * 0.6


def pluck_bass(f, d):
    t = tt(d)
    x = square(phase(np.full(len(t), f)), 0.5) * 0.6 + np.sin(2 * np.pi * f * t)
    return lp(x, 600 + 1500 * np.exp(-t * 20)[0]) * np.exp(-t * 6)


def marimba(f, d=0.35):
    t = tt(d)
    return (np.sin(2 * np.pi * f * t) + 0.25 * np.sin(2 * np.pi * 4 * f * t) * np.exp(-t * 30)) * np.exp(-t * 9)


def lead(f, d):
    t = tt(d)
    x = square(phase(f * (1 + 0.006 * np.sin(2 * np.pi * 5.5 * t))), 0.25) * 0.5 + np.sin(2 * np.pi * 2 * f * t) * .2
    return lp(x, 3500) * env(d, 0.005, r=d * .4)


beats = int(DUR / BEAT) + 1
for b in range(beats):
    tb = b * BEAT
    if tb >= DUR: break
    lv = level(tb)
    bar, beat_in = divmod(b, 4)
    root, chord = prog[bar % 4]
    chase = 14 <= tb < 20
    if lv[0] > 0:
        if beat_in in (0, 2) or (chase and beat_in == 3):
            add(music, tb, kick(), 0.9 * lv[0])
        if beat_in in (1, 3):
            add(music, tb, snare(), 0.45 * lv[0])
        for h in range(4 if chase else 2):
            add(music, tb + h * BEAT / (4 if chase else 2), hat(open_=(h == 1 and not chase)), 0.25 * lv[0], 0.3)
    if lv[1] > 0:
        for h in range(2):
            n = root + (12 if h == 1 else 0)
            add(music, tb + h * BEAT / 2, pluck_bass(NOTE(n - 12 + 12), BEAT / 2), 0.32 * lv[1])
    if lv[2] > 0:
        for i, n in enumerate(chord):
            add(music, tb + BEAT / 2 + i * 0.012, marimba(NOTE(n + 12), 0.3), 0.12 * lv[2], -0.4 + 0.4 * i)
    if lv[3] > 0:
        for h in range(2):
            idx = (b * 2 + h) % len(mel_pat)
            n = mel_pat[idx]
            if n is not None:
                add(music, tb + h * BEAT / 2, lead(NOTE(n + (12 if chase else 0)), BEAT * 0.45), 0.13 * lv[3], 0.15)

# final sting
for i, n in enumerate([60, 64, 67, 72, 76]):
    add(music, 29.35 + i * 0.03, marimba(NOTE(n + 12), 0.6), 0.25)
    add(music, 29.35, lead(NOTE(n), 0.5), 0.05)
add(music, 29.35, kick(), 1.0)
# fade end
fade = np.clip((DUR - np.arange(N) / SR) / 0.25, 0, 1)
music *= fade[:, None]

# hard stop of music during slow-mo is already silent; add a low drone pitched down for drama
tl = tt(2.05)
drone = saw(phase(np.linspace(110, 55, len(tl)))) * 0.15
drone = lp(drone, 400) * np.minimum(1, tl / .2) * np.clip((2.05 - tl) / .3, 0, 1)
add(music, 25.3, drone, 0.8)

mix = music * 0.55 + sfx * 0.8
mix = np.tanh(mix * 1.2) / np.tanh(1.2)
mix = mix / np.max(np.abs(mix)) * 0.93
out = sys.argv[1] if len(sys.argv) > 1 else 'audio.wav'
with wave.open(out, 'wb') as w:
    w.setnchannels(2); w.setsampwidth(2); w.setframerate(SR)
    w.writeframes((mix * 32767).astype('<i2').tobytes())
print('wrote', out)
