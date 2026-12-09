"""An original, playful cartoon tune for Sift's videos: marimba melody, oom-pah bass,
woodblock and shaker, a "whoop" at each scene change and a ta-da chord at the end.
Written from scratch (no samples, no library music), so it can go on any platform.

usage: python playful-tune.py out.wav [seconds] [whoop times...]
       python playful-tune.py tune.wav 48 18.2 37.85
120 BPM, one bar = 2 s. The last bar is the ta-da. Plain Python, no numpy.
"""
import math, random, struct, sys, wave

SR = 32000
BEAT = 0.5
out_path = sys.argv[1]
SECONDS = float(sys.argv[2]) if len(sys.argv) > 2 else 48.0
WHOOPS = [float(x) for x in sys.argv[3:]] or [18.2, 37.85]
N = int(SR * (SECONDS + 1.5))
mix = [0.0] * N
random.seed(7)

def hz(midi):
    return 440.0 * 2 ** ((midi - 69) / 12)

def add(t0, dur, fn, amp):
    i0 = int(t0 * SR)
    for k in range(int(dur * SR)):
        i = i0 + k
        if i >= N:
            break
        t = k / SR
        mix[i] += amp * fn(t)

def marimba(f, ring=0.35):
    tw = 2 * math.pi
    def fn(t):
        a = min(1.0, t / 0.002)
        return a * (math.sin(tw * f * t) * math.exp(-t / ring)
                    + 0.25 * math.sin(tw * 3.9 * f * t) * math.exp(-t / 0.06)
                    + 0.08 * math.sin(tw * 9.8 * f * t) * math.exp(-t / 0.015))
    return fn

def pluck_bass(f):
    tw = 2 * math.pi
    def fn(t):
        a = min(1.0, t / 0.004)
        return a * (math.sin(tw * f * t) * math.exp(-t / 0.22)
                    + 0.45 * math.sin(tw * 2 * f * t) * math.exp(-t / 0.12))
    return fn

def woodblock(t):
    return math.sin(2 * math.pi * 1150 * t) * math.exp(-t / 0.022) + 0.5 * math.sin(2 * math.pi * 1720 * t) * math.exp(-t / 0.012)

def shaker():
    prev = [0.0]
    def fn(t):
        x = random.uniform(-1, 1)
        y = x - prev[0]
        prev[0] = x
        return y * math.exp(-t / 0.028)
    return fn

def whoop(t):
    d = 0.28
    f0, f1 = 320, 1250
    phase = 2 * math.pi * (f0 * t + (f1 - f0) * t * t / (2 * d))
    return math.sin(phase) * math.sin(math.pi * min(t, d) / d)

# C, Am, F, G
CHORDS = [(48, [60, 64, 67]), (45, [57, 60, 64]), (41, [57, 60, 65]), (43, [55, 59, 62])]
FIFTH = {48: 55, 45: 52, 41: 48, 43: 50}
R = None
MEL_A = [[76, 79, R, 79, 81, 79, 76, R], [72, 76, R, 76, 79, 76, 72, R],
         [69, 72, R, 72, 74, 72, 69, R], [71, 74, R, 79, R, 77, 74, 71]]
MEL_B = [[79, R, 76, 79, 84, R, 79, 76], [81, R, 76, 81, 84, R, 81, 76],
         [77, 81, 84, 81, 77, 81, 84, R], [79, 83, 86, 83, 79, R, 74, R]]

bars = int(SECONDS / (4 * BEAT))
SWING = 0.055
for b in range(bars - 1):                     # the last bar is the ta-da
    t_bar = b * 4 * BEAT
    sec_t = t_bar
    busy = WHOOPS[0] <= sec_t + 0.2 < WHOOPS[-1]   # the app-swiping stretch
    root, triad = CHORDS[b % 4]
    # oom-pah
    add(t_bar, 0.45, pluck_bass(hz(root)), 0.55)
    add(t_bar + 2 * BEAT, 0.45, pluck_bass(hz(FIFTH[root])), 0.5)
    for beat in (1, 3):
        for n in triad:
            add(t_bar + beat * BEAT, 0.25, marimba(hz(n), ring=0.09), 0.13)
    # woodblock on the off-beats, shaker on every eighth when busy
    for beat in (1, 3):
        add(t_bar + beat * BEAT + BEAT / 2 + SWING, 0.08, woodblock, 0.16)
    if busy:
        for e in range(8):
            add(t_bar + e * BEAT / 2 + (SWING if e % 2 else 0), 0.1, shaker(), 0.07)
    # melody (bar 0 is a soft pickup: melody only from bar 1)
    if b == 0:
        for e, n in enumerate([R, R, R, R, 72, 74, 76, 79]):
            if n:
                add(t_bar + e * BEAT / 2 + (SWING if e % 2 else 0), 0.6, marimba(hz(n)), 0.32)
        continue
    mel = (MEL_B if busy else MEL_A)[b % 4]
    for e, n in enumerate(mel):
        if n:
            add(t_bar + e * BEAT / 2 + (SWING if e % 2 else 0), 0.6, marimba(hz(n)), 0.36 if busy else 0.32)

for w in WHOOPS:
    add(w, 0.3, whoop, 0.22)

# ta-da: quick arpeggio, then the whole chord rings out
t_end = (bars - 1) * 4 * BEAT
for k, n in enumerate([72, 76, 79, 84]):
    add(t_end + k * 0.08, 1.2, marimba(hz(n), ring=0.6), 0.3)
add(t_end + 0.4, 1.4, pluck_bass(hz(48)), 0.5)
for n in [60, 64, 67, 72, 76]:
    add(t_end + 0.4, 1.4, marimba(hz(n), ring=0.7), 0.16)

peak = max(abs(x) for x in mix) or 1.0
total = int(SR * SECONDS)
fade = int(SR * 0.4)
with wave.open(out_path, "wb") as w:
    w.setnchannels(1)
    w.setsampwidth(2)
    w.setframerate(SR)
    frames = bytearray()
    for i in range(total):
        g = 1.0 if i < total - fade else (total - i) / fade
        frames += struct.pack("<h", int(max(-1, min(1, mix[i] / peak * 0.9 * g)) * 32767))
    w.writeframes(bytes(frames))
print("wrote", out_path, SECONDS, "s, bars", bars, "whoops", WHOOPS)
