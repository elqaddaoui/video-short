"""Sound designs built only from CC0 recordings (trimmed, pitched, reversed, filtered). No music, no synthesis.
Writes reference mixes to build/ and the cue data + trimmed clips that the HTML editor mixes in the browser."""
import subprocess, shutil, os, json, base64, numpy as np
SR, N = 48000, int(round(2120 / 60 * 48000))
USED, CACHE = set(), {}

def load(p, af=None):
    cmd = ['ffmpeg', '-v', 'error', '-i', p] + (['-af', af] if af else []) + ['-ac', '1', '-ar', str(SR), '-f', 'f32le', '-']
    return np.frombuffer(subprocess.run(cmd, capture_output=True, check=True).stdout, np.float32).astype(np.float64)

def source(name, lp=0):
    dst = f'assets/sfx/{name}.mp3'
    if not os.path.exists(dst):
        shutil.copy(next(p for d in ('.cache/sfx2', '.cache/sfx') for p in [f'{d}/{name}.mp3'] if os.path.exists(p)), dst)
    USED.add(name)
    if (name, lp) not in CACHE: CACHE[name, lp] = load(dst, f'lowpass=f={lp},lowpass=f={lp}' if lp else None)
    return CACHE[name, lp]

def H(t, name, start, dur, db, rate=1.0, lp=0, rev=False, end=False, echo=0):
    """Place a recording so its attack lands at t (end=True: so that it finishes at t)."""
    return (t, name, start, dur, db, rate, lp, rev, end, echo)
def R(t, name, start, dur, db, rate=1.0, lp=0):          # reversed recording = riser that ends on t
    return H(t, name, start, dur, db, rate, lp, True, True)

def render(cue):
    t, name, start, dur, db, rate, lp, rev, end, echo = cue
    if name.startswith('zap_'): lp, db = lp or 5200, db - 3
    s = source(name, lp)[int(start * SR):int((start + dur) * SR)]
    if rate != 1: s = np.interp(np.arange(0, len(s) - 1, rate), np.arange(len(s)), s)
    s = s[::-1].copy() if rev else s.copy()
    assert len(s) > 100 and np.abs(s).max() > 1e-4, cue
    i, o = int(.003 * SR), max(1, int(min(.25, len(s) / SR * .35) * SR))
    if rev: o = int(.012 * SR)
    s[:i] *= np.linspace(0, 1, i); s[-o:] *= np.linspace(1, 0, o) ** 2
    s *= 10 ** (db / 20) / np.abs(s).max()
    if echo:
        d = int(.16 * SR); out = np.zeros(len(s) + d * 3); out[:len(s)] += s
        for k in (1, 2, 3): out[k * d:k * d + len(s)] += s * echo ** k
        s = out
    return int((t - (len(s) / SR if end else 0)) * SR), s

# ---------- shared foley: what is physically on screen ----------
def foley(g=0):
    return [
        H(1.62, 'cloth_389417', 4.56, .7, -15+g), H(1.98, 'stretch_566193', 3.33, .7, -20+g),
        H(15.66, 'switch_348225', 0, .3, -7+g, .6), H(15.70, 'boom_406493', 0, .5, -12+g, .6, 500),
        H(16.02, 'spark_643861', 0, .35, -12+g), H(16.10, 'switch_348225', 0, .3, -12+g, 1.2),
        H(33.78, 'snore_577384', .12, .62, -15+g), H(34.42, 'vibe_466787', 1.45, .42, -11+g),
        H(34.72, 'gasp2_509880', .2, .45, -9+g),
        H(21.215, 'drip_842164', .43, .28, -9+g),
        H(21.23, 'glass_506913', 0, .45, -17+g), H(21.52, 'cloth_389417', 7.08, .6, -21+g),
        H(25.95, 'tick_412751', .27, .95, -15+g),
        H(27.35, 'tap_533583', 1.105, .16, -11+g), H(27.62, 'tap_533583', 1.905, .16, -11+g),
        H(27.88, 'tap_533583', 2.135, .16, -11+g), H(28.14, 'tap_533583', 3.015, .2, -10+g),
        H(31.40, 'tap_533583', 1.105, .16, -12+g), H(31.75, 'tap_533583', 1.905, .16, -12+g),
        H(32.08, 'tap_533583', 2.135, .16, -12+g), H(32.45, 'tap_533583', 3.015, .2, -11+g),
        H(33.93, 'tap_533583', .025, .2, -11+g),
    ]

# ---------- A: creator-style hype ----------
BOOM = lambda t, db=-7: [H(t, 'boom_406493', 0, 1.6, db, .55, 900), H(t, 'punch_483999', .05, .4, db - 3, .8)]
WHOOSH = lambda t, db=-13, n=0: H(t, *[('whooshbig_523230', .05, .5), ('whooshbig_855705', .06, .6), ('whoosh_742833', .22, .55), ('whoosh_877976', .05, .6)][n % 4], db, end=False)
HYPE = foley() + [
    WHOOSH(.08, -9, 1), *BOOM(.42, -4), H(.43, 'slam_475313', .09, 1.0, -12),
    H(.84, 'shutter_157812', .60, .28, -10), H(1.00, 'shutter_157812', .88, .28, -12),
    R(1.46, 'whooshbig_237980', .28, 1.0, -15), *BOOM(1.46, -8),                                  # "dead"
    R(2.78, 'rope_664929', 1.7, .8, -17), H(3.02, 'punch_517744', .45, .5, -8), H(3.03, 'bell_685111', .80, 1.1, -19, .8),
    WHOOSH(3.50, -12, 0), H(4.20, 'squish_433839', .14, .45, -15, .8), H(4.56, 'paper_342541', .09, .5, -12),
    WHOOSH(4.92, -15, 2), R(5.98, 'whooshbig_237980', .28, 1.1, -14), *BOOM(5.98, -7),           # "the nerve"
    WHOOSH(6.90, -13, 3), H(7.04, 'switch_348225', 0, .3, -11), H(7.78, 'zap_189630', .01, .22, -13),
    H(8.00, 'switch_348225', 0, .3, -8), H(8.02, 'bell_398281', 0, 1.2, -15), H(8.05, 'zap_403252', 2.25, .6, -17),
    WHOOSH(8.30, -14, 1), H(9.60, 'zap_403252', 0, .45, -16), H(9.95, 'zap_189630', .01, .22, -15, 1.2),
    *[H(t, 'bubble_399334', 0, .2, -14, r) for t, r in ((10.44, .9), (10.54, 1.05), (10.64, 1.2), (10.74, 1.35), (10.84, 1.55))],
    WHOOSH(11.05, -15, 2), H(11.30, 'creak_443796', .40, 1.2, -15), H(12.15, 'punch_483999', .05, .45, -10, .75),
    WHOOSH(12.68, -12, 0), H(13.05, 'rope_676988', 0, 1.0, -13, .75), *BOOM(13.36, -11),           # "squeezed"
    H(14.20, 'zap_189630', .01, .22, -14), H(14.62, 'scratch_431780', .62, .55, -12),              # signal stops
    H(16.80, 'whooshbig_523230', .05, .7, -14, .7), H(17.42, 'cork_708201', .81, .6, -9),
    H(17.70, 'register_351304', .50, 1.5, -15), WHOOSH(18.40, -14, 3),
    *[H(18.62 + i * .115, 'zap_189630', .01, .16, -15, .9 + (i % 3) * .25) for i in range(6)],
    WHOOSH(19.22, -13, 1), H(19.40, 'zap_861643', 0, 1.1, -19), H(20.12, 'scratch_452711', 1.83, .6, -12),  # "scrambled"
    R(21.20, 'whooshbig_237980', .28, .9, -15), *BOOM(22.15, -9),                                  # "watch your head"
    H(22.86, 'boom_406493', 0, 1.5, -12, .45, 500), H(23.80, 'boom_406493', 0, 1.5, -12, .45, 500),
    H(24.86, 'slam_406197', .31, 1.6, -11, .75, echo=.35),                                         # serious section: hits only
    WHOOSH(22.35, -18, 2), *[H(t, 'heart_213181', 1.06, .62, d, lp=600) for t, d in ((23.30, -14), (24.20, -13), (25.30, -12))],
    R(22.84, 'whooshbig_855705', .06, .6, -19), R(24.82, 'boom_873432', 0, .8, -18, .8),
    WHOOSH(25.70, -14, 2), *BOOM(26.46, -9), R(27.12, 'whooshbig_855705', .06, .8, -17),
    H(28.16, 'bell_398281', 0, .9, -25), H(28.58, 'scratch_431780', .62, .6, -10),                 # "oh, I forgot"
    H(29.58, 'punch_484020', .02, .5, -11), H(30.10, 'punch_484020', .02, .5, -10, .85), *BOOM(30.18, -6),
    WHOOSH(30.70, -12, 0), H(31.60, 'register_351304', .08, .4, -17),
    *BOOM(32.56, -8),
    WHOOSH(32.75, -15, 3), H(33.98, 'whooshbig_855705', .06, .8, -10, 1.3), H(34.56, 'bell_685111', .80, 1.2, -12),
    *BOOM(35.0, -6),
]

# ---------- B: cartoon comedy ----------
def POP(t, db=-11, r=1.0): return H(t, 'pop_691907', .05, .2, db, r)
def UP(t, a, d, db=-14, r=1.0): return H(t, 'slide_517633', a, d, db, r)
COMEDY = foley(-2) + [
    H(.00, 'slide_517633', 3.6, .9, -12, 2.1), H(.42, 'squeak_201285', .16, .5, -8), H(.43, 'punch_517744', .45, .5, -9),
    H(.84, 'boing_873218', .04, .8, -13, 1.3), POP(1.12, -12), H(1.48, 'honk_468441', .05, .45, -14, .65),
    H(1.99, 'slide_517633', .5, 1.6, -18, 2.0), H(3.02, 'squeak_350917', .08, .6, -9, .8), H(3.05, 'boing_873218', .04, .9, -15, .8),
    WHOOSH(3.50, -15, 3), POP(3.82, -14, .8), POP(4.10, -14, 1.0), POP(4.22, -12, 1.25), H(4.58, 'paper_676626', .04, .7, -12),
    POP(5.15, -15), H(5.62, 'boing_873218', .04, 1.0, -13, .65), H(6.00, 'honk_188039', .02, .6, -12),
    H(7.06, 'knock_742356', .03, .2, -10), H(7.78, 'zap_189630', .01, .22, -13), H(8.00, 'switch_348225', 0, .3, -9),
    H(8.02, 'bell_685111', .80, 1.3, -12),
    UP(9.55, .5, 1.5, -19, 1.25), *[H(t, 'bubble_217761', .10, .25, -12, r) for t, r in ((10.44, .8), (10.56, .95), (10.68, 1.1), (10.80, 1.3))],
    H(11.28, 'creak_443796', .40, 1.2, -14, 1.35), H(11.9, 'boing_873218', .04, .9, -12), H(12.2, 'squeak_201285', 1.77, .45, -13, .7),
    WHOOSH(12.68, -16, 2), H(13.10, 'squeak_493912', 9.2, .75, -13), H(13.50, 'squish_433839', .14, .5, -10, .65),
    H(14.62, 'slide_517633', 3.7, 1.9, -15, 1.9),                                                  # signal deflates
    H(17.10, 'slide_517633', .45, 1.7, -16, 2.6), H(17.70, 'bell_398281', 0, 1.4, -12), POP(18.05, -12, 1.3),
    *[H(18.60 + i * .095, 'rattle_556217', .15, .14, -14, 1.0 + (i % 3) * .2) for i in range(8)],
    WHOOSH(19.24, -16, 1), H(19.42, 'squeak_403507', 2.65, .55, -15, 1.3), H(19.86, 'honk_564697', .07, .5, -17, 1.2),
    H(20.12, 'boing_873218', .04, 1.1, -12, 1.5),
    H(21.24, 'breath_888085', .16, .55, -14),
    H(22.86, 'boom_406493', 0, 1.4, -15, .45, 450), H(24.86, 'boom_406493', 0, 1.4, -13, .4, 450), # stroke signs: no jokes
    *[H(t, 'heart_213181', 1.06, .62, d, lp=600) for t, d in ((22.20, -17), (23.35, -16), (24.15, -15), (25.45, -15))],
    H(26.46, 'knock_742356', .03, .2, -14, .8),
    H(28.45, 'crickets_883298', 4.6, .95, -17), H(29.28, 'slap_596511', 1.22, .35, -13),           # "oh... I forgot"
    H(29.58, 'slide_517633', 3.6, .55, -17, 2.2), H(30.16, 'squeak_201285', .16, .55, -10, .65), H(30.18, 'punch_484020', .02, .4, -13),
    H(31.00, 'slide_517633', .6, 1.2, -20, 3.0), POP(31.40, -13, .9), POP(31.75, -13, 1.05), POP(32.08, -13, 1.2),
    H(32.46, 'honk_468441', .05, 1.0, -9), WHOOSH(32.75, -17, 3),
    H(33.95, 'cork_708201', .81, .5, -10, 1.2), UP(34.00, 1.2, 1.0, -17, 2.2),
    H(34.58, 'squeak_350917', 1.57, .5, -13, .6), H(35.00, 'boing_873218', .04, .35, -9, .9),
]

# ---------- C: thriller / suspense ----------
def BEAT(t0, n, gap, db): return [H(t0 + i * gap, 'heart_213181', 1.06, .62, db + i * .6, lp=600) for i in range(n)]
def HIT(t, db=-8): return [H(t, 'slam_406197', .31, 2.0, db, .55, 1800, echo=.4), H(t, 'boom_406493', 0, 1.6, db - 1, .4, 300)]
def RISE(t, d=1.2, db=-15): return [R(t, 'boom_873432', 0, d, db, .8), R(t, 'whooshbig_237980', .28, d * .8, db - 3, .6)]
THRILLER = foley(-1) + [
    *HIT(.42, -6), H(.84, 'breath_888085', .16, .55, -11), *BEAT(1.0, 2, .72, -12),
    H(2.30, 'rope_664929', .75, 1.0, -17), H(3.02, 'boom_406493', 0, 1.2, -13, .6, 700),
    *RISE(3.62, 1.0, -17), H(3.70, 'splash_846435', 3.0, 1.3, -22, .6, 1500), H(4.56, 'paper_342541', .09, .6, -14, .7),
    *BEAT(4.6, 2, .6, -13), *RISE(5.98, 1.2), *HIT(5.98, -9),
    H(7.00, 'switch_348225', 0, .3, -12, .8), H(7.76, 'zap_403252', .78, .7, -17), H(8.00, 'switch_348225', 0, .3, -7, .7),
    H(8.02, 'zap_861643', 0, .9, -21),
    *[H(t, 'zap_189630', .01, .2, d, r, echo=.4) for t, d, r in ((9.62, -14, .7), (10.0, -15, .85), (10.44, -13, 1.0), (10.88, -12, 1.15))],
    H(11.30, 'creak_118605', 29.68, 1.5, -15), H(12.10, 'boom_406493', 0, 1.3, -14, .5, 500),
    *RISE(12.80, .9, -18), H(13.00, 'rope_861827', .3, 1.9, -15, .7), H(13.36, 'squish_862078', .9, .7, -13, .7),
    *BEAT(13.5, 3, .66, -12), H(15.30, 'boom_406493', 0, .6, -11, .5, 350),                       # then silence
    H(16.75, 'breath_888085', .16, .55, -15, .8), *RISE(17.70, .9, -17), H(17.72, 'bell_398281', 0, 1.6, -21, .6),
    H(18.60, 'zap_861643', .2, .8, -17, 1.3), H(19.36, 'zap_403252', 1.65, .9, -15), H(20.12, 'zap_403252', 2.25, .8, -11, .8),
    H(20.86, 'drip_68330', .49, .9, -12, .7, echo=.4), *BEAT(21.6, 2, .58, -13),
    *HIT(22.86, -11), *BEAT(23.3, 2, .62, -14), *HIT(24.86, -9),
    *[H(t, 'tick_412751', .27, .45, -14, 1.0) for t in (25.45, 26.95)], *HIT(26.46, -13),
    H(28.55, 'breath_888085', .16, .55, -13), H(28.95, 'crickets_883298', 4.6, .6, -20), H(30.18, 'boom_406493', 0, 1.2, -12, .6, 700),
    H(30.75, 'rope_676988', 0, .8, -18, .8), H(32.55, 'knock_742356', .03, .2, -13, .8),
    H(33.98, 'whooshbig_855705', .06, .8, -12, .8), H(34.56, 'bell_685111', .80, 1.2, -16, .8), H(35.0, 'boom_406493', 0, 1.2, -13, .5, 600),
]
# ---------- A, second pass: the sound of each scene ----------
def HOOK():   # 0-5 s: alarm -> the dead hand slams it silent -> plunge into the artery
    return [
        H(.00, 'ring_14262', .12, .44, -10.5),                                    # alarm, cut dead by the hand
        H(.42, 'slap_596511', 1.22, .35, -6), *BOOM(.42, -4),
        H(.86, 'gasp2_344407', .1, .5, -9), H(.86, 'shutter_157812', .60, .28, -14),   # eyes snap open
        R(1.46, 'whooshbig_237980', .28, .65, -14), H(1.46, 'switch_348225', 0, .3, -9, .55), *BOOM(1.46, -8),   # "dead"
        H(2.00, 'rope_664929', .75, .6, -17), R(3.00, 'rope_664929', 1.7, .7, -15),   # wrist hauled up
        H(3.04, 'punch_483999', .05, .45, -5, .8), H(3.05, 'slap_596511', 1.22, .35, -9, .75),  # flop
        R(3.62, 'whooshbig_855705', .06, .5, -13), H(3.60, 'dive_718503', 0, .65, -6),   # plunge into the body
        H(3.66, 'gurgle_454290', .2, 1.35, -17, .8, 1400), H(3.70, 'underwater_865358', .7, 1.2, -13, .8),
        *[H(t, 'uwheart_688735', 0, .45, d, .9, 350) for t, d in ((3.82, -7), (4.30, -6), (4.90, -4))],
        *[H(t, 'bubble_217761', .10, .25, -18, r, 1800) for t, r in ((3.95, .55), (4.08, .7), (4.22, .6), (4.43, .5), (4.62, .65))],  # cells bumping
        H(4.40, 'squish_862078', .9, .6, -13, .75), H(4.62, 'stretch_566193', 3.33, .45, -14, .7),  # clamp tightens
        H(4.90, 'punch_483999', .05, .45, -9, .55, 700),                        # flow jams
    ]
def NERVE():  # 8.45-11.2: the nerve as a live wire
    return [
        H(8.60, 'switch_348225', 0, .3, -8, .7), H(8.62, 'spark_643861', 0, .35, -11, .8),
        H(8.62, 'buzz_648726', 3.0, 2.35, -20),                                 # transformer hum under the run
        H(9.05, 'spark_51269', .05, 1.65, -21.5, 1.05, 5500), H(9.10, 'tesla_415962', 9.95, 1.1, -21.5, 1.0, 5500),
        *[H(t, 'zap_189630', .01, .2, -14, r) for t, r in ((9.05, .65), (9.45, .8), (9.82, .95), (10.15, 1.12), (10.42, 1.3))],  # rising
        H(10.65, 'spark_643861', 0, .4, -8), H(10.66, 'boom_406493', 0, .7, -13, .7, 700),
        H(10.72, 'knock_742356', .03, .2, -10, 1.3),                            # fingers snap shut
    ]
def IONS():   # 18.55-20.9: pins and needles, then ions pouring through the channel
    r = np.random.default_rng(5)
    return [
        H(18.55, 'geiger_555932', .0, .85, -15), *[H(18.62 + i * .115, 'zap_189630', .01, .16, -20.5, .9 + (i % 3) * .3) for i in range(6)],
        H(19.24, 'dive_718503', 0, .6, -11, 1.15), H(19.36, 'bubbles_539823', 1.6, 1.5, -16),
        H(19.38, 'geiger_555932', 1.0, 1.5, -17, 1.2), H(19.40, 'buzz_648726', 5.0, 1.45, -23, 1.6),
        # every ion that drops through gets its own glassy pop, deliberately out of rhythm
        *[H(float(t), 'bubble_399334', 0, .2, -16.5 - float(r.uniform(0, 4)), float(r.uniform(.8, 2.1)), echo=.3)
          for t in 19.42 + np.sort(r.uniform(0, 1.35, 13))],
        *[H(t, 'spark_643861', 0, .25, -17.5, q) for t, q in ((19.58, 1.4), (20.03, .7), (20.17, 1.7), (20.55, .9))],
        H(20.12, 'scratch_452711', 1.83, .5, -17),
    ]
_cut = ((0, 5.1), (8.4, 11.04), (14.5, 16.7), (18.4, 20.6), (33.9, 36))
HYPE = foley() + [c for c in HYPE[len(foley()):] if not any(a <= c[0] < b for a, b in _cut)] + HOOK() + NERVE() + IONS() + [
    H(14.62, 'scratch_431780', .62, .45, -14),
    H(33.98, 'whooshbig_855705', .06, .6, -13, 1.3), *BOOM(34.74, -8), H(34.95, 'bell_685111', .80, .38, -15),
]

# ---------- the stroke-warning section (0:21-0:26): six ideas to choose from ----------
# on screen: "watch your head" 21.2, mouth droops 22.86, speech slurs 23.75, one side goes weak 24.86
SEC = (21.0, 25.8)
def beat(t, db, lp=900): return H(t, 'heart_213181', 1.06, .62, db, lp=lp)
def tick(t, db=-11, r=1.0): return H(t, 'tick_412751', .25, .22, db, r)
SECTION = [
    ('heart', '1 · Heartbeat', 'Only a heart and a breath, getting louder', [
        H(21.25, 'breath_888085', .10, .6, -13), *[beat(t, d) for t, d in ((21.75, -13), (22.35, -12), (22.88, -8), (23.35, -11), (23.78, -7), (24.25, -10), (24.86, -5), (25.35, -9))],
        H(25.45, 'breath_888085', .10, .6, -15, .8),
    ]),
    ('clock', '2 · Race against time', 'A real clock ticking faster, one bell per warning sign', [
        *[tick(t, -12) for t in (21.25, 21.75, 22.25)], *[tick(t, -11) for t in (22.86, 23.2, 23.54)],
        *[tick(t, -10, 1.05) for t in (23.88, 24.12, 24.36, 24.6)], *[tick(t, -9, 1.1) for t in (24.86, 25.02, 25.18, 25.34, 25.5, 25.66)],
        *[H(t, 'bell_398281', 0, .85, d, r) for t, d, r in ((22.86, -15, .75), (23.76, -14, .67), (24.86, -11, .56))],
    ]),
    ('inside', '3 · Inside the head', 'Muffled underwater pressure, slow pulse, echoing drops', [
        H(21.2, 'underwater_865358', .7, 2.4, -16, .6, 1200), H(23.3, 'underwater_865358', .7, 1.4, -15, .52, 900),
        *[H(t, 'uwheart_688735', 0, .45, d, .85, 600) for t, d in ((21.5, -11), (22.3, -10), (23.15, -9), (24.05, -8), (24.5, -7), (25.35, -8))],
        *[H(t, 'drip_842164', .43, .28, -9, r, echo=.5) for t, r in ((22.86, 1.0), (23.76, .8), (24.86, .6))],
    ]),
    ('short', '4 · Short circuit', 'The brain losing power: sparks, a sagging hum, switch off', [
        H(21.25, 'buzz_648726', 3.0, 1.55, -19), H(22.86, 'spark_643861', 0, .38, -8, .85), H(22.9, 'buzz_648726', 3.0, .9, -18, .78),
        H(23.75, 'zap_403252', 1.65, .7, -12, .75, 5200), H(23.8, 'buzz_648726', 3.0, 1.0, -18, .6),
        H(24.86, 'spark_643861', 0, .4, -7, .6), H(24.87, 'switch_348225', 0, .3, -7, .55), H(24.9, 'buzz_648726', 3.0, .75, -20, .42),
        H(25.58, 'switch_348225', 0, .3, -10, 1.2),
    ]),
    ('knock', '5 · Count the signs', 'One knock, two knocks, three knocks: easy to remember', [
        H(21.23, 'glass_506913', 0, .45, -15), H(22.86, 'knock_742356', .03, .2, -6, .9),
        *[H(t, 'knock_742356', .03, .2, -6, .9) for t in (23.72, 23.92)], *[H(t, 'knock_742356', .03, .2, -5, .85) for t in (24.72, 24.92, 25.12)],
        H(25.4, 'boom_406493', 0, 1.0, -12, .6, 700),
    ]),
    ('body', '6 · What you see', 'Natural sounds of each sign: pull, mumble, arm dropping', [
        H(21.23, 'glass_506913', 0, .45, -15), H(21.52, 'cloth_389417', 7.08, .6, -17),
        H(22.80, 'stretch_566193', 3.33, .75, -9, .65), H(23.72, 'breath_888085', .10, .6, -8, .55, 1500), H(24.2, 'breath_888085', .10, .6, -11, .48, 1200),
        H(24.70, 'cloth_389417', 4.56, .5, -10, .8), H(24.88, 'punch_483999', .05, .45, -8, .6, 1200), H(25.3, 'creak_443796', .40, .6, -17, .8),
    ]),
]
# level the six so that switching between them compares the idea, not the loudness
LIFT = {'clock': 5, 'short': 3, 'knock': 3, 'body': 3}
SECTION = [(k, l, x, [(*c[:4], min(-3, c[4] + LIFT.get(k, 0)), *c[5:]) for c in cs]) for k, l, x, cs in SECTION]
PACKS = [('hype', 'A · Creator hype', 'Impacts, big whooshes, cash register, record scratch', HYPE),
         ('comedy', 'B · Cartoon comedy', 'Rubber duck, slide whistle, boings, crickets', COMEDY),
         ('thriller', 'C · Thriller', 'Heartbeat, metal hits, reverse risers, electric sparks', THRILLER)]
outside = lambda cues: sorted((c for c in cues if not SEC[0] <= c[0] < SEC[1]), key=lambda c: c[0])
VARIANTS = {k: outside(c) + SECTION[0][3] for k, _, _, c in PACKS}
VARIANTS.update({'section_' + k: c for k, _, _, c in SECTION})

def flac(*src):
    subprocess.run(['ffmpeg', '-y', '-v', 'error', *src, '-ac', '1', '-ar', str(SR), '-sample_fmt', 's16', 'build/clip.flac'], check=True)
    return open('build/clip.flac', 'rb').read()

def editor_data():
    """Cue lists as plain objects plus each recording cut down to the part that is used."""
    def obj(c):
        t, n, s, d, db, rate, lp, rev, end, echo = c
        if n.startswith('zap_'): lp, db = lp or 5200, db - 3
        return dict(t=round(t, 3), n=n, s=s, d=d, db=db, r=round(rate, 3), lp=lp, rev=int(rev), end=int(end), echo=echo)
    packs = [dict(key=k, label=l, desc=x, cues=[obj(c) for c in outside(cs)]) for k, l, x, cs in PACKS]
    section = [dict(key=k, label=l, desc=x, cues=[obj(c) for c in cs]) for k, l, x, cs in SECTION]
    every = [c for g in packs + section for c in g['cues']]
    lib = {}
    for n in sorted({c['n'] for c in every}):
        mine = [c for c in every if c['n'] == n]
        lo, hi = min(c['s'] for c in mine), max(c['s'] + c['d'] for c in mine) + .08
        b = flac('-ss', str(lo), '-t', str(hi - lo), '-i', f'assets/sfx/{n}.mp3')
        first = dict(mine[0]); first['s'] = round(first['s'] - lo, 3)
        lib[n] = dict(data=base64.b64encode(b).decode(), use={k: first[k] for k in ('s', 'd', 'db', 'r', 'lp')})
        for c in mine: c['s'] = round(c['s'] - lo, 3)
    voice = flac('-i', 'assets/audio/voiceover.wav')
    json.dump(dict(packs=packs, section=section, lib=lib, voice=base64.b64encode(voice).decode(), samples=N), open('build/editor.json', 'w'))
    print('editor data', round(os.path.getsize('build/editor.json') / 1e6, 2), 'MB,', len(lib), 'recordings')

def main():
    os.makedirs('build', exist_ok=True); os.makedirs('assets/sfx', exist_ok=True)
    voice = load('assets/audio/voiceover.wav')
    v = np.zeros(N); v[:min(N, len(voice))] = voice[:N]; v /= np.abs(v).max()
    k = SR // 50
    env = np.convolve(np.abs(v), np.ones(k) / k, 'same')
    env = np.clip(np.convolve((env > .03).astype(float), np.ones(SR // 10) / (SR // 10), 'same'), 0, 1)
    rms = lambda x: 20 * np.log10(np.sqrt(np.mean(x ** 2)) + 1e-9)
    for name, cues in VARIANTS.items():
        fx = np.zeros(N)
        for cue in cues:
            i, s = render(cue)
            if i < 0: s, i = s[-i:], 0
            n = min(len(s), N - i)
            if n > 0: fx[i:i + n] += s[:n]
        fx *= 1 - .38 * env                      # duck under the voice
        mix = v * .84 + fx * .9
        raw = f'build/raw_{name}.f32'; mix.astype('<f4').tofile(raw)
        # +3.5 dB for phone speakers, then a peak limiter
        subprocess.run(['ffmpeg', '-y', '-v', 'error', '-f', 'f32le', '-ar', str(SR), '-ac', '1', '-i', raw,
                        '-af', 'volume=3.5dB,alimiter=limit=0.84:attack=3:release=80:level=false', '-ar', str(SR), f'build/mix_{name}.wav'], check=True)
        talk = env > .5
        print(name, 'cues', len(cues), '| while voice speaks: voice', round(rms(v[talk] * .84), 1), 'dB, effects', round(rms(fx[talk] * .9), 1), 'dB')
    json.dump(sorted(USED), open('build/sfx_used.json', 'w'))
    editor_data()

main()
