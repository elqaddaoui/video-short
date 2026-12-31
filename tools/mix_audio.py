"""Voice + CC0 recorded effects, each placed on its on-screen action. No music, no synthesis."""
import subprocess, wave, shutil, os, numpy as np
SR = 48000
def load(p):
    r = subprocess.run(['ffmpeg', '-v', 'error', '-i', p, '-ac', '1', '-ar', str(SR), '-f', 'f32le', '-'], capture_output=True, check=True)
    return np.frombuffer(r.stdout, np.float32).astype(np.float64)
def src(name):
    dst = f'assets/sfx/{name}.mp3'
    if not os.path.exists(dst): shutil.copy(f'.cache/sfx/{name}.mp3', dst)
    return load(dst)

# (time the sound starts on screen, file, start inside file, length, peak dBFS, action)
CUES = [
 (0.41, 'thud_388035', .29, .9, -9,  'dead hand hits the pillow'),
 (0.83, 'stretch_566193', .76, .5, -22, 'eyes open, head stirs'),
 (1.60, 'cloth_389417', 4.56, .7, -14, 'sheet passes the lens'),
 (1.97, 'stretch_566193', 3.33, .75, -18, 'other hand lifts the wrist'),
 (3.02, 'thud_872227', .09, .3, -12, 'wrist flops down'),
 (3.42, 'whoosh_701104', .20, 1.0, -17, 'push into the arm'),
 (4.90, 'whoosh_521052', 1.00, .7, -20, 'dissolve to the nerve'),
 (6.99, 'click_708668', 1.94, .25, -16, 'match cut to the bench'),
 (7.99, 'click_708668', 2.85, .35, -11, 'lamp switches on'),
 (8.22, 'whoosh_742905', .24, .8, -18, 'dive into the nerve end'),
 (10.98, 'whoosh_667419', .03, .4, -21, 'dissolve to the sleeper'),
 (11.32, 'creak_443796', .40, 1.3, -16, 'body rolls, bed creaks'),
 (11.40, 'cloth_389417', 6.05, .9, -18, 'bedding drags'),
 (12.62, 'whoosh_877976', .04, .7, -19, 'x-ray wipe into the arm'),
 (13.02, 'stretch_493210', 1.19, 1.25, -15, 'weight squeezes the nerve'),
 (15.70, 'drawer_364106', .14, .65, -10, 'drawer front closes and opens'),
 (16.75, 'stretch_566193', 1.15, .8, -19, 'weight lifts off'),
 (18.34, 'whoosh_701104', .20, .9, -19, 'light flood'),
 (19.20, 'whoosh_427823', .14, .55, -20, 'push to the membrane'),
 (20.86, 'drip_68330', .49, .9, -13, 'drop lands on the lens'),
 (21.215, 'drip_842164', .42, .28, -10, 'drop into the glass'),
 (21.23, 'glass_506913', .0, .45, -19, 'glass rings'),
 (21.52, 'cloth_389417', 7.08, .7, -20, 'he straightens up'),
 (22.22, 'whoosh_521052', 1.52, .6, -21, 'ripple'),
 (24.88, 'creak_444389', .04, .9, -19, 'weak side gives way'),
 (25.60, 'whoosh_742833', .22, .55, -18, 'whip to the clock'),
 (25.88, 'tick_412751', .27, 1.05, -15, 'clock hands run'),
 (27.35, 'tap_533583', 1.105, .16, -12, 'dial 1'),
 (27.62, 'tap_533583', 1.905, .16, -12, 'dial 5'),
 (27.88, 'tap_533583', 2.135, .16, -12, 'dial 0'),
 (28.14, 'tap_533583', 3.015, .2, -11, 'press call'),
 (28.20, 'whoosh_427823', .14, .5, -22, 'into the black screen'),
 (29.55, 'thud_872227', .09, .3, -20, 'left arm hangs dead'),
 (30.08, 'thud_872227', .09, .3, -20, 'right arm hangs dead'),
 (30.62, 'whoosh_742905', .24, .55, -19, 'whip to the phone'),
 (31.40, 'tap_533583', 1.105, .16, -13, 'nose taps 1'),
 (31.75, 'tap_533583', 1.905, .16, -13, 'nose taps 5'),
 (32.08, 'tap_533583', 2.135, .16, -13, 'nose taps 0'),
 (32.45, 'tap_533583', 3.015, .2, -12, 'nose taps call'),
 (32.60, 'whoosh_521052', 1.86, .55, -22, 'ripple'),
 (33.92, 'tap_533583', .025, .2, -12, 'thumb taps send'),
 (33.98, 'whoosh_877976', .06, .6, -17, 'message flies off'),
 (34.30, 'cloth_389417', 6.33, .8, -22, 'friend asleep on his hands'),
]

voice = load('assets/audio/voiceover.wav')
N = int(round(2120 / 60 * SR))
v = np.zeros(N); v[:min(N, len(voice))] = voice[:N]
v *= 10 ** (-1.5 / 20) / np.abs(v).max()
fx = np.zeros(N)
for t, name, a, d, db, _ in CUES:
    s = src(name)[int(a * SR):int((a + d) * SR)].copy()
    s *= 10 ** (db / 20) / np.abs(s).max()
    i, o = int(.004 * SR), int(min(.25, d * .4) * SR)
    s[:i] *= np.linspace(0, 1, i); s[-o:] *= np.linspace(1, 0, o) ** 2
    k = int(t * SR); n = min(len(s), N - k); fx[k:k + n] += s[:n]
# duck effects while the voice is speaking
w = int(.02 * SR)
env = np.convolve(np.abs(v), np.ones(w) / w, 'same')
env = np.convolve((env > .03).astype(float), np.ones(SR // 8) / (SR // 8), 'same')
mix = v + fx * (1 - .3 * np.clip(env, 0, 1))
mix *= min(1, .93 / np.abs(mix).max())
os.makedirs('build', exist_ok=True)
with wave.open('build/mix.wav', 'wb') as f:
    f.setnchannels(1); f.setsampwidth(2); f.setframerate(SR); f.writeframes((mix * 32767).astype('<i2').tobytes())
r = lambda x: 20 * np.log10(np.sqrt(np.mean(x ** 2)) + 1e-9)
print('voice rms', round(r(v), 1), 'fx rms', round(r(fx), 1), 'peak', round(float(np.abs(mix).max()), 3), 'cues', len(CUES))
